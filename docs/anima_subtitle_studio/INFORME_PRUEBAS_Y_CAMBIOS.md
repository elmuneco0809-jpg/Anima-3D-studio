# ANIMA Subtitle Studio v0.1.0 — Informe de Pruebas, Verificación y Cambios

Fecha de verificación: 2026-12-01  
Módulo: **ANIMA Subtitle Studio v0.1.0 (Dynamic Caption Engine)** integrado en **Visualizador 3D de Pedro**.

---

## 1. Resumen de Cambios Realizados

### Motor Independiente de Subtítulos (`src/subtitles/` — cero dependencias de Three.js)
- `src/subtitles/types.ts`: Esquema versionado `.animaSubtitle.json` (`anima-subtitle/0.1.0`), propiedades por palabra, 12 animaciones de entrada, 11 activas, 7 salidas, 6 curvas, zonas seguras, keyframes espaciales, puntos de seguimiento manual y firma `AnimaSubtitleEngineAPI`.
- `src/subtitles/presets.ts`: Los 10 presets profesionales editables (`viral_shorts`, `ciencia_curiosidades`, `ciencia_sin_filtros`, `terror_psicologico`, `documental_cinematografico`, `dialogos_cinematograficos`, `datos_cientificos_absurdos`, `karaoke_dinamico`, `epico`, `adaptative_narrative`), fuentes redistribuibles OFL (`Montserrat`, `Oswald`, `Bebas Neue`, `Cinzel`, `Space Grotesk`, `Plus Jakarta Sans`, `JetBrains Mono`), 8 posiciones y 6 perfiles de zonas seguras.
- `src/subtitles/parsers.ts`: Importación y exportación bidireccional de `SRT`, `VTT`, `ASS`, `TXT`, `JSON` (por frase y por palabra) y `.animaSubtitle.json`, conservando explícitamente la distinción `real_word` vs `estimated_from_phrase` vs `manual` y detectando pensamientos internos `(texto)`.
- `src/subtitles/keywordDetector.ts`: Detector configurable de términos científicos, groserías **sin censura automática**, vocabulario histórico/épico, nombres propios, números/horas, signos enfáticos, emociones y reglas personalizadas.
- `src/subtitles/smartDirector.ts`: Director Inteligente determinista en español con vista previa antes de aplicar, deshacer/rehacer y respuesta honesta con sugerencias ante instrucciones no reconocidas.
- `src/subtitles/animationEngine.ts`: Evaluador determinista basado en `timeSec` (compatible con avance y retroceso en timeline), interpolación de fotogramas clave espaciales, seguimiento manual por puntos y ajuste automático dentro de zonas seguras.
- `src/subtitles/canvasRenderer.ts`: Renderizador Canvas2D unificado compartido 1:1 entre la vista previa WYSIWYG y la exportación (video, PNG transparente, fondo chroma key), con comparación dividida entre presets y hit-testing clicable por palabra.
- `src/subtitles/exporter.ts`: Detección honesta de capacidades (`MP4` vs `WebM`, nunca renombrando WebM como MP4), preservación de audio original vía `AudioContext`, exportación por segmentos, PNG transparente, chroma key, cancelación con `AbortController` y autoguardado en `localStorage`.
- `src/subtitles/transcription.ts`: Dictado local opt-in (`Web Speech API`), catálogo de modelos locales bajo demanda sin pesos binarios dentro del ZIP, decodificación real de forma de onda (`AudioContext.decodeAudioData`) y aviso transparente de costos para proveedores externos.
- `src/subtitles/demos.ts`: Las 5 demostraciones obligatorias editables y exportables (Demos A–E) enlazadas a los recursos reales existentes (`Archivo_Insolito_La_Ciudad_Que_Nunca_Duerme_EP01.mp4` e `imperio_romano_jabon_audio.mp3`).
- `src/subtitles/engineApi.ts` y `src/subtitles/index.ts`: Implementación completa de la API pública reutilizable para ANIMA 3D Studio.
- `src/subtitles/subtitleEngine.test.ts`: Batería de pruebas unitarias (`node:test`).

