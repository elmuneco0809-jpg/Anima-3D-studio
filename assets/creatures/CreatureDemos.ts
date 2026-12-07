import {
  createDefaultCreatureConfig,
  createZombifiedCreatureFromHuman,
  listZombifiableHumans,
} from './CreatureCatalog';
import type {
  CreatureCameraPresetId,
  CreatureConfig,
  CreatureStageId,
} from './CreatureConfig';

export interface CreatureFunctionalDemo {
  id: string;
  title: string;
  shortTitle: string;
  description: string;
  stage: CreatureStageId;
  cameraPreset: CreatureCameraPresetId;
  /** Optional built-in human companion standing in the scene (e.g. Demo 7 alien observing a human). */
  companionHumanId?: 'elena-adult-f' | 'daniel';
  buildConfig: () => CreatureConfig;
}

export const CREATURE_FUNCTIONAL_DEMOS: readonly CreatureFunctionalDemo[] = [
  {
    id: 'demo_daniel_infectado',
    title: '1. Daniel transformándose progresivamente en un infectado',
    shortTitle: '1. Daniel infectado',
    description: 'Conserva cabello, ropa y complexión de Daniel interpolando piel, postura y mirada.',
    stage: 'pasillo_laboratorio',
    cameraPreset: 'cuerpo',
    buildConfig: () => {
      const daniel = listZombifiableHumans().find((h) => h.id === 'daniel') ?? listZombifiableHumans()[0];
      const cfg = createZombifiedCreatureFromHuman(daniel, 2);
      cfg.name = 'Daniel (Transformación)';
      cfg.shortName = 'Daniel Z';
      cfg.stage = 'pasillo_laboratorio';
      cfg.animation.animationId = 'tambalear';
      cfg.animation.speed = 0.88;
      cfg.transformation = {
        preset: 'humano_a_infectado',
        progress: 0.65,
        durationSec: 5.5,
        autoPlay: true,
        pingPong: true,
        targetColor: '#7b8c73',
        targetEyeColor: '#d9f99d',
        targetHunch: 0.62,
      };
      return cfg;
    },
  },
  {
    id: 'demo_zombi_pasillo',
    title: '2. Un zombi caminando por un pasillo',
    shortTitle: '2. Zombi pasillo',
    description: 'Zombi clásico tambaleándose por el pasillo de laboratorio con trayectoria activa.',
    stage: 'pasillo_laboratorio',
    cameraPreset: 'cuerpo',
    buildConfig: () => {
      const cfg = createDefaultCreatureConfig('zombi_clasico');
      cfg.stage = 'pasillo_laboratorio';
      cfg.animation.animationId = 'tambalear';
      cfg.behavior.mode = 'aproximarse';
      cfg.behavior.speedFactor = 0.85;
      cfg.vfx.channels.niebla.enabled = true;
      cfg.vfx.channels.niebla.intensity = 0.45;
      return cfg;
    },
  },
  {
    id: 'demo_acechador_bosque',
    title: '3. Una criatura humanoide acechando entre árboles',
    shortTitle: '3. Acechador bosque',
    description: 'Acechador del bosque con cornamenta y ojos ámbar rodeando en arco entre pinos.',
    stage: 'bosque_nocturno',
    cameraPreset: 'cuerpo',
    buildConfig: () => {
      const cfg = createDefaultCreatureConfig('acechador_bosque');
      cfg.stage = 'bosque_nocturno';
      cfg.animation.animationId = 'acechar';
      cfg.behavior.mode = 'acechar_personaje';
      cfg.vfx.channels.niebla.enabled = true;
      cfg.vfx.channels.niebla.intensity = 0.65;
      return cfg;
    },
  },
  {
    id: 'demo_esqueleto_suelo',
    title: '4. Un esqueleto levantándose del suelo',
    shortTitle: '4. Esqueleto',
    description: 'Esqueleto humano articulado incorporándose desde el suelo en una habitación abandonada.',
    stage: 'habitacion_abandonada',
    cameraPreset: 'cuerpo',
    buildConfig: () => {
      const cfg = createDefaultCreatureConfig('esqueleto_humano');
      cfg.stage = 'habitacion_abandonada';
      cfg.animation.animationId = 'levantarse_suelo';
      cfg.animation.speed = 0.9;
      cfg.vfx.channels.particulas_flotantes.enabled = true;
      cfg.vfx.channels.particulas_flotantes.color = '#cbd5e1';
      cfg.vfx.channels.particulas_flotantes.intensity = 0.45;
      return cfg;
    },
  },
  {
    id: 'demo_sombras_materializa',
    title: '5. Una entidad de sombras materializándose',
    shortTitle: '5. Sombras',
    description: 'Entidad sobrenatural emergiendo de humo oscuro con ojos brillantes y rastros espectrales.',
    stage: 'habitacion_abandonada',
    cameraPreset: 'cuerpo',
    buildConfig: () => {
      const cfg = createDefaultCreatureConfig('entidad_sombras');
      cfg.stage = 'habitacion_abandonada';
      cfg.animation.animationId = 'materializarse';
      cfg.transformation = {
        preset: 'humanoide_a_sombras',
        progress: 0.72,
        durationSec: 4.5,
        autoPlay: true,
        pingPong: true,
        targetColor: '#12141b',
        targetEyeColor: '#f8fafc',
        targetHunch: 0.3,
      };
      cfg.vfx.channels.humo_oscuro.enabled = true;
      cfg.vfx.channels.humo_oscuro.intensity = 0.85;
      cfg.vfx.channels.rastros_espectrales.enabled = true;
      cfg.vfx.channels.rastros_espectrales.intensity = 0.65;
      return cfg;
    },
  },
  {
    id: 'demo_bestia_corriendo',
    title: '6. Una bestia cuadrúpeda corriendo',
    shortTitle: '6. Bestia 4P',
    description: 'Bestia cuadrúpeda musculosa galopando a gran velocidad por el bosque nocturno.',
    stage: 'bosque_nocturno',
    cameraPreset: 'perfil',
    buildConfig: () => {
      const cfg = createDefaultCreatureConfig('bestia_cuadrupeda');
      cfg.stage = 'bosque_nocturno';
      cfg.animation.animationId = 'correr';
      cfg.animation.speed = 1.15;
      cfg.behavior.mode = 'patrullar';
      return cfg;
    },
  },
  {
    id: 'demo_alien_observando',
    title: '7. Un extraterrestre observando a otro personaje',
    shortTitle: '7. Alien observando',
    description: 'Visitante extraterrestre estudiando atentamente a Elena dentro del laboratorio.',
    stage: 'pasillo_laboratorio',
    cameraPreset: 'cuerpo',
    companionHumanId: 'elena-adult-f',
    buildConfig: () => {
      const cfg = createDefaultCreatureConfig('extraterrestre_humanoide');
      cfg.stage = 'pasillo_laboratorio';
      cfg.animation.animationId = 'observar_objetivo';
      cfg.behavior.mode = 'observar_objetivo';
      cfg.behavior.targetX = 1.35;
      cfg.behavior.targetZ = 1.1;
      cfg.vfx.channels.pulsaciones_luz.enabled = true;
      cfg.vfx.channels.pulsaciones_luz.intensity = 0.5;
      return cfg;
    },
  },
  {
    id: 'demo_criatura_combinada',
    title: '8. Criatura personalizada combinando componentes anatómicos',
    shortTitle: '8. Híbrida modular',
    description: 'Criatura alada con cuernos, espinas dorsales, garras, cola, tentáculos y ojos adicionales.',
    stage: 'estudio',
    cameraPreset: 'cuerpo',
    buildConfig: () => {
      const cfg = createDefaultCreatureConfig('criatura_reptiliana');
      cfg.name = 'Quimera Abisal';
      cfg.shortName = 'Quimera';
      cfg.template = 'alado';
      cfg.stage = 'estudio';
      cfg.anatomy.heightMeters = 2.15;
      cfg.anatomy.tailLength = 1.35;
      cfg.material.type = 'bioluminiscencia';
      cfg.material.primaryColor = '#2a3d4d';
      cfg.material.secondaryColor = '#1b2633';
      cfg.material.accentColor = '#38bdf8';
      cfg.material.eyeColor = '#f59e0b';
      cfg.material.emissionColor = '#0ea5e9';
      cfg.material.emissionIntensity = 0.35;
      cfg.material.eyeGlowIntensity = 0.95;
      cfg.attachments = [
        { id: 'h-1', type: 'cuernos', anchor: 'cabeza', size: 1.25, pitchDeg: -8, yawDeg: 0, rollDeg: 0, color: '#262426', symmetrical: true, count: 2 },
        { id: 'h-2', type: 'alas_membranosas', anchor: 'torso_espalda', size: 1.25, pitchDeg: 8, yawDeg: 0, rollDeg: 0, color: '#263445', symmetrical: true, count: 2 },
        { id: 'h-3', type: 'espinas_dorsales', anchor: 'torso_espalda', size: 0.95, pitchDeg: 0, yawDeg: 0, rollDeg: 0, color: '#38bdf8', symmetrical: false, count: 5 },
        { id: 'h-4', type: 'garras', anchor: 'manos', size: 1.15, pitchDeg: 0, yawDeg: 0, rollDeg: 0, color: '#18181b', symmetrical: true, count: 3 },
        { id: 'h-5', type: 'ojos_adicionales', anchor: 'cabeza', size: 0.9, pitchDeg: 0, yawDeg: 0, rollDeg: 0, color: '#f59e0b', symmetrical: true, count: 2 },
        { id: 'h-6', type: 'tentaculos', anchor: 'cadera', size: 0.95, pitchDeg: 0, yawDeg: 0, rollDeg: 0, color: '#1e293b', symmetrical: true, count: 2 },
      ];
      cfg.animation.animationId = 'postura_amenazante';
      cfg.vfx.channels.particulas_flotantes.enabled = true;
      cfg.vfx.channels.particulas_flotantes.color = '#38bdf8';
      cfg.vfx.channels.particulas_flotantes.intensity = 0.62;
      return cfg;
    },
  },
];
