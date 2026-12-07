/**
 * UNIVERSAL AUDIO LIBRARY & ANIMA INTERCHANGE 2.0 — Pedro Unified Studio
 *
 * Biblioteca de audio compartida entre los 6 espacios de Audio Studio 2.0:
 * - Voice Studio
 * - Music Studio
 * - Sound FX Studio
 * - Audio Mixer
 * - Dialogue Studio
 * - Subtitle Studio
 *
 * Características:
 * - Metadatos persistentes en localStorage (sin saturar cuota con PCM crudo).
 * - Caché binaria en memoria con límite LRU seguro para móviles (iPhone 11) y deduplicación por hash.
 * - Bus de sincronización en tiempo real (`useAudioLibrary`) y transferencias entre estudios.
 * - Exportación versionada compatible con ANIMA 3D Studio (activos individuales o paquete completo).
 */

import { useEffect, useState } from 'react';
import { encodePcmToWavBlob, VOICE_SAMPLE_RATE, type VoiceVisemeCue } from './voiceEngine';

export type AudioLibraryCategory =
  | 'voz'
  | 'musica'
  | 'sfx'
  | 'ambiente'
  | 'mezcla'
  | 'dialogo'
  | 'subtitulo'
  | 'externo';

export type AudioAssetProvenance =
  | 'voice_studio'
  | 'music_studio'
  | 'sound_fx_studio'
  | 'audio_mixer'
  | 'dialogue_studio'
  | 'subtitle_studio'
  | 'external_import'
  | 'demo_production';

export type AudioCompatibilityTarget =
  | 'anima_3d_studio'
  | 'audio_mixer'
  | 'dialogue_studio'
  | 'subtitle_studio'
  | 'demo_production';

export interface AudioSubtitleCueRef {
  id: string;
  speaker: string;
  text: string;
  startSec: number;
  endSec: number;
}

export interface AudioLibraryAsset {
  id: string;
  name: string;
  category: AudioLibraryCategory;
  subcategory: string;
  tags: string[];
  favorite: boolean;
  durationSec: number;
  sampleRate: number;
  channels: 1 | 2;
  format: 'wav' | 'mp3' | 'json' | 'srt' | 'vtt';
  version: string;
  provenance: AudioAssetProvenance;
  compatibility: AudioCompatibilityTarget[];
  generationConfig: Record<string, unknown>;
  contentHash: string;
  sizeBytes: number;
  characterId?: string;
  profileId?: string;
  text?: string;
  visemeCues?: VoiceVisemeCue[];
  subtitleCues?: AudioSubtitleCueRef[];
  honestNotice?: string;
  createdAt: string;
  updatedAt: string;
}

export interface AudioLibraryBinaryPayload {
  mono?: Float32Array;
  left?: Float32Array;
  right?: Float32Array;
  wavBlob?: Blob;
  textPayload?: string;
  sourceFileName?: string;
}

export interface SaveAudioAssetInput {
  id?: string;
  name: string;
  category: AudioLibraryCategory;
  subcategory?: string;
  tags?: string[];
  favorite?: boolean;
  durationSec: number;
  sampleRate?: number;
  channels?: 1 | 2;
  format?: AudioLibraryAsset['format'];
  version?: string;
  provenance: AudioAssetProvenance;
  compatibility?: AudioCompatibilityTarget[];
  generationConfig?: Record<string, unknown>;
  characterId?: string;
  profileId?: string;
  text?: string;
  visemeCues?: VoiceVisemeCue[];
  subtitleCues?: AudioSubtitleCueRef[];
  honestNotice?: string;
  payload?: AudioLibraryBinaryPayload;
  /** When true (default), identical contentHash updates the existing entry instead of duplicating. */
  deduplicate?: boolean;
}

export interface AudioLibraryFilter {
  category?: AudioLibraryCategory | 'todos';
  search?: string;
  tag?: string;
  favoritesOnly?: boolean;
}

export interface AudioStudioHandoff {
  target: 'audio_mixer' | 'subtitle_studio' | 'dialogue_studio' | 'voice_studio';
  assetIds: string[];
  subtitleCues?: AudioSubtitleCueRef[];
  title?: string;
  createdAt: number;
}

