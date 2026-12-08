/**
 * HUMAN PRESENCE 2.3 — Física de tejido blando (busto, vientre, glúteos) para la fábrica de humanos.
 *
 * Modelo: un resorte amortiguado 3D por región (oscilador de 2.º orden) excitado por la aceleración de su ancla
 * (pecho para el busto, pelvis para vientre y glúteos) expresada en el espacio local del ancla:
 *     x'' = −ω²·x − 2ζω·x' − g·a_ancla
 * En reposo x = 0 (la caída estática ya está esculpida en la malla); al correr, saltar o frenar el tejido se queda
 * atrás y rebota. El desplazamiento se aplica en la GPU (`transformed += softW.x·uSoftBust + …`) con los pesos por
 * vértice que escribe `displaceSoftTissue` (humanTorsoAnatomy), así la piel y la tela que la cubre se mueven igual.
 * Coste: 3 resortes por personaje en CPU y una suma por vértice en el shader (apto móvil).
 *
 * Limitaciones (honestas): la sombra proyectada no sigue el rebote (el material de profundidad no está parcheado),
 * las normales no se recalculan (desplazamientos de 1–3 cm) y la rotación del tronco no excita los resortes (solo
 * la traslación del ancla).
 */
import * as THREE from 'three';
import type { HumanBodyShapeConfig } from './humanTypes';

const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);

export interface SoftRegionParams {
  /** Frecuencia natural (Hz). */
  freqHz: number;
  /** Razón de amortiguamiento ζ (0 = sin pérdida, 1 = crítico). */
  damping: number;
  /** Ganancia sobre la aceleración del ancla (≈ masa relativa del tejido). */
  gain: number;
  /** Amplitud máxima (m, espacio local) — evita estiramientos imposibles con aceleraciones extremas. */
  maxAmp: number;
}

export interface SoftTissueParams {
  bust: SoftRegionParams | null;
  belly: SoftRegionParams | null;
  glute: SoftRegionParams | null;
}

export interface SoftTissueAmounts {
  bust: number;
  belly: number;
  glute: number;
}

/**
 * Parámetros físicos desde la forma del cuerpo. `support` (0..1) = sujeción de la prenda (sostén deportivo 0.85,
 * ropa interior 0.45, playera suelta 0.1): sube la frecuencia y el amortiguamiento y baja la amplitud.
 */
export function softTissueParams(shape: HumanBodyShapeConfig, amounts: SoftTissueAmounts, support = 0): SoftTissueParams {
  if (!shape.softPhysics) return { bust: null, belly: null, glute: null };
  const s = clamp01(support);
  const firm = clamp01(shape.bustFirmness);
  const tone = clamp01(shape.gluteTone);
  const b = clamp01(amounts.bust);
  const be = clamp01(amounts.belly);
  const g = clamp01(amounts.glute);
  return {
    bust:
      b > 0.02
        ? {
            freqHz: 2.1 + 1.5 * firm + 2.4 * s - 0.5 * b,
            damping: 0.14 + 0.1 * firm + 0.42 * s,
            gain: (0.55 + 0.75 * b) * (1 - 0.55 * s),
            maxAmp: (0.01 + 0.03 * b) * (1 - 0.45 * s),
          }
        : null,
    belly:
      be > 0.02
        ? { freqHz: 2.6 - 0.5 * be, damping: 0.28, gain: 0.35 + 0.75 * be, maxAmp: 0.008 + 0.022 * be }
        : null,
    glute:
      g > 0.02
        ? {
            freqHz: 3.0 + 2.2 * tone,
            damping: 0.22 + 0.18 * tone,
            gain: (0.4 + 0.6 * g) * (1 - 0.5 * tone),
            maxAmp: 0.006 + 0.014 * g * (1 - 0.4 * tone),
          }
        : null,
  };
}

