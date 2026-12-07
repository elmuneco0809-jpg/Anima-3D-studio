# Visualizador 3D de Pedro — Micro World & Scale Physics Expansion (Vol. 01)

**Motor:** Microscopic Survival & Macro Cinema Engine  
**Producción objetivo futura:** *¿Qué pasaría si fueras del tamaño de una hormiga?* — Archivo Insólito (el episodio final se renderizará al recibir el guion y la narración definitiva).

---

## 1. Arquitectura General y Conservación del Motor Existente

La expansión se integró como la sección dedicada **`Micro Mundo`** (`section: 'micro'`) dentro del Visualizador 3D de Pedro, reutilizando los subsistemas existentes sin duplicar ni eliminar recursos previos:

- **Personajes humanos:** Reutiliza `createAnimaCharacter('daniel' | 'elena-adult-f', { outline: false })`, el sistema facial universal (`UniversalFacialState`) y la cinemática de poses (`UrbanRigPose`).
- **Artrópodos y locomoción multipata:** Reutiliza `createArthropodRig` y el catálogo métrico real `ARTHROPOD_SPECIES_CATALOG` (`assets/arthropods/`), midiendo el volumen local real del rig para proyectar cada especie con sus milímetros reales frente al personaje reducido.
- **ANIMA Subtitle Studio:** Incorpora el **Preset 11 — `MICRO SCIENCE`** (`src/subtitles/presets.ts`) con detección de palabras clave científicas y de escala (`src/subtitles/keywordDetector.ts`).
- **Estilo artístico:** *Cinematic Stylized Low Poly 3D*, iluminación PBR (`RoomEnvironment`, `ACESFilmicToneMapping`), sombras suaves, materiales procedurales (`CanvasTexture` en sRGB + bump lineal) y **ausencia de contornos negros por defecto**.

---

## 2. Multiscale World Engine y Precisión WebGL

Implementado en `assets/micro/microScaleEngine.ts`:

- **Unidades soportadas:** metros (`m`), centímetros (`cm`), milímetros (`mm`) y micrómetros (`µm`) con conversión bidireccional exacta.
- **8 Presets de escala:** desde escala humana normal (`1.75 m`) hasta escala microscópica (`50 µm`), incluyendo `5 mm` (hormiga grande / referencia principal para Daniel), `2 mm` y `500 µm`.
- **Reescalado de mundo sin pérdida de precisión (World-Rescaling):** En lugar de encoger las mallas a `0.005` unidades (lo que provoca *z-fighting*, recorte de `near` plane y deriva de sombras), el motor mantiene al protagonista en ~`1.75` unidades de renderizado y reescala el entorno, las distancias de cámara y las especies alrededor mediante `worldUnitsPerMeter = 1.75 / characterHeightMeters`. Esto mantiene una relación `far / near` estable incluso a `50 µm`.
- **6 Comparadores de escala métricos reales:** Daniel frente a hormiga obrera (`14 mm`), araña doméstica (`18 mm`), escarabajo rinoceronte (`45 mm`), moneda estándar (`24 mm`), gota de agua (`4 mm`) y grano de sal (`0.5 mm`).

---

## 3. Física de Escala y Honestidad Científica

La premisa de reducción humana es ficticia; el HUD y el motor distinguen explícitamente tres niveles de rigor:

| Fenómeno | Etiqueta en interfaz | Modelo implementado | Aclaración científica |
| --- | --- | --- | --- |
| **Ley Cuadrado-Cubo** | `Fórmula calculada` | Escalado exacto de área (`L²`), volumen/masa (`L³`) y relación superficie/volumen (`1/L`, `350×` a `5 mm`). | Premisa ficticia de semejanza geométrica; no implica viabilidad biológica real. |
| **Tensión superficial (Número de Bond)** | `Fórmula calculada` | `Bo = (ρ · g · R²) / γ` con radio característico de gota sésil (`Bo ≈ 0.593 < 1` a `5 mm`). | Indica dominio local de fuerzas capilares y de adhesión frente a la gravedad. |
| **Caída y resistencia del aire** | `Simulación simplificada` | Velocidad terminal comparativa (`~2.11 m/s` a `5 mm` frente a `~39.5 m/s` a `1.75 m`). | Reduce la energía relativa, pero **no garantiza** supervivencia automática ante cualquier caída. |
| **Fuerza relativa y transferencia térmica** | `Ilustración conceptual` | Comparación didáctica de sección transversal muscular (`∝ L²`) vs masa (`∝ L³`) y pérdida térmica acelerada. | No implica capacidades sobrehumanas garantizadas. |

---

## 4. Escenarios, Agua Deformable, Seda, Audio y Demos

### 7 Escenarios Macroscópicos (carga bajo demanda con `dispose()` limpio)
1. **Cama gigante (`cama_gigante`):** Tejido acolchado, hebras curvas de lana/algodón y polvo suspendido.
2. **Suelo de dormitorio (`suelo_dormitorio`):** Tablas de madera gigantes y grietas convertidas en barrancos.
3. **Bosque de alfombra (`bosque_alfombra`):** Claro rodeado de columnas de fibra textil de gran altura.
4. **Cocina gigante (`cocina_gigante`):** Encimera, azulejos, cristales de sal/azúcar y migajas monumentales.
5. **Baño gigante (`bano_gigante`):** Cerámica húmeda, película de agua y gotas en superficie.
6. **Jardín macro (`jardin_macro`):** 3 sectores conectables (`pradera_hierba`, `hojas_y_piedras`, `borde_tierra`) con controles procedurales de densidad, altura de hierba, rocas y humedad.
7. **Hormiguero modular (`hormiguero`):** Modos `Corte científico` y `Modo cinematográfico`, túneles configurables, cámara de cría (huevos, larvas y pupas), cámara de alimento, obreras activas y reina opcional.

