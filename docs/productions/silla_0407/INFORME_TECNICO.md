# Informe técnico — ARCHIVO INSÓLITO · WEEKLY PRODUCTION 04/07
## «¿Sabías que puedes sentarte en una puta silla?» — The Science of Sitting

FER STUDIOS × ARCHIVO INSÓLITO · ANIMA 3D Studio · 2026-12-08

Todos los números de este informe salen de mediciones reales (pruebas automáticas, sondas o la exportación hecha en
el navegador). Lo que no se pudo hacer se dice abiertamente en «Limitaciones».

---

### 1. Qué se entregó (v2)

| Entregable | Dónde | Estado |
|---|---|---|
| Video 9:16 1080×1920 30 fps | `archivo_insolito_0407_sentarte_en_una_silla_1080x1920_30fps.mp4` | Hecho (exportación real, §7) |
| Subtítulos con el texto real | dentro del video y en el proyecto (pista «subtitulos») | Hecho (ASR offline, §3.8) |
| Transcripción con tiempos | `transcripcion_whisper_small.json` | Hecho |
| Proyecto editable (línea de tiempo) | `proyecto_archivo_insolito_0407.json` · se abre en el workspace con «Abrir proyecto» | Hecho |
| OST propia + partitura | `ost_la_ciencia_de_sentarse_48k.wav` · `ost_la_ciencia_de_sentarse_partitura.json` | Hecho |
| Efectos solos y mezcla completa | `efectos_solos_48k.wav` · `mezcla_completa_48k.wav` | Hecho |
| Mediciones de audio | `mediciones_audio.json` | Hecho |
| Recursos reutilizables | timeline, gestos, ánimos, cámara, rótulos, SFX, muebles + sentarse, utilería, subtítulos por palabra | Hecho (ver §3) |
| ZIP ANIMA | `vizualisador 3D.zip` (carpeta raíz «vizualisador 3D») | Hecho |

La producción vive en la app: Estudio → Filmoteca → «¿Sabías que puedes sentarte en una puta silla?» o directo con
`?production=silla_archivo_insolito`.

**Qué cambió en la v2 (pedido del usuario: «que el video vaya acorde al audio»):** la v1 contaba una historia
genérica de laboratorio porque no había transcripción. Con la transcripción real se re-dirigió todo: escenas, acciones,
utilería, gestos, cámara, gráficos, música y efectos siguen lo que dice el narrador (§4).

### 2. Audio maestro (intacto)

- `sentarte_en_una_puta_silla.mp3`, 36.284 s. No se corta, no se acelera, no se procesa: entra a la mezcla con
  ganancia 0 dB desde el segundo 0 (prueba `proyecto: … narración intacta`).
- Pausas medidas por energía (`src/audio/narrationAnalysis.ts`, 15 frases) + tiempos por palabra del ASR. Los cortes,
  contactos y efectos fuertes se anclan a las pausas medidas; los gestos y gráficos, a las palabras.

### 3. Sistemas nuevos (todos reutilizables, no exclusivos de esta producción)

1. **Cinematic Timeline 1.0** (`src/editor/cinematicTimeline.ts`, `CinematicTimelineEditor.tsx`): una sola línea de
   tiempo con 14 pistas (narración, música, efectos, ambiente, escenas, acción, bloqueo, utilería, gestos, rostro,
   cámara, gráficos, subtítulos, transiciones). Recortar (inicio/fin, respetando la fuente), dividir, mover (con imán a marcadores y
   bordes), duplicar, borrar, marcadores arrastrables, automatización de volumen por puntos, mute/solo/candado,
   deshacer/rehacer, guardar/abrir JSON con validación. **Vista previa = exportación**: la misma función
   `mixTimelineAudio` produce el audio de ambas, con ducking por sidechain (la voz agacha la música 4 dB y los efectos
   10 dB) y un único ajuste global de ganancia si el pico pasara de −0.5 dBFS.
2. **Music Engine 2.0** (estilos, semillas, secciones, marcadores, partitura editable, WAV): OST «La ciencia de
   sentarse», estilo documental científico con humor, semilla 404, 103.65 bpm, re menor; en la v2 las secciones
   siguen la historia: apertura 0–6.06 s, desarrollo 6.06–11.06, clímax 11.06–14.14 (contacto y felicidades), pausa
   14.14–17.7 (se levanta, la silla desaparece), clímax 17.7–27.62 (la obra), pausa 27.62–31.5 (el suelo), cierre
   31.5–36.88; 11 marcadores (golpe, contacto, silencios, puf, retoma, crescendo, ka-ching ×2, suelo, remate). Pista independiente al 15 %
   (−16.5 dB). Recomponer con otro estilo/semilla desde el workspace (Web Worker, la UI no se congela).
