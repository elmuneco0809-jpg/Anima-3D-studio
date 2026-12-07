# PEDRO UNIFIED STUDIO — PRODUCTION PATCH 01.4 REPORT

**Fecha:** 2026-12-05  
**Alcance:** Estabilidad final de exportación audiovisual, validación estricta de contenedores, unificación definitiva de exportadores, almacenamiento transparente, limpieza de navegación/Filmoteca/Audio Studio, correcciones de fugas de memoria y verificación real en navegador.  
**Restricciones respetadas:** No se creó ningún cortometraje nuevo (ni se inició «Una cita inesperada»), no se expandieron los generadores de voces/música/personajes/animaciones y se conservaron íntegras todas las capacidades previas y las mejoras de Production Patch 01.3.

---

## 1. Resumen de auditoría y problemas reales corregidos

### 1.1 Validación estricta de exportaciones (`src/export/videoValidator.ts`, `src/export/universalExportTypes.ts`)
- **Problema encontrado:** El validador anterior aceptaba como válidos videos cuya duración real difería significativamente de la esperada, confiaba en el MIME/códec declarado sin confirmar paquetes de audio reales, inspeccionaba MP4 buscando cadenas ASCII (`ftyp`/`moov`/`mdat`) en todo el `Blob` cargado en memoria y devolvía solo un booleano binario.
- **Corrección implementada:**
  - Clasificación estricta de 3 niveles: `'valid'`, `'recoverable_warning'` e `'invalid'`.
  - **Inspector estructural MP4:** Recorre jerárquicamente las cajas ISO BMFF validando tamaños (`size >= 8`, soporte `largesize` de 64 bits y `size === 0` al final), coherencia de límites, caja `ftyp` en offset 0, existencia real de `moov` (`mvhd`, `trak`, `mdia`, `minf`, `stbl`) y `mdat`, y detección estructural de pistas `vide` y `soun` (`mp4a`/`esds`) sin leer archivos completos innecesariamente (lectura por rangos con `Blob.slice`).
  - **Inspector estructural WebM / EBML:** Verifica cabecera EBML (`0x1A45DFA3`), elemento `Segment` (`0x18538067`), sección `Tracks` (`0x1654AE6B`) y pistas reales de video (`TrackType = 1`) y audio (`TrackType = 2`) junto con al menos un `Cluster` (`0x1F43B675`).
  - **Reglas estrictas de rechazo:** Un archivo **nunca** se marca como `'valid'` si falta una pista de audio obligatoria (`expectedHasAudio && !audioTrackVerified`), si su duración medida difiere significativamente de la esperada, si la resolución decodificada no coincide, si no decodifica fotogramas o si la estructura del contenedor está truncada o corrupta.

### 1.2 Estabilidad del Universal Export Engine y hallazgo crítico en WebCodecs (`src/export/universalExportEngine.ts`)
- **Problemas encontrados:**
  1. Varias operaciones asíncronas críticas (`renderFrame`, `flush`, `validateExportedVideoBlob`, cierre de `MediaRecorder`, `AudioContext.resume`) carecían de guardia combinada de `AbortSignal` + timeout explícito.
  2. La cadena de respaldo no garantizaba cascada completa (`webcodecs_mp4` → `webcodecs_webm` → `mediarecorder`) ante fallos de validación o audio ausente.
  3. Si IndexedDB fallaba tras finalizar el video, se podía comprometer el resultado final.
  4. **Hallazgo crítico detectado durante la verificación real en navegador:** `VideoEncoder` configuraba `latencyMode: 'quality'` en todos los presets (`rapido`, `equilibrado`, `cinematografico`) y el bucle de contrapresión (`encodeQueueSize > 6`) abortaba tras solo 3 segundos (`500 × 6 ms`). En codificadores VP9 por software (`vp09.00.10.08`), `latencyMode: 'quality'` activaba *lookahead* multi-fotograma (346 ms/fotograma frente a 22.8 ms/fotograma en `'realtime'` — **15.2× más lento**), provocando falsos `STALL_TIMEOUT` en el fotograma 6 y una degradación innecesaria hacia `MediaRecorder`.
