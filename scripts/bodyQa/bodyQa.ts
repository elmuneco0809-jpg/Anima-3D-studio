/**
 * Body QA sheet (Human Presence 2.1): renderiza cuerpo entero con la capa corporal conversacional
 * (`evaluateConversationBody`) en distintas acciones para revisar poses, manos y convenciones del rig.
 * Uso (dev): vite → /scripts/bodyQa/index.html?char=elena|daniel&states=reposo,habla,...&views=front,three
 * Al terminar expone window.__faceQaDone = true (mismo capturador que faceQa).
 */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { buildStylizedHumanRig } from '../../src/humanStudio/StylizedHumanBuilder';
import { createDanielProfile, createElenaProfile } from '../../src/humanStudio/humanPresets';
import type { PhysicalActorFrame } from '../../src/humanStudio/humanAnimationEngine';
import {
  CONVERSATION_TEMPERAMENTS,
  evaluateConversationBody,
  type ConversationBodyAction,
  type ConversationBodyActionId,
} from '../../src/humanStudio/humanConversationBody';

const params = new URLSearchParams(location.search);
const charId = params.get('char') ?? 'elena';
const views = (params.get('views') ?? 'front,three').split(',');
const cellW = Number(params.get('w') ?? 220);
const cellH = Number(params.get('h') ?? 360);
const T = Number(params.get('t') ?? 3.0);

interface BodyState {
  label: string;
  speaking?: boolean;
  energy?: number;
  listening?: boolean;
  action?: ConversationBodyActionId;
  /** Acciones simultáneas adicionales (p. ej. sentado + mirar_telefono). */
  extra?: ConversationBodyActionId[];
  t?: number;
}
const STATES: BodyState[] = [
  { label: 'reposo' },
  { label: 'habla', speaking: true, energy: 0.8 },
  { label: 'escucha', listening: true },
  { label: 'ajustar_ropa', action: 'ajustar_ropa' },
  { label: 'mirar_telefono', action: 'mirar_telefono' },
  { label: 'guardar_telefono', action: 'guardar_telefono' },
  { label: 'manos_nerviosas', action: 'manos_nerviosas' },
  { label: 'manos_juntas', action: 'manos_juntas' },
  { label: 'saludar', action: 'saludar' },
  { label: 'risa', action: 'risa' },
  { label: 'suspiro', action: 'suspiro' },
  { label: 'nuca', action: 'nuca' },
  { label: 'tocar_brazo', action: 'tocar_brazo' },
  { label: 'senalar', action: 'senalar' },
  { label: 'sentado', action: 'sentado' },
  { label: 'sentado_telefono', action: 'sentado', extra: ['mirar_telefono'] },
  { label: 'sentado_guardar', action: 'sentado', extra: ['guardar_telefono'], t: 3.6 },
  { label: 'tomar_manija', action: 'tomar_manija' },
];
const filter = params.get('states');
const states = filter ? STATES.filter((s) => filter.split(',').includes(s.label)) : STATES;

const profile = charId === 'daniel' ? createDanielProfile() : createElenaProfile();
const temperament = charId === 'daniel' ? CONVERSATION_TEMPERAMENTS.daniel_nervioso : CONVERSATION_TEMPERAMENTS.elena_tranquila;

const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(1);
renderer.setSize(cellW, cellH);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.outputColorSpace = THREE.SRGBColorSpace;
const scene = new THREE.Scene();
scene.background = new THREE.Color('#d9d4cf');
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
scene.add(new THREE.HemisphereLight('#fff3e6', '#5b4a40', 0.9));
const key = new THREE.DirectionalLight('#ffe2c4', 1.6);
key.position.set(1.2, 2.2, 2.4);
scene.add(key);
const floor = new THREE.Mesh(new THREE.CircleGeometry(1.2, 32), new THREE.MeshStandardMaterial({ color: '#b9b1a8' }));
floor.rotation.x = -Math.PI / 2;
scene.add(floor);
const bench = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.06, 0.4), new THREE.MeshStandardMaterial({ color: '#8a5a3c' }));
bench.visible = false;
scene.add(bench);
// Marcador de la manija (verifica que la palma llegue al objetivo)
const handleMarker = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.2, 0.05), new THREE.MeshStandardMaterial({ color: '#d4b26a' }));
handleMarker.visible = false;
scene.add(handleMarker);

