# Informe Técnico de Producción — Archivo Insólito: La Ciudad Que Nunca Duerme (Episodio 01 — Las Tres de la Madrugada)

## 1. Resumen Ejecutivo

El primer episodio de la miniserie **ARCHIVO INSÓLITO — LA CIUDAD QUE NUNCA DUERME (Episodio 01: Las tres de la madrugada)** fue producido, animado y renderizado cuadro a cuadro directamente desde el motor 3D real de **Visualizador 3D de Pedro** (`Urban Narrative & Human Performance`, Three.js / WebGL), sin utilizar diapositivas estáticas ni simulaciones de exportación.

- **Estilo visual:** Cinematic Stylized Low Poly 3D, sin contornos negros, iluminación nocturna lunar azulada combinada con luces urbanas y domésticas cálidas, y sombras suaves.
- **Tono narrativo:** Transición progresiva de documental científico sobre la biología del sueño a drama cotidiano y misterio psicológico en el dormitorio de Daniel y Elena a las `03:17`. No se muestran zombis, destrucción, hospitales saturados ni alucinaciones en este episodio.
- **Subtítulos:** El MP4 definitivo **no contiene subtítulos quemados** para permitir su edición libre en CapCut; los subtítulos sincronizados al milisegundo se entregan aparte en formato `.SRT`.

---

## 2. Especificaciones Técnicas Verificadas (`ffprobe`)

| Parámetro | Valor Verificado |
| --- | --- |
| **Archivo definitivo** | `public/renders/Archivo_Insolito_La_Ciudad_Que_Nunca_Duerme_EP01.mp4` |
| **Contenedor / Optimización** | MP4 (`+faststart`, compatible con Safari, iPhone y CapCut) |
| **Códec de video** | H.264 (`libx264`, `-preset medium`, `-crf 20`, `pix_fmt=yuv420p`) |
| **Resolución renderizada** | **720 × 1280** (formato vertical **9:16**, resolución alternativa oficial de §2) |
| **Velocidad de cuadros** | **30.00 FPS** (`r_frame_rate=30/1`) |
| **Fotogramas renderizados** | **2,340 fotogramas reales** (`nb_frames=2340`, 0 fotogramas vacíos) |
| **Duración exacta (video y audio)** | **78.000000 s** (audio maestro vocal `73.769796 s` + epílogo atmosférico y cierre silencioso `76.0–78.0 s`) |
| **Códec de audio** | AAC estéreo (`44100 Hz`, `2 canales`, `~127 kbps`) |
| **Bitrate total** | `1,209.4 kbps` (`1.21 Mbps`) |
| **Tamaño final del MP4** | **11.25 MB** (`11,791,658 bytes`) |
| **Número de planos** | **35 planos cinematográficos** (Escenas 01–08) |

### Nota honesta sobre la resolución (`720×1280` vs `1080×1920`)

En el entorno de ejecución del contenedor el renderizado WebGL se ejecuta por software (SwiftShader CPU sin GPU dedicada). Los benchmarks medidos fueron:
- `1080 × 1920`: ~`817 ms/fotograma` (~32 minutos en secuencia para 2,340 fotogramas).
- `720 × 1280`: ~`357 ms/fotograma` (renderizado completo de los 2,340 fotogramas en paralelo con 4 trabajadores Chromium headless).

Se seleccionó la resolución alternativa oficial del brief (**`720 × 1280` a 30 FPS**) para renderizar el 100 % de los fotogramas reales desde Three.js con calidad nítida (`crf 20`) y mantener además un peso compacto (`11.25 MB`) apto para descarga rápida en iPhone.

---

## 3. Audio Maestro y Mezcla Sonora

- **Pista vocal maestra:** Archivo original `IMG_9653.mp3` (integrado en `public/renders/la_ciudad_ep01_audio.mp3`, `73.769796 s`), conservado **íntegramente** sin modificar velocidad, tono, palabras ni diálogos (incluye narración, suspiro de Daniel, diálogo susurrado de Daniel y Elena y risas infantiles lejanas a las `62.2–63.6 s` y `69.7–71.6 s`).
- **Acompañamiento atmosférico sutil:** Se generó una base musical no intrusiva sincronizada a la curva emocional (pad documental suave `0–14 s`, pulso neuronal sutil, drone psicológico atenuado `-62 %` durante los diálogos, pulso discreto de reloj a las `03:00`, incremento de tensión `70.5–75.85 s` y **corte limpio a silencio absoluto a los `76.00 s`** para la placa de cierre).
- **Lip-sync exclusivo:** Cada intervención hablada de Daniel y Elena se sincronizó al milisegundo con visemas españoles (`visemas_fonemas`), garantizando que nunca muevan los labios simultáneamente; el personaje silencioso escucha y reacciona con mirada y postura.

---

## 4. Estructura Cinematográfica (35 Planos · 78.0 s)