export interface AnimaAudioAssetExport {
  format: 'anima-3d-studio-audio-asset';
  schemaVersion: '2.0.0';
  exportedAt: string;
  sourceEngine: 'Pedro Unified Studio — Audio Studio 2.0';
  asset: AudioLibraryAsset;
  audioFileRef: string | null;
  honestCapabilities: {
    proceduralSynthesis: boolean;
    externalNeuralImportSupported: boolean;
    requiresVisualizerRuntime: false;
  };
}

export interface AnimaAudioProductionBundle {
  format: 'anima-3d-studio-audio-bundle';
  schemaVersion: '2.0.0';
  exportedAt: string;
  sourceEngine: 'Pedro Unified Studio — Audio Studio 2.0';
  projectTitle: string;
  projectSummary: string;
  durationSec: number;
  assets: {
    voices: AudioLibraryAsset[];
    music: AudioLibraryAsset[];
    sfx: AudioLibraryAsset[];
    ambience: AudioLibraryAsset[];
    mixes: AudioLibraryAsset[];
    dialogues: AudioLibraryAsset[];
    subtitles: AudioLibraryAsset[];
    external: AudioLibraryAsset[];
  };
  voicePresets?: unknown[];
  dialogueTimeline?: unknown;
  subtitleCues?: AudioSubtitleCueRef[];
  honestNotes: string[];
  requiresVisualizerRuntime: false;
}

export const AUDIO_LIBRARY_CATEGORIES: readonly {
  id: AudioLibraryCategory | 'todos';
  label: string;
}[] = [
  { id: 'todos', label: 'Todos' },
  { id: 'voz', label: 'Voces' },
  { id: 'musica', label: 'Música' },
  { id: 'sfx', label: 'Efectos SFX' },
  { id: 'ambiente', label: 'Ambientes' },
  { id: 'mezcla', label: 'Mezclas' },
  { id: 'dialogo', label: 'Diálogos' },
  { id: 'subtitulo', label: 'Subtítulos' },
  { id: 'externo', label: 'Externos (WAV/MP3)' },
];

const STORAGE_KEY = 'pedro_audio_studio_library_v2';
const MAX_STORED_ASSETS = 120;
const MAX_BINARY_CACHE_ITEMS = 48;

let memoryAssets: AudioLibraryAsset[] | null = null;
const binaryCache = new Map<string, AudioLibraryBinaryPayload>();
const listeners = new Set<() => void>();
let pendingHandoff: AudioStudioHandoff | null = null;

function notifyListeners(): void {
  for (const listener of listeners) {
    try {
      listener();
    } catch {
      // Ignore listener errors
    }
  }
}

/** Deterministic FNV-1a 32-bit hash for deduplication and audio synthesis caching */
export function computeAudioContentHash(input: unknown): string {
  const raw = typeof input === 'string' ? input : JSON.stringify(input ?? {});
  let h = 0x811c9dc5;
  for (let i = 0; i < raw.length; i++) {
    h ^= raw.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return `ah_${(h >>> 0).toString(16).padStart(8, '0')}`;
}

function loadAssetsFromStorage(): AudioLibraryAsset[] {
  if (memoryAssets) return memoryAssets;
  if (typeof window === 'undefined' || !window.localStorage) {
    memoryAssets = [];
    return memoryAssets;
  }
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      memoryAssets = [];
      return memoryAssets;
    }
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      memoryAssets = [];
      return memoryAssets;
    }
    memoryAssets = parsed.filter((item): item is AudioLibraryAsset => Boolean(item && item.id && item.name));
    return memoryAssets;
  } catch {
    memoryAssets = [];
    return memoryAssets;
  }
}

function persistAssetsToStorage(list: AudioLibraryAsset[]): void {
  memoryAssets = list.slice(0, MAX_STORED_ASSETS);
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    // Strip large viseme arrays only if quota exceeded
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(memoryAssets));
  } catch {
    try {
      const compact = memoryAssets.slice(0, 60).map((a) => ({
        ...a,
        visemeCues: a.visemeCues?.slice(0, 40),
      }));
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(compact));
    } catch {
      // Non-fatal in private browsing / quota full
    }
  }
}

