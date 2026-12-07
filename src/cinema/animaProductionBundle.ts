/**
 * INFRASTRUCTURE 3.0 (#7) — Paquete ANIMA 3D Studio POR PRODUCCIÓN.
 *
 * Antes, Voz Viva y Plática exportaban el set, el reparto (con ENTIDAD-01), los actos y las cámaras de
 * Frecuencia 404. Ahora la escena sale del descriptor de la producción y de SUS datos:
 * - Frecuencia 404: actos, tomas y efectos fijos del cortometraje.
 * - Voz Viva: su reparto, sus efectos (subconjunto declarado) y tomas derivadas del diálogo programado.
 * - Plática: su set, su reparto, sus efectos propios y el plan de tomas real (`describePlaticaPlan`).
 * El formato base (`exportAudioProductionBundleForAnima`) no cambia: compatible con ANIMA 3D Studio.
 */
import { describeCarreraPlan } from './carreraBanqueta/carreraBanquetaProduction';
import { exportAudioProductionBundleForAnima } from '../audio/audioLibrary';
import { computeStylizedHumanProportions } from '../humanStudio/humanPresets';
import { resolveCastCharacterProfile } from './elUltimoGolpe/elUltimoGolpeProduction';
import {
  FRECUENCIA_404_ACTS,
  FRECUENCIA_404_SFX_CUES,
  FRECUENCIA_404_SHOTS,
  type Frecuencia404Project,
  type RenderedFrecuencia404Audio,
} from './audioStudioDemo/frecuencia404Timeline';
import { describePlaticaPlan } from './platicaEntrada/platicaEntradaProduction';
import type { ProductionDescriptor } from './productionDescriptors';

export interface AnimaSceneShot {
  id: string;
  label: string;
  startSec: number;
  endSec: number;
}

export function buildAnimaProductionBundle(
  descriptor: ProductionDescriptor,
  project: Frecuencia404Project,
  compiled: Pick<RenderedFrecuencia404Audio, 'subtitleCues' | 'turnTimings' | 'schedulePlan' | 'effectiveDurationSec'>
): Record<string, unknown> {
  const base = exportAudioProductionBundleForAnima({
    projectTitle: descriptor.title,
    projectSummary: project.subtitle,
    durationSec: compiled.effectiveDurationSec || project.durationSec,
    subtitleCues: compiled.subtitleCues,
    dialogueTimeline: project.dialogueScript,
  });

  const sfxCues = project.customSfxCues
    ? project.customSfxCues
    : project.sfxCueIds
    ? FRECUENCIA_404_SFX_CUES.filter((c) => project.sfxCueIds!.includes(c.id))
    : FRECUENCIA_404_SFX_CUES;

  let acts: unknown[] | undefined;
  let shots: unknown[];
  let shotsSource: 'fijas' | 'plan_de_produccion' | 'derivadas_del_dialogo';
  if (descriptor.id === 'frecuencia_404') {
    acts = [...FRECUENCIA_404_ACTS];
    shots = [...FRECUENCIA_404_SHOTS];
    shotsSource = 'fijas';
  } else if (descriptor.id === 'platica_entrada') {
    const plan = describePlaticaPlan(
      compiled.schedulePlan.entries,
      // Mismo perfil que construye el visor (las tomas dependen de las proporciones reales de Daniel)
      computeStylizedHumanProportions(resolveCastCharacterProfile('daniel'))
    );
    shots = plan.shots.map((s, i): AnimaSceneShot => ({
      id: `${descriptor.id}_shot_${String(i + 1).padStart(2, '0')}_${s.kind}`,
      label: s.label,
      startSec: s.start,
      endSec: s.end,
    }));
    shotsSource = 'plan_de_produccion';
  } else if (descriptor.id === 'carrera_banqueta') {
    shots = describeCarreraPlan(compiled.schedulePlan.entries).shots.map((s, i): AnimaSceneShot => ({
      id: `${descriptor.id}_shot_${String(i + 1).padStart(2, '0')}_${s.kind}`,
      label: s.label,
      startSec: s.start,
      endSec: s.end,
    }));
    shotsSource = 'plan_de_produccion';
  } else {
    // Producciones dirigidas por el diálogo (Voz Viva): una toma por intervención, con su hablante.
    shots = compiled.turnTimings.map((t, i): AnimaSceneShot => ({
      id: `${descriptor.id}_shot_${String(i + 1).padStart(2, '0')}`,
      label: `${t.characterName} · ${t.text.slice(0, 48)}`,
      startSec: t.startSec,
      endSec: t.endSec,
    }));
    shotsSource = 'derivadas_del_dialogo';
  }

  return {
    ...base,
    production: {
      id: descriptor.id,
      title: descriptor.title,
      revision: descriptor.revisionLabel,
      engines: descriptor.engineBadge,
    },
    scene: {
      setId: descriptor.setId,
      setLabel: descriptor.setLabel,
      cast: descriptor.cast.map((c) => ({ ...c })),
      ...(acts ? { acts } : {}),
      shots,
      shotsSource,
      sfxCues,
      musicConfig: project.musicConfig,
    },
  };
}
