/**
 * HP2.2 — Marcha con pie plantado (semirrealista).
 *
 * Problema de raíz que corrige (medido en «Plática antes de entrar»): la fase de la marcha seguía al RELOJ
 * (≈3 pasos/s en «caminar_relajado») y la pierna de apoyo barría con una curva suavizada; el pie patinaba ~1.5 m/s
 * con el cuerpo avanzando a 0.95 m/s, y los brazos se balanceaban en fase con la pierna del MISMO lado.
 *
 * Modelo:
 * - La fase avanza con la DISTANCIA recorrida (`gaitCycleLength`): un ciclo = dos pasos.
 * - Apoyo (fracción β): el pie está fijo en el suelo (en el marco raíz retrocede exactamente a la velocidad del
 *   cuerpo) y rueda talón → planta → metatarso (balancines de talón y de punta).
 * - Balanceo: trayectoria de Hermite que conserva la velocidad del pie en el despegue y el contacto (sin «frenazo»
 *   en el aire ni deslizamiento al apoyar), con despeje de punta.
 * - Pelvis: altura limitada por el ALCANCE de la(s) pierna(s) de apoyo (péndulo invertido: más alta a media
 *   zancada, más baja en el doble apoyo), desplazamiento lateral y caída de Trendelenburg hacia el pie de apoyo,
 *   giro hacia la pierna que avanza.
 * - Piernas por IK analítica de dos huesos hacia el tobillo; el tobillo orienta el pie según el balancín.
 * - Tronco con contrarrotación y brazos en fase OPUESTA a la pierna de su lado (con retardo del codo y la muñeca).
 * HP2.3 — Carrera en el MISMO modelo (sin un sistema aparte): por encima de ~2.2 m/s (`gaitRunness`) la zancada se
 * alarga, el apoyo baja a ~36 % por pie (fase de vuelo), el pie apoya con el mediopié, el talón sube hacia el glúteo,
 * la pelvis rebota como masa-resorte, el tronco se inclina y los codos van a ~90°.
 */
import type { HumanComputedProportions } from './humanTypes';

type V3 = [number, number, number];

export interface PlantedGaitResult {
  pelvisPos: V3;
  pelvisRot: V3;
  spineRot: V3;
  chestRot: V3;
  headRot: V3;
  hipL: V3;
  kneeL: V3;
  ankleL: V3;
  hipR: V3;
  kneeR: V3;
  ankleR: V3;
  shoulderL: V3;
  elbowL: V3;
  wristL: V3;
  shoulderR: V3;
  elbowR: V3;
  wristR: V3;
  velocityMag: number;
  garmentSwayRad: number;
  rootOffsetY: number;
  /** Diagnóstico/pruebas: tobillos objetivo (marco raíz) y si cada pie está apoyado. */
  ankleTargets: { L: V3; R: V3 };
  stance: { L: boolean; R: boolean };
}

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const smooth = (t: number) => {
  const u = clamp(t, 0, 1);
  return u * u * (3 - 2 * u);
};
const frac = (x: number) => x - Math.floor(x);

/** HP2.3: velocidad máxima soportada (carrera rápida). */
export const GAIT_MAX_SPEED = 6;

/**
 * HP2.3: grado de carrera 0..1 (0 = caminar, 1 = correr) según la velocidad relativa a la pierna (Froude):
 * la transición humana caminar→correr ocurre hacia 2.0–2.4 m/s con pierna de 0.9 m.
 */
export function gaitRunness(speed: number, legLength = 0.9): number {
  const v = speed / Math.sqrt(Math.max(0.4, legLength) / 0.9);
  return smooth((v - 2.0) / 0.4);
}

/** Fracción de apoyo por pie (caminar ≈0.62–0.58; correr ≈0.31 → fase de vuelo con ambos pies en el aire). */
export function gaitStanceFraction(speed: number, legLength = 0.9): number {
  const walk = clamp(0.64 - 0.05 * speed, 0.56, 0.63);
  const run = clamp(0.31 - 0.03 * (speed - 3.2), 0.24, 0.36);
  const r = gaitRunness(speed, legLength);
  return walk + (run - walk) * r;
}