function setBinaryPayload(assetId: string, payload?: AudioLibraryBinaryPayload): void {
  if (!payload) return;
  if (binaryCache.has(assetId)) {
    binaryCache.delete(assetId);
  }
  binaryCache.set(assetId, payload);
  // LRU eviction to protect mobile memory (iPhone 11)
  while (binaryCache.size > MAX_BINARY_CACHE_ITEMS) {
    const oldestKey = binaryCache.keys().next().value;
    if (!oldestKey) break;
    binaryCache.delete(oldestKey);
  }
}

function estimatePayloadBytes(
  payload: AudioLibraryBinaryPayload | undefined,
  durationSec: number,
  sampleRate: number,
  channels: 1 | 2
): number {
  if (payload?.wavBlob) return payload.wavBlob.size;
  if (payload?.left && payload?.right) return payload.left.length * 4 + 44;
  if (payload?.mono) return payload.mono.length * 2 + 44;
  if (payload?.textPayload) return payload.textPayload.length * 2;
  return Math.max(44, Math.ceil(durationSec * sampleRate * channels * 2) + 44);
}

export function listAudioLibraryAssets(filter?: AudioLibraryFilter): AudioLibraryAsset[] {
  const all = loadAssetsFromStorage();
  if (!filter) return [...all];
  const q = (filter.search ?? '').trim().toLowerCase();
  const tag = (filter.tag ?? '').trim().toLowerCase();
  return all.filter((asset) => {
    if (filter.category && filter.category !== 'todos' && asset.category !== filter.category) {
      return false;
    }
    if (filter.favoritesOnly && !asset.favorite) {
      return false;
    }
    if (tag && !asset.tags.some((t) => t.toLowerCase() === tag)) {
      return false;
    }
    if (q) {
      const hay = `${asset.name} ${asset.subcategory} ${asset.tags.join(' ')} ${asset.text ?? ''} ${asset.provenance}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}

export function getAudioLibraryAsset(id: string): AudioLibraryAsset | undefined {
  return loadAssetsFromStorage().find((a) => a.id === id);
}

export function getAudioLibraryBinaryPayload(id: string): AudioLibraryBinaryPayload | undefined {
  return binaryCache.get(id);
}

export function ensureAssetWavBlob(assetId: string): Blob | null {
  const asset = getAudioLibraryAsset(assetId);
  const payload = binaryCache.get(assetId);
  if (!asset || !payload) return null;
  if (payload.wavBlob) return payload.wavBlob;
  if (payload.left && payload.right) {
    const blob = encodePcmToWavBlob([payload.left, payload.right], asset.sampleRate);
    payload.wavBlob = blob;
    return blob;
  }
  if (payload.mono) {
    const blob = encodePcmToWavBlob([payload.mono], asset.sampleRate);
    payload.wavBlob = blob;
    return blob;
  }
  return null;
}

export function saveAudioLibraryAsset(input: SaveAudioAssetInput): AudioLibraryAsset {
  const current = loadAssetsFromStorage();
  const now = new Date().toISOString();
  const sampleRate = input.sampleRate ?? VOICE_SAMPLE_RATE;
  const channels = input.channels ?? (input.payload?.left && input.payload?.right ? 2 : 1);
  const format = input.format ?? 'wav';
  const tags = Array.from(new Set((input.tags ?? []).map((t) => t.trim()).filter(Boolean)));
  const generationConfig = input.generationConfig ?? {};
  const contentHash = computeAudioContentHash({
    category: input.category,
    subcategory: input.subcategory ?? '',
    name: input.name.trim(),
    text: input.text ?? '',
    profileId: input.profileId ?? '',
    generationConfig,
    durationSec: Number(input.durationSec.toFixed(2)),
  });

  const shouldDeduplicate = input.deduplicate !== false;
  const existingIdx = current.findIndex(
    (a) => (input.id && a.id === input.id) || (shouldDeduplicate && a.contentHash === contentHash)
  );

  // Auto-generate wavBlob lazily if PCM provided and blob missing
  const payload = input.payload ? { ...input.payload } : undefined;
  if (payload && !payload.wavBlob) {
    if (payload.left && payload.right) {
      payload.wavBlob = encodePcmToWavBlob([payload.left, payload.right], sampleRate);
    } else if (payload.mono) {
      payload.wavBlob = encodePcmToWavBlob([payload.mono], sampleRate);
    }
  }

  const sizeBytes = estimatePayloadBytes(payload, input.durationSec, sampleRate, channels);
  const compatibility: AudioCompatibilityTarget[] = input.compatibility ?? [
    'anima_3d_studio',
    'audio_mixer',
    ...(input.category === 'voz' || input.category === 'dialogo'
      ? (['dialogue_studio', 'subtitle_studio'] as AudioCompatibilityTarget[])
      : []),
  ];

  let saved: AudioLibraryAsset;
  let nextList: AudioLibraryAsset[];

  if (existingIdx >= 0) {
    const prev = current[existingIdx]!;
    saved = {
      ...prev,
      name: input.name.trim() || prev.name,
      category: input.category,
      subcategory: input.subcategory ?? prev.subcategory,
      tags: tags.length > 0 ? tags : prev.tags,
      favorite: input.favorite ?? prev.favorite,
      durationSec: Number(input.durationSec.toFixed(3)),
      sampleRate,
      channels,
      format,
      version: input.version ?? '2.0',
      provenance: input.provenance,
      compatibility,
      generationConfig,
      contentHash,
      sizeBytes,
      characterId: input.characterId ?? prev.characterId,
      profileId: input.profileId ?? prev.profileId,
      text: input.text ?? prev.text,
      visemeCues: input.visemeCues ?? prev.visemeCues,
      subtitleCues: input.subtitleCues ?? prev.subtitleCues,
      honestNotice: input.honestNotice ?? prev.honestNotice,
      updatedAt: now,
    };
    nextList = [saved, ...current.filter((_, idx) => idx !== existingIdx)];
  } else {
    const id = input.id ?? `aud-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    saved = {
      id,
      name: input.name.trim() || 'Recurso de audio',
      category: input.category,
      subcategory: input.subcategory ?? input.category,
      tags,
      favorite: Boolean(input.favorite),
      durationSec: Number(input.durationSec.toFixed(3)),
      sampleRate,
      channels,
      format,
      version: input.version ?? '2.0',
      provenance: input.provenance,
      compatibility,
      generationConfig,
      contentHash,
      sizeBytes,
      characterId: input.characterId,
      profileId: input.profileId,
      text: input.text,
      visemeCues: input.visemeCues,
      subtitleCues: input.subtitleCues,
      honestNotice: input.honestNotice,
      createdAt: now,
      updatedAt: now,
    };
    nextList = [saved, ...current];
  }

  setBinaryPayload(saved.id, payload);
  persistAssetsToStorage(nextList);
  notifyListeners();
  return saved;
}

export function toggleAudioLibraryFavorite(id: string): AudioLibraryAsset | null {
  const current = loadAssetsFromStorage();
  const idx = current.findIndex((a) => a.id === id);
  if (idx < 0) return null;
  const updated: AudioLibraryAsset = {
    ...current[idx]!,
    favorite: !current[idx]!.favorite,
    updatedAt: new Date().toISOString(),
  };
  const next = [...current];
  next[idx] = updated;
  persistAssetsToStorage(next);
  notifyListeners();
  return updated;
}

export function deleteAudioLibraryAsset(id: string): boolean {
  const current = loadAssetsFromStorage();
  const next = current.filter((a) => a.id !== id);
  if (next.length === current.length) return false;
  binaryCache.delete(id);
  persistAssetsToStorage(next);
  notifyListeners();
  return true;
}

export function clearAudioLibraryForTests(): void {
  memoryAssets = [];
  binaryCache.clear();
  pendingHandoff = null;
  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore
    }
  }
  notifyListeners();
}

