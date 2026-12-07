# Producción Cinematográfica 01/01 — «El último golpe»
**Pedro Unified Studio · Human Evolution 2.0 — Action, Physics & Voice Engine**

## 1. Resumen ejecutivo
«El último golpe» es un cortometraje animado de acción y comedia seca de **102 segundos**, completamente editable dentro de Pedro Unified Studio, protagonizado por **Mateo** (Personaje A) y **Bruno** (Personaje B) en un almacén industrial abandonado.

Cada sistema desarrollado para resolver las exigencias de esta producción fue diseñado como infraestructura permanente y reutilizable para futuras producciones y para cualquier personaje humano de Human Studio (incluidos Elena, Daniel y Pedro).

## 2. Arquitectura permanente creada

| Sistema | Archivo principal | Reutilización en Unified Studio |
| --- | --- | --- |
| **World Physics 1.0** | `src/physics/worldPhysics.ts` | Cuerpos rígidos deterministas (gravedad, masa, inercia, fricción, rebote, colisiones caja-suelo/pared/caja, impulsos, caída controlada y horneado para scrubbing). |
| **Cinematic Combat Engine 1.0** | `src/cinema/combatEngine.ts` | 16 clips reutilizables de combate y actuación con anticipación, transferencia de peso, recuperación, manos progresivas y sincronización multi-actor. |
| **Voice Engine 1.0** | `src/audio/voiceEngine.ts` | 5 perfiles vocales permanentes ES-MX (`Mateo`, `Bruno`, `Elena`, `Daniel`, `Pedro`), síntesis de formantes silábicos 24 kHz WAV, visemas sincronizados, vista previa Web Speech e importación de audio real. |
| **Voice Studio 1.0** | `src/audio/VoiceStudioWorkspace.tsx` | Sección permanente en **Taller → Voice Studio** y **Estudio → Centro de Audio** para escribir, generar, guardar, importar y enviar voces a la línea temporal. |
| **Sound Engine 1.0** | `src/audio/soundEngine.ts` | 17 efectos procedurales reutilizables (golpes, pasos, ropa, madera, metal, caída, respiración pesada, risa seca y ambiente industrial). |
| **Music Engine 1.0** | `src/audio/musicEngine.ts` | Motor musical estéreo procedural de 7 fases (tensión → pelea → clímax → corte abrupto al silencio en 81.2 s → cierre ligero cómico de tacos en 94.5–102 s). |
| **Audio Mixer 1.0** | `src/audio/audioMixer.ts` | Mezclador multipista de 7 pistas (`dialogos`, `musica`, `efectos`, `ambiente`, `respiracion`, `foley`, `narracion`), mute/solo, paneo, reverb de almacén, auto-ducking y limitador suave con salida WAV estéreo. |
| **Cinematic Effects Engine 1.0** | `src/cinema/effectsEngine.ts` | Sistema desactivable y parametrizable de partículas (polvo, chispas, astillas, anillos de impacto, trazos de golpe, motas de luz), sacudida de cámara por trauma y cámara lenta selectiva. |
| **Escenario Almacén Industrial** | `src/cinema/elUltimoGolpe/warehouseSetBuilder.ts` | Nave industrial 3D con texturas procedurales, tragaluces con haces solares, lámparas colgantes, puerta de salida soleada, caja heroica con chamarra plegable y utilería acoplada 1:1 a World Physics 1.0. |
| **Producción «El último golpe»** | `src/cinema/elUltimoGolpe/elUltimoGolpeProduction.ts` | Guion de 5 escenas, 15 líneas editables, 21 planos de cámara, intercambio de reparto en 1 clic (Elena/Daniel/Pedro), horneado físico y paquete ANIMA v2. |
| **Viewport y Estudio Cinematográfico** | `src/cinema/elUltimoGolpe/ElUltimoGolpeViewport.tsx`, `ElUltimoGolpeWorkspace.tsx` | Reproductor 3D compatible con software WebGL y Safari iPhone 11 (`414×896`), timeline multipista, editor de guion/voces, mezclador de 7 pistas y exportación real. |

## 3. Estructura narrativa de 5 escenas (102 s)
1. **Escena 01 (0–24 s) — Confrontación**: Mateo entra, conversa en calma con Bruno, se quita la chamarra y la coloca sobre una caja de madera (`t = 13.4 s`).
2. **Escena 02 (24–48 s) — Inicio del combate**: Encuadres abiertos de cuerpo completo para coreografía legible, bloqueos, esquives y empujón.
3. **Escena 03 (48–70 s) — Interacción con el entorno y física**: Impacto contra pila de cajas, silla metálica y caja de herramientas (World Physics 1.0); Mateo tropieza y cae al suelo.
4. **Escena 04 (70–84 s) — Clímax agotado y pausa dramática**: Intercambio final con cámara lenta selectiva (`77.6–80.3 s`), ambos caen exhaustos y la música se corta de golpe en `81.2 s` dejando solo respiraciones agitadas.
5. **Escena 05 (84–102 s) — Giro cómico (tacos) y salida**: Sentados apoyados en cajas acuerdan ir por tacos (*«Tú invitas, cabrón.»*), se ayudan a levantarse, Mateo recoge su chamarra (`t = 99.1 s`), entra la música ligera de cierre y salen hacia la puerta soleada con fundido a negro.

## 4. Transparencia técnica y limitaciones reales
- **Voces**: La síntesis local ES-MX (`formant_es_mx`) genera PCM/WAV real 24 kHz exportable y reproducible sin internet; tiene una textura sintética reconocible frente a actores humanos. La opción de Web Speech del navegador sirve solo para vista previa local y no permite captura directa en el mezclador WAV. Para resultados de doblaje profesional, Voice Studio y cada línea del guion admiten importación de audio real (`.wav`, `.mp3`, `.m4a`, `.ogg`).
- **Lip-sync**: Los diálogos sintetizados usan alineación silábica directa (`syllable_alignment`); los audios importados usan extracción de envolvente de amplitud (`audio_amplitude_approx`).
- **Exportación de video**: La grabación en navegador usa `MediaRecorder` multiplexando el lienzo 3D + subtítulos + letterbox + mezcla estéreo real; el contenedor resultante (`.mp4` o `.webm`) depende del soporte real de códecs del navegador (Safari/Chromium).
- **Paquete ANIMA v2**: Exporta estructura completa y portable en JSON (reparto, escenas, diálogos, cámaras, física y pistas); la compatibilidad total en importación requiere validación real dentro de ANIMA 3D Studio.
