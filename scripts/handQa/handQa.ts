/**
 * Hand QA (HP2.2): primeros planos de las manos en instantes REALES de «Plática antes de entrar», con el agarre por
 * dedo resuelto (teléfono en la mano, manija, mano sobre el brazo). Dibuja además la forma de agarre (translúcida).
 * Uso (dev): /scripts/handQa/index.html?shots=1:D:R,45.4:D:R,37.6:E:L&views=palm,thumb,eye&w=360&h=300&dist=0.32
 * Al terminar expone window.__faceQaDone = true (mismo capturador que faceQa).
 */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { buildStylizedHumanRig } from '../../src/humanStudio/StylizedHumanBuilder';
import { computeStylizedHumanProportions } from '../../src/humanStudio/humanPresets';
import { resolveCastCharacterProfile } from '../../src/cinema/elUltimoGolpe/elUltimoGolpeProduction';
import { renderFrecuencia404MasterAudio } from '../../src/cinema/audioStudioDemo/frecuencia404Timeline';
import {
  PLATICA_PHONE_BOX,
  createPlaticaEntradaProject,
  evaluatePlaticaEntradaScene,
} from '../../src/cinema/platicaEntrada/platicaEntradaProduction';
import type { HandGraspTarget } from '../../src/humanStudio/humanAnimationEngine';

const params = new URLSearchParams(location.search);
const shots = (params.get('shots') ?? '1:D:R').split(',').map((s) => {
  const [t, who, hand] = s.split(':');
  return { t: Number(t), who: who === 'E' ? 'E' : 'D', hand: hand === 'L' ? 'L' : 'R' } as const;
});
const views = (params.get('views') ?? 'palm,thumb,eye').split(',');
const cellW = Number(params.get('w') ?? 360);
const cellH = Number(params.get('h') ?? 300);
const dist = Number(params.get('dist') ?? 0.32);
const lod = Number(params.get('lod') ?? 0) as 0 | 1 | 2;
const showShape = params.get('shape') !== '0';

const ep = resolveCastCharacterProfile('elena-adult-f');
const dp = resolveCastCharacterProfile('daniel');
const E = buildStylizedHumanRig(ep, { lod });
const D = buildStylizedHumanRig(dp, { lod });
const project = createPlaticaEntradaProject();
const audio = renderFrecuencia404MasterAudio(project);
const eP = computeStylizedHumanProportions(ep);
const dP = computeStylizedHumanProportions(dp);

const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(1);
renderer.setSize(cellW, cellH);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.outputColorSpace = THREE.SRGBColorSpace;
const scene = new THREE.Scene();
scene.background = new THREE.Color('#d9d4cf');
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
const key = new THREE.DirectionalLight('#ffffff', 1.6);
key.position.set(1.5, 3, 2);
scene.add(key, new THREE.HemisphereLight('#ffffff', '#776655', 0.5));
scene.add(E.root, D.root);
if (params.get('ground') === '1') {
  const grid = new THREE.GridHelper(20, 80, '#8a8580', '#b5b0aa');
  grid.position.y = 0.0005;
  scene.add(grid);
}
const camera = new THREE.PerspectiveCamera(35, cellW / cellH, 0.01, 20);