export function subscribeAudioLibrary(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function useAudioLibrary(filter?: AudioLibraryFilter): AudioLibraryAsset[] {
  const [version, setVersion] = useState(0);
  useEffect(() => subscribeAudioLibrary(() => setVersion((v) => v + 1)), []);
  void version;
  return listAudioLibraryAssets(filter);
}

export function setAudioStudioHandoff(handoff: Omit<AudioStudioHandoff, 'createdAt'>): void {
  pendingHandoff = { ...handoff, createdAt: Date.now() };
  notifyListeners();
}

export function peekAudioStudioHandoff(
  target: AudioStudioHandoff['target']
): AudioStudioHandoff | null {
  if (!pendingHandoff || pendingHandoff.target !== target) return null;
  return pendingHandoff;
}

export function consumeAudioStudioHandoff(
  target: AudioStudioHandoff['target']
): AudioStudioHandoff | null {
  if (!pendingHandoff || pendingHandoff.target !== target) return null;
  const copy = pendingHandoff;
  pendingHandoff = null;
  notifyListeners();
  return copy;
}

// ============================================================================
// EXTERNAL AUDIO DECODER (ElevenLabs, Lyria, local WAV/MP3)
// ============================================================================

export function resamplePcmLinear(
  src: Float32Array,
  fromRate: number,
  toRate: number
): Float32Array {
  if (fromRate === toRate || src.length === 0) return new Float32Array(src);
  const ratio = fromRate / toRate;
  const outLen = Math.max(1, Math.round(src.length / ratio));
  const out = new Float32Array(outLen);
  for (let i = 0; i < outLen; i++) {
    const pos = i * ratio;
    const i0 = Math.floor(pos);
    const i1 = Math.min(src.length - 1, i0 + 1);
    const frac = pos - i0;
    out[i] = src[i0]! * (1 - frac) + src[i1]! * frac;
  }
  return out;
}

/**
 * Decodes an uploaded WAV/MP3/OGG audio file (e.g. ElevenLabs voice narration or Lyria music)
 * into stereo PCM at `targetSampleRate` using Web Audio API, and registers it in the library.
 */
export async function importExternalAudioFile(
  file: File,
  options?: {
    category?: AudioLibraryCategory;
    tags?: string[];
    targetSampleRate?: number;
  }
): Promise<{
  asset: AudioLibraryAsset;
  left: Float32Array;
  right: Float32Array;
  sampleRate: number;
  durationSec: number;
}> {
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) {
    throw new Error('Este navegador no soporta decodificación Web Audio para archivos externos.');
  }
  const arrayBuffer = await file.arrayBuffer();
  const ctx = new AudioCtx();
  try {
    const decoded = await ctx.decodeAudioData(arrayBuffer.slice(0));
    const targetSr = options?.targetSampleRate ?? VOICE_SAMPLE_RATE;
    const rawL = decoded.getChannelData(0);
    const rawR = decoded.numberOfChannels > 1 ? decoded.getChannelData(1) : rawL;
    const left = resamplePcmLinear(rawL, decoded.sampleRate, targetSr);
    const right = resamplePcmLinear(rawR, decoded.sampleRate, targetSr);
    const durationSec = left.length / targetSr;
    const lowerName = file.name.toLowerCase();
    const format: AudioLibraryAsset['format'] = lowerName.endsWith('.mp3') ? 'mp3' : 'wav';
    const cleanName = file.name.replace(/\.[^.]+$/, '');

    const asset = saveAudioLibraryAsset({
      name: cleanName || 'Audio externo importado',
      category: options?.category ?? 'externo',
      subcategory: 'Archivo importado',
      tags: ['externo', format, ...(options?.tags ?? [])],
      durationSec,
      sampleRate: targetSr,
      channels: 2,
      format,
      provenance: 'external_import',
      generationConfig: {
        sourceFileName: file.name,
        originalSampleRate: decoded.sampleRate,
        originalChannels: decoded.numberOfChannels,
        originalSizeBytes: file.size,
      },
      honestNotice:
        'Audio real externo decodificado localmente en el navegador (compatible con voces ElevenLabs, música Lyria o grabaciones WAV/MP3).',
      payload: {
        left,
        right,
        sourceFileName: file.name,
      },
      deduplicate: false,
    });

    return { asset, left, right, sampleRate: targetSr, durationSec };
  } finally {
    void ctx.close().catch(() => {});
  }
}

