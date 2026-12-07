# Producción Cinematográfica 01 — Revisión 01: «El último golpe»

## 1. Auditoría de la versión original (v1.0)

La reproducción completa y el análisis técnico de la Producción 01 Original detectaron cinco causas raíz en los motores generales:

1. **Voces prácticamente ininteligibles (`voiceEngine.ts` v1.0)**:
   - El sintetizador original usaba un banco paralelo de resonadores sin normalización de ganancia y con fricativas de ruido blanco demasiado elevadas, por lo que `/s/` y `/f/` dominaban sobre las vocales y el contraste vocálico `a/e/i/o/u` se diluía.
   - El mapeo texto→fonema era letra por letra sin reglas reales del español latinoamericano (`ch`, `ll`, `rr`, `qu`, `gu`, `c+e/i → s`, `h` muda, diptongos/hiatos, acentuación léxica ni entonación declarativa/interrogativa/exclamativa).
2. **Música demasiado sencilla (`musicEngine.ts` v1.0)**:
   - Usaba osciladores senoidales y pulsos básicos sin polifonía real, sin articulación instrumental diferenciada ni reverberación estéreo.
3. **Efectos de sonido uniformes (`soundEngine.ts` v1.0)**:
   - Los impactos y pasos carecían de microvariaciones orgánicas por semilla, atenuación por distancia y reflexiones tempranas de nave industrial.
4. **Saltos entre bloques de animación y encuadres rígidos (`combatEngine.ts` y `elUltimoGolpeProduction.ts` v1.0)**:
   - Al cruzar fronteras entre beats de coreografía (por ejemplo `t = 24s`, `48s`, `84s`) las articulaciones saltaban abruptamente sin fundido cruzado.
   - Las secuencias de caminata y conversación tenían gestualidad estática y algunos planos de cámara dejaban los rostros muy de perfil o lejanos.
5. **Fallo de descarga de video en Safari iOS y entornos iframe (`ElUltimoGolpeViewport.tsx` y `ElUltimoGolpeWorkspace.tsx` v1.0)**:
   - `downloadBlobFile` revocaba el `Object URL` tras `1200 ms` inmediatamente después de un flujo asíncrono largo, perdiendo el gesto de usuario requerido por Safari y por iframes con políticas estrictas de descarga.
   - No existía un panel persistente de vista previa y reintento que conservara el archivo renderizado en memoria ni distinguiera honestamente entre «Renderizado completado» y «Descarga solicitada».

---

## 2. Soluciones permanentes implementadas en los motores

Todas las mejoras se integraron directamente en los motores reutilizables de Pedro Unified Studio, conservando **Producción 01 — Original v1.0** intacta para comparación A/B directa:

- **Voice Engine 1.1 (`src/audio/voiceEngine.ts`) y Laboratorio de Pronunciación (`src/audio/VoiceStudioWorkspace.tsx`)**:
  - Conversor grafema-a-fonema completo para español latinoamericano (`textToSpanishPhonemes` + `formatPhonemesAsIpa`) con sílabas, diptongos/hiatos, `ch`, `ll`, `rr`, `ñ`, `qu`, `gu`, seseo, `h` muda, acentuación léxica y contornos prosódicos.
  - Sintetizador en cascada Klatt de 4 formantes con ganancia unitaria en DC, transiciones de locus consonante→vocal, aspiración controlada y de-esser para que las vocales sean claras y las sibilantes no saturen.
  - Conservación del motor legado `formant_es_mx_v1` para comparación directa v1.1 vs v1.0.
  - Nuevo **Laboratorio de Pronunciación** permanente en Voice Studio con 6 categorías (Vocales, Consonantes, Sílabas, Palabras, Oraciones de prueba y Diálogos), transcripción AFI, forma de onda y exportación WAV.
