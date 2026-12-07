/**
 * Face QA sheet (Human Presence 2.1): renderiza primeros planos de los personajes humanos con distintas
 * expresiones y visemas para revisar integración de boca, labios, mandíbula, ojos y cejas.
 * Uso (dev): vite → /scripts/faceQa/index.html?char=elena|daniel|pedro&views=front,three
 * Al terminar expone window.__faceQaDone = true (para capturas automáticas con Playwright).
 */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { buildStylizedHumanRig } from '../../src/humanStudio/StylizedHumanBuilder';
import {
  createDanielProfile,
  createElenaProfile,
  createPedroProfile,
} from '../../src/humanStudio/humanPresets';
import type { PhysicalActorFrame } from '../../src/humanStudio/humanAnimationEngine';
import type { HumanExpressionId, HumanVisemeId } from '../../src/humanStudio/humanTypes';

interface QaState {
  label: string;
  expression: HumanExpressionId;
  weight: number;
  viseme?: HumanVisemeId;
  visemeStrength?: number;
}

const STATES: QaState[] = [
  { label: 'neutral', expression: 'neutral', weight: 1 },
  { label: 'sonrisa', expression: 'sonrisa', weight: 1 },
  { label: 'alegria', expression: 'alegria', weight: 1 },
  { label: 'A', expression: 'neutral', weight: 1, viseme: 'A', visemeStrength: 1 },
  { label: 'E', expression: 'neutral', weight: 1, viseme: 'E', visemeStrength: 1 },
  { label: 'O', expression: 'neutral', weight: 1, viseme: 'O', visemeStrength: 1 },
  { label: 'MBP+alegria', expression: 'alegria', weight: 1, viseme: 'MBP', visemeStrength: 1 },
  { label: 'FV', expression: 'neutral', weight: 1, viseme: 'FV', visemeStrength: 1 },
  { label: 'sorpresa', expression: 'sorpresa', weight: 1 },
  { label: 'tristeza', expression: 'tristeza', weight: 1 },
  { label: 'verguenza', expression: 'verguenza', weight: 1 },
  { label: 'risa', expression: 'risa', weight: 1 },
  { label: 'sonrisa_leve', expression: 'sonrisa_leve', weight: 1 },
  { label: 'nerviosismo', expression: 'nerviosismo', weight: 1 },
  { label: 'afecto', expression: 'afecto', weight: 1 },
  { label: 'incomodidad', expression: 'incomodidad', weight: 1 },
  { label: 'escucha', expression: 'escucha', weight: 1 },
  { label: 'U', expression: 'neutral', weight: 1, viseme: 'U', visemeStrength: 1 },
];

const params = new URLSearchParams(location.search);
const charId = params.get('char') ?? 'elena';
const views = (params.get('views') ?? 'front,three').split(',');
const cellW = Number(params.get('w') ?? 260);
const cellH = Number(params.get('h') ?? 300);
const stateFilter = params.get('states');
const states = stateFilter ? STATES.filter((s) => stateFilter.split(',').includes(s.label)) : STATES;

const profile =
  charId === 'daniel' ? createDanielProfile() : charId === 'pedro' ? createPedroProfile() : createElenaProfile();

const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(1);
renderer.setSize(cellW, cellH);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
renderer.outputColorSpace = THREE.SRGBColorSpace;

const scene = new THREE.Scene();
scene.background = new THREE.Color('#d9d4cf');
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
scene.add(new THREE.HemisphereLight('#fff3e6', '#5b4a40', 0.9));
const key = new THREE.DirectionalLight('#ffe2c4', 1.6);
key.position.set(1.2, 2.2, 2.4);
scene.add(key);
const fill = new THREE.DirectionalLight('#cfe0ff', 0.45);
fill.position.set(-2, 1, 1.5);
scene.add(fill);

const rig = buildStylizedHumanRig(profile, { lod: (Number(params.get('lod') ?? 0) as 0 | 1 | 2), castShadow: false });
// Depuración: ?tint=EyeSclera:ff0000,EyeUpperLid:00ff00 recolorea mallas por nombre; ?hide=Nombre1,Nombre2 las oculta.
// ?lod=1|2 prueba los niveles de detalle.
{
  const tint = new Map((params.get('tint') ?? '').split(',').filter(Boolean).map((e) => e.split(':') as [string, string]));
  const hide = new Set((params.get('hide') ?? '').split(',').filter(Boolean));
  rig.root.traverse((o) => {
    const m = o as THREE.Mesh;
    if (hide.has(o.name)) o.visible = false;
    if (m.isMesh && tint.has(o.name)) {
      const mat = (m.material as THREE.MeshStandardMaterial).clone();
      mat.map = null;
      mat.vertexColors = false;
      mat.color.set('#' + tint.get(o.name));
      m.material = mat;
    }
  });
}
scene.add(rig.root);
const hipY = rig.proportions.hipY;

const camera = new THREE.PerspectiveCamera(24, cellW / cellH, 0.05, 20);
const headPos = new THREE.Vector3();

function frameFor(state: QaState): PhysicalActorFrame {
  return {
    rootPos: [0, 0, 0],
    rootRotY: 0,
    pelvisPos: [0, hipY, 0],
    jointOverrides: {},
    leftArmIK: null,
    rightArmIK: null,
    leftHandPose: 'relajada',
    rightHandPose: 'relajada',
    expression: state.expression,
    expressionWeight: state.weight,
    viseme: state.viseme,
    visemeStrength: state.visemeStrength ?? 0,
    gazeYawDeg: 0,
    gazePitchDeg: 0,
  };
}

const sheet = document.getElementById('sheet') as HTMLCanvasElement;
const labelH = 18;
sheet.width = cellW * states.length;
sheet.height = (cellH + labelH) * views.length;
const ctx = sheet.getContext('2d')!;
ctx.fillStyle = '#1b1d22';
ctx.fillRect(0, 0, sheet.width, sheet.height);

// Tiempo fijo con ojos abiertos (evita parpadeo aleatorio en la captura).
const T = Number(params.get('t') ?? 0.37);
views.forEach((view, row) => {
  states.forEach((state, col) => {
    rig.applyPhysicalActorFrame(frameFor(state), T, 0);
    rig.root.updateMatrixWorld(true);
    rig.getHeadWorldPosition(headPos);
    const yaw = view === 'three' ? THREE.MathUtils.degToRad(38) : view === 'side' ? THREE.MathUtils.degToRad(80) : 0;
    const dist = Number(params.get('dist') ?? 0.95);
    const target = headPos.clone().add(new THREE.Vector3(0, -0.035, 0));
    camera.position.set(target.x + Math.sin(yaw) * dist, target.y + 0.02, target.z + Math.cos(yaw) * dist);
    camera.lookAt(target);
    renderer.render(scene, camera);
    const y0 = row * (cellH + labelH);
    ctx.drawImage(renderer.domElement, col * cellW, y0 + labelH);
    ctx.fillStyle = '#e5e7eb';
    ctx.font = '12px system-ui, sans-serif';
    ctx.fillText(`${charId} · ${view} · ${state.label}`, col * cellW + 6, y0 + 13);
  });
});

(window as unknown as { __faceQaDone: boolean }).__faceQaDone = true;
(window as unknown as { __faceQaTris: number }).__faceQaTris = rig.triangleCount;
