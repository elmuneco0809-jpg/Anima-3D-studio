/**
 * Cast QA sheet (Human Presence 2.3): elenco por edad/forma de rostro y catálogo de peinados.
 * Uso (dev): vite → /scripts/castQa/index.html?cast=nino,nina,adol_m,...&views=head,three,body
 *            /scripts/castQa/index.html?base=mujer_joven&hairs=all&views=head,back
 *            /scripts/castQa/index.html?cast=mujer:curvilineo,hombre:sobrepeso&outfit=base-anatomica&views=body,torso,torsoside
 *            (forma corporal por personaje con `id:preset` — BODY_SHAPE_PRESETS — o para todos con ?shape=preset)
 *            HBD 4.1: `id:tipo+edad` con los tipos de cuerpo por sexo y edades de humanBodyPresets, p. ej.
 *            ?cast=mujer:mujer_gordita_con_curvas,hombre:hombre_musculoso+adulto_mayor,mujer:mujer_curvy+adolescente
 *            /scripts/castQa/index.html?cast=daniel:100kg@10@1.80m,daniel:100kg@35@1.80m&outfit=base-anatomica
 *            (composición: peso kg @ % de grasa [@ estatura m] — humanBodyComposition)
 * Al terminar expone window.__faceQaDone = true (mismo capturador que faceQa).
 */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { buildStylizedHumanRig } from '../../src/humanStudio/StylizedHumanBuilder';
import { applyFaceArchetype, applyFaceFeaturePreset, setFaceParam } from '../../src/humanStudio/humanFaceFeaturePresets';
import {
  createDanielProfile,
  createElenaProfile,
  createHumanProfileFromBaseMesh,
  generateRandomHumanProfile,
  HUMAN_HAIR_STYLES,
  HUMAN_POSE_PRESETS,
  UNIVERSAL_OUTFIT_PRESETS,
  applyOutfitPresetPreservingIdentity,
} from '../../src/humanStudio/humanPresets';
import { applyBodyShapePreset, enableBodyComposition } from '../../src/humanStudio/humanBodyShape';
import { AGE_PRESETS, HUMAN_BODY_TYPES, applyAgePreset, applyHumanBodyType, type AgePresetId } from '../../src/humanStudio/humanBodyPresets';
import type { HumanBaseMeshId, HumanCharacterProfile, HumanHairStyleId } from '../../src/humanStudio/humanTypes';

const params = new URLSearchParams(location.search);
const views = (params.get('views') ?? 'head,three,body').split(',');
const cellW = Number(params.get('w') ?? 240);
const cellH = Number(params.get('h') ?? 300);

