# Informe de Pruebas, Verificación y Limitaciones — Unified Studio

Fecha de verificación: diciembre de 2026  
Versión: Visualizador 3D de Pedro — Unified Studio 1.0  

---

## 1. Pruebas automatizadas unitarias y de regresión (`node:test` + `tsx`)

Comando ejecutado:
```bash
npx --yes tsx --test \
  assets/civilizations/civilizationCatalog.test.ts \
  assets/urban/urbanCatalog.test.ts \
  src/ui/viewportComfort.test.ts \
  src/app/navigation.test.ts \
  src/workspaces/resourceCatalogIndex.test.ts \
  src/projects/projectManager.test.ts \
  src/engines/engineAdapters.test.ts
```

**Resultado global: 36/36 pruebas aprobadas (0 fallos, 0 omitidas).**

| Suite | Pruebas | Cobertura verificada |
|---|---:|---|
| `src/app/navigation.test.ts` | 6 | 5 áreas principales en orden, mapeo íntegro 18→5 sin pérdida, filtrado contextual de herramientas en Taller (ej. hormiga vs humano), diferencia de modo Simple vs Pro, bloques contextuales del Inspector Universal y ciclo de 4 estados del SmartPanel. |
| `src/engines/engineAdapters.test.ts` | 3 | Política de máximo 1 contexto WebGL activo en las 18 secciones, validación honesta de compatibilidad entre recursos y motores (sin compatibilidad simulada), diagnóstico real sin métricas fabricadas en entorno Node. |
| `src/projects/projectManager.test.ts` | 3 | Catálogo de 3 demostraciones cinematográficas (*Del tamaño de una hormiga*, *La ciudad que nunca duerme*, *El Imperio romano y la barra de jabón*), CRUD completo (`create/rename/duplicate/delete`) con exportación/importación JSON round-trip, descubrimiento no destructivo de proyectos heredados. |
| `src/workspaces/resourceCatalogIndex.test.ts` | 3 | Índice centralizado sobre catálogos existentes cubriendo las 8 categorías requeridas (364 recursos), filtros por categoría/subcategoría/expansión/favoritos/recientes/propios/orden alfabético y caché determinista de miniaturas SVG (0 contextos WebGL extra). |
| `src/ui/viewportComfort.test.ts` | 5 | Detección de viewport compacto móvil (vertical y horizontal), estado plegado inicial en móvil, colapso automático al rotar y comportamiento limpio de Pantalla Limpia. |
| `assets/civilizations/civilizationCatalog.test.ts` | 8 | Regresión intacta de escenarios históricos, animaciones, construcción progresiva, multitudes, rutas comerciales y serialización ANIMA 3D Studio. |
| `assets/urban/urbanCatalog.test.ts` | 8 | Regresión intacta de 5 sectores urbanos, 6 interiores narrativos, 8 vestuarios, vehículos, cerebro 3D, reloj narrativo y política de escenario pesado único. |

---

## 2. Compilación y análisis estático

- `npm run build` (`vite build`): **aprobado** (0 errores de empaquetado).
- `npm run lint` (`tsc --noEmit`): **aprobado** (0 errores de TypeScript en modo estricto).

---

## 3. Verificación real en navegador (Chromium Headless vía Playwright CLI)

> **Nota explícita de alcance:** Las pruebas de navegador y capturas siguientes fueron ejecutadas en **Chromium Headless (Playwright)** emulando los viewports CSS de iPhone SE, iPhone 13/14, iPhone 11 vertical, iPhone 11 horizontal y escritorio. **No se ejecutaron pruebas en hardware físico iPhone 11 con iOS Safari/WebKit**, por lo que particularidades exclusivas de WebKit iOS (como el comportamiento exacto de `env(safe-area-inset-bottom)` sobre la barra Home física, gestión de memoria de WebGL de iOS bajo presión térmica o el soporte de códecs `MediaRecorder` en iOS Safari) deben validarse manualmente en dispositivo real.

### Matriz de viewports verificados

