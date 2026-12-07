# PEDRO UNIFIED STUDIO — PRODUCTION PATCH 01.3
## Universal Export Engine 2.0 & Dialogue Engine 2.1 — Reporte Técnico Honesto

**Fecha:** 4 de diciembre de 2026  
**Alcance:** Parche técnico profundo enfocado exclusivamente en estabilidad de exportación audiovisual, validación real de contenedores y sincronización determinista de diálogos. Sin crear nuevos cortometrajes, sin rediseñar la interfaz general y conservando íntegros todos los sistemas, personajes, animales, escenarios y cortometrajes existentes.

---

## 1. Diagnóstico y causas raíz confirmadas

### 1.1 Múltiples exportadores independientes de `MediaRecorder`
La auditoría inicial confirmó **7 implementaciones independientes de grabación con `MediaRecorder`** repartidas por el repositorio, sin validación real de contenedor, sin timeouts de finalización seguros, sin recuperación tras recarga y con riesgo de bloqueos o pérdida de archivo en móvil/iframe:

1. `src/cinema/elUltimoGolpe/ElUltimoGolpeViewport.tsx` — Migrado completamente a `exportUniversalVideo` + `<UniversalExportResultPanel>` + recuperación IndexedDB.
2. `src/cinema/audioStudioDemo/Frecuencia404Viewport.tsx` — Migrado completamente a `exportUniversalVideo` + `<UniversalExportResultPanel>` + validación previa bloqueante.
3. `src/cinema/algoAprendiendo/AlgoAprendiendoViewport.tsx` — Migrado completamente a `exportUniversalVideo` + `<UniversalExportResultPanel>` + validación previa bloqueante (preservando cero narrador externo y reflejo anómalo 3D).
4. `src/video/narrativeExporter.ts` — Migrado por segmento a `exportUniversalVideo`, conservando checkpoints y sugerencias FFmpeg honestas.
5. `src/video/videoRecorder.ts` — Endurecido con `selectBestMediaRecorderCodec`, verificación explícita de `AudioContext.state === 'running'`, `stopMediaRecorderSafely`, `validateExportedVideoBlob` y persistencia en IndexedDB.
6. `src/components/micro/MicroWorldViewport.tsx` — Endurecido con selección honesta de MIME, manejo de `onerror`, liberación garantizada de pistas `MediaStream` y persistencia en IndexedDB.
7. `src/subtitles/exporter.ts` — Endurecido con verificación de `AudioContext.state`, `stopMediaRecorderSafely`, `validateExportedVideoBlob`, limpieza en `finally` y persistencia en IndexedDB.

Adicionalmente, el espacio `Exportar` (`src/workspaces/ExportarWorkspace.tsx`) incorpora ahora el panel de capacidades reales detectadas del navegador (`detectUniversalExportCapabilities`) y la sección **Exportaciones guardadas (IndexedDB)** con `<UniversalExportResultPanel>`, permitiendo previsualizar, descargar, reintentar descarga, compartir, abrir o eliminar cualquier video exportado sin volver a renderizarlo tras recargar la página.

### 1.2 Bug adicional detectado y corregido durante verificación en navegador real
Durante la verificación visual en Chromium headless se detectó en el fotograma decodificado del video (`f=1/3`) que exportar un sub-rango con inicio distinto de cero (p. ej., `range: { startSec: 76, endSec: 88 }` con `durationSec: 12`) truncaba erróneamente `rangeEnd` al hacer `Math.min(request.durationSec, request.range.endSec)`. Se extrajo la función pura `resolveExportRange` en `src/export/universalExportEngine.ts`, se corrigió el cálculo y se añadió una prueba unitaria específica; tras la corrección, el mismo tramo exportó exactamente los **288 fotogramas (12.02 s)** completos.

---

## 2. Arquitectura implementada