/**
 * Longitud de un ciclo (dos pasos, metros). Caminar: paso ≈ 0.68·pierna·v^0.42; correr: paso ≈ 1.45·pierna·(v/3)^0.6.
 * Monótona en v (mezcla por `gaitRunness`) → `speedForCycleLength` sigue siendo válida.
 */
export function gaitCycleLength(props: Pick<HumanComputedProportions, 'legLength'>, speed: number): number {
  const L = props.legLength;
  const v = clamp(speed, 0.2, GAIT_MAX_SPEED);
  const walkStep = clamp(0.68 * L * Math.pow(Math.min(v, 2.4), 0.42), 0.28 * L, 0.95 * L);
  const runStep = clamp(1.45 * L * Math.pow(v / 3, 0.6), 1.0 * L, 2.1 * L);
  const r = gaitRunness(v, L);
  return 2 * (walkStep + (runStep - walkStep) * r);
}

interface FootState {
  /** Tobillo en el marco raíz (x lateral, y altura, z adelante). */
  ankle: V3;
  /** Inclinación del pie respecto al suelo (+ = punta abajo / talón arriba). */
  pitch: number;
  stance: boolean;
}

/**
 * IK analítica EXACTA de dos huesos (cadera → tobillo) para la rotación Euler XYZ del rig con giro ψ fijo:
 * R = Rx(φ)·Ry(ψ)·Rz(θ), rodilla Rx(κ). Devuelve [hipRx φ, hipRz θ, kneeRx κ].
 */
function legIK(t: V3, thigh: number, shin: number, psi: number): [number, number, number] {
  const [tx, ty, tz] = t;
  const d = clamp(Math.hypot(tx, ty, tz), Math.abs(thigh - shin) + 1e-3, (thigh + shin) * 0.9995);
  const sc = d / Math.max(1e-6, Math.hypot(tx, ty, tz));
  const Tx = tx * sc;
  const Ty = ty * sc;
  const Tz = tz * sc;
  // q = (0,−t,0) + Rx(κ)·(0,−s,0) = (0, −t − s·cosκ, −s·sinκ); |q| = d
  const knee = Math.acos(clamp((d * d - thigh * thigh - shin * shin) / (2 * thigh * shin), -1, 1));
  const qy = -thigh - shin * Math.cos(knee);
  const qz = -shin * Math.sin(knee);
  const cp = Math.cos(psi);
  const sp = Math.sin(psi);
  // X: −qy·sinθ·cosψ + qz·sinψ = Tx
  const theta = Math.asin(clamp((qz * sp - Tx) / (qy * cp), -1, 1));
  const ry = qy * Math.cos(theta);
  const zl = qy * Math.sin(theta) * sp + qz * cp;
  // Rx(−φ) lleva (Ty, Tz) a (ry, zl)
  const phi = Math.atan2(Tz, Ty) - Math.atan2(zl, ry);
  const wrap = Math.atan2(Math.sin(phi), Math.cos(phi));
  return [wrap, theta, knee];
}

/**
 * Evalúa la marcha plantada.
 * @param phase   fase en CICLOS (0 = contacto de talón izquierdo); debe avanzar distancia / gaitCycleLength.
 * @param speed   velocidad sobre el suelo (m/s) usada para la zancada.
 * @param weight  0..1 mezcla con la postura de pie (arranque y frenado).
 */
