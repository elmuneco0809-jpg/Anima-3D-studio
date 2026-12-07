# Documentación Técnica, Línea Temporal Narrativa y Exportación

**Módulos principales:**
- `src/narrative/humanPerformance.ts` — Expresiones, mirada, fatiga, 45 animaciones y 16 interacciones con IK.
- `src/narrative/dialogueAndLipSync.ts` — 6 canales de audio, doble modo explícito de lip-sync, reacciones de oyente y sintetizador WAV de demo.
- `src/narrative/cinematographyDirector.ts` — 17 cámaras cinematográficas y sistema seguro de percepción alterada POV.
- `src/narrative/narrativeTimeline.ts` — Línea temporal determinista de 15 pistas, estado persistente entre escenas, CRUD, guardado JSON/localStorage y 5 Demos A–E.
- `assets/urban/UrbanNarrativeStageController.ts` — Orquestador 3D bajo demanda con gestión estricta de memoria móvil.
- `src/video/narrativeExporter.ts` — Exportador segmentado escena por escena con puntos de control y detección honesta de códecs.

---

## 1. Arquitectura de Línea Temporal Determinista (15 Pistas)

La función pura `evaluateNarrativeTimelineAtTime(project, timeSec)` evalúa el estado completo de la producción para **cualquier instante `t`** sin depender del historial de reproducción previa (avanzar, retroceder o saltar de escena produce exactamente la misma salida).

### Pistas soportadas (`NARRATIVE_TRACKS`)
1. `escenario` — Escenario activo (Ciudad, Interior único o Ciencia 3D) y estado evolutivo.
2. `camaras` — Encuadres del Director (17 presets cinematográficos + transiciones).
3. `iluminacion_clima` — Hora del día (6 presets), nubes, niebla, lluvia, viento y luces.
4. `personajes_movimiento` — Desplazamiento y colocación espacial de personajes.
5. `animacion_corporal` — Acciones del catálogo de 45 animaciones urbanas.
6. `expresiones_faciales` — Mezcla de 17 expresiones + microexpresiones.
7. `mirada` — 8 modos de dirección de mirada (ojos, cabeza y torso independientes).
8. `fatiga` — Nivel `0–100%` y 12 parámetros fisiológicos continuos.
9. `interacciones` — 16 interacciones sincronizadas entre dos personajes con contacto IK.
10. `dialogos` — Intervenciones de diálogo y subtítulos.
11. `narracion` — Pista de voz en off / documental.
12. `musica` — Pista musical.
13. `ambiente` — Sonido ambiental urbano/interior.
14. `efectos_sonido` — Efectos puntuales (SFX) y audio de TV.
15. `percepcion_alterada` — Efectos ópticos/subjetivos **exclusivos de cámara POV**.

### Continuidad persistente entre escenas
Los personajes del elenco (`project.characters`) se propagan secuencialmente a través de los `sceneOverrides` de cada bloque de escena hasta la escena activa. Esto garantiza que la fatiga, vestuario, postura o estado emocional acumulados en escenas anteriores persistan de forma coherente al avanzar en producciones de 4 a 10 minutos.

---

## 2. Sistema de Diálogo y Doble Modo Explícito de Lip-Sync

Implementado en `src/narrative/dialogueAndLipSync.ts` con 6 canales independientes (`narracion`, `dialogo_1`, `dialogo_2`, `ambiente`, `musica`, `efectos`):

- **Modo 1 (`visemas_fonemas`):** Sincronización guiada por tiempos explícitos de fonemas/visemas (`VisemeCuePoint[]`) con apertura mandibular, redondeo labial, elevación lingual y pausas.
- **Modo 2 (`amplitud_aproximada`):** Sincronización derivada de la envolvente de volumen a 20 Hz (`amplitudeEnvelope20Hz`). La interfaz muestra explícitamente la etiqueta **`Aproximada (amplitud)`** y aclara que **no equivale a alineación fonética exacta**.
- **Reacciones del oyente:** Cuando un personaje figura como `interlocutorId` durante un clip activo, su rig aplica automáticamente atención visual, micro-asentimientos (`listenerNodOffset`) y reacción emocional coherente.
- **Audio sintético legal para Demos:** `synthesizeDemoDialogueWav` genera en memoria archivos PCM RIFF/WAVE formánticos sincronizados a los visemas para probar `DEMO A` sin dependencias externas ni derechos de autor.

