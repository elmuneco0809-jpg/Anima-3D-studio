# Catálogo Histórico · Vol. 01: Roma y Constantinopla

Expansión modular **Historical Civilization Expansion Vol. 01 — Rome & Constantinople** para el Visualizador 3D de Pedro. Todos los elementos conservan la estética *Cinematic Stylized Low Poly 3D*, texturas procedurales PBR y compatibilidad total con Pedro, Daniel, Elena, Leo, Rosa y humanos personalizados.

---

## 1. Personajes y Arquetipos Históricos (8)

| ID Arquetipo | Nombre | Civilización | Personaje base recomendado | Preset de vestuario | Acción por defecto |
|---|---|---|---|---|---|
| `legionario_romano` | Legionario romano | Roma Antigua | `daniel` | `legionario_romano` | `marchar_escudo` |
| `oficial_romano` | Oficial romano | Roma Antigua | `pedro` | `oficial_romano` | `dar_ordenes` |
| `emperador_romano` | Emperador romano | Roma Antigua | `pedro` | `emperador_romano` | `saludar_ciudadano` |
| `guardia_bizantino` | Guardia bizantino | Constantinopla Bizantina | `daniel` | `guardia_bizantino` | `formacion` |
| `constructor_historico` | Constructor histórico | Roma Antigua | `daniel` | `constructor_historico` | `martillar` |
| `comerciante` | Comerciante | Constantinopla Bizantina | `pedro` | `comerciante_historico` | `entregar_mercancia` |
| `ciudadano_romano` | Ciudadano histórico | Roma Antigua | `daniel` | `ciudadano_romano` | `conversar` |
| `ciudadana_romana` | Ciudadana histórica | Constantinopla Bizantina | `elena-adult-f` | `ciudadana_romana` | `observar_mercancia` |

---

## 2. Vestuario Histórico Modular (31 prendas y 8 uniformes)

Integrado directamente en el **Vestidor** bajo `OutfitConfig` (`slots`, colores primario/secundario, material y punto de anclaje). Ningún casco cubre el área facial expresiva para preservar al 100 % gestos, parpadeo y lip-sync.

### Prendas por slot
- **Cabeza (5):** `casco_legionario`, `casco_oficial`, `corona_laurel`, `casco_bizantino`, `diadema_ciudadana`
- **Cuello / Capas (2):** `capa_oficial`, `capa_bizantina`
- **Torso interior (4):** `tunica_romana`, `tunica_imperial`, `tunica_constructor`, `tunica_bizantina`
- **Torso exterior (6):** `lorica_segmentata`, `lorica_musculata`, `toga_ceremonial`, `stola_romana`, `klivanion_bizantino`, `chaleco_comerciante`
- **Cintura (3):** `cinturon_militar`, `cinturon_constructor`, `bolsa_comerciante`
- **Manos (6):** `escudo_scutum`, `escudo_bizantino`, `martillo_cincel`, `cetro_imperial`, `jabon_barra_mano`, `pergamino_mano`
- **Espalda (2):** `estandarte_aquila`, `saco_mercancias`
- **Piernas (2):** `faldellin_romano`, `faldellin_bizantino`
- **Pies (1):** `sandalias_caligae`

### Presets completos (8)
`legionario_romano`, `oficial_romano`, `emperador_romano`, `guardia_bizantino`, `constructor_historico`, `comerciante_historico`, `ciudadano_romano`, `ciudadana_romana`.

---

## 3. Catálogo de Objetos Históricos en `Objetos` (27)

### Arquitectura histórica (`arquitectura_historica` — 10)
`bloque_piedra`, `columna_romana`, `capitel_clasico`, `arco_piedra`, `muro_modular`, `almena`, `puerta_fortificada`, `pedestal`, `escalera_piedra`, `cupula_bizantina`.

### Construcción histórica (`construccion_historica` — 7)
`andamio_madera`, `grua_romana`, `polea`, `cuerda_construccion`, `carreta_construccion`, `rampa_obra`, `lote_bloques`.

