# PEDRO UNIFIED STUDIO — HOTFIX 01.4.1 REPORT

**Fecha:** 2026-12-05  
**Alcance:** 5 correcciones técnicas finales sobre Production Patch 01.4 sin modificar el diseño general, voces, música, catálogos ni producciones existentes.

---

## 1. Correcciones técnicas aplicadas

### 1.1 Audio obligatorio estricto en todos los motores (`src/export/universalExportEngine.ts`)
- **Causa corregida:** En la validación de cada intento, `validateExportedVideoBlob` recibía `expectedHasAudio: wantsAudio && candidateOutput.hasAudio`, y el rechazo explícito solo se ejecutaba si quedaba otro respaldo en la cadena (`attemptIdx + 1 < backendChain.length`). En el último motor disponible podía aceptarse una exportación sin audio obligatorio.
- **Solución:**
  - `validateExportedVideoBlob` recibe siempre `expectedHasAudio: wantsAudio` (el requisito original del proyecto) junto con `expectedFps: fps`.
  - Si `wantsAudio` es `true` y falta audio en el resultado o no se verifica estructuralmente/decodificadamente (`!candidateOutput.hasAudio || !candidateValidation.audioTrackVerified`), se rechaza siempre — incluso en el último codificador alternativo disponible (`critical_error` / `VALIDATION_FAILED`).

### 1.2 Límites de espera y cancelación segura en el respaldo MediaRecorder (`src/export/universalExportEngine.ts`)
- **Causa corregida:** Dentro de `runMediaRecorderExport`, tanto el fotograma inicial (`frameIndex: 0`) como cada fotograma del bucle llamaban `await request.renderFrame(...)` sin timeout ni `AbortSignal`, y `audioCtx.resume()` / `sleep(...)` no reaccionaban inmediatamente ante una cancelación.
- **Solución:**
  - Todas las llamadas `request.renderFrame(...)` en `runMediaRecorderExport` (fotograma 0 y bucle principal) están envueltas con `withTimeoutAndAbort(..., 15_000, request.signal, ...)`, junto con comprobaciones `checkAbortOrHealth()`.
  - `audioCtx.resume()` y el temporizador de ritmo `sleep(...)` también respetan `withTimeoutAndAbort` con cancelación inmediata mediante `request.signal`.

### 1.3 Tolerancias estrictas de duración basadas en fotogramas y paquetes de audio (`src/export/videoValidator.ts`)
- **Causa corregida:** Las tolerancias porcentuales anteriores (`max(0.75, 8%)` determinista y `max(1.25, 14%)` en MediaRecorder) permitían varios segundos de diferencia en cortometrajes largos (p. ej., >6 s en 78 s) como `'valid'`.
- **Solución:**
  - Nueva función pura y verificable `computeDurationToleranceSec({ expectedDurationSec, expectedFps, deterministic })`:
    - **Exportaciones deterministas (WebCodecs):** `validToleranceSec = clamp(3 / fps + 3 * (1024 / 48000), 0.15s, 0.35s)` (0.189 s a 24 FPS; 0.164 s a 30 FPS) y `warningToleranceSec = min(0.75s, validToleranceSec * 2.5)` (0.473 s a 24 FPS). Nunca escala a varios segundos.
    - **Respaldo MediaRecorder:** `validToleranceSec` acotado a `[0.30s, 0.60s]` y `warningToleranceSec` acotado a `[0.75s, 1.50s]`.
  - Clasificación en 3 niveles aplicada en entornos Node y navegador: dentro de `validToleranceSec` → `'valid'`; entre `validToleranceSec` y `warningToleranceSec` → `'recoverable_warning'`; por encima de `warningToleranceSec` → `'invalid'`.

### 1.4 Investigación y corrección del fallo de la mandíbula articulada de Elena (`src/humanStudio/StylizedHumanBuilder.ts`, `src/humanStudio/humanHairBuilder.ts`)
- **Diagnóstico real:** Al migrar a Elena (junto con Daniel, Leo, Rosa y los humanos personalizados) a Human Studio (`StylizedHumanBuilder.ts`), el rig presentaba dos defectos reales:
  1. `MouthRig` carecía de un pivote de mandíbula articulado (`jaw_pivot`), de un grupo de arcada inferior (`lower_teeth_and_tongue`), de nombre explícito `'tongue'` en la lengua y de anclajes articulados de bigote/barba (`mustache_anchor` y `beard_anchor`).
  2. `setFacialState(state)` solo guardaba el estado en memoria sin invocar `applyExpressionsAndVisemes(0)`, por lo que el rig no actualizaba su pose facial de forma inmediata al recibir un `UniversalFacialState`.