### Interfaz de Usuario e Integración (`src/components/subtitles/`, `App.tsx`, `ViewerControls.tsx`, `FinishedProductionOverlay.tsx`)
- `src/components/subtitles/AnimaSubtitleStudio.tsx`: Sección independiente **ANIMA Subtitle Studio** (sin montar Three.js ni WebGL mientras está activa), vista previa WYSIWYG interactiva (clic en palabra y arrastre directo), selector de Demos A–E, importación de video/audio/subtítulos, relación de aspecto (`9:16`, `16:9`, `1:1`, `4:5`), zonas seguras, modo ligero móvil y pantalla completa.
- `src/components/subtitles/SubtitleTimeline.tsx`: Línea temporal multipista táctil con forma de onda real, pistas por hablante, bloques arrastrables/recortables, chips por palabra, marcadores, diamantes de keyframes, bucle de segmento, dividir/unir, copiar/pegar estilo y deshacer/rehacer.
- `src/components/subtitles/SubtitleInspector.tsx`: Inspector de 7 pestañas con roles ARIA (`Palabra`, `Estilo`, `Anim.`, `Voces`, `Director`, `Audio/SRT`, `Exportar`).
- Integración no destructiva en `PedroViewport.tsx`, `ViewerControls.tsx`, `App.tsx` y acceso directo en `FinishedProductionOverlay.tsx`. Todas las funciones existentes del Visualizador 3D de Pedro se conservan intactas.

---

## 2. Resultados de Verificación (§21)

### 2.1 Compilación, Tipado y Pruebas Unitarias
| Comprobación | Resultado | Detalle |
| --- | --- | --- |
| `npx --yes tsx --test src/subtitles/subtitleEngine.test.ts src/narrative/narrativeEngine.test.ts assets/urban/urbanCatalog.test.ts` | **APROBADO (21/21)** | 5 pruebas nuevas de ANIMA Subtitle Studio + 16 pruebas existentes de Narrativa Urbana y catálogo 3D sin regresiones. |
| `npm run build` (`compile_applet`) | **APROBADO** | Compilación de producción Vite limpia. |
| `npm run lint` (`tsc --noEmit`) | **APROBADO** | 0 errores de TypeScript. |

### 2.2 Verificación en Navegador Real (Chromium Desktop `1440×900` y Viewport Móvil iPhone 11 `390×844`)
| Prueba | Estado | Observación honesta |
| --- | --- | --- |
| Carga de sección `ANIMA Subtitle Studio` y aislamiento sin Three.js | **APROBADO** | Monta únicamente Canvas2D y elementos multimedia; al volver a la pestaña `Pedro` el visor 3D vuelve a montar su canvas sin errores (`0` errores de consola). |
| Vista previa en tiempo real con video real (`DEMO C — La ciudad que nunca duerme`) | **APROBADO** | Decodificación real del MP4 (`720×1280`, `readyState = 4`) con subtítulos animados sincronizados sobre los planos 3D reales. |
| 10 presets editables y 5 demostraciones obligatorias (Demos A–E) | **APROBADO** | Verificados todos los presets, Demo B sin censura de groserías y Demo E con tiempos reales por palabra (`real_word`). |
| Director Inteligente (previsualización, aplicación y deshacer) | **APROBADO** | Probada la instrucción *«Resalta las palabras científicas en amarillo»* en navegador y las 6 instrucciones de ejemplo + comando desconocido en pruebas unitarias. |
| Interfaz responsiva iPhone 11 (`390×844`) | **APROBADO (emulación)** | `overflowX: false` (`scrollWidth === 390`), botones táctiles accesibles, selector móvil `Editor / Timeline` y barra compacta de 2 filas. |
| Hardware físico iPhone 11 (Safari iOS real) | **NO EJECUTABLE EN CONTENEDOR** | Se validó layout y modo ligero en viewport `390×844` en Chromium; la codificación `MediaRecorder` / memoria real en iOS Safari debe comprobarse en un dispositivo físico iPhone 11. |

