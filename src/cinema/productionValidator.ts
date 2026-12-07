/**
 * UNIVERSAL PRODUCTION VALIDATOR — Pre-Export Integrity & Sync Auditor
 * Pedro Unified Studio · Production Patch 01.3
 *
 * Se ejecuta automáticamente antes de exportar cualquier producción cinematográfica
 * y bloquea la exportación ante errores críticos reales, explicando qué falla y cómo corregirlo:
 *  1. Superposiciones accidentales de diálogos
 *  2. Audios incompletos, vacíos o con muestras NaN
 *  3. Diálogos fuera del rango de duración de la producción
 *  4. Subtítulos desincronizados respecto a los diálogos
 *  5. Visemas fuera de rango temporal del audio real
 *  6. Actuación facial incoherente (línea hablada sin visemas)
 *  7. Duración incorrecta de la producción
 *  8. Recursos faltantes (perfiles de voz o referencias de personajes)
 *  9. Configuración de exportación incompatible (dimensiones impares, FPS/rango inválidos)
 * 10. Recorte silencioso de clips en el Audio Mixer
 */

import type { AudioSubtitleCueRef } from '../audio/audioLibrary';
import {
  validateAudioMixerClips,
  type MixerClipPlacement,
} from '../audio/audioMixer';
import {
  detectDialogueOverlaps,
  type ScheduledDialogueEntry,
} from '../audio/dialogueScheduler';
import {
  resolveExportDimensions,
  type ExportAspectRatioId,
  type ExportFpsOption,
  type ExportResolutionId,
} from '../export/universalExportTypes';

export type ProductionValidationSeverity = 'critical' | 'warning';

export type ProductionValidationCode =
  | 'ACCIDENTAL_DIALOGUE_OVERLAP'
  | 'INCOMPLETE_AUDIO'
  | 'DIALOGUE_OUT_OF_BOUNDS'
  | 'DESYNCED_SUBTITLES'
  | 'VISEME_OUT_OF_BOUNDS'
  | 'INCONSISTENT_FACIAL_ACTING'
  | 'INVALID_DURATION'
  | 'MISSING_RESOURCE'
  | 'INCOMPATIBLE_EXPORT_CONFIG'
  | 'AUDIO_MIXER_CLIPPING';

export interface ProductionValidationIssue {
  code: ProductionValidationCode;
  severity: ProductionValidationSeverity;
  message: string;
  fixHint: string;
  relatedId?: string;
}

export interface ProductionValidationInput {
  projectId: string;
  projectTitle: string;
  durationSec: number;
  dialogues: readonly ScheduledDialogueEntry[];
  subtitles?: readonly AudioSubtitleCueRef[];
  mixerClips?: readonly MixerClipPlacement[];
  mixerSampleRate?: number;
  /** Optional list of known/valid characterIds or profileIds to check missing resources */
  requiredResourceIds?: readonly { id: string; label: string; present: boolean }[];
  exportConfig?: {
    resolution: ExportResolutionId;
    aspectRatio: ExportAspectRatioId;
    fps: ExportFpsOption;
    range?: { startSec: number; endSec: number };
  };
}

export interface ProductionValidationReport {
  canExport: boolean;
  criticalErrors: ProductionValidationIssue[];
  warnings: ProductionValidationIssue[];
  stats: {
    dialogueCount: number;
    accidentalOverlaps: number;
    intentionalOverlaps: number;
    maxDialogueEndSec: number;
    durationSec: number;
  };
  summary: string;
}

