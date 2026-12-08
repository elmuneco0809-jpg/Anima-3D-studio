/**
 * SOUND ENGINE 2.0 — Pedro Unified Studio (Audio Studio 2.0)
 *
 * Generador procedural universal de efectos sonoros (SFX & Foley) con las 17 categorías
 * cinematográficas y científicas completas, parámetros físicos avanzados (duración, intensidad,
 * frecuencia/tono, profundidad subgrave, velocidad, resonancia, reverberación, distorsión,
 * semilla de variación, distancia aparente y paneo estéreo) y sistema de mezcla por capas
 * (`renderLayeredSoundEffect`) para construir efectos compuestos complejos.
 *
 * Conserva el 100% de compatibilidad con los 17 IDs originales de Producción 01 («El último golpe»).
 */

export type SoundFxCategoryId =
  | 'naturaleza'
  | 'animales'
  | 'movimiento_humano'
  | 'respiraciones'
  | 'combate'
  | 'fisica'
  | 'impactos'
  | 'vehiculos'
  | 'maquinaria'
  | 'electricidad'
  | 'agua'
  | 'fuego'
  | 'clima'
  | 'terror'
  | 'ciencia_ficcion'
  | 'humor'
  | 'ambientes_urbanos_domesticos';

export const SOUND_FX_CATEGORIES: readonly {
  id: SoundFxCategoryId;
  label: string;
}[] = [
  { id: 'naturaleza', label: 'Naturaleza' },
  { id: 'animales', label: 'Animales' },
  { id: 'movimiento_humano', label: 'Movimiento humano' },
  { id: 'respiraciones', label: 'Respiraciones' },
  { id: 'combate', label: 'Combate' },
  { id: 'fisica', label: 'Física' },
  { id: 'impactos', label: 'Impactos' },
  { id: 'vehiculos', label: 'Vehículos' },
  { id: 'maquinaria', label: 'Maquinaria' },
  { id: 'electricidad', label: 'Electricidad' },
  { id: 'agua', label: 'Agua' },
  { id: 'fuego', label: 'Fuego' },
  { id: 'clima', label: 'Clima' },
  { id: 'terror', label: 'Terror' },
  { id: 'ciencia_ficcion', label: 'Ciencia ficción' },
  { id: 'humor', label: 'Humor' },
  { id: 'ambientes_urbanos_domesticos', label: 'Ambientes urbanos y domésticos' },
];

export type SoundEffectId =
  // Original 17 IDs (100% preserved)
  | 'paso_concreto'
  | 'deslizamiento_calzado'
  | 'ropa_chamarra'
  | 'respiracion_agitada'
  | 'suspiro_hondo'
  | 'whoosh_golpe'
  | 'impacto_estilizado'
  | 'bloqueo_antebrazo'
  | 'caida_cuerpo_concreto'
  | 'caja_madera_caida'
  | 'caja_arrastre'
  | 'silla_metal_golpe'
  | 'viga_metal_crujido'
  | 'puerta_almacen'
  | 'viento_industrial'
  | 'ambiente_almacen'
  | 'reaccion_esfuerzo'
  // Audio Studio 2.0 expanded library covering all 17 categories
  | 'brisa_bosque'
  | 'canto_aves'
  | 'rugido_animal'
  | 'impacto_vidrio'
  | 'golpe_subgrave_cine'
  | 'motor_arranque'
  | 'paso_vehiculo_doppler'
  | 'zumbido_maquinaria'
  | 'chispa_electrica'
  | 'arco_voltaico'
  | 'goteo_agua'
  | 'corriente_agua'
  | 'fuego_crepitante'
  | 'lluvia_nocturna'
  | 'trueno_lejano'
  | 'susurro_abismo'
  | 'tension_metalica_terror'
  | 'senal_scifi_radar'
  | 'pulso_energia_scifi'
  | 'consola_beeps_scifi'
  | 'boing_comico'
  | 'pop_burbuja_humor'
  | 'crujido_madera'
  | 'contacto_asiento'
  | 'escaner_laboratorio'
  | 'sello_expediente'
  | 'aplauso_pequeno'
  | 'caja_registradora'
  | 'martillo_golpe'
  | 'servo_robot'
  | 'confeti_popper'
  | 'puf_desaparicion'
  | 'ambiente_observatorio'
  | 'ambiente_ciudad_noche';

export interface SoundEffectSpec {
  id: SoundEffectId;
  label: string;
  /** Legacy broad group preserved for backward compatibility */
  category: 'foley' | 'combate' | 'fisica' | 'ambiente' | 'respiracion';
  /** Audio Studio 2.0 full 17-category taxonomy */
  fxCategory: SoundFxCategoryId;
  defaultDurationSec: number;
  description: string;
}