- **Correcciones implementadas:**
  - Helper `withTimeoutAndAbort` aplicado a `renderFrame`, `flush`, `validateExportedVideoBlob`, cierre de `MediaRecorder` y persistencia.
  - Verificación de `encoderFatalError` dentro de todos los bucles de contrapresión de audio y video.
  - Cascada completa `buildBackendAttemptChain` (`webcodecs_mp4` → `webcodecs_webm` → `mediarecorder`), deteniendo reintentos únicamente ante cancelación del usuario, pérdida de contexto WebGL o suspensión de pestaña.
  - `latencyMode: 'realtime'` en modos `rapido` y `equilibrado` (reservando `'quality'` para `cinematografico` con cola máxima escalada a 20 y ventana de progreso real de 15 s basada en avance de paquetes/cola en lugar de un contador fijo de 3 s).
  - Si falla IndexedDB al persistir, el video terminado se entrega intacto para descarga/compartición con `storageWarning` explícito.

### 1.3 Unificación definitiva de todos los exportadores
- **Auditoría:** Se eliminaron todas las instancias duplicadas de `new MediaRecorder` fuera del motor universal:
  - `src/video/videoRecorder.ts`: Delega en `exportUniversalVideo` y valida con el flujo unificado.
  - `src/subtitles/exporter.ts`: Delega `exportCanvasWithSubtitles` en `exportUniversalVideo`.
  - `src/components/micro/MicroWorldViewport.tsx`: Usa `exportUniversalVideo` con `AbortController`, progreso unificado y persistencia.
- **Verificación (`grep -rn 'new MediaRecorder' src`):** Existe **una única** implementación de `MediaRecorder` en todo el código fuente (`src/export/universalExportEngine.ts`), utilizada exclusivamente como último respaldo del motor universal.

### 1.4 Almacenamiento transparente de videos (`src/export/exportPersistence.ts`, `src/workspaces/ExportarWorkspace.tsx`, `src/export/UniversalExportResultPanel.tsx`)
- **Problemas encontrados:** Eliminación silenciosa automática al superar 12 videos; carga ansiosa de todos los `Blob` en RAM al montar `ExportarWorkspace` y los 3 workspaces de cortometrajes; falta de revocación sistemática de `ObjectURL` y ausencia de manejo explícito de cuota/bloqueo/timeout en IndexedDB.
- **Correcciones implementadas:**
  - Eliminada por completo la política de auto-borrado silencioso.
  - Nuevo listado ligero de metadatos únicamente (`listPersistedExportMetadata(projectId?)`) usando cursor de IndexedDB sin cargar `Blob` en RAM.
  - Hidratación bajo demanda de un único video al seleccionarlo (`loadPersistedExportById(id)`), con revocación segura de `ObjectURL` (`revokeExportObjectUrl`) al cambiar de selección, reemplazar resultado o desmontar componentes.
  - Diagnóstico transparente de almacenamiento (`getExportStorageSummary`): cantidad real de videos guardados, tamaño individual, tamaño total ocupado, cuota del navegador (`navigator.storage.estimate`), fecha de cada archivo, borrado individual y botón explícito `Liberar espacio` bajo control exclusivo del usuario.

### 1.5 Diálogos de Frecuencia 404 y validación de audio (`src/cinema/audioStudioDemo/frecuencia404Timeline.ts`, `src/audio/dialogueScheduler.ts`)
- **Problemas encontrados:** Durante huecos de silencio legítimos entre diálogos, el fallback legado podía seleccionar incorrectamente el diálogo anterior y reactivar subtítulos/boca; la validación de muestras PCM no escaneaba el buffer completo contra `NaN`/`Infinity`.
- **Correcciones implementadas:**
  - `frecuencia404Timeline.ts` respeta estrictamente los silencios del plan programado sin recurrir a fallbacks legados en intervalos de silencio y mantiene `stageT` alineado con el tiempo real.
  - `dialogueScheduler.ts` (`measureRealAudioDurationSec`) inspecciona el 100% de las muestras del buffer contra valores no finitos (`NaN`/`Infinity`) y rechaza buffers silenciosos o corruptos.

