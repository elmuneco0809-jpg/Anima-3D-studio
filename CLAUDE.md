# CLAUDE.md — vizualisador 3D (Pedro Unified Studio)

> Instrucciones permanentes. Responder siempre en español.

## Procedimiento obligatorio de recuperación (nueva sesión o tras compactación)
1. Leer este archivo (CLAUDE.md).
2. Leer **SESSION_HANDOFF.md** (estado exacto, siguiente paso).
3. Leer **DEVELOPMENT_PROGRESS.md** (bloque «Estado actual» al inicio; el historial debajo solo si hace falta).
4. `git status` y `git log --oneline -5` en la raíz del proyecto.
5. Leer **KNOWN_ISSUES.md**.
6. Continuar desde el último punto registrado, verificando que la documentación coincide con el código
   (grep de los símbolos citados). Si no coincide, manda el código y se corrige la documentación.
Referencias: **ARCHITECTURE.md** (motores, archivos clave), **ROADMAP.md**, **CHANGELOG.md**.

## Compact Instructions (prioridad al compactar)
Conservar, en este orden: 1) misión actual y su alcance; 2) restricciones del usuario (abajo); 3) estado del
desarrollo y % estimado; 4) archivos modificados en la etapa en curso; 5) errores críticos abiertos;
6) decisiones de arquitectura; 7) resultados reales de pruebas (números, no impresiones); 8) siguiente tarea
EXACTA (archivo, función, línea aproximada). Antes de compactar: actualizar SESSION_HANDOFF.md y el bloque de
estado de DEVELOPMENT_PROGRESS.md, y hacer commit.

## Protocolo de memoria persistente (Persistent Development Memory 1.0)
- Guardar progresivamente después de cada etapa (no al final).
- Antes de un cambio importante: anotar objetivo + archivos afectados en DEVELOPMENT_PROGRESS.md y crear punto de
  recuperación git (commit).
- Después de cada cambio: registrarlo, correr pruebas, anotar resultados REALES, actualizar pendientes
  (DEVELOPMENT_PROGRESS.md, KNOWN_ISSUES.md si aplica, CHANGELOG.md al cerrar una etapa).
- Commits pequeños y descriptivos solo tras etapas verificadas (tsc + pruebas relevantes).
- La documentación vive dentro del proyecto y viaja en el ZIP. El protocolo no crea UI ni toca motores.
- Nunca guardar credenciales, contraseñas ni claves API en documentos ni en el repositorio.
- No eliminar cambios pendientes del usuario. No sobrescribir versiones funcionales sin punto de recuperación.

## Misión actual
**ARCHIVO INSÓLITO 04/07 (dic-08, pedido del usuario):** short 9:16 «¿Sabías que puedes sentarte en una puta silla?»
con el audio maestro `public/productions/silla/sentarte_en_una_puta_silla.mp3` (36.284 s, NUNCA se corta ni se
acelera), música propia (Music Engine 2.0, 15 %), SFX propios, Daniel + científicos, biomecánica correcta, colisiones
(muebles, pies, pelvis/espalda, manos, cámara), rostro (sin lip-sync del narrador), timeline ANIMA con todas las
pistas (preview = export), subtítulos blanco+amarillo por palabra (transcripción ASR real), export 1080×1920 30 fps MP4 H.264+AAC
(respaldo 720p), música aparte, proyecto editable, ZIP «vizualisador 3D», informe técnico. Código:
`src/cinema/sillaProduction/`, `src/editor/`, `src/humanStudio/humanGestureLibrary.ts`, `src/cinema/shared/`.
v2 (pedido «que el video vaya acorde al audio»): ASR offline APROBADO por el usuario («Instálalo») e instalado
(faster-whisper + Whisper small CT2 int8 en el scratchpad; la transcripción vive en `sillaTranscript.ts`); la imagen se
re-dirigió según la narración (utilería en `src/cinema/shared/storyProps.ts`, subtítulos `wordSubtitles.ts`).

### Misión previa (HBD 4.1)
**HUMAN BODY DIVERSITY 4.1 (dic 2026, pedido del usuario):** cuerpos low poly estilizados semirrealistas, variados y
armónicos (NO hiperrealismo, NO globos, NO solo inflar abdomen/pecho, NO distinguir sexos solo por el busto).
Entregables: sistema corporal mejorado; bases `male_body_base_v3`/`female_body_base_v3`; grasa por sexo/edad (H:
abdomen, cintura, pecho, cuello, espalda baja, cara · M: pecho, caderas, glúteos, muslos, abdomen bajo, brazos, cara);
dimorfismo estructural; parámetros por categoría (proporciones · composición: grasa, músculo, definición, suavidad,
robustez · forma local); presets por sexo (mujer_delgada … hombre_adulto_mayor, incl. gordita con curvas, curvy,
baja/alta, compacta) y por edad (nino, adolescente, adulto_joven, adulto, adulto_mayor); compatibilidad con ropa,
rig y animaciones (sentarse, caminar, correr, gestos, objetos); galería de validación (frente/perfil/3⁄4/espalda);
informe técnico y limitaciones. Incluye el pedido previo: abdominales y separaciones según % de grasa, músculos que
crecen (deltoides, bíceps, tríceps, cuádriceps, femorales, glúteos, gemelos), panza natural.

