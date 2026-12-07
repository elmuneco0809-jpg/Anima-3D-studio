# Reporte de Pruebas y Verificación · Expansión Vol. 01 (Roma & Constantinopla)

Resultados observados directamente en este entorno de desarrollo tras la implementación completa de **Historical Civilization Expansion Vol. 01 — Rome & Constantinople**.

---

## 1. Compilación y Tipado Estático

- **Vite Production Build (`npm run build` / `compile_applet`):** Aprobado sin errores.
- **TypeScript (`tsc --noEmit` / `lint_applet`):** Aprobado con **0 errores**.

---

## 2. Pruebas Unitarias (`npx --yes tsx --test`)

Se ejecutaron las 30 suites de pruebas unitarias del repositorio (`src/**/*.test.ts` y `assets/**/*.test.ts`):
- **Total de casos ejecutados:** 202
- **Aprobados:** 202
- **Fallidos:** 0

### Cobertura específica de Vol. 01 verificada
- `assets/civilizations/civilizationCatalog.test.ts`:
  - 31 prendas históricas, 8 presets de uniformes, 8 arquetipos históricos compatibles con `OutfitConfig`.
  - 27 objetos históricos (`arquitectura_historica`, `construccion_historica`, `comercio_cotidiano`, incluida `barra_jabon`).
  - 42 animaciones (32 históricas + 10 de baño moderno) con márgenes de seguridad mano-rostro (`>= 0.048 m`) y mano-lavabo (`>= 0.035 m`).
  - Sistema de multitudes (`1–36` actores, 6 presets), construcción progresiva (`0–100 %` y 6 fases), red de rutas comerciales (`TradeRouteNetwork`) y exportación/reconstrucción completa de paquetes ANIMA 3D (`anima-3d-asset-bundle`).
- `src/video/videoTimeline.test.ts`:
  - Registro de 24 escenarios de video (`constantinopla`, `foro_romano`, `campamento_legiones`, `construccion_historica`, `bano_moderno`, `puerto_comercial` + 18 previos).
  - Plantilla vertical `9:16` `imperio_romano_jabon` con 8 tomas encadenadas y serialización/deserialización JSON íntegra.
- Sin regresiones en pruebas previas (`houseLayout.test.ts`, `trainLayout.test.ts`, `propConfig.test.ts`, `wardrobe.test.ts`, `animaCharacters.test.ts`, `characterCreator.test.ts`, `locomotionEngine.test.ts`, `sceneAssetLibrary.test.ts`, `adaptiveRenderScheduler.test.ts`, etc.).

---

## 3. Verificación Visual en Navegador Real (Playwright Chromium Headless)

Se inspeccionaron capturas reales a `1440×900` (escritorio) y `390×844` (móvil vertical) con verificación de consola (**0 errores y 0 advertencias** tras correcciones):

1. **Constantinopla Imperial (`?section=historia&scenario=constantinopla`):** Murallas teodosianas con hiladas de ladrillo rojo, puerto del Cuerno de Oro, basílica cupulada, mercado, controles de sectores y oleaje visibles y operativos; captura móvil `390×844` sin desbordamientos de HUD.
2. **Foro Romano y Campamento de Legiones:** Columnatas, arco triunfal, templo, empalizada, praetorium, tiendas y formación de 12 legionarios con escudos.
3. **Construcción Histórica Progresiva:** Andamio de madera, grúa romana, sillería progresiva y multitud reposicionada delante del andamio sin intersección.
4. **Baño Moderno (`bano_moderno`):** Daniel con su vestuario habitual (sin armadura romana), cámara 3/4 mostrando rostro, manos lavando la cara con margen seguro, espuma, lavabo, barra de jabón y espejo.
5. **Vestidor (`Legionario romano` sobre Pedro):** Galea metálica con rostro/expresión de Pedro despejados, lorica segmentata, túnica roja, cíngulo con gladius, piernas completas con grebas de bronce, caligae y scutum proporcionado.
6. **Objetos (`barra_jabon`), Mapa de Rutas (`TradeRouteMapModal`) y Estudio de Video (`Roma & Jabón 9:16`):** Renderizado correcto de la barra de jabón en `Objetos`, mapa interactivo Roma ↔ Constantinopla con rutas y formularios, y plantilla vertical `9:16` de 8 tomas cargada correctamente.

### Defectos detectados durante la auditoría visual y corregidos
- **`Objetos` (`frameProp`):** Se corrigió un error en tiempo de ejecución al seleccionar objetos históricos (`dimensions` faltante en `HistoricalPropHandle`).
- **Vestidor (`faldellin_romano` sobre Pedro):** Se añadieron muslos y pantorrillas debajo del faldellín y grebas de bronce para evitar piernas transparentes al ocultar el pantalón base, y se ajustó la escala/ubicación del `escudo_scutum`.
- **Baño Moderno:** Se cambió el actor integrado para usar el rig auténtico de `createAnimaCharacter`, se ajustó la flexión de antebrazos en `lavarse_cara`, se mejoró el encuadre de la cámara `General` a 3/4 frontal y se ocultó la etiqueta `Multitud` en el encabezado del baño.
- **Colocación de multitudes y pestañas de `Objetos`:** Se despejaron las posiciones de multitud respecto a puestos de mercado en Constantinopla y postes de andamio en Construcción, y se usaron etiquetas cortas en las 5 categorías de `PropsDock`.

> **Nota sobre dispositivos físicos:** Todas las verificaciones anteriores se ejecutaron en Chromium headless en contenedor Linux; no se registran métricas de FPS de hardware iPhone físico no medido en este entorno.
