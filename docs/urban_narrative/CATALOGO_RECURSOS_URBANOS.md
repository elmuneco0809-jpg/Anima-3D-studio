# Catálogo de Recursos Urbanos 3D — Expansión Narrativa Urbana

**Versión:** `1.0.0`  
**Estilo visual:** Cinematic Stylized Low Poly 3D (sin contornos negros por defecto, sombras suaves, iluminación progresiva cinematográfica).  
**Compatibilidad:** Visualizador 3D de Pedro + Paquete de Intercambio ANIMA 3D Studio.

---

## 1. Ciudad Moderna Modular (5 Sectores Activables/Desactivables)

Implementada en `assets/urban/ModularCityBuilder.ts` y `assets/urban/urbanCatalog.ts` usando materiales PBR compartidos e instanciado GPU (`THREE.InstancedMesh`) para farolas, árboles, residuos, ventanas y ciudadanos de fondo.

| ID de Sector | Nombre | Contenido geométrico y funciones |
| :--- | :--- | :--- |
| `sector_a_residencial` | Sector A — Zona residencial | Edificios de apartamentos, ventanas iluminables/apagables, entradas, patios, farolas, aceras, árboles y mobiliario urbano. |
| `sector_b_centro` | Sector B — Centro urbano | Torres modernas, avenidas principales, cruces, semáforos funcionales / fuera de servicio, bancos y plazas. |
| `sector_c_hospitalario` | Sector C — Zona hospitalaria | Edificio hospitalario modular, acceso de urgencias con rótulo luminoso y marquesina, estacionamiento y ambulancias. |
| `sector_d_comercial` | Sector D — Zona comercial | Supermercado, cafeterías, tiendas, vitrinas iluminables/apagables y letreros nocturnos. |
| `sector_e_infraestructura` | Sector E — Infraestructura y entorno | Puentes elevados, postes eléctricos, pasos peatonales, avenidas periféricas y silueta urbana de fondo. |

### Estados evolutivos de la ciudad (5 presets independientes de días fijos + 9 parámetros)

Los estados describen condiciones progresivas sin atar nombres ni transiciones a «Día 1 / Día 2 / Día 3»:

1. `normalidad` — **Normalidad**: tráfico fluido, alta actividad diurna/vespertina, semáforos y servicios operativos, calles limpias.
2. `actividad_nocturna` — **Actividad nocturna inusual**: luces encendidas de madrugada, comercios y tráfico activos a las 03:00 AM.
3. `agotamiento_colectivo` — **Agotamiento colectivo**: congestión, mayor fatiga peatonal, desorden y servicios saturados.
4. `disrupcion_social` — **Disrupción social**: servicios degradados, vehículos irregulares o detenidos, semáforos intermitentes/apagados, residuos visibles.
5. `ciudad_silenciosa` — **Ciudad silenciosa / semivacía**: baja densidad peatonal, tráfico mínimo o abandonado, iluminación irregular.

**9 parámetros granulares independientes (`CityEnvironmentParams`, rango `0..1`):**
`trafficDensity`, `pedestrianDensity`, `lightsIntensity`, `windowLightsRatio`, `cleanliness`, `abandonedVehicles`, `emergencyPresence`, `publicServiceStatus`, `activityLevel`.

---

## 2. Interiores Narrativos Modulares (6 Interiores Bajo Demanda)

Implementados en `assets/urban/UrbanInteriorsBuilder.ts`. **Regla de memoria móvil (iPhone 11):** el controlador `UrbanNarrativeStageController` mantiene únicamente **un entorno pesado** en GPU a la vez y libera geometrías/materiales/texturas al cambiar de escenario.

| ID de Interior | Nombre | Elementos clave y controles dinámicos |
| :--- | :--- | :--- |
| `vivienda_daniel_elena` | Vivienda de Daniel y Elena | Dormitorio con cama doble, mesitas, reloj digital `03:00`, lámparas regulables, puerta articulada, cortinas ajustables, sala con sillón y **TV 3D funcional**, cocina, pasillo y control de desorden doméstico. |
| `hospital` | Hospital | Recepción, sala de espera con asientos, pasillo iluminado, consultorio con camilla, monitor médico y equipamiento clínico. |
| `estudio_noticias` | Estudio de noticias | Escritorio de presentador, sillas, iluminación de set, cámara 3D de estudio y pantalla gigante conectada a `TvBroadcastSystem` (etiquetada `EMISIÓN FICTICIA`). |
| `laboratorio_cientifico` | Laboratorio científico | Mesas de análisis, microscopios estilizados, estanterías con frascos, taburetes y pantallas con trazados ilustrativos de sueño. |
| `supermercado` | Supermercado | Pasillos, estanterías con stock paramétrico (`0%–100%`), caja registradora, carrito y vitrinas refrigeradas. |
| `pasillo_oscuro` | Pasillo nocturno / oscuro | Pasillo residencial con lámpara cálida/tenue, puertas y marco de cuadro. La silueta ambigua (`SubjectiveAmbiguousSilhouette`) y el desplazamiento sutil **solo son visibles en cámara subjetiva POV** y desaparecen en cámara externa objetiva. |