3. **Biblioteca de gestos y ánimos** (`src/humanStudio/humanGestureLibrary.ts`): observar, señalar, sorpresa,
   celebrar, confusión (rascarse la cabeza), orgullo, aplaudir y, en la v2, buscar (visera + barrido de la mirada),
   palmada en la frente, martillar (ciclo con golpe en la fase 0.78) y pulgar arriba; ánimo nuevo «fastidio» — resueltos con IK sobre las medidas del cuerpo real
   (mentón, costado de la cabeza, caderas, pecho), de pie o sentado. 7 estados faciales (neutral, curiosidad,
   concentración, confusión, sorpresa, satisfacción, orgullo exagerado), parpadeo natural, miradas a cámara.
4. **Muebles + sentarse** (`furnitureLibrary.ts`, `humanSeatInteraction.ts`): 9 muebles con medidas reales y anclas
   (asiento, respaldo, manos, llegada/salida); sentarse con giro paso-pivote, bajada con pies plantados, acomodo,
   cruzar piernas, levantarse; métrica nueva de primer contacto real (`touchPathS`, `sitContactTimes`).
5. **Cámara sin penetración** (`src/cinema/shared/cameraCollision.ts`): solo corrige si la cámara entra en la silla,
   la tarima o un cuerpo (no la mueve por simples oclusiones).
6. **Rótulos sin solapes** (`src/cinema/shared/overlayCallouts.ts`): las gráficas declaran sus etiquetas y un único
   maquetador las coloca en columnas laterales con líneas guía, fuera de la banda de subtítulos.
7. **SFX propios nuevos** (`soundEngine.ts`): crujido de madera, contacto con el asiento, escáner de laboratorio,
   sello de expediente, aplauso pequeño (dos personas).
8. **(v2) Transcripción ASR offline** con faster-whisper 1.2.1 + Whisper small (CTranslate2 int8, en CPU, sin
   servicios de pago; instalación aprobada por el usuario): 80 palabras con tiempos
   (`transcripcion_whisper_small.json`, `src/cinema/sillaProduction/sillaTranscript.ts`). Una sola corrección manual
   documentada: la «O» de «O puedes sentarte…» (28.02–28.40 s), que Whisper pegaba a la palabra anterior.
9. **(v2) Subtítulos por palabra** (`src/cinema/shared/wordSubtitles.ts`): bloques de 1–2 líneas (≤ 38 caracteres),
   corte forzado en pausas ≥ 0.3 s y en «. ? ! …», división equilibrada que evita terminar línea en artículo o
   preposición; palabras clave en amarillo; sin censura. Reutilizable por cualquier producción con palabras con tiempo.
10. **(v2) Utilería narrativa** (`src/cinema/shared/storyProps.ts`): presa hidroeléctrica a escala (cortina, compuertas,
   embalse, vertedor con agua animada, río, casa de máquinas con turbina), cable con pulsos de energía, brazo robótico
   con IK de dos eslabones (error < 5 mm en prueba) y soldadura, ensamblado por piezas (`assemblySchedule`), confeti,
   lluvia de billetes, «puf» de desaparición, casco y martillo en los sockets de cabeza y mano. Todo determinista
   (mismo cuadro = misma imagen en vista previa y exportación).
11. **(v2) Sentarse en el suelo** con el mismo planificador que la silla (`FLOOR_SEAT_SPEC` en `furnitureLibrary.ts`,
   colocación «donde está parado el actor», sin salto de raíz) y marcas de bloqueo por actor (pista «bloqueo»).
12. **(v2) SFX nuevos**: caja registradora, martillo, servo de robot, cañón de confeti, «puf».

### 4. Puesta en escena v2 — la imagen sigue a la narración (10 escenas, 22 planos 9:16)

Cada escena empieza y termina en las pausas medidas de la narración, y lo que se ve es lo que se dice:

