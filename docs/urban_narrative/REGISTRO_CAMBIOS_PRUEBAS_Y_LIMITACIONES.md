# Registro de Cambios, Pruebas Verificadas (§24) y Limitaciones Honestas

**Expansión:** Visualizador 3D de Pedro — *Urban Narrative & Human Performance Expansion (Long Cinema Production System)*  
**Versión de paquete:** `1.0.0`  
**Alcance respetado (§25):** Esta entrega construye el motor narrativo completo, escenarios, interiores, arquetipos, actuaciones, interacciones IK, diálogo/lip-sync, percepción alterada POV, ciencia del sueño 3D, línea temporal de 15 pistas, 5 demos ejecutables (A–E), exportación segmentada, intercambio ANIMA 3D Studio + `.glb` y documentación. **No genera todavía el cortometraje final «La ciudad que nunca duerme»** (pendiente de guion definitivo, diálogos y voces).

---

## 1. Respaldo y Paquete Descargable

- **Respaldo previo a la expansión:** `/public/downloads/backup_pre_urban_narrative.zip` (conserva `src/`, `assets/`, `package.json`, `index.html`, `metadata.json` y `vite.config.ts` anteriores a la expansión).
- **Paquete JSON de intercambio ANIMA 3D Studio:** `/public/downloads/ANIMA_3D_UrbanNarrative_ExchangePackage_v1.json`.
- **Paquete ZIP final de la expansión:** `/public/downloads/Pedro3D_UrbanNarrative_Expansion.zip` (incluye `assets/urban/`, `src/narrative/`, `src/video/narrativeExporter.ts`, `src/components/UrbanNarrativeViewport.tsx`, `src/components/UrbanNarrativeDock.tsx`, `docs/urban_narrative/` y el paquete de intercambio JSON).

---

## 2. Registro de Cambios (Archivos Nuevos y Modificados)

### Módulos nuevos del motor narrativo (`/src/narrative/`)
- `src/narrative/humanPerformance.ts`: 17 expresiones combinables + microexpresiones, 8 modos de mirada, sistema de fatiga 0–100% (5 estados no ligados a horas + 12 parámetros), 45 animaciones urbanas en 4 categorías y 16 interacciones sincronizadas de 2 personajes con solucionador analítico IK de 2 huesos (`solveArmContactIK`).
- `src/narrative/dialogueAndLipSync.ts`: 6 canales de audio independientes, sincronización labial explícita en 2 modos (`visemas_fonemas` vs `amplitud_aproximada` claramente diferenciados), reacciones de escucha, extractor de envolvente 20 Hz y sintetizador WAV de prueba.
- `src/narrative/cinematographyDirector.ts`: 17 presets de cámara cinematográfica y evaluador seguro no estroboscópico de Percepción Alterada (`evaluateAlteredPerception`) estrictamente restringido a cámaras subjetivas POV (`onlyOnSubjectivePov: true`).
- `src/narrative/urbanRigAdapter.ts`: adaptador de poses urbanas sobre rigs humanos `pointSegment3D` (brazos, piernas sentadas/acostadas/caminando, postura fatigada y malla de ojeras progresivas `UrbanEyeFatigueDarkCircles`).
- `src/narrative/narrativeTimeline.ts`: línea temporal determinista de 15 pistas, personajes persistentes entre escenas, CRUD completo, serialización JSON / `localStorage` y las 5 demos obligatorias (`DEMO A` a `DEMO E`).
- `src/narrative/index.ts`: exportaciones públicas del motor narrativo.
- `src/narrative/narrativeEngine.test.ts`: suite de pruebas unitarias (`node:test`).