---

## 3. Personajes Urbanos (13 Arquetipos + Conservación de Elenco Original)

Se conservan íntegramente **Pedro, Daniel, Elena, Leo y Rosa** junto con todos los personajes históricos y personalizados previos. Todos los arquetipos urbanos se construyen sobre el mismo rig humano modular (`CustomHumanBuilder` / `AnimaCharacterBuilder`, `outline: false` por defecto) y son compatibles con el Motor de Actuación Humana, Fatiga, Diálogo y Vestidor:

1. `ciudadano_hombre` — Ciudadano hombre
2. `ciudadano_mujer` — Ciudadana mujer
3. `adulto_mayor` — Adulto mayor
4. `joven_universitario` — Joven universitario
5. `nino_ciudadano` — Niño
6. `medico` — Médico
7. `enfermera` — Enfermera
8. `paramedico` — Paramédico
9. `policia` — Policía
10. `presentador_noticias` — Presentador de noticias
11. `cientifico` — Científico / investigador
12. `trabajador_comercio` — Trabajador de comercio
13. `conductor` — Conductor

### Vestuarios urbanos reutilizables (8 conjuntos)
Mapeados a prendas 3D reales de `assets/wardrobe/wardrobeCatalog.ts` (`createUrbanWardrobeOutfit`):
`pijama`, `ropa_domestica`, `ropa_urbana`, `bata_medica`, `uniforme_sanitario`, `uniforme_emergencia`, `ropa_formal`, `ropa_trabajo`.

---

## 4. Vehículos y Tráfico Urbano (7 Clases + 4 Estados)

Implementados en `assets/urban/UrbanVehiclesBuilder.ts`:
- **7 tipos 3D:** `automovil`, `camioneta`, `motocicleta`, `autobus`, `ambulancia`, `policia`, `camion_mercancias`.
- **Componentes funcionales:** ruedas giratorias sincronizadas con velocidad, faros delanteros, luces de freno traseras, intermitentes, torretas visuales de emergencia (alternancia suave no estroboscópica), puerta frontal articulada.
- **4 estados de tráfico:** `normal`, `congestionado`, `irregular`, `detenido`.

---

## 5. Sistema de Televisión y Noticieros 3D

Implementado en `assets/urban/TvBroadcastSystem.ts`:
- Textura dinámica `CanvasTexture` animada en tiempo real con titular, cintillo desplazable, gráfico de barras, busto de presentador y aviso obligatorio **`EMISIÓN FICTICIA`**.
- Soporte para cargar imagen o video personalizado sobre la pantalla 3D.
- Señal de audio filtrada tipo altavoz de TV mediante Web Audio (`playFictionalTvSpeakerAudioCue`).

---

## 6. Visualización Científica 3D de Cerebro y Sueño

Implementada en `assets/urban/BrainSleepScienceBuilder.ts` con separación estricta entre geometría anatómica y capas simbólicas:
- **Grupo Anatómico (`AnatomicalBrainModel`):** hemisferios corticales izquierdo/derecho, cerebelo, tronco encefálico, hipotálamo, núcleo supraquiasmático (NSQ) y glándula pineal.
- **Grupo Simbólico Conceptual (`SymbolicConceptualOverlay`):** activable/desactivable independientemente, claramente etiquetado como visualización conceptual (no observación biológica literal):
  - `anatomia_pura`, `ciclo_circadiano`, `melatonina_conceptual`, `adenosina_conceptual`, `redes_sinapsis`, `fases_sueno_eeg`, `microsuenos`.
- Transición paramétrica `0..1` desde silueta translúcida de cabeza humana (`HeadTransitionShell`) hasta vista anatómica interna.
