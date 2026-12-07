# Informe de Producción Cinematográfica — Archivo Insólito
## «El Imperio Romano y la Puta Barra de Jabón»

---

## 1. Resumen Ejecutivo

Se produjo, animó, grabó y exportó el cortometraje vertical 9:16 **«El Imperio Romano y la Puta Barra de Jabón»** utilizando **directamente el motor 3D en vivo del Visualizador 3D de Pedro** (Three.js + WebGL en navegador Chromium headless, sin renderizador 3D externo y sin capturar ningún elemento de interfaz del editor).

Todos los nuevos escenarios, animaciones temporales y mejoras de cámara construidos para la producción se integraron de forma permanente en la biblioteca modular del Visualizador y en su plantilla `imperio_romano_jabon`.

---

## 2. Especificaciones Técnicas Verificadas (`ffprobe`)

| Parámetro | Versión Master (con subtítulos) | Versión Limpia (sin subtítulos) |
|---|---|---|
| Archivo en proyecto | `/public/renders/Archivo_Insolito_El_Imperio_Romano_y_el_Jabon_9x16.mp4` | `/public/renders/Archivo_Insolito_El_Imperio_Romano_y_el_Jabon_9x16_sin_subtitulos.mp4` |
| Copia en artefactos | `/.aistudio/artifacts/computer_use/Archivo_Insolito_El_Imperio_Romano_y_el_Jabon_9x16.mp4` | `/.aistudio/artifacts/computer_use/Archivo_Insolito_El_Imperio_Romano_y_el_Jabon_9x16_sin_subtitulos.mp4` |
| Resolución | **720 × 1280** (9:16 vertical, resolución alternativa autorizada) | **720 × 1280** (9:16 vertical) |
| Cuadros por segundo | **30 FPS** constantes (`30/1`) | **30 FPS** constantes (`30/1`) |
| Fotogramas capturados | **983** fotogramas deterministas (`frame_0000`–`frame_0982`) | **983** fotogramas deterministas |
| Duración exacta | **32.767 s** (sincronizada al audio maestro de **32.758 s**) | **32.767 s** |
| Códec de video | H.264 (`libx264`, High Profile, CRF 18, `yuv420p`, `+faststart`) | H.264 (`libx264`, High Profile, CRF 18, `yuv420p`, `+faststart`) |
| Códec de audio | AAC estéreo (`44 100 Hz`, `192 kbps`, 2 canales) | AAC estéreo (`44 100 Hz`, `192 kbps`, 2 canales) |
| Bitrate total / Peso | `2.69 Mbps` · `11 031 656 bytes` (~10.5 MB) | `2.64 Mbps` · `10 813 878 bytes` (~10.3 MB) |
| Subtítulos externos | `/public/renders/Archivo_Insolito_El_Imperio_Romano_y_el_Jabon_9x16.srt` (22 cues) | — |
| Proyecto editable | `/public/renders/Archivo_Insolito_El_Imperio_Romano_y_el_Jabon_9x16.project.json` (`schemaVersion: 2`, 25 planos) | — |

---

## 3. Estructura Narrativa y Desglose de Planos (9 Escenas · 25 Planos)

Sincronizada milisegundo a milisegundo sobre el perfil acústico real del MP3 maestro de Alberto Rodríguez (`32.757551 s`, sin alterar velocidad, tono ni censurar ninguna palabra):