- **Music Engine 1.1 (`src/audio/musicEngine.ts`) y Music Studio 1.1 (`src/audio/MusicStudioWorkspace.tsx`)**:
  - 9 instrumentos virtuales sintetizados en estéreo: Piano acústico, Bajo, Batería, Percusión cinematográfica/Taiko, Cuerdas orquestales, Metales (Brass), Guitarra acústica Karplus-Strong, Sintetizador melódico y Ambiente cinematográfico.
  - Reverberación estéreo de Schroeder (`applyStereoSchroederReverb`).
  - Partitura v2 de 7 fases para «El último golpe» conservando el silencio abrupto (`81.2–94.5 s`) y el cierre humorístico de tacos (`94.5–102 s`), manteniendo `renderCinematicMusicTrackV1` para v1.0.
  - Sección permanente **Music Studio 1.1** accesible desde Inicio, Taller, Estudio y la barra de «El último golpe», con exportación WAV estéreo y envío directo a la producción.
- **Sound Engine 1.1 (`src/audio/soundEngine.ts`) y Mezclador (`src/audio/audioMixer.ts`)**:
  - Microvariaciones orgánicas deterministas por semilla, impactos en 3 capas (transitorio, cuerpo y reverberación de almacén), rebotes multimodales de cajas y atenuación por distancia.
  - Presencia vocal reforzada y menor envío de reverb en diálogos para priorizar la inteligibilidad.
- **Animación, Combate y 21 Cámaras Auditadas (`src/cinema/combatEngine.ts`, `src/cinema/elUltimoGolpe/elUltimoGolpeProduction.ts`)**:
  - Fundido cruzado suave de `0.30 s` en las 24 fronteras de coreografía de Revisión 01.
  - Ciclo de caminata bípeda realista con compensación de cadera/rodillas, gestualidad expresiva al hablar y transferencia de peso en guardia defensiva.
  - 21 planos cinematográficos revisados (`DIRECTOR_CAMERA_SHOTS_REV01`) con encuadres 3/4 de rostro y suavizado `smoothstep`.
- **Exportación Resiliente y Panel Persistente de Resultado (`ElUltimoGolpeViewport.tsx`, `ElUltimoGolpeWorkspace.tsx`)**:
  - Selección de resolución `480p` / `720p` / `1080p` y `24` / `30` fps.
  - Negociación de códec orientada a plataforma (MP4 en Safari compatible, WebM VP9/VP8 + Opus en Chromium/Firefox), control de deriva de tiempo, validación estricta de tamaño de blob (`>= 512 bytes`) y limpieza garantizada de `MediaStream` y `AudioContext`.
  - **Panel de Resultado de Exportación** persistente que mantiene vivo el `Object URL` hasta ser reemplazado o eliminado, con vista previa `<video controls playsInline>`, metadatos reales, estado honesto («Renderizado completado» vs «Descarga solicitada» vs «Compartido»), botones **Descargar archivo / Reintentar descarga**, **Compartir** (Web Share API cuando el navegador soporta archivos), **Enlace directo**, **Solo audio WAV**, **Capturar PNG** y **Eliminar archivo**.

---

## 3. Limitaciones honestas actuales

- **Síntesis vocal local vs. doblaje humano o TTS neuronal en la nube**: Voice Engine 1.1 mejora sustancialmente la claridad fonética, la separación vocálica y el control de sibilantes respecto a v1.0, pero al operar 100 % en local sin modelos neuronales externos ni servidores, su timbre sigue siendo reconociblemente sintético (estilo formantes Klatt). Para producciones finales que requieran naturalidad humana total, el motor permite importar grabaciones reales `.wav`/`.mp3` por diálogo o usar previsualización Web Speech.
- **Descarga en Safari iOS y contenedores iframe**: Algunos entornos sandboxed o versiones de Safari móvil restringen descargas automáticas iniciadas fuera de un clic directo. El Panel Persistente de Resultado mitiga esta limitación conservando el video reproducible en pantalla y ofreciendo un botón de descarga con gesto fresco, hoja de compartir nativa (`navigator.share`), enlace directo en nueva pestaña y respaldos WAV/PNG.
- **Códec nativo de MediaRecorder**: El contenedor resultante depende de los códecs que exponga el navegador del usuario (MP4 en Safari/WebKit compatible; WebM en Chromium/Firefox).