### Misión previa (HP2.3)
**HUMAN PRESENCE 2.3 (dic 2026, pedido del usuario tras INF3.0):** (1) quitar los peinados feos (mechones de picos)
y dejar una biblioteca completa de peinados con el sistema «groomed»; (2) rostros variados por edad y forma (niños
reales: cráneo grande, rasgos bajos, ojos grandes, nariz pequeña; adolescentes; mayores); (3) cuerpos más humanos
(brazos, piernas, manos, articulaciones); (4) ropa atlética + carrera reutilizables; (5) video corto: Elena atlética,
conversación sencilla con Daniel y se va corriendo por la banqueta. Todo en la fábrica compartida.
**Siguiente pedido (usuario, tras lo anterior):** variedad corporal realista en la fábrica: sobrepeso/obesidad
(torso más grande), proporciones torso↔piernas (torso grande/piernas cortas y al revés), glúteos más grandes o
atléticos, pechos femeninos de varios tamaños con física (rebote secundario). Hacerlo DESPUÉS de cerrar (1)–(5).
Arquitectura acordada para esa fase (idea del usuario): **cuerpo base anatómico completo con ropa interior + prendas
como capas** generadas desde la forma del cuerpo (holgura por prenda, máscaras que ocultan el cuerpo tapado para
rendimiento móvil, cambio de ropa sin reconstruir el cuerpo). Precedente: `hugRings` (leggings) en humanLimbAnatomy.
Regla: el cuerpo base NUNCA va desnudo — capa mínima obligatoria de ropa interior (short/bóxer + top en mujeres;
playera+short en niños), cuerpo liso tipo maniquí sin detalles íntimos; normalmente oculto bajo la ropa.
**Peso + % de grasa (pedido del usuario, hecho en #34):** `humanBodyComposition.ts` — con `body.shape.weightKg` el
músculo (masa magra/estatura²) y la grasa (masa grasa/estatura²) deciden la forma; la geometría se calibra al
volumen real. Sin peso, la forma sigue derivándose de la complexión (sin cambios para perfiles existentes).
Pedro clásico del visor: NO migrar todavía (el usuario dijo «aún no»).

### Misión anterior
INFRASTRUCTURE 3.0 (dic 2026): mantenimiento estructural — Universal Export Manager (trabajos centrales sobre
Universal Export Engine 2.0), exportación independiente de la navegación, audio obligatorio real, segmentos
recuperables (si viable), memoria, ANIMA por producción (descriptor reutilizable), Centro de Exportación,
Filmoteca 2.0, navegación coherente, móvil (iPhone 11 Safari), rutas compatibles con GitHub Pages (BASE_URL).
NO crear películas, NO rediseñar personajes/voces/música/animación, NO sacrificar funciones. 5 áreas: Inicio,
Recursos, Taller, Estudio, Exportar. Prioridad: 1 exportación+audio, 2 estabilidad/recuperación, 3 navegación,
4 móvil, 5 pruebas/optimización. Previas: HP2.2 (semirrealista), HP2.1, Voice Engine 2.0.

## Filosofía
- Corregir desde la arquitectura del sistema, no con trucos visuales temporales.
- Toda mejora es reutilizable (sistemas compartidos), nunca un parche aislado para una sola producción.
- Local, offline, sin servicios de pago obligatorios, apto iPhone Safari. Honestidad sobre limitaciones.

## Reglas del proyecto / restricciones
- No inventar resultados. No simular correcciones. No ocultar defectos graves. Documentar limitaciones.
- No rediseñar la app. No tocar sin necesidad: Music Studio, Creature Performance, escenarios, Filmoteca
  (salvo Filmoteca 2.0 de INF3.0), anatomía, biblioteca.
- Conservar Voice Engine 1.0 (`formant_es_mx_v1`) y 1.1 (`formant_es_mx`) intactos (respaldo/histórico).
  Voces de criaturas/robots/entidades conservan su carácter artificial (siguen en 1.1). No cambiar la calidad de
  Voice Engine 2.0.
- Conservar: Dialogue Engine/Scheduler (duración real, sin solapes), lip-sync (visemas), subtítulos, Audio Mixer,
  Universal Export, WAV, persistencia de videos, validaciones estrictas del Hotfix 01.4.1.
- Sin servicios de pago ni dependencia exclusiva de voces del navegador.
- Audio a 24 kHz (`VOICE_SAMPLE_RATE`), síntesis síncrona (la cadena de diálogo es síncrona).
- Exportación: nunca falsear extensión/códec; nunca afirmar guardado en Fotos/Archivos; éxito = archivo existe.
- Entrega final: ZIP con carpeta raíz `vizualisador 3D`.
- Estética humana (usuario, 2026-12-07, resuelve D-01): **semirrealista animado y LISO, como la cara** — «que no se
  vean tan low poly… sin tanto círculo… como animación 3D». Extremidades y dedos con piel continua (skinning,
  `humanLimbSkin.ts`): nada de esferas/tapas/costuras en articulaciones. LOD 2 sigue ligero (multitudes/móvil).
- Conservar identidad (Elena: coleta alta, pecas, chaqueta morada; Daniel: pelo despeinado, camisa verde).
- Piel del tronco (usuario, dic-07): modo «Maniquí (forma)» sin ropa y pezones (areola + pezón discretos) SOLO en
  adultos (`isAdultBody`: ≥ 18 años, sin rasgos infantiles); niños y adolescentes conservan SIEMPRE su ropa. Sin
  genitales. Las producciones siguen vestidas por defecto.
- No centrarse en combate, criaturas ni física pesada.

## Regla de reutilización (usuario, dic 2026)
- «todos los ajustes deben quedar siempre para poder reutilizarse y para la fábrica de humanos locomoción etc.»
- TODA mejora de humanos/animación vive en sistemas compartidos (fábrica de humanos, Human Studio, motor de
  locomoción, perfil/presets, escultor). Las producciones solo consumen helpers; la mejora es el camino POR DEFECTO.
- Claves: `humanGeometry.ts` (`HEAD_FACE_LAYOUT`, `headMouthY`, `headNeckColumn`, `makeHeadSculptor`),
  `humanPlantedGait.ts` (`plantedGaitFromRootPath/FromTime/SegmentFields`, `blendGaitIntoPose`),
  `humanSpeechGestures.ts`, `humanConversationBody.ts`, `humanFaceFeaturePresets.ts` + `HumanFaceFeatureEditor.tsx`,
  `HumanComputedProportions.eyeY/headCenterY` (encuadres/miradas).
- Lo mismo aplica a exportación/navegación (INF3.0): un gestor central, un controlador, descriptores por producción.

## Comandos (desde la raíz del proyecto)
- Instalar: `bun install`
- TypeScript: `./node_modules/.bin/tsc --noEmit -p .` (~3 s)
- Tests: `./node_modules/.bin/tsx --test $(find src assets -name "*.test.ts")`
- Build: `./node_modules/.bin/vite build` · GitHub Pages: `./node_modules/.bin/vite build --base ./`
- Línea base: 498/498 tests OK (dic-08, Archivo Insólito 04/07 v2), tsc OK.
- Muestras WAV: `./node_modules/.bin/tsx scripts/voiceEngine2Samples.ts` → `docs/audio/voice_engine_2/samples/`.

## Git
- Repo: `elmuneco0809-jpg/Vizualisador-3D` (público; renombrado por el usuario el dic-08, antes `Anima-3D-studio`;
  Pages: https://elmuneco0809-jpg.github.io/Vizualisador-3D/). Repos viejos borrados por el usuario; `ultima-defensa`
  es otro proyecto. Rama de trabajo: `claude/vizualisador-3d-hp22` (ligera:
  medios pesados de docs y ZIP ignorados en .gitignore). `gh-pages` = build publicado. `main` = versión actual (merge `-s ours` dic-08; la historia antigua de main sigue
  en su historial). Subir main: `git push origin HEAD:main` (fast-forward). Renombrar/borrar repos: el proxy de la
  sesión lo bloquea (403) → lo hace el usuario en GitHub. github.io y la API de Pages también dan 403 desde la sesión.
- Raíz git = este directorio (`/home/user/work_src` en la sesión cloud).

## Eficiencia de contexto
- Leer solo secciones relevantes (grep -n + sed -n rangos). No releer archivos completos.
  App.tsx ≈7650 l., PedroViewport.tsx ≈10650 l.: siempre grep + rangos.
- Limitar salidas (`| tail`, `| head`). Registrar hallazgos en DEVELOPMENT_PROGRESS.md / KNOWN_ISSUES.md.