- **Solución:**
  - Se añadió `jaw_pivot` dentro de `MouthRig` con `lower_teeth_and_tongue` (arcada dental inferior + malla `'tongue'`), `mustache_anchor` en `MouthRig` y `beard_anchor` articulado dentro de `jaw_pivot` (preservando idénticas coordenadas en reposo).
  - `setFacialState` aplica de inmediato `applyExpressionsAndVisemes(0)` y respeta `jawOpen`, `lipRound`, `tongueHeight` y `tongueOut`.
  - **No se eliminó ni debilitó ninguna aserción de `src/facial/facialEngine.test.ts`:** las 10 pruebas del archivo pasan íntegramente.

### 1.5 Almacenamiento independiente de metadatos con migración sin pérdida (`src/export/exportPersistence.ts`)
- **Problema corregido:** Antes, `listPersistedExportMetadata()` recorría mediante cursor la tabla `exported_videos`, obligando a IndexedDB a leer registros que incluían los `Blob` binarios completos.
- **Solución:**
  - Esquema actualizado a **versión 2** (`EXPORT_DB_VERSION = 2`) manteniendo el mismo nombre de base de datos (`pedro_unified_studio_exports_v1`) con dos *object stores* independientes:
    - `exported_video_metadata` (`keyPath: 'id'`, índices `createdAt` y `projectId`): almacena exclusivamente `PersistedExportMetadata` (sin `Blob`).
    - `exported_videos` (`keyPath: 'id'`): almacena únicamente `{ id, blob }`.
  - **Migración atómica v1 → v2 sin pérdida (`onupgradeneeded`):** Recorre todos los registros v1 existentes en `exported_videos`, copia sus metadatos a `exported_video_metadata` y compacta el registro de `exported_videos` a `{ id, blob }` conservando intactos todos los bytes del video. Al ejecutarse dentro de la transacción `versionchange` de IndexedDB, cualquier fallo revertiría atómicamente sin perder exportaciones previas.
  - `listPersistedExportMetadata(projectId?)` consulta exclusivamente `exported_video_metadata` (sin abrir ni deserializar `exported_videos`). Guardado, hidratación individual y borrado operan de forma atómica sobre ambos *stores*.

---

## 2. Resultados reales de verificación

- **Suite completa del repositorio (`src/` + `assets/`):** **317 / 317 pruebas aprobadas, 0 fallos** (incluyendo `src/export/hotfix0141.test.ts` 5/5, `src/export/productionPatch014.test.ts` 10/10, `src/export/universalExportAndDialogue.test.ts` 10/10, `src/facial/facialEngine.test.ts` 10/10 y `src/app/navigation.test.ts` 6/6).
- **Migración real v1 → v2 en Chromium IndexedDB:** Verificada en navegador real (creación de BD v1 con registro binario legado, apertura automática v2 por la aplicación en `ExportarWorkspace`, preservación íntegra de metadatos y `Blob`, e hidratación correcta en pantalla).
- **Verificación de tipos y compilación:** `tsc --noEmit` (0 errores), `compile_applet` (éxito) y `lint_applet` (éxito).

---

## 3. Limitaciones pendientes (divulgación honesta)

1. **Hardware físico iPhone 11 / Safari iOS:** Sigue sin poderse probar en hardware físico dentro de este contenedor Linux; la validación final en Safari iOS real debe confirmarse en dispositivo.
2. **Codificador AAC (`mp4a.40.2`) en Chromium headless Linux:** En este entorno sin códecs propietarios, WebCodecs utiliza `webcodecs_webm` (VP9 + Opus); la ruta `webcodecs_mp4` (H.264 + AAC) se verifica mediante pruebas estructurales de muxer/validador y se activa en navegadores con soporte H.264 + AAC.