export function validateProductionBeforeExport(
  input: ProductionValidationInput
): ProductionValidationReport {
  const criticalErrors: ProductionValidationIssue[] = [];
  const warnings: ProductionValidationIssue[] = [];

  const { durationSec, dialogues, subtitles, mixerClips, requiredResourceIds, exportConfig } = input;

  // 7. Duration validity
  if (!Number.isFinite(durationSec) || durationSec <= 0.2) {
    criticalErrors.push({
      code: 'INVALID_DURATION',
      severity: 'critical',
      message: `La duración total de «${input.projectTitle}» es inválida (${durationSec}s).`,
      fixHint: 'Recalcula la duración desde la línea de tiempo maestra antes de exportar.',
    });
  }

  // 1. Accidental dialogue overlaps
  const overlaps = detectDialogueOverlaps(dialogues, 0.015);
  let accidentalOverlaps = 0;
  let intentionalOverlaps = 0;
  for (const ov of overlaps) {
    if (ov.intentional) {
      intentionalOverlaps++;
    } else {
      accidentalOverlaps++;
      criticalErrors.push({
        code: 'ACCIDENTAL_DIALOGUE_OVERLAP',
        severity: 'critical',
        relatedId: `${ov.firstId}->${ov.secondId}`,
        message: `Superposición accidental de ${ov.overlapSec.toFixed(2)}s entre ${ov.firstCharacter} (${ov.firstStartSec.toFixed(2)}s–${ov.firstEndSec.toFixed(2)}s) y ${ov.secondCharacter} (${ov.secondStartSec.toFixed(2)}s–${ov.secondEndSec.toFixed(2)}s).`,
        fixHint:
          'Ejecuta el planificador Dialogue Engine 2.1 para desplazar automáticamente el turno siguiente o activa allowOverlap solo si el solapamiento es intencional.',
      });
    }
  }

  let maxDialogueEndSec = 0;

  for (const d of dialogues) {
    if (d.endSec > maxDialogueEndSec) maxDialogueEndSec = d.endSec;

    // 2. Incomplete / empty / NaN audio
    if (!d.validAudio || d.realDurationSec <= 0.05 || d.audioSamples <= 0) {
      criticalErrors.push({
        code: 'INCOMPLETE_AUDIO',
        severity: 'critical',
        relatedId: d.id,
        message: `El diálogo «${d.id}» (${d.characterName}) tiene audio vacío, corrupto o de duración 0s.`,
        fixHint: 'Regenera la pista de voz del personaje desde Voice Studio antes de exportar.',
      });
    }

    // 3. Dialogue outside production duration
    if (d.startSec < -0.001 || d.endSec > durationSec + 0.05) {
      criticalErrors.push({
        code: 'DIALOGUE_OUT_OF_BOUNDS',
        severity: 'critical',
        relatedId: d.id,
        message: `El diálogo «${d.id}» (${d.characterName}, ${d.startSec.toFixed(2)}s–${d.endSec.toFixed(2)}s) excede la duración total de la producción (${durationSec.toFixed(2)}s).`,
        fixHint: 'Expande la duración de la escena usando DialogueSchedulePlan.requiredDurationSec.',
      });
    }

    // 5. Visemes out of bounds & 6. Inconsistent facial acting
    if (d.cleanText.length > 0 && d.visemes.length === 0) {
      warnings.push({
        code: 'INCONSISTENT_FACIAL_ACTING',
        severity: 'warning',
        relatedId: d.id,
        message: `El diálogo «${d.id}» (${d.characterName}) no tiene claves de visemas para sincronización labial.`,
        fixHint: 'Regenera la línea con el sintetizador para generar curvas de visemas reales.',
      });
    } else if (d.visemes.length > 0) {
      const lastVisemeEnd = d.visemes[d.visemes.length - 1]!.endSec;
      if (lastVisemeEnd > d.realDurationSec + 0.35 || d.visemes[0]!.startSec < -0.05) {
        warnings.push({
          code: 'VISEME_OUT_OF_BOUNDS',
          severity: 'warning',
          relatedId: d.id,
          message: `Los visemas de «${d.id}» (${lastVisemeEnd.toFixed(2)}s) salen del rango real del audio (${d.realDurationSec.toFixed(2)}s).`,
          fixHint: 'Alinea los visemas a la duración real medida del clip de voz.',
        });
      }
    }
  }

  // 4. Desynced subtitles
  if (subtitles && dialogues.length > 0) {
    if (subtitles.length !== dialogues.length) {
      warnings.push({
        code: 'DESYNCED_SUBTITLES',
        severity: 'warning',
        message: `Hay ${subtitles.length} subtítulos para ${dialogues.length} líneas de diálogo.`,
        fixHint: 'Genera los subtítulos directamente desde DialogueSchedulePlan.subtitleCues.',
      });
    } else {
      for (let i = 0; i < dialogues.length; i++) {
        const d = dialogues[i]!;
        const s = subtitles[i]!;
        if (Math.abs(s.startSec - d.startSec) > 0.15 || Math.abs(s.endSec - d.endSec) > 0.2) {
          criticalErrors.push({
            code: 'DESYNCED_SUBTITLES',
            severity: 'critical',
            relatedId: d.id,
            message: `Subtítulo desincronizado en «${d.id}»: subtítulo ${s.startSec.toFixed(2)}s–${s.endSec.toFixed(2)}s vs audio ${d.startSec.toFixed(2)}s–${d.endSec.toFixed(2)}s.`,
            fixHint: 'Sincroniza Subtitle Studio con la tabla maestra de Dialogue Engine 2.1.',
          });
        }
      }
    }
  }

  // 8. Missing resources
  if (requiredResourceIds) {
    for (const res of requiredResourceIds) {
      if (!res.present) {
        criticalErrors.push({
          code: 'MISSING_RESOURCE',
          severity: 'critical',
          relatedId: res.id,
          message: `Recurso faltante requerido para la producción: ${res.label} (${res.id}).`,
          fixHint: 'Verifica que el perfil vocal o recurso de escena esté disponible en la biblioteca.',
        });
      }
    }
  }

  // 9. Incompatible export config
  if (exportConfig) {
    const dims = resolveExportDimensions(exportConfig.resolution, exportConfig.aspectRatio);
    if (dims.width % 2 !== 0 || dims.height % 2 !== 0) {
      criticalErrors.push({
        code: 'INCOMPATIBLE_EXPORT_CONFIG',
        severity: 'critical',
        message: `Resolución incompatible (${dims.width}×${dims.height}): H.264 requiere dimensiones pares.`,
        fixHint: 'Selecciona 480p, 720p o 1080p estándar en Universal Export Engine.',
      });
    }
    if (exportConfig.fps !== 24 && exportConfig.fps !== 30) {
      criticalErrors.push({
        code: 'INCOMPATIBLE_EXPORT_CONFIG',
        severity: 'critical',
        message: `FPS no soportado (${exportConfig.fps}). Usa 24 o 30 FPS.`,
        fixHint: 'Selecciona 24 FPS o 30 FPS.',
      });
    }
    if (exportConfig.range) {
      const { startSec, endSec } = exportConfig.range;
      if (startSec < 0 || endSec <= startSec + 0.05 || endSec > durationSec + 0.1) {
        criticalErrors.push({
          code: 'INCOMPATIBLE_EXPORT_CONFIG',
          severity: 'critical',
          message: `Rango de exportación inválido (${startSec.toFixed(1)}s–${endSec.toFixed(1)}s para duración ${durationSec.toFixed(1)}s).`,
          fixHint: 'Ajusta el rango dentro de los límites de la producción.',
        });
      }
    }
  }

  // 10. Audio Mixer clipping check
  if (mixerClips && mixerClips.length > 0) {
    const mixCheck = validateAudioMixerClips(
      mixerClips,
      durationSec,
      input.mixerSampleRate
    );
    for (const clipped of mixCheck.clippedClips) {
      if (clipped.trackId === 'dialogos' || clipped.trackId === 'narracion') {
        criticalErrors.push({
          code: 'AUDIO_MIXER_CLIPPING',
          severity: 'critical',
          relatedId: clipped.clipId,
          message: `El mezclador recortaría ${clipped.overflowSec.toFixed(2)}s del diálogo «${clipped.clipId}» (termina en ${clipped.clipEndSec.toFixed(2)}s, duración ${durationSec.toFixed(2)}s).`,
          fixHint: 'Activa autoExpandDuration en Audio Mixer o aumenta la duración total de la producción.',
        });
      } else {
        warnings.push({
          code: 'AUDIO_MIXER_CLIPPING',
          severity: 'warning',
          relatedId: clipped.clipId,
          message: `El clip de ${clipped.trackId} «${clipped.clipId}» excede el cierre en ${clipped.overflowSec.toFixed(2)}s y se aplicará fade-out al final.`,
          fixHint: 'Recorta el clip o amplía la cola musical si deseas escuchar su cola completa.',
        });
      }
    }
  }

  const canExport = criticalErrors.length === 0;
  const summary = canExport
    ? warnings.length === 0
      ? `Validación aprobada: ${dialogues.length} diálogos sincronizados, 0 superposiciones accidentales, duración ${durationSec.toFixed(1)}s.`
      : `Validación aprobada con ${warnings.length} aviso(s): 0 errores críticos (${dialogues.length} diálogos sincronizados).`
    : `Exportación bloqueada: ${criticalErrors.length} error(es) crítico(s) detectado(s) antes del render.`;

  return {
    canExport,
    criticalErrors,
    warnings,
    stats: {
      dialogueCount: dialogues.length,
      accidentalOverlaps,
      intentionalOverlaps,
      maxDialogueEndSec: Number(maxDialogueEndSec.toFixed(2)),
      durationSec: Number(durationSec.toFixed(2)),
    },
    summary,
  };
}
