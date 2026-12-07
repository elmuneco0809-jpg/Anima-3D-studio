# Registro de Cambios — vizualisador 3D (Pedro Unified Studio)

## Human Presence 2.1 — Integración facial y actuación natural (diciembre de 2026)

- **Boca integrada a la malla facial** (`humanFaceMesh.ts`): una sola malla de cabeza con parche radial de boca, rendija labial real, labios esculpidos en la piel, bolsa bucal cerrada y 13 morphs con normales. Se eliminan las piezas superpuestas que hacían «flotar» la boca. La mandíbula (morph sobre la bisagra ATM) mueve barbilla, dientes inferiores y lengua en el mismo ángulo.
- **Solver facial** (`humanFaceSolver.ts`): expresiones coordinadas (cejas, párpados, mejillas, comisuras y mandíbula) y visemas con coarticulación; MBP siempre cierra aunque la emoción abra la boca.
- **Ojos naturales**: párpados esferoidales (sin esclerótica asomando al sonreír y sin ojos de calcomanía «^ ^»), parpadeo irregular determinista, sacadas, desvío al pensar, mirada a objetivos 3D y acoplamiento párpado-ojo. El cabello ya no tapa las cejas: la línea de nacimiento se conforma a la piel real.
- **Caja envolvente de la cabeza corregida**: three.js sumaba los morphs y la inflaba 6 cm.
- **Human Performance 2.1** (`humanConversationBody.ts`): temperamentos, peso, respiración, gestos ligados al habla, escucha activa y 13 acciones de manos y cuerpo, entre ellas la nueva «tomar manija». IK analítica exacta de dos huesos y objetivos de mano anclados al torso o al marco raíz. Balanceo de brazos al caminar cuando las manos están libres.
- **Nueva producción «Plática antes de entrar»** (Filmoteca y `?production=platica_entrada`): Elena y Daniel, 51 s, 12 líneas con voz 2.0 sin solapes, 19 planos (primeros planos, reacciones, sobre el hombro, manos y general), set exterior cálido con banca, puerta que se abre e interior. Exportación de video con audio.
- **Motor de cine genérico**: escenario seleccionable en el viewport (`environment`), LOD de personajes, teléfono en la mano, estado del set (puerta), SFX propios por proyecto anclados a la duración real del diálogo y variantes del workspace por configuración.
- **QA visual**: `scripts/bodyQa/` (hoja de cuerpo entero) y nuevos parámetros en `scripts/faceQa/` (`tint`, `hide`, `lod`).
- **Pruebas**: 26 nuevas (rostro 14, cuerpo 7, producción 5), 362/362 aprobadas; `tsc` y `vite build` correctos. Informe: `docs/human_presence_2_1/INFORME_HUMAN_PRESENCE_2_1.md`.

## Voice Engine 2.0 — Human Voice Evolution (diciembre de 2026)

- **Proyecto renombrado a «vizualisador 3D»** (carpeta raíz, `package.json`, `metadata.json`, título del documento). La marca interna Pedro Unified Studio se mantiene en la interfaz.
- **Nuevo motor `formant_es_mx_v2`** (`src/audio/voiceEngine2/`): fuente glotal LF por Rd, coarticulación continua, tracto Klatt en cascada con par nasal y corrección de polos superiores, fricción paralela calibrada, prosodia ES-MX (Sp_ToBI: L+>H*, circunflejo, sí/no L* H%, qu-, continuación, suspensión, vocativo), habla conectada (sinalefa, asimilación nasal, espirantización), números en letras, énfasis `*palabra*` y etiquetas `[risa]`, `[suspiro]`, `[duda]`.
- **15 emociones de actuación** (Neutralidad, Alegría, Tristeza, Enojo, Miedo, Nerviosismo, Vergüenza, Sorpresa, Afecto, Sarcasmo, Humor, Cansancio, Alivio, Susurros y Gritos) con niveles sutil, moderada e intensa (`emotionIntensity`). Cinco emociones nuevas en el dominio `acting`; los conteos humano (9) y criatura (7) no cambian.
- **Identidades vocales propias** para Pedro, Elena, Daniel, Mateo, Bruno y los narradores. Las criaturas, robots y entidades siguen en el motor 1.1; los motores 1.0 y 1.1 se conservan intactos.
- **Voice Studio**: motor 2.0 por defecto, grupo «Actuación Voz 2.0 (15)», selector de nivel y pestaña **Laboratorio A/B/C** (A 1.0, B 1.1, C 2.0) con reproducción y descarga WAV de cada versión, lotes de frases obligatorias, emociones, identidades y conversación.
- **Dialogue Engine**: `voiceEngine` y `emotionIntensity` opcionales por guion y por turno (los guiones históricos siguen en 1.1). Los subtítulos eliminan todas las etiquetas `[...]` y los `*énfasis*`. Dialogue Studio incluye un selector de motor por guion y El último golpe ofrece 2.0 por línea.
- **Demo «Voz Viva»** (Filmoteca y `?production=voz_viva`): Elena y Daniel, 41,6 s, sin solapes, con cámara dirigida por quien habla y exportación de video con audio.
- **Documentación**: `docs/audio/VOICE_ENGINE_2_0_INFORME.md` (investigación, arquitectura, resultados y limitaciones), 73 muestras WAV A/B/C con su índice, métricas y espectrogramas, y video y mezcla de la demo en `docs/audio/voice_engine_2/`. Script reproducible: `scripts/voiceEngine2Samples.ts`.
- **Pruebas**: 11 nuevas (`voiceEngine2.test.ts`), 336/336 aprobadas; `tsc` y `vite build` correctos.