### Biblioteca 3D urbana y controlador de escena (`/assets/urban/`)
- `assets/urban/urbanCatalog.ts`: 5 sectores modulares de ciudad, 5 estados de evolución urbana no atados a días + 9 parámetros granulares, 6 interiores bajo demanda, 8 vestuarios urbanos mapeados a ítems reales de `WARDROBE_CATALOG`, 13 arquetipos humanos compatibles con el rig existente, 7 vehículos, 4 estados de tráfico, 6 momentos del día, clima, Reloj Narrativo unificado y 4 perfiles de rendimiento (incluyendo `mobile_preview` para iPhone 11).
- `assets/urban/ModularCityBuilder.ts`: ciudad moderna modular de 5 sectores con `InstancedMesh` para farolas, árboles, residuos y peatones, semáforos y tráfico integrado.
- `assets/urban/UrbanInteriorsBuilder.ts`: 6 interiores cargados de uno en uno bajo demanda (`vivienda_daniel_elena`, `hospital`, `estudio_noticias`, `laboratorio_cientifico`, `supermercado` con inventario paramétrico, y `pasillo_oscuro` con `SubjectiveAmbiguousSilhouette` exclusivamente visible en POV).
- `assets/urban/UrbanVehiclesBuilder.ts`: 7 clases de vehículos con ruedas giratorias, luces, puertas articuladas y sirenas suaves alternantes.
- `assets/urban/TvBroadcastSystem.ts`: pantalla TV 3D funcional con `CanvasTexture` (`EMISIÓN FICTICIA`), soporte de imagen/video y filtro Web Audio pasa-banda simulando bocina de televisor.
- `assets/urban/BrainSleepScienceBuilder.ts`: modelo cerebral 3D con separación estricta entre `AnatomicalBrainModel` y `SymbolicConceptualOverlay` desactivable, 7 modos de visualización, transición cabeza→cerebro y monitor EEG ilustrativo.
- `assets/urban/UrbanNarrativeStageController.ts`: gestor de escena que garantiza un único entorno pesado activo en memoria, recicla/desecha el anterior al cambiar de modo, gestiona actores persistentes sin contornos negros (`outline: false`) y sincroniza lluvia, iluminación y actuaciones.
- `assets/urban/urbanAnimaExchange.ts`: generador del paquete JSON versionado ANIMA 3D Studio y exportador real `.glb` binario con `GLTFExporter`.
- `assets/urban/urbanCatalog.test.ts`: suite de pruebas unitarias (`node:test`).

### Exportación de video e interfaz de usuario
- `src/video/narrativeExporter.ts`: exportador segmentado escena por escena (`16:9`/`9:16`, `24`/`30` FPS, `720p`/`1080p`), captura limpia sin interfaz, checkpoints reanudables y detección honesta de códec real (nunca renombra WebM como MP4; incluye comando FFmpeg cuando el navegador entrega WebM).
- `src/components/UrbanNarrativeViewport.tsx`: visor WebGL dedicado de la sección `Narrativa`, con capas ópticas seguras solo en POV subjetivo y desmonte automático de `PedroViewport` para proteger RAM móvil.
- `src/components/UrbanNarrativeDock.tsx`: panel compacto de 5 pestañas (`Demos A–E`, `Ciudad / Int.`, `Actuación`, `Diálogos / Ciencia`, `Timeline / Exp.`).
- **Ajustes quirúrgicos en archivos existentes (sin regresiones):**
  - `assets/characters/AnimaCharacterBuilder.ts` y `assets/characters/CustomHumanBuilder.ts`: soporte del método `setUrbanPerformance`.
  - `src/components/PedroViewport.tsx`: agregado `'narrativa'` a `ViewerSection`.
  - `src/components/ViewerControls.tsx`: pestaña `Narrativa` en navegación móvil y escritorio, tarjeta superior legible sobre escenas nocturnas y recentrado de cámara.
  - `src/App.tsx`: carga diferida (`lazy`) de `UrbanNarrativeViewport` y `UrbanNarrativeDock`, rutas `?section=narrativa&demo=a..e` y apertura limpia sin modal bloqueante en `/` (manteniendo accesible «Corto Final MP4»).

---

## 3. Matriz Honesta de Pruebas Obligatorias (§24)

Las pruebas se clasifican estrictamente en **Exitosas**, **Fallidas** o **No ejecutadas**.