export function evaluatePlantedGait(params: {
  phase: number;
  speed: number;
  props: HumanComputedProportions;
  weight?: number;
  armSwing?: number;
  armsWeight?: number;
  torsoWeight?: number;
  lean?: number;
}): PlantedGaitResult {
  const { props: p } = params;
  const w = clamp(params.weight ?? 1, 0, 1);
  const speed = clamp(params.speed, 0.2, GAIT_MAX_SPEED);
  const Lleg = p.thighLength + p.shinLength;
  // HP2.3: carrera — mismos principios (pie plantado, fase por distancia) con parámetros de correr mezclados.
  const run = gaitRunness(speed, p.legLength);
  const lerpR = (a: number, b: number) => a + (b - a) * run;
  const D = gaitCycleLength(p, speed);
  const beta = gaitStanceFraction(speed, p.legLength);
  const FL = p.footLength;
  const fh = p.footHeight;
  const heelBack = 0.38 * FL; // talón detrás del tobillo
  const ballFwd = 0.4 * FL; // metatarso delante del tobillo
  const alpha0 = lerpR(0.24, 0.06); // dorsiflexión en el contacto (corriendo: apoyo de mediopié)
  const toeOff = lerpR(0.62, 0.78); // talón levantado en el despegue
  const uFlat = lerpR(0.14, 0.08);
  const uHeelOff = lerpR(0.6, 0.45);
  const trackX = p.legColX * lerpR(0.92, 0.6); // al correr los pies caen casi en línea
  const hipPass = lerpR(0.45, 0.4); // fracción del apoyo en la que la cadera pasa sobre el tobillo

  const footAt = (c: number, side: 1 | -1): FootState => {
    // Contacto de talón en u = 0; el tobillo pasa bajo la cadera hacia u ≈ 0.45 del apoyo.
    const zH0 = 0.012 - heelBack + hipPass * beta * D;
    const stanceAnkle = (u: number): { ankle: V3; pitch: number } => {
      const heelZ = zH0 - beta * D * u;
      if (u < uFlat) {
        const pitch = -alpha0 * (1 - smooth(u / uFlat));
        const cy = Math.cos(pitch);
        const sy = Math.sin(pitch);
        // Rx(pitch)·(0, fh, heelBack): y = fh·cos − hb·sin, z = fh·sin + hb·cos
        return { ankle: [side * trackX, fh * cy - heelBack * sy, heelZ + fh * sy + heelBack * cy], pitch };
      }
      if (u <= uHeelOff) return { ankle: [side * trackX, fh, heelZ + heelBack], pitch: 0 };
      const k = (u - uHeelOff) / (1 - uHeelOff);
      const pitch = toeOff * Math.pow(k, 1.35);
      const ballZ = heelZ + heelBack + ballFwd;
      const cy = Math.cos(pitch);
      const sy = Math.sin(pitch);
      // Rx(pitch)·(0, fh, −ballFwd): y = fh·cos + bf·sin, z = fh·sin − bf·cos
      return { ankle: [side * trackX, fh * cy + ballFwd * sy, ballZ + fh * sy - ballFwd * cy], pitch };
    };
    if (c < beta) {
      const s = stanceAnkle(c / beta);
      return { ankle: s.ankle, pitch: s.pitch, stance: true };
    }
    // Balanceo: Hermite entre el despegue y el siguiente contacto, con velocidad de pie conservada en los extremos
    const v = (c - beta) / (1 - beta);
    const a0 = stanceAnkle(1);
    const a1 = stanceAnkle(0);
    const m = -beta * D * ((1 - beta) / beta); // velocidad del pie apoyado (marco raíz) × duración del balanceo
    const v2 = v * v;
    const v3 = v2 * v;
    const h00 = 2 * v3 - 3 * v2 + 1;
    const h10 = v3 - 2 * v2 + v;
    const h01 = -2 * v3 + 3 * v2;
    const h11 = v3 - v2;
    const z = h00 * a0.ankle[2] + h10 * m + h01 * a1.ankle[2] + h11 * m;
    // Corriendo: el talón sube hacia el glúteo al inicio del balanceo (pico temprano) y la rodilla se adelanta.
    const walkClear = (0.045 + 0.02 * Math.min(1.5, speed)) * Math.sin(Math.PI * Math.pow(v, 0.8));
    const runLift = clamp(Lleg * (0.2 + 0.09 * (speed - 2.5)), 0.15 * Lleg, 0.45 * Lleg);
    const runClear = runLift * Math.sin(Math.PI * Math.pow(v, 0.6));
    const clearance = walkClear + (runClear - walkClear) * run;
    const y = a0.ankle[1] + (a1.ankle[1] - a0.ankle[1]) * smooth(v) + clearance;
    const pitch = a0.pitch + (a1.pitch - a0.pitch) * smooth(Math.min(1, v / 0.75));
    return { ankle: [side * trackX, y, z], pitch, stance: false };
  };

  const c = frac(params.phase);
  const fL = footAt(c, 1);
  const fR = footAt(frac(c + 0.5), -1);

  // Pelvis: lateral hacia el pie de apoyo, Trendelenburg y giro hacia la pierna que avanza
  const cL = beta / 2;
  const sway = Math.cos(2 * Math.PI * (c - cL));
  const shiftX = sway * lerpR(0.021 * Math.min(1.25, 0.7 + speed * 0.3), 0.01);
  const roll = sway * lerpR(0.032, 0.02);
  const yaw = -Math.cos(2 * Math.PI * c) * lerpR(0.05 + 0.025 * Math.min(1.5, speed), 0.06);
  // Altura limitada por el alcance de las piernas de apoyo (soft-min): péndulo invertido
  const L = Lleg;
  // Corriendo: masa-resorte — la pelvis baja a media fase de apoyo (la pierna se comprime) y sube en el vuelo.
  let desiredY = p.hipY - 0.006 * L;
  if (run > 0) {
    const q = frac(2 * c); // un paso = medio ciclo: apoyo [0, 2β) y vuelo [2β, 1)
    const st = Math.min(0.98, 2 * beta);
    // Al despegar la pierna va estirada hacia atrás: la cadera ya está ~8 % de pierna más baja que de pie.
    const yEdge = p.hipY - 0.085 * L;
    const T = D / Math.max(0.5, speed); // duración del ciclo (s)
    const tf = (1 - st) * T * 0.5;
    const hFlight = Math.min(0.04, (9.81 * tf * tf) / 8);
    const runY = q < st ? yEdge - 0.045 * L * Math.sin((Math.PI * q) / st) : yEdge + hFlight * Math.sin((Math.PI * (q - st)) / (1 - st));
    desiredY = desiredY + (runY - desiredY) * run;
  }
  const reachY = (f: FootState) => {
    const hx = shiftX + Math.cos(yaw) * Math.sign(f.ankle[0]) * p.legColX;
    const hz = -Math.sin(yaw) * Math.sign(f.ankle[0]) * p.legColX;
    const dx = f.ankle[0] - hx;
    const dz = f.ankle[2] - hz;
    return f.ankle[1] + Math.sqrt(Math.max(0.01, (0.985 * L) ** 2 - dx * dx - dz * dz));
  };
  const k = 0.008;
  const cands = [desiredY];
  if (fL.stance) cands.push(reachY(fL));
  if (fR.stance) cands.push(reachY(fR));
  // Corriendo, en el vuelo el pie que acaba de despegar sigue lejos: también limita la altura (sin «estirones»).
  if (run > 0.5) {
    if (!fL.stance) cands.push(reachY(fL));
    if (!fR.stance) cands.push(reachY(fR));
  }
  const pelvisY = -k * Math.log(cands.reduce((s, v) => s + Math.exp(-(v - desiredY) / k), 0)) + desiredY;

  // IK de piernas en el marco de la pelvis (rotación Euler XYZ con pitch 0: R = Ry(yaw)·Rz(roll))
  const solveLeg = (f: FootState, side: 1 | -1): { hip: V3; knee: V3; ankle: V3 } => {
    // tobillo relativo a la pelvis, al marco local: R⁻¹ = Rz(−roll)·Ry(−yaw)
    let x = f.ankle[0] - shiftX;
    let y = f.ankle[1] - pelvisY;
    let z = f.ankle[2];
    const cyw = Math.cos(-yaw);
    const syw = Math.sin(-yaw);
    const x1 = x * cyw + z * syw;
    const z1 = -x * syw + z * cyw;
    x = x1;
    z = z1;
    const cr = Math.cos(-roll);
    const sr = Math.sin(-roll);
    const x2 = x * cr - y * sr;
    const y2 = x * sr + y * cr;
    const t: V3 = [x2 - side * p.legColX, y2, z];
    const [hipRx, hipRz, kneeRx] = legIK(t, p.thighLength, p.shinLength, -yaw);
    // Pie: inclinación respecto al suelo − inclinación de la tibia; el muslo compensa el giro de pelvis (pie recto)
    return { hip: [hipRx, -yaw, hipRz], knee: [kneeRx, 0, 0], ankle: [f.pitch - (hipRx + kneeRx), 0, -hipRz - roll] };
  };
  const legL = solveLeg(fL, 1);
  const legR = solveLeg(fR, -1);

  // Tronco: contrarrotación con retardo y estabilización de cabeza
  const tw = clamp(params.torsoWeight ?? 0.6, 0, 1);
  const lag = Math.cos(2 * Math.PI * c - 0.32);
  const spineYaw = lag * (0.05 + 0.02 * Math.min(1.5, speed)) * 0.8 * tw;
  const chestYaw = lag * (0.05 + 0.02 * Math.min(1.5, speed)) * 0.6 * tw;
  const bob = Math.cos(4 * Math.PI * (c - cL));
  // Corriendo, el tronco se inclina hacia delante (~12–15°) desde la cadera (la pelvis no se inclina: IK de piernas).
  const lean = lerpR(params.lean ?? 0.03, Math.max(params.lean ?? 0, 0.21));
  const spinePitch = (lean + lerpR(0.012 * speed, 0.01) + bob * 0.008) * tw;
  const spineRoll = -roll * 0.6 * tw;
  // Brazos: OPUESTOS a la pierna de su lado (c = 0 → pierna izquierda adelante → brazo izquierdo atrás)
  const aw = clamp(params.armsWeight ?? 1, 0, 1) * (params.armSwing ?? 0.85);
  const amp = lerpR(0.2 + 0.16 * Math.min(1.6, speed), clamp(0.5 + 0.08 * (speed - 3), 0.4, 0.75)) * aw;
  const armC = 2 * Math.PI * c - lerpR(0.35, 0.2); // el brazo sigue a la pelvis con retardo
  const swingL = Math.cos(armC) * amp; // + = atrás
  const swingR = -swingL;
  // Corriendo: codos a ~90° (más cerrados al ir adelante, se abren un poco atrás).
  const elbowBase = lerpR(-0.2, -1.45 * Math.max(0.4, aw));
  const elbowL = elbowBase - Math.max(0, -swingL) * lerpR(0.55, 0.35) - lerpR(0.05 * aw, 0) + Math.max(0, swingL) * 0.25 * run;
  const elbowR = elbowBase - Math.max(0, -swingR) * lerpR(0.55, 0.35) - lerpR(0.05 * aw, 0) + Math.max(0, swingR) * 0.25 * run;
  const wristL = Math.cos(armC - 0.45) * 0.1 * aw;
  const wristR = -wristL;

  // Mezcla con la postura de pie (arranque/frenado)
  const mix = (a: V3, b: V3 = [0, 0, 0]): V3 => [b[0] + (a[0] - b[0]) * w, b[1] + (a[1] - b[1]) * w, b[2] + (a[2] - b[2]) * w];
  return {
    pelvisPos: mix([shiftX, pelvisY, 0], [0, p.hipY, 0]),
    pelvisRot: mix([0, yaw, roll]),
    spineRot: mix([spinePitch, -spineYaw, spineRoll]),
    chestRot: mix([bob * 0.006 + 0.05 * run, -chestYaw, 0]),
    headRot: mix([-spinePitch * lerpR(0.5, 0.8) - 0.05 * run, (spineYaw + chestYaw) * 0.35 - yaw * 0.3, -spineRoll * 0.5]),
    hipL: mix(legL.hip),
    kneeL: mix(legL.knee, [0.03, 0, 0]),
    ankleL: mix(legL.ankle),
    hipR: mix(legR.hip),
    kneeR: mix(legR.knee, [0.03, 0, 0]),
    ankleR: mix(legR.ankle),
    shoulderL: mix([swingL, 0, 0.1 + Math.abs(swingL) * 0.05], [0, 0, 0.1]),
    elbowL: mix([elbowL, 0, -0.04], [-0.12, 0, -0.04]),
    wristL: mix([wristL, 0, -0.03]),
    shoulderR: mix([swingR, 0, -0.1 - Math.abs(swingR) * 0.05], [0, 0, -0.1]),
    elbowR: mix([elbowR, 0, 0.04], [-0.12, 0, 0.04]),
    wristR: mix([wristR, 0, 0.03]),
    velocityMag: speed * w,
    garmentSwayRad: Math.sin(2 * Math.PI * c - 0.35) * 0.06 * Math.min(1.4, speed) * w,
    rootOffsetY: 0,
    ankleTargets: { L: fL.ankle, R: fR.ankle },
    stance: { L: fL.stance, R: fR.stance },
  };
}