---

## 3. Dirección Cinematográfica (17 Cámaras) y Percepción Alterada Segura

`DIRECTOR_CAMERA_PRESETS` provee 17 encuadres listos para dirección:
`plano_general`, `plano_entero`, `plano_americano`, `plano_medio`, `primer_plano`, `primerisimo_primer_plano`, `plano_detalle`, `sobre_hombro`, `plano_contraplano`, `camara_subjetiva_pov`, `travelling_lateral`, `dolly_in`, `dolly_out`, `paneo_lento`, `camara_aerea_ciudad`, `camara_en_mano_sutil`, `camara_estatica_contemplativa`.

### Regla estricta de Percepción Alterada (Seguridad Visual y Alcance POV)
- `evaluateAlteredPerception(state, isSubjectivePov, timeSec)` emplea exclusivamente modulaciones suaves de baja frecuencia (`< 0.4 Hz`), **eliminando cualquier parpadeo rápido o estroboscópico**.
- Cuando `onlyOnSubjectivePov === true` (activado por defecto), toda distorsión óptica (desenfoque, doble visión, desaturación, viñeta, deriva manual, atenuación de atención) **y toda ilusión geométrica** (`SubjectiveAmbiguousSilhouette` y desplazamiento del marco en `pasillo_oscuro`) se evalúan a **cero / invisible** en cualquier cámara externa objetiva.

---

## 4. Exportación de Video Segmentada y Códecs Honestos

Implementada en `src/video/narrativeExporter.ts`:
- Soporta relación de aspecto `16:9` y `9:16`, resoluciones `720p` (`1280×720` / `720×1280`) y `1080p` (`1920×1080` / `1080×1920`), y tasas `24 FPS` / `30 FPS`.
- Renderiza escena por escena en un canvas limpio sin controles de interfaz y guarda puntos de control (`NarrativeExportCheckpoint`) en `localStorage` para reanudar exportaciones largas o cancelar limpiamente.
- **Honestidad de contenedor/códec:** Detecta mediante `MediaRecorder.isTypeSupported(...)` si el navegador soporta `video/mp4` (H.264/AAC) real; de lo contrario, exporta honestamente en `.webm` (VP9/VP8 + Opus) y proporciona el comando exacto de conversión `ffmpeg` a MP4 H.264/AAC (`buildFfmpegConversionHint`). **Nunca renombra un archivo WebM como `.mp4`.**

---

## 5. Optimización para iPhone 11 (4 Perfiles de Rendimiento)

Definidos en `URBAN_PERFORMANCE_PROFILES`:
- `mobile_preview` (**iPhone 11**): `maxPixelRatio: 1.25`, `shadowMapSize: 512`, `maxActiveCrowd: 14`, `maxActiveVehicles: 8`, `antialias: false`.
- `balanced`: `maxPixelRatio: 1.75`, `shadowMapSize: 1024`, `maxActiveCrowd: 24`, `maxActiveVehicles: 14`.
- `cinematic_high`: `maxPixelRatio: 2.0`, `shadowMapSize: 2048`, `maxActiveCrowd: 36`, `maxActiveVehicles: 20`.
- `offline_render`: `maxPixelRatio: 2.0`, `shadowMapSize: 2048`, `maxActiveCrowd: 42`, `maxActiveVehicles: 24`.

Además, al activar la sección **Narrativa**, `App.tsx` desmonta `PedroViewport` para liberar la totalidad de la memoria WebGL de las otras secciones antes de montar `UrbanNarrativeViewport`, y dentro del motor narrativo solo se mantiene un escenario pesado activo simultáneamente.
