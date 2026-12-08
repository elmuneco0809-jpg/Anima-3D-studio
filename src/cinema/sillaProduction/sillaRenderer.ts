/**
 * Motor de render de «La ciencia de sentarse» (vertical 9:16). Un solo `renderFrame(ctx, t, w, h)` para la vista
 * previa y para el Universal Export Engine: aplica el estado del director a los rigs reales de la fábrica, resuelve
 * la cámara (seguimiento + sin atravesar muebles/personas/suelo), dibuja WebGL y encima la capa 2D científica.
 */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { buildStylizedHumanRig, type StylizedHumanRig } from '../../humanStudio/StylizedHumanBuilder';
import { furniturePenetration, worldToFurniture } from '../../humanStudio/furnitureLibrary';
import { estimateCenterOfMass, JOINT_IDS, NEUTRAL_JOINTS, type SeatRig } from '../../humanStudio/humanSeatInteraction';
import type { PhysicalActorFrame } from '../../humanStudio/humanAnimationEngine';
import type { HumanJointId } from '../../humanStudio/humanTypes';
import type { CinematicTimelineProject } from '../../editor/cinematicTimeline';
import { resolveCameraCollision, type CameraObstacle, type V3c } from '../shared/cameraCollision';
import { createSillaCastProfiles } from './sillaCast';
import { evaluateSillaFrame, planSillaPerformance, SILLA_ACTORS, type SillaActorId, type SillaActorState, type SillaFrameState, type SillaPerformancePlan } from './sillaDirector';
import { drawSillaOverlays, type OverlayScene } from './sillaOverlays';
import { buildSillaSet, type SillaSetHandle } from './sillaSet';
import { buildSillaProps, type SillaPropsHandle } from './sillaProps';
import { SILLA_PLACEMENT, SILLA_STAGE_Y, type V3 } from './sillaProject';

export interface SillaRenderStats {
  /** Mayor acortamiento del brazo de cámara por colisión (m) desde el último reinicio. */
  cameraPulledMaxM: number;
  cameraCollisions: number;
  lastFrameMs: number;
}

const v3 = (v: THREE.Vector3): V3 => [v.x, v.y, v.z];

export class SillaRenderEngine {
  readonly canvas: HTMLCanvasElement;
  readonly renderer: THREE.WebGLRenderer;
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(40, 9 / 16, 0.05, 40);
  readonly softwareGl: boolean;
  readonly set: SillaSetHandle;
  readonly props: SillaPropsHandle;
  readonly rigs: Record<SillaActorId, StylizedHumanRig>;
  readonly plan: SillaPerformancePlan;
  project: CinematicTimelineProject;
  stats: SillaRenderStats = { cameraPulledMaxM: 0, cameraCollisions: 0, lastFrameMs: 0 };
  private envTex: THREE.Texture;