// ── HP2.2: helpers reutilizables (fábrica de humanos, Human Studio y cualquier producción) ───────────────────────

/** Campos de marcha plantada para un PhysicalActorFrame / evaluateBiomechanicalLocomotion. */
export interface PlantedGaitFields {
  /** Fase en ciclos (distancia / zancada). */
  locomotionPhase: number;
  /** Velocidad sobre el suelo (m/s) coherente con la zancada usada. */
  locomotionSpeed: number;
  /** 0..1 mezcla con la postura de pie (arranque/frenado). */
  locomotionBlend: number;
}

/** Velocidad nominal (m/s) de cada modo de marcha, escalada por la pierna (Froude: v ∝ √L) y el multiplicador. */
const NOMINAL_WALK_SPEED: Readonly<Record<string, number>> = {
  caminar_relajado: 1.05,
  caminar_normal: 1.3,
  caminar_rapido: 1.7,
  caminar_lento: 0.75,
  caminar_cansado: 0.8,
  caminar_preocupado: 1.1,
  caminar_seguro: 1.35,
  // HP2.3: carrera en el mismo modelo de pie plantado
  trotar: 2.6,
  correr: 3.3,
  correr_rapido: 4.6,
};
export function nominalWalkSpeed(mode: string, props: Pick<HumanComputedProportions, 'legLength'>, speedMul = 1): number {
  const base = NOMINAL_WALK_SPEED[mode] ?? 1.2;
  return base * Math.sqrt(Math.max(0.4, props.legLength) / 0.9) * Math.max(0.05, speedMul);
}

