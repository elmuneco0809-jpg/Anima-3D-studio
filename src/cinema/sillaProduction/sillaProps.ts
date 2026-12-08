/**
 * Utilería del tramo absurdo de «¿Sabías que puedes sentarte…?»: compone las piezas COMPARTIDAS de
 * `shared/storyProps` (presa, línea eléctrica, brazo robótico, confeti, billetes, «puf», casco y martillo) y la silla
 * nueva que arma el robot (malla de la biblioteca de muebles, pieza por pieza). El estado sale del director
 * (`SillaPropsState`), así la vista previa y la exportación muestran exactamente lo mismo.
 */
import * as THREE from 'three';
import { FURNITURE_LIBRARY, buildFurnitureMesh, furniturePenetration, worldToFurniture } from '../../humanStudio/furnitureLibrary';
import type { StylizedHumanRig } from '../../humanStudio/StylizedHumanBuilder';
import type { CameraObstacle } from '../shared/cameraCollision';
import { buildConfetti, buildHammer, buildHardHat, buildHydroDam, buildMoneyRain, buildPoof, buildPowerCable, buildRoboticArm } from '../shared/storyProps';
import { SILLA_NEW_CHAIR_PARTS, type SillaPropsState } from './sillaDirector';
import { SILLA_ARM, SILLA_CABLE, SILLA_DAM, SILLA_NEW_CHAIR, SILLA_PLACEMENT, SILLA_SCIENTISTS, SILLA_STAGE_Y, type V3 } from './sillaProject';

/** Altura del piso: la tarima (r ≤ 1,42 m) o el suelo del laboratorio. */
export const sillaFloorY = (x: number, z: number) => (Math.hypot(x, z) < 1.4 ? SILLA_STAGE_Y : 0);

export interface SillaPropsHandle {
  root: THREE.Group;
  update: (s: SillaPropsState, t: number) => void;
  /** Obstáculos para la cámara según lo que está en escena. */
  obstacles: (s: SillaPropsState) => CameraObstacle[];
  dispose: () => void;
}