### 2.3 Video Real Exportado con Subtítulos Animados (§21)
Se ejecutó directamente el exportador integrado `window.__ANIMA_SUBTITLE_ENGINE__.exportVideo({ width: 720, height: 1280, fps: 30, mode: 'composite', includeAudio: true, startSec: 0, endSec: 9.5 })` sobre **DEMO C** (usando el video maestro real de Episodio 01):

- **Archivo generado por el navegador**: `DEMO_C_La_ciudad_que_nunca_duerme_Ep_01_subtitulado.mp4` (`932,467 bytes` / `911 KB`).
- **Inspección `ffprobe` (exportación directa del navegador)**:
  - Contenedor real: `mov,mp4,m4a,3gp,3g2,mj2` (`.mp4` genuino).
  - Pista de video: `720×1280` (`9:16`), códec `vp9`.
  - Pista de audio preservada: `opus`, `48000 Hz`, `2 canales` (`preservedAudio: true`), duración `9.55 s`.
- **Inspección `ffprobe` tras conversión estándar H.264 + AAC** (`libx264 yuv420p 30 FPS + aac 192 kbps`):
  - Contenedor: `mov,mp4`, `657,215 bytes` (`642 KB`), duración `9.59 s`, `720×1280`, `30/1 fps`, `aac 48000 Hz stereo`.
- **Inspección visual de fotogramas extraídos del MP4 real**:
  - Se verificó correspondencia WYSIWYG exacta en `t = 1.8 s` (*«Pasamos aproximadamente un tercio de nuestra vida durmiendo.»*): tipografía nítida, palabra `tercio` resaltada en azul cian, espaciado limpio sin colisiones, sin cajas de selección ni guías de zona segura quemadas sobre el video final.
- **Limpieza de peso del proyecto**: Todos los archivos temporales de prueba en `/tmp/` y capturas en `.playwright-cli/` fueron eliminados al finalizar para mantener el ZIP del proyecto ligero.

---

## 3. Limitaciones Reales y Recomendaciones

1. **Rendimiento de `MediaRecorder` en tiempo real bajo CPU sin GPU**: En entornos headless o dispositivos con CPU saturada, la grabación en tiempo real `canvas.captureStream(30)` a `720×1280` puede omitir fotogramas de video respecto a la pista de audio (en la prueba del contenedor sin GPU, el flujo VP9 registró `3.15 s` efectivos frente a `9.55 s` de audio). Para máxima fluidez en móviles como iPhone 11 se recomienda activar el botón **Ligero**, exportar a `720×1280` o utilizar la **exportación por segmentos** y/o **PNG transparente / chroma key**.
2. **Contenedor de exportación por navegador**: Chromium moderno y Safari soportan `video/mp4` nativo en `MediaRecorder`, mientras que algunos navegadores/versiones solo ofrecen `video/webm`. La aplicación detecta el contenedor real y nunca renombra `.webm` como `.mp4`; cuando resulta `WebM`, muestra el comando exacto de `ffmpeg` para convertir a H.264 + AAC.
3. **Reconocimiento local sin modelos pesados en el ZIP**: Por diseño (para evitar un ZIP de cientos de megabytes), ningún modelo Whisper/ONNX está empaquetado en el repositorio. El dictado local usa `Web Speech API` del navegador cuando está disponible, y la aplicación permite importar transcripciones externas (`SRT`, `VTT`, `ASS`, `TXT`, `JSON`) o crear/sincronizar subtítulos 100% manualmente sin conexión ni IA.
4. **Transcripción mediante APIs externas**: Por seguridad en entornos cliente, no se solicita ni almacena ninguna clave privada en el navegador; cualquier integración con proveedores externos de pago requiere configurar un endpoint proxy del lado del servidor y asumir los costos del proveedor.