/** Velocidad cuya zancada (gaitCycleLength) es exactamente `D` (la función es monótona en v). */
export function speedForCycleLength(props: Pick<HumanComputedProportions, 'legLength'>, D: number, guess = 1.2): number {
  let v = Math.max(0.05, guess);
  for (let i = 0; i < 8; i++) v *= D / gaitCycleLength(props, v);
  return v;
}

/**
 * Tramo recto de longitud `len` recorrido hasta `s` a velocidad de crucero `vCruise`: la zancada se ajusta para que el
 * tramo tenga un número entero de medios ciclos (empieza y termina con un pie pasando junto al otro: fase 0.8 / 0.3),
 * con mezcla de arranque/frenado en `ramp` metros. Sin saltos al empezar ni al parar.
 */
export function plantedGaitSegmentFields(
  props: Pick<HumanComputedProportions, 'legLength'>,
  seg: { s: number; len: number; vCruise: number },
  ramp = 0.22
): PlantedGaitFields {
  const D0 = gaitCycleLength(props, seg.vCruise);
  const halfCycles = Math.max(1, Math.round((2 * seg.len) / D0));
  const D = (2 * seg.len) / halfCycles;
  const blend = smooth01(Math.min(seg.s, seg.len - seg.s) / ramp);
  return { locomotionPhase: 0.8 + seg.s / D, locomotionSpeed: speedForCycleLength(props, D, seg.vCruise), locomotionBlend: blend };
}