const CAST: Record<string, () => HumanCharacterProfile> = {
  // dic-08: foto de referencia del usuario — pelo rizado castaño oscuro, barba corta, ojos azul grisáceo, cejas bajas,
  // mandíbula marcada, musculoso, playera blanca, brazos cruzados (todo con sistemas compartidos)
  rizado: () => {
    let p = applyHumanBodyType(createHumanProfileFromBaseMesh('hombre_adulto', 'rizado_corto'), 'hombre_musculoso');
    applyFaceArchetype(p, 'galan_cincelado');
    applyFaceFeaturePreset(p, 'frente_pomulos', 'pomulos_marcados');
    setFaceParam(p, 'face.noseLength', 1.06);
    setFaceParam(p, 'face.noseBridge', 1.06);
    setFaceParam(p, 'face.lipThickness', 0.95);
    setFaceParam(p, 'eyes.browThickness', 1.28);
    p = { ...p, identity: { ...p.identity, name: 'Rizado', shortName: 'Rizado' } };
    p.hair.style = 'rizado_corto';
    p.hair.color = '#33241b';
    p.hair.highlightColor = '#4a3527';
    p.eyes.browColor = '#2b1f18';
    p.facialHair.style = 'barba_corta';
    p.facialHair.color = '#2f2219';
    p.skin.skinColor = '#9c6648';
    p.eyes.irisColor = '#7d8fa3';
    p.performance.posePreset = 'brazos_cruzados';
    const o = p.outfits.find((x) => x.id === p.activeOutfitId)!;
    o.topStyle = 'camiseta';
    o.topColor = '#f4f4f2';
    o.bottomStyle = 'jeans';
    o.bottomColor = '#3b4a63';
    return p;
  },
  // dic-08: «un wey guapo, mandíbula marcada, mirada de cazador» (arquetipo compartido galan_cincelado)
  galan: () => {
    let p = applyHumanBodyType(createHumanProfileFromBaseMesh('hombre_adulto', 'corto_despeinado'), 'hombre_atletico');
    applyFaceArchetype(p, 'galan_cincelado');
    p = { ...p, identity: { ...p.identity, name: 'Galán', shortName: 'Galán' } };
    p.hair.style = 'corto_despeinado';
    p.hair.color = '#241b17';
    p.eyes.browColor = '#241b17';
    p.facialHair.style = 'barba_incipiente';
    p.facialHair.color = '#241b17';
    p.skin.skinColor = '#d49a6a';
    p.eyes.irisColor = '#4f6f8f';
    return p;
  },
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
} else if (params.get('gen')) {
  // dic-08: ?gen=12&seed=100[&base=hombre_adulto] — galería de humanos del generador (cada uno distinto de los anteriores)
  const n = Number(params.get('gen'));
  const seed0 = Number(params.get('seed') ?? 100);
  const genBase = (params.get('base') ?? undefined) as HumanBaseMeshId | undefined;
  const made: HumanCharacterProfile[] = [];
  for (let i = 0; i < n; i++) {
    const p = generateRandomHumanProfile(seed0 + i, { baseMesh: genBase, avoid: made });
    made.push(p);
    cells.push({ label: `${p.identity.shortName} · ${p.hair.style}`, profile: p });
  }
} else {
  for (const entry of (params.get('cast') ?? 'nino,nina,adol_m,adol_f,elena,daniel,mayor_m,mayor_f').split(',')) {
    const [id, shapeId] = entry.split(':') as [string, string | undefined];
    const make = CAST[id];
    if (!make) continue;
    let profile = make();
    let sid = shapeId ?? params.get('shape');
    // HBD 4.1: tipo de cuerpo y/o edad (`tipo+edad`, en cualquier orden); el resto (preset clásico o kg) se aplica después
    if (sid) {
      const rest: string[] = [];
      for (const tok of sid.split('+')) {
        if (HUMAN_BODY_TYPES.some((t) => t.id === tok)) profile = applyHumanBodyType(profile, tok);
        else if (AGE_PRESETS.some((a) => a.id === tok)) profile = applyAgePreset(profile, tok as AgePresetId);
        else rest.push(tok);
      }
      sid = rest.join('+') || null;
    }
    const comp = sid ? /^(\d+(?:\.\d+)?)kg(?:@(\d+(?:\.\d+)?))?(?:@(\d(?:\.\d+)?)m)?$/.exec(sid) : null;
    if (comp) {
      if (comp[3]) profile.body.heightMeters = parseFloat(comp[3]);
      profile.body.shape = {
        ...enableBodyComposition(profile),
        weightKg: parseFloat(comp[1]),
        ...(comp[2] ? { bodyFatPercent: parseFloat(comp[2]) } : {}),
      };
    } else if (sid) profile.body.shape = applyBodyShapePreset(profile, sid);
    cells.push({ label: entry, profile });
  }
}