### 1.6 Organización de Taller, Audio Studio y Filmoteca escalable
- **Audio Studio unificado (`src/workspaces/TallerWorkspace.tsx`, `src/app/navigation.ts`):** Una única entrada limpia `AUDIO STUDIO` dentro de Taller (con los 6 sub-espacios: Voice Studio, Music Studio, Sound FX Studio, Audio Mixer, Dialogue Studio y Subtitle Studio), eliminando botones redundantes de Voice/Music en la barra superior de Taller.
- **Filmoteca escalable (`src/cinema/filmotecaCatalog.ts`, `src/cinema/FilmotecaWorkspace.tsx`, `src/workspaces/EstudioWorkspace.tsx`, `src/App.tsx`):**
  - Se reemplazaron los 3 accesos individuales de cortometrajes en la barra de Estudio por un único botón **`Filmoteca`**.
  - Incluye catálogo escalable (7 producciones: 3 cortometrajes interactivos completos y 4 piezas/escenas destacadas), filtros por categoría, búsqueda en tiempo real y retorno directo a Filmoteca al pulsar `Volver`.
  - Corregido el resaltado falso de `Video`/`Historia` cuando la Filmoteca está activa (`aria-pressed="false"`).
- **Navegación de Taller y categorías de animales/criaturas (`src/app/navigation.ts`, `src/workspaces/TallerWorkspace.tsx`, `src/App.tsx`):**
  - Añadida la opción `Escenarios` en el selector de entidad de Taller.
  - Preserva todas las categorías de animales (`mammals`, `birds`, `herps`, `aquatic`, `arthropods`) al pulsar `Animales`.
  - En `Criaturas`, pulsar `Conducta` (`comportamiento`) mantiene siempre el contexto `creature` sin redirigir jamás a `Animales`.

### 1.7 Fugas de memoria, ciclos de vida y compatibilidad móvil
- **Fugas corregidas en los 3 workspaces de cortometrajes** (`ElUltimoGolpeWorkspace.tsx`, `Frecuencia404Workspace.tsx`, `AlgoAprendiendoWorkspace.tsx`):
  - Reemplazado `listPersistedExports()` ansioso por `listPersistedExportMetadata(projectId)` + `loadPersistedExportById` bajo demanda.
  - Revocación de `ObjectURL` al reemplazar resultado y en `useEffect` de desmontaje.
  - Abortado automático de exportaciones activas al desmontar (`exportAbortRef.current?.abort()`).
  - Cierre garantizado de `AudioContext` en bloque `finally` en `ElUltimoGolpeWorkspace.tsx`.
  - Preset por defecto `'rapido'` (480p) automático en pantallas móviles (`window.innerWidth <= 480`).
- **Móvil:** Verificado en viewport móvil vertical (`390×844`) y horizontal (`844×390`) con 0 px de desbordamiento horizontal, objetivos táctiles accesibles y barra de navegación inferior estable.

---

## 2. Resultados de pruebas automatizadas y verificación de compilación

### 2.1 Suite de regresión de Production Patch 01.4 y exportación (`25/25 PASS`)
Comando ejecutado:
```bash
npx --yes tsx --test src/export/productionPatch014.test.ts src/export/universalExportAndDialogue.test.ts src/app/navigation.test.ts
```
- `src/export/productionPatch014.test.ts`: **10/10 PASS** (validador estricto 3 niveles, MP4/WebM corrupto/truncado/sin audio/duración errónea, timeout/abort real, cascada completa de backends, ausencia de `new MediaRecorder` fuera del motor universal, persistencia sin auto-borrado silencioso, silencios en Frecuencia 404 y escaneo completo `NaN`/`Infinity`, perfiles humanos/criaturas, navegación de Filmoteca/Taller/Criaturas/Animales).
- `src/export/universalExportAndDialogue.test.ts`: **10/10 PASS** (muxers ISO MP4 y EBML WebM, planificador de diálogos sin solapes en los 3 cortometrajes, validación estricta).
- `src/app/navigation.test.ts`: **5/5 PASS**.

### 2.2 Suite completa del repositorio (`165/166 PASS`)
- En la ejecución global de los 26 archivos de test, **165 de 166 pruebas pasan**.
- **Divulgación honesta del único fallo preexistente:** `src/facial/facialEngine.test.ts` (`'elena-adult-f must have articulated jaw pivot'`) falla por un cambio previo de la migración de Elena Human Studio anterior a Patch 01.4. No se modificó el rig de personajes para respetar estrictamente el alcance del parche.

### 2.3 Verificación estática y compilación
- `npx tsc --noEmit`: **0 errores**.
- `compile_applet` (Vite production build): **Éxito**.
- `lint_applet`: **Éxito** (verificado en el cierre final del parche).

---

## 3. Verificación real en navegador (Chromium headless)