export const SOUND_EFFECT_CATALOG: readonly SoundEffectSpec[] = [
  // Naturaleza
  { id: 'brisa_bosque', label: 'Brisa entre árboles', category: 'ambiente', fxCategory: 'naturaleza', defaultDurationSec: 3.2, description: 'Susurro orgánico de viento suave entre follaje y ramas.' },
  // Animales
  { id: 'canto_aves', label: 'Canto de aves al amanecer', category: 'ambiente', fxCategory: 'animales', defaultDurationSec: 1.8, description: 'Trinos melódicos modulados de aves en espacio abierto.' },
  { id: 'rugido_animal', label: 'Rugido grave de criatura / fauna', category: 'combate', fxCategory: 'animales', defaultDurationSec: 1.45, description: 'Resonancia gutural descendente con aspereza orgánica.' },
  // Movimiento humano
  { id: 'paso_concreto', label: 'Pisada sobre concreto', category: 'foley', fxCategory: 'movimiento_humano', defaultDurationSec: 0.24, description: 'Pisada firme con textura de gravilla y resonancia de piso.' },
  { id: 'deslizamiento_calzado', label: 'Deslizamiento de calzado', category: 'foley', fxCategory: 'movimiento_humano', defaultDurationSec: 0.36, description: 'Fricción orgánica de suela de goma sobre cemento.' },
  { id: 'ropa_chamarra', label: 'Movimiento de chamarra / tela', category: 'foley', fxCategory: 'movimiento_humano', defaultDurationSec: 0.56, description: 'Roce en capas de tela gruesa al girar o caminar.' },
  // Respiraciones
  { id: 'respiracion_agitada', label: 'Respiración agitada / jadeo', category: 'respiracion', fxCategory: 'respiraciones', defaultDurationSec: 0.88, description: 'Inhalación y exhalación con resonancia faríngea natural.' },
  { id: 'suspiro_hondo', label: 'Suspiro resignado', category: 'respiracion', fxCategory: 'respiraciones', defaultDurationSec: 0.74, description: 'Exhalación grave de calma o resignación antes de actuar.' },
  { id: 'reaccion_esfuerzo', label: 'Reacción vocal de esfuerzo', category: 'respiracion', fxCategory: 'respiraciones', defaultDurationSec: 0.36, description: 'Exhalación corta de esfuerzo corporal al cargar o golpear.' },
  // Combate
  { id: 'whoosh_golpe', label: 'Whoosh de golpe rápido', category: 'combate', fxCategory: 'combate', defaultDurationSec: 0.3, description: 'Barrido aerodinámico de aire con cuerpo grave y cola limpia.' },
  { id: 'impacto_estilizado', label: 'Impacto estilizado de acción', category: 'combate', fxCategory: 'combate', defaultDurationSec: 0.36, description: 'Golpe cinematográfico en capas (subgrave + cuerpo + transiente seco).' },
  { id: 'bloqueo_antebrazo', label: 'Bloqueo firme de guardia', category: 'combate', fxCategory: 'combate', defaultDurationSec: 0.26, description: 'Choque seco y tenso de antebrazos con roce de tela.' },
  // Física
  { id: 'caida_cuerpo_concreto', label: 'Caída corporal al suelo', category: 'fisica', fxCategory: 'fisica', defaultDurationSec: 0.54, description: 'Aterrizaje pesado en dos tiempos sobre concreto con arrastre.' },
  { id: 'caja_madera_caida', label: 'Caja de madera cayendo', category: 'fisica', fxCategory: 'fisica', defaultDurationSec: 0.58, description: 'Resonancia hueca de madera en modos propios + rebotes asimétricos.' },
  { id: 'caja_arrastre', label: 'Arrastre de caja sobre suelo', category: 'fisica', fxCategory: 'fisica', defaultDurationSec: 0.66, description: 'Fricción áspera de madera contra cemento con vibración grave.' },
  { id: 'puerta_almacen', label: 'Puerta metálica / compuerta', category: 'fisica', fxCategory: 'fisica', defaultDurationSec: 1.0, description: 'Deslizamiento pesado sobre riel metálico y cierre resonante.' },
  // Impactos
  { id: 'silla_metal_golpe', label: 'Silla / metal golpeado', category: 'fisica', fxCategory: 'impactos', defaultDurationSec: 0.68, description: 'Modos metálicos inarmónicos amortiguados de mobiliario.' },
  { id: 'impacto_vidrio', label: 'Impacto / estallido de vidrio', category: 'fisica', fxCategory: 'impactos', defaultDurationSec: 0.65, description: 'Transiente cristalino agudo con cascada de esquirlas.' },
  { id: 'golpe_subgrave_cine', label: 'Boom subgrave cinematográfico', category: 'combate', fxCategory: 'impactos', defaultDurationSec: 1.35, description: 'Caída de subgrave profundo para revelaciones y cortes dramáticos.' },
  // Vehículos
  { id: 'motor_arranque', label: 'Arranque y ralentí de motor', category: 'fisica', fxCategory: 'vehiculos', defaultDurationSec: 1.8, description: 'Encendido con vibración de cilindros y estabilización de revoluciones.' },
  { id: 'paso_vehiculo_doppler', label: 'Vehículo pasando (efecto Doppler)', category: 'ambiente', fxCategory: 'vehiculos', defaultDurationSec: 2.1, description: 'Barrido de motor y rodadura con descenso tonal Doppler.' },
  // Maquinaria
  { id: 'viga_metal_crujido', label: 'Crujido de viga metálica', category: 'ambiente', fxCategory: 'maquinaria', defaultDurationSec: 1.5, description: 'Tensión estructural metálica lejana en nave o estación.' },
  { id: 'zumbido_maquinaria', label: 'Zumbido de generador / servidor', category: 'ambiente', fxCategory: 'maquinaria', defaultDurationSec: 2.6, description: 'Pulsación electromecánica estable de transformador y ventilación.' },
  // Electricidad
  { id: 'chispa_electrica', label: 'Chispa eléctrica / cortocircuito', category: 'fisica', fxCategory: 'electricidad', defaultDurationSec: 0.42, description: 'Chasquido de alto voltaje con ráfaga de descarga crujiente.' },
  { id: 'arco_voltaico', label: 'Arco voltaico sostenido', category: 'fisica', fxCategory: 'electricidad', defaultDurationSec: 1.15, description: 'Zumbido armónico de 120 Hz con crepitación eléctrica modulada.' },
  // Agua
  { id: 'goteo_agua', label: 'Goteo de agua resonante', category: 'foley', fxCategory: 'agua', defaultDurationSec: 0.32, description: 'Gota cayendo con barrido ascendente característico de burbuja.' },
  { id: 'corriente_agua', label: 'Corriente / flujo de agua', category: 'ambiente', fxCategory: 'agua', defaultDurationSec: 2.8, description: 'Flujo continuo filtrado en bandas para ríos, lluvia o tubería.' },
  // Fuego
  { id: 'fuego_crepitante', label: 'Fuego crepitante / fogata', category: 'ambiente', fxCategory: 'fuego', defaultDurationSec: 2.5, description: 'Combustión grave cálida con chispazos aleatorios de madera.' },
  // Clima
  { id: 'viento_industrial', label: 'Ráfaga de viento', category: 'ambiente', fxCategory: 'clima', defaultDurationSec: 2.9, description: 'Corriente de aire resonante pasando por ventanales o montañas.' },
  { id: 'lluvia_nocturna', label: 'Lluvia nocturna sobre cristal', category: 'ambiente', fxCategory: 'clima', defaultDurationSec: 3.6, description: 'Lluvia suave y constante ideal para escenas de observatorio o ciudad.' },
  { id: 'trueno_lejano', label: 'Trueno profundo lejano', category: 'ambiente', fxCategory: 'clima', defaultDurationSec: 3.1, description: 'Estallido atmosférico inicial con retumbo subgrave prolongado.' },
  // Terror
  { id: 'susurro_abismo', label: 'Susurro / respiración del abismo', category: 'ambiente', fxCategory: 'terror', defaultDurationSec: 2.2, description: 'Textura espectral inquietante con resonancia cavernosa.' },
  { id: 'tension_metalica_terror', label: 'Chirrido metálico de terror', category: 'ambiente', fxCategory: 'terror', defaultDurationSec: 1.7, description: 'Modos metálicos disonantes con deslizamiento tenso.' },
  // Ciencia ficción
  { id: 'senal_scifi_radar', label: 'Señal de radar / baliza espacial', category: 'foley', fxCategory: 'ciencia_ficcion', defaultDurationSec: 1.1, description: 'Pulso armónico de transmisión con eco digital cristalino.' },
  { id: 'pulso_energia_scifi', label: 'Pulso de energía / escáner', category: 'combate', fxCategory: 'ciencia_ficcion', defaultDurationSec: 0.85, description: 'Barrido FM futurista de carga y liberación de energía.' },
  { id: 'consola_beeps_scifi', label: 'Telemetría de consola sci-fi', category: 'foley', fxCategory: 'ciencia_ficcion', defaultDurationSec: 0.72, description: 'Secuencia limpia de confirmaciones digitales de terminal.' },
  // Humor
  { id: 'boing_comico', label: 'Resorte / boing cómico', category: 'foley', fxCategory: 'humor', defaultDurationSec: 0.62, description: 'Oscilación elástica caricaturesca con modulación de tono.' },
  { id: 'pop_burbuja_humor', label: 'Pop / burbuja de acento cómico', category: 'foley', fxCategory: 'humor', defaultDurationSec: 0.22, description: 'Estallido ligero ascendente para remates visuales y comedia.' },
  // SILLA 04/07: mobiliario y laboratorio
  { id: 'crujido_madera', label: 'Crujido de madera (silla)', category: 'foley', fxCategory: 'fisica', defaultDurationSec: 0.7, description: 'Fricción adherencia-deslizamiento entre juntas: tren de chasquidos con modos de madera (180–900 Hz) y deriva de tono.' },
  { id: 'contacto_asiento', label: 'Contacto cuerpo-asiento', category: 'foley', fxCategory: 'movimiento_humano', defaultDurationSec: 0.45, description: 'Golpe sordo amortiguado del cuerpo sobre un asiento + roce de tela y respuesta de la estructura.' },
  { id: 'escaner_laboratorio', label: 'Escáner de laboratorio', category: 'foley', fxCategory: 'ciencia_ficcion', defaultDurationSec: 1.4, description: 'Barrido senoidal con brillo armónico y pulsos de lectura (medición científica).' },
  { id: 'aplauso_pequeno', label: 'Aplausos (2 personas)', category: 'foley', fxCategory: 'movimiento_humano', defaultDurationSec: 2.4, description: 'Dos personas aplaudiendo a 3,2 y 2,9 golpes/s (ráfagas de ruido filtrado en banda, 1,3–2 kHz).' },
  { id: 'sello_expediente', label: 'Sello de expediente', category: 'foley', fxCategory: 'fisica', defaultDurationSec: 0.32, description: 'Golpe de sello de goma sobre papel en mesa de madera: transitorio + cuerpo grave corto.' },
  { id: 'caja_registradora', label: 'Caja registradora («ka-ching»)', category: 'foley', fxCategory: 'humor', defaultDurationSec: 0.9, description: 'Golpe mecánico del cajón + campanilla metálica inarmónica (2,4/3,9/5,6 kHz) con cola brillante.' },
  { id: 'martillo_golpe', label: 'Martillo sobre ladrillo/concreto', category: 'foley', fxCategory: 'fisica', defaultDurationSec: 0.28, description: 'Impacto de acero sobre material duro: chasquido de banda ancha + modos metálicos cortos + cuerpo grave.' },
  { id: 'servo_robot', label: 'Servomotor de brazo robótico', category: 'foley', fxCategory: 'ciencia_ficcion', defaultDurationSec: 0.8, description: 'Zumbido de motor con engranes: diente de sierra con tono que sube y baja + tren de chasquidos del reductor.' },
  { id: 'confeti_popper', label: 'Lanzador de confeti', category: 'foley', fxCategory: 'humor', defaultDurationSec: 1.2, description: 'Estallido de aire comprimido + lluvia de papelitos (crepitar de ruido agudo que decae).' },
  { id: 'puf_desaparicion', label: '«Puf» de desaparición', category: 'foley', fxCategory: 'humor', defaultDurationSec: 0.55, description: 'Soplo de ruido con filtro que se cierra + destello agudo descendente (objeto que se esfuma).' },
  // Ambientes urbanos y domésticos
  { id: 'ambiente_almacen', label: 'Ambiente base de almacén', category: 'ambiente', fxCategory: 'ambientes_urbanos_domesticos', defaultDurationSec: 6.0, description: 'Fondo atmosférico grave y natural de nave industrial.' },
  { id: 'ambiente_observatorio', label: 'Ambiente de observatorio nocturno', category: 'ambiente', fxCategory: 'ambientes_urbanos_domesticos', defaultDurationSec: 5.0, description: 'Zumbido sutil de instrumentos, lluvia suave en cúpula y sala tranquila.' },
  { id: 'ambiente_ciudad_noche', label: 'Ambiente urbano nocturno lejano', category: 'ambiente', fxCategory: 'ambientes_urbanos_domesticos', defaultDurationSec: 5.0, description: 'Rumores distantes de tráfico y brisa entre edificios.' },
];

