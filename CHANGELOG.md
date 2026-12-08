# CHANGELOG.md

Formato: versión/misión · fecha · mejoras · correcciones · cambios de arquitectura. Lo más reciente arriba.
Historial detallado de etapas anteriores: DEVELOPMENT_PROGRESS.md (sección «Historial») y `docs/`.

## [iPhone] Toda la app adaptada a iPhone + exportación en iPhone corregida · 2026-12-08
- **Exportación (causa de «no me deja exportar» en iPhone):** sin WebCodecs de audio el motor usa MediaRecorder, que
  graba en tiempo real; dibujar todos los cuadros en un aparato lento estiraba el video (medido: 36.3 s → 407.9 s) y la
  validación lo rechazaba. Ahora manda el reloj y se saltan los cuadros que no alcanzan: 36.21 s, válido y
  descargado (prueba sin `AudioEncoder` en iPhone 11 emulado). El aviso del resultado dice cuántos cuadros se dibujaron.
- **Reglas táctiles globales** (`src/index.css`, solo con puntero táctil): controles ≥ 36 px de alto, texto ≥ 11 px,
  casillas de 20 px, sin retraso de doble toque. Botones-icono angostos con `pointer-coarse:min-w-9` en su componente
  (un `min-width` global encimaba las pestañas en fila; detectado y revertido).
- **Silla:** barra fija abajo con ▶ y «Exportar video» siempre visible en iPhone (antes había que buscarlo con
  scroll); 720p por defecto en iPhone.
- Auditoría `scripts/mobileQa/iphoneAudit.cjs` (5 áreas, 21 secciones, 10 producciones): 0 desbordes, 0 errores;
  botones < 32 px de ~900 a ~30 (los M/S/🔒 de la línea de tiempo quedan compactos a propósito), texto < 11 px de
  ~650 a 10.

## [SILLA 04/07 v2] La imagen sigue a la narración · 2026-12-08
- **Transcripción ASR offline** (aprobada por el usuario): faster-whisper + Whisper small int8, 80 palabras con tiempos
  (`sillaTranscript.ts`, `docs/productions/silla_0407/transcripcion_whisper_small.json`).
- **Subtítulos por palabra** reutilizables (`src/cinema/shared/wordSubtitles.ts`): 1–2 líneas ≤ 38 caracteres, cortes en
  pausas y puntuación, palabras clave en amarillo, sin censura.
- **Re-dirección completa** en 10 escenas ancladas a pausas medidas: buscar la silla, girar/flexionar/«culo» (primer
  roce a 10.10 s), felicidades con confeti, la silla desaparece, emerge una presa hidroeléctrica, electricidad, brazo
  robótico que ensambla una silla nueva, lluvia de millones, sentarse en el suelo, casco y martillo frente a la presa.
- **Utilería compartida** (`src/cinema/shared/storyProps.ts`): presa, cable de energía, brazo robótico con IK,
  ensamblado por piezas, confeti, billetes, «puf», casco, martillo. Pistas nuevas «bloqueo»/«utilería» en el timeline.
- **Gestos nuevos** (buscar, palmada en la frente, martillar, pulgar arriba) y ánimo «fastidio»; **sentarse en el
  suelo** con el mismo planificador de asiento (`FLOOR_SEAT_SPEC`). 5 SFX nuevos (caja registradora, martillo, servo,
  confeti, puf). Overlays nuevos: objetivo, felicidades, logro, pregunta, etiqueta (solo si su punto está en cuadro),
  contador, costo; subtítulos que se encogen para no pasar de 2 líneas.
- Corregido: cortes de cabeza en encuadres, palmada en la frente (el IK ponía la muñeca en la frente y la mano quedaba
  sobre la cabeza), rótulos que apuntaban fuera de cuadro, «CONTACTO» encimado con «¡FELICIDADES!».
- Pruebas: 498/498. Voz sobre fondo: mínima 16.6 dB, mediana 24.8 dB.

## [SILLA 04/07] Archivo Insólito — «¿Sabías que puedes sentarte en una puta silla?» · 2026-12-08
- **Cinematic Timeline 1.0** (`src/editor/`): una línea de tiempo con todas las pistas (narración, música, efectos,
  escenas, acción, gestos, rostro, cámara, gráficos, subtítulos, transiciones); recortar, dividir, mover, duplicar,
  marcadores, imán, automatización de volumen, ducking por sidechain, deshacer/rehacer, guardar/abrir JSON. La mezcla
  de la vista previa es la misma de la exportación.
- **Music Engine 2.0** integrado: estilo/semilla/recomponer en un Web Worker, WAV y partitura descargables.
- **Gestos y ánimos reutilizables** (`humanGestureLibrary.ts`): observar, señalar, sorpresa, celebrar, confusión,
  orgullo, aplaudir; 7 estados de ánimo con parpadeo natural y miradas a cámara.
