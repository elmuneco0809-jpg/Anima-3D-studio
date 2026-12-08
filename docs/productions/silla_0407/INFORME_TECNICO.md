# Informe técnico — ARCHIVO INSÓLITO · WEEKLY PRODUCTION 04/07
## «¿Sabías que puedes sentarte en una puta silla?» — The Science of Sitting

FER STUDIOS × ARCHIVO INSÓLITO · ANIMA 3D Studio · 2026-12-08

Todos los números de este informe salen de mediciones reales (pruebas automáticas, sondas o la exportación hecha en
el navegador). Lo que no se pudo hacer se dice abiertamente en «Limitaciones».

---

### 1. Qué se entregó

| Entregable | Dónde | Estado |
|---|---|---|
| Video 9:16 1080×1920 30 fps | `archivo_insolito_0407_sentarte_en_una_silla_1080x1920_30fps.mp4` | Hecho (exportación real, §7) |
| Proyecto editable (línea de tiempo) | `proyecto_archivo_insolito_0407.json` · se abre en el workspace con «Abrir proyecto» | Hecho |
| OST propia + partitura | `ost_la_ciencia_de_sentarse_48k.wav` · `ost_la_ciencia_de_sentarse_partitura.json` | Hecho |
| Efectos solos y mezcla completa | `efectos_solos_48k.wav` · `mezcla_completa_48k.wav` | Hecho |
| Mediciones de audio | `mediciones_audio.json` | Hecho |
| Recursos reutilizables | timeline, gestos, ánimos, cámara, rótulos, SFX, muebles + sentarse | Hecho (ver §3) |
| ZIP ANIMA | `vizualisador 3D.zip` (carpeta raíz «vizualisador 3D») | Hecho |
| Subtítulos con texto | — | **Pendiente**: falta la transcripción (ver §8) |

La producción vive en la app: Estudio → Filmoteca → «¿Sabías que puedes sentarte en una puta silla?» o directo con
`?production=silla_archivo_insolito`.

### 2. Audio maestro (intacto)

- `sentarte_en_una_puta_silla.mp3`, 36.284 s. No se corta, no se acelera, no se procesa: entra a la mezcla con
  ganancia 0 dB desde el segundo 0 (prueba `proyecto: … narración intacta`).
- Análisis propio de pausas y frases (`src/audio/narrationAnalysis.ts`): 15 frases, 4 «frases golpe» (6.16 s,
  14.42 s, 28.02 s, 30.94 s). Toda la puesta en escena (cortes, efectos, contacto con la silla, gestos) está anclada
  a esos tiempos medidos.

### 3. Sistemas nuevos (todos reutilizables, no exclusivos de esta producción)

1. **Cinematic Timeline 1.0** (`src/editor/cinematicTimeline.ts`, `CinematicTimelineEditor.tsx`): una sola línea de
   tiempo con 12 pistas (narración, música, efectos, ambiente, escenas, acción, gestos, rostro, cámara, gráficos,
   subtítulos, transiciones). Recortar (inicio/fin, respetando la fuente), dividir, mover (con imán a marcadores y
   bordes), duplicar, borrar, marcadores arrastrables, automatización de volumen por puntos, mute/solo/candado,
   deshacer/rehacer, guardar/abrir JSON con validación. **Vista previa = exportación**: la misma función
   `mixTimelineAudio` produce el audio de ambas, con ducking por sidechain (la voz agacha la música 4 dB y los efectos
   10 dB) y un único ajuste global de ganancia si el pico pasara de −0.5 dBFS.
2. **Music Engine 2.0** (estilos, semillas, secciones, marcadores, partitura editable, WAV): OST «La ciencia de
   sentarse», estilo documental científico con humor, semilla 404, 103.65 bpm, re menor; secciones Apertura
   (0–6.94 s), Desarrollo (6.94–20.5 s), Clímax (20.5–30.94 s), Cierre (31.6–36.88 s); 8 marcadores (golpe de la
   revelación, silencios para las frases golpe, crescendo hacia el contacto, remate). Pista independiente al 15 %
   (−16.5 dB). Recomponer con otro estilo/semilla desde el workspace (Web Worker, la UI no se congela).
3. **Biblioteca de gestos y ánimos** (`src/humanStudio/humanGestureLibrary.ts`): observar, señalar, sorpresa,
   celebrar, confusión (rascarse la cabeza), orgullo, aplaudir — resueltos con IK sobre las medidas del cuerpo real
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

### 4. Puesta en escena (5 escenas, 20 planos 9:16)

- **A · El descubrimiento** (0–6.94 s): gran plano desde detrás de la silla, primer plano de Daniel con curiosidad,
  revelación en picado con golpe musical.
- **B · La investigación** (6.94–14.94 s): órbita con mediciones reales de la silla (altura 45 cm, ancho, respaldo),
  escaneo, la Dra. Ríos señala, Daniel señala, confusión en primer plano.
- **C · Biomecánica** (14.94–20.5 s): perfil con la cadena articular y ángulos en vivo (cadera, rodilla), centro de
  masa con la plomada sobre la base de apoyo, trayectoria prevista del CM, músculos (cuádriceps excéntrico, glúteo
  mayor, gemelos/tibial).
- **D · La gran hazaña** (20.5–31.6 s): contrapicado heroico, giro, cámara lenta lateral, distancia pelvis-asiento
  en vivo, primer plano de concentración, «CONTACTO CONFIRMADO», reparto del peso (modelo de dos apoyos), cruce de
  piernas.