| Escena | Tiempo (s) | Narración | Imagen |
|---|---|---|---|
| A | 0–3.06 | «¿Sabías que puedes sentarte en una puta silla?» | Título, Daniel a cámara señala la silla |
| B | 3.06–6.06 | «Primero, localiza la pinche silla.» | Daniel busca a los lados (visera), retícula «OBJETIVO» sobre la silla |
| C | 6.06–11.06 | «Gira, flexiona las rodillas y deposita cuidadosamente el culo…» | Giro, perfil con articulaciones, cámara lenta, distancia culo–asiento; primer roce a 10.10 s («culo» 10.06–10.38) |
| D | 11.06–14.14 | «¡Felicidades, cabrón!» | Peso en el asiento a 11.06 s, «CONTACTO CONFIRMADO», confeti, los científicos aplauden, logro desbloqueado |
| E | 14.14–17.7 | «…pero también puedes…» | Daniel se levanta; la silla desaparece con un «puf» (17.3 s) y un «?» |
| F | 17.7–20.45 | «…construir una puta central hidroeléctrica…» | La presa emerge del piso (3/4 alto) con su rótulo; Daniel reacciona |
| G | 20.45–24.45 | «…generar electricidad y fabricar un brazo robótico que construya una…» | Turbina y cable con pulsos; el brazo aparece y ensambla una silla nueva pieza a pieza |
| H | 24.45–27.62 | «…este pedo podría costarte millones de dólares.» | Lluvia de billetes, contador de costo, ka-ching ×2 |
| I | 27.62–30.95 | «O puedes sentarte en el pinche suelo.» | Daniel se sienta en el suelo junto a la silla nueva (sentón a 30.56 s), «COSTO: $0» |
| J | 30.95–36.28 | «Pero seguramente ya empezaste a construir la presa por andar haciendo mamadas.» | Daniel con casco martilla la presa (último golpe en 36.06 s), los científicos se dan una palmada en la frente, sello final |

Los efectos fuertes (ganancia ≥ −10 dB) caen solo dentro de pausas medidas de la narración (prueba automática).

### 5. Mediciones físicas (sondas y pruebas, `scripts/sillaMetrics.ts`)

| Medida | Resultado |
|---|---|
| Penetración rígida del cuerpo en la silla (recorrido completo) | 0 mm |
| Deslizamiento de los pies (giro, bajada y subida en la silla) | 0 mm |
| Espalda en el respaldo / pies en el suelo | sí / sí |
| Primer roce con el asiento | 10.10 s (palabra «culo»: 10.06–10.38 s) |
| Peso en el asiento | 11.06 s, en la pausa medida 11.04–11.40 s |
| Sentón en el suelo (peso) | 30.56 s, en la pausa medida 30.52–30.94 s |
| Vértice más bajo sentado en el suelo | −12.5 mm (compresión de glúteos; límite de prueba −20 mm) |
| Penetración rígida en el suelo | 0 mm |
| Deslizamiento de pies al sentarse en el suelo | 33 mm (las piernas se estiran hacia delante; ver §8) |
| IK del brazo robótico (prueba) | error < 5 mm |

### 6. Mediciones de audio v2 (narración real decodificada, 48 kHz)

- Voz sobre música + efectos, por frase (dB): 24.8 · 22.6 · 17.5 · 21.4 · 21.3 · 29.6 · 26.8 · 16.6 · 21.6 · 24.9 ·
  27.7 · 27.8 · 18.0 · 28.3 · 31.7 → **mínima 16.6 dB, mediana 24.8 dB** (umbral de prueba ≥ 10 dB).
- Picos por pista: narración 0.739 · música 0.079 · efectos 0.119 · ambiente 0.026. Pico de la mezcla 0.753
  (−2.5 dBFS), sin limitador ni compresión de la voz.
- El MP3 maestro es **mono**; Node lo decodifica como el navegador (duplicado a L/R con ganancia 1).
- OST: 39.38 s renderizados (36.88 s de partitura + colas), pico −2.43 dBFS, RMS −21.43 dBFS, síntesis 10.8 s en Node.

### 7. Exportación real

Hecha de verdad, desde la app (no en un render aparte): Playwright abre el workspace de la producción, espera a que la
mezcla esté completa (narración + música + efectos), pulsa «Exportar video» y descarga el archivo
(`scripts/exportQa/sillaRealExport.cjs`). El motor es el mismo Universal Export Engine de la app; el render usa el
mismo `SillaRenderEngine` y la misma mezcla que la vista previa.

| Paso | Resultado medido |
|---|---|
| Archivo del navegador | WebM determinista VP9 + Opus · 1080×1920 · 30 fps · 1089/1089 cuadros · 36.30 s · 31.21 MB |
| Tiempo de render | 761 s en Chromium sin GPU (SwiftShader); errores de página: 0 |
| Entregable | `archivo_insolito_0407_sentarte_en_una_silla_1080x1920_30fps.mp4` · H.264 High · 1089 cuadros · AAC 48 kHz · 36.30 s · 29.75 MB |
| Audio del MP4 vs mezcla de referencia | correlación 0.9986 · RMS −18.74 vs −18.71 dBFS · residuo −44.1 dBFS · desfase 7 ms (cebado del códec, < 1 cuadro) |