1. **Escena 01 — Introducción cotidiana (`0.00 – 3.55 s`)**: Planos `P01`–`P03` en `bano_moderno`. Daniel frente al lavabo y espejo en plano 3/4, primer plano del rostro y detalle del grifo y la barra de jabón.
2. **Escena 02 — Revelación monumental de Roma (`3.55 – 5.80 s`)**: Planos `P04`–`P05` en `foro_romano`. Panorámica aérea con iluminación dorada épica y corte al Emperador en la Rostra frente al templo corintio y estandartes SPQR.
3. **Escena 03 — Reorganización de las legiones (`5.80 – 7.45 s`)**: Planos `P06`–`P08` en `campamento_legiones`. Formación rectangular de 24 legionarios, marcha en contrapicado y oficial romano levantando estandarte.
4. **Escena 04 — Murallas de Constantinopla (`7.45 – 9.60 s`)**: Planos `P09`–`P11` en `construccion_historica` (progreso animado `40% → 96%`) y `constantinopla`. Andamios, grúa romana con poleas y murallas teodosianas completas.
5. **Escena 05 — Rutas comerciales del Mediterráneo (`9.60 – 13.75 s`)**: Planos `P12`–`P16` en `mapa_mediterraneo` y `puerto_comercial`. Mapa 3D tallado en mármol con arcos dorados luminosos y barquitos navegando, galera mercante con remos y vela, muelle con grúa de carga y comerciantes bizantinos.
6. **Escena 06 — El tesoro absurdo: la barra de jabón (`13.75 – 16.05 s`)**: Planos `P17`–`P18` en `tesoro_jabon`. Mercader y oficial romano abriendo solemnemente el cofre forrado en terciopelo carmesí (`P17`), seguido del **zoom lento con foco cenital dorado** durante la pausa exacta de `1.07 s` (`14.98 – 16.05 s`) sobre la barra de jabón rosa (`P18`).
7. **Escena 07 — El paso de las décadas (`16.05 – 20.65 s`)**: Planos `P19`–`P20` en `consejo_imperial` (modo `'estudio'`) y `construccion_historica` con ciclo timelapse día/atardecer/noche/amanecer (`timelapseCycle`) y construcción `15% → 100%`.
8. **Escena 08 — Conflictos diplomáticos innecesarios (`20.65 – 24.45 s`)**: Planos `P21`–`P22` en `consejo_imperial` (modo `'diplomacia'`). Emperador romano y mandataria bizantina enfrentados con seriedad absoluta frente a tratados sellados con cera y la barra de jabón rosa en el centro exacto del mapa.
9. **Escena 09 — Resolución cotidiana (`24.45 – 32.76 s`)**: Planos `P23`–`P25` en `bano_moderno`. Corte seco al baño moderno tras el suspiro, apertura del grifo con chorro de agua, aplicación de jabón facial con espuma sutil y corte seco final al concluir «la puta jeta.».

---

## 4. Recursos Reutilizados y Nuevos Recursos Incorporados Permanentemente

### Reutilizados del Visualizador 3D de Pedro (Vol. 01 y base)
- Personajes riggeados compatibles con locomoción 2.0 y vestuario modular: **Pedro**, **Daniel**, **Elena**.
- Escenarios existentes: `bano_moderno`, `foro_romano`, `campamento_legiones`, `construccion_historica`, `constantinopla`, `puerto_comercial`.
- Vestuario histórico modular (`HISTORICAL_UNIFORM_PRESETS`): `emperador_romano`, `oficial_romano`, `legionario_romano`, `guardia_bizantino`, `constructor_historico`, `comerciante_historico`, `ciudadana_romana`.
- Generador de multitudes (`CrowdGenerator`), flota naval romana/bizantina (`createNavalVessel`, `createHarborInfrastructure`) y animaciones históricas/cotidianas (`evaluateHistoricalAnimationPose`).

### Nuevos Recursos Incorporados Permanentemente a la Biblioteca
- **`assets/civilizations/scenarios/ImperialDiplomacyBuilder.ts`** (exportado desde `assets/civilizations/index.ts`):
  - `createMediterraneanMapScene` (`mapa_mediterraneo`): mesa monumental de mármol con relieve mediterráneo, monumentos en miniatura (Roma, Constantinopla, Atenas, Alejandría, Antioquía, Cartago), arcos comerciales luminosos y barcos animados.
  - `createSoapTreasureScene` (`tesoro_jabon`): mesa mercantil bizantina con cofre articulado de madera y latón, cojín de terciopelo carmesí, barra de jabón heroica y modo `spotlightMode` con haz cenital dorado.
  - `createImperialCouncilScene` (`consejo_imperial`): sala imperial columnada con doble modo `'estudio'` (maqueta y pergaminos) y `'diplomacia'` (dos gobernantes enfrentados con tratados sellados y barra de jabón central).