### 2.1 Universal Export Engine 2.0 (`src/export/`)
- **Motor principal determinista (`universalExportEngine.ts`)**:
  - **Backend preferido**: WebCodecs cuadro a cuadro (`VideoEncoder` + `AudioEncoder`) sin depender de `requestAnimationFrame` en tiempo real y sin acumular fotogramas crudos en RAM (`frame.close()` inmediato + control de backpressure `encodeQueueSize`).
  - **Muxers incrementales sin dependencias externas**:
    - `isoMp4Muxer.ts`: genera MP4 ISO-BMFF estándar **faststart (`ftyp` → `moov` → `mdat`)** con H.264 (`avc1`, conversión automática Annex-B → AVCC) + AAC-LC (`mp4a`), ensamblando segmentos mediante paquetes comprimidos.
    - `ebmlWebmMuxer.ts`: genera WebM/Matroska estándar (`EBML` → `Segment` → `Info`/`Tracks`/`Cluster`) con VP9/VP8 + Opus y marcas de tiempo monotónicas reales.
  - **Respaldo endurecido (`MediaRecorder`)**: comprueba `AudioContext.state === 'running'`, protege `stop()` con timeout seguro (`stopMediaRecorderSafely`), supervisa `webglcontextlost`, `visibilitychange` y watchdog de progreso (30 s), y libera pistas/contextos siempre en `finally`.
  - **Modos de exportación**: `rapido` (480p · 24 FPS), `equilibrado` (720p · 24 FPS), `cinematografico` (1080p · 30 FPS), relaciones `16:9` / `9:16` / `1:1` (dimensiones estrictamente pares) y segmentación automática opcional (`buildAutoExportSegments`).
  - **Máquina de estados de 10 estados** + progreso regulado (~5 Hz) para no bloquear React.
- **Validador real de video (`videoValidator.ts`)**: inspecciona estructura binaria real (`ftyp`/`moov`/`mdat` o `EBML`/`Segment`/`Cluster`), rechaza categóricamente renombrar WebM como `.mp4`, y verifica metadatos, dimensiones, duración y decodificación real en un `<video>` HTML.
- **Persistencia y entrega honesta (`exportPersistence.ts`, `UniversalExportResultPanel.tsx`)**: guarda el `Blob` final en IndexedDB (`pedro_universal_exports_v2`), nunca afirma que la descarga se completó en disco (informa honestamente *"Descarga solicitada al navegador"*), y ofrece **Descargar video**, **Reintentar descarga**, **Compartir** (Web Share API con archivos cuando existe), **Abrir video** y **Eliminar**.

### 2.2 Dialogue Engine 2.1 (`src/audio/dialogueScheduler.ts`) y Audio Mixer 2.0 (`src/audio/audioMixer.ts`)
- Regla obligatoria permanente: **primero se sintetiza o carga el audio real de cada línea**, se mide su duración exacta (`pcm.length / sampleRate`), y cada turno consecutivo inicia en `nextStart = max(requestedStart, prevEnd + prevPause)` salvo que declare explícitamente `allowOverlap: true`.
- Nunca recorta ni acelera voces para forzarlas dentro de una ventana corta; expande limpiamente la duración efectiva de la producción y sincroniza subtítulos, visemas, actuación facial/corporal, cámaras y mezcla maestra desde una única tabla (`DialogueSchedulePlan`).
- `audioMixer.ts` añade `validateAudioMixerClips` y `autoExpandForDialogues` (activo por defecto) para impedir que ningún diálogo o narración sea recortado silenciosamente al final del búfer.

### 2.3 Universal Production Validator (`src/cinema/productionValidator.ts`)
Valida automáticamente antes de exportar las 10 categorías requeridas (superposiciones accidentales, audios vacíos/NaN, diálogos fuera de rango, subtítulos desincronizados, visemas fuera de rango, actuación facial sin visemas, duración inválida, recursos faltantes, configuración incompatible y recortes en Audio Mixer), bloqueando el render cuando existen errores críticos.

---

## 3. Resultados reales de sincronización de diálogos (antes vs después)