| # | Prueba requerida (§24) | Estado | Evidencia / Detalle honesto |
|---|------------------------|--------|-----------------------------|
| 1 | Preservación del 100% de módulos previos (Pedro, Elenco, Creador, Animales, Criaturas, Anatomía, Vuelo, Locomoción, Vestidor, Voz, Lab facial, Escenarios, Historia, Video, Objetos) | **Exitosa** | Verificado con `31/31` pruebas unitarias (incluyendo suites de Civilizaciones y Video Studio), compilación Vite sin errores, `lint` limpio y verificación visual en Chromium de `/` y `/?section=historia`. |
| 2 | Ciudad modular de 5 sectores con activación individual y transición de 5 estados no atados a días + 9 parámetros | **Exitosa** | Validado por pruebas unitarias (`urbanCatalog.test.ts`), pruebas en navegador en `DEMO B` y `DEMO E` (Estado 01 Normalidad vs Estado 04 Disrupción Social) con 0 errores de consola. |
| 3 | 6 interiores urbanos cargados bajo demanda (1 entorno pesado activo a la vez) y limpieza de memoria al cambiar | **Exitosa** | Validado en `UrbanNarrativeStageController` por prueba unitaria dedicada (`enforces single active heavy environment...`) y render real en navegador de Vivienda (`DEMO A`), Hospital (`DEMO C`) y Pasillo (`DEMO D`). |
| 4 | 13 arquetipos urbanos y 8 vestuarios modulares compatibles con `WARDROBE_CATALOG` sin contornos negros por defecto | **Exitosa** | Prueba unitaria verifica que todos los ítems de vestuario existen en `WARDROBE_CATALOG`, construye los 13 arquetipos con rigs humanos reales y confirma `outline: false` en capturas visuales. |
| 5 | 17 expresiones combinables, microexpresiones y 8 modos de mirada | **Exitosa** | Validado en `narrativeEngine.test.ts` (combinación de expresiones, parpadeo/microsacadas y 8 modos de mirada sin `NaN`). |
| 6 | Sistema de fatiga 0–100% con 5 estados no ligados a horas, 12 parámetros y ojeras 3D visibles | **Exitosa** | Validado en `narrativeEngine.test.ts` y mediante malla `UrbanEyeFatigueDarkCircles` integrada en `urbanRigAdapter.ts`, visible en `DEMO C`. |
| 7 | 45 animaciones urbanas en 4 categorías sin `NaN` | **Exitosa** | Los 45 identificadores (14 domésticas, 12 agotamiento, 11 emocionales, 8 médicas) se evalúan deterministamente en `narrativeEngine.test.ts`. |
| 8 | 16 interacciones sincronizadas de 2 personajes con contacto físico real por IK de brazo | **Exitosa** | Validado por solucionador analítico `solveArmContactIK` en `narrativeEngine.test.ts` y visualmente en `DEMO C` (médica examinando al paciente en camilla). |
| 9 | 6 canales de audio + lip-sync honesto (`visemas_fonemas` vs `amplitud_aproximada`) + WAV demo | **Exitosa** | Validado en `narrativeEngine.test.ts` (encabezado RIFF/WAVE válido, etiquetas explícitas sin engaño, reacciones de escucha y envolvente 20 Hz). |
| 10 | Visualización 3D del cerebro y ciencia del sueño separando `AnatomicalBrainModel` de `SymbolicConceptualOverlay` | **Exitosa** | Validado en `urbanCatalog.test.ts` (desactivar capa simbólica conserva intacta la anatomía) y visualmente en modo `Cerebro` dentro de Chromium. |
| 11 | Percepción alterada segura (sin estroboscopio) estrictamente limitada a cámaras subjetivas POV | **Exitosa** | Comprobado por prueba unitaria (`urbanCatalog.test.ts` y `narrativeEngine.test.ts`) y visualmente comparando `DEMO D` en POV subjetivo (silueta + viñeta suave) frente a cámara externa objetiva (pasillo completamente vacío y sin distorsión). |
| 12 | 7 tipos de vehículos urbanos + 4 estados de tráfico | **Exitosa** | Validado en `urbanCatalog.test.ts` y visible en `DEMO B` y `DEMO E` (patrulla con luces, ambulancia, autobús, sedán, semáforos). |
| 13 | TV 3D funcional con `EMISIÓN FICTICIA` y filtro Web Audio | **Exitosa** | Probada construcción de `TvBroadcastSystem` (CanvasTexture, carga imagen/video y filtro pasa-banda Web Audio). Nota: la salida audible del altavoz no se percibe en entorno headless sin dispositivo de audio físico. |
| 14 | 17 presets de cámara cinematográfica + línea temporal de 15 pistas con CRUD, persistencia y 5 Demos (A–E) | **Exitosa** | Validado en `narrativeEngine.test.ts` (determinismo, CRUD, serialización JSON ida y vuelta) y render real en Chromium de las 5 demos A–E. |
| 15 | Exportación de video segmentada (16:9 / 9:16, 24/30 FPS, 720p/1080p, checkpoints, detección honesta de contenedor) | **Exitosa (parcial en headless)** | Lógica de dimensiones, checkpoints, detección honesta WebM/MP4 y generación de comando FFmpeg verificadas en `narrativeEngine.test.ts`. La grabación completa de un video largo de 4–10 minutos en navegador headless CPU no se ejecutó de principio a fin por tiempo de render por software. |
| 16 | Intercambio ANIMA 3D Studio (JSON versionado + `.glb` binario) | **Exitosa** | Generado `/public/downloads/ANIMA_3D_UrbanNarrative_ExchangePackage_v1.json` y validado en `urbanCatalog.test.ts`; `exportObject3DToGlb` conectado a `GLTFExporter` en `UrbanNarrativeViewport.tsx`. |
| 17 | Fluidez y diseño responsivo en móvil (iPhone 11) | **Exitosa (emulación `390×844`) / No ejecutada en hardware físico** | Verificada interfaz móvil `390×844` en Chromium headless (navegación de una fila, dock compacto, perfil `mobile_preview`, desmonte de `PedroViewport` y un solo entorno pesado activo). **No se ejecutó en un dispositivo físico iPhone 11 con Safari iOS**, por lo que los FPS reales y el consumo exacto de memoria en hardware físico quedan pendientes de medición directa en el teléfono. |
| 18 | Cero errores en consola, compilación limpia y documentación completa | **Exitosa** | `0 errores` y `0 advertencias` en consola de navegador en todas las vistas probadas; `31/31` pruebas unitarias en verde; `vite build` y `lint` limpios; 5 documentos en `/docs/urban_narrative/`. |

