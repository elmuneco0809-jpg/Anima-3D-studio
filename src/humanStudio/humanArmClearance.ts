/**
 * HUMAN BODY DIVERSITY 4.1 — Holgura de los brazos respecto al cuerpo (fábrica de humanos, cualquier pose).
 *
 * Con caderas anchas, vientre, glúteos o muslos con volumen (y la ropa encima) el brazo en reposo ya no cae recto: se
 * apoya por fuera del cuerpo. Se MIDE el contorno lateral real del cuerpo vestido (todas las mallas del tronco,
 * pelvis y muslos en pose neutra) y se calcula la apertura mínima del hombro para que brazo, antebrazo y mano no lo
 * atraviesen. El rig la aplica al final de cada capa de pose (reposo, gestos, caminar, interacciones) solo cuando el
 * brazo cuelga: al llevarlo al frente (señalar, agarrar) deja de hacer falta.
 */
import * as THREE from 'three';

export interface ArmClearanceInput {
  /** Raíz de las mallas del cuerpo (pelvis); `exclude` = subárboles que no cuentan (los propios brazos). */
  bodyRoot: THREE.Object3D;
  exclude: readonly THREE.Object3D[];
  /** Hombro (articulación) en espacio de `bodyRoot`, x con signo (+ izquierda). */
  shoulderL: THREE.Vector3;
  shoulderR: THREE.Vector3;
  upperLen: number;
  lowerLen: number;
  handLen: number;
  /** Radios laterales del brazo (con manga), del antebrazo y semigrosor de la mano. */
  upperR: number;
  foreR: number;
  handR: number;
  /** Apertura de reposo del rig (rad): punto de partida para estimar a qué altura pasa cada tramo del brazo. */
  restRoll: number;
  /** Piel (no se puede atravesar). El resto es ropa/accesorios: tela que el brazo comprime un poco. */
  isSkin?: (mesh: THREE.Mesh) => boolean;
  /** Holgura mínima sobre la piel (m). */
  skinMargin?: number;
  /** Compresión tolerada de la ropa (m): un bajo de chaqueta o una bolsa de pantalón ceden al apoyar la mano. */
  clothGive?: number;
}

export interface ArmClearance {
  /** Apertura mínima (rad, hacia fuera) de cada brazo colgando. */
  left: number;
  right: number;
}

const BIN = 0.01;

export interface LateralProfile {
  y0: number;
  /** Máximo |x| de la piel por franja (lado izquierdo x>0 / derecho x<0). */
  skinLeft: Float32Array;
  skinRight: Float32Array;
  /** Máximo |x| de todo (piel + ropa + accesorios). */
  allLeft: Float32Array;
  allRight: Float32Array;
}

/** Contorno lateral del cuerpo vestido (máximo |x| por franja de altura) en espacio de `bodyRoot`. */
export function measureLateralProfile(
  bodyRoot: THREE.Object3D,
  exclude: readonly THREE.Object3D[],
  isSkin: (mesh: THREE.Mesh) => boolean = () => true
): LateralProfile {
  bodyRoot.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(bodyRoot.matrixWorld).invert();
  const m = new THREE.Matrix4();
  const v = new THREE.Vector3();
  const pts: number[] = [];
  const skip = new Set(exclude);
  const visit = (o: THREE.Object3D) => {
    if (skip.has(o)) return;
    const mesh = o as THREE.Mesh;
    if (mesh.isMesh && mesh.visible && mesh.geometry?.attributes?.position) {
      m.multiplyMatrices(inv, mesh.matrixWorld);
      const skin = isSkin(mesh) ? 1 : 0;
      const pos = mesh.geometry.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < pos.count; i++) {
        v.fromBufferAttribute(pos, i).applyMatrix4(m);
        pts.push(v.x, v.y, skin);
      }
    }
    for (const c of o.children) visit(c);
  };
  visit(bodyRoot);
  let yMin = Infinity;
  let yMax = -Infinity;
  for (let i = 1; i < pts.length; i += 3) {
    yMin = Math.min(yMin, pts[i]!);
    yMax = Math.max(yMax, pts[i]!);
  }
  const n = Number.isFinite(yMin) ? Math.ceil((yMax - yMin) / BIN) + 1 : 0;
  const out: LateralProfile = {
    y0: Number.isFinite(yMin) ? yMin : 0,
    skinLeft: new Float32Array(n),
    skinRight: new Float32Array(n),
    allLeft: new Float32Array(n),
    allRight: new Float32Array(n),
  };
  for (let i = 0; i < pts.length; i += 3) {
    const x = pts[i]!;
    const k = Math.floor((pts[i + 1]! - yMin) / BIN);
    const skin = pts[i + 2] === 1;
    if (x > 0) {
      out.allLeft[k] = Math.max(out.allLeft[k]!, x);
      if (skin) out.skinLeft[k] = Math.max(out.skinLeft[k]!, x);
    } else {
      out.allRight[k] = Math.max(out.allRight[k]!, -x);
      if (skin) out.skinRight[k] = Math.max(out.skinRight[k]!, -x);
    }
  }
  return out;
}