/**
 * Trayectoria ARBITRARIA de la raíz (cualquier producción: lerp, smoothstep, splines…) → fase por distancia.
 * Integra la cadencia v/zancada(v) desde `tStart` (inicio del desplazamiento) hasta `t`, de modo que el pie de apoyo
 * queda fijo en el suelo aunque la velocidad varíe; la mezcla sigue a la velocidad (se planta al frenar).
 * `posAt(t)` devuelve la posición horizontal [x, z] de la raíz en el mundo.
 */
export function plantedGaitFromRootPath(
  props: Pick<HumanComputedProportions, 'legLength'>,
  posAt: (t: number) => readonly [number, number],
  tStart: number,
  t: number,
  opts: { dt?: number; phase0?: number; standSpeed?: number } = {}
): PlantedGaitFields {
  const dt = opts.dt ?? 1 / 60;
  const speedAt = (tt: number) => {
    const a = posAt(tt - dt * 0.5);
    const b = posAt(tt + dt * 0.5);
    return Math.hypot(b[0] - a[0], b[1] - a[1]) / dt;
  };
  let phase = opts.phase0 ?? 0.8;
  const n = Math.max(1, Math.ceil(Math.max(0, t - tStart) / dt));
  const h = Math.max(0, t - tStart) / n;
  for (let i = 0; i < n; i++) {
    // Punto medio: cadencia = v / zancada(v); con v → 0 la cadencia → 0 (la zancada tiene un mínimo)
    const v = speedAt(tStart + (i + 0.5) * h);
    phase += (v / gaitCycleLength(props, Math.max(0.05, v))) * h;
  }
  const v = speedAt(t);
  const stand = opts.standSpeed ?? 0.25;
  return { locomotionPhase: phase, locomotionSpeed: Math.max(0.05, v), locomotionBlend: smooth01(v / stand) };
}

