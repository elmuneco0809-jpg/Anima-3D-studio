# vizualisador 3D

Estudio 3D interactivo (React 19 + Three.js + Vite) con personajes, Filmoteca, estudios de audio,
diálogo con lip-sync y exportación audiovisual. Incluye **Voice Engine 2.0 — Human Voice Evolution**:
síntesis de voz humana local y offline (ES-MX), sin servicios de pago ni voces del navegador.

## Ejecutar en local

**Requisitos:** Node.js (o Bun)

1. Instalar dependencias: `npm install` (o `bun install`)
2. Opcional: definir `GEMINI_API_KEY` en `.env.local` (solo para las funciones que usan Gemini; las voces no lo necesitan)
3. Iniciar: `npm run dev`

Verificación: `npx tsc --noEmit` · pruebas: `npx tsx --test $(find src assets -name "*.test.ts")` · build: `npm run build`

## Voice Engine 2.0

- Motor: `src/audio/voiceEngine2/` (fuente glotal LF por Rd, filtro Klatt en cascada, prosodia Sp_ToBI ES-MX,
  15 emociones con niveles sutil/moderada/intensa, identidades Pedro/Elena/Daniel/Mateo/Bruno).
  Proveedor `formant_es_mx_v2`; las voces 1.0 y 1.1 siguen disponibles y las criaturas/robots usan 1.1.
- Voice Studio → pestaña **Laboratorio A/B/C · Voz 2.0** (A = 1.0, B = 1.1, C = 2.0): reproducir y descargar WAV.
- Demo audiovisual Elena + Daniel: Filmoteca → «Voz Viva», o `?production=voz_viva`.
- Informe técnico y de investigación: `docs/audio/VOICE_ENGINE_2_0_INFORME.md`
- Muestras WAV, análisis y demo exportada: `docs/audio/voice_engine_2/`
  (regenerar muestras: `npx tsx scripts/voiceEngine2Samples.ts`)
