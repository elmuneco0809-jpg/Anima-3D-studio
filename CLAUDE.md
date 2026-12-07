# CLAUDE.md — vizualisador 3D (Pedro Unified Studio)

## Misión actual
HUMAN PRESENCE 2.2 — SEMIRREALISTA (decisión del usuario, dic 2026): Elena y Daniel «más realistas» en estilo
**semirrealista animado** (película animada moderna: proporciones humanas, piel suave sin facetas, ojos/cejas de
tamaño natural, pelo con mechones, manos y cuello creíbles). **Calidad alta en PC/export + LOD ligero automático en
iPhone.** Animaciones prioritarias: caminar con peso, cuerpo en conversación, cara al hablar, manos y dedos
(**en un agarre cada dedo cumple su función**: cierra hasta tocar el objeto). Fotorrealismo NO (no viable procedural).
Misión previa completada: HP2.1 (rostro integrado, capa corporal, «Plática antes de entrar»). Antes: Voice Engine 2.0.
Referencias visuales del usuario: `docs/human_presence_2_1/referencias/`.
Progreso, hallazgos y pendientes: **DEVELOPMENT_PROGRESS.md** (leer primero tras compactación).

## Reglas del proyecto
- No rediseñar la app. No tocar sin necesidad: Music Studio, Creature Performance, escenarios,
  Filmoteca, anatomía, biblioteca, exportador universal (HP2.1 SÍ modifica rostro, personajes y animación humana).
- Conservar Voice Engine 1.0 (`formant_es_mx_v1`) y 1.1 (`formant_es_mx`) intactos (respaldo/histórico).
- Voces de criaturas/robots/entidades conservan su carácter artificial (siguen en 1.1).
- Conservar: Dialogue Engine/Scheduler (duración real, sin solapes), lip-sync (visemas),
  subtítulos, Audio Mixer, Universal Export, WAV, persistencia de videos.
- Sin servicios de pago ni dependencia de voces del navegador. Local, offline, apto iPhone Safari.
- Audio a 24 kHz (`VOICE_SAMPLE_RATE`), síntesis síncrona (la cadena de diálogo es síncrona).
- No inventar resultados de pruebas. Documentar limitaciones con honestidad.
- Entrega final: ZIP con carpeta raíz `vizualisador 3D`.
- HP2.2 sustituye la regla «low poly» de HP2.1: ahora semirrealista animado (no fotorrealismo), con LOD para móvil.
  Conservar identidad (Elena: coleta alta, pecas, chaqueta morada; Daniel: pelo despeinado, camisa verde). Corregir de raíz (arquitectura), no con trucos visuales.
  No centrarse en combate, criaturas ni física pesada. No simular correcciones ni ocultar defectos.

## Regla de reutilización (usuario, dic 2026)
- TODA mejora de humanos/animación vive en sistemas compartidos (fábrica de humanos, Human Studio, motor de
  locomoción, perfil/presets, escultor). Las producciones solo consumen helpers; la mejora es el camino POR DEFECTO.
- Claves: `humanGeometry.ts` (`HEAD_FACE_LAYOUT`, `headMouthY`, `headNeckColumn`, `makeHeadSculptor`),
  `humanPlantedGait.ts` (`plantedGaitFromRootPath/FromTime/SegmentFields`), `humanSpeechGestures.ts`,
  `humanConversationBody.ts`, `humanFaceFeaturePresets.ts` + `HumanFaceFeatureEditor.tsx`,
  `HumanComputedProportions.eyeY/headCenterY` (encuadres/miradas).

## Comandos
- Instalar: `bun install`
- TypeScript: `./node_modules/.bin/tsc --noEmit` (~3 s)
- Tests: `./node_modules/.bin/tsx --test <archivos .test.ts>` (todos: `$(find src assets -name "*.test.ts")`)
- Build: `./node_modules/.bin/vite build`
- Línea base: 381/381 tests OK (dic-06, HP2.2), tsc OK.
- Muestras WAV: `./node_modules/.bin/tsx scripts/voiceEngine2Samples.ts` → `docs/audio/voice_engine_2/samples/`.

## Archivos clave (Human Presence 2.1)
- Rostro: `src/humanStudio/humanFaceMesh.ts`, `humanFaceSolver.ts`, `humanFacePerformance.ts`, `humanHairBuilder.ts`.
- Cuerpo: `src/humanStudio/humanConversationBody.ts` (acciones, IK exacta, `anchor` torso/root, `handTargets`).
- Producción: `src/cinema/platicaEntrada/` (set + producción) · workspace `variant="platica_entrada"` (`VARIANT_META`).
- QA visual: `scripts/faceQa/`, `scripts/bodyQa/` (vite dev → `/scripts/<qa>/index.html?char=...`).
- Informe: `docs/human_presence_2_1/INFORME_HUMAN_PRESENCE_2_1.md`.

## Archivos clave (Voice Engine 2.0)
- Núcleo: `src/audio/voiceEngine2/` (lfGlottal, phonology, performance, planner, renderer, labContent, index).
- Integración: `src/audio/voiceEngine.ts` (provider `formant_es_mx_v2`, `isVoiceV2HumanProfile`, emociones `acting`).
- Diálogo: `dialogueEngine.ts` (`voiceEngine?`/`emotionIntensity?` por turno/guion), `dialogueScheduler.ts` (`cleanDialogueDisplayText`).
- UI: `VoiceStudioWorkspace.tsx`, `VoiceLabABCPanel.tsx`, `DialogueStudioWorkspace.tsx`.
- Demo: `src/cinema/vozViva/vozVivaProduction.ts` + `Frecuencia404Workspace` (`variant="voz_viva"`).
- Informe: `docs/audio/VOICE_ENGINE_2_0_INFORME.md`.

## Eficiencia de contexto
- Leer solo secciones relevantes (grep -n + sed -n rangos). No releer archivos completos.
- Limitar salidas (`| tail`, `| head`). Registrar hallazgos en DEVELOPMENT_PROGRESS.md.