- **Cámara sin penetración** y **rótulos sin solapes** (sistemas compartidos en `src/cinema/shared/`).
- **Sentarse**: métrica de primer contacto real (`touchPathS`, `sitContactTimes`).
- **SFX nuevos**: crujido de madera, contacto de asiento, escáner, sello, aplauso pequeño.
- **Producción 9:16** con set de laboratorio, Daniel + Dra. Ríos + Dr. Ibarra, 20 planos, gráficos biomecánicos
  (articulaciones, centro de masa, trayectoria, músculos, reparto de fuerzas), exportación desde el gestor universal.
- Corrección: la exportación exige la mezcla completa (antes podía intentar exportar sin la música).

## [HBD 4.1 — en curso] Human Body Diversity 4.1 · 2026-12-07
- **Rostros variados + barba real (dic-08):** generador con un tipo por rasgo y variación amplia (distancia media
  0.107 → 0.399), cráneos con índice cefálico real (dolico 70 · meso 78 · braqui 84), orejas con medidas reales,
  arquetipo «Galán cincelado», barba como capa de la piel que sigue la cara y la boca (6 estilos), brazos cruzados
  corregidos en la biblioteca de poses.
- **Cuerpo por categorías en Human Studio:** Edad y sexo · Tipo de cuerpo · Proporciones · Composición · Forma local ·
  Física. Cambiar sexo o edad conserva rostro, ropa, grasa y músculo. Niños y adolescentes solo ven tipos de
  complexión y nunca reciben busto o glúteos adultos (también desde perfiles guardados).
- **Pies, manos, rostro y pliegues (r6):** pie descalzo anatómico que es la misma piel de la pierna (talón, arco,
  maléolos, tendón de Aquiles, dedos; sin línea en el tobillo) y opción «Descalzo» para cualquier personaje; pulgar
  más corto con metacarpiano dentro de la palma; rostro con volumen según la grasa corporal (mejillas, papada,
  carrillos); hombros y cuello con transición suave; codos menos marcados; grasa más baja; pliegues del abdomen que se
  forman al inclinarse hacia delante y se estiran al echarse atrás.
- **La panza llega a la pelvis (r5):** con obesidad, almohadilla de grasa del bajo vientre y del pubis, delantal que
  cuelga hasta el pliegue suprapúbico cuando no hay pretina (maniquí) y entrepierna sin surco horizontal (los anillos
  llevan el volumen alto del muslo). Con ropa interior o pantalón la panza sigue descansando sobre la pretina.
- **Grasa uniforme y músculo por masa magra (r4):** grasa también en muslos, rodillas, pantorrillas, tobillos y brazos;
  cuerpos con mucha masa magra y poca grasa muestran abdominales, pectorales, cuádriceps y deltoides.
- **Panza, busto y pezones (r3):** dos pechos separados con forma anatómica (también bajo la camiseta: la tela cruza
  con caída en el centro), vientre con pliegue curvo sin «llanta», ombligo como hoyuelo; pezones discretos en adultos
  con el pecho al aire (`humanNipples.ts`). Corrección: el maniquí ya no se aplica a adolescentes (`isAdultBody`).
- **Siluetas reales (r2):** cintura/cadera/muslo femeninos calibrados con cinta, caderas óseas fijas con la grasa,
  lordosis, glúteo continuo hasta el muslo, grasa por zonas (ombligo, michelines, espalda baja) y modo «Maniquí
  (forma)» (adultos, sin detalles íntimos) con unión tronco↔piernas sin costura (`humanCrotchJunction.ts`).
- **Cuerpo liso tipo animación 3D (pedido del usuario):** brazos (hombro → codo → muñeca → palma), piernas
  (cadera → rodilla → tobillo → pie) y dedos son UNA piel deformada por los huesos (`humanLimbSkin.ts`), igual que la
  ropa de la extremidad. Sin esferas ni costuras en codos, rodillas, muñecas, tobillos y nudillos; deltoides sin
  arista; hombros menos cuadrados. Compatible con poses, carrera, flexiones y exportación GLB (pieles exportadas).
- **Ropa sobre el pecho:** las prendas se tensan sobre los pectorales y solo puentean los surcos (`contourBridge`); ya
  no asoma la piel del pecho musculoso por las camisetas de tirantes.
- **Diversidad corporal:** bases `male/female_body_base_v3`, grasa regional por sexo/edad, músculo/definición/
  suavidad/robustez, 25 tipos de cuerpo por sexo + 5 presets de edad, holgura de brazos medida, rostro con grasa.

## [HP2.3 — en curso] Human Presence 2.3 · 2026-12-07
- **Variedad corporal (#33):** cuerpo base anatómico siempre en ropa interior (mujer top+short, hombre bóxer, niños
  playera+short) y TODA la ropa del tronco generada desde él por capas con holgura (`humanTorsoAnatomy`,
  `humanGarmentLayers`); busto, vientre y glúteos con física de tejido blando en GPU (`humanSoftTissue`); controles
  «Forma del cuerpo» en Human Studio con 11 presets.