### Comercio y cotidianos (`comercio_cotidiano` — 10)
`anfora`, `barril_historico`, `caja_madera_hist`, `saco_grano`, `puesto_mercado`, `mesa_comercio`, `monedas_oro`, `pergamino_prop`, `estandarte_prop`, `barra_jabon`.

---

## 4. Escenarios 3D (5 en sección `Historia`)

1. **`constantinopla` — Constantinopla & Cuerno de Oro:** 4 sectores con visibilidad independiente (`murallas` Teodosianas, `ciudad_interior`, `puerto_comercial`, `monumental` con basílica cupulada), flota naval animada, grúa portuaria y oleaje configurable.
2. **`foro_romano` — Foro Romano:** Columnatas corintias, arco triunfal, templo con frontón y tribuna de oradores.
3. **`campamento_legiones` — Campamento Militar Romano (Castrum):** Empalizada, torreón, tiendas militares, praetorium, armería y plaza de armas compatible con formaciones de multitud.
4. **`construccion_historica` — Obra Monumental Progresiva:** Simulación progresiva de `0 %` a `100 %` con presets (`muralla_romana`, `torre_bizantina`, `acueducto_clasico`), modo timelapse, grúa, andamios y sillares elevándose por fases.
5. **`bano_moderno` — Baño Moderno:** Lavabo cerámico, grifo cromado con chorro y salpicadura animada, jabón de barra (`barra_jabon`), toalla, espejo con modo optimizado/reflejo en tiempo real y cámara específica (el actor conserva su vestuario actual sin armadura romana).

---

## 5. Sistema de Multitudes, Comercio Naval y Animaciones (42)

- **Multitudes y Formaciones (`1–36` actores, LOD adaptativo):** Presets `legion_rectangular`, `columna_marcha`, `trabajadores_construccion`, `multitud_ciudadana`, `comerciantes_mercado`, `trabajadores_portuarios`.
- **Rutas Comerciales y Flota Naval:** Mapa interactivo (`TradeRouteMapModal`) con ciudades editables (`Roma`, `Alejandría`, `Atenas`, `Constantinopla`, `Antioquía`), barcos animados (galera romana y dromon/mercante bizantino) y transferencia de carga.
- **Animaciones Históricas (32):**
  - *Militares (8):* `marchar`, `marchar_escudo`, `formacion`, `saludar_militar`, `dar_ordenes`, `girar_coordinado`, `levantar_estandarte`, `caminar_equipo`
  - *Construcción (8):* `levantar_bloque`, `transportar_material`, `colocar_bloque`, `martillar`, `usar_cincel`, `tirar_cuerda`, `empujar_carreta`, `accionar_polea`
  - *Comercio (8):* `cargar_caja`, `transportar_saco`, `entregar_mercancia`, `recibir_objeto`, `contar_monedas`, `negociar`, `remar`, `descargar_barco`
  - *Ciudadanos (8):* `conversar`, `caminar_tranquilo`, `senalar_edificio`, `escuchar_discurso`, `observar_mercancia`, `trabajar_cotidiano`, `sentarse_historico`, `saludar_ciudadano`
- **Animaciones de Baño Moderno (10, con margen físico mano-rostro y lavabo):** `abrir_grifo`, `cerrar_grifo`, `mojar_manos`, `agarrar_jabon`, `aplicar_jabon`, `lavarse_cara`, `enjuagarse_cara`, `secarse_toalla`, `mirarse_espejo`, `mostrar_satisfaccion`.

---

## 6. Estudio de Video (`9:16`)

Se añadieron 6 escenarios de video (`constantinopla`, `foro_romano`, `campamento_legiones`, `construccion_historica`, `bano_moderno`, `puerto_comercial`) y la plantilla destacada **«El Imperio Romano y la barra de jabón»** (`imperio_romano_jabon`) en formato vertical `9:16` con 8 tomas sincronizadas desde el baño moderno hasta el Cuerno de Oro, la barra de jabón y el desenlace en el lavabo.
