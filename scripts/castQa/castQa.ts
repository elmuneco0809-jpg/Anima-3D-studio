/**
 * Cast QA sheet (Human Presence 2.3): elenco por edad/forma de rostro y catálogo de peinados.
 * Uso (dev): vite → /scripts/castQa/index.html?cast=nino,nina,adol_m,...&views=head,three,body
 *            /scripts/castQa/index.html?base=mujer_joven&hairs=all&views=head,back
 * Al terminar expone window.__faceQaDone = true (mismo capturador que faceQa).
 */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { buildStylizedHumanRig } from '../../src/humanStudio/StylizedHumanBuilder';
import {
  createDanielProfile,
  createElenaProfile,
  createHumanProfileFromBaseMesh,
  HUMAN_HAIR_STYLES,
} from '../../src/humanStudio/humanPresets';
import type { HumanBaseMeshId, HumanCharacterProfile, HumanHairStyleId } from '../../src/humanStudio/humanTypes';

const params = new URLSearchParams(location.search);
const views = (params.get('views') ?? 'head,three,body').split(',');
const cellW = Number(params.get('w') ?? 240);
const cellH = Number(params.get('h') ?? 300);

const CAST: Record<string, () => HumanCharacterProfile> = {
  elena: createElenaProfile,
  daniel: createDanielProfile,
  nino: () => createHumanProfileFromBaseMesh('nino', 'Niño'),
  nina: () => createHumanProfileFromBaseMesh('nina', 'Niña'),
  adol_m: () => createHumanProfileFromBaseMesh('adolescente_m', 'Adol. M'),
  adol_f: () => createHumanProfileFromBaseMesh('adolescente_f', 'Adol. F'),
  hombre: () => createHumanProfileFromBaseMesh('hombre_adulto', 'Hombre'),
  mujer: () => createHumanProfileFromBaseMesh('mujer_adulta', 'Mujer'),
  mayor_m: () => createHumanProfileFromBaseMesh('adulto_mayor_m', 'Mayor M'),
  mayor_f: () => createHumanProfileFromBaseMesh('adulto_mayor_f', 'Mayor F'),
};

interface Cell {
  label: string;
  profile: HumanCharacterProfile;
}
const cells: Cell[] = [];
const hairsParam = params.get('hairs');
if (hairsParam) {
  const base = (params.get('base') ?? 'mujer_joven') as HumanBaseMeshId;
  const all = HUMAN_HAIR_STYLES.map((o) => o.id as HumanHairStyleId);
  const list = hairsParam === 'all' ? all : (hairsParam.split(',') as HumanHairStyleId[]);
  for (const style of list) {
    const p = createHumanProfileFromBaseMesh(base, style);
    p.hair.style = style;
    if (params.get('color')) p.hair.color = `#${params.get('color')}`;
    cells.push({ label: style, profile: p });
  }
} else {
  for (const id of (params.get('cast') ?? 'nino,nina,adol_m,adol_f,elena,daniel,mayor_m,mayor_f').split(',')) {
    const make = CAST[id];
    if (make) cells.push({ label: id, profile: make() });
  }
}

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
const camera = new THREE.PerspectiveCamera(30, cellW / cellH, 0.02, 30);

const sheet = document.getElementById('sheet') as HTMLCanvasElement;
const labelH = 18;
sheet.width = cellW * cells.length;
sheet.height = (cellH + labelH) * views.length;
const ctx = sheet.getContext('2d')!;
ctx.fillStyle = '#1b1d22';
ctx.fillRect(0, 0, sheet.width, sheet.height);
let tris = 0;
cells.forEach((cell, col) => {
  const rig = buildStylizedHumanRig(cell.profile, { lod: 0, castShadow: false });
  scene.add(rig.root);
  rig.applyPhysicalActorFrame(
    {
      rootPos: [0, 0, 0],
      rootRotY: 0,
      pelvisPos: [0, rig.proportions.hipY, 0],
      jointOverrides: {},
      leftArmIK: null,
      rightArmIK: null,
      leftHandPose: 'relajada',
      rightHandPose: 'relajada',
      expression: 'sonrisa_leve',
      expressionWeight: 0.6,
    },
    1,
    0
  );
  rig.root.updateMatrixWorld(true);
  tris = Math.max(tris, rig.triangleCount);
  const p = rig.proportions;
  views.forEach((view, row) => {
    const head = view === 'head' || view === 'back' || view === 'side' || view === 'headthree';
    const yaw =
      view === 'three' || view === 'headthree' ? THREE.MathUtils.degToRad(35) : view === 'back' ? Math.PI : view === 'side' ? Math.PI / 2 : 0;
    const ty = head ? p.headCenterY : view === 'body' ? p.totalHeight * 0.5 : p.headCenterY - p.headH * 0.9;
    const dist = head ? p.headH * 5.2 : view === 'body' ? p.totalHeight * 2.35 : p.headH * 9;
    camera.position.set(Math.sin(yaw) * dist, ty + (head ? 0.01 : 0.05), Math.cos(yaw) * dist);
    camera.lookAt(0, ty, 0);
    renderer.render(scene, camera);
    const y0 = row * (cellH + labelH);
    ctx.drawImage(renderer.domElement, col * cellW, y0 + labelH);
    ctx.fillStyle = '#e5e7eb';
    ctx.font = '12px system-ui, sans-serif';
    ctx.fillText(`${cell.label} · ${view} · ${p.totalHeight.toFixed(2)} m`, col * cellW + 6, y0 + 13);
  });
  scene.remove(rig.root);
  rig.dispose();
});
(window as unknown as { __faceQaDone: boolean }).__faceQaDone = true;
(window as unknown as { __faceQaTris: number }).__faceQaTris = tris;