  constructor(project: CinematicTimelineProject, opts: { lod?: 0 | 1 | 2; shadows?: boolean } = {}) {
    this.project = project;
    this.canvas = document.createElement('canvas');
    this.canvas.width = 540;
    this.canvas.height = 960;
    this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: true, alpha: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
    const gl = this.renderer.getContext();
    const dbg = gl.getExtension('WEBGL_debug_renderer_info');
    const rstr = dbg ? String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) || '') : '';
    this.softwareGl = /SwiftShader|llvmpipe|Software|Mesa/i.test(rstr);
    this.renderer.setPixelRatio(1);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.15;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    const shadows = opts.shadows ?? true;
    this.renderer.shadowMap.enabled = shadows;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.scene.background = new THREE.Color('#0b1220');
    this.scene.fog = new THREE.Fog('#0b1220', 7, 16);
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();
    this.scene.environment = this.envTex;
    this.scene.environmentIntensity = 0.35;
    this.set = buildSillaSet({ shadows });
    this.scene.add(this.set.root);
    const lod = opts.lod ?? (this.softwareGl ? 1 : 0);
    const profiles = createSillaCastProfiles();
    this.rigs = Object.fromEntries(
      SILLA_ACTORS.map((id) => {
        const rig = buildStylizedHumanRig(profiles[id], { lod, castShadow: shadows });
        this.scene.add(rig.root);
        return [id, rig];
      })
    ) as Record<SillaActorId, StylizedHumanRig>;
    this.plan = planSillaPerformance(this.rigs as unknown as Record<SillaActorId, SeatRig>, project);
    this.props = buildSillaProps({ shadows, chair: this.set.chair, daniel: this.rigs.daniel });
    this.scene.add(this.props.root);
  }

  setProject(p: CinematicTimelineProject) {
    this.project = p;
  }

  private applyActor(id: SillaActorId, a: SillaActorState, t: number, gazeWorld: V3) {
    const rig = this.rigs[id];
    rig.root.position.set(...a.rootPos);
    rig.root.rotation.set(0, a.rootYaw, 0);
    const jointOverrides: Partial<Record<HumanJointId, [number, number, number]>> = {};
    for (const j of JOINT_IDS) jointOverrides[j] = (a.pose.joints[j] ?? NEUTRAL_JOINTS[j]) as [number, number, number];
    const frame: PhysicalActorFrame = {
      rootPos: a.rootPos,
      rootRotY: a.rootYaw,
      pelvisPos: a.pose.pelvisPos,
      jointOverrides,
      leftArmIK: null,
      rightArmIK: null,
      leftHandPose: a.handL,
      rightHandPose: a.handR,
      expression: 'neutral',
      expressionWeight: 0,
      expressionBlend: a.expressionBlend,
      face: a.face,
      gazeTargetWorld: { x: gazeWorld[0], y: gazeWorld[1], z: gazeWorld[2] },
      headFollowTarget: a.headFollow,
    };
    rig.applyPhysicalActorFrame(frame, t, 0.08);
  }

  private followPoint(f: SillaFrameState): V3 {
    const cam = f.camera!;
    const d = this.rigs.daniel;
    const w = new THREE.Vector3();
    switch (cam.follow) {
      case 'daniel_cabeza':
        return v3(d.getHeadWorldPosition(w));
      case 'daniel_pecho':
        return v3(d.joints.chest.getWorldPosition(w));
      case 'daniel_pelvis':
        return v3(d.joints.pelvis.getWorldPosition(w));
      case 'silla':
        return [0, SILLA_STAGE_Y + 0.5, 0];
      case 'cientificos': {
        const a = this.rigs.cientifica.getHeadWorldPosition(new THREE.Vector3());
        const b = this.rigs.cientifico.getHeadWorldPosition(new THREE.Vector3());
        return v3(a.add(b).multiplyScalar(0.5));
      }
      default:
        return [0, 0, 0];
    }
  }

  private obstacles(f: SillaFrameState): CameraObstacle[] {
    const spec = this.plan.spec;
    const obs: CameraObstacle[] = [
      // tarima
      { kind: 'inside', test: (p, m) => Math.hypot(p[0], p[2]) < 1.42 + m && p[1] < SILLA_STAGE_Y + m },
      ...this.props.obstacles(f.props),
    ];
    if (f.props.chairScale > 0.5) obs.push({ kind: 'inside', test: (p, m) => furniturePenetration(spec, worldToFurniture(SILLA_PLACEMENT, p), m).depth > 0 });
    const w = new THREE.Vector3();
    for (const id of SILLA_ACTORS) {
      const r = this.rigs[id];
      obs.push({ kind: 'sphere', c: v3(r.getHeadWorldPosition(w)), r: 0.13 });
      obs.push({ kind: 'sphere', c: v3(r.joints.chest.getWorldPosition(w)), r: 0.2 });
      obs.push({ kind: 'sphere', c: v3(r.joints.pelvis.getWorldPosition(w)), r: 0.18 });
    }
    return obs;
  }

  /** Estado + cámara resuelta (sin dibujar): lo usan las pruebas y la exportación. */
  evaluate(t: number): { frame: SillaFrameState; camPos: V3; camTarget: V3; fov: number } {
    const f = evaluateSillaFrame(this.project, this.plan, t);
    // 1) poses con la mirada provisional (frente) para conocer el punto seguido
    const provisional: V3 = [0, 1.2, 3];
    for (const id of SILLA_ACTORS) this.applyActor(id, f.actors[id], t, f.actors[id].gaze ?? provisional);
    let camPos: V3 = [0, 1.4, 4];
    let camTarget: V3 = [0, 0.8, 0];
    let fov = 40;
    if (f.camera) {
      const base = f.camera.follow ? this.followPoint(f) : ([0, 0, 0] as V3);
      const desired: V3 = [base[0] + f.camera.pos[0] + f.camera.shake[0], base[1] + f.camera.pos[1] + f.camera.shake[1], base[2] + f.camera.pos[2]];
      camTarget = [base[0] + f.camera.target[0], base[1] + f.camera.target[1], base[2] + f.camera.target[2]];
      const res = resolveCameraCollision(desired as V3c, camTarget as V3c, this.obstacles(f), { floorY: 0 });
      if (res.pulledInM > 0) {
        this.stats.cameraCollisions++;
        this.stats.cameraPulledMaxM = Math.max(this.stats.cameraPulledMaxM, res.pulledInM);
      }
      camPos = res.pos as V3;
      fov = f.camera.fov;
    }
    // 2) quien mira a cámara, mira a la cámara resuelta
    for (const id of SILLA_ACTORS) if (!f.actors[id].gaze) this.applyActor(id, f.actors[id], t, camPos);
    return { frame: f, camPos, camTarget, fov };
  }

  renderFrame(ctx: CanvasRenderingContext2D, t: number, w: number, h: number): SillaFrameState {
    const t0 = performance.now();
    const { frame: f, camPos, camTarget, fov } = this.evaluate(t);
    if (this.canvas.width !== w || this.canvas.height !== h) this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.fov = fov;
    this.camera.position.set(...camPos);
    this.camera.up.set(0, 1, 0);
    this.camera.lookAt(...camTarget);
    if (f.camera?.roll) this.camera.rotateZ(f.camera.roll);
    this.camera.updateProjectionMatrix();
    // efectos científicos del set según los gráficos activos
    const g = (type: string) => f.graphics.filter((x) => x.payload.type === type).reduce((m, x) => Math.max(m, Math.min(1, x.local / 0.3, (x.clip.durationSec - x.local) / 0.3)), 0);
    const drama = ['giro', 'preparacion', 'descenso', 'acomodo'].includes(f.sitPhase) && f.scene === 'C' ? 1 : ['D', 'F', 'G', 'H'].includes(f.scene) ? 0.55 : 0.2;
    this.props.update(f.props, t);
    this.set.update(t, { scan: g('escaneo'), holo: Math.max(g('medidas'), g('escaneo') * 0.6), drama });
    this.renderer.render(this.scene, this.camera);
    ctx.drawImage(this.canvas, 0, 0, w, h);
    // viñeta cinematográfica
    const vg = ctx.createRadialGradient(w / 2, h * 0.45, h * 0.25, w / 2, h * 0.5, h * 0.75);
    vg.addColorStop(0, 'rgba(0,0,0,0)');
    vg.addColorStop(1, 'rgba(0,0,0,0.42)');
    ctx.fillStyle = vg;
    ctx.fillRect(0, 0, w, h);
    drawSillaOverlays(ctx, f, this.overlayScene(w, h));
    this.stats.lastFrameMs = performance.now() - t0;
    return f;
  }

  private overlayScene(w: number, h: number): OverlayScene {
    const cam = this.camera;
    const tmp = new THREE.Vector3();
    const project = (p: V3) => {
      tmp.set(p[0], p[1], p[2]).project(cam);
      return { x: (tmp.x * 0.5 + 0.5) * w, y: (-tmp.y * 0.5 + 0.5) * h, ok: tmp.z < 1 && tmp.z > -1 };
    };
    const d = this.rigs.daniel;
    const J = (id: HumanJointId) => v3(d.joints[id].getWorldPosition(new THREE.Vector3()));
    const spec = this.plan.spec;
    const seatTopY = SILLA_STAGE_Y + spec.seat!.pos[1];
    const back = spec.backrest!;
    const pelvisY = J('pelvis')[1];
    return {
      w,
      h,
      project,
      joints: { hipR: J('hipR'), kneeR: J('kneeR'), ankleR: J('ankleR'), hipL: J('hipL'), kneeL: J('kneeL'), ankleL: J('ankleL'), pelvis: J('pelvis'), chest: J('chest'), head: v3(d.getHeadWorldPosition(new THREE.Vector3())), shoulderR: J('shoulderR') },
      com: v3(estimateCenterOfMass(d as unknown as SeatRig)),
      comPath: this.plan.comPath,
      seatedLoad: this.plan.seatedLoad,
      chair: {
        seatTopY,
        stageY: SILLA_STAGE_Y,
        width: spec.size.width,
        depth: spec.size.depth,
        seatH: spec.seat!.pos[1],
        reclineDeg: (back.reclineRad * 180) / Math.PI,
        frontZ: spec.size.depth / 2,
        backZ: -spec.size.depth / 2 + 0.02,
        backTopY: seatTopY + back.height,
      },
      pelvisToSeatM: pelvisY - this.plan.sit.metrics.seatDropM - seatTopY,
    };
  }

  dispose() {
    for (const id of SILLA_ACTORS) {
      this.scene.remove(this.rigs[id].root);
      this.rigs[id].dispose();
    }
    this.props.dispose();
    this.set.dispose();
    this.envTex.dispose();
    this.renderer.dispose();
  }
}