// Teléfono (mismo modelo que el viewport) en hand_r de Daniel
const phone = new THREE.Group();
{
  const ph = PLATICA_PHONE_BOX.halfExtents;
  const body = new THREE.Mesh(new THREE.BoxGeometry(ph.x * 2, ph.y * 2, ph.z * 2), new THREE.MeshStandardMaterial({ color: '#1f2937', roughness: 0.38, metalness: 0.35 }));
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.06, 0.124), new THREE.MeshStandardMaterial({ color: '#9cc7ff', emissive: '#7fb2ff', emissiveIntensity: 0.55 }));
  screen.position.z = 0.0048;
  phone.add(body, screen);
  phone.position.set(PLATICA_PHONE_BOX.center.x, PLATICA_PHONE_BOX.center.y, PLATICA_PHONE_BOX.center.z);
  phone.quaternion.set(...PLATICA_PHONE_BOX.quaternion);
  D.sockets.hand_r.add(phone);
}
const shapeMat = new THREE.MeshBasicMaterial({ color: '#ff3d7f', transparent: true, opacity: 0.28, depthWrite: false });
let shapeMesh: THREE.Mesh | null = null;
function drawShape(g: HandGraspTarget | null | undefined): void {
  if (shapeMesh) {
    scene.remove(shapeMesh);
    shapeMesh.geometry.dispose();
    shapeMesh = null;
  }
  if (!g || !showShape || g.space !== 'world') return;
  const sh = g.shape;
  const V = (v: { x: number; y: number; z: number }) => new THREE.Vector3(v.x, v.y, v.z);
  if (sh.kind === 'cylinder') {
    shapeMesh = new THREE.Mesh(new THREE.CylinderGeometry(sh.radius, sh.radius, sh.halfLength * 2, 24), shapeMat);
    shapeMesh.position.copy(V(sh.center));
    shapeMesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), V(sh.axis).normalize());
  } else if (sh.kind === 'capsule') {
    const a = V(sh.a), b = V(sh.b);
    shapeMesh = new THREE.Mesh(new THREE.CapsuleGeometry(sh.radius, a.distanceTo(b), 6, 20), shapeMat);
    shapeMesh.position.copy(a.clone().add(b).multiplyScalar(0.5));
    shapeMesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
  } else if (sh.kind === 'box') {
    shapeMesh = new THREE.Mesh(new THREE.BoxGeometry(sh.halfExtents.x * 2, sh.halfExtents.y * 2, sh.halfExtents.z * 2), shapeMat);
    shapeMesh.position.copy(V(sh.center));
    if (sh.quaternion) shapeMesh.quaternion.set(...sh.quaternion);
  } else if (sh.kind === 'sphere') {
    shapeMesh = new THREE.Mesh(new THREE.SphereGeometry(sh.radius, 20, 14), shapeMat);
    shapeMesh.position.copy(V(sh.center));
  }
  if (shapeMesh) scene.add(shapeMesh);
}