export interface SoundSynthesisParams {
  id: SoundEffectId;
  sampleRate: number;
  durationSec?: number;
  pitch?: number; // 0.55..1.8 (frecuencia)
  variantSeed?: number;
  intensity?: number; // 0.25..1.5
  /** Physical distance in meters (adds air absorption & attenuation) */
  distanceMeters?: number;
  /** Sub-bass depth enhancement (0..1) */
  depthSub?: number;
  /** Playback/envelope speed scale (0.5..2.0) */
  speed?: number;
  /** Filter / modal resonance (0..1) */
  resonance?: number;
  /** Room / hall reverb wet mix (0..0.8) */
  reverbWet?: number;
  /** Saturation / grit distortion (0..1) */
  distortion?: number;
  /** Stereo panorama (-1 left .. +1 right) for stereo rendering */
  stereoPan?: number;
}

export interface SoundLayerItem {
  id: string;
  effectId: SoundEffectId;
  label?: string;
  offsetSec: number;
  durationSec?: number;
  gain: number;
  pitch: number;
  pan: number;
  intensity?: number;
  depthSub?: number;
  resonance?: number;
  reverbWet?: number;
  distortion?: number;
  distanceMeters?: number;
  variantSeed?: number;
  muted?: boolean;
}

export interface RenderedStereoSfx {
  left: Float32Array;
  right: Float32Array;
  sampleRate: number;
  durationSec: number;
}

function makeRng(seed: number): () => number {
  let s = (seed | 0) || 4242;
  return () => {
    s = (s * 1664525 + 1013904223) | 0;
    return ((s >>> 0) / 4294967296) * 2 - 1;
  };
}

/**
 * Generates organic, layered mono PCM samples for any of the 41 SFX across all 17 categories.
 * Applies deterministic per-seed micro-variations so repeated events sound alive.
 */
