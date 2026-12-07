# Informe Técnico de Producción — Archivo Insólito: Micro World Production 01

## 1. Resumen Ejecutivo

- **Producción**: *ARCHIVO INSÓLITO — ¿QUÉ PASARÍA SI FUERAS DEL TAMAÑO DE UNA HORMIGA?*
- **Motor utilizado**: Visualizador 3D de Pedro + expansión **Micro World & Scale Physics Vol. 01** (100% fotogramas 3D reales renderizados en Three.js WebGL y ensamblados en H.264 + AAC con FFmpeg).
- **Audio maestro**: Narración íntegra y sin alterar de Alberto Rodríguez (`ElevenLabs_2026-12-01T18_49_06_Alberto_Rodri_guez_-_Serious__Narrative_pvc_s50_sim75_v4_3201e9c2.mp3`, `111.229 s`, `44100 Hz`), integrada con cama ambiental macro y efectos de supervivencia/suspenso procedurales (sin alterar velocidad, tono ni cortes de voz, y sin diálogos audibles de Daniel).
- **Escala física y dirección artística**: Daniel mantenido estrictamente a **5 mm** durante todo el metraje, artrópodos con proporciones reales (*hormiga 8.5 mm*, *araña doméstica 15.5 mm*), estilo *Cinematic Stylized Low Poly 3D*, sin contornos negros por defecto, sombras suaves y corte abrupto final a negro y silencio.

## 2. Entregables Verificados

| Entregable | Ruta pública | Especificación |
| --- | --- | --- |
| **Video Maestro FINAL (con subtítulos dinámicos)** | `/renders/Archivo_Insolito_Del_Tamano_De_Una_Hormiga_FINAL.mp4` | 720×1280 (9:16), 30 FPS, H.264 High L4.1 (`yuv420p`), AAC LC 44.1 kHz estéreo, `+faststart` (~41 MB, 111.20 s) |
| **Respaldo descargable para iPhone (ZIP)** | `/renders/Archivo_Insolito_Del_Tamano_De_Una_Hormiga_FINAL.zip` | Contenedor ZIP sin recompresión (`ZIP_STORED`) con el MP4 FINAL íntegro en su interior |
| **Versión Limpia (sin subtítulos)** | `/renders/Archivo_Insolito_Del_Tamano_De_Una_Hormiga_Clean.mp4` | 720×1280 (9:16), 30 FPS, H.264 High L4.1 (`yuv420p`), AAC LC 44.1 kHz estéreo, `+faststart` (~41 MB, 111.20 s) |
| **Subtítulos SRT** | `/renders/Archivo_Insolito_Del_Tamano_De_Una_Hormiga.srt` | 26 bloques sincronizados con el audio maestro |
| **Proyecto Cinematográfico Editable** | `/renders/Archivo_Insolito_Del_Tamano_De_Una_Hormiga.project.json` | 10 escenas, 44 planos 3D, cámaras, iluminación, física y actuaciones |
| **Proyecto ANIMA Subtitle Studio** | `/renders/Archivo_Insolito_Del_Tamano_De_Una_Hormiga.subtitles.json` | 26 subtítulos editables con estilos, zonas seguras y palabras clave |

## 3. Estructura Narrativa (10 Escenas · 44 Planos)