/**
 * HP2.3: instantes de contacto de los pies (talón/mediopié) a lo largo de una trayectoria, con la MISMA integración
 * de fase que `plantedGaitFromRootPath` (fase 0 = pie izquierdo, 0.5 = derecho). Sirve para sincronizar pisadas de
 * audio con lo que se ve, en cualquier producción.
 */
export function plantedGaitContactTimes(
  props: Pick<HumanComputedProportions, 'legLength'>,
  posAt: (t: number) => readonly [number, number],
  tStart: number,
  tEnd: number,
  opts: { dt?: number; phase0?: number; minSpeed?: number } = {}
): { t: number; foot: 'L' | 'R'; speed: number }[] {
  const dt = opts.dt ?? 1 / 60;
  const minSpeed = opts.minSpeed ?? 0.35;
  const out: { t: number; foot: 'L' | 'R'; speed: number }[] = [];
  let phase = opts.phase0 ?? 0.8;
  for (let t = tStart; t < tEnd; t += dt) {
    const a = posAt(t);
    const b = posAt(t + dt);
    const v = Math.hypot(b[0] - a[0], b[1] - a[1]) / dt;
    const next = phase + (v / gaitCycleLength(props, Math.max(0.05, v))) * dt;
    const k0 = Math.floor(phase * 2);
    const k1 = Math.floor(next * 2);
    if (k1 > k0 && v >= minSpeed) {
      const cross = k1 / 2;
      const u = (cross - phase) / Math.max(1e-9, next - phase);
      out.push({ t: t + u * dt, foot: k1 % 2 === 0 ? 'L' : 'R', speed: v });
    }
    phase = next;
  }
  return out;
}

