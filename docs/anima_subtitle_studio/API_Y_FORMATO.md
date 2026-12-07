# ANIMA Subtitle Studio v0.1.0 — API Pública y Formato `.animaSubtitle.json`

Módulo profesional de subtítulos dinámicos integrado dentro del **Visualizador 3D de Pedro** y diseñado como motor independiente reutilizable por **ANIMA 3D Studio** y otros motores audiovisuales (sin dependencia alguna de Three.js ni del renderizador 3D).

---

## 1. Arquitectura Modular Desacoplada

Todo el núcleo vive bajo `src/subtitles/` y puede importarse desde cualquier proyecto TypeScript/React sin arrastrar WebGL ni Three.js:

| Módulo | Responsabilidad |
| --- | --- |
| `src/subtitles/types.ts` | Esquema versionado `.animaSubtitle.json` (`anima-subtitle/0.1.0`), tipos de palabra, subtítulo, estilo, animación, hablante, zonas seguras, keyframes, tracking y firma de `AnimaSubtitleEngineAPI`. |
| `src/subtitles/presets.ts` | Catálogo de 10 presets profesionales editables, tipografías redistribuibles (OFL), 8 posiciones preestablecidas y 6 configuraciones de zonas seguras para redes sociales. |
| `src/subtitles/parsers.ts` | Importación y exportación bidireccional de `SRT`, `VTT`, `ASS`, `TXT`, `JSON` (Whisper / Gemini por frase o por palabra) y `.animaSubtitle.json`, distinguiendo siempre tiempos reales (`real_word`) de tiempos estimados (`estimated_from_phrase`) o manuales (`manual`). |
| `src/subtitles/keywordDetector.ts` | Detector configurable de palabras científicas, groserías sin censura automática, términos históricos/épicos, nombres propios, números/horas, signos enfáticos, emociones y reglas personalizadas. |
| `src/subtitles/smartDirector.ts` | Director Inteligente determinista en español con vista previa, aplicación reversible (deshacer/rehacer) y respuesta honesta con sugerencias cuando no entiende una instrucción. |
| `src/subtitles/animationEngine.ts` | Evaluador puro basado en tiempo (`timeSec`) compatible con avance y retroceso (scrubbing) para 12 entradas, 11 animaciones activas, 7 salidas, 6 curvas de interpolación, keyframes espaciales, puntos de seguimiento manual y ajuste automático a zonas seguras. |
| `src/subtitles/canvasRenderer.ts` | Renderizador Canvas2D unificado compartido 1:1 entre la vista previa WYSIWYG y la exportación de video/PNG/chroma key, más hit-testing por palabra y comparación dividida entre estilos. |
| `src/subtitles/exporter.ts` | Detección honesta de capacidades (`MP4` vs `WebM`), exportación de video con preservación real de audio vía `AudioContext`, exportación por segmentos, PNG transparente, fondo chroma key y respaldo automático en `localStorage`. |
| `src/subtitles/transcription.ts` | Reconocimiento modular: dictado local opt-in (`Web Speech API`), catálogo bajo demanda sin modelos preempaquetados en el ZIP, decodificación real de forma de onda (`AudioContext.decodeAudioData`) y aviso de costos/arquitectura segura para APIs externas. |
| `src/subtitles/demos.ts` | 5 proyectos de demostración editables y exportables (Demos A–E) enlazados a los recursos audiovisuales reales del proyecto. |
| `src/subtitles/engineApi.ts` | Implementación concreta `AnimaSubtitleStudioEngine` de la API pública `AnimaSubtitleEngineAPI`. |

---

## 2. API Pública (`AnimaSubtitleEngineAPI`)

El motor puede instanciarse directamente en código (`new AnimaSubtitleStudioEngine(...)`) o accederse en tiempo de ejecución desde `window.__ANIMA_SUBTITLE_ENGINE__` cuando la sección **ANIMA Subtitle Studio** está activa.

```ts
import {
  AnimaSubtitleStudioEngine,
  createSubtitleDemoProject,
} from './src/subtitles';

const engine = new AnimaSubtitleStudioEngine(
  createSubtitleDemoProject('demo_c_ciudad_nunca_duerme')
);
```

