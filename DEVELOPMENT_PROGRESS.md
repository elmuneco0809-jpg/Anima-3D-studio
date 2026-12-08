# DEVELOPMENT_PROGRESS — Pedro Unified Studio (vizualisador 3D)

## Estado actual (actualizar en cada etapa)
- **SILLA 04/07 v2 (2026-12-08, pedido «que el video vaya acorde al audio») — ~97 %:**
  - HECHO (498/498, tsc OK): ASR offline aprobado/instalado (faster-whisper + Whisper small int8) → `sillaTranscript.ts`;
    subtítulos por palabra (`src/cinema/shared/wordSubtitles.ts`); re-dirección en 10 escenas A–J ancladas a pausas
    medidas (tabla en `docs/productions/silla_0407/INFORME_TECNICO.md` §4); utilería compartida
    (`src/cinema/shared/storyProps.ts` + `sillaProps.ts`); gestos buscar/palmada_frente/martillar/pulgar_arriba +
    ánimo fastidio; sentarse en el suelo (`FLOOR_SEAT_SPEC`, colocación «actor»); marcas de bloqueo; 5 SFX nuevos;
    overlays nuevos; 14 pistas.
  - Medido (`scripts/sillaMetrics.ts`, `scripts/sillaDeliverables.ts`): silla 0 mm de penetración, pies 0 mm; primer
    roce 10.10 s («culo» 10.06–10.38), peso 11.06 s; suelo: peso 30.56 s, vértice mín. −12.5 mm, pies deslizan 33 mm
    (KNOWN_ISSUES SILLA-06); voz sobre fondo mín. 16.6 / mediana 24.8 dB.
  - Revisión de cuadros (3 rondas): cortes de cabeza (A1, C2, D1, F2, I1), presa ilegible (F1 → 3/4 alto, emerge en
    1.2 s), confeti invisible (×2 y cañones junto a Daniel), rótulos fuera de cuadro, palmada en la frente (IK de
    muñeca), científicos tapando J1 (marcas al corte de 33.2 s), todo corregido.
  - Exportación real v2 hecha (761 s, 1089/1089, MP4 29.75 MB, audio corr. 0.9986). E1/I2/J3 corregidos DESPUÉS en el
    código (el MP4 del ZIP es previo; re-exportar). Falta: deploy gh-pages, re-exportar.
- **SILLA 04/07 v1 (2026-12-08, misión del usuario «¿Sabías que puedes sentarte en una puta silla?») — histórico:**
  - HECHO y verificado (494/494, tsc OK, commit 9cad932): análisis de narración (15 frases medidas); Music Engine 2.0;
    muebles + sentarse medido; **Cinematic Timeline 1.0** (`src/editor/cinematicTimeline.ts` modelo multipista:
    recortar/dividir/mover/duplicar, marcadores, automatización, ducking por sidechain, deshacer/rehacer, guardar/
    abrir; `CinematicTimelineEditor.tsx` editor React genérico); **gestos y ánimos compartidos**
    (`src/humanStudio/humanGestureLibrary.ts`, IK sobre el cuerpo medido); **cámara** (`src/cinema/shared/
    cameraCollision.ts`, solo penetración); **rótulos sin solapes** (`src/cinema/shared/overlayCallouts.ts`);
    5 SFX nuevos (`soundEngine.ts`); producción `src/cinema/sillaProduction/` (proyecto, director, set, elenco, audio,
    worker de música, overlays, renderer, workspace `archivoSilla`, `?production=silla_archivo_insolito`).
  - Medido: voz sobre música+SFX mín. 13.5 dB / mediana 22.3 dB (narración real, 48 kHz; el MP3 maestro es MONO:
    se duplica a L/R con ganancia 1 como el navegador — antes `ffmpeg -ac 2` lo bajaba 3 dB y daba 10.4/19.2); la
    mezcla de referencia coincide con el audio del MP4 exportado (RMS −15.81 vs −15.83 dBFS, correlación 0.9989,
    residuo −42 dBFS); sentarse 0 mm de
    penetración rígida, pies 0 mm de deslizamiento, respaldo apoyado, peso en el asiento a 27.78 s (pausa medida
    27.42–28.02 s), reparto sentado asiento 81 % / pies 19 % (modelo de dos apoyos). Primer roce (muslos) medido con
    `touchPathS`/`sitContactTimes` (la animación no cambia).
  - Entregables de audio/proyecto: `scripts/sillaDeliverables.ts` → `docs/productions/silla_0407/` (OST WAV +
    partitura JSON, efectos solos, mezcla, proyecto JSON, `mediciones_audio.json`).
  - Corregido en esta etapa: encuadres de A–D (Daniel mira a −Z de pie → contraplanos desde detrás de la silla,
    pared opuesta con pizarrón), rótulos encimados (C2), científicos fuera del plano final (marcas de la escena E,
    cambio en el corte de 31.6 s), exportar antes de que exista la música («Faltan audios: musica_2» → el botón
    exige la mezcla completa).
  - Exportación real 1080×1920 desde la app (`scripts/exportQa/sillaRealExport.cjs`, Chromium sin GPU): WebM
    determinista VP9+Opus 1089/1089 cuadros, 36.28 s, 632 s de render; → MP4 H.264+AAC con ffmpeg (iPhone).
    La 1.ª revisión de cuadros del MP4 mostró la bata del científico tapando la órbita B1 (8.9–9.4 s) → órbita
    −0.6 rad; D3 subido. Se re-exportó.
  - Final: MP4 `docs/productions/silla_0407/archivo_insolito_0407_sentarte_en_una_silla_1080x1920_30fps.mp4`
    (H.264 1089 cuadros + AAC, 36.30 s, 24.04 MB), informe `docs/productions/silla_0407/INFORME_TECNICO.md`,
    ZIP `vizualisador 3D.zip`, gh-pages desplegado.
  - SIGUIENTE: subtítulos en cuanto el usuario dé la transcripción (o permita el ASR offline) → re-exportar.
    Subtítulos: faltan la transcripción (ASR offline denegado por el clasificador; ver KNOWN_ISSUES SILLA-02).
