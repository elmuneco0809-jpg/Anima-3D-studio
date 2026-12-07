/**
 * INFRASTRUCTURE 3.0 — Política de audio obligatorio (compartida por todas las exportaciones).
 *
 * La exigencia de audio viene de la configuración del proyecto (`requireAudio`). Si el proyecto exige audio y la
 * mezcla maestra no existe, está vacía o es silencio digital, la exportación SE DETIENE con un error explicativo
 * y recuperable (el proyecto queda intacto). Solo se permite exportar sin audio cuando el usuario lo pide de forma
 * explícita (`allowSilentExport`), y el resultado lo declara.
 */
import type { RenderedMasterMix } from '../audio/audioMixer';
import type { ExportErrorInfo } from './universalExportTypes';

export interface ExportAudioPolicyInput {
  requireAudio?: boolean;
  allowSilentExport?: boolean;
  masterMix?: RenderedMasterMix | null;
}

export type ExportAudioPolicyVerdict =
  | { ok: true; wantsAudio: boolean; silentByUserChoice: boolean }
  | { ok: false; error: ExportErrorInfo };

/** Umbral de silencio digital (−80 dBFS). Una mezcla obligatoria por debajo no es audio utilizable. */
export const SILENT_MIX_PEAK = 1e-4;

/** true si la mezcla tiene muestras reales en ambos canales y no es silencio digital. */
export function hasUsableMasterMix(mix: RenderedMasterMix | null | undefined): boolean {
  if (!mix) return false;
  if (!(mix.left?.length > 0) || !(mix.right?.length > 0)) return false;
  if (!(mix.sampleRate > 0)) return false;
  if (Number.isFinite(mix.peakLevel)) return mix.peakLevel > SILENT_MIX_PEAK;
  // Sin pico precalculado: medirlo (muestreo cada 4 muestras, suficiente para distinguir silencio digital)
  let peak = 0;
  for (let i = 0; i < mix.left.length; i += 4) {
    const a = Math.abs(mix.left[i]!);
    const b = Math.abs(mix.right[i] ?? 0);
    if (a > peak) peak = a;
    if (b > peak) peak = b;
    if (peak > SILENT_MIX_PEAK) return true;
  }
  return false;
}

export function evaluateExportAudioPolicy(input: ExportAudioPolicyInput): ExportAudioPolicyVerdict {
  if (!input.requireAudio) {
    // Proyecto sin audio obligatorio: comportamiento histórico (pista de audio si la mezcla tiene muestras).
    return { ok: true, wantsAudio: Boolean(input.masterMix && input.masterMix.left?.length > 0), silentByUserChoice: false };
  }
  if (hasUsableMasterMix(input.masterMix)) return { ok: true, wantsAudio: true, silentByUserChoice: false };
  if (input.allowSilentExport) return { ok: true, wantsAudio: false, silentByUserChoice: true };
  const reason = !input.masterMix
    ? 'no se pudo preparar la mezcla de audio'
    : !(input.masterMix.left?.length > 0)
    ? 'la mezcla de audio está vacía'
    : 'la mezcla de audio es silencio';
  return {
    ok: false,
    error: {
      state: 'recoverable_error',
      code: 'AUDIO_REQUIRED',
      message:
        `Exportación detenida: este proyecto requiere audio y ${reason}. El proyecto no se modificó. ` +
        'Revisa la pista de audio y vuelve a intentarlo, o elige de forma explícita «Exportar sin audio».',
    },
  };
}

/** Error explícito para fallos de decodificación de un audio aportado por el usuario. */
export function audioDecodeFailedError(detail?: string): ExportErrorInfo {
  return {
    state: 'recoverable_error',
    code: 'AUDIO_DECODE_FAILED',
    message:
      'Exportación detenida: no se pudo decodificar el archivo de audio del proyecto' +
      (detail ? ` (${detail})` : '') +
      '. El proyecto no se modificó. Prueba con otro formato (WAV/MP3/M4A) o elige de forma explícita «Exportar sin audio».',
  };
}