const sheet = document.getElementById('sheet') as HTMLCanvasElement;
const labelH = 34;
sheet.width = cellW * shots.length;
sheet.height = (cellH + labelH) * views.length;
const ctx = sheet.getContext('2d')!;
ctx.fillStyle = '#1b1d22';
ctx.fillRect(0, 0, sheet.width, sheet.height);
const report: string[] = [];
shots.forEach((shot, col) => {
  const ev = evaluatePlaticaEntradaScene({ timeSec: shot.t, project, elenaProps: eP, danielProps: dP, visemeMap: audio.visemeMap, scheduledDialogues: audio.schedulePlan.entries, effectiveDurationSec: audio.effectiveDurationSec });
  for (const [rig, a] of [[E, ev.elena], [D, ev.daniel]] as const) {
    rig.root.position.set(a.worldPos[0], a.worldPos[1], a.worldPos[2]);
    rig.root.rotation.y = a.worldYaw;
    rig.applyPhysicalActorFrame(a.frame, shot.t, 0);
  }
  scene.updateMatrixWorld(true);
  const rig = shot.who === 'E' ? E : D;
  const act = shot.who === 'E' ? ev.elena : ev.daniel;
  const g = shot.hand === 'L' ? act.frame.leftGrasp : act.frame.rightGrasp;
  phone.visible = ev.daniel.frame.rightGrasp?.space === 'socket';
  drawShape(g);
  const hand = shot.hand === 'L' ? rig.hands.left : rig.hands.right;
  const side = shot.hand === 'L' ? 1 : -1;
  const lg = g ? hand.lastGrasp : null;
  const info = lg ? Object.entries(lg).map(([f, r]) => `${f[0]}${r.contacts.map((c) => (c ? '●' : '○')).join('')}${(r.minGap * 1000).toFixed(0)}`).join(' ') : 'sin agarre';
  report.push(`${shot.t}s ${shot.who}${shot.hand}: ${info}`);
  const target = new THREE.Vector3();
  hand.graspAnchor.getWorldPosition(target);
  if (views[0] === 'face') {
    rig.sockets.head.getWorldPosition(target);
    target.y -= Number(params.get('fy') ?? 0.13);
  }
  if (views[0] === 'body' || views[0].startsWith('bodyfront')) {
    rig.root.getWorldPosition(target);
    target.y = Number(params.get('ty') ?? 0.82);
  }
  const q = new THREE.Quaternion();
  hand.root.getWorldQuaternion(q);
  const palm = new THREE.Vector3(-side, 0, 0).applyQuaternion(q);
  const thumbDir = new THREE.Vector3(0, 0, 1).applyQuaternion(q);
  const fingers = new THREE.Vector3(0, -1, 0).applyQuaternion(q);
  const eye = new THREE.Vector3();
  rig.sockets.head.getWorldPosition(eye);
  views.forEach((view, row) => {
    let dir: THREE.Vector3;
    if (view === 'palm') dir = palm.clone();
    else if (view === 'back') dir = palm.clone().negate();
    else if (view === 'thumb') dir = thumbDir.clone();
    else if (view === 'tips') dir = fingers.clone();
    else if (view === 'eye') dir = eye.clone().sub(target).normalize();
    else if (view === 'side1' || view === 'side2') { const h = new THREE.Vector3(rig.root.position.x - target.x, 0, rig.root.position.z - target.z).normalize(); dir = h.applyAxisAngle(new THREE.Vector3(0, 1, 0), view === 'side1' ? 0.75 : -0.75).add(new THREE.Vector3(0, -0.15, 0)).normalize(); }
    else if (view === 'face') dir = new THREE.Vector3(Math.sin(rig.root.rotation.y + 0.35), 0.05, Math.cos(rig.root.rotation.y + 0.35)).normalize();
    else if (view === 'bodyfront2') dir = new THREE.Vector3(Math.sin(rig.root.rotation.y - 0.7), 0.1, Math.cos(rig.root.rotation.y - 0.7)).normalize();
    else if (view === 'body') dir = new THREE.Vector3(Math.cos(rig.root.rotation.y), 0.08, -Math.sin(rig.root.rotation.y)).normalize();
    else if (view === 'bodyfront') dir = new THREE.Vector3(Math.sin(rig.root.rotation.y + 0.5), 0.1, Math.cos(rig.root.rotation.y + 0.5)).normalize();
    else if (view === 'top') dir = new THREE.Vector3(0.001, 1, 0);
    else if (view === 'ext') dir = new THREE.Vector3(Math.sin(rig.root.rotation.y + 1.2), 0.35, Math.cos(rig.root.rotation.y + 1.2)).normalize();
    else if (view === 'ext2') dir = new THREE.Vector3(Math.sin(rig.root.rotation.y - 0.9), 0.25, Math.cos(rig.root.rotation.y - 0.9)).normalize();
    else dir = new THREE.Vector3(0.3, 0.4, 1).normalize();
    camera.position.copy(target).addScaledVector(dir.normalize(), dist);
    camera.up.set(0, 1, 0);
    if (Math.abs(dir.y) > 0.95) camera.up.copy(thumbDir);
    camera.lookAt(target);
    renderer.render(scene, camera);
    const y0 = row * (cellH + labelH);
    ctx.drawImage(renderer.domElement, col * cellW, y0 + labelH);
    ctx.fillStyle = '#e5e7eb';
    ctx.font = '11px system-ui, sans-serif';
    ctx.fillText(`${shot.who === 'E' ? 'Elena' : 'Daniel'} ${shot.hand} · t=${shot.t}s · ${view}`, col * cellW + 6, y0 + 13);
    ctx.fillText(info, col * cellW + 6, y0 + 28);
  });
});
console.log(report.join('\n'));
(window as unknown as { __faceQaDone: boolean }).__faceQaDone = true;
(window as unknown as { __faceQaTris: string }).__faceQaTris = report.join(' | ');