- **Peso + % de grasa (#34):** `humanBodyComposition` separa masa grasa/magra con la estatura, el sexo y la edad
  (FFMI/FMI frente a una referencia); el músculo da anchura y tono, la grasa se reparte por la distribución; la
  geometría se calibra al volumen real (densidad de Siri). 100 kg con 10 % de grasa a 1,80 m = musculoso; con 35 % =
  sobrepeso; a 2,00 m se ve más delgado. Pliegue del vientre sobre la pretina (sin rampa de tela).
- Biblioteca de peinados «groomed» (31 estilos; se eliminó el constructor de mechones de picos), rostros por edad
  (niños, adolescentes, mayores), tonos de piel corregidos (sRGB), extremidades anatómicas con articulaciones,
  ropa atlética reutilizable y carrera con fase de vuelo (pie plantado, régimen por velocidad real).
- Producción nueva «Carrera en la banqueta» (~25 s): Elena atlética llega corriendo, platica con Daniel y se va
  corriendo; música «Mañana activa», pisadas sincronizadas con los pies, respiración agitada, brisa/aves/autos.
- Arquitectura: `humanRootPath.ts`, `plantedGaitContactTimes`, `cinema/shared/sceneActorPerformance.ts`,
  `castOutfits` en el visor de producciones, tronco de la marcha en la ruta de frames físicos.

## [INF3.0 — en curso] Infrastructure 3.0 · 2026-12-07
- Arquitectura: protocolo Persistent Development Memory 1.0 (CLAUDE.md con recuperación y Compact Instructions,
  SESSION_HANDOFF.md, ARCHITECTURE.md, KNOWN_ISSUES.md, ROADMAP.md, este CHANGELOG).
- Git: el directorio del proyecto pasa a ser repositorio enlazado a `claude/vizualisador-3d-hp22`
  (punto de recuperación 4164a09; medios pesados de `docs/` y ZIP fuera de git).
- Auditoría de los 12 hallazgos externos: ver KNOWN_ISSUES.md.
- Universal Export Manager (trabajos centrales, persistidos, progreso cada 2 s), controlador de workspaces (la
  exportación sobrevive al cambio de área), ANIMA por producción (descriptores), Centro de Exportación,
  Filmoteca 2.0 (estado real de exportación por ficha), BASE_URL para GitHub Pages.
- Memoria: `PacketSpool` (bloques Blob de 4 MB, muxers sin copias) — corrige #5; H-06 (AVCC tomado por Annex-B).
- Audio obligatorio real en Subtitle Studio (A-03) con opción explícita «Exportar sin audio».
- **Exportación 4K UHD (2160p)** además de 720p y 1080p; códec por resolución con comprobación real.
- Validador: acepta MP4 fragmentado de MediaRecorder (H-07); MediaRecorder prefiere H.264 + Opus en MP4 (H-08).

## [HP2.2 r2] Human Presence 2.2 — «sin papada» + reutilización · 2026-12-06
- Mejoras: escultor de cabeza compartido con canon Loomis (`HEAD_FACE_LAYOUT`, `headMouthY`, `headNeckColumn`);
  mentón y línea mandibular reales, nuca hacia la columna del cuello; nariz y orejas reubicadas; presets de Elena y
  Daniel; slider «Grosor cuello»; `eyeY`/`headCenterY` en proporciones (encuadres y miradas).
- Animación: `blendGaitIntoPose` (marcha plantada mezclada por velocidad real); Salto al Mirador migrado
  (patinaje Elena 45.4–49.4 0.695 → 0.103 m/s; Daniel 15.9–20.8 0.972 → 0.177 m/s).
- Correcciones: primeros planos de Plática ya no cortan la cabeza (`eyeOf` usa `eyeY`).
- Pruebas: `humanFaceFeaturePresets.test.ts` (3). Suite 381/381.
- Entregas: video Plática re-exportado (51 s, VP9+Opus); GitHub (rama ligera) + GitHub Pages.

## [HP2.2] Human Presence 2.2 — semirrealista · 2026-12
- Rostro, piel, cuerpo, ropa y pelo semirrealistas; manos con dedos articulados; marcha plantada compartida
  (`humanPlantedGait.ts`); editor de rostro tipo Sims (`humanFaceFeaturePresets.ts`). Último Tren sin patinaje.

## [HP2.1] Human Presence 2.1 · 2026-12
- Boca y labios integrados en la malla facial; visemas, ojos/miradas, microexpresiones; cuerpo y manos en
  conversación; producción «Plática antes de entrar». Informe: `docs/human_presence_2_1/`.

## [VE2.0] Voice Engine 2.0 · 2026-11/12
- Fuente glotal LF, pistas continuas, prosodia, actuación, identidades; laboratorio A/B/C; demo Voz Viva.
  1.0 y 1.1 conservados. Informe: `docs/audio/VOICE_ENGINE_2_0_INFORME.md`.

## Etapas anteriores (ver `docs/`)
- Hotfix 01.4.1 (validación estricta de exportación) · Production Patch 01.3 / 01.4 (`docs/export/`).
- El Último Golpe producción/revisión 01 (`docs/cinema/`) · Urban Narrative · Micro World Vol.01 ·
  Planet Studio · Human Studio · Unified Studio · ANIMA Subtitle Studio · Imperio Romano Jabón · Expansión Vol.01.