- **E · Resolución** (31.6–36.28 s): los científicos aplauden, Daniel celebra con orgullo exagerado a cámara, sello
  «EXPEDIENTE 04/07 · RESUELTO: sí se puede» y cierre «FER STUDIOS × ARCHIVO INSÓLITO · WEEKLY PRODUCTION 04/07».

### 5. Mediciones físicas (sondas y pruebas)

| Medida | Resultado |
|---|---|
| Penetración rígida del cuerpo en la silla (recorrido completo) | 0 mm |
| Hundimiento en el asiento (tejido blando) | 17 mm (límite admitido: 15 mm de tejido + 4 mm) |
| Deslizamiento de los pies durante giro, bajada y subida | 0 mm |
| Espalda en el respaldo / pies en el suelo | sí / sí |
| CM sobre la base de apoyo durante la bajada | hasta el 66.7 % de la bajada (después, descenso controlado) |
| Inclinación máxima del tronco | 0.75 rad (43°) |
| Peso en el asiento (transferencia) | 27.78 s, dentro de la pausa medida 27.42–28.02 s |
| Primer roce (muslos) | ≈ 27.19 s |
| Reparto sentado (modelo de dos apoyos) | asiento 81 % · pies 19 % |

### 6. Mediciones de audio (narración real decodificada, 48 kHz)

- Voz sobre música + efectos, por frase (dB): 27.8 · 25.7 · 13.5 · 22.3 · 24.8 · 29.2 · 21.6 · 23.2 · 20.3 · 19.0 ·
  15.1 · 20.8 · 17.7 · 27.6 · 27.0 → **mínima 13.5 dB, mediana 22.3 dB** (umbral exigido en pruebas: ≥ 10 dB). La
  frase más ajustada es la golpe de 6.16 s (justo después de la revelación).
- Picos por pista: narración 0.739 · música 0.083 · efectos 0.204 · ambiente 0.025. Pico de la mezcla 0.744 (−2.6
  dBFS), sin limitador ni compresión de la voz.
- Nota de medición: el MP3 maestro es **mono**. El navegador lo duplica a ambos canales con ganancia 1; `ffmpeg -ac 2`
  lo reparte como canal central a −3 dB. Las primeras mediciones en Node usaban esa conversión y subestimaban la voz
  3 dB (daban 10.4/19.2 dB). Corregido: ahora Node decodifica como el navegador, y la mezcla de referencia coincide
  con el audio del MP4 exportado (RMS −15.81 vs −15.83 dBFS, correlación 0.9989, residuo −42 dBFS = pérdida del
  códec).
- OST: 39.38 s renderizados (36.88 s de partitura + colas de reverberación), pico −2.43 dBFS, RMS −21.3 dBFS,
  síntesis 8.8 s en Node.

### 7. Exportación real

Hecha de verdad, desde la app (no en un render aparte): Playwright abre el workspace de la producción, espera a que la
mezcla esté completa (narración + música + efectos), pulsa «Exportar video» y descarga el archivo
(`scripts/exportQa/sillaRealExport.cjs`). El motor es el mismo Universal Export Engine de la app; el render usa el
mismo `SillaRenderEngine` y la misma mezcla que la vista previa.

| Paso | Resultado medido |
|---|---|
| Archivo del navegador | WebM determinista VP9 + Opus · 1080×1920 · 30 fps · 1089/1089 cuadros · 36.30 s · 29.97 MB |
| Tiempo de render | 611 s en Chromium sin GPU (SwiftShader); errores de página: 0 |
| Entregable | `archivo_insolito_0407_sentarte_en_una_silla_1080x1920_30fps.mp4` · H.264 High · 1089 cuadros · AAC 48 kHz · 36.30 s · 24.04 MB |
| Audio del MP4 vs mezcla de referencia | correlación 0.9989 · RMS −15.83 vs −15.81 dBFS · residuo −42.3 dBFS · desfase 7 ms (cebado del códec, < 1 cuadro) |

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

- **Subtítulos sin texto.** No hay transcripción del audio y el reconocimiento de voz offline (Whisper vía npm) fue
  bloqueado por las reglas de seguridad de la sesión, así que no se inventó texto. Todo lo demás está listo y probado:
  al pegar la transcripción en el workspace se alinea a las 15 frases medidas, máximo 2 líneas, blanco con palabras
  clave en amarillo (`*palabra*` para forzar), márgenes seguros para redes, sin censura.
- Los científicos cambian de marca en el corte de 31.6 s (técnica de continuidad entre planos; no caminan en cuadro).
- La cámara evita penetrar cuerpos y la silla; las oclusiones se resuelven en la composición de cada plano.
- D2 (el giro) se ve de espaldas al inicio del giro.
- Sin lip-sync del narrador (pedido explícito).
- Ver `KNOWN_ISSUES.md` (SILLA-01 a SILLA-05) para residuos medidos con otros cuerpos y muebles.

### 9. Pruebas

- Suite completa: 494/494 (incluye 7 pruebas de esta producción y 3 de la línea de tiempo), `tsc` sin errores.
- Pruebas de la producción: proyecto válido y narración intacta; efectos sintetizables y ninguno sobre un golpe;
  voz ≥ 10 dB por frase con la narración real; dirección determinista, contactos y reparto de peso; subtítulos
  alineados; rótulos sin solapes; cámara solo corrige penetración.