### 3.1 «Frecuencia 404: El Inventario Nocturno» (11 turnos reales sintetizados a 24 kHz)
- **Duración base heredada:** `82.00 s` → **Duración efectiva sin solapes:** `106.43 s`
- **Desplazamientos preventivos aplicados:** `10` turnos ajustados automáticamente
- **Superposiciones accidentales finales:** **`0`** (`canExport: true`)

| Turno | Personaje | Inicio original | Inicio nuevo | Fin real | Duración real PCM | Ajuste aplicado |
|---|---|---:|---:|---:|---:|---:|
| `f404_l01` | Elena | 6.80 s | 6.800 s | 15.910 s | 9.110 s | 0.000 s |
| `f404_l02` | Daniel | 14.10 s | 16.610 s | 23.512 s | 6.902 s | +2.510 s |
| `f404_l03` | Elena | 20.60 s | 24.112 s | 31.051 s | 6.939 s | +3.512 s |
| `f404_l04` | ENTIDAD-01 | 26.20 s | 31.551 s | 42.096 s | 10.545 s | +5.351 s |
| `f404_l05` | Daniel | 32.80 s | 42.796 s | 48.748 s | 5.952 s | +9.996 s |
| `f404_l06` | Elena | 38.60 s | 49.248 s | 56.537 s | 7.289 s | +10.648 s |
| `f404_l07` | ENTIDAD-01 | 46.20 s | 57.137 s | 68.423 s | 11.286 s | +10.937 s |
| `f404_l08` | Elena | 53.20 s | 69.023 s | 75.546 s | 6.523 s | +15.823 s |
| **`f404_l09`** | **ENTIDAD-01** | **60.80 s** | **76.146 s** | **86.956 s** | **10.810 s** | **+15.346 s** |
| **`f404_l10`** | **Daniel** | **66.40 s** | **87.456 s** | **94.348 s** | **6.892 s** | **+21.056 s** |
| `f404_l11` | Elena | 72.10 s | 94.848 s | 103.634 s | 8.786 s | +22.748 s |

> Caso auditado verificado: `f404_l09` (ENTIDAD-01) mide exactamente `10.810 s` (antes solapaba `5.21 s` con Daniel en `66.4 s`); ahora finaliza en `86.956 s` y Daniel comienza tras una pausa limpia de `0.50 s` en `87.456 s`.

### 3.2 Resto de cortometrajes existentes
- **«El último golpe» (15 diálogos):** `5` solapes potenciales prevenidos, duración `102.00 s → 106.20 s`, **`0` superposiciones accidentales**, `canExport: true`.
- **«Algo está aprendiendo a ser humano» (10 diálogos):** `2` solapes potenciales prevenidos, duración `78.00 s` (sin expansión necesaria), **`0` superposiciones accidentales**, **`0` narrador externo**, `canExport: true`.

---

## 4. Pruebas ejecutadas y resultados medidos reales

### 4.1 Pruebas unitarias y verificación estática (Node + TypeScript + Vite)
- `npx --yes tsx --test src/export/universalExportAndDialogue.test.ts src/audio/voicePerformanceV1.test.ts src/audio/audioStudio2.test.ts src/cinema/elUltimoGolpe.test.ts`: **31 / 31 pruebas aprobadas (0 fallos)**.
- `tsc --noEmit` (`lint_applet`): **0 errores**.
- `npm run build` (`compile_applet`): **compilación exitosa**.

### 4.2 Pruebas reales de exportación en navegador (Chromium Headless en Linux)
Capacidades reales detectadas por el motor en Chromium Headless del contenedor:
- `WebCodecs Video`: H.264 ✓, VP9 ✓, VP8 ✓
- `WebCodecs Audio`: AAC — (no disponible en este build Linux), Opus ✓
- `Motor recomendado`: `webcodecs_webm` (VP9 + Opus determinista)
- `MediaRecorder`: `video/mp4` y `video/webm;codecs=vp9,opus` disponibles; `IndexedDB` ✓