export function synthesizeSoundEffect(params: SoundSynthesisParams): Float32Array {
  const spec = SOUND_EFFECT_CATALOG.find((s) => s.id === params.id) ?? SOUND_EFFECT_CATALOG[0]!;
  const sr = params.sampleRate;
  const seed = (params.variantSeed ?? 1) * 7919 + spec.id.length * 131 + spec.id.charCodeAt(0) * 17;
  const rand = makeRng(seed);

  const pitchJitter = 1 + rand() * 0.045;
  const decayJitter = 1 + rand() * 0.075;
  const toneJitter = 0.88 + Math.abs(rand()) * 0.24;

  const speed = Math.max(0.5, Math.min(2.0, params.speed ?? 1.0));
  const baseDur = Math.max(0.08, params.durationSec ?? spec.defaultDurationSec);
  const dur = Math.max(0.08, baseDur / speed);
  const pitch = Math.max(0.5, Math.min(2.0, (params.pitch ?? 1.0) * pitchJitter));
  const intensity = Math.max(0.2, Math.min(1.5, params.intensity ?? 1.0));
  const dist = Math.max(0.5, Math.min(28, params.distanceMeters ?? 2.4));
  const distAtten = 1 / (1 + Math.max(0, dist - 2.0) * 0.07);
  const depthSub = Math.max(0, Math.min(1, params.depthSub ?? 0));
  const resonance = Math.max(0, Math.min(1, params.resonance ?? 0.35));
  const reverbWet = Math.max(0, Math.min(0.8, params.reverbWet ?? 0));
  const distortion = Math.max(0, Math.min(1, params.distortion ?? 0));

  const reverbTail = reverbWet > 0.02 ? 0.38 : 0;
  const nCore = Math.ceil(dur * sr);
  const n = Math.ceil((dur + reverbTail) * sr);
  const out = new Float32Array(n);

  let lp = 0;
  let lp2 = 0;
  let bp1 = 0;
  let bp2 = 0;
  let distLp = 0;
  let subPhase = 0;

  const addRoomTap =
    spec.category === 'combate' || spec.category === 'fisica' || spec.category === 'foley';
  const tapDelay = Math.max(1, Math.floor((0.024 + Math.abs(rand()) * 0.012) * sr));
  const tapDelay2 = Math.max(1, Math.floor((0.058 + Math.abs(rand()) * 0.018) * sr));

  for (let i = 0; i < nCore; i++) {
    const t = i / sr;
    const u = i / Math.max(1, nCore - 1);
    const noise = rand();

    let s = 0;
    switch (params.id) {
      case 'paso_concreto': {
        const heel = Math.sin(2 * Math.PI * (88 * pitch * Math.exp(-t * 16) + 34) * t) * Math.exp(-t * 26 * decayJitter);
        const tToe = Math.max(0, t - 0.042);
        const toe = t > 0.042 ? Math.sin(2 * Math.PI * (124 * pitch * Math.exp(-tToe * 22)) * tToe) * Math.exp(-tToe * 34) * 0.45 : 0;
        lp = lp * 0.72 + noise * 0.28;
        const grit = (noise - lp) * Math.exp(-t * 36) * 0.36 * toneJitter;
        s = (heel * 0.82 + toe + grit) * 0.88;
        break;
      }

      case 'deslizamiento_calzado': {
        const env = Math.sin(u * Math.PI) * Math.exp(-u * 0.95);
        lp = lp * 0.62 + noise * 0.38;
        lp2 = lp2 * 0.92 + lp * 0.08;
        const gravel = (lp - lp2) * 1.45;
        const rubber = Math.sin(2 * Math.PI * (1260 * pitch - u * 340) * t) * 0.14 * toneJitter;
        s = (gravel * 0.65 + rubber) * env * 0.76;
        break;
      }

      case 'ropa_chamarra': {
        const env = Math.sin(u * Math.PI) * (0.62 + 0.38 * Math.sin(u * Math.PI * 2.6));
        lp = lp * 0.82 + noise * 0.18;
        lp2 = lp2 * 0.95 + lp * 0.05;
        s = ((lp - lp2) * 2.4 + lp2 * 0.55) * env * 0.72;
        break;
      }

      case 'respiracion_agitada': {
        const inh = u < 0.4 ? Math.sin((u / 0.4) * Math.PI) * 0.48 : 0;
        const exh = u >= 0.44 ? Math.sin(((u - 0.44) / 0.56) * Math.PI) * 0.92 : 0;
        lp = lp * 0.78 + noise * 0.22;
        lp2 = lp2 * 0.94 + lp * 0.06;
        const throat = Math.sin(2 * Math.PI * (152 * pitch) * t) * 0.08 * exh;
        s = ((lp - lp2) * 2.4 * (inh + exh) + throat) * 0.74;
        break;
      }

      case 'suspiro_hondo': {
        const env = Math.pow(Math.sin(u * Math.PI), 1.35);
        lp = lp * 0.85 + noise * 0.15;
        lp2 = lp2 * 0.96 + lp * 0.04;
        const voiceHint = Math.sin(2 * Math.PI * (104 * pitch * (1 - u * 0.28)) * t) * 0.15;
        s = ((lp - lp2) * 2.6 + voiceHint) * env * 0.74;
        break;
      }

      case 'whoosh_golpe': {
        const env = Math.pow(Math.sin(u * Math.PI), 1.6);
        const freq = (190 + 420 * Math.sin(u * Math.PI)) * pitch;
        const w = (2 * Math.PI * freq) / sr;
        const r = 0.88 + resonance * 0.08;
        const y = 0.15 * noise + 2 * r * Math.cos(w) * bp1 - r * r * bp2;
        bp2 = bp1;
        bp1 = y;
        lp = lp * 0.88 + noise * 0.12;
        s = (y * 1.15 + lp * 0.55) * env * 0.92;
        break;
      }

      case 'impacto_estilizado': {
        const sub = Math.sin(2 * Math.PI * (118 * pitch * Math.exp(-t * 17) + 38) * t) * Math.exp(-t * 14 * decayJitter);
        const body = Math.sin(2 * Math.PI * (265 * pitch * Math.exp(-t * 26) + 95) * t) * Math.exp(-t * 24) * 0.52;
        lp = lp * 0.64 + noise * 0.36;
        const snap = (noise - lp) * Math.exp(-t * 44) * 0.62 * toneJitter;
        const cloth = lp * Math.exp(-t * 15) * 0.25;
        s = Math.tanh((sub * 1.12 + body + snap + cloth) * 1.28) * 0.92;
        break;
      }

      case 'bloqueo_antebrazo': {
        const slap = Math.sin(2 * Math.PI * (240 * pitch * Math.exp(-t * 22) + 85) * t) * Math.exp(-t * 25);
        lp = lp * 0.68 + noise * 0.32;
        const snap = (noise - lp) * Math.exp(-t * 52) * 0.72 * toneJitter;
        const rub = lp * Math.exp(-t * 14) * 0.26;
        s = Math.tanh((slap * 0.78 + snap + rub) * 1.2) * 0.86;
        break;
      }

      case 'caida_cuerpo_concreto': {
        const thud1 = Math.sin(2 * Math.PI * (72 * pitch * Math.exp(-t * 10) + 30) * t) * Math.exp(-t * 12 * decayJitter);
        const t2 = Math.max(0, t - 0.13);
        const thud2 = t > 0.13 ? Math.sin(2 * Math.PI * (62 * pitch) * t2) * Math.exp(-t2 * 16) * 0.44 : 0;
        lp = lp * 0.82 + noise * 0.18;
        s = Math.tanh((thud1 * 1.1 + thud2 + lp * Math.exp(-t * 6.5) * 0.42) * 1.18) * 0.9;
        break;
      }

      case 'caja_madera_caida': {
        const hit1 =
          (Math.sin(2 * Math.PI * 146 * pitch * t) * 0.58 +
            Math.sin(2 * Math.PI * 298 * pitch * t) * 0.42 +
            Math.sin(2 * Math.PI * 485 * pitch * t) * 0.24 +
            Math.sin(2 * Math.PI * 760 * pitch * t) * 0.12) *
          Math.exp(-t * 16 * decayJitter);
        const t2 = Math.max(0, t - 0.16);
        const hit2 =
          t > 0.16
            ? (Math.sin(2 * Math.PI * 164 * pitch * t2) * 0.48 + Math.sin(2 * Math.PI * 342 * pitch * t2) * 0.3) *
              Math.exp(-t2 * 20) * 0.55
            : 0;
        const t3 = Math.max(0, t - 0.29);
        const hit3 = t > 0.29 ? Math.sin(2 * Math.PI * 182 * pitch * t3) * Math.exp(-t3 * 26) * 0.28 : 0;
        lp = lp * 0.68 + noise * 0.32;
        s = Math.tanh((hit1 + hit2 + hit3 + (noise - lp) * Math.exp(-t * 34) * 0.44 * toneJitter) * 1.1) * 0.88;
        break;
      }

      case 'caja_arrastre': {
        const env = Math.sin(u * Math.PI);
        lp = lp * 0.78 + noise * 0.22;
        const stickSlip = 0.7 + 0.3 * Math.sin(t * 34 + Math.sin(t * 9) * 2);
        const rumble = Math.sin(2 * Math.PI * (92 * pitch + Math.sin(t * 24) * 14) * t) * 0.24;
        s = (lp * 0.82 * stickSlip + rumble) * env * 0.74;
        break;
      }

      case 'silla_metal_golpe': {
        const ring =
          (Math.sin(2 * Math.PI * 428 * pitch * t) * 0.36 +
            Math.sin(2 * Math.PI * 716 * pitch * t) * 0.3 +
            Math.sin(2 * Math.PI * 1165 * pitch * t) * 0.22 +
            Math.sin(2 * Math.PI * 1810 * pitch * t) * 0.12) *
          Math.exp(-t * (8.2 - resonance * 3.5) * decayJitter);
        const clack = noise * Math.exp(-t * 50) * 0.46;
        s = Math.tanh((ring + clack) * 1.1) * 0.8;
        break;
      }

      case 'viga_metal_crujido': {
        const env = Math.sin(u * Math.PI) * (0.62 + 0.38 * Math.sin(t * 7.5));
        const glide = 1 + 0.15 * Math.sin(u * Math.PI * 1.3);
        const metallic =
          Math.sin(2 * Math.PI * 208 * pitch * glide * t) * 0.38 +
          Math.sin(2 * Math.PI * 372 * pitch * glide * t) * 0.28 +
          Math.sin(2 * Math.PI * 612 * pitch * glide * t) * 0.18;
        s = metallic * env * 0.45;
        break;
      }

      case 'puerta_almacen': {
        const env = Math.sin(u * Math.PI);
        lp = lp * 0.88 + noise * 0.12;
        const rail =
          Math.sin(2 * Math.PI * (116 * pitch + 20 * Math.sin(t * 13)) * t) * 0.3 +
          Math.sin(2 * Math.PI * 490 * pitch * t) * 0.12;
        const latch =
          t > dur * 0.82
            ? Math.sin(2 * Math.PI * 245 * (t - dur * 0.82)) * Math.exp(-(t - dur * 0.82) * 24) * 0.55
            : 0;
        s = ((lp * 0.85 + rail) * env + latch) * 0.72;
        break;
      }

      case 'viento_industrial':
      case 'brisa_bosque': {
        const gust = Math.pow(Math.sin(u * Math.PI), 1.35) * (0.72 + 0.28 * Math.sin(t * (params.id === 'brisa_bosque' ? 2.8 : 1.9)));
        const freq = (params.id === 'brisa_bosque' ? 420 : 230) + 145 * Math.sin(u * Math.PI);
        const w = (2 * Math.PI * freq * pitch) / sr;
        const r = 0.94 + resonance * 0.04;
        const y = 0.075 * noise + 2 * r * Math.cos(w) * bp1 - r * r * bp2;
        bp2 = bp1;
        bp1 = y;
        lp = lp * 0.92 + noise * 0.08;
        s = (y * 1.1 + lp * 0.32) * gust * 0.62;
        break;
      }

      case 'ambiente_almacen': {
        const fade = Math.min(1, u * 12) * Math.min(1, (1 - u) * 12);
        lp = lp * 0.972 + noise * 0.028;
        lp2 = lp2 * 0.992 + lp * 0.008;
        const hum = Math.sin(2 * Math.PI * 60 * t) * 0.032 + Math.sin(2 * Math.PI * 120 * t) * 0.014;
        s = (lp2 * 2.1 + hum) * fade * 0.52;
        break;
      }

      case 'reaccion_esfuerzo': {
        const env = Math.sin(u * Math.PI) * Math.exp(-u * 1.35);
        const f0 = 114 * pitch * (1.12 - u * 0.32);
        const grunt = Math.sin(2 * Math.PI * f0 * t) * 0.52 + Math.sin(2 * Math.PI * f0 * 2.01 * t) * 0.24;
        lp = lp * 0.8 + noise * 0.2;
        s = Math.tanh((grunt + lp * 0.45) * 1.35) * env * 0.68;
        break;
      }

      // === NEW AUDIO STUDIO 2.0 GENERATORS (17 CATEGORIES COMPLETE) ===
      case 'canto_aves': {
        const chirpCycle = (t * 3.4) % 1;
        const chirpEnv = chirpCycle < 0.42 ? Math.sin((chirpCycle / 0.42) * Math.PI) : 0;
        const f = (1950 + 680 * Math.sin(chirpCycle * Math.PI * 2.6)) * pitch;
        s = (Math.sin(2 * Math.PI * f * t) * 0.7 + Math.sin(2 * Math.PI * f * 2 * t) * 0.2) * chirpEnv * Math.sin(u * Math.PI) * 0.58;
        break;
      }

      case 'rugido_animal': {
        const env = Math.pow(Math.sin(u * Math.PI), 0.75);
        const f0 = (118 - u * 54 + Math.sin(t * 28) * 12) * pitch;
        const growl =
          Math.sin(2 * Math.PI * f0 * t) * 0.55 +
          Math.sin(2 * Math.PI * f0 * 1.51 * t) * 0.35 +
          Math.sin(2 * Math.PI * f0 * 2.32 * t) * 0.22;
        lp = lp * 0.72 + noise * 0.28;
        s = Math.tanh((growl + lp * 0.65) * 1.8) * env * 0.85;
        break;
      }

      case 'impacto_vidrio': {
        const burst = noise * Math.exp(-t * 38) * 0.7;
        const shards =
          (Math.sin(2 * Math.PI * 2380 * pitch * t) * Math.exp(-t * 11) +
            Math.sin(2 * Math.PI * 3490 * pitch * t) * Math.exp(-t * 15) * 0.8 +
            Math.sin(2 * Math.PI * 4910 * pitch * t) * Math.exp(-t * 20) * 0.55) *
          (0.65 + 0.35 * Math.abs(noise));
        const t2 = Math.max(0, t - 0.11);
        const tinkle = t > 0.11 ? Math.sin(2 * Math.PI * 4120 * pitch * t2) * Math.exp(-t2 * 18) * 0.32 : 0;
        s = Math.tanh((burst + shards * 0.55 + tinkle) * 1.15) * 0.86;
        break;
      }

      case 'golpe_subgrave_cine': {
        const f = (86 * Math.exp(-t * 2.8) + 28) * pitch;
        const sub = Math.sin(2 * Math.PI * f * t) * Math.exp(-t * 2.1);
        const punch = Math.sin(2 * Math.PI * 140 * t) * Math.exp(-t * 24) * 0.45;
        lp = lp * 0.85 + noise * 0.15;
        s = Math.tanh((sub * 1.25 + punch + lp * Math.exp(-t * 9) * 0.3) * 1.35) * 0.92;
        break;
      }

      case 'motor_arranque': {
        const env = Math.min(1, u * 10) * Math.min(1, (1 - u) * 6);
        const rpm = u < 0.32 ? 22 + u * 120 : 60 + Math.sin(t * 7) * 4;
        const f0 = rpm * pitch;
        const cyl =
          Math.sin(2 * Math.PI * f0 * t) * 0.5 +
          Math.sin(2 * Math.PI * f0 * 2 * t) * 0.32 +
          Math.sin(2 * Math.PI * f0 * 3 * t) * 0.18;
        lp = lp * 0.8 + noise * 0.2;
        s = Math.tanh((cyl + lp * 0.35) * 1.4) * env * 0.74;
        break;
      }

      case 'paso_vehiculo_doppler': {
        const env = Math.pow(Math.sin(u * Math.PI), 1.5);
        const doppler = (1.28 - u * 0.56) * pitch;
        const eng = Math.sin(2 * Math.PI * 108 * doppler * t) * 0.45 + Math.sin(2 * Math.PI * 216 * doppler * t) * 0.22;
        lp = lp * 0.78 + noise * 0.22;
        s = (eng + lp * 0.75) * env * 0.78;
        break;
      }

      case 'zumbido_maquinaria': {
        const fade = Math.min(1, u * 10) * Math.min(1, (1 - u) * 10);
        const pulse = 0.82 + 0.18 * Math.sin(2 * Math.PI * 3.5 * t);
        const hum =
          Math.sin(2 * Math.PI * 60 * pitch * t) * 0.42 +
          Math.sin(2 * Math.PI * 120 * pitch * t) * 0.24 +
          Math.sin(2 * Math.PI * 180 * pitch * t) * 0.12;
        lp = lp * 0.9 + noise * 0.1;
        s = (hum * pulse + lp * 0.26) * fade * 0.65;
        break;
      }

      case 'chispa_electrica': {
        const burstEnv = Math.exp(-t * 11) * (0.4 + 0.6 * (Math.sin(t * 210) > 0 ? 1 : 0.25));
        const crackle = noise * (Math.abs(noise) > 0.62 ? 1.4 : 0.3);
        const buzz = Math.sin(2 * Math.PI * 260 * pitch * t) * 0.25 + Math.sin(2 * Math.PI * 1480 * pitch * t) * 0.18;
        s = Math.tanh((crackle * 0.85 + buzz) * burstEnv * 1.6) * 0.88;
        break;
      }

      case 'arco_voltaico': {
        const env = Math.sin(u * Math.PI) * (0.72 + 0.28 * Math.sin(t * 42));
        const buzz =
          Math.sin(2 * Math.PI * 120 * pitch * t) * 0.42 +
          Math.sin(2 * Math.PI * 360 * pitch * t) * 0.28 +
          Math.sin(2 * Math.PI * 840 * pitch * t) * 0.15;
        const snap = Math.abs(noise) > 0.78 ? noise * 0.9 : noise * 0.15;
        s = Math.tanh((buzz + snap) * 1.45) * env * 0.78;
        break;
      }

      case 'goteo_agua': {
        const f = (480 + u * 1180) * pitch;
        const env = Math.exp(-t * 18) * Math.min(1, t * 220);
        s = Math.sin(2 * Math.PI * f * t) * env * 0.84;
        break;
      }

      case 'corriente_agua':
      case 'lluvia_nocturna': {
        const fade = Math.min(1, u * 12) * Math.min(1, (1 - u) * 12);
        lp = lp * (params.id === 'lluvia_nocturna' ? 0.62 : 0.78) + noise * (params.id === 'lluvia_nocturna' ? 0.38 : 0.22);
        lp2 = lp2 * 0.94 + lp * 0.06;
        const drop = Math.abs(noise) > 0.94 ? noise * 0.42 : 0;
        const flow = (lp - lp2 * 0.6) * (0.85 + 0.15 * Math.sin(t * 2.3));
        s = (flow * 0.72 + drop * 0.45) * fade * 0.68;
        break;
      }

      case 'fuego_crepitante': {
        const fade = Math.min(1, u * 10) * Math.min(1, (1 - u) * 10);
        lp = lp * 0.93 + noise * 0.07;
        const flame = lp * 1.45 * (0.75 + 0.25 * Math.sin(t * 5.2));
        const crackle = Math.abs(noise) > 0.92 ? noise * 1.15 : 0;
        s = Math.tanh((flame + crackle * 0.65) * 1.15) * fade * 0.74;
        break;
      }

      case 'trueno_lejano': {
        const crack = noise * Math.exp(-t * 6.5) * 0.7;
        lp = lp * 0.965 + noise * 0.035;
        const rumbleEnv = Math.min(1, t * 5) * Math.exp(-t * 0.95) * (0.7 + 0.3 * Math.sin(t * 4.1));
        const sub = Math.sin(2 * Math.PI * 44 * pitch * t) * 0.35 * rumbleEnv;
        s = Math.tanh((crack * 0.45 + lp * 2.6 * rumbleEnv + sub) * 1.3) * 0.9;
        break;
      }

      case 'susurro_abismo': {
        const env = Math.sin(u * Math.PI);
        const f = (280 + 90 * Math.sin(t * 1.7)) * pitch;
        const w = (2 * Math.PI * f) / sr;
        const r = 0.955 + resonance * 0.03;
        const y = 0.09 * noise + 2 * r * Math.cos(w) * bp1 - r * r * bp2;
        bp2 = bp1;
        bp1 = y;
        const sub = Math.sin(2 * Math.PI * 52 * pitch * t) * 0.22;
        s = (y * 1.15 + sub) * env * 0.72;
        break;
      }

      case 'tension_metalica_terror': {
        const env = Math.pow(Math.sin(u * Math.PI), 0.9);
        const glide = 1 + u * 0.32;
        const sc =
          Math.sin(2 * Math.PI * 618 * pitch * glide * t) * 0.38 +
          Math.sin(2 * Math.PI * 947 * pitch * glide * t) * 0.3 +
          Math.sin(2 * Math.PI * 1492 * pitch * glide * t) * 0.22;
        s = Math.tanh(sc * 1.3) * env * 0.56;
        break;
      }

      case 'senal_scifi_radar': {
        const env = Math.exp(-t * 3.1) * Math.min(1, t * 140);
        const f0 = 880 * pitch;
        const ping = Math.sin(2 * Math.PI * f0 * t) * 0.65 + Math.sin(2 * Math.PI * f0 * 1.5 * t) * 0.25;
        const echoT = Math.max(0, t - 0.34);
        const echo = t > 0.34 ? Math.sin(2 * Math.PI * f0 * echoT) * Math.exp(-echoT * 4.2) * 0.32 : 0;
        s = (ping * env + echo) * 0.76;
        break;
      }

      case 'pulso_energia_scifi': {
        const env = Math.sin(u * Math.PI) * Math.exp(-u * 0.8);
        const f = (160 + 620 * Math.pow(1 - u, 1.5)) * pitch;
        const fm = Math.sin(2 * Math.PI * (f + Math.sin(2 * Math.PI * 44 * t) * 90) * t);
        s = Math.tanh(fm * 1.35) * env * 0.78;
        break;
      }

      case 'consola_beeps_scifi': {
        const slot = Math.floor(u * 4);
        const localU = (u * 4) % 1;
        const freqs = [740, 988, 880, 1318];
        const env = localU < 0.65 ? Math.sin((localU / 0.65) * Math.PI) : 0;
        s = Math.sin(2 * Math.PI * freqs[slot % 4]! * pitch * t) * env * 0.64;
        break;
      }

      case 'boing_comico': {
        const env = Math.exp(-t * 4.2);
        const f = (150 + 260 * u + Math.sin(2 * Math.PI * 14 * t) * 75) * pitch;
        s = Math.sin(2 * Math.PI * f * t) * env * 0.8;
        break;
      }

      case 'crujido_madera': {
        // chasquidos de adherencia-deslizamiento: densidad y tono derivan a lo largo del crujido
        const env = Math.sin(u * Math.PI) ** 0.6;
        const rate = 38 + 26 * Math.sin(u * Math.PI * 1.3);
        const ph = (t * rate) % 1;
        const tick = ph < 0.05 ? (1 - ph / 0.05) * (0.6 + 0.4 * Math.abs(noise)) : 0;
        bp1 += (tick - bp1) * 0.5;
        const f0 = (210 + 70 * Math.sin(u * 5.2)) * pitch;
        const body =
          Math.sin(2 * Math.PI * f0 * t) * 0.5 + Math.sin(2 * Math.PI * f0 * 2.31 * t) * 0.28 + Math.sin(2 * Math.PI * f0 * 4.1 * t) * 0.12;
        lp = lp * 0.9 + bp1 * 0.1;
        lp2 = lp2 * 0.6 + noise * 0.4;
        s = (lp * body * 2.4 + bp1 * 0.18 + (noise - lp2) * 0.04 * env) * env * 0.9;
        break;
      }

      case 'contacto_asiento': {
        const thump = Math.sin(2 * Math.PI * (96 * pitch * Math.exp(-t * 9) + 46) * t) * Math.exp(-t * 18 * decayJitter);
        const frame = (Math.sin(2 * Math.PI * 232 * pitch * t) * 0.5 + Math.sin(2 * Math.PI * 517 * pitch * t) * 0.25) * Math.exp(-t * 30);
        lp = lp * 0.82 + noise * 0.18;
        const cloth = (noise - lp) * Math.exp(-((t - 0.05) ** 2) / 0.004) * 0.22 * toneJitter;
        s = Math.tanh((thump * 1.05 + frame * 0.35 + cloth) * 1.2) * 0.9;
        break;
      }

      case 'escaner_laboratorio': {
        const env = Math.min(1, u * 10) * Math.min(1, (1 - u) * 6);
        const f = (420 + 1180 * (0.5 - 0.5 * Math.cos(u * Math.PI * 2))) * pitch;
        bp2 += (2 * Math.PI * f) / sr;
        const shimmer = Math.sin(bp2) * 0.5 + Math.sin(bp2 * 2.01) * 0.18 + Math.sin(bp2 * 3.98) * 0.07;
        const pulse = 0.55 + 0.45 * Math.sign(Math.sin(2 * Math.PI * 9 * t));
        s = shimmer * pulse * env * 0.5;
        break;
      }

      case 'aplauso_pequeno': {
        // golpes en k/3.2 s (persona A, sincronizable con el gesto «aplaudir») y k/2.9 s + 0.07 (persona B)
        const fade = Math.min(1, (1 - u) * 8);
        const ta = t % (1 / 3.2);
        const tb = (t + 1 / 2.9 - 0.07) % (1 / 2.9);
        const ea = Math.exp(-ta * 140) * (ta < 0.002 ? ta / 0.002 : 1);
        const eb = Math.exp(-tb * 120) * (tb < 0.002 ? tb / 0.002 : 1) * 0.8;
        lp = lp * 0.55 + noise * 0.45;
        lp2 = lp2 * 0.88 + noise * 0.12;
        const bandA = lp - lp2;
        bp1 = bp1 * 0.4 + noise * 0.6;
        const bandB = bp1 - lp;
        s = (bandA * ea * 1.6 + bandB * eb * 1.4) * fade;
        break;
      }

      case 'sello_expediente': {
        lp = lp * 0.55 + noise * 0.45;
        const snap = (noise - lp) * Math.exp(-t * 90) * 0.9;
        const wood = (Math.sin(2 * Math.PI * 180 * pitch * t) * 0.6 + Math.sin(2 * Math.PI * 410 * pitch * t) * 0.3) * Math.exp(-t * 28);
        const low = Math.sin(2 * Math.PI * 70 * pitch * t) * Math.exp(-t * 20) * 0.6;
        s = Math.tanh((snap + wood + low) * 1.3) * 0.88;
        break;
      }

      case 'caja_registradora': {
        // cajón: golpe seco + campanilla inarmónica que entra a los 60 ms
        lp = lp * 0.6 + noise * 0.4;
        const clunk = ((noise - lp) * 0.7 + Math.sin(2 * Math.PI * 140 * pitch * t) * 0.6) * Math.exp(-t * 45);
        const tb = Math.max(0, t - 0.06);
        const bell =
          tb > 0
            ? (Math.sin(2 * Math.PI * 2400 * pitch * tb) * 0.5 + Math.sin(2 * Math.PI * 3910 * pitch * tb) * 0.32 + Math.sin(2 * Math.PI * 5620 * pitch * tb) * 0.18) *
              Math.exp(-tb * 4.5) *
              Math.min(1, tb / 0.002)
            : 0;
        s = Math.tanh((clunk + bell * 0.75) * 1.2) * 0.85;
        break;
      }

      case 'martillo_golpe': {
        lp = lp * 0.5 + noise * 0.5;
        const crack = (noise - lp) * Math.exp(-t * 110) * 1.1;
        const ring = (Math.sin(2 * Math.PI * 1830 * pitch * t) * 0.35 + Math.sin(2 * Math.PI * 3120 * pitch * t) * 0.2) * Math.exp(-t * 38 * decayJitter);
        const body = Math.sin(2 * Math.PI * 95 * pitch * t) * Math.exp(-t * 26) * 0.7;
        s = Math.tanh((crack + ring + body) * 1.25) * 0.9;
        break;
      }

      case 'servo_robot': {
        const env = Math.min(1, u * 12) * Math.min(1, (1 - u) * 8);
        const f = (310 + 260 * Math.sin(u * Math.PI)) * pitch;
        bp2 += (2 * Math.PI * f) / sr;
        const saw = ((bp2 / (2 * Math.PI)) % 1) * 2 - 1;
        lp = lp * 0.7 + saw * 0.3;
        const gears = ((t * 46) % 1) < 0.08 ? 0.35 * Math.abs(noise) : 0;
        s = (lp * 0.6 + Math.sin(bp2 * 2) * 0.12 + gears) * env * 0.7;
        break;
      }

      case 'confeti_popper': {
        lp = lp * 0.75 + noise * 0.25;
        const pop = (lp * 1.6 + Math.sin(2 * Math.PI * 85 * t) * 0.5) * Math.exp(-t * 30);
        lp2 = lp2 * 0.3 + noise * 0.7;
        const hi = noise - lp2 * 0.6;
        const flutter = hi * (0.5 + 0.5 * Math.sin(2 * Math.PI * 23 * t + noise)) * Math.exp(-Math.max(0, t - 0.04) * 3.2) * Math.min(1, Math.max(0, t - 0.03) / 0.05) * 0.32;
        s = Math.tanh((pop + flutter) * 1.2) * 0.85;
        break;
      }

      case 'puf_desaparicion': {
        const env = Math.min(1, t / 0.015) * Math.exp(-t * 7);
        const a = 0.08 + 0.85 * Math.exp(-t * 9); // el filtro se cierra
        lp = lp * (1 - a) + noise * a;
        const sparkle = Math.sin(2 * Math.PI * (2600 - 1700 * u) * pitch * t) * Math.exp(-t * 10) * 0.18;
        s = (lp * 1.5 + sparkle) * env * 0.85;
        break;
      }

      case 'pop_burbuja_humor': {
        const env = Math.sin(u * Math.PI) * Math.exp(-u * 1.6);
        const f = (240 + u * 960) * pitch;
        s = Math.sin(2 * Math.PI * f * t) * env * 0.86;
        break;
      }

      case 'ambiente_observatorio': {
        const fade = Math.min(1, u * 12) * Math.min(1, (1 - u) * 12);
        lp = lp * 0.94 + noise * 0.06;
        lp2 = lp2 * 0.99 + lp * 0.01;
        const hum =
          Math.sin(2 * Math.PI * 58 * pitch * t) * 0.045 +
          Math.sin(2 * Math.PI * 116 * pitch * t) * 0.02 +
          Math.sin(2 * Math.PI * 440 * t) * 0.006 * (0.5 + 0.5 * Math.sin(t * 0.8));
        s = (lp * 0.25 + lp2 * 1.45 + hum) * fade * 0.54;
        break;
      }

      case 'ambiente_ciudad_noche': {
        const fade = Math.min(1, u * 12) * Math.min(1, (1 - u) * 12);
        lp = lp * 0.96 + noise * 0.04;
        lp2 = lp2 * 0.992 + lp * 0.008;
        const swell = 0.78 + 0.22 * Math.sin(t * 0.9);
        s = (lp2 * 2.2 * swell + lp * 0.14) * fade * 0.52;
        break;
      }
    }

    // Optional Sub-bass Depth enhancer
    if (depthSub > 0.01) {
      subPhase += (2 * Math.PI * 52 * pitch) / sr;
      const subEnv = Math.sin(u * Math.PI);
      s += Math.sin(subPhase) * depthSub * 0.34 * subEnv;
    }

    // Optional Distortion / Saturation
    if (distortion > 0.01) {
      const drive = 1 + distortion * 5.0;
      s = Math.tanh(s * drive) / Math.tanh(drive * 0.8);
    }

    // Distance air-absorption low-pass
    const airAlpha = Math.max(0.22, 1 - Math.max(0, dist - 2.5) * 0.045);
    distLp += (s - distLp) * airAlpha;
    out[i] = Math.tanh(distLp * intensity * distAtten);
  }

  // Early reflections for physical/combat/foley realism
  if (addRoomTap && n > tapDelay2 + 16) {
    for (let i = n - 1; i >= tapDelay; i--) {
      let ref = out[i - tapDelay]! * 0.14;
      if (i >= tapDelay2) ref += out[i - tapDelay2]! * 0.07;
      out[i] = Math.tanh(out[i]! + ref);
    }
  }

  // Optional Room / Hall Reverb
  if (reverbWet > 0.02) {
    const revTaps = [
      { d: Math.floor(0.033 * sr), g: 0.34 },
      { d: Math.floor(0.067 * sr), g: 0.26 },
      { d: Math.floor(0.113 * sr), g: 0.18 },
      { d: Math.floor(0.179 * sr), g: 0.12 },
    ];
    const wetBuf = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      let acc = 0;
      for (let t = 0; t < revTaps.length; t++) {
        const idx = i - revTaps[t]!.d;
        if (idx >= 0) acc += out[idx]! * revTaps[t]!.g;
      }
      wetBuf[i] = acc;
    }
    for (let i = 0; i < n; i++) {
      out[i] = Math.tanh(out[i]! * (1 - reverbWet * 0.25) + wetBuf[i]! * reverbWet * 0.85);
    }
  }

  return out;
}