### Sistemas Especializados
- **Agua y Tensión Superficial (`assets/micro/microWaterAndSilk.ts`):** Gota deformable con `MeshPhysicalMaterial`, `clearcoat`, menisco de contacto, hendidura dinámica al tacto, modo corriente/espuma y vectores educativos conmutables de cohesión y tensión superficial.
- **Seda y Telarañas (`assets/micro/microWaterAndSilk.ts`):** Modos `orb_weaver` (radial + espiral) y `domestic_cobweb` (irregular), gotas de rocío, vibración armónica y nota biológica explícita aclarando que no todas las especies de arañas construyen redes de captura.
- **Actuación y Dirección (`assets/micro/microAnimationsAndDemos.ts`):** 24 acciones de supervivencia microscópica, 8 emociones, 9 interacciones humano-artrópodo etiquetadas (`biologically_inspired` vs `user_directed_fiction`), 14 cámaras macro, 8 esquemas de iluminación macro y 12 clases de partículas micro instanciadas.
- **Audio Macro Procedural (`assets/micro/microAudioEngine.ts`):** 13 sonidos Web Audio clasificados en `biological_real` vs `cinematic_stylized`, sin rugidos artificiales de insectos, con filtro subjetivo opcional de perspectiva diminuta.
- **6 Demos Editables y Reproducibles (A–F):**
  - **Demo A:** El despertar diminuto (`cama_gigante`, `5 mm`).
  - **Demo B:** Una caída diferente (columna comparativa + moneda de referencia + HUD de física).
  - **Demo C:** La gota de agua (gota deformable sobre hoja gigante + vectores de tensión superficial).
  - **Demo D:** Cara a cara con una hormiga (`5 mm` vs hormiga obrera real de `14 mm`).
  - **Demo E:** El bosque de hierba (exploración en terreno irregular del jardín macro).
  - **Demo F:** El territorio de la araña (claro de alfombra + telaraña vibrante con rocío + araña doméstica).

---

## 5. Intercambio con ANIMA 3D Studio y Grabación Limpia

- **Intercambio (`assets/micro/microAnimaExchange.ts`):** Exporta paquete JSON versionado (`anima-micro-world/1.0.0`) con IDs estables, dimensiones físicas en metros, parámetros procedurales de jardín/hormiguero y estado de escena, además de exportación directa `.glb` (`exportObject3DToGlb`).
- **Grabación HUD-Free (`src/components/micro/MicroWorldViewport.tsx`):** Captura directa del lienzo WebGL sin interfaz superpuesta (soporte vertical 9:16 `1080×1920` / `720×1280` y horizontal 16:9), detección honesta de contenedor `video/mp4` vs `video/webm` (nunca renombra `.webm` a `.mp4`), soporte por clips segmentados e indicación de comando FFmpeg cuando el navegador entrega WebM.

---

## 6. Pruebas Automatizadas y Verificación en Navegador

### Pruebas Unitarias (`node:test` vía `tsx`)
Ejecutadas tras los últimos ajustes de código (`assets/micro/microWorld.test.ts`, `src/subtitles/subtitleEngine.test.ts`, `src/narrative/narrativeEngine.test.ts`):
- **Resultado:** `19 / 19` pruebas aprobadas (`0` fallos).
- Cobertura validada: conversiones `m/cm/mm/µm`, estabilidad `far/near` hasta `50 µm`, dimensiones reales de especies, cálculo de Ley Cuadrado-Cubo / Velocidad Terminal / Número de Bond (`0.593 < 1`), construcción y liberación `dispose()` de los 7 escenarios, 6 demos A–F, paquete ANIMA 3D Studio y preset `MICRO SCIENCE`.

### Verificación Visual en Navegador (Chromium Headless — 2 Rondas)
- **Escritorio (`1440×900`):** Verificados visualmente Demos A, B, C, D, F y el escenario subterráneo `Hormiguero` (corte científico), así como el retorno sin errores a la vista principal `Pedro`. **0 errores y 0 advertencias en consola.**
- **Móvil iPhone 11 (`390×844`):** HUD de física y dock inferior colapsados por defecto, dejando ~80 % del lienzo 3D vertical libre sin solapamientos ni recorte horizontal. **0 errores en consola.**
- **Optimización móvil y limitaciones conocidas:** El renderizado se realiza bajo demanda cuando la línea de tiempo está en pausa para evitar consumo innecesario de GPU/batería en dispositivos móviles como iPhone 11; existen 4 perfiles de rendimiento (`mobile_preview`, `balanced`, `macro_cinematic_high`, `offline_frame_step`). La grabación nativa en contenedor MP4 depende del soporte de códecs `MediaRecorder` de cada navegador (con respaldo transparente en WebM).