1. **Escena 01 — La ciencia del sueño (`00:00–00:14`, Planos 01–07):** Panorámica nocturna de la ciudad, acercamiento a la vivienda de Daniel y Elena, sueño tranquilo, transición anatómica hacia el cerebro, corteza esculpida, redes neuronales 3D ramificadas con pulsos sinápticos y consolidación de recuerdos.
2. **Escena 02 — La pregunta (`00:14–00:25`, Planos 08–11):** Retorno al dormitorio en penumbra lunar, contraste entre el descanso fisiológico y la primera inquietud nocturna.
3. **Escena 03 — Martes, 03:00 AM (`00:25–00:34`, Planos 12–15):** Fachada reconocible de la casa, despertador rojo marcando `03:00`, Daniel dando vueltas despierto en la cama.
4. **Escena 04 — Nadie en toda la ciudad (`00:34–00:41.5`, Planos 16–18):** Plano aéreo y calles con ventanas iluminadas a las tres de la madrugada mientras la ciudad permanece despierta.
5. **Escena 05 — Diálogo en la cama (`00:41.5–01:00`, Planos 19–27):** Primeros planos alternos de Daniel y Elena (con ojeras visibles y gestualidad natural), plano detalle sin obstrucciones del teléfono OLED iluminado (`03:17 · Martes · 5G · 84%`), y plano medio de ambos despiertos.
6. **Escena 06 — Risas afuera (`01:00–01:07`, Planos 28–30):** Reacción ante las risas infantiles provenientes de la calle, Daniel levantándose hacia la ventana y abriendo la cortina.
7. **Escena 07 — La calle despierta (`01:07–01:16`, Planos 31–34):** POV desde la ventana hacia niños jugando con pelota roja bajo la farola, vecinos conversando con calma y plano general nocturno de la ciudad encendida.
8. **Escena 08 — Cierre (`01:16–01:18`, Plano 35):** Corte a negro cinematográfico puro en silencio absoluto con placa: `ARCHIVO INSÓLITO / LA CIUDAD QUE NUNCA DUERME / PARTE 1 / CONTINUARÁ…`.

---

## 5. Mejoras Permanentes Incorporadas al Motor 3D

Todas las mejoras creadas para este episodio quedaron integradas permanentemente en **Visualizador 3D de Pedro**:

- **`assets/urban/BrainSleepScienceBuilder.ts`:** Corteza cerebral esculpida con giros/surcos, cabeza translúcida de transición, cuerpo calloso, arcos del hipocampo, 16 vías neuronales `TubeGeometry` ramificadas con 48 pulsos sinápticos e iluminación dedicada de documental científico.
- **`assets/urban/UrbanInteriorsBuilder.ts`:** Dormitorio `vivienda_daniel_elena` con techo, cuadros, ventana real empotrada en muro izquierdo con calle exterior iluminada coincidente, cortinas deslizables, reloj digital rojo (`03:00`/`03:17`) y teléfono OLED (`03:17 · Martes · 5G · 84%`).
- **`assets/urban/ModularCityBuilder.ts`:** Vivienda reconocible de Daniel y Elena (`-14, -14`), niños animados jugando con pelota roja bajo farola nocturna, vecinos conversando en acera y ventanas encendidas en los 5 sectores.
- **`src/narrative/urbanRigAdapter.ts` y `assets/urban/UrbanNarrativeStageController.ts`:** Calibración precisa de posturas acostado/sentado sobre la cama para evitar hundimientos o cortes de cabeza en encuadres verticales `9:16`.
- **`src/narrative/laCiudadEp01.ts`:** Proyecto editable completo de 35 planos y generador `.SRT`.
- **`src/components/FinishedProductionOverlay.tsx` y `src/components/UrbanNarrativeDock.tsx`:** Reproductor integrado del MP4 al abrir la aplicación, botones visibles de descarga directa (`.MP4`, `.SRT`, `.project.json`) y acceso directo en escritorio y móvil al modo `Narrativa 3D` y la pestaña `Exportar Video`.

---

## 6. Entregables Incluidos

1. `public/renders/Archivo_Insolito_La_Ciudad_Que_Nunca_Duerme_EP01.mp4` — Video final H.264 + AAC (`720×1280`, 30 FPS, 78.0 s, sin subtítulos quemados).
2. `public/renders/Archivo_Insolito_La_Ciudad_Que_Nunca_Duerme_EP01.srt` — Subtítulos sincronizados listos para importar en CapCut.
3. `public/renders/Archivo_Insolito_La_Ciudad_Que_Nunca_Duerme_EP01.project.json` — Proyecto editable completo del episodio.
4. `docs/urban_narrative/INFORME_PRODUCCION_LA_CIUDAD_EP01.md` — Este informe técnico.

---

## 7. Limitaciones Reales del Entorno y del Motor

- **Resolución renderizada:** `720×1280` en lugar de `1080×1920` debido a renderizado WebGL por CPU (SwiftShader). El proyecto editable permite seleccionar `1080p` si se exporta en un equipo con GPU local.
- **Expresión facial low-poly procedural:** Los visemas y microexpresiones se articulan sobre el rig facial estilizado low-poly del motor (sin captura de movimiento facial hiperrealista), priorizando claridad narrativa y coherencia estética con el universo de Pedro.
- **Exportación en vivo desde el navegador:** La exportación interactiva en tiempo real dentro del navegador depende del soporte de `MediaRecorder` del dispositivo (en Safari/iPhone puede producir WebM/MP4 según versión); por ello el MP4 H.264 + AAC definitivo ya viene pre-renderizado y listo para descargar con un toque.