/** Synthesizes stereo SFX with constant-power stereo panorama (`stereoPan: -1..+1`). */
export function synthesizeSoundEffectStereo(params: SoundSynthesisParams): RenderedStereoSfx {
  const mono = synthesizeSoundEffect(params);
  const pan = Math.max(-1, Math.min(1, params.stereoPan ?? 0));
  const gL = Math.cos(((pan + 1) * Math.PI) / 4);
  const gR = Math.sin(((pan + 1) * Math.PI) / 4);
  const left = new Float32Array(mono.length);
  const right = new Float32Array(mono.length);
  for (let i = 0; i < mono.length; i++) {
    left[i] = mono[i]! * gL;
    right[i] = mono[i]! * gR;
  }
  return {
    left,
    right,
    sampleRate: params.sampleRate,
    durationSec: Number((mono.length / params.sampleRate).toFixed(3)),
  };
}

/** Generates N seeded organic variations of the same SFX for A/B auditioning. */
export function generateSoundEffectVariants(
  params: SoundSynthesisParams,
  count = 4
): Array<{ variantSeed: number; audio: RenderedStereoSfx }> {
  const total = Math.max(1, Math.min(8, Math.round(count)));
  const baseSeed = params.variantSeed ?? 1;
  const out: Array<{ variantSeed: number; audio: RenderedStereoSfx }> = [];
  for (let i = 0; i < total; i++) {
    const variantSeed = baseSeed + i;
    out.push({
      variantSeed,
      audio: synthesizeSoundEffectStereo({ ...params, variantSeed }),
    });
  }
  return out;
}

