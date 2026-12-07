/**
 * Gait QA (HP2.3): tira de fotogramas de la marcha/carrera de pie plantado (fábrica de humanos).
 * Uso (dev): /scripts/gaitQa/index.html?who=elena&outfit=correr&mode=correr&speed=3.2&frames=8&view=side
 * La raíz avanza con la distancia (fase = distancia / zancada); el suelo marca 0.5 m para ver si el pie patina.
 */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { buildStylizedHumanRig } from '../../src/humanStudio/StylizedHumanBuilder';
import {
  applyOutfitPresetPreservingIdentity,
  createDanielProfile,
  createElenaProfile,
  UNIVERSAL_OUTFIT_PRESETS,
} from '../../src/humanStudio/humanPresets';
import { gaitCycleLength } from '../../src/humanStudio/humanPlantedGait';
import type { HumanLocomotionModeId } from '../../src/humanStudio/humanTypes';

const q = new URLSearchParams(location.search);
const W = Number(q.get('w') ?? 220);
const H = Number(q.get('h') ?? 300);
const frames = Number(q.get('frames') ?? 8);
const speed = Number(q.get('speed') ?? 3.2);
const mode = (q.get('mode') ?? 'correr') as HumanLocomotionModeId;
const view = q.get('view') ?? 'side';
let profile = (q.get('who') ?? 'elena') === 'daniel' ? createDanielProfile() : createElenaProfile();
const outfit = q.get('outfit');
if (outfit) {
  const preset = UNIVERSAL_OUTFIT_PRESETS.find((o) => o.id === `outfit-preset-${outfit}`);
  if (preset) profile = applyOutfitPresetPreservingIdentity(profile, preset);
}

const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(1);
renderer.setSize(W, H);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.outputColorSpace = THREE.SRGBColorSpace;
const scene = new THREE.Scene();
scene.background = new THREE.Color('#d9d4cf');
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;
scene.add(new THREE.HemisphereLight('#fff3e6', '#5b4a40', 0.9));
const key = new THREE.DirectionalLight('#ffe2c4', 1.6);
key.position.set(1.2, 2.2, 2.4);
scene.add(key);
// Suelo con marcas cada 0.5 m (para ver si el pie patina)
for (let i = -20; i <= 40; i++) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.002, 0.012), new THREE.MeshBasicMaterial({ color: i % 2 ? '#8a8178' : '#3d3832' }));
  m.position.set(0, 0.001, i * 0.5);
  scene.add(m);
}
const camera = new THREE.PerspectiveCamera(30, W / H, 0.02, 40);
const rig = buildStylizedHumanRig(profile, { lod: 0, castShadow: false });
scene.add(rig.root);
const p = rig.proportions;
const D = gaitCycleLength(p, speed);

const sheet = document.getElementById('sheet') as HTMLCanvasElement;
sheet.width = W * frames;
sheet.height = H + 18;
const ctx = sheet.getContext('2d')!;
ctx.fillStyle = '#1b1d22';
ctx.fillRect(0, 0, sheet.width, sheet.height);
for (let f = 0; f < frames; f++) {
  const c = f / frames;
  const dist = c * D;
  rig.root.position.set(0, 0, dist);
  rig.applyPhysicalActorFrame(
    {
      rootPos: [0, 0, dist],
      rootRotY: 0,
      pelvisPos: [0, p.hipY, 0],
      jointOverrides: {},
      leftArmIK: null,
      rightArmIK: null,
      leftHandPose: speed > 2.2 ? 'puno' : 'relajada',
      rightHandPose: speed > 2.2 ? 'puno' : 'relajada',
      expression: 'sonrisa_leve',
      expressionWeight: 0.5,
      locomotionOverride: mode,
      locomotionArmsWeight: 1,
      locomotionPhase: c,
      locomotionSpeed: speed,
      locomotionBlend: 1,
    },
    1 + c * (D / speed),
    1 / 30
  );
  rig.root.updateMatrixWorld(true);
  const yaw = view === 'side' ? Math.PI / 2 : view === 'front' ? 0 : THREE.MathUtils.degToRad(40);
  const dcam = p.totalHeight * 2.4;
  camera.position.set(Math.sin(yaw) * dcam, p.totalHeight * 0.5, dist + Math.cos(yaw) * dcam);
  camera.lookAt(0, p.totalHeight * 0.47, dist);
  renderer.render(scene, camera);
  ctx.drawImage(renderer.domElement, f * W, 18);
  ctx.fillStyle = '#e5e7eb';
  ctx.font = '12px system-ui, sans-serif';
  ctx.fillText(`${mode} ${speed} m/s · fase ${c.toFixed(2)}`, f * W + 6, 13);
}
(window as unknown as { __faceQaDone: boolean }).__faceQaDone = true;
(window as unknown as { __faceQaTris: number }).__faceQaTris = rig.triangleCount;