// ============================================================================
// ANIMA 3D STUDIO AUDIO INTERCHANGE (VERSIONED & INDEPENDENT)
// ============================================================================

export function exportAudioAssetForAnima(asset: AudioLibraryAsset): AnimaAudioAssetExport {
  const safeSlug = asset.name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_|_$/g, '');
  return {
    format: 'anima-3d-studio-audio-asset',
    schemaVersion: '2.0.0',
    exportedAt: new Date().toISOString(),
    sourceEngine: 'Pedro Unified Studio — Audio Studio 2.0',
    asset,
    audioFileRef:
      asset.format === 'wav' || asset.format === 'mp3'
        ? `${safeSlug || asset.id}.${asset.format}`
        : null,
    honestCapabilities: {
      proceduralSynthesis: asset.provenance !== 'external_import',
      externalNeuralImportSupported: true,
      requiresVisualizerRuntime: false,
    },
  };
}

export function exportAudioProductionBundleForAnima(params: {
  projectTitle: string;
  projectSummary: string;
  durationSec: number;
  assets?: AudioLibraryAsset[];
  voicePresets?: unknown[];
  dialogueTimeline?: unknown;
  subtitleCues?: AudioSubtitleCueRef[];
}): AnimaAudioProductionBundle {
  const sourceAssets = params.assets ?? listAudioLibraryAssets();
  return {
    format: 'anima-3d-studio-audio-bundle',
    schemaVersion: '2.0.0',
    exportedAt: new Date().toISOString(),
    sourceEngine: 'Pedro Unified Studio — Audio Studio 2.0',
    projectTitle: params.projectTitle,
    projectSummary: params.projectSummary,
    durationSec: Number(params.durationSec.toFixed(3)),
    assets: {
      voices: sourceAssets.filter((a) => a.category === 'voz'),
      music: sourceAssets.filter((a) => a.category === 'musica'),
      sfx: sourceAssets.filter((a) => a.category === 'sfx'),
      ambience: sourceAssets.filter((a) => a.category === 'ambiente'),
      mixes: sourceAssets.filter((a) => a.category === 'mezcla'),
      dialogues: sourceAssets.filter((a) => a.category === 'dialogo'),
      subtitles: sourceAssets.filter((a) => a.category === 'subtitulo'),
      external: sourceAssets.filter((a) => a.category === 'externo'),
    },
    voicePresets: params.voicePresets,
    dialogueTimeline: params.dialogueTimeline,
    subtitleCues: params.subtitleCues,
    honestNotes: [
      'Paquete de intercambio desacoplado: ANIMA 3D Studio puede leer metadatos, tiempos, visemas, subtítulos y pistas WAV sin depender del código interno del Visualizador.',
      'Las voces generadas internamente provienen de síntesis acústica por formantes (Voice Engine 2.0) y no de modelos neuronales en la nube; también se admiten pistas externas WAV/MP3 (p. ej. ElevenLabs o Lyria).',
      'La música interna utiliza síntesis procedural multipista (Music Engine 2.0) con fases, escalas y 10 instrumentos virtuales.',
    ],
    requiresVisualizerRuntime: false,
  };
}

export function downloadAudioBlob(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 45_000);
}

export function downloadJsonFile(data: unknown, fileName: string): void {
  const blob = new Blob([JSON.stringify(data, null, 2)], {
    type: 'application/json;charset=utf-8',
  });
  downloadAudioBlob(blob, fileName);
}

export function buildWaveformBars(
  pcm: Float32Array | undefined,
  barCount = 48
): number[] {
  if (!pcm || pcm.length === 0) {
    return Array.from({ length: barCount }, () => 0.12);
  }
  const bars: number[] = [];
  const step = Math.max(1, Math.floor(pcm.length / barCount));
  let maxPeak = 0.001;
  for (let b = 0; b < barCount; b++) {
    const start = b * step;
    const end = Math.min(pcm.length, start + step);
    let peak = 0;
    for (let i = start; i < end; i++) {
      const a = Math.abs(pcm[i]!);
      if (a > peak) peak = a;
    }
    bars.push(peak);
    if (peak > maxPeak) maxPeak = peak;
  }
  return bars.map((v) => Math.max(0.08, Math.min(1, v / maxPeak)));
}