| Dispositivo / Perfil simulado | Resolución CSS | Desbordamiento horizontal (`scrollWidth > innerWidth`) | Errores de consola | Advertencias de consola | Resultado |
|---|---:|---|---:|---:|---|
| iPhone SE | `375 × 667` | No (`false`) | 0 | 0 | Aprobado |
| iPhone 13 / 14 | `390 × 844` | No (`false`) | 0 | 0 | Aprobado |
| **iPhone 11 (vertical, prioritario)** | `414 × 896` | No (`false`) | 0 | 0 | Aprobado |
| **iPhone 11 (horizontal)** | `896 × 414` | No (`false`) | 0 | 0 | Aprobado |
| Escritorio estándar | `1440 × 900` | No (`false`) | 0 | 0 | Aprobado |

### Mediciones ergonómicas destacadas en `414 × 896` (iPhone 11)

- Altura mínima táctil en botones de barra inferior (`Inicio | Recursos | Taller | Estudio | Exportar`): **48 px CSS** (supera el mínimo de 44 × 44 px).
- Altura combinada de barra superior + barra inferior fija: **114 px / 896 px = 12,7 %** de la pantalla, dejando el visor 3D como protagonista.
- Conmutación de tema oscuro (predeterminado) ↔ tema claro verificada visualmente con contraste legible.
- Flujo contextual verificado: al cambiar el tipo de recurso en Taller de *Humanos* a *Artrópodos*, las herramientas incompatibles como *Vestidor* se ocultan automáticamente.

### Defectos detectados por inspección visual y corregidos en el ciclo de refinamiento

1. **Superposición del Inspector en `AnimaSubtitleStudio` (escritorio `1440×900`):** Al pasar de Taller a Subtítulos con el Inspector abierto, el panel derecho del Inspector cubría la lista de presets de subtítulos y mostraba controles 3D irrelevantes. **Corregido:** el Inspector Universal 3D y su botón se ocultan automáticamente cuando el motor activo es `subtitulos` (2D), y el botón de motor sincroniza la sub-pestaña activa de Estudio.
2. **Ligero solapamiento superior del Inspector con `TallerWorkspaceBar` (escritorio `1440×900`):** Con `top-[56px]`, el borde superior del Inspector invadía el extremo derecho de la barra contextual del Taller. **Corregido:** se ajustó a `top-[100px]` en escritorio y móvil; reverificado con captura posterior (`desktop_1440_taller_inspector_fixed.png`).
3. **Iniciales con paréntesis en tarjeta SVG (`Pedro (IntechNology)` → `P(`):** Al tomar la primera letra de cada palabra separada por espacio, el paréntesis de `(IntechNology)` aparecía como segunda inicial. **Corregido:** se eliminan signos de puntuación iniciales antes de extraer iniciales (`PI`), reverificado en `mobile_414_recursos_fixed.png`.

---

## 4. Limitaciones reales pendientes (documentadas con transparencia)

1. **Verificación en hardware iPhone 11 / iOS Safari real:** Como se indicó arriba, la validación automatizada cubrió Chromium Headless en los tamaños exactos de iPhone 11 (`414×896` y `896×414`), no WebKit nativo sobre iOS físico.
2. **Grabación de video directa en navegador vs masterización H.264/AAC:** La exportación en tiempo real desde el navegador depende de `MediaRecorder` (WebM en Chromium o MP4 según soporte de cada navegador). La masterización con FFmpeg (`H.264 + AAC + faststart`) sigue siendo un proceso externo de empaquetado; la app lo explica honestamente en el Centro de Exportación en lugar de simular una conversión inexistente.
3. **Métricas de memoria en navegadores no-Chromium:** `performance.memory` es una API no estándar de Chromium; en Safari/Firefox, el panel de Diagnóstico Real muestra explícitamente «No expuesto por este navegador» en lugar de inventar cifras.
4. **Esquemas de línea temporal nativos por motor:** Video Studio, Motor Narrativo Urbano 3D, Micro Mundo Vol. 01 y ANIMA Subtitle Studio conservan sus modelos internos especializados para no romper proyectos ni demostraciones existentes; la capa de Estudio los unifica en navegación y gestión de proyectos sin imponer una reescritura destructiva de los motores.
5. **Modularización progresiva de `src/App.tsx`:** Aunque se extrajeron la navegación (`src/app/`), los adaptadores de motor (`src/engines/`), el gestor de proyectos (`src/projects/`), el índice de recursos (`src/workspaces/`) y los componentes unificados (`src/ui/`), gran parte del estado de los 18 controladores históricos sigue centralizado en `src/App.tsx` para preservar estabilidad total y compatibilidad con las 18 rutas previas.