1. **Escena 01 — El Despertar** (00:00–00:08): Primer plano de los ojos de Daniel abriéndose a 5 mm sobre fibras textiles colosales.
2. **Escena 02 — El Dormitorio Gigante** (00:08–00:21): Recorrido entre pelos y fibras hacia el horizonte de la almohada, mesita de noche y ventana iluminada.
3. **Escena 03 — La Caída y la Ley Cuadrado-Cubo** (00:21–00:32): Caída al suelo de madera con comparativa de caída libre, cubos de relación masa/superficie y estelas de resistencia del aire.
4. **Escena 04 — La Gota de Agua** (00:32–00:54): Aproximación e interacción con una gota colosal translúcida, vectores de tensión superficial y fuerza de adhesión.
5. **Escena 05 — La Selva del Jardín** (00:54–01:05): Inmersión entre briznas gigantes de césped, raíces, rocas, hojas con rocío y polen suspendido.
6. **Escena 06 — El Encuentro con la Hormiga** (01:05–01:18): Cara a cara con una hormiga realista de 8.5 mm con locomoción articulada y micro-clics tarsales sutiles.
7. **Escena 07 — La Telaraña** (01:18–01:32): Contacto accidental con una hebra pegajosa perlada dentro de una red radial iluminada a contraluz.
8. **Escena 08 — La Presencia** (01:32–01:41): Vibraciones propagándose por la seda y descenso progresivo de la araña doméstica de 15.5 mm.
9. **Escena 09 — Perspectiva Humana** (01:41–01:46): Plano general a escala humana mostrando la aparente calma del jardín cotidiano.
10. **Escena 10 — Reflexión Final y Corte a Negro** (01:46–01:51.23): Daniel atrapado mirando hacia la araña sobre él, cierre dramático y corte seco a negro y silencio absoluto.

## 4. Subtítulos Dinámicos Evolutivos (6 Fases)

Generados en formato ASS (`Liberation Sans` Bold, texto blanco con contorno oscuro y sombra proyectada, máximo 2 líneas, margen inferior elevado `MarginV 215–225` dentro de la zona segura de TikTok, Reels y Shorts) y quemados directamente en `Archivo_Insolito_Del_Tamano_De_Una_Hormiga_FINAL.mp4`:

- **Introducción**: Rebote dinámico de entrada y palabras clave ampliadas en amarillo dorado.
- **Explicaciones científicas**: Deslizamiento ascendente limpio con conceptos físicos (*MASA*, *SUPERFICIE*, *TENSIÓN SUPERFICIAL*, *ADHESIÓN*) en amarillo luminoso.
- **Exploración**: Aparición cinematográfica discreta con ligero respiro tipográfico.
- **Encuentro con la hormiga**: Acercamiento progresivo sutil de tensión.
- **Telaraña y araña**: Entrada inquietante con enfoque progresivo (`blur -> nítido`) y expansión lenta de suspenso.
- **Reflexión final**: Énfasis dramático de alto contraste con corte abrupto (`0 ms`) al final del audio.

## 5. Mejoras Permanentes Incorporadas al Motor

- Eliminación de doble render WebGL por fotograma causado por `OrbitControls` en modo producción (`camera.lookAt` directo).
- Corrección exacta de anclaje de la gota de agua heroica compensando el desplazamiento local en `MicroWorldStageController`.
- Optimización de renderizado por software en modo headless (gestión de sombras sincronizada con cortes de plano y exportación binaria limpia).
- Validación anti-HTML y de tipo MIME real (`video/mp4`, `application/zip`) en `FinishedProductionOverlay` para impedir descargas erróneas de 9 bytes en iOS Safari, sumando respaldo `.zip` directo.

## 6. Validación y Limitaciones Honestas

- **Validación previa al render**: 8 fotogramas clave inspeccionados visualmente en 2 rondas (`720×1280`, 0 errores de consola) corrigiendo encuadre vertical 9:16, obstrucciones de fibras/hojas y anclaje de la gota.
- **Validación posterior al ensamblaje**: Decodificación íntegra sin errores (`ffmpeg -v error -f null -`), comprobación de átomo `moov` en los primeros 64 KB (`+faststart`), integridad `zipfile.testzip()`, verificación HTTP `200 OK` con MIME real (`video/mp4` y `application/zip`) e inspección visual de fotogramas extraídos del MP4 FINAL (incluyendo corrección de margen horizontal en el último subtítulo).
- **Limitaciones honestas**: Debido a que el entorno de ejecución carece de GPU hardware (renderizado WebGL por software CPU SwiftShader), se eligió la resolución alternativa aprobada `720×1280` (escalada limpiamente con Lanczos desde fotogramas 3D nativos `450×800` a 20 FPS remuestreados a 30 FPS H.264 con subtítulos vectoriales nativos a `720×1280`), garantizando entrega completa y fiel en tiempo razonable sin comprometer la nitidez tipográfica ni la fluidez.