/**
 * Sound Layering Engine (Sound FX Studio 2.0):
 * Combines multiple simple SFX layers (with offset, gain, pitch, pan, reverb, etc.)
 * into a single rich composite stereo effect without clipping.
 */
export function renderLayeredSoundEffect(
  layers: readonly SoundLayerItem[],
  sampleRate = 24000
): RenderedStereoSfx {
  const active = layers.filter((l) => !l.muted);
  if (active.length === 0) {
    const empty = new Float32Array(Math.floor(0.25 * sampleRate));
    return { left: empty, right: new Float32Array(empty.length), sampleRate, durationSec: 0.25 };
  }

  const renderedLayers = active.map((layer, idx) => {
    const stereo = synthesizeSoundEffectStereo({
      id: layer.effectId,
      sampleRate,
      durationSec: layer.durationSec,
      pitch: layer.pitch,
      intensity: layer.intensity ?? 1.0,
      depthSub: layer.depthSub ?? 0,
      resonance: layer.resonance ?? 0.35,
      reverbWet: layer.reverbWet ?? 0,
      distortion: layer.distortion ?? 0,
      distanceMeters: layer.distanceMeters ?? 2.2,
      variantSeed: layer.variantSeed ?? idx + 1,
      stereoPan: layer.pan,
    });
    const startIdx = Math.max(0, Math.floor(Math.max(0, layer.offsetSec) * sampleRate));
    return { layer, stereo, startIdx, endIdx: startIdx + stereo.left.length };
  });

  const totalLen = Math.max(
    Math.floor(0.2 * sampleRate),
    ...renderedLayers.map((r) => r.endIdx)
  );
  const left = new Float32Array(totalLen);
  const right = new Float32Array(totalLen);

  for (const r of renderedLayers) {
    const gain = Math.max(0, Math.min(1.6, r.layer.gain));
    for (let i = 0; i < r.stereo.left.length; i++) {
      const idx = r.startIdx + i;
      if (idx < totalLen) {
        left[idx] += r.stereo.left[i]! * gain;
        right[idx] += r.stereo.right[i]! * gain;
      }
    }
  }

  // Smooth soft-knee limiter
  for (let i = 0; i < totalLen; i++) {
    left[i] = Math.tanh(left[i]! * 1.05) * 0.94;
    right[i] = Math.tanh(right[i]! * 1.05) * 0.94;
  }

  return {
    left,
    right,
    sampleRate,
    durationSec: Number((totalLen / sampleRate).toFixed(3)),
  };
}