- **Aviso (v2):** el MP4 incluido se exportó ANTES de corregir tres encuadres que mostró su propia hoja de cuadros
  (`hoja_de_cuadros_mp4.png`): E1 14.1–16.4 s (cabeza cortada al levantarse), I2 29.4–30.95 s (cara cortada sentado
  en el suelo) y J3 34.6–36.3 s (batas de los científicos tapando el plano final). La corrección ya está en el
  código y en el proyecto; el usuario pidió entregar el ZIP sin esperar otra exportación de ~13 min. Para el video
  corregido: abrir la producción en la app y pulsar «Exportar video».
- El Chromium de pruebas no trae codificadores H.264/AAC (códecs propietarios), así que el motor eligió su respaldo
  honesto (WebM VP9 + Opus, sin falsear extensión). El MP4 H.264 + AAC para iPhone/redes se obtuvo con ffmpeg
  (`libx264 -crf 18 -preset slow`, AAC 192 kb/s, `+faststart`). En Safari/Chrome con códecs propietarios la app
  exporta MP4 directamente. Se incluye también el WebM original del navegador.
- La primera exportación falló con «Faltan audios: musica_2»: el botón se habilitaba antes de que el Web Worker
  terminara la música. Corregido en la arquitectura: exportar exige la mezcla completa.
- La revisión de cuadros del primer MP4 mostró la bata del científico tapando el final de la órbita B1 (8.9–9.4 s);
  se acortó la órbita, se subió el encuadre de D3 y se volvió a exportar. Hoja de cuadros del MP4 final:
  `hoja_de_cuadros_mp4.png`.
- Respaldo 720×1280: disponible en el selector del workspace; no hizo falta porque 1080×1920 terminó bien.
- iPhone 11 Safari: no hay un iPhone en esta sesión, así que no se midió en el dispositivo. Medidas tomadas para
  él: render bajo demanda (cuadro a cuadro), LOD 1 en GL por software, música en Web Worker, decodificación con la
  forma de callbacks que acepta Safari antiguo, y MP4 con `faststart`.

### 8. Limitaciones (honestas)

- **Transcripción:** Whisper small (offline) dio 80 palabras; se corrigió a mano solo la «O» de 28.02 s. Los tiempos
  por palabra tienen la precisión del modelo (~±0.1 s); los cortes y golpes usan las pausas medidas por energía.
- **Saltos de continuidad entre planos:** la silla nueva y la presa aparecen por «magia» (es el chiste); los
  científicos cambian de marca en los cortes de 17.7 s y 33.2 s (no caminan en cuadro); Daniel pasa a su marca frente
  a la presa en el corte de 30.95 s.
- **Sentarse en el suelo:** sin penetración rígida, pero los pies se deslizan 33 mm mientras las piernas se estiran
  hacia delante (en la silla: 0 mm). Los glúteos se comprimen hasta 12.5 mm bajo el nivel del piso (tejido blando).
- **Presa a escala:** es una maqueta estilizada low poly (1:200) sobre el piso del set, no una simulación de fluidos:
  el agua del vertedor es una textura animada.
- **Casco y martillo** se fijan a los sockets de cabeza y mano; el mango no tiene colisión con el cuerpo (en los planos
  del final no se cruza, revisado en la hoja de cuadros).
- La cámara evita penetrar cuerpos, la silla y la utilería; las oclusiones se resuelven en la composición de cada plano.
- Sin lip-sync del narrador (pedido explícito).
- Ver `KNOWN_ISSUES.md` (SILLA-01 a SILLA-07) para residuos medidos con otros cuerpos y muebles.

### 9. Pruebas

- Suite completa: 498/498, `tsc` sin errores.
- Pruebas de la producción: proyecto válido (14 pistas) y narración intacta; efectos sintetizables y los fuertes solo
  en pausas medidas; voz ≥ 10 dB por frase con la narración real; dirección (primer roce con «culo», peso en la pausa,
  suelo sin atravesar el piso, continuidad, fases por escena, determinismo, marcas, utilería); subtítulos (texto
  completo de la transcripción, ≤ 38 caracteres por línea, sin solapes, palabras clave en amarillo); rótulos sin
  solapes; cámara solo corrige penetración.
- Pruebas compartidas nuevas (`storyProps.test.ts`): IK del brazo < 5 mm, utilería construible sin DOM, ensamblado
  monótono, reglas de subtítulos por palabra.
