# ARCHITECTURE.md — vizualisador 3D (Pedro Unified Studio)

Stack: React 19 · Vite 8 (rolldown) · Three.js r187 · TypeScript · pruebas `node:test` vía `tsx`.
App 100 % cliente (sin backend), offline, objetivo móvil iPhone 11 Safari.

## Shell y navegación
- `src/App.tsx` (≈7650 l.): estado global de la app, 5 áreas y apertura de workspaces pesados.
  Workspaces cinematográficos hoy = booleanos independientes (`planetStudioActive`, `actionCinemaActive`,
  `frecuencia404Active` + `frecuencia404Variant` ('frecuencia_404'|'voz_viva'|'platica_entrada'),
  `algoAprendiendoActive`, `ultimoTrenActive`, `saltoMiradorActive`, `filmotecaActive`, `audioStudioActive`,
  `voiceStudioActive`, `musicStudioActive`), inicializados desde parámetros de URL (≈l. 5251–5370);
  manejadores `handleOpen*` / `handleSelectArea` (≈l. 5468–5640). INF3.0 los migra a un controlador único.
- `src/app/navigation.ts`: tipos `StudioAreaId` ('inicio'|'recursos'|'taller'|'estudio'|'exportar'),
  `StudioExperienceMode` ('simple'|'pro'), `SmartPanelState`, `StudioEngineId`, `TallerToolId`.
- `src/app/studioStore.ts`: almacén de estado del estudio.
- `src/ui/UnifiedNavShell.tsx`, `SmartPanel.tsx`, `UniversalInspector.tsx`, `viewportComfort.ts`.
- `src/workspaces/`: `InicioWorkspace`, `RecursosWorkspace` (+`resourceCatalogIndex`), `TallerWorkspace`,
  `EstudioWorkspace`, `ExportarWorkspace` (≈835 l.).
- `src/components/PedroViewport.tsx` (≈10650 l.): visor 3D principal (escenas, criaturas, anatomía).

## Exportación (Universal Export Engine 2.0) — `src/export/`
- `universalExportEngine.ts` (≈2130 l.): `withTimeoutAndAbort` (l.60), `selectBestMediaRecorderCodec`,
  `detectUniversalExportCapabilities` (l.285), `exportUniversalVideo` (l.1487, WebCodecs → MP4/WebM o
  MediaRecorder), `buildAutoExportSegments` (l.1877), `createLiveCanvasRecorderSession` (l.1948).
