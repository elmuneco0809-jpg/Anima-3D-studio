# Guía de Navegación y Mapeo — Visualizador 3D de Pedro (Unified Studio)

Fecha de referencia: diciembre de 2026  
Versión: `2026.12 · Unified Studio 1.0`

## 1. Arquitectura de 5 Áreas Principales

La barra superior de 18 pestañas se sustituye por **5 áreas fijas** accesibles desde la barra inferior en móvil (prioridad iPhone 11, objetivos táctiles `>= 48 px`, sin desplazamiento horizontal) y desde la barra superior centrada en escritorio (`>= 1024 px`):

| Área | Propósito |
| --- | --- |
| **01 · Inicio** | Pantalla de bienvenida funcional: continuar último espacio, crear/abrir/duplicar/renombrar/eliminar proyectos, demostraciones cinematográficas (*Del tamaño de una hormiga*, *La ciudad que nunca duerme*, *El Imperio romano y la barra de jabón*), favoritos e importación directa de `.glb`, `.json` y audio. |
| **02 · Recursos** | Biblioteca visual centralizada sobre los catálogos existentes (sin duplicar geometrías) organizada en 8 categorías: Humanos, Animales, Artrópodos, Criaturas, Escenarios, Objetos, Vestuario y Animaciones/Efectos, con miniaturas SVG en caché (sin contextos WebGL extra), búsqueda, filtros, orden alfabético, recientes, favoritos y propios. |
| **03 · Taller** | Herramientas contextuales de creación y personalización que se filtran según el tipo de recurso seleccionado (Humanos, Mamíferos, Aves, Reptiles/Anfibios, Acuáticos, Artrópodos, Criaturas u Objetos). Nunca muestra herramientas incompatibles simultáneamente. |
| **04 · Estudio** | Centro de producción cinematográfica con acceso unificado a Video Studio, Motor Narrativo Urbano 3D, Micro Mundo Vol. 01, Escenarios, Historia, Elenco, Centro de Audio y ANIMA Subtitle Studio. |
| **05 · Exportar** | Salidas centralizadas (perfil *LISTO PARA PUBLICAR*, Video final, Grabación de escena, Captura PNG, GLB/glTF, Proyecto editable JSON, Subtítulos, Recursos individuales y Paquetes ANIMA 3D Studio) + panel de **Diagnóstico real**. |

---

## 2. Tabla de Correspondencia Completa (18 Secciones Anteriores -> 5 Áreas)

Ninguna de las 18 secciones originales fue eliminada. Todas siguen activas, con soporte intacto de enlaces directos (`?section=...`).

| # | Sección anterior (`ViewerSection`) | Área nueva | Motor activo | Ubicación exacta |
| --- | --- | --- | --- | --- |
| 1 | `pedro` (Pedro) | **Taller** | Motor Pedro 3D | Taller -> Humanos -> *Visor Pedro* |
| 2 | `personajes` (Elenco) | **Estudio** | Motor Pedro 3D | Estudio -> *Elenco* / Recursos -> *Humanos* |
| 3 | `creador` (Creador) | **Taller** | Motor Pedro 3D | Taller -> Humanos -> *Humanos* |
| 4 | `animales` (Animales) | **Taller** | Motor Pedro 3D | Taller -> Mamíferos / Aves / Reptiles / Acuáticos / Artrópodos |
| 5 | `criaturas` (Criaturas) | **Taller** | Motor Pedro 3D | Taller -> Criaturas -> *Criaturas* |
| 6 | `anatomia` (Anatomía) | **Taller** | Motor Pedro 3D | Taller (Modo Pro) -> *Anatomía* / *Veterinaria* |
| 7 | `vuelo` (Vuelo) | **Taller** | Motor Pedro 3D | Taller (Modo Pro, Aves/Artrópodos) -> *Vuelo* |
| 8 | `locomocion` (Locomoción) | **Taller** | Motor Pedro 3D | Taller (Modo Pro, Humanos/Artrópodos) -> *Locomoción* |
| 9 | `vestidor` (Vestidor) | **Taller** | Motor Pedro 3D | Taller -> Humanos -> *Vestidor* |
| 10 | `cara_voz` (Voz) | **Taller** | Motor Pedro 3D | Taller -> Humanos -> *Voz* / Estudio -> *Audio* |
| 11 | `laboratorio` (Laboratorio facial) | **Taller** | Motor Pedro 3D | Taller (Modo Pro, Humanos) -> *Lab facial* |
| 12 | `casa` (Escenarios) | **Estudio** | Motor Pedro 3D | Estudio -> *Escenarios* (Casa conectada + El Último Tren + Editor) |
| 13 | `historia` (Historia) | **Estudio** | Motor Pedro 3D | Estudio -> *Historia* (Constantinopla, Foro Romano, Campamento, Baño) |
| 14 | `narrativa` (Narrativa) | **Estudio** | Narrativa Urbana | Estudio -> *Urbano* / Inicio -> *La ciudad que nunca duerme* |
| 15 | `subtitulos` (Subtítulos) | **Estudio** | ANIMA Subtítulos | Estudio -> *Subtítulos* / Exportar -> *Subtítulos* |
| 16 | `micro` (Micro Mundo) | **Estudio** | Micro Mundo | Estudio -> *Micro* / Inicio -> *Del tamaño de una hormiga* |
| 17 | `video` (Video) | **Estudio** | Motor Pedro 3D | Estudio -> *Video* / *Línea temporal* |
| 18 | `objetos` (Objetos) | **Taller** | Motor Pedro 3D | Taller -> Objetos -> *Objetos* / Estudio -> *Objetos* |

---

## 3. Modo Simple vs Modo Profesional y Paneles Inteligentes

- **Modo Simple** (predeterminado): prioriza el flujo directo de proyectos, selección de recursos, vestidor, voz, escenarios, video y subtítulos.
- **Modo Profesional (`Pro`)**: habilita los laboratorios técnicos (Anatomía humana/veterinaria, Laboratorio facial avanzado, Locomoción IK, Vuelo aviar, Interacciones, Iluminación, Efectos, Diálogos y bloque *Avanzado* del Inspector Universal).
- **Paneles Inteligentes en móvil (4 estados)**:
  1. **Cerrado**: visor 3D despejado con botón flotante mínimo para reabrir.
  2. **Compacto**: barra resumen táctil con acciones rápidas.
  3. **Intermedio (~38–42 %)**: controles habituales con desplazamiento vertical natural.
  4. **Expandido (~62 %)**: edición profunda sin bloquear la barra de 5 áreas.