export function buildSillaProps(opts: { shadows: boolean; chair: THREE.Object3D; daniel: StylizedHumanRig }): SillaPropsHandle {
  const root = new THREE.Group();
  root.name = 'SillaProps';
  const dam = buildHydroDam({ width: SILLA_DAM.width, height: SILLA_DAM.height, reservoirDepth: SILLA_DAM.reservoirDepth, shadows: opts.shadows });
  dam.root.position.set(...SILLA_DAM.position);
  dam.root.rotation.y = SILLA_DAM.rotY;
  root.add(dam.root);
  const cable = buildPowerCable(SILLA_CABLE as V3[], { pulses: 8, speed: 0.6 });
  root.add(cable.root);
  const arm = buildRoboticArm({ shadows: opts.shadows });
  arm.root.position.set(...SILLA_ARM.position);
  root.add(arm.root);
  // silla nueva: misma malla de la biblioteca; cada pieza crece desde su base mientras el robot la construye
  const newChair = buildFurnitureMesh(FURNITURE_LIBRARY[SILLA_NEW_CHAIR.id], { castShadow: opts.shadows });
  newChair.position.set(...SILLA_NEW_CHAIR.position);
  newChair.rotation.y = SILLA_NEW_CHAIR.rotY;
  root.add(newChair);
  const parts = SILLA_NEW_CHAIR_PARTS.map((id) => newChair.getObjectByName(id) as THREE.Mesh | undefined);
  const extras = newChair.children.filter((c) => !SILLA_NEW_CHAIR_PARTS.includes(c.name as (typeof SILLA_NEW_CHAIR_PARTS)[number]));
  const base = parts.map((m) => (m ? { y: m.position.y, half: ((m.geometry as THREE.BufferGeometry).boundingBox ?? ((m.geometry as THREE.BufferGeometry).computeBoundingBox(), m.geometry.boundingBox!)).max.y } : null));
  const poof = buildPoof({ radius: 0.42 });
  poof.root.position.set(...SILLA_PLACEMENT.position);
  root.add(poof.root);
  const confetti = buildConfetti({
    emitters: [
      [SILLA_SCIENTISTS.cientifica.pos[0] + 0.25, 1.35, SILLA_SCIENTISTS.cientifica.pos[2] + 0.15],
      [SILLA_SCIENTISTS.cientifico.pos[0] - 0.25, 1.35, SILLA_SCIENTISTS.cientifico.pos[2] + 0.15],
      [0, 2.3, 0.4],
    ],
    count: 200,
    floorY: sillaFloorY,
  });
  root.add(confetti.root);
  const money = buildMoneyRain({ center: [-0.15, 0, -0.25], half: [1.5, 1.2], count: 120, topY: 2.9, durationSec: 2.6, floorY: sillaFloorY });
  root.add(money.root);
  // casco y martillo en los sockets del rig de Daniel (siguen a la cabeza y a la mano)
  const P = opts.daniel.proportions as unknown as { headH: number; headW?: number };
  const hat = buildHardHat({ headRadius: Math.max(0.095, (P.headW ?? P.headH * 0.82) * 0.5 + 0.012) });
  hat.root.position.set(0, 0.035, -0.008);
  hat.root.rotation.x = -0.08;
  opts.daniel.sockets.head.add(hat.root);
  const hammer = buildHammer();
  // el mango sale del puño hacia los nudillos; la cabeza golpea hacia delante de la mano
  hammer.root.rotation.set(Math.PI / 2, 0, 0);
  opts.daniel.sockets.hand_r.add(hammer.root);

  return {
    root,
    update: (s, t) => {
      opts.chair.visible = s.chairScale > 0.001;
      opts.chair.scale.setScalar(Math.max(0.001, s.chairScale));
      poof.update({ u: s.poof });
      dam.update({ rise: s.dam.rise, flow: s.dam.flow, turbineAngle: s.dam.turbineAngle, t, power: s.dam.power });
      cable.root.visible = s.dam.rise >= 1;
      cable.update({ power: s.cable.power, t });
      arm.update({ appear: s.arm.appear, tip: s.arm.tip, weld: s.arm.weld, t });
      let any = false;
      parts.forEach((m, i) => {
        if (!m) return;
        const g = s.newChair.parts[i] ?? 0;
        m.visible = g > 0.001;
        any ||= m.visible;
        // crece desde abajo (la base de la pieza se queda en su sitio)
        const k = Math.max(0.001, g);
        m.scale.set(1, k, 1);
        const b = base[i]!;
        m.position.y = b.y - b.half * (1 - k);
      });
      const done = s.newChair.parts.every((g) => g >= 1);
      extras.forEach((c) => (c.visible = done));
      newChair.visible = any;
      confetti.update(s.confetti);
      money.update(s.money);
      hat.update({ visible: s.hardHat });
      hammer.update({ visible: s.hammer });
    },
    obstacles: (s) => {
      const obs: CameraObstacle[] = [];
      if (s.dam.rise > 0.5) {
        const bb = dam.boundsLocal;
        const [px, , pz] = SILLA_DAM.position;
        obs.push({ kind: 'inside', test: (p, m) => p[0] > px + bb.min[0] - m && p[0] < px + bb.max[0] + m && p[2] > pz + bb.min[2] - m && p[2] < pz + bb.max[2] - 0.7 + m && p[1] < bb.max[1] + m });
      }
      if (s.arm.appear > 0) obs.push({ kind: 'sphere', c: [SILLA_ARM.position[0], SILLA_ARM.position[1] + 0.35, SILLA_ARM.position[2]], r: 0.3 });
      if (s.newChair.parts.some((g) => g > 0)) {
        const spec = FURNITURE_LIBRARY[SILLA_NEW_CHAIR.id];
        obs.push({ kind: 'inside', test: (p, m) => furniturePenetration(spec, worldToFurniture(SILLA_NEW_CHAIR, p), m).depth > 0 });
      }
      return obs;
    },
    dispose: () => {
      opts.daniel.sockets.head.remove(hat.root);
      opts.daniel.sockets.hand_r.remove(hammer.root);
      for (const h of [dam, cable, arm, poof, confetti, money, hat, hammer]) h.dispose();
      newChair.traverse((o) => {
        const m = o as THREE.Mesh;
        if (m.isMesh) {
          m.geometry.dispose();
          (Array.isArray(m.material) ? m.material : [m.material]).forEach((x) => x.dispose());
        }
      });
    },
  };
}