- `universalExportTypes.ts`: tipos y presets `rapido` / `equilibrado` / `cinematografico`.
- `isoMp4Muxer.ts` (MP4 H.264+AAC; `ensureAvccFormat` + `isWellFormedAvcc`), `ebmlWebmMuxer.ts` (WebM
  VP8/VP9+Opus). Ambos aceptan `data: Uint8Array | Blob` y ensamblan el archivo por trozos, sin copias (INF3.0 #5).
- `packetSpool.ts` (INF3.0): paquetes comprimidos → bloques `Blob` de 4 MB durante la codificación; refs
  {bloque, desplazamiento, tamaño}; `dispose()` en `finally` de `runWebCodecsExport`.
- `exportAudioPolicy.ts` (INF3.0): `evaluateExportAudioPolicy` (`requireAudio` / `allowSilentExport`) →
  AUDIO_REQUIRED / AUDIO_DECODE_FAILED; `segmentFrameCount`/`countSegmentFrames` en el motor (total de cuadros).
- `universalExportManager.ts` (INF3.0): Universal Export Manager — trabajos (`run`, `begin`, `progress`,
  `cancel` con motivo, `complete` = archivo no vacío), historial en localStorage `pedro_export_jobs_v1`, recarga →
  «interrumpido». `useExportManager.ts` (hooks), `ExportJobsPanel.tsx` (Centro de Exportación + indicador global).
  Dueños: los 5 workspaces cinematográficos, `videoStudio`, `subtitleStudio`, `urbanNarrative`
  (`SECTION_EXPORT_OWNERS` en `src/app/workspaceController.ts` para los de sección).
- `videoValidator.ts` (≈1290 l.): validación estricta del archivo resultante (Hotfix 01.4.1).
- `exportPersistence.ts` (≈780 l.): IndexedDB `pedro_unified_studio_exports_v1`; guardar/listar/borrar,
  `requestVideoDownload`, `shareExportedVideo`.
- `UniversalExportResultPanel.tsx`: panel de resultado.
- `src/video/`: `videoRecorder.ts` (Video Studio; `decodeAudioBlobToMasterMix` l.108), `videoCompositor.ts`,
  `videoTimeline.ts`, `narrativeExporter.ts`, `proceduralSoundtrack.ts`.

## Audio y voz — `src/audio/`
- `voiceEngine.ts`: proveedores `formant_es_mx_v1` (1.0), `formant_es_mx` (1.1), `formant_es_mx_v2` (2.0);
  `isVoiceV2HumanProfile`, emociones `acting`. Audio a 24 kHz (`VOICE_SAMPLE_RATE`).
- `voiceEngine2/`: lfGlottal, phonology, performance, planner, renderer, labContent, index.
- `dialogueEngine.ts` (turnos, `voiceEngine?`/`emotionIntensity?`), `dialogueScheduler.ts` (duración real, sin
  solapes, `cleanDialogueDisplayText`), `audioMixer.ts`, `musicEngine.ts`, `soundEngine.ts`, `audioLibrary.ts`.
- UI: `AudioStudioWorkspace`, `VoiceStudioWorkspace` (+`VoiceLabABCPanel`), `MusicStudioWorkspace`,
  `DialogueStudioWorkspace`, `SoundFxStudioWorkspace`, `AudioMixerWorkspace`.
- Informe: `docs/audio/VOICE_ENGINE_2_0_INFORME.md`.

## Cine / producciones — `src/cinema/`
- `audioStudioDemo/Frecuencia404Workspace.tsx` (≈1100 l.): workspace compartido por las variantes
  Frecuencia 404, Voz Viva (`vozViva/vozVivaProduction.ts`) y Plática antes de entrar
  (`platicaEntrada/platicaEntradaProduction.ts`, `entradaCalidaSet.ts`); `VARIANT_META`; exportador ANIMA.
  `Frecuencia404Viewport.tsx`, `frecuencia404Timeline.ts`.
- Otras: `algoAprendiendo/`, `ultimoTren/`, `saltoMirador/`, `elUltimoGolpe/`, `horror/`.
- `FilmotecaWorkspace.tsx` + `filmotecaCatalog.ts`; `productionValidator.ts`; `combatEngine.ts`, `effectsEngine.ts`.

## Humanos (Human Studio / fábrica de humanos) — `src/humanStudio/`
- Constructor: `StylizedHumanBuilder.ts` (`buildStylizedHumanRig`, LOD 0–2).
- Cabeza/rostro: `humanGeometry.ts` (escultor compartido `makeHeadSculptor`, `HEAD_FACE_LAYOUT`, `headMouthY`,
  `headNeckColumn`, `HEAD_EYE_SOCKET_U`), `humanFaceMesh.ts`, `humanFaceSolver.ts`, `humanFacePerformance.ts`.
- Pelo/manos: `humanHairBuilder.ts`, `humanGroomBuilder.ts` (sigue al escultor), `humanHandBuilder.ts`.
- Perfil: `humanTypes.ts`, `humanPresets.ts` (`computeStylizedHumanProportions` → `eyeY`, `headCenterY`),
  `humanFaceFeaturePresets.ts` + `HumanFaceFeatureEditor.tsx` (editor tipo Sims), `humanStorage.ts`.
- Animación: `humanAnimationEngine.ts`, `humanPlantedGait.ts` (marcha plantada, `blendGaitIntoPose`),
  `humanConversationBody.ts` (acciones, IK, `handTargets`), `humanSpeechGestures.ts`, `humanIK.ts`,
  `humanGlbAnimationBaker.ts` (GLB). UI: `HumanStudioWorkspace.tsx`, `HumanStudioViewport.tsx`,
  `HumanTimelineEditorPanel.tsx`.
- `src/locomotion/`: `HumanLocomotionSolver`, `TwoBoneIK`, `LocomotionConfig`, laboratorio.
- Informes: `docs/human_presence_2_1/INFORME_HUMAN_PRESENCE_2_1.md`, `docs/human_presence_2_2/`.

## Otros sistemas
- `src/subtitles/` (ANIMA Subtitle Studio: parsers, director, renderer, exporter — trabajo del gestor; A-03:
  `subtitleAudioRequiredError` + `allowSilentExport`).
- `src/projects/projectManager.ts`, `src/engines/engineAdapters.ts`, `src/sceneEditor/`, `src/planetStudio/`,
  criaturas (`creatures`, `aquatic`, `arthropods`, `herps`, `flight`, `anatomy`, `physics`).

## QA y herramientas
- `scripts/faceQa/`, `scripts/bodyQa/` (vite dev → `/scripts/<qa>/index.html?char=...`).
- `scripts/voiceEngine2Samples.ts`.

## Compatibilidad
- ANIMA 3D Studio: `docs/ANIMA_3D_COMPATIBILIDAD.md`.
- GitHub Pages: build con `--base ./`; las rutas de recursos deben usar `import.meta.env.BASE_URL` (ver KI #12).
- Navegadores: WebCodecs (Chrome/Edge/Safari 16.4+ parcial) con respaldo MediaRecorder.

## Navegación y producciones (INF3.0)
- `src/app/workspaceController.ts`: estado `{active, retained}` de los 10 workspaces pesados; retención durante la
  exportación; `planWorkspaceSwitch`; `SECTION_EXPORT_OWNERS`. `src/ui/RetainedWorkspaceSlot.tsx`.
- `src/cinema/productionDescriptors.ts`: descriptor por producción (título, revisión, motores, set, reparto,
  prefijo, audio obligatorio). Lo leen el workspace F404, `animaProductionBundle.ts`, los trabajos de exportación
  (`projectId` = id del descriptor) y la Filmoteca (`filmotecaCatalog.ts`: `resolveFilmotecaEntry`,
  `filmotecaExportStatus`).
- `src/utils/publicAssetUrl.ts`: rutas de `public/` compatibles con GitHub Pages (`BASE_URL`).
- QA de navegador: `scripts/navQa/*.cjs` (navegación/cancelación), `scripts/exportQa/realExport.cjs` (exportación
  real + descarga), `scripts/exportQa/subtitleAudio.cjs` (Subtitle Studio con/sin fallo de audio).