/** Oscilador 3D amortiguado (Euler semi-implícito con subpasos ≤ 1/240 s: estable para f ≤ 8 Hz). */
export class SoftSpring3 {
  readonly x = new THREE.Vector3();
  readonly v = new THREE.Vector3();
  constructor(public p: SoftRegionParams) {}
  reset(): void {
    this.x.set(0, 0, 0);
    this.v.set(0, 0, 0);
  }
  step(accLocal: THREE.Vector3, dt: number): void {
    const w = 2 * Math.PI * this.p.freqHz;
    const w2 = w * w;
    const c = 2 * this.p.damping * w;
    const n = Math.max(1, Math.ceil(dt * 240));
    const h = dt / n;
    for (let k = 0; k < n; k++) {
      for (const ax of ['x', 'y', 'z'] as const) {
        const a = -w2 * this.x[ax] - c * this.v[ax] - this.p.gain * accLocal[ax];
        this.v[ax] += a * h;
        this.x[ax] += this.v[ax] * h;
      }
    }
    // Tope suave: el tejido no se estira más allá de su amplitud máxima (y pierde velocidad al llegar).
    const len = this.x.length();
    if (len > this.p.maxAmp) {
      this.x.multiplyScalar(this.p.maxAmp / len);
      this.v.multiplyScalar(0.5);
    }
  }
}

/** Seguimiento de un ancla: aceleración (diferencias finitas de 2.º orden) llevada a su espacio local. */
class AnchorTracker {
  private p0 = new THREE.Vector3();
  private p1 = new THREE.Vector3();
  private dt1 = 0;
  private n = 0;
  private readonly tmpP = new THREE.Vector3();
  private readonly tmpQ = new THREE.Quaternion();
  private readonly tmpS = new THREE.Vector3();
  reset(): void {
    this.n = 0;
  }
  /** Devuelve la aceleración en espacio local del ancla (m/s² divididos por la escala del mundo). */
  sample(obj: THREE.Object3D, dt: number, out: THREE.Vector3): THREE.Vector3 {
    obj.matrixWorld.decompose(this.tmpP, this.tmpQ, this.tmpS);
    out.set(0, 0, 0);
    if (this.n >= 2 && dt > 0 && this.dt1 > 0) {
      const v1 = this.p1.clone().sub(this.p0).divideScalar(this.dt1);
      const v2 = this.tmpP.clone().sub(this.p1).divideScalar(dt);
      out.copy(v2.sub(v1)).divideScalar((dt + this.dt1) * 0.5);
      out.applyQuaternion(this.tmpQ.invert()).divideScalar(Math.max(1e-6, this.tmpS.y));
    }
    this.p0.copy(this.p1);
    this.p1.copy(this.tmpP);
    this.dt1 = dt;
    this.n = Math.min(2, this.n + 1);
    return out;
  }
}

export interface SoftTissueRig {
  readonly params: SoftTissueParams;
  readonly uniforms: {
    uSoftBust: { value: THREE.Vector3 };
    uSoftBelly: { value: THREE.Vector3 };
    uSoftGlute: { value: THREE.Vector3 };
    /** r6: flexión de la columna (pecho respecto a pelvis), 1 ≈ 35° hacia delante; mueve `softFold`. */
    uSpineFlex: { value: number };
  };
  /** Parchea un material (debe usarse SOLO en mallas con atributo `softW`). */
  patchMaterial(mat: THREE.Material): void;
  /** Avanza la simulación hasta `timeSec` (idempotente por tiempo; reinicia en saltos o retrocesos). */
  update(timeSec: number): void;
  reset(): void;
}

export const SOFT_TISSUE_PROGRAM_KEY = 'hbd41-soft-tissue-v2';

/**
 * Crea la física de un personaje. `upper` = ancla del busto (pecho), `lower` = ancla de vientre y glúteos (pelvis).
 */