// HP2.3: ?outfit=correr|gimnasio viste a todo el elenco; ?pose=bend dobla codos y rodillas (QA de articulaciones).
const outfitParam = params.get('outfit');
if (outfitParam) {
  const preset = UNIVERSAL_OUTFIT_PRESETS.find((o) => o.id === `outfit-preset-${outfitParam}`);
  if (preset) for (const c of cells) c.profile = applyOutfitPresetPreservingIdentity(c.profile, preset);
}
const bend = params.get('pose') === 'bend';
const postureQa = params.get('postura')?.split(',') ?? null;
// r6: ?calzado=descalzo|tenis|… cambia el calzado de todo el elenco (QA de pies)
const calzado = params.get('calzado');
if (calzado) for (const c of cells) c.profile = { ...c.profile, outfits: c.profile.outfits.map((o) => (o.id === c.profile.activeOutfitId ? { ...o, footwearStyle: calzado as never } : o)) };
// dic-08: ?craneo=dolicocefalo,braquicefalo,… un tipo de cráneo por celda (humanFaceFeaturePresets «craneo»)
const craneoQa = params.get('craneo')?.split(',') ?? null;
if (craneoQa) cells.forEach((c, i) => { const id = craneoQa[i % craneoQa.length]!; applyFaceFeaturePreset(c.profile, 'craneo', id); c.label += ` · ${id}`; });
// ?pelo=calvo|rapado|… peinado para todo el elenco (QA de orejas)
const peloQa = params.get('pelo');
if (peloQa) for (const c of cells) c.profile.hair.style = peloQa as HumanHairStyleId;
// dic-08: ?barba=estilo,estilo… por celda (capa de barba humanBeardShell)
const barbaQa = params.get('barba')?.split(',');
if (barbaQa) cells.forEach((c, i) => {
  c.profile.facialHair.style = barbaQa[i % barbaQa.length] as HumanCharacterProfile['facialHair']['style'];
  c.profile.facialHair.density = 0.9;
  if (c.profile.facialHair.color === '#000000' || !c.profile.facialHair.color) c.profile.facialHair.color = c.profile.hair.color;
});
// HP2.3 #33: ?run=3.2&times=1,1.05,1.1 trota cuadro a cuadro (30 fps) hasta el tiempo de cada celda (física de
// tejido blando en marcha: rebote real, no una pose estática).
const runSpeed = Number(params.get('run') ?? 0);
const runTimes = (params.get('times') ?? '1').split(',').map(Number);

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
  const rig = buildStylizedHumanRig(cell.profile, { lod: (Number(params.get('lod') ?? 0) as 0 | 1 | 2), castShadow: false, mannequin: params.get('maniqui') === '1' });
  scene.add(rig.root);
  const tEnd = runSpeed > 0 ? runTimes[col % runTimes.length]! : 1;
  for (let i = 0, n = runSpeed > 0 ? Math.round(tEnd * 30) : 0; i <= n; i++) {
    const t = runSpeed > 0 ? i / 30 : 1;
  rig.applyPhysicalActorFrame(
    {
      rootPos: [0, 0, 0],
      rootRotY: 0,
      pelvisPos: [0, rig.proportions.hipY, 0],
      jointOverrides: bend
        ? { elbowL: [-1.4, 0, 0], elbowR: [-0.7, 0, 0], kneeL: [1.3, 0, 0], kneeR: [0.5, 0, 0], hipL: [-0.9, 0, 0], hipR: [-0.3, 0, 0] }
        : postureQa
        ? // r6: ?postura=flexion|extension por celda (lista separada por comas): columna doblada (pliegues abdominales)
          (() => {
            const kind = postureQa[col % postureQa.length];
            const a = kind === 'flexion' ? 0.32 : kind === 'extension' ? -0.14 : 0;
            return { spine: [a, 0, 0], chest: [a, 0, 0] } as Record<string, [number, number, number]>;
          })()
        : // dic-08: la pose de la ficha (performance.posePreset, p. ej. brazos cruzados) también en la QA
          { ...(HUMAN_POSE_PRESETS.find((pp) => pp.id === cell.profile.performance.posePreset)?.joints ?? {}) },
      leftArmIK: null,
      rightArmIK: null,
      leftHandPose: 'relajada',
      rightHandPose: 'relajada',
      expression: 'sonrisa_leve',
      expressionWeight: 0.6,
      ...(runSpeed > 0 ? { locomotionOverride: 'trotar' as const, locomotionSpeed: runSpeed } : {}),
    },
    t,
    0
  );
  rig.root.updateMatrixWorld(true);
  if (!params.get('nosoft')) rig.softTissue?.update(t);
  }
  tris = Math.max(tris, rig.triangleCount);
  const p = rig.proportions;
  views.forEach((view, row) => {
    // Primer plano de una articulación (piel continua): zshoulder, zwrist, zknee, zelbow (+ «side» = de lado)
    if (view.startsWith('z')) {
      const side = view.endsWith('side');
      const jn = view.replace(/^z/, '').replace(/side$/, '');
      const j = jn === 'shoulder' ? rig.joints.shoulderR : jn === 'wrist' ? rig.joints.wristR : jn === 'elbow' ? rig.joints.elbowR : rig.joints.kneeR;
      const tgt = j.getWorldPosition(new THREE.Vector3());
      const yawZ = side ? -Math.PI / 2 : THREE.MathUtils.degToRad(-25);
      const distZ = jn === 'wrist' ? 0.32 : 0.5;
      camera.position.set(tgt.x + Math.sin(yawZ) * distZ, tgt.y + 0.03, tgt.z + Math.cos(yawZ) * distZ);
      camera.lookAt(tgt);
      renderer.render(scene, camera);
      const y0Z = row * (cellH + labelH);
      ctx.drawImage(renderer.domElement, col * cellW, y0Z + labelH);
      ctx.fillStyle = '#e5e7eb';
      ctx.font = '12px system-ui, sans-serif';
      ctx.fillText(`${cell.label} · ${view}`, col * cellW + 6, y0Z + 13);
      return;
    }
    if (view.startsWith('hand')) {
      // r6: mano izquierda de cerca (hand = dorso/3⁄4 exterior, handfront = palma/pulgar desde delante, handin = lado interno)
      const kindH = view.slice(4);
      rig.root.updateMatrixWorld(true);
      const hp = new THREE.Vector3();
      rig.joints.wristL.getWorldPosition(hp);
      hp.y -= p.totalHeight * 0.05;
      const yawH = kindH === 'front' ? 0.15 : kindH === 'in' ? -Math.PI / 2 : Math.PI / 2 - 0.35;
      const distH = p.totalHeight * 0.3;
      camera.position.set(hp.x + Math.sin(yawH) * distH, hp.y + 0.02, hp.z + Math.cos(yawH) * distH);
      camera.lookAt(hp);
      renderer.render(scene, camera);
      const y0H = row * (cellH + labelH);
      ctx.drawImage(renderer.domElement, col * cellW, y0H + labelH);
      ctx.fillStyle = '#e5e7eb';
      ctx.font = '12px system-ui, sans-serif';
      ctx.fillText(`${cell.label} · ${view}`, col * cellW + 6, y0H + 13);
      return;
    }
    if (view.startsWith('feet')) {
      // r6: pies de cerca (feet = 3/4 frontal bajo, feetside = perfil interno del pie izquierdo, feettop = desde arriba)
      const kindF = view.slice(4);
      const yawF = kindF === 'side' ? -Math.PI / 2 + 0.25 : kindF === 'back' ? Math.PI * 0.8 : THREE.MathUtils.degToRad(30);
      const distF = p.totalHeight * 0.38;
      const lift = kindF === 'top' ? distF * 0.85 : distF * 0.22;
      camera.position.set(Math.sin(yawF) * distF, 0.06 + lift, Math.cos(yawF) * distF);
      camera.lookAt(0, 0.04, 0.03);
      renderer.render(scene, camera);
      const y0F = row * (cellH + labelH);
      ctx.drawImage(renderer.domElement, col * cellW, y0F + labelH);
      ctx.fillStyle = '#e5e7eb';
      ctx.font = '12px system-ui, sans-serif';
      ctx.fillText(`${cell.label} · ${view}`, col * cellW + 6, y0F + 13);
      return;
    }
    if (view === 'legs' || view === 'legside' || view === 'arms') {
      const yawL = view === 'legside' ? Math.PI / 2 : view === 'arms' ? THREE.MathUtils.degToRad(30) : THREE.MathUtils.degToRad(20);
      const tyL = view === 'arms' ? p.totalHeight * 0.66 : p.totalHeight * 0.3;
      const distL = p.totalHeight * (view === 'arms' ? 1.15 : 1.25);
      camera.position.set(Math.sin(yawL) * distL, tyL + 0.05, Math.cos(yawL) * distL);
      camera.lookAt(0, tyL, 0);
      renderer.render(scene, camera);
      const y0L = row * (cellH + labelH);
      ctx.drawImage(renderer.domElement, col * cellW, y0L + labelH);
      ctx.fillStyle = '#e5e7eb';
      ctx.font = '12px system-ui, sans-serif';
      ctx.fillText(`${cell.label} · ${view}`, col * cellW + 6, y0L + 13);
      return;
    }
    if (view.startsWith('torso') || view.startsWith('hips')) {
      const kind = view.replace(/^(torso|hips)/, '');
      const yawT = kind === 'side' ? Math.PI / 2 : kind === 'back' ? Math.PI : kind === 'three' ? THREE.MathUtils.degToRad(35) : kind === 'backthree' ? THREE.MathUtils.degToRad(145) : 0;
      const hips = view.startsWith('hips');
      const tyT = hips ? p.hipY : p.hipY + p.torsoH * 0.35;
      const distT = p.totalHeight * (hips ? 0.75 : 1.25);
      camera.position.set(Math.sin(yawT) * distT, tyT + 0.04, Math.cos(yawT) * distT);
      camera.lookAt(0, tyT, 0);
      renderer.render(scene, camera);
      const y0T = row * (cellH + labelH);
      ctx.drawImage(renderer.domElement, col * cellW, y0T + labelH);
      ctx.fillStyle = '#e5e7eb';
      ctx.font = '12px system-ui, sans-serif';
      ctx.fillText(`${cell.label} · ${view}${runSpeed > 0 ? ` · t=${tEnd}` : ''}`, col * cellW + 6, y0T + 13);
      return;
    }
    if (view.startsWith('body') && view !== 'body') {
      // HBD 4.1: cuerpo entero de perfil / 3⁄4 / espalda; con ?fixed=1 todos a la misma escala (se comparan estaturas)
      const kind = view.slice(4);
      const yawB = kind === 'side' ? Math.PI / 2 : kind === 'back' ? Math.PI : kind === 'three' ? THREE.MathUtils.degToRad(35) : kind === 'backthree' ? THREE.MathUtils.degToRad(145) : 0;
      const hRef = params.get('fixed') ? 1.9 : p.totalHeight;
      const tyB = hRef * 0.5;
      const distB = hRef * 2.35;
      camera.position.set(Math.sin(yawB) * distB, tyB + 0.05, Math.cos(yawB) * distB);
      camera.lookAt(0, tyB, 0);
      renderer.render(scene, camera);
      const y0B = row * (cellH + labelH);
      ctx.drawImage(renderer.domElement, col * cellW, y0B + labelH);
      ctx.fillStyle = '#e5e7eb';
      ctx.font = '12px system-ui, sans-serif';
      ctx.fillText(`${cell.label} · ${kind} · ${p.totalHeight.toFixed(2)} m`, col * cellW + 6, y0B + 13);
      return;
    }
    // headbackthree / headtop: unión oreja-cráneo vista desde atrás y desde arriba
    const earView = view === 'ear' || view === 'earback';
    const head = earView || view === 'head' || view === 'back' || view === 'side' || view === 'headthree' || view === 'headbackthree' || view === 'headtop';
    const yaw =
      view === 'three' || view === 'headthree'
        ? THREE.MathUtils.degToRad(35)
        : view === 'headbackthree'
          ? THREE.MathUtils.degToRad(130)
          : view === 'ear'
            ? THREE.MathUtils.degToRad(105)
            : view === 'earback'
              ? THREE.MathUtils.degToRad(155)
          : view === 'back' || view === 'headtop'
            ? Math.PI
            : view === 'side'
              ? Math.PI / 2
              : 0;
    const hBody = params.get('fixed') ? 1.9 : p.totalHeight;
    const ty = head ? p.headCenterY : view === 'body' ? hBody * 0.5 : p.headCenterY - p.headH * 0.9;
    const dist = earView ? p.headH * 2.6 : head ? p.headH * 5.2 : view === 'body' ? hBody * 2.35 : p.headH * 9;
    camera.position.set(Math.sin(yaw) * dist, ty + (head ? 0.01 : 0.05), Math.cos(yaw) * dist);
    if (view === 'headtop') camera.position.set(0, ty + dist * 0.5, -dist * 0.2);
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