- **Mejoras permanentes en `src/video/videoTimeline.ts` y `src/components/PedroViewport.tsx`**:
  - Registro de los 3 nuevos escenarios (21 escenarios totales en el estudio de video).
  - Animaciones temporales interpoladas por plano (`constructionProgressStart/End`, `shipProgressStart/End`, `chestOpenProgressStart/End`, `timelapseCycle`, `lightingMood`).
  - Puente determinista de captura sin interfaz (`window.__PEDRO_CINEMA_CAPTURE__`) para renderizado cuadro a cuadro sin pérdida de sincronía ni UI del editor.
  - Correcciones de escena: nivelación del muelle del puerto (`Y = 1.23`), separación de multitud y fuente en el Foro Romano, eliminación de manchas cuadradas flotantes en rostro en el baño y ajuste de encuadre 9:16 para evitar la mampara de cristal de la ducha.

---

## 5. Diseño de Audio y Subtítulos

- **Voz maestra**: MP3 original de Alberto Rodríguez preservado íntegro (`32.758 s`), sin recorte, sin censura y en primer plano dominante (`volume=1.0`).
- **Diseño sonoro procedural**: pista estéreo a `44 100 Hz` sintetizada y mezclada a nivel discreto (`volume=0.22`) con ambiente de baño, brisa y golpe grave documental en Roma, cadencia de marcha legionaria, golpes de cincel y poleas en Constantinopla, oleaje y crujido de casco en el Mediterráneo, bisagra de cofre, **silencio limpio durante la pausa `14.98 – 16.05 s`**, tensión grave en el consejo diplomático y corte seco al chorro de agua real del lavabo (`24.45 – 32.76 s`).
- **Subtítulos**: SRT verbatim sin censura + subtítulos quemados ASS en `Liberation Sans` negrita blanca con contorno oscuro en zona segura inferior (`MarginV=238` sobre `1280 px`, ~18.6% desde abajo para Shorts/Reels/TikTok), con resaltado amarillo dorado en `PUTA CARA`, `IMPERIO ROMANO`, `CONSTANTINOPLA`, `PINCHE BARRA DE JABÓN?`, `VARIAS DÉCADAS`, `CONFLICTOS DIPLOMÁTICOS` y `PUTA JETA.`.

---

## 6. Validación Ejecutada y Limitaciones Honestas

- **Pruebas unitarias**: `16/16` pruebas aprobadas (`assets/civilizations/civilizationCatalog.test.ts` y `src/video/videoTimeline.test.ts`), cubriendo los 21 escenarios, los 3 nuevos constructores, la plantilla de 25 planos (`32.76 s`) y la serialización JSON `schemaVersion: 2`.
- **Validación visual**: se inspeccionaron fotogramas de validación en 3 rondas durante el ajuste de vestuario/encuadre y posteriormente 5 fotogramas extraídos directamente del MP4 final codificado (`t = 1.40 s, 4.80 s, 14.40 s, 21.60 s, 32.10 s`) confirmando legibilidad de subtítulos, ausencia de UI, vestuario correcto y cero recortes de personajes.
- **Limitaciones honestas**:
  1. Se utilizó la resolución alternativa autorizada **`720 × 1280`** en lugar de `1080 × 1920` porque el entorno ejecuta WebGL por software (SwiftShader sin GPU física); a `720 × 1280` cada fotograma tomó ~300 ms permitiendo capturar los 983 fotogramas deterministas de forma íntegra y limpia.
  2. La capa de efectos sonoros y música ambiental es procedural (sin pistas con derechos de autor) y deliberadamente sutil para mantener la narración de Alberto Rodríguez siempre al frente y evitar tonos caricaturescos.