---

# Registro de Cambios — Unified Studio 1.0

Fecha: diciembre de 2026

## Resumen de cambios

### Arquitectura y Navegación
- Sustituida la barra principal de 18 pestañas por 5 áreas coherentes (`Inicio | Recursos | Taller | Estudio | Exportar`) mediante `src/app/navigation.ts` y `src/ui/UnifiedNavShell.tsx`.
- Preservadas las 18 secciones originales y el soporte de deep links (`?section=...`, `?scenario=...`, `?prod=...`, `?renderMode=1`, `?capture=1`).
- Creado almacenamiento unificado aislado (`pedro_unified_studio:prefs:v1` y `pedro_unified_studio:projects:v1`) sin sobrescribir ni borrar claves heredadas.

### Sistema Visual y Ergonomía Móvil
- Configurado tema oscuro cinematográfico por defecto + tema claro seleccionable usando Tailwind CSS v4 (`@custom-variant dark`) y tokens CSS semánticos en `src/index.css`.
- Implementada barra inferior táctil de 5 botones (`min-h-[48px]`, respeto a `env(safe-area-inset-*)`, cero desplazamiento horizontal) para iPhone 11 y dispositivos móviles.
- Actualizado `CollapsibleDockShell.tsx`, `UrbanNarrativeDock.tsx`, `MicroWorldDock.tsx` y `AnimaSubtitleStudio.tsx` con márgenes seguros sobre la barra móvil y soporte de 4 estados (`Cerrado | Compacto | Intermedio | Expandido`) con gestos táctiles aislados del lienzo Three.js.

### Nuevos Módulos Unificados
- **Inicio (`src/workspaces/InicioWorkspace.tsx`)**: pantalla de entrada con continuidad del último espacio, gestor de proyectos (crear, abrir, renombrar, duplicar, exportar JSON, eliminar con confirmación, recuperación heredada), demostraciones cinematográficas (*Hormiga*, *La ciudad que nunca duerme*, *Imperio Romano*), favoritos e importación rápida.
- **Recursos (`src/workspaces/RecursosWorkspace.tsx` + `resourceCatalogIndex.ts`)**: biblioteca visual centralizada de 8 categorías indexada directamente sobre los catálogos reales en `assets/`, con miniaturas SVG generadas bajo demanda y en caché (cero contextos WebGL extra).
- **Taller (`src/workspaces/TallerWorkspace.tsx`)**: barra contextual filtrada por tipo de recurso para evitar herramientas incompatibles.
- **Estudio (`src/workspaces/EstudioWorkspace.tsx`)**: selector unificado de motores (`Video Studio`, `Narrativa Urbana`, `Micro Mundo`, `Historia`, `Subtítulos`), subpestañas de producción y Centro de Audio rápido.
- **Inspector Universal (`src/ui/UniversalInspector.tsx`)**: bloques plegables contextuales (`Transformación`, `Apariencia`, `Animación`, `Actuación`, `Comportamiento`, `Opciones avanzadas`).
- **Exportar y Diagnóstico (`src/workspaces/ExportarWorkspace.tsx`)**: perfil *LISTO PARA PUBLICAR*, las 8 categorías de salida, captura real PNG del lienzo activo y panel de diagnóstico basado únicamente en métricas reales del navegador.
- **Capa de Adaptadores (`src/engines/engineAdapters.ts`)**: contrato unificado y verificación honesta de compatibilidad entre motores con política estricta de máximo 1 contexto WebGL montado a la vez.