const rig = buildStylizedHumanRig(profile, { lod: 0, castShadow: false });
scene.add(rig.root);
const camera = new THREE.PerspectiveCamera(30, cellW / cellH, 0.05, 20);

function frameFor(s: BodyState, t: number): PhysicalActorFrame {
  const actions: ConversationBodyAction[] = [];
  if (s.action) {
    actions.push({
      id: s.action,
      startSec: t - 1.2,
      endSec: t + 1.5,
      targetLocal:
        s.action === 'tocar_brazo'
          ? { x: -0.32, y: 1.12, z: 0.5 }
          : s.action === 'senalar'
            ? { x: -0.8, y: 1.1, z: 1.5 }
            : s.action === 'tomar_manija'
              ? { x: -0.27, y: 1.02, z: 0.42 }
              : undefined,
    });
  }
  for (const id of s.extra ?? []) actions.push({ id, startSec: t - 1.2, endSec: t + 1.5 });
  const out = evaluateConversationBody({
    t,
    seed: charId === 'daniel' ? 2 : 1,
    props: rig.proportions,
    temperament,
    speaking: !!s.speaking,
    speechEnergy: s.energy ?? 0,
    speechTime: s.speaking ? 1.1 : -1,
    listening: !!s.listening,
    partnerHeadLocal: { x: 0, y: 1.5, z: 1.1 },
    actions,
    seatHeight: 0.46,
  });
  bench.visible = s.action === 'sentado';
  if (s.action === 'tomar_manija') {
    handleMarker.visible = true;
    handleMarker.position.set(-0.27, 1.02, 0.42);
  } else handleMarker.visible = false;
  bench.position.set(0, 0.46 - 0.03, out.pelvisPos[2] - 0.02);
  const expr = Object.entries(out.expressionHints).sort((a, b) => b[1] - a[1])[0];
  return {
    rootPos: [0, 0, 0],
    rootRotY: 0,
    pelvisPos: out.pelvisPos,
    jointOverrides: out.joints,
    leftArmIK: out.leftArmIK,
    rightArmIK: out.rightArmIK,
    leftHandPose: out.leftHandPose,
    rightHandPose: out.rightHandPose,
    leftHandFingers: out.leftHandFingers,
    rightHandFingers: out.rightHandFingers,
    expression: (expr?.[0] as PhysicalActorFrame['expression']) ?? 'sonrisa_leve',
    expressionWeight: expr ? Math.max(0.4, expr[1]) : 0.6,
    face: out.face,
    gazeYawDeg: out.gazeOffsetDeg.yaw,
    gazePitchDeg: out.gazeOffsetDeg.pitch,
  };
}

const sheet = document.getElementById('sheet') as HTMLCanvasElement;
const labelH = 18;
sheet.width = cellW * states.length;
sheet.height = (cellH + labelH) * views.length;
const ctx = sheet.getContext('2d')!;
ctx.fillStyle = '#1b1d22';
ctx.fillRect(0, 0, sheet.width, sheet.height);
views.forEach((view, row) => {
  states.forEach((s, col) => {
    const t = s.t ?? T;
    rig.applyPhysicalActorFrame(frameFor(s, t), t, 0);
    rig.root.updateMatrixWorld(true);
    const yaw = view === 'three' ? THREE.MathUtils.degToRad(40) : view === 'side' ? THREE.MathUtils.degToRad(90) : 0;
    const target = new THREE.Vector3(0, Number(params.get('ty') ?? 0.9), 0);
    const dist = Number(params.get('dist') ?? 4.2);
    camera.position.set(Math.sin(yaw) * dist, 1.0, Math.cos(yaw) * dist);
    camera.lookAt(target);
    renderer.render(scene, camera);
    const y0 = row * (cellH + labelH);
    ctx.drawImage(renderer.domElement, col * cellW, y0 + labelH);
    ctx.fillStyle = '#e5e7eb';
    ctx.font = '12px system-ui, sans-serif';
    ctx.fillText(`${charId} · ${view} · ${s.label}`, col * cellW + 6, y0 + 13);
  });
});
(window as unknown as { __faceQaDone: boolean }).__faceQaDone = true;
(window as unknown as { __faceQaTris: number }).__faceQaTris = rig.triangleCount;
