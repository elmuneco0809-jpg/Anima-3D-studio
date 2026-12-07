# Informe de Compatibilidad de Motores, Proyectos y ANIMA 3D Studio

Fecha: diciembre de 2026

## 1. Matriz de Capacidades por Motor (`src/engines/engineAdapters.ts`)

| Capacidad | Motor Pedro 3D (`PedroViewport`) | Narrativa Urbana (`UrbanNarrativeViewport`) | Micro Mundo (`MicroWorldViewport`) | ANIMA Subtitle Studio (`AnimaSubtitleStudio`) |
| --- | :---: | :---: | :---: | :---: |
| Tipo de render | WebGL (Three.js) | WebGL (Three.js) | WebGL (Three.js) | Canvas 2D + Media |
| Cámara orbital interactiva | Sí | Sí | Sí | No aplica |
| Línea temporal nativa | Sí (Tomas JSON) | Sí (Guion Urbano JSON) | Sí (Demostraciones macro 5 mm) | Sí (Pistas SRT/VTT/ASS/JSON) |
| Grabación de lienzo | Sí (MediaRecorder) | Sí (MediaRecorder) | Sí (MediaRecorder) | No (exporta subtítulos/proyecto) |
| Captura PNG directa | Sí | Sí | Sí | Sí |
| Importación GLB/glTF | Sí (Visor Pedro) | No nativo | No nativo | No aplica |
| Exportación compatible ANIMA | Sí | Sí | Sí | Sí |

## 2. Política de Ciclo de Vida WebGL

- En cualquier estado de navegación (`Inicio`, `Recursos`, `Taller`, `Estudio`, `Exportar`), **como máximo un único motor WebGL** permanece montado en el DOM.
- Al entrar en `subtitulos`, los visores 3D se desmontan y liberan el contexto WebGL (`mountedWebGlCount = 0`).
- Las tarjetas visuales de la biblioteca **Recursos** utilizan miniaturas SVG deterministas almacenadas en caché en memoria (`Map`), evitando crear contextos WebGL adicionales por tarjeta.

## 3. Compatibilidad Honesta entre Recursos y Motores

- Cuando el usuario explora un recurso en **Recursos** cuyo motor nativo difiere del motor actualmente cargado (por ejemplo, un sector de *Narrativa Urbana* mientras está activo *Motor Pedro 3D*), la tarjeta muestra explícitamente el aviso *"Requiere cambiar a Narrativa Urbana"* y cambia automáticamente al motor compatible al abrirlo.
- No se simula ni falsifica compatibilidad directa entre formatos de línea temporal incompatibles: Video Studio (por tomas), Narrativa Urbana (por escenas y guion), Micro Mundo (escala 5 mm) y ANIMA Subtitle Studio (pistas de texto/audio) conservan sus formatos editables nativos y se comunican mediante exportación JSON/paquetes ANIMA.

## 4. Compatibilidad con Proyectos Anteriores y ANIMA 3D Studio

- **Almacenamiento heredado preservado**: las claves previas (`pedro3d:builtin-outfits:v1`, `pedro3d:custom-characters:v1`, `pedro3d:video-project:v1`, `pedro3d:urban-narrative-project:v1`, `anima_subtitle_project_v1`, entre otras) no se eliminan ni alteran.
- **Recuperación automática**: `discoverLegacyProjects()` detecta proyectos previos en `localStorage` y los lista en **Inicio** como proyectos recuperados editables.
- **ANIMA 3D Studio**: se mantienen intactas todas las estructuras de exportación ANIMA (`animaExport.ts`, `urbanAnimaExchange.ts`, `microAnimaExchange.ts`, `AnimaSubtitleStudio`) y sus accesos directos desde **Exportar**.