/** Apertura mínima del hombro para que el brazo colgando no atraviese el contorno medido. */
export function computeArmClearance(inp: ArmClearanceInput): ArmClearance {
  const prof = measureLateralProfile(inp.bodyRoot, inp.exclude, inp.isSkin);
  const skinMargin = inp.skinMargin ?? 0.012;
  const clothGive = inp.clothGive ?? 0.012;
  const total = inp.upperLen + inp.lowerLen + inp.handLen;
  const widthAt = (side: Float32Array, y: number) => {
    const k = Math.floor((y - prof.y0) / BIN);
    let w = 0;
    // Franja ± 1 (la mano/antebrazo ocupan algo de altura)
    for (let j = k - 1; j <= k + 1; j++) if (j >= 0 && j < side.length) w = Math.max(w, side[j]!);
    return w;
  };
  const solve = (sh: THREE.Vector3, skin: Float32Array, all: Float32Array) => {
    const sx = Math.abs(sh.x);
    let theta = inp.restRoll;
    let need = 0;
    // Tres pasadas: la altura de cada punto del brazo depende de la apertura
    for (let pass = 0; pass < 3; pass++) {
      need = 0;
      // Del codo a la punta de la mano: más arriba el brazo ROZA el costado del tórax (contacto natural de tejido
      // blando, tapado por el propio brazo); lo que se ve atravesar es antebrazo/mano en cadera, vientre y muslos.
      for (let L = inp.upperLen * 0.85; L <= total; L += 0.01) {
        const r = L < inp.upperLen ? inp.upperR : L < inp.upperLen + inp.lowerLen ? inp.foreR : inp.handR;
        const y = sh.y - L * Math.cos(theta);
        const ws = widthAt(skin, y);
        const wa = widthAt(all, y);
        const w = Math.max(ws > 0 ? ws + skinMargin : 0, wa > 0 ? wa - clothGive : 0);
        if (w <= 0) continue;
        const s = (w + r - sx) / L;
        if (s > 0) need = Math.max(need, Math.asin(Math.min(0.95, s)));
      }
      theta = Math.max(inp.restRoll, need);
    }
    // Solo lo que el cuerpo exige (cuerpos delgados: menos que el reposo → ninguna pose cambia)
    return need;
  };
  return {
    left: solve(inp.shoulderL, prof.skinLeft, prof.allLeft),
    right: solve(inp.shoulderR, prof.skinRight, prof.allRight),
  };
}

/**
 * Apertura que respeta la holgura (rad, hacia fuera). Solo actúa con el brazo colgando: al llevarlo al frente
 * (cabeceo negativo) o con el codo muy flexionado la mano ya no pasa junto a la cadera.
 */
export function clearedArmRoll(outRoll: number, minRoll: number, pitchX: number, elbowFlex: number): number {
  const forward = Math.max(0, -pitchX);
  const hang = Math.max(0, 1 - forward / 0.9) * Math.max(0, 1 - Math.max(0, Math.abs(elbowFlex) - 0.3) / 1.2);
  const req = minRoll * hang;
  return outRoll < req ? req : outRoll;
}