### Métodos Disponibles

| Método | Firma | Descripción |
| --- | --- | --- |
| `loadVideo` | `loadVideo(source: File \| string, meta?: Partial<SubtitleMediaInfo>): Promise<SubtitleMediaInfo>` | Carga un video externo (`MP4`, `MOV` si el navegador soporta su códec, `WebM`), detecta automáticamente resolución, relación de aspecto y duración, y conserva el audio original. |
| `loadAudio` | `loadAudio(source: File \| string, meta?: Partial<SubtitleMediaInfo>): Promise<SubtitleMediaInfo>` | Carga una pista de audio (`MP3`, `WAV`) detectando su duración real. |
| `loadTranscript` | `loadTranscript(content: string, fileName?: string): SubtitleCaption[]` | Detecta e importa `SRT`, `VTT`, `ASS`, `TXT` o `JSON` (por frase o por palabra) conservando el origen real de los tiempos (`real_word` vs `estimated_from_phrase`). |
| `getCaptions` | `getCaptions(): SubtitleCaption[]` | Devuelve la lista actual de fragmentos de subtítulos con todas sus palabras, hablantes y estilos. |
| `setCaptions` | `setCaptions(captions: SubtitleCaption[], pushHistory?: boolean): void` | Reemplaza los subtítulos actuales registrando automáticamente punto de deshacer. |
| `applyPreset` | `applyPreset(presetId: SubtitlePresetId, targetCaptionIds?: string[]): void` | Aplica cualquiera de los 10 presets profesionales a todo el proyecto o a un subconjunto de subtítulos. |
| `setWordStyle` | `setWordStyle(captionId: string, wordId: string, patch: Partial<SubtitleWord>): void` | Modifica independientemente texto, tiempos, color, escala, rotación, posición, animación, intensidad o énfasis de una palabra concreta. |
| `addKeyframe` | `addKeyframe(captionId: string, keyframe: Omit<CaptionSpatialKeyframe, 'id'>): CaptionSpatialKeyframe \| null` | Agrega o actualiza un fotograma clave espacial (`timeSec`, `posX`, `posY`, `scale`, `rotationDeg`, `opacity`, `easing`). |
| `seek` | `seek(timeSec: number): void` | Salta de forma determinista a cualquier instante en la línea temporal (adelante o atrás). |
| `play` | `play(): void` | Inicia la reproducción sincronizada con video/audio real. |
| `pause` | `pause(): void` | Pausa la reproducción. |
| `renderFrame` | `renderFrame(ctx: CanvasRenderingContext2D, options: SubtitleRenderOptions): WordHitBox[]` | Renderiza cualquier fotograma exacto sobre un `CanvasRenderingContext2D` externo (útil para compositores de ANIMA 3D Studio o exportación por lotes). |
| `exportVideo` | `exportVideo(options?: SubtitleExportOptions): Promise<SubtitleExportResult>` | Exporta video subtitulado (o solo subtítulos sobre chroma key) preservando el audio original, informando honestamente el contenedor real (`mp4` o `webm`) y comando `ffmpeg` si aplica. |
| `exportSRT` | `exportSRT(): string` | Exporta subtítulos en formato SubRip (`.srt`). |
| `exportVTT` | `exportVTT(): string` | Exporta subtítulos en formato WebVTT (`.vtt`). |
| `exportASS` | `exportASS(): string` | Exporta subtítulos en formato Advanced SubStation Alpha (`.ass`). |
| `exportTXT` | `exportTXT(): string` | Exporta texto plano (`.txt`). |
| `exportWordJSON` | `exportWordJSON(): string` | Exporta marcas temporales por palabra en JSON con metadatos de precisión. |
| `exportProject` | `exportProject(): string` | Serializa el proyecto completo editable en formato `.animaSubtitle.json`. |
| `importProject` | `importProject(jsonText: string): SubtitleProject` | Valida y restaura un archivo `.animaSubtitle.json`. |
| `runDirectorCommand` | `runDirectorCommand(command: string, applyImmediately?: boolean): DirectorCommandResult` | Previsualiza o aplica instrucciones creativas en español mediante el Director Inteligente. |
| `splitCaption` / `mergeWithNextCaption` | `(captionId, splitAtWordIndex)` / `(captionId)` | Divide un subtítulo en dos fragmentos o une dos fragmentos contiguos. |
| `undo` / `redo` | `(): boolean` | Deshace o rehace cualquier cambio de edición o del Director Inteligente. |