### 3.1 Navegación, Filmoteca, Taller, Audio Studio y Móvil (0 errores de página/consola)
- **Escritorio (`1440×900`):** Verificados Estudio → Filmoteca (botón único, `Video` sin falso resaltado, búsqueda y lanzamiento/retorno de cortometrajes), Taller (`Escenarios`, `Animales` conservando `Aves`, `Criaturas` + `Conducta` sin saltar a `Animales`, entrada única `AUDIO STUDIO` con sus 6 sub-espacios).
- **Móvil emulado (`390×844` vertical y `844×390` horizontal):** 0 px de desbordamiento horizontal y navegación fluida.

### 3.2 Exportación real completa de un cortometraje de principio a fin
Se ejecutó una exportación completa real desde la interfaz de **Filmoteca → Algo está aprendiendo a ser humano** en Chromium headless (renderizado WebGL por software SwiftShader):

| Métrica | Valor real medido |
|---|---|
| Producción exportada | *Algo está aprendiendo a ser humano* (corto completo, 10 diálogos Elena + ENTIDAD-01, 0 solapes, música + SFX + subtítulos) |
| Preset y segmentación | `Rápido 480p` (`854×480`, 24 FPS, 1872 fotogramas, 4 segmentos automáticos) |
| Motor utilizado | `webcodecs_webm` — **WebM Determinista (VP9 + Opus)** |
| Archivo generado | `algo_esta_aprendiendo_a_ser_humano_480p_24fps.webm` |
| Tamaño real del `Blob` | **13,901,862 bytes (13.26 MB)** |
| Validación estricta | **`Archivo válido y listo para guardar`** (`hasAudio: true`, pista de audio verificada, 0 errores) |
| Reproducción real `<video>` | `readyState: 4` (`HAVE_ENOUGH_DATA`), `duration: 78.02 s` (esperada `78.0 s`), `854×480`, `error: null` |
| Persistencia IndexedDB | Guardado correctamente y recuperable tras recarga completa |
| Tiempo total en CPU SwiftShader | 785.7 s (~2.4 FPS en WebGL por software sin GPU hardware) |

### 3.3 Estabilidad en exportación repetida y recuperación tras recarga
- **Segunda exportación consecutiva** inmediatamente después (sin recargar): tramo `Clímax espejo (26 s)` completado con éxito (`done: true`, `0` errores, `3.18 MB`, `26.0 s`, `webcodecs_webm`, 205.8 s en SwiftShader CPU).
- **Recarga completa del navegador (`page.reload`) y Gestor Transparente de Almacenamiento (`ExportarWorkspace`):**
  - Mostró ambos videos persistidos: `2 video(s) · 16.43 MB`, cuota real del navegador (`8.3 / 10248 MB`), aviso `Almacenamiento transparente (2) — nunca eliminamos tus videos automáticamente`, metadatos individuales (`3.18 MB · .webm · 26.0s` y `13.26 MB · .webm · 78.0s`), botón individual de borrado por video y botón `Liberar espacio`.
  - La vista previa se hidrató bajo demanda correctamente mostrando el fotograma real del video reproducido en `<video>`.

---

## 4. Limitaciones reales y divulgación honesta

1. **Sin prueba en hardware físico iPhone 11 / iOS Safari:** Este entorno de ejecución es un contenedor Linux con Chromium headless y **no dispone de hardware físico iPhone 11 ni de WebKit/iOS Safari real**. Se verificó el diseño responsivo en viewport `390×844` / `844×390`, el preset móvil automático `'rapido'` (480p), los límites de contrapresión de memoria y las rutas de compatibilidad MP4/Share/descarga, pero la validación definitiva en un dispositivo iPhone 11 físico requiere prueba manual en Safari iOS.
2. **Códec AAC (`mp4a.40.2`) en Chromium headless Linux:** El binario de Chromium headless del contenedor no incluye codificador propietario AAC (`AudioEncoder.isConfigSupported('mp4a.40.2') === false`), por lo que el motor universal seleccionó automáticamente `webcodecs_webm` (VP9 + Opus) con audio verificado. En navegadores con soporte H.264 + AAC (como Safari iOS/macOS y Chrome/Edge con códecs propietarios), la cadena prioriza `webcodecs_mp4` (H.264 + AAC con `faststart`).
3. **Rendimiento en CPU SwiftShader vs GPU real:** Los tiempos medidos (785.7 s para 78 s en 480p) corresponden a renderizado WebGL 100% por software (SwiftShader CPU) en el contenedor; en dispositivos con GPU hardware el renderizado 3D es órdenes de magnitud más rápido.