---

## 4. Limitaciones Técnicas Honestas

1. **Contenedor de video en el navegador (`MP4` vs `WebM`):** El exportador segmentado (`src/video/narrativeExporter.ts`) usa `MediaRecorder` nativo del navegador. En navegadores que soportan `video/mp4` (como Safari moderno o builds con H.264), entrega `.mp4` real; en navegadores Chromium sin códec H.264/MP4 en `MediaRecorder`, entrega honestamente `.webm` (nunca renombra un WebM como `.mp4`) y muestra el comando `ffmpeg` exacto para remuxear/transcodificar a MP4 H.264 + AAC compatible con Safari/iPhone.
2. **Lip-sync por audio importado:** Cuando se importa un archivo WAV/MP3 sin guion fonético alineado, el sistema opera en modo `amplitud_aproximada` y lo indica explícitamente en la UI. Para articulación de visemas exactos en español (`visemas_fonemas`), el usuario introduce o pega el texto del diálogo en el clip correspondiente.
3. **Pruebas en iPhone 11 físico:** La verificación móvil se realizó en Chromium a resolución `390×844` con arquitectura pensada para iPhone 11 (`mobile_preview`, `maxPixelRatio: 1.25`, sombras `512`, `InstancedMesh` y 1 entorno pesado activo). No existe acceso a un iPhone 11 físico dentro de este entorno para medir telemetría nativa de Safari iOS.
4. **Estilización low poly procedural:** Los edificios, interiores, vehículos y el modelo cerebral son geometrías procedurales optimizadas para rendimiento en tiempo real; la capa científica simbólica del cerebro es ilustrativa y está explícitamente etiquetada y separada del modelo anatómico.
5. **Cortometraje final no generado aún:** Tal como exige la especificación, el proyecto «La ciudad que nunca duerme» queda listo como plataforma de producción, sin generar ni exportar el cortometraje final hasta recibir el guion y las voces definitivas.