---

## 3. Formato de Proyecto `.animaSubtitle.json` (`anima-subtitle/0.1.0`)

```json
{
  "schemaVersion": "anima-subtitle/0.1.0",
  "id": "demo-c-ciudad",
  "title": "La ciudad que nunca duerme — Ep. 01",
  "createdAtIso": "2026-12-01T12:00:00.000Z",
  "updatedAtIso": "2026-12-01T12:00:00.000Z",
  "aspectRatio": "9:16",
  "resolutionWidth": 720,
  "resolutionHeight": 1280,
  "fps": 30,
  "defaultPresetId": "adaptative_narrative",
  "media": {
    "kind": "video",
    "fileName": "Archivo_Insolito_La_Ciudad_Que_Nunca_Duerme_EP01.mp4",
    "mimeType": "video/mp4",
    "srcUrl": "/renders/Archivo_Insolito_La_Ciudad_Que_Nunca_Duerme_EP01.mp4",
    "durationSec": 78.0,
    "width": 720,
    "height": 1280,
    "hasAudio": true,
    "sourceEngine": "Visualizador 3D de Pedro"
  },
  "safeZone": {
    "platform": "tiktok",
    "visible": true,
    "topPct": 11,
    "bottomPct": 18,
    "leftPct": 6,
    "rightPct": 14,
    "rightRailWidthPct": 13,
    "bottomCtaHeightPct": 16
  },
  "speakers": [
    {
      "id": "narrador",
      "name": "Narrador",
      "role": "narrador",
      "color": "#F8FAFC",
      "accentColor": "#FDE047",
      "defaultPresetId": "documental_cinematografico",
      "defaultPosY": 0.78
    }
  ],
  "keywordRules": [],
  "customFonts": [],
  "markers": [
    { "id": "mk-1", "timeSec": 0.2, "label": "Documental", "color": "#38BDF8" }
  ],
  "captions": [
    {
      "id": "cap-01",
      "startSec": 0.2,
      "endSec": 3.7,
      "speakerId": "narrador",
      "isInternalThought": false,
      "timingSource": "estimated_from_phrase",
      "presetId": "documental_cinematografico",
      "posX": 0.5,
      "posY": 0.78,
      "maxWidthPct": 82,
      "rotationDeg": 0,
      "style": { "fontFamily": "Montserrat", "fontSizePx": 38, "color": "#FFFFFF" },
      "animation": {
        "entrance": "fade_in",
        "active": "highlight_progressive",
        "exit": "fade_out"
      },
      "keyframes": [],
      "trackingPoints": [],
      "words": [
        {
          "id": "w-01",
          "text": "Pasamos",
          "startSec": 0.2,
          "endSec": 0.65,
          "timingSource": "estimated_from_phrase",
          "emphasis": "none"
        }
      ]
    }
  ],
  "chromaKeyColor": "#00FF00",
  "mobileLowResPreview": false
}
```

### Regla de Honestidad de Sincronización (`timingSource`)

Cada fragmento y cada palabra almacena explícitamente el origen de sus tiempos:
- `"real_word"`: tiempos por palabra provenientes de un JSON real (Whisper, Gemini u otro alineador con timestamps de palabra) o ajustados palabra por palabra.
- `"estimated_from_phrase"`: tiempos distribuidos proporcionalmente a partir de marcas por frase (`.srt`, `.vtt`, `.ass`, `.txt`). La interfaz muestra siempre la etiqueta **«Estimado por frase»** y nunca lo presenta como reconocimiento real por palabra.
- `"manual"`: subtítulo o palabra creada/marcada manualmente por el usuario.