| Caso de prueba | Motor real usado | Contenedor / Ext | Resolución / FPS | Fotogramas | Tamaño | Duración medida | Audio | Tiempo real | Resultado |
|---|---|---|---:|---:|---:|---:|:---:|---:|---|
| 5 s (480p Rápido) | `mediarecorder` (fallback) | `mp4` | 854×480 @ 24 | 120 | 455.9 KB | 4.92 s | Sí | 8.53 s | Válido (`issues: []`) |
| 15 s (720p Equilibrado) | `webcodecs_webm` (det.) | `webm` | 1280×720 @ 24 | 360 | 3,941.6 KB | 15.02 s | Sí | 19.75 s | Válido (`issues: []`) |
| 30 s segmentado (3 partes) | `webcodecs_webm` (det.) | `webm` | 854×480 @ 24 | 720 | 4,285.5 KB | 30.02 s | Sí | 18.59 s | Válido (`segments: 3`) |
| 4 s (1080p Cinematográfico) | `webcodecs_webm` (det.) | `webm` | 1920×1080 @ 30 | 120 | 1,667.9 KB | 4.02 s | Sí | 13.77 s | Válido (`issues: []`) |
| Frecuencia 404 (12 s, 76–88 s, voces+música+SFX, IndexedDB) | `webcodecs_webm` (det.) | `webm` | 854×480 @ 24 | 288 | 1,617.0 KB | 12.02 s | Sí | 7.40 s | Válido + recuperado tras `reload()` |
| Cancelación a mitad (frame 25) | `AbortSignal` | — | 854×480 @ 24 | — | — | — | — | 0.49 s | Cancelado limpio (`CANCELLED`) |
| Exportación repetida post-cancelación (3 s) | `webcodecs_webm` (det.) | `webm` | 854×480 @ 24 | 72 | 322.7 KB | 3.02 s | Sí | 1.87 s | Válido (0 fugas) |

- **Verificación visual UI**: `Exportar` (escritorio `1440×900` y móvil `390×844` con `0` desbordamiento horizontal) y pestaña `Exportar` de `Frecuencia 404` renderizaron limpiamente con **0 errores en consola**. La exportación guardada de `Frecuencia 404` sobrevivió a una recarga completa de página y decodificó `0:00 / 0:12` en `<video>`.

---

## 5. Limitación honesta de entorno (iPhone 11 / Safari iOS físico)

- **No fue posible ejecutar pruebas físicas en un iPhone 11 con Safari iOS dentro de este entorno contenedor Linux.** Todas las pruebas de navegador anteriores se ejecutaron en **Chromium Headless (Linux)**.
- **Mitigaciones reales diseñadas e integradas para iPhone 11 / Safari iOS:**
  1. **MP4 nativo faststart (`ftyp` → `moov` → `mdat`)** con H.264 + AAC mediante `IsoMp4Muxer` cuando Safari expone WebCodecs H.264+AAC, o respaldo `MediaRecorder` MP4 nativo sin jamás renombrar WebM como `.mp4`.
  2. **Modo rápido (480p · 24 FPS)** y **segmentación a nivel de paquetes comprimidos** con liberación inmediata de `VideoFrame` (`frame.close()`) y control de backpressure para mantener baja la memoria en iOS.
  3. **Verificación explícita de `AudioContext.state === 'running'`** para evitar grabaciones silenciosas tras restricciones de gesto de usuario en Safari.
  4. **Persistencia en IndexedDB + panel de descarga honesta** con **Reintentar descarga**, **Compartir** (Web Share API para guardar en Fotos/Archivos en iOS) y **Abrir video** cuando Safari o un `iframe` restringen descargas automáticas.
- **Validación pendiente recomendada en dispositivo físico:** abrir la app en un iPhone 11 real (Safari iOS), ejecutar una exportación en **Modo rápido (480p)** y **Modo equilibrado (720p)** de `Frecuencia 404` y `El último golpe`, comprobar si Safari utiliza `webcodecs_mp4` o `mediarecorder` MP4, y probar los botones **Descargar video** y **Compartir** (Guardar video en Fotos).