- **HBD 4.1 en curso (2026-12-07):** ver CLAUDE.md. Punto de recuperación: a5e0eed. Archivos: NUEVOS
  `humanMuscleRelief.ts` (relieve de extremidades + BodyDefinition), `humanFatDistribution.ts` (grasa regional por
  sexo/edad), `humanBodyBases.ts` (bases v3), `humanBodyPresets.ts` (presets por sexo/edad); MODIFICADOS
  `humanTorsoAnatomy.ts` (panza elipsoidal radial, relieve del tronco, caja torácica), `humanBodyShape.ts`,
  `humanPresets.ts` (proporciones desde las bases), `StylizedHumanBuilder.ts` (relieve, densidad), Human Studio (UI).
  - **Etapa 1 hecha (verificada, tsc OK, 447/447):** bases v3 (`resolveBodyBase(fem, childness, seniority)`: torso,
    tórax, cintura, pelvis, hombros, cuello, muslo, brazo, pierna, caja torácica, definición de cintura, borrado de
    cintura por grasa H 0.6 / M 0.3, trocánter, vientre infantil/senil); grasa regional en
    `bodyShapeMeasureMuls(shape, complexion, {feminine, childness, seniority})` y en la anatomía (vientre = abdomen +
    abdomen bajo; en mujeres el vientre se centra más abajo; flancos, espalda baja, pecho masculino, glúteos de
    mayores); arco costal (anillo nuevo en T(0.31)); `shape.muscle` sin modo peso (`muscleMeasureMuls`,
    `resolveBodyTone`), `definitionBias` (±6 puntos de % en los umbrales), robustez (hombros, tórax, pelvis, cuello,
    manos, pies), `ribcage`, `abdomen`, `lowerAbdomen`. Relieve conectado: tronco (`body: resolveBodyDefinition`,
    pectorales/dorsales/erectores/trapecio + abdominales en BLOQUES que solo hunden la piel, surcos ≥1 cm) y
    extremidades (`applyLimbRelief` en piel, mangas, leggings, shorts; pantalón suelto 0.35 sin surcos). Densidad:
    tronco LOD0 56 radial (antes 44), LOD1 40 (30) y paso 0.015 (0.018); extremidades 27/21 radial. Volumen: la
    calibración cuenta el relieve (`limbReliefVolumeFactor`). NUEVO `humanArmClearance.ts`: contorno lateral medido
    (piel sin atravesar + 1.2 cm; ropa cede 1.2 cm) → apertura mínima de cada brazo colgando, aplicada al final de
    TODAS las capas de pose (`enforceArmClearance`); cuerpos delgados sin cambio (0.09–0.15 < reposo 0.16), obesidad
    0.22–0.38 rad (antes la mano atravesaba la cadera). Prueba de capas: la piel por ENCIMA del borde de la pretina
    (panza sobre el bóxer) ya no cuenta como intrusión (falso positivo de las franjas de 6 mm, verificado con sonda).
  - **Etapa 2 hecha (6e9137c, 447/447):** tipos de cuerpo por sexo (13 F / 12 M) y edad (`humanBodyPresets.ts`,
    `applyHumanBodyType`, `applyAgePreset`, relativos a la malla base), `applyBodyLook` común, cintura femenina 1.05
    (antes «avispa» ≈20 cm), saturación del tronco en obesidad, panza menos envolvente, abdominales 3 filas, rostro con
    grasa facial (`faceWithBodyFat`), pliegue del vientre con holgura por el balanceo de la columna (`bellyReach`:
    0 intrusiones en las 4 fases, antes 3 en la fase «k»).
  - **Etapa 3 — cuerpo liso tipo animación 3D (pedido del usuario, dic-07: «que no se vean tan low poly… sin tanto
    círculo… como la cara»):** NUEVO `humanLimbSkin.ts` (cadena de huesos → una malla con skinning lineal:
    `LimbSkinChain`, `chainWeightsAt`, `skinLimbGeometry`, `joinChainRings`, `extendRingsTo`, `LimbSkinBinder`).
    Brazo = hombro→codo→muñeca→PALMA en una piel (palma desde `handPalmRings`, `palm:false` en la mano); pierna =
    muslo→rodilla→pierna→pie (con sandalias se abre al empeine); mangas largas, pantalones, leggings, perneras y puños
    usan la MISMA cadena. Dedos: un tubo con piel por dedo (`fingerSkins`, solo queda el nudillo base). Quitados:
    esferas de codo/rodilla, rótula, tapas en codo/rodilla/muñeca/tobillo. Deltoides con cúpula gradual (antes disco
    plano = «muesca»), hombros del tronco menos cuadrados (planarity 0.9). Enlace en pose de construcción antes de
    `updatePerformance`; `frustumCulled=false` en mallas con piel. GLB: GLTFExporter exporta las pieles (6 skins ×4
    articulaciones verificadas). Pruebas nuevas `humanLimbSkin.test.ts` (3). castQa: `lod=`, vistas `zshoulder`,
    `zelbow`, `zwrist`, `zknee` (+`side`).
    Defecto previo corregido: con camiseta de tirantes el pecho musculoso asomaba («^» de ~1 mm en los pectorales
    altos). Causa: `dressRings` suavizaba los VOLÚMENES (frontScale/backScale > 1 y `torsoContour`) y la prenda quedaba
    bajo la piel. Ahora la tela conserva los volúmenes y solo puentea los valles: campo nuevo de `LoftRing`
    `contourBridge` (0..1) que anula el surco del esternón y de la columna en `createLoftedMeshGeometry` (interpolado
    en `subdivideLoftRings` y `sliceLoftRings`). Sonda `scripts/.tmp/visray.ts` (rayos de fuera hacia dentro):
    hombre_musculoso·correr 103 → 52; los 52 restantes son de la parte alta del hombro (y≈0.60–0.64 del tronco),
    idénticos antes y después, sin defecto visible en el render. Sisas: los vértices bajados siguen la columna
    original (x/z interpolados). 450/450, tsc y build OK.
  - **Etapa 4 (r2) — siluetas reales (pedido del usuario: grasa por zonas, glúteos «operados», delgados raros,
    «hazlos desnudos sin detalles íntimos para darles mejor forma»):** causas medidas con cinta (`scripts/.tmp/girth.ts`):
    cintura femenina 61 cm / ICC 0.64 (aspecto «operado»), glúteo cortado en la entrepierna (bola), caderas que se
    abrían con la grasa. Cambios: cintura F `waistW 1.13`, muslo/brazo F; `pelvisBone` (la grasa no mueve las
    articulaciones de cadera: `legColX` desde la pelvis ósea); lordosis (backScale lumbar); glúteo continuo lumbar→muslo
    (`displaceLegSoftTissue` en piernas y perneras, `gluteFoldBack`); grasa por zonas en `soft.rolls` (ombligo hundido,
    michelines laterales, rollo de espalda baja, plegados por `creaseProfile`); pliegue del vientre más suave (`creaseR`).
    Maniquí de forma (`mannequin` en `buildStylizedHumanRig`, botón «Maniquí (forma)» en Human Studio, `maniqui=1` en
    castQa): solo adultos, piel lisa SIN detalles íntimos, las producciones siguen vestidas; NUEVO
    `humanCrotchJunction.ts`: piernas que nacen del anillo inferior del tronco (entrepierna en «V», sin costura, también
    con la cadera flexionada). Cinta: mujer_promedio 86/68/96 (pecho/cintura/cadera), obesa 102/89/141, hombre_obeso
    137/118/125. Pruebas nuevas `humanBodySilhouette.test.ts` (4). 454/454, tsc y build OK.
  - **Etapa 5 (r3) — panza, busto separado y pezones (pedidos del usuario dic-07: «corrige esa panza rara», «los
    pechos hazlos separados… en la camisa se ve como una bola», «ponles pezones tanto a hombres como mujeres»):**
    medido con `scripts/.tmp/softp.ts` (nuevo `rig.torsoAnatomy`): pezones a 11 cm uno del otro (real ≈ 19–21) y
    lóbulos que se tocaban en el centro → «una bola». Busto: `cx` = 0.6 del semiancho del tórax, `rx` medial / `rxOut`
    axilar, perfil `breastDome` (polo superior en pendiente, inferior redondo con surco submamario; el pecho masculino
    por grasa se funde), empuje entre la normal del tórax y el frente (pezones ~20° hacia fuera); en la ropa
    `bustWeight` cruza de un pecho al otro con caída en el centro que crece lejos del pezón (escote en «V» arriba, dos
    arcos abajo). Vientre: caída angular en coseno, borde inferior en «sonrisa» (`foldRise`, `downA`) con pliegue
    delante que se suaviza a los lados, polo superior sin escalón, panza masculina más firme, ombligo como hoyuelo
    (antes surco de lado a lado), llantitas a ~105°. Pezones: NUEVO `humanNipples.ts` (calcomanía conformada por
    rayos a la piel real; hereda normal y `softW` → sigue el rebote), solo adultos con el pecho al aire; NUEVO
    `isAdultBody` (humanFaceAge): ARREGLA que el maniquí se aplicara a adolescentes (antes solo excluía `nino/nina`).
    Pruebas nuevas en `humanBodySilhouette.test.ts` (3). 457/457, tsc y build OK.
  - **Etapa 6 (r4) — grasa uniforme y músculo por masa magra (pedido dic-07: «que se guarde también grasa en piernas,
    pantorrillas, caderas… 1.80 m / 100 kg / 10 % debe verse marcado»):** recuperación 7997239. Grasa de
    extremidades por lóbulos (`humanMuscleRelief.ts`: capa, cara interna/externa del muslo, bajo el glúteo, rodilla,
    pantorrilla, tobillo; brazo posterior), relleno de muñeca/rodilla/tobillo por suavidad (`humanLimbAnatomy.ts`
    `padK`), patrones de grasa con más pierna/brazo (`humanFatDistribution.ts`), `muscleAmp` con pendiente 1.6
    (100 kg / 10 %: abdominales, pectorales, cuádriceps, deltoides visibles), relieve del tronco más fuerte, cadera
    masculina sin «repisa» (`trochRx`). Medido (cinta, `girth.ts`): 100 kg / 35 % → muslo 59, rodilla 44, pantorrilla
    43, tobillo 27 cm.
  - **Etapa 7 (r5) — la panza llega a la pelvis (pedido dic-07 con captura: «en ciertos grados de obesidad la panza o
    la grasa llegue completamente a la pelvis y no quede flotando»):** medido con `scripts/.tmp/front.ts` /
    `crotchprof.ts` (perfil frontal): antes, en `hombre_obeso` (maniquí) el frente iba plano de la entrepierna a +14
    cm (12.5→13.8) y la panza saltaba a 26.7 cm; además un surco horizontal de 1.3–2.3 cm justo sobre la entrepierna
    (muslo lleno con relieve vs. borde inferior del tronco) = la línea de sombra de la captura. Cambios (módulo
    compartido `humanTorsoAnatomy.ts`): (1) almohadilla suprapúbica `soft.pubic` (grasa del bajo vientre + pubis,
    central, rodea hacia la cadera, sin peso de física, termina bajo el pliegue de la pretina) — `amounts.pubic`;
    (2) pliegue suprapúbico natural `belly.naturalFoldY` + opción `waistband: false` (maniquí): sin pretina el delantal
    baja (`hang`) hasta casi el pubis; con ropa interior/pantalón la panza sigue sobre la pretina; (3) anillos de la
    entrepierna con el volumen alto del muslo (`limbReliefAt` en u de la entrepierna: frente, costado y sección más
    cuadrada `thighBox`). Resultado: perfil continuo 12.6 → 16.1 (+8) → 21.0 (+14) → 26.7 cm; surco ≤ 0.9 cm repartido
    en 8 cm. Pruebas nuevas (2): «vientre (r5)» y «entrepierna (r5)». 459/459, tsc OK.
  - **Etapa 8 (r6) — pedidos con fotos de referencia (dic-07/08):** (1) grasa aún más abajo (caderas, muslos, bajo
    vientre); (2) hombros como piezas propias + transición cuello/trapecio/clavículas con fillets SDF
    (`humanSkinFillet.ts`: `filletAgainst`, `loftRingsSdf`, `unionSdf`); (3) codos menos marcados; (4) rostro con
    volumen según la composición (`faceWithBodyFat` → `bodyFat`: mejillas/grasa bucal, papada submandibular, carrillos
    con grasa, hueco bajo el pómulo si es delgado); (5) PIE DESCALZO como continuación de la piel de la pierna
    (NUEVO `humanFootAnatomy.ts`, arquitectura «calcetín»: `bareFootSockRings` + `shapeBareFootSock` + `capSockSole`
    en la misma malla y skinning de la pierna → sin línea en el tobillo; dedos `buildBareToesGeometry`, sin dedos en
    LOD 2); opción «Descalzo» (`footwearStyle: 'descalzo'`) para cualquier perfil vestido; descartados (z-fight o
    escalón): pie separado, columna de tobillo, fillet unilateral; (6) PULGAR: metacarpiano cónico dentro de la palma,
    CMC con menos flexión, dirección más hacia abajo, fillet de la membrana tenar (`humanHandBuilder.ts`); abultamientos
    de la palma con fillet; (7) PLIEGUES POR POSTURA: `postureFoldAt` (humanTorsoAnatomy) calcula por vértice el
    desplazamiento por unidad de flexión de columna (pliegue sobre el ombligo, abultamiento arriba/abajo que se apaga en
    el pliegue suprapúbico, rollo de flancos con grasa, acortamiento vertical) → atributo `softFold`; en la GPU
    `softFold × uSpineFlex` (humanSoftTissue: flexión = ángulo columna-pecho respecto al reposo, rango −0.45..1.3).
    castQa: vistas `feet*`, `hand*`, `?calzado=`, `?postura=neutral|flexion|extension`. Pruebas nuevas:
    `humanFootAnatomy.test.ts` (5), `humanPostureFolds.test.ts` (1). **465/465, tsc OK.** main = rama (merge `-s
    ours`, fast-forward desde c68c2ee).
  - **Etapa 9 — Human Studio: Cuerpo por categorías (#36, pedido «Prosigue con la UI por categorías», dic-08):**
    NUEVO `HumanBodyCategoryEditor.tsx` (solo UI, secciones plegables): Edad y sexo (chips Mujer/Hombre +
    5 edades) · Tipo de cuerpo (13 F / 12 M para adultos; menores solo 5 de complexión; «Formas clásicas» en Pro) ·
    Proporciones (estatura, piernas↔torso, cabeza, hombros, cintura, caderas; resto en Pro) · Composición (peso y %
    de grasa o grasa + masa muscular, distribución, definición, suavidad, robustez; complexión base solo en Pro) ·
    Forma local (busto/firmeza/glúteos/tono solo en adultos; caja torácica, abdomen, abdomen bajo) · Física y
    revisión. NUEVO `HumanStudioControls.tsx` (`SliderRow`, `Chip`, compartidos). Lógica compartida en
    `humanBodyPresets.ts`: `bodyTypesFor(sex, age)`, `applyBodySex` (conserva edad, estatura y proporciones
    relativas, composición, rostro y ropa; busto/glúteos/distribución al defecto del sexo nuevo),
    `isMinorAgePreset`; `applyHumanBodyType` en menores ignora busto/glúteos/definición, estatura y proporciones del
    tipo y limita el músculo a ×1.1. Guarda en `resolveBodyShapeBase`: si `!isAdultBody`, busto y glúteos ≤ los de su
    edad (también perfiles guardados y presets clásicos). Verificado con Playwright (escritorio 1400×900 e iPhone 11):
    0 errores de consola. Prueba nueva `humanBodyCategories.test.ts` (5). **470/470, tsc OK.**
  - **Etapa 10 (HECHA) — rostros muy variados + orejas pegadas (pedido dic-08):** «has rostros completamente
    diferentes… las orejas no están pegadas al cráneo… que no todos los rostros se parezcan»; aclaración: en los
    humanos nuevos variar labios, nariz, cejas, estructura ósea, ojos, separación, «todos los cambios que puede haber
    entre humanos»; pelo rizado, afro, largo, corto. Diagnóstico orejas (`scripts/.tmp/ear.ts`): se colocan a
    `headW·0.5` fijo (StylizedHumanBuilder ~l.1085), disco plano girado 0.22 rad → solo toca la piel en una línea
    (2–5 % de vértices dentro, saliente 0.9–1.3 cm); plan: muestrear la superficie esculpida de la cabeza y pegar la
    cara interna de la oreja (raíz) a la piel, módulo compartido nuevo. Variedad: revisar
    `humanFaceFeaturePresets.ts` (FACE_FEATURES, FACE_ARCHETYPES, randomizeFaceFeature) y el generador
    (`humanPresets.ts` HUMAN_GENERATOR_ARCHETYPES ~l.1618). castQa: vistas `headbackthree`, `headtop`, `?pelo=`.
    **Hecho:** (a) orejas `humanEarAnatomy.ts` (e44f19c): medidas reales (largo 0.285·altura de cabeza, 0.33 a 75 años,
    ancho/largo 0.56→0.48, borde a la altura de la ceja, eje 15° atrás), pegadas a la piel medida
    (`createHeadSideSurface`, `attachEarToHead`), prueba `humanEarAnatomy.test.ts`. (b) Variedad:
    `humanFaceVariety.ts` (`randomizeFaceIdentity`, `faceDistance`, `randomizeDistinctFace`): distancia media entre 12
    rostros 0.107 → 0.399 (mín 0.029 → 0.326); generador con 26 peinados ponderados por sexo/edad (afro, rizados,
    largos, recogidos, cortos, calvo en mayores), 14 tonos de piel, pelo/ojos según el tono, barbas variadas (nunca en
    menores); opción `avoid` (Human Studio pasa el personaje actual). Nuevos parámetros: `face.browRidge` (hueso de la
    ceja), `eyes.browHeight` (ceja baja = mirada de cazador), cráneo `skullLength/occiput/vaultHeight/foreheadSlope`
    (rasgo «Cráneo»: mesocéfalo, dolicocéfalo, braquicéfalo, occipucio prominente, nuca plana, bóveda alta, frente
    inclinada/abombada). Tipos nuevos: ojos «Mirada de cazador», cejas «Baja y marcada», mandíbula «Cincelada»,
    pómulos «altos y hundidos»; arquetipo «Galán cincelado»; fila «Arquetipos» en el editor de rostro. castQa:
    `?gen=N&seed=&base=`, `?craneo=`, elenco `galan`, `rizado` (foto de referencia del usuario). Pruebas
    `humanFaceVariety.test.ts`. Suite 474/474 antes de cráneo/arquetipos.
    **Hecho (cierre Etapa 10):** barba como capa de la piel (`humanBeardShell.ts`): copia la zona de barba de la
    HeadFaceMesh (máscara anatómica: bigote, mejillas bajo la línea de la mejilla, patillas, mentón, mandíbula, bajo la
    mandíbula; sin labios), la eleva 0.4–8 mm según estilo/largo, copia los morphs y comparte `morphTargetInfluences`
    (sigue jawOpen/visemas). Material semitransparente: alfa por vértice (0 en el borde) × mapa de vello procedural
    (`createBeardStubbleTexture`) + densidad por ángulo de visión (Beer-Lambert, `applyBeardGrazingDensity`: quitó el
    borde gris de la silueta). El constructor antiguo solo añade el volumen colgante de `barba_larga`.
    Cráneos medidos (índice cefálico, `scripts/.tmp/cephalic.ts`): neutro 85.5; dolicocéfalo 70.2; mesocéfalo 77.8;
    braquicéfalo 84.3; occipucio movido al polo posterior (antes la longitud no cambiaba: 22.9→22.8 cm; ahora
    occipucio prominente 23.6 vs nuca plana 22.3 cm). Rango del deslizador 0.92–1.24.
    Pose `brazos_cruzados` (compartida) resuelta numéricamente (`scripts/.tmp/crosssolve.ts`): la anterior dejaba las
    manos al frente. castQa aplica `performance.posePreset`, `?barba=`. Pruebas `humanBeardShell.test.ts` (4);
    facialEngine.test actualizado a la nueva arquitectura de barba. Suite 478/478.
- **HP2.3 en curso (2026-12-07):** objetivo y alcance en CLAUDE.md. Archivos previstos: `humanGeometry.ts`
  (escultor con edad facial), `humanPresets.ts` (proporciones infantiles, perfiles por edad), `StylizedHumanBuilder.ts`
  (brazos/piernas/articulaciones, ropa atlética), `humanGroomBuilder.ts` + `humanHairBuilder.ts` (biblioteca de
  peinados), `humanPlantedGait.ts` (carrera con fase de vuelo), producción nueva en `src/cinema/audioStudioDemo/`.
  Punto de recuperación: commit previo a HP2.3 (H-10, 01d3066 en gh-pages).
  - **Hecho (verificado):** (a) edad facial `humanFaceAge.ts` (childness/seniority desde edad narrativa o malla base;
    escultor, ojos, boca, orejas y proporciones leen el mismo morfo); arquetipos de rostro `FACE_ARCHETYPES` + looks
    por malla base `BASE_MESH_LOOKS` (piel, iris, peinado, ropa). (b) Biblioteca de peinados: `humanGroomBuilder.ts`
    construye los 31 estilos (cuero con línea de nacimiento + mechones + melena que cae con envolvente de
    hombros/torso + fleco + rizos + coleta(s) + chongo + trenza(s)); el constructor antiguo de picos se ELIMINÓ de
    `humanHairBuilder.ts` (respaldo en scratchpad). Referencia del cuerpo pasada desde `StylizedHumanBuilder.ts`.
    QA visual: `scripts/castQa` (`hairs=all`, `cast=...`). Pruebas: 424/424 (nuevas: `humanHairLibrary.test.ts` 5,
    `humanFaceAge.test.ts` 3). Pendiente visual: manchas en mejillas de pieles oscuras; rizados algo ruidosos.
  - **Hecho (verificado, commits b768a16 · 6d3c27a):** (c) extremidades anatómicas `humanLimbAnatomy.ts` (anillos
    deltoides/bíceps/tríceps/epicóndilos/rótula/gemelos, casquetes de codo y rodilla, tono por complexión/edad);
    (d) ropa atlética (`tirantes`, `top_deportivo`, `shorts_deportivo`, `leggings`, presets «Atlético · Correr» y
    «Gimnasio»; `hugRings` = prenda que sigue la anatomía); (e) carrera con fase de vuelo en `humanPlantedGait.ts`
    (`gaitRunness`, apoyo 0.31, muelle-masa, talón al glúteo, inclinación 0.21) — QA `scripts/gaitQa`.
  - **Hecho (video, #29):** producción «Carrera en la banqueta» `src/cinema/carreraBanqueta/` (variante
    `carrera_banqueta`: descriptor, Filmoteca, `?production=carrera_banqueta`, ANIMA). Sistemas NUEVOS compartidos:
    `humanRootPath.ts` (curva por distancia + perfil de velocidad exacto), `plantedGaitContactTimes` (pisadas de
    audio = contactos reales de los pies), `src/cinema/shared/sceneActorPerformance.ts` (voz→visemas→cuerpo→
    prosodia→parpadeo→mirada→locomoción por régimen, encuadres OTS/primer plano, guion desde semillas, tiempos de
    línea). Fábrica: el tronco de la marcha/carrera ahora llega también por la ruta de frames físicos
    (`StylizedHumanBuilder.applyPhysicalFrame`, peso de tronco 0.55→1 con la carrera); el visor viste al elenco por
    producción (`castOutfits` → `applyOutfitPresetPreservingIdentity`). Pruebas nuevas: `humanRootPath.test.ts` 3,
    `carreraBanquetaProduction.test.ts` 4. Plática conserva su evaluador propio (migrarla al compartido = pendiente).
  - **Exportación real (#29):** WebM determinista VP9+Opus 1280×720 24 FPS, 27,5 s, render 305 s (SwiftShader) →
    MP4 H.264 High + AAC 48 kHz (ffmpeg, rango TV, faststart) 6,8 MB; decodificación completa OK; audio media
    −18,8 dB, pico −0,5 dB. Revisión de fotogramas: carrera con vuelo y brazos doblados, frenado, primeros planos en
    3/4, salida por delante de Daniel. Suite completa 433/433, tsc OK. gh-pages 3b081fa (verificado sirviendo
    `git archive origin/gh-pages`: la producción carga sin errores).
  - **Hecho #33 (commits fef8d60 · 6424863):** cuerpo base en ropa interior + prendas por capas
    (`humanTorsoAnatomy.ts`, `humanGarmentLayers.ts`), física de tejido blando (`humanSoftTissue.ts`: un resorte
    amortiguado por región, desplazamiento en GPU con `softW`), controles «Forma del cuerpo» en Human Studio.
    Medido al trotar 3,2 m/s: busto grande 25 mm (3,5 Hz) en ropa interior, 10,8 mm con top deportivo; LOD2 ≈11–11,7k
    triángulos. Prueba `humanBodyLayers.test.ts` (7).
  - **Hecho #34 (commit e32bdde):** peso + % de grasa (pedido: «si pesa 100 kilos pero su porcentaje de grasa es 10
    debe verse bien dependiendo de su altura»). `humanBodyComposition.ts`: FM/LBM, FFMI/FMI vs referencia (hombre
    19/5, mujer 15.5/6.5, niño 12.5/3.5, mayores −1/+1.2), músculo → `wMul/dMul/limbMul` (sustituyen a la complexión) y
    tono; grasa → `bodyFat` de forma; deltas de busto/glúteos sobre la forma BASE (`resolveBodyShapeBase` vs
    `resolveBodyShape`); `solveBodyCompositionCalibration` (humanPresets) calibra los contornos al volumen real
    (Siri) frente a la referencia de la misma estatura: error <0,3 % medido, k ∈ [0.8, 1.25]. Pliegue del vientre
    (`creaseY/creaseR`, opción `crease` por capa: prendas sueltas por fuera caen sobre la panza). Reparto de grasa
    recalibrado (mujer 60→90 kg: cintura ×1,39, cadera ×1,24, muslo ×1,18). UI: casilla «Peso y % de grasa
    reales», deslizadores, lecturas (IMC, masas, FFMI/FMI, referencia, contorno). castQa `id:100kg@10@1.80m`.
    Pruebas: `humanBodyComposition.test.ts` (7). Suite 447/447, tsc OK. Visor de Human Studio verificado: se
    reconstruye al cambiar peso/% (antes parecía que no por la espera de SwiftShader).
  - **Siguiente:** publicar gh-pages; luego INF3.0 informe final + ZIP; HP3-05 (Plática al evaluador compartido).
- **Actualización:** INFRASTRUCTURE 3.0 (mantenimiento estructural) · 2026-12-07
- **Avance estimado INF3.0:** ~88 %
- **Completado:** Memory 1.0; #20; 21a; 21b gestor; 22a controlador; 23 descriptores + ANIMA; 24a BASE_URL +
  Centro de Exportación; 21c memoria (#5, `PacketSpool`) + H-06; 21d Subtitle Studio y Narrativa al gestor, A-03,
  A-05, A-06; 24b Filmoteca 2.0; progreso del gestor persistido cada 2 s; #4 LIMITACIÓN DOCUMENTADA (diseño en
  KNOWN_ISSUES); **4K UHD (2160p)** pedido por el usuario; H-07 validador fMP4; H-08 MediaRecorder H.264+Opus;
  H-09 enlace directo a workspace (área inicial desde `initialAreaForWorkspace`).
- **Exportaciones reales verificadas (#25, SwiftShader, ffprobe + decodificación completa + volumedetect):**
  | Caso | Render | Archivo |
  |---|---|---|
  | Voz Viva 16 s 16:9 480p rápido | 26,5 s | WebM VP9+Opus 854×480, 384/384, 0 errores |
  | Voz Viva 16 s 9:16 | 32,7 s | 480×854, 384/384 |
  | Voz Viva completa 41,6 s | 67,1 s | 998/998 |
  | Plática 21,5 s 720p equilibrado | 187,3 s | 516/516, pico −0,4 dB |
  | Voz Viva 16 s **1080p** cinematográfico 30 FPS | 114 s | 1920×1080, 480/480, 10,8 MB, pico −0,8 dB |
  | Voz Viva 16 s **4K UHD** 24 FPS | 311,7 s | 3840×2160, 384/384, 33,2 MB, pico −0,8 dB |
  | Subtitle Studio segmento 8,4 s | 8,6 s | MP4 H.264+Opus 720×1280, 252/252, audio −7,3 dB pico |
  | Subtitle Studio fallo de audio simulado | — | AUDIO_REQUIRED + botón; con elección explícita: MP4 sin pista de audio y aviso |
  Comportamiento: F404 highlight 45 s OK; recarga a mitad → «Interrumpido»; cancelar + reintentar → 384/384;
  IndexedDB fallida → archivo entregado con aviso «solo en memoria».
- **Móvil (emulación iPhone 11 en Chromium, NO Safari real):** vertical/horizontal × Simple/Pro: sin desbordamiento
  horizontal en Inicio, Exportar, Filmoteca y Voz Viva; botón de exportar y «Abrir producción» pulsables; 0 errores.
- **Errores abiertos:** #4 (limitación documentada). Prueba en Safari real no disponible en este entorno.
- **Última prueba:** tsc OK; suite 416/416 (dic-07). Build OK.
- **gh-pages publicado:** commit 1486363 (build `--base ./` de 8cabb9b). Verificado sirviendo la rama desde la
  subcarpeta `/Anima-3D-studio/`: Centro de Exportación carga, selector con 720p/1080p/4K, 0 recursos 404, 0 errores.
  (github.io no es accesible desde este contenedor: no se pudo abrir el sitio en vivo.)
- **Siguiente acción exacta:** informe final INF3.0 + ZIP con raíz `vizualisador 3D` (excluir `.git`,
  `node_modules`, `dist`).

---
# Historial (no borrar)

## Voice Engine 2.0

Proyecto extraído en `/home/user/work_src`. Scratch: `/tmp/claude-0/s/281829471803/scratchpad`.

## 1. Auditoría (COMPLETADA) — causas reales de artificialidad en Voice 1.1
Archivo: `src/audio/voiceEngine.ts` (3380 líneas). Secciones: perfiles L573-1111, identidades L1146-1352,
FX `applyVocalEffectsChain` L1359, fonemas/formantes L1611, G2P `textToSpanishPhonemes` L1698,
legacy tokenizer L2050, resonadores L2157/2187, duraciones L2216, `synthesizeSpanishVoiceV11` L2253-2824,
`synthesizeSpanishVoiceV1Legacy` L2830, dispatcher `synthesizeSpanishFormantVoice` L3101, cache L3172,
`encodePcmToWavBlob` L3298.

Hallazgos (1.1):
1. Pausa de 28 ms al final de CADA palabra → habla "palabra por palabra".
2. Envolventes de amplitud por segmento (ataque 12 %/caída 14 % en vocales, sin() en glides/nasales)
   → caídas de energía entre todos los fonemas (staccato robótico).
3. Discontinuidad de formantes: consonante termina al 55 % hacia la vocal, la vocal reinicia desde el
   locus consonántico (prevT) → saltos/"gorjeo".
4. Capa `depth` en voces humanas (profileDepth*0.28): lee `input[i*0.76]` → copia fantasma
   desfasada y desincronizada creciente (Pedro ~7.6 %, Mateo ~10 % mezcla). Artefacto grave.
5. Pulso glotal con salto en el pico (0.64→0.28) y retorno suave sin cierre abrupto → zumbido/sordo.
6. Ancho de banda de formantes fijo y estrecho (55-95 Hz) → timbre metálico.
7. Prosodia: declinación lineal + bump sin() en tónica + LFO senoidal constante (5.2 Hz) y temblor
   senoidal → periodicidad mecánica. Sin acentos tonales alineados (L+>H* español), sin downstep,
   sin alargamiento final, sin énfasis, ritmo uniforme.
8. Duraciones fijas por clase (tónica 132 ms/átona 88 ms); sin alargamiento prepausal ni tempo de frase.
9. Jitter/shimmer a tasa de muestra (ruido FM/AM), aspiración no sincronizada con ciclo glotal.
10. Identidad = sólo F0 + escala uniforme del tracto + breath/rasp → "misma voz transpuesta".
11. Emociones = multiplicadores globales (pitch/vel/energía/aire) + estilo de contorno.
12. Normalización con tanh (gain≤4.2) + tanh en FX → saturación leve en picos.
13. G2P: espirantización sólo intra-palabra; sin asimilación nasal (n→m/ŋ), sin sonorización de /s/,
    sin enlace entre palabras.
Se conserva: G2P base, tabla de formantes, visemas, WAV, caché, FX de criaturas, legado 1.0.

Dependientes: `dialogueEngine.ts` (engine fijo 'formant_es_mx' L339), `dialogueScheduler.ts`
(`cleanDialogueDisplayText` sólo limpia [pausa]/[respiro]), producciones cinema con
'formant_es_mx' fijo (históricas, se quedan en 1.1). ElUltimoGolpeWorkspace L1172 tiene selector de motor.
Demo base reutilizable: `src/cinema/audioStudioDemo/` (Frecuencia 404: observatorio, rigs Elena/Daniel).
`Frecuencia404Viewport` llama `evaluateFrecuencia404Scene` internamente (L604) y exporta video con
`exportUniversalVideo` (productionKind 'frecuencia_404').

## 2. Decisiones técnicas
- Investigación: neural (Piper/Kokoro/MeloTTS ONNX) descartado como motor principal: modelos 60-80 MB,
  phonemizer espeak-ng GPL, sin control de emoción/identidad por personaje, HF bloqueado en este
  entorno (no verificable), cadena síncrona. Se documenta como evolución futura opcional.
- Motor C = nuevo `formant_es_mx_v2` (Voice Engine 2.0) en `src/audio/voiceEngine2/`:
  fuente glotal LF (Rd), aspiración pulsada, pistas de parámetros continuas con coarticulación,
  cascada F1-F5 + par nasal + rama paralela de fricación, prosodia por frases (acentos L+>H*,
  downstep, contornos ES-MX, énfasis), modelo de duración con alargamiento final, actuación emocional
  multiparámetro con intensidad sutil/moderada/intensa, identidades enriquecidas.
- Criaturas/robots/entidades con engine v2 → enrutan a 1.1 (preservar carácter).
- Producciones históricas siguen en 1.1; nuevas (demo, Voice/Dialogue Studio) usan v2 por defecto.

## 3. Tareas
- [x] Auditoría
- [x] Voice Engine 2.0 núcleo
- [x] Integración dispatcher/caché/dialogue engine (campo engine opcional en guion)
- [x] Emociones nuevas (vergüenza, sorpresa, afecto, sarcasmo, cansancio) + niveles intensidad
- [x] Laboratorio A/B/C en VoiceStudioWorkspace
- [x] Demo Elena+Daniel (30-45 s) reutilizando viewport de observatorio
- [x] Muestras WAV A/B/C + análisis (espectrogramas, F0)
- [x] Tests nuevos + regresión + tsc + build + prueba navegador
- [x] Informe de investigación + renombrar + ZIP

## 4. Pruebas
- Base inicial: 325/325 OK; tsc OK. Final: 336/336 OK (11 nuevos), tsc OK, vite build OK (ver sesión 3).

## Progreso (sesión 2 — tras compactación)
- [x] Núcleo `src/audio/voiceEngine2/` creado: lfGlottal, phonology, performance, planner, renderer, index.
- [x] Integración en voiceEngine.ts: provider `formant_es_mx_v2` (+capabilities, recomendado), `emotionIntensity` en request,
      emociones nuevas dominio `acting` (verguenza, sorpresa, afecto, sarcasmo, cansancio), `ACTING_VOICE_EMOTIONS_V2` (15),
      `isVoiceV2HumanProfile`, dispatcher v2 antes de normalizar etiquetas (criaturas → 1.1), caché con level/pause/timbre.
- [x] tsc OK tras integración.
- [x] Calibración con WAV + análisis espectral.
- [x] Calibración espectral/prosódica (medida con LPC, amplitudes de formantes, niveles por segmento):
  - BUG LF: mezclar 2 tablas con distinto te creaba filtro peine (nulo 2-3 kHz). Ahora tabla más cercana por ciclo, paso Rd 0.05.
  - LF_RA_SCALE=0.5 (pendiente fuente ≈ -6 dB/oct), Rd modal de identidades bajado (~0.8-1.12).
  - Anchos de banda vocálicos más estrechos (B2=50+0.025F2, B3=60+0.03F3, B4 200, B5 260) + corrección de polos superiores (shelf +7 dB @2.5 kHz·escala).
    /a/ Pedro: L2-L1 ≈ -10, L3-L1 ≈ -24…-32 dB (Peterson&Barney ≈ -5/-27). Elena: -4.8/-23.9.
  - Fricativas recalibradas vs vocal tónica: s ≈ -16 dB (centroide 6.3k ♂ / 7k ♀), f ≈ -25, x ≈ -22, tʃ ≈ -16.
  - Prosodia: valle parcial entre acentos próximos (antes se aplanaba), frontera anclada a última porción sonora,
    RANGE_GAIN 1.3, TEMPO_BASE 0.88 (≈5.5-6 síl/s), subida sí/no acotada. Sonoridad objetivo 0.125 RMS (≈ B).
  - Scripts de análisis en scratchpad: synth.ts, analyze.py, lpc.py, famp.py, seglev.ts, plan.ts.
- [x] Dialogue Engine: `voiceEngine?` y `emotionIntensity?` por turno/guion (históricos → 1.1). Subtítulos: limpieza de todas
      las etiquetas `[...]` y `*énfasis*` (scheduler + activeText). 325/325 tests OK.
- [x] UI: Voice Studio (motor 2.0 por defecto, grupo "Actuación Voz 2.0 (15)", nivel sutil/moderada/intensa, pestaña
      "Laboratorio A/B/C · Voz 2.0" → `src/audio/VoiceLabABCPanel.tsx`; contenido en `voiceEngine2/labContent.ts`).
      Dialogue Studio: selector de motor por guion. El último golpe: opción 2.0 por línea.
- [x] Demo Elena+Daniel (src/cinema/vozViva/).
- [x] Demo «Voz Viva» (src/cinema/vozViva/vozVivaProduction.ts): 10 turnos Elena/Daniel en v2, 41.6 s, 0 solapes,
      validación de exportación OK. Variante `variant="voz_viva"` del Frecuencia404Workspace (props opcionales
      `evaluateScene`/`productionKind` en el viewport; `initialCursorSec`/`sfxCueIds` opcionales en el proyecto;
      motor por turno en renderFrecuencia404MasterAudio, histórico sigue en 1.1). Cámara calculada con la posición
      real de los actores (el hablante siempre en cuadro). Filmoteca: entrada `voz_viva_demo`; URL `?production=voz_viva`.
- [x] Export real en Chromium headless: highlight 16 s (854×480, 25 s de render) y completo 41.6 s 1280×720
      WebM VP9+Opus 16.1 MB; pista de audio decodificada: estéreo, RMS 0.124, pico 0.92.
      Video guardado en scratchpad `voz_viva_v2_demo.webm` (copiar a docs/audio/voice_engine_2/demo/).

## Sesión 3 — cierre
- [x] Recalibración final según métricas medidas en las muestras: `LF_RA_SCALE` 0.5 → **0.35**, shelf HPC +7 → **+9 dB**,
      /s/ suavizada (exceso 5-12 kHz en espectro a largo plazo): nivel -5 dB, forma `[[S,1500,1],[S·1.3,2000,0.3],[S·0.62,1000,0.2]]`.
- [x] Identidades diferenciadas por `formantScale` (Daniel más agudo/joven, Mateo más grave, Bruno nasal-brillante) y Rd.
- [x] Heurística de vocativo corregida (palabra capitalizada al inicio de frase solo cuenta si no es función y hay contexto).
- [x] Muestras: `scripts/voiceEngine2Samples.ts` → 73 WAV + `indice_muestras.csv` en `docs/audio/voice_engine_2/samples/`.
      Análisis (espectrogramas A/B/C, métricas) en `docs/audio/voice_engine_2/analysis/`.
- [x] Demo exportada: `docs/audio/voice_engine_2/demo/voz_viva_v2_demo.webm` (1280×720, 41.6 s) + `voz_viva_v2_master_mix.wav`.
- [x] Informe: `docs/audio/VOICE_ENGINE_2_0_INFORME.md`. CHANGELOG: `docs/unified_studio/CHANGELOG.md`.
- [x] Renombrado a «vizualisador 3D»: package.json (`vizualisador-3d`), bun.lock, metadata.json, `<title>`, README, carpeta raíz del ZIP.
- Pruebas finales: tsc OK · 336/336 tests · vite build OK · UI del laboratorio y export probados en Chromium headless.

### Limitaciones abiertas / evolución
- Sin escucha humana ni ASR en este entorno (HuggingFace/Whisper/Vosk bloqueados): la naturalidad se validó con métricas
  objetivas (LPC, inclinación espectral, niveles por segmento, F0), no con MOS/inteligibilidad medida.
- Formantes sigue siendo síntesis paramétrica: mejora clara frente a 1.1 pero no alcanza a un TTS neuronal.
- Futuro: proveedor neuronal opcional (Piper/Kokoro ONNX vía onnxruntime-web, carga diferida) detrás de la misma interfaz,
  con 2.0 como respaldo; prueba de escucha MOS A/B/C; difonos reales ES-MX para consonantes oclusivas.

---
# HUMAN PRESENCE 2.1 — Facial integration, low-poly humanization & natural acting
Brief del usuario (resumen): humanizar personajes low poly (Elena, Daniel, Pedro, plantillas), corregir boca
superpuesta (labios integrados, mandíbula, dientes/lengua), visemas, ojos/miradas/parpadeo, microexpresiones,
cejas/expresiones coordinadas (sonrisa leve/amplia, nervios, vergüenza, confusión, afecto, sorpresa, risa, alivio,
incomodidad, curiosidad, escucha), Human Performance 2.1 (peso, caminar, sentarse, teléfono, gestos, suspiros),
manos. Producción «Plática antes de entrar» (45-70 s; cámaras: primer plano, medio, reacción, sobre hombro, manos,
abierto final; entorno exterior con banca/entrada y luz cálida). Validar con render y exportación reales.
Referencias: docs/human_presence_2_1/referencias/ (hojas Daniel: camiseta verde, pantalón azul marino, botas café,
pelo despeinado; Elena: camisa morada remangada, playera blanca, cargo olivo, botas, coleta alta ondulada, pecas).

## HP2.1 — Auditoría (en curso)
Causas raíz confirmadas (render QA `scripts/faceQa/` → capturas en scratchpad hp21/before):
- Cabeza = esfera deformada cerrada (`createStylizedHeadGeometry`), SIN abertura bucal. La boca es un grupo de mallas
  sueltas delante de la piel (`MouthRig` en StylizedHumanBuilder ~L919): labios = tubos (`createRealisticLipGeometry`)
  a +4.5 mm, cavidad = elipsoide oscuro opaco sobre la piel, dientes = cajas delante, «O» de sorpresa = disco+toro a
  +7.5 mm (calcomanía literal, se intercambia con visibilidad → salto). Mandíbula (`jawPivot`) solo gira dientes/lengua:
  barbilla y piel no se mueven al abrir. El labio inferior se desliza sobre piel estática.
- Visema MBP no cierra si la emoción abre la boca (alegría 0.32 → jaw 0.18): `lipPress` existe en HUMAN_VISEMES pero no se usa.
- Ojos felices (alegría/risa ≥0.62): oculta globos y párpados y muestra arcos negros (calcomanía).
- Sin deformación de mejillas/comisuras: tristeza/vergüenza ≈ neutral; sonrisa = escala del tubo.
- Cejas = barras delante de la frente, se mueven en línea recta (no siguen la superficie).
- Parpadeo/mirada: `evaluateBlinkWeight` + dardo senoidal; la mirada no sigue objetivos 3D ni hay acoplamiento párpado-ojo.
- Tris: Elena 11 974, Daniel 9 998, Pedro (preset humano) 9 810. Cabeza lod0 ≈ 1 176.
- Producciones aplican `PhysicalActorFrame` (1 expresión + 1 visema discreto + yaw/pitch) → `applyPhysicalActorFrame`.

## HP2.1 — Decisiones de arquitectura
1. `src/humanStudio/humanFaceMesh.ts` (nuevo): cabeza = UNA malla con topología propia: rejilla lat-long no uniforme
   (densa en el rostro) + parche radial de boca (anillos tipo orbicular) con hendidura labial real (vértices
   superior/inferior separados), labios esculpidos en la propia piel (color por vértice: piel→bermellón→labio interno),
   saco bucal interior continuo (no superpuesto) y 13 morph targets: jawOpen (rotación sobre bisagra ATM), smileL/R,
   frownL/R, pucker, wide, press, lowerLipTuck, upperLipRaise, chinRaise, mouthShiftL/R (+ normales por morph).
   UV con la convención de SphereGeometry (la textura facial sigue funcionando; wrapS=Repeat).
   Dientes superiores fijos a la cabeza; inferiores + lengua en `jawPivot` en la MISMA bisagra/ángulo que el morph.
2. `humanFaceSolver.ts` (nuevo, puro y testeable): expresiones + visemas (mezcla con coarticulación) + estado facial
   universal + canales directos → pesos de morph, mandíbula, párpados, cejas. MBP/press cierra aunque la emoción abra.
3. Ojos: sin intercambio a arcos «^ ^» (sonrisa = párpados + mejillas), acoplamiento párpado-mirada, parpadeo natural
   (intervalos pseudoaleatorios, cierre rápido/apertura lenta, dobles), mirada a objetivo 3D con convergencia.
   Cejas pegadas a la superficie de la frente.
4. `humanFacePerformance.ts`: generadores deterministas (parpadeo, sacadas, desvíos de mirada, escucha activa,
   asentimientos ligados al habla). 5. Capa corporal conversacional reutilizable (peso, respiración, gestos de
   ritmo, manos con mezcla de poses y micro-movimiento). 6. Producción nueva reutilizando el viewport/workspace de
   Frecuencia 404 con `environment="entrada_calida"`.

## HP2.1 — Implementación (avance 1: rostro)
Hecho y verificado (render QA `scripts/faceQa` + pruebas):
- **Malla facial integrada** `humanFaceMesh.ts`: una sola malla de cabeza con parche radial de boca, rendija labial
  real, labios esculpidos + color de vértice, bolsa bucal cerrada, 13 morphs relativos con normales. Dientes
  superiores en la cabeza; inferiores + lengua en `jaw_pivot` → grupo `lower_teeth_and_tongue` (nombre histórico).
  `FACE_JAW_MAX_RAD` 0.21 → **0.26** (Hotfix 01.4.1 exige >0.2 rad con jawOpen 0.8; habla ≈5–11°).
- **Caja de la cabeza ajustada**: `computeBoundingBox()` de three.js SUMA los 13 morphs relativos → cabeza +6 cm
  (calvo 1.85 m en vez de 1.75 m). Ahora caja = reposo ∪ cada morph por separado.
- **Solver** `humanFaceSolver.ts` + **actuación** `humanFacePerformance.ts` (parpadeo natural, sacadas, desvío al
  pensar, asentimientos, coarticulación `blendVisemeCues`).
- **Párpados = esferoides (y=z) alrededor del eje de giro**. Causa raíz del "blanco sobre el párpado" al sonreír:
  el párpado escalado (1,0.8) giraba como elipsoide rígido y su eje corto dejaba pasar la esclerótica (0.98).
  Ahora: párpado sup. (1.10,0.86,0.86), inf. (1.08,0.9,0.9), esclerótica (1.06,0.84,0.74), ángulos recalibrados
  `UPPER_LID_OPEN_RAD=-1.19`, `LOWER_LID_OPEN_RAD=0.92` (bordes a la misma altura que antes). Prueba de contención:
  falla con la geometría vieja (1.186) y pasa con la nueva.
- **Línea de nacimiento del cabello** (`hairlineSpecForStyle`, `applyHairline` en `humanHairBuilder.ts`): el frente
  del casquete se ajusta a la piel real (`createFrontSurfaceSampler` invierte el escultor) y nace de la frente.
  Raycast: antes pelo visible hasta y≈0.07 con ceja en 0.077 (las tapaba); ahora y≈0.104–0.110 (Daniel/Elena/Pedro).
- Mallas nombradas para QA/pruebas: `HeadFaceMesh`, `FaceBrow`, `EyeSclera`, `EyeUpperLid`, `EyeLowerLid`.
- faceQa: parámetros `tint=Nombre:hex`, `hide=Nombre`, `lod=0|1|2`.
- Pruebas: `src/humanStudio/humanPresence21.test.ts` (14). Actualizadas: saltoMirador (sin pegatinas; párpados y
  morphs reales), humanStudio (32 expresiones), characterCreator (pasa con la caja ajustada).
- Tris: Elena 11 858, Daniel 9 882 (LOD0); Elena LOD1 9 698; Daniel LOD2 5 966.
Pendiente: capa corporal conversacional + dedos, producción «Plática antes de entrar», export, informe, ZIP.

## HP2.1 — Implementación (avance 2: cuerpo, set, producción)
- **Capa corporal conversacional** `src/humanStudio/humanConversationBody.ts`: temperamentos (`daniel_nervioso`,
  `elena_tranquila`, `neutro`), cambio de peso, respiración, gestos de ritmo ligados a la energía del habla, escucha
  (asentir, inclinar, acercarse), 12 acciones con envolventes (`ajustar_ropa`, `mirar_telefono`, `guardar_telefono`,
  `manos_nerviosas`, `manos_juntas`, `saludar`, `risa`, `suspiro`, `nuca`, `tocar_brazo`, `senalar`, `sentado`).
  **IK analítica exacta de dos huesos** `solveArmJointsExact` (la heurística del builder fallaba cerca de la línea
  media). Salida `armActive{L,R}` para conservar el balanceo de brazos al caminar cuando las manos están libres.
- QA de cuerpo: `scripts/bodyQa/` (`QA=bodyQa node <scratchpad>/qa_shot.cjs out.png "char=..&states=.."`).
- Rig: `PhysicalActorFrame.locomotionArmsWeight` (balanceo de brazos del ciclo de marcha, 0 = compatibilidad).
- Timeline genérico: `Frecuencia404Project.customSfxCues` (anclas `after_last_dialogue`) y `tailPaddingSec`;
  `EvaluatedFrecuencia404Actor.holdingPhone`, `EvaluatedFrecuencia404Scene.setState.doorOpen`.
- Set `src/cinema/platicaEntrada/entradaCalidaSet.ts` (fachada «La Aurora», banca, toldo, faroles, luz cálida).
- Producción `src/cinema/platicaEntrada/platicaEntradaProduction.ts` (guion 12 líneas, bloqueo, expresiones por
  línea, mirada al otro con desvíos, 19 planos con fusión de cortes <1.3 s, SFX propios). tsc OK.
Siguiente: bisagra de la puerta a la derecha; viewport (`environment`, LOD0, teléfono, puerta); workspace
`variant="platica_entrada"`; ruta App + Filmoteca; pruebas; export WebM; informe; ZIP.
- (avance 2b) Integración: viewport `environment="entrada_calida"`, `characterLod`, teléfono en socket de mano
  (visible con `holdingPhone`), puerta con `setState.doorOpen`; workspace `VARIANT_META` (`platica_entrada`);
  App `?production=platica_entrada`; Filmoteca `platica_entrada`. Acción nueva `tomar_manija` (agarre + IK a la
  manija real: `entradaDoorHandleWorld(u)` pura = geometría del set). Puerta: bisagra derecha, abre hacia dentro,
  curva empuje→giro libre con velocidad continua (`platicaDoorOpenAt`).
- Causas raíz corregidas tras render: (1) objetivos de mano «de torso» no seguían a la pelvis al sentarse (teléfono a
  la altura del pecho de pie) → `ArmTarget.anchor` ('torso'|'root') + desplazamiento real de pelvis; salida
  `handTargets`. (2) Fachada sólida detrás de la puerta (al abrir se veía pared y entraban atravesándola) → vano real.
  (3) OTS tapaba al sujeto (desplazamiento lateral 0.3 m) → 0.55/0.74 m. (4) Toque con brazo recto → Elena se acerca
  y se encaran. (5) Plano de puerta con Elena tapando → cámara frontal; salida desde la izquierda (hoja no tapa).
- Duración real con voz 2.0: 51.0 s, 12 líneas, 0 solapes, 19 planos (mín. 1.40 s).
- Preview: `<scratchpad>/platica_shots.cjs "t1,t2" outdir 1600 860` + `grid.py`.
- (avance 3: validación) Pruebas nuevas: `src/humanStudio/humanConversationBody.test.ts` (7, FK real del rig: palma
  <3 cm), `src/cinema/platicaEntrada/platicaEntrada.test.ts` (5). Suite completa **362/362**, tsc OK, build OK.
  Docs: `docs/human_presence_2_1/INFORME_HUMAN_PRESENCE_2_1.md`, capturas en `docs/human_presence_2_1/capturas/`
  (antes/después de rostro de Elena/Daniel/Pedro, 11 cuadros de la producción, hojas de cuerpo). CHANGELOG y
  CLAUDE.md actualizados. Export WebM OK: 1280×720 VP9+Opus 24 fps, 51.0 s, 22.1 MB, 361 s (SwiftShader) → docs/human_presence_2_1/platica_antes_de_entrar_hp21.webm.
  Hecho: informe §8, `scripts/_diag/` borrado, ZIP `vizualisador 3D` regenerado.

## HP2.2 — Semirrealista (nueva misión, decisión del usuario)
Usuario: «hacer los humanos más realistas… se ven re culeros todavía… y mejorar animaciones». Respuestas:
nivel **semirrealista animado**; **calidad alta + versión ligera** (LOD auto en iPhone); priorizar **caminar,
cuerpo en conversación, cara al hablar, manos y dedos** («cuando agarren algo cada dedo tenga su función»).
Tareas #13–#18. Sustituye la regla «low poly» de HP2.1.
- (#13 auditoría, renders `<scratchpad>/hp22/before/`) Causas raíz del aspecto «muñeco»:
  1. **Proporciones de caricatura**: cabeza = 0.172·altura (5.7 cabezas), ancho 0.85–0.88·alto (Elena 25 cm de ancho;
     real ≈15.5 cm, 7–7.5 cabezas). El cuello real (r 5.7 cm) se ve «tubo» por la cabeza gigante. `humanPresets.ts:1319`.
  2. **Ojos de anime**: radio 0.132·headW (Elena 2.65 cm; real ≈1.2), iris 0.64·R (real ≈0.49), sobresalen de la
     cara (sin cuenca real), catchlights pintados (2 círculos blancos) en `createRealisticIrisTexture`, esclerótica
     blanca pura, delineado en cono («ala») para Elena. `StylizedHumanBuilder.ts:822-940`.
  3. **Cejas-bloque**: loft de 4 anillos con sección gruesa. **Nariz pegada**: malla aparte en cuña (no nace de la
     cara). **Rostro sin estructura ósea**: elipsoide + mejillas de «manzana» (sin arco superciliar, pómulo ni puente).
  4. **Facetas**: `flatShading:true` en ropa (top, bottom, suela...) + loft con costura de normales en el frente
     (s=0/segs duplicados) y tapas que comparten vértices con el anillo; pocos anillos verticales (silueta poligonal).
  5. Pelo (coleta «papel arrugado», pico en Daniel), manos-manopla, caminar mecánico: pendientes de leer (#15–#17).
  Malla facial LOD0 36×26 (2368 tris): insuficiente para nariz esculpida → subir densidad con muestreo concentrado.
- (#14 avance 1 — rostro/pelo, renders `<scratchpad>/hp22/a1/`) Hecho:
  - Proporciones `humanPresets.ts`: cabeza 0.148·altura (adulto ≈6.7 cabezas), ancho 0.74/0.76·alto, fondo 0.86,
    cuello 0.27·headH, radio 0.30/0.33·headW. (Tests de «~5.6 cabezas» quedan obsoletos por decisión HP2.2.)
  - `makeHeadSculptor` reescrito (`humanGeometry.ts`): plano facial, frente vertical, sienes, arco superciliar,
    cuencas (`HEAD_EYE_SOCKET_U`), pómulos, nariz ESCULPIDA en la piel (nasion→dorso→punta→alas→fosas, subnasal fijo en
    t≈−0.205 justo encima del parche bucal), mandíbula ancha, mentón proyectado, **sin papada** (piso submentoniano
    aplanado a −0.8·ry; el cuello entra hasta −0.73·ry). Opción `sculptNose` (default true). Nariz-pieza eliminada.
  - Malla facial: rejilla 60×44 / 40×30 / 24×18 con densidad gaussiana extra en nariz (φ σ 0.24) y θ 1.48/1.68;
    anillos bucales 48/32/20. LOD0 ≈5.6k tris de cabeza.
  - Ojos: R = 0.088·headW (Elena ≈1.8 cm), iris 0.52·R, en cuenca (eyeZ = superficie − 0.3·R), esclerótica #eee7df,
    sin catchlights pintados, pestañas = tubo sobre el borde real del párpado (gira con él: `lashArcs.rotation.x =
    uLid.rotation.x`), sin «ala» de delineado. Cejas = `createNaturalBrowGeometry` + `createBrowHairTexture` (alfa de vellos).
  - Pelo: NUEVO `humanGroomBuilder.ts` (Elena coleta alta / Daniel despeinado): cuero sobre la cabeza esculpida con
    línea de nacimiento por peinado, polo en la coleta/remolino, textura de hebras con borde alphaTest, mechones
    fusionados (1 draw call), coleta en racimo con espina en S + liga fruncida + pivote secundario. LOD: 72×30/44×18/26×10,
    mechones 120/60/14 (Elena) 130/68/16 (Daniel); LOD0 físico anisótropo con especular cálido. `hairRig.dispose`.
    Otros peinados (Pedro, etc.) siguen con el sistema anterior.
  - Orejas: `createStylizedEarGeometry(size, lod)` = cuerpo aplanado + concha + hélix (mergeGeometries), scale.x = s.
  - Piel: `makeSkinMat` físico con sheen cálido (LOD 0–1). Pecas procedurales finas. Labios 0.14 (antes 0.105).
  - Pendiente rostro: editor tipo Sims (#19); revisar en producción (luz real).
- (#15 avance 1 — cuerpo) `createLoftedMeshGeometry(rings, radial, capB, capT, subdivisions)`: subdivisión cúbica
  acotada (`subdivideLoftRings`), tapas con vértices propios y costura con normales promediadas. Builder: wrapper
  `loft()` con calidad por LOD (radial ×1.7/×1.3/×1, subdiv 2/1/0); chaqueta abierta 30/22/12 segmentos con anillos
  subdivididos. `flatShading` desactivado en toda la ropa. Anchos anatómicos: torso masc. 0.19·h (antes 0.205×1.05),
  cintura fem. 0.86·pecho (antes 0.70 → avispa), hombros 0.104/0.118·h. Pruebas obsoletas actualizadas (6.2–7.4
  cabezas; presupuesto facial 7000/3600/1400). Suite 362/362 tras el cambio de rostro (antes del cambio de torso).
- (#16 HECHO — manos y agarre por dedo) `humanHandBuilder.ts` reescrito: cadenas FK por dedo (3 falanges, pulgar
  oponible), malla con tenar/hipotenar/uñas, `solveFingerGrasp` (MCP→PIP(+DIP 0.68)→DIP hasta contacto con SDF
  esfera/cilindro/caja/cápsula). Fase de SALIDA: si el dedo abierto ya penetra, mueve el nudillo en la dirección en
  que la penetración disminuye (hiperext. ≤0.4 rad o flexión) y elige la salida más cercana al reposo; DIP sin contacto
  conserva el acople (no «gancho» al aire). Integración: `frame.leftGrasp/rightGrasp` (world/socket) → `applyHandGrasp`.
  - Capa corporal (`humanConversationBody.ts`): `ArmTarget/ConversationBodyAction` + `grip` (punto de la MANO que cae en
    el objetivo; antes el objetivo era el eje del antebrazo → el objeto quedaba dentro de la mano), `palmFacing` (giro de
    antebrazo φ ±1.45 + flexión de muñeca ψ ±1.0, descomposición Ry·Rz), `surface` (cápsula: el contacto se elige en el
    contorno donde la palma ALCANZABLE queda plana) con despegue según la normal al llegar/retirarse, `pole` por acción.
    `armChainFromPose` (FK con el modelo de la IK exacta; verificada contra el rig: error < 6 mm).
  - Producción: teléfono girado (pantalla→+X, largo→índice, 13° en el plano para seguir la línea de PIP) + supinación
    de muñeca (−1.45) → dorso en la palma, dedos rodean el borde, pantalla a los ojos. Manija = caja real del set
    (0.04×0.2×0.05, gira con la hoja), agarre lateral (pulgar arriba). Brazo de Daniel = FK REAL de su pose (antes una
    estimación fija 6 cm desplazada dentro del torso); Daniel se evalúa antes que Elena. Codo de Elena [1, 0.2, −0.2].
  - Medido (agarres reales): teléfono 4 dedos a 2 mm, pulgar 0 mm; manija 4 dedos a 2 mm, pulgar 0 mm; mano en el brazo
    5 dedos 0–2 mm durante todo el gesto (antes −71 mm el pulgar). QA visual: `scripts/handQa/` (vite →
    `/scripts/handQa/index.html?shots=1:D:R,45.4:D:R,37.6:E:L&views=palm,thumb,eye,side2`).
  - Pruebas: `humanHandGrasp.test.ts` (6) + test de producción con rigs reales en `platicaEntrada.test.ts`. Suite 369/369.
  - Limitación: pulgar en el teléfono queda erguido junto al borde (contacto lateral), no sobre la pantalla.
- (#17 avance 1 — marcha) Auditoría medida en «Plática»: fase de marcha guiada por el RELOJ (`caminar_relajado` ≈ 3
  pasos/s) + barrido de apoyo con smoothstep → el pie de apoyo patinaba 1.45 m/s de media (pico 7.9) con el cuerpo a
  0.95 m/s; además los brazos se balanceaban en fase con la pierna del MISMO lado (bug de signo en el motor clásico).
  - NUEVO `humanPlantedGait.ts`: fase por DISTANCIA (`gaitCycleLength`: paso 0.68·pierna·v^0.42), apoyo β≈0.6 con pie
    fijo en el suelo y balancines talón→planta→metatarso, balanceo Hermite (aterriza con velocidad 0 respecto al suelo),
    pelvis limitada por el alcance de la pierna de apoyo (péndulo invertido, soft-min), Trendelenburg, giro de pelvis
    compensado en el muslo (pie recto), IK EXACTA de dos huesos para Euler XYZ (Rx·Ry·Rz), brazos opuestos.
  - Integración: `evaluateBiomechanicalLocomotion({..., phaseCycles, groundSpeed, gaitBlend})` (modos `caminar*`),
    `PhysicalActorFrame.locomotionPhase/Speed/Blend`; producción: `PathSample.walkSeg` + `plantedGaitFields` (zancada
    ajustada para empezar/terminar con un pie pasando junto al otro; mezcla en 22 cm de arranque/frenado).
  - Motor clásico (otras escenas): signo del balanceo de brazos corregido (opuesto a la pierna).
  - Medido con el rig real: patinaje del punto de apoyo 0.016 m/s medio (p90 0.022, pico 0.36 en giros), suela a
    0 ± 1 mm. QA visual: `scripts/handQa/?shots=5.0:E:L,...&views=body&ground=1`. Pruebas: `humanPlantedGait.test.ts`
    (4) + test de producción. Suite 374/374.
  - Limitación: al girar en marcha (inicio/fin de tramo) el pie apoyado gira con la raíz (picos ~0.35 m/s).
- (#17 avance 2 — cara al hablar) `evaluateSpeechProsody` (humanFacePerformance): acentos en tónicas (anticipa ~80 ms,
  cae ~0.26 s con cola a 0 en 0.6 s, prominencia alterna por ORDEN en la línea), subida final de cejas/cabeza en
  preguntas, inclinación lateral por frase. Integrado en la producción (cejas + cabeceo/tilt, ventana de línea).
  Medido Daniel 21.8–26.5 s: browLift medio 0.096 / p90 0.187 (antes 0), velocidad de cabeceo ×2.
  Bugs propios corregidos al probar: prominencia saltaba al salir una tónica de la ventana; corte brusco a 0.6 s.
- (#17 avance 3 — cuerpo en conversación) Auditoría: los gestos de habla eran un seno mezclado al ~40 % con el brazo
  colgante → la mano nunca salía de la cadera (filmstrip `hp22/body_talk.png`).
  - NUEVO `humanSpeechGestures.ts`: frases por pausas (> 0.22 s; > 2.4 s se parten), una unidad de gesto por frase
    (golpe/batuta, presentar palma arriba, precisión pulgar-índice, forma a dos manos, pecho, palmas arriba al cerrar
    preguntas) elegida por temperamento + semilla con sal por línea; fases McNeill: preparación ≥ 0.3 s, golpe ~100 ms
    antes de la 1.ª tónica, batutas en cada tónica, coarticulación directa entre unidades cercanas (0.6 s si la palma
    se voltea), retracción. Palma orientada con `palmFacing` (giro de antebrazo real), codo con polo propio. Reposo
    con manos juntas para temperamentos nerviosos (entra/sale con la línea).
  - `ConversationBodyInput.speechCues/speechQuestion`; la producción pasa la última línea hasta 0.9 s tras su fin
    (retracción suave; antes el gesto se cortaba de golpe al acabar el turno).
  - Composición de brazos en DOS CAPAS: gestos y luego acciones desde la pose resultante. Si ambas poses están lejos
    (ángulo de hombro > ~100°) la acción no se interpola desde el gesto (la slerp cambiaba de camino: 190 rad/s en un
    cuadro) sino que el gesto se retira primero; si están cerca se mezclan directamente.
  - `nuca` (preexistente): brazo colgante → nuca son ~180° → la slerp saltaba; ahora TRAYECTORIA (sube por delante y
    por encima del hombro, luego IK continua a la nuca) y ataque 0.95 s. `tocar_brazo` 0.9 s (antes llegaba en 0.2 s,
    un manotazo), `saludar` 0.55/0.65 s.
  - Marcha ↔ cuerpo (preexistente): la producción BORRABA las articulaciones del brazo con `armActive < 0.05` → salto
    al entrar un gesto/acción caminando. Ahora `PhysicalActorFrame.jointOverrideWeights` y el constructor mezcla por
    cuaternión desde la pose de la marcha.
  - Medido en toda la escena (velocidad angular real por cuaterniones, 60 fps): sin saltos de un cuadro; picos 12–18
    rad/s (pronación de palma arriba→abajo, mano a la nuca), antes 45–270 rad/s.
  - Pruebas `humanSpeechGestures.test.ts` (4): plan/pregunta/golpe antes de la tónica, peso pleno + continuidad,
    gesto→nuca sin saltos, prosodia. Suite 378/378. Diagnósticos: scratchpad `diag/gest.ts`, `gestvel.ts`, `nerv3.ts`.
- (#17 avance 4 — visemas O/U) El morph `pucker` comprimía la boca en vertical también en el labio y el borde de la
  abertura → O/U eran una ranura horizontal. Ahora la compresión vertical decrece por anillo (`PUCKER_VERTICAL`: piel 1
  → borde interior 0.08), más protrusión (dz 0.02); O jaw 0.56 + upperLipRaise 0.1, U jaw 0.3 + pucker 1. QA:
  `faceQa ?states=neutral,A,O,U` (`hp22/visemes_ou2.png`): O más alta/redonda, U abertura pequeña redonda y labios
  adelantados. Suite 378/378.
- #17 CERRADO. Limitaciones que quedan: pulgar del teléfono algo erguido junto al canto; picos de patinaje ~0.35 m/s
  al girar en marcha; la O aún es algo más ancha que alta.

## HP2.2 — Reutilización + «papada» (sesión dic-06, tras compactación)
- Regla del usuario: TODA mejora vive en sistemas compartidos (fábrica de humanos, Human Studio, motor de locomoción,
  perfil); las producciones solo consumen. Hecho: `humanPlantedGait.ts` (+ `plantedGaitFromRootPath`,
  `plantedGaitFromTime`, `plantedGaitSegmentFields`, `nominalWalkSpeed`); el motor usa marcha plantada en TODO modo
  `caminar*` por defecto (Human Studio, fábrica, variantes). Último Tren convertido (deslizamiento de pie 2.54/2.32 →
  0.078 Daniel / 0.190 m/s Elena; pie −1.5 mm vs 19.7 mm flotando). Pendiente: Salto al Mirador (5 tramos smoothstep,
  `buildIdleOrWalkFrame` ~l.830), El Último Golpe, extraer gestos/prosodia de habla y contacto de brazo a módulos
  compartidos. #19: falta `humanFaceFeaturePresets.test.ts`.
- Usuario (2.ª vez): «parece que tienen papada»; quiere a Elena/Daniel atractivos para videos y todo editable (Sims).
  Referencia: `docs/human_presence_2_2/referencias/cabeza_neutra_usuario.jpg` (cabeza neutra 3/4).
  Diagnóstico (renders `<scratchpad>/hp22/chin/`): la mitad inferior de la cabeza es medio elipsoide tan profundo como
  el cráneo; el «piso» aplanado a −0.8·ry forma una repisa del mentón al occipucio; el cuello (cilindro centrado en
  z=0) entra en medio → repisa delante (papada) y nuca colgante detrás. Además tercio inferior largo (boca uy≈−0.56,
  mentón −1; ref.: ojos −0.06, base nariz −0.42, boca −0.68), nariz de perfil larga/puntiaguda, cara inferior ancha.
- (r2 HECHO, todo en sistemas compartidos) `humanGeometry.ts`: `HEAD_FACE_LAYOUT` (canon Loomis: ojos uy 0,
  subnasal ojo−0.42, boca −0.305·headH, cabeza +0.07·headD delante del cuello, oreja y −0.06·headH / z −0.075·headD),
  `headMouthY` (fuente única escultor + malla bucal), `headNeckColumn` + `HeadSculptOptions.neck`. Escultor: mentón
  baja delante (y −0.2·ry·chinLength) con cizalla frontal 0.24·rz; línea mandibular mentón→gonion (yGon −0.60/−0.63·ry,
  xChin 0.30/0.40·rx, gonion 0.74/0.85·rx) con suelo recogido por máximo suave (kF 0.05·ry, sin escalones); nuca:
  la base del cráneo converge a la columna del cuello (uy −0.26→−0.8). Nariz: largo 0.40·nL, punta 0.25/0.27·rz.
  Cuello del constructor sube dentro del cráneo (anillo extra). Orejas reubicadas. Presets Elena (labios 1.2, pómulo
  1.1, mejilla 0.98…) y Daniel (mandíbula 1.06, mentón 1.0, labios 1.04). Slider «Grosor cuello» en Cuerpo.
  `HumanComputedProportions.headCenterY/eyeY` (esqueleto real; `headY` histórico ≈4.6 cm bajo, se conserva para
  objetivos de gesto calibrados). Plática: `eyeOf` usa `eyeY` → primeros planos ya no cortan la cabeza y la mirada
  apunta a los ojos. Antes/después: `docs/human_presence_2_2/antes_despues_cabeza.png`. LOD 2 revisado (OK).
  Prueba nueva `humanFaceFeaturePresets.test.ts` (3): tipos en rango/activos/aleatorio; CADA slider cambia el rig
  construido; mentón = punto más bajo visible, nuca dentro del cuello, canon nariz/boca/mentón, eyeY>headY.
  Suite 381/381, tsc OK.
- Salto al Mirador → capa compartida: `humanPlantedGait.ts` + `blendGaitIntoPose` (marcha mezclada sobre la pose base
  con el peso de la velocidad real; `skip` para articulaciones de una acción). `buildIdleOrWalkFrame` reescrito sobre
  ella; trayectorias puras `elenaWalkToClimb/FromConsole/ToHighFive`, `danielWalkToKneel/ToConsole`. Elena 45.2–49.6
  pasa de ciclo de CARRERA a caminar (1.5 m en 4.4 s). Patinaje medio (m/s, antes → ahora): Elena 45.4–49.4 0.695 →
  0.103; Daniel 15.9–20.8 0.972 → 0.177; Daniel 27.5–29.3 1.141 → 0.686 (gira 90° mientras camina); Elena 15.05–15.95
  0.749 → 0.656 (1.17 m en 1 s); Elena 35.6–37 2.28 → 2.35 SIN mejora (pendiente: camina en dirección distinta a la
  que mira — yaw 0.46π vs. desplazamiento −X/+Z; requiere orientar el yaw con la trayectoria o marcha lateral).
- Usuario pidió re-exportar YA «Plática» con los personajes nuevos: build OK, preview :4173,
  `<scratchpad>/export_platica22.cjs` → `platica_antes_de_entrar_hp22.webm` (en curso).
- Video re-exportado: `docs/human_presence_2_2/platica_antes_de_entrar_hp22.webm` (51 s, VP9+Opus, 20.9 MB; cuadro
  t=20 verificado con la cabeza nueva). ZIP `vizualisador 3D.zip` (70 MB) entregado ANTES de copiar este video.
- GitHub: subido a `elmuneco0809-jpg/Anima-3D-studio`, rama `claude/vizualisador-3d-hp22` (huérfana, app completa,
  commit 5ad2f8a; main intacta). Clon de trabajo: /home/user/anima-3d-studio.
- Link de la app: build `vite build --base ./` (verificado cargando desde subruta, 0 errores) subido a la rama
  `gh-pages` de Anima-3D-studio (commit 7dbe7e0, + .nojekyll). Falta que el usuario active Pages (Settings → Pages →
  rama gh-pages, carpeta /root). URL esperada: https://elmuneco0809-jpg.github.io/Anima-3D-studio/ (no verificable
  desde el contenedor: github.io bloqueado por la red). No se publicó como artifact: exige revisar cada archivo y el
  bundle minificado (14 MB) no es revisable.
- Usuario hizo público Anima-3D-studio; push vacío a gh-pages → Pages activado solo; despliegue GitHub = success:
  https://elmuneco0809-jpg.github.io/Anima-3D-studio/ (estado vía API de deployments; github.io no accesible desde aquí).
- Aligerado: ZIP `vizualisador 3D - app.zip` (11 MB, sin docs; tsc + vite build OK sin docs). GitHub: rama
  `claude/vizualisador-3d-hp22` reemplazada (force-with-lease 5ad2f8a → 177f79e, 1 commit, 471 archivos, sin docs).
  gh-pages (6af89af) y main intactas. Los docs/videos siguen en el ZIP completo (91 MB) y en /home/user/work_src/docs.

## INFRASTRUCTURE 3.0 (dic-07) — misión de mantenimiento estructural
Encargo completo en el mensaje del usuario (22 puntos). Tareas: #20 auditoría, #21 exportación/audio, #22 navegación,
#23 ANIMA, #24 centro de exportación/Filmoteca/móvil/rutas, #25 pruebas/informe/ZIP.
Tamaños: App.tsx 7647 l., PedroViewport.tsx 10653 l. (no releer completos: grep + rangos).