export function createSoftTissueRig(params: SoftTissueParams, anchors: { upper: THREE.Object3D; lower: THREE.Object3D }): SoftTissueRig {
  const uniforms = {
    uSoftBust: { value: new THREE.Vector3() },
    uSoftBelly: { value: new THREE.Vector3() },
    uSoftGlute: { value: new THREE.Vector3() },
    uSpineFlex: { value: 0 },
  };
  const bust = params.bust ? new SoftSpring3(params.bust) : null;
  const belly = params.belly ? new SoftSpring3(params.belly) : null;
  const glute = params.glute ? new SoftSpring3(params.glute) : null;
  const upperT = new AnchorTracker();
  const lowerT = new AnchorTracker();
  const aU = new THREE.Vector3();
  const aL = new THREE.Vector3();
  let lastT: number | null = null;
  // r6: flexión de la columna = giro del pecho respecto a la pelvis alrededor de su eje X (hacia delante +), menos la
  // de la pose de enlace. Se mide en cada `update` (también tras un salto de tiempo: es postura, no inercia).
  const _qL = new THREE.Quaternion();
  const _qU = new THREE.Quaternion();
  const _up = new THREE.Vector3();
  const flexNow = () => {
    anchors.lower.getWorldQuaternion(_qL);
    anchors.upper.getWorldQuaternion(_qU);
    _up.set(0, 1, 0).applyQuaternion(_qL.invert().multiply(_qU));
    return Math.atan2(_up.z, _up.y);
  };
  const flexRest = flexNow();
  const updateFlex = () => {
    const f = (flexNow() - flexRest) / 0.6;
    uniforms.uSpineFlex.value = f < -0.45 ? -0.45 : f > 1.3 ? 1.3 : f;
  };

  const reset = () => {
    bust?.reset();
    belly?.reset();
    glute?.reset();
    upperT.reset();
    lowerT.reset();
    uniforms.uSoftBust.value.set(0, 0, 0);
    uniforms.uSoftBelly.value.set(0, 0, 0);
    uniforms.uSoftGlute.value.set(0, 0, 0);
  };

  const update = (timeSec: number) => {
    if (lastT !== null && timeSec === lastT) return;
    const dt = lastT === null ? 0 : timeSec - lastT;
    lastT = timeSec;
    updateFlex();
    // Salto de línea de tiempo (búsqueda, bucle, exportación por segmentos): sin rebote fantasma.
    if (dt <= 0 || dt > 0.25) {
      reset();
      upperT.sample(anchors.upper, 0, aU);
      lowerT.sample(anchors.lower, 0, aL);
      return;
    }
    upperT.sample(anchors.upper, dt, aU);
    lowerT.sample(anchors.lower, dt, aL);
    if (bust) {
      bust.step(aU, dt);
      uniforms.uSoftBust.value.copy(bust.x);
    }
    if (belly) {
      belly.step(aL, dt);
      uniforms.uSoftBelly.value.copy(belly.x);
    }
    if (glute) {
      glute.step(aL, dt);
      uniforms.uSoftGlute.value.copy(glute.x);
    }
  };

  const patchMaterial = (mat: THREE.Material) => {
    const prev = mat.onBeforeCompile;
    mat.onBeforeCompile = (shader, renderer) => {
      prev.call(mat, shader, renderer);
      shader.uniforms.uSoftBust = uniforms.uSoftBust;
      shader.uniforms.uSoftBelly = uniforms.uSoftBelly;
      shader.uniforms.uSoftGlute = uniforms.uSoftGlute;
      shader.uniforms.uSpineFlex = uniforms.uSpineFlex;
      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          '#include <common>\nattribute vec3 softW;\nattribute vec3 softFold;\nuniform vec3 uSoftBust;\nuniform vec3 uSoftBelly;\nuniform vec3 uSoftGlute;\nuniform float uSpineFlex;'
        )
        .replace(
          '#include <begin_vertex>',
          '#include <begin_vertex>\ntransformed += softW.x * uSoftBust + softW.y * uSoftBelly + softW.z * uSoftGlute + softFold * uSpineFlex;'
        );
    };
    const prevKey = mat.customProgramCacheKey.bind(mat);
    mat.customProgramCacheKey = () => `${prevKey()}|${SOFT_TISSUE_PROGRAM_KEY}`;
    mat.needsUpdate = true;
  };

  return { params, uniforms, patchMaterial, update, reset };
}