/** Marcha en el sitio o sin trayectoria conocida: fase por tiempo a velocidad dada (cinta de correr). */
export function plantedGaitFromTime(
  props: Pick<HumanComputedProportions, 'legLength'>,
  timeSec: number,
  speed: number,
  phaseOffset = 0
): PlantedGaitFields {
  const v = Math.max(0.05, speed);
  return { locomotionPhase: phaseOffset + (timeSec * v) / gaitCycleLength(props, v), locomotionSpeed: v, locomotionBlend: 1 };
}

function smooth01(x: number): number {
  const t = x < 0 ? 0 : x > 1 ? 1 : x;
  return t * t * (3 - 2 * t);
}

// ── Capa de locomoción reutilizable (cualquier producción / Human Studio) ─────────────────────────────────────────
export type GaitJointRot = [number, number, number];
/** Subconjunto de BiomechanicalGaitResult que usa la mezcla (tipado estructural: evita ciclo de importación). */
export interface GaitPoseSource {
  pelvisPos: GaitJointRot;
  spineRot: GaitJointRot;
  chestRot: GaitJointRot;
  hipL: GaitJointRot;
  kneeL: GaitJointRot;
  ankleL: GaitJointRot;
  hipR: GaitJointRot;
  kneeR: GaitJointRot;
  ankleR: GaitJointRot;
  shoulderL: GaitJointRot;
  elbowL: GaitJointRot;
  wristL?: GaitJointRot;
  shoulderR: GaitJointRot;
  elbowR: GaitJointRot;
  wristR?: GaitJointRot;
}

const GAIT_JOINT_SOURCE: Record<string, keyof GaitPoseSource> = {
  spine: 'spineRot',
  chest: 'chestRot',
  hipL: 'hipL',
  kneeL: 'kneeL',
  ankleL: 'ankleL',
  hipR: 'hipR',
  kneeR: 'kneeR',
  ankleR: 'ankleR',
  shoulderL: 'shoulderL',
  elbowL: 'elbowL',
  wristL: 'wristL',
  shoulderR: 'shoulderR',
  elbowR: 'elbowR',
  wristR: 'wristR',
};

/**
 * Mezcla la marcha sobre una pose base (reposo, conversación, acción) con peso k ∈ [0, 1] — p. ej. el
 * `locomotionBlend` de `plantedGaitFromRootPath`, que sigue a la velocidad real: al arrancar/frenar la pose pasa de
 * forma continua entre reposo y marcha, sin conmutar. `skip`: articulaciones que la acción conserva (maletín,
 * teléfono…). Modifica `pose` en el sitio.
 */
export function blendGaitIntoPose(
  pose: { pelvisPos: GaitJointRot; joints: Partial<Record<string, GaitJointRot>> },
  gait: GaitPoseSource,
  k: number,
  skip: readonly string[] = []
): void {
  const w = k < 0 ? 0 : k > 1 ? 1 : k;
  if (w <= 0) return;
  pose.pelvisPos = [
    pose.pelvisPos[0] + (gait.pelvisPos[0] - pose.pelvisPos[0]) * w,
    pose.pelvisPos[1] + (gait.pelvisPos[1] - pose.pelvisPos[1]) * w,
    pose.pelvisPos[2],
  ];
  for (const [joint, src] of Object.entries(GAIT_JOINT_SOURCE)) {
    if (skip.includes(joint)) continue;
    const g = gait[src] as GaitJointRot | undefined;
    if (!g) continue;
    const a = pose.joints[joint] ?? [0, 0, 0];
    pose.joints[joint] = [a[0] + (g[0] - a[0]) * w, a[1] + (g[1] - a[1]) * w, a[2] + (g[2] - a[2]) * w];
  }
}
