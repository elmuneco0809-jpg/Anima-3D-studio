# KNOWN_ISSUES.md

Severidad: 🔴 crítica (pérdida de trabajo/archivo inválido) · 🟠 alta · 🟡 media · ⚪ baja.
Estado: CONFIRMADO (verificado en código) · POR VERIFICAR · CORREGIDO (commit) · DOCUMENTADO (limitación).

## INF3.0 — 12 hallazgos externos
| # | Hallazgo | Sev. | Estado | Evidencia / causa | Corrección propuesta |
|---|---|---|---|---|---|
| 1 | App.tsx desactiva workspaces cinematográficos al cambiar de área | 🔴 | CORREGIDO (etapa 22a) | `handleSelectArea` pone todos en false si area≠'estudio' (≈l.5620) → desmonta y aborta exportación | Controlador único; retener workspace que exporta |
| 2 | Frecuencia404Workspace cancela la exportación al desmontar | 🔴 | CORREGIDO (etapa 22a) | efecto de limpieza l.256–262 `exportAbortRef.current?.abort()`; mismo patrón en UltimoTren (l.150), SaltoMirador (l.158), AlgoAprendiendo (l.164), ElUltimoGolpe (l.246) | Trabajo en gestor central; el desmontaje no aborta si el workspace queda retenido |
| 3 | Video Studio pierde audio obligatorio si `decodeAudioBlobToMasterMix` devuelve null | 🔴 | CORREGIDO (etapa 21a) | `videoRecorder.ts` l.155–156 `catch { return null }`; l.191–199: si `includeAudio && audioBlob` y falla → `masterMix=null` → `exportUniversalVideo` exporta mudo sin aviso. `UniversalExportRequest` no tiene noción de audio obligatorio | `requireAudio` en la petición (desde la config del proyecto) + error `AUDIO_REQUIRED`; silencio solo con `allowSilentFallback` explícito |
| 4 | Segmentos sin puntos de recuperación independientes | 🟠 | LIMITACIÓN DOCUMENTADA (INF3.0) | WebCodecs y MediaRecorder recorren los segmentos en una sola sesión de codificador; un fallo a mitad obliga a reintentar la exportación completa (el gestor la marca `failed`/`interrupted` con el motivo y el % alcanzado) | Ver «Limitación #4» abajo. Narrativa Urbana SÍ exporta un archivo por escena con puntos de control |
| 5 | WebCodecs retiene paquetes comprimidos en memoria hasta finalizar | 🟠 | CORREGIDO (etapa 21c) | Antes: `Uint8Array` en el heap hasta el final + el muxer WebM copiaba cada paquete 3 veces más | `PacketSpool` (bloques Blob de 4 MB) + muxers que ensamblan por trozos sin copiar; salida idéntica byte a byte |
| 6 | Compilación de audio F404 síncrona y costosa; `compilingAudio` sin finally | 🟠 | CORREGIDO (etapa 21a) | `ensureCompiledAudio` l.264–277: `renderFrecuencia404MasterAudio` síncrono; si lanza, `compilingAudio` queda en true y el estado nunca se limpia | try/finally + mensaje de error; caché por firma de proyecto |
| 7 | Exportador ANIMA compartido usa escenas/reparto/actos/cámaras de F404 | 🟠 | CORREGIDO (etapa 23) | `exportFrecuencia404AnimaBundle` (frecuencia404Timeline.ts l.1352) fija `setId 'observatorio_nocturno_404'`, reparto con ENTIDAD-01, `FRECUENCIA_404_ACTS/SHOTS/SFX_CUES` para las 3 variantes | Descriptor de producción reutilizable por variante |
| 8 | `VideoEncoder.isConfigSupported` sin timeout efectivo | 🟠 | CORREGIDO (etapa 21a) | sondeo de capacidades l.338 sí tiene 3 s; pero dentro de la exportación l.735 y l.741 se esperan sin timeout ni señal de cancelación | Envolver con `withTimeoutAndAbort` + señal |
| 9 | La barra de Estudio no detecta todas las producciones activas | 🟡 | CORREGIDO (etapa 22a) | l.6323 (barra) omite `saltoMiradorActive`, `filmotecaActive`, estudios de audio; l.5638 y l.6147 omiten `saltoMiradorActive` | Derivar de un controlador único (`isHeavyWorkspaceOpen`) |
| 10 | Audio/Voice/Music Studio no desactivan todas las producciones | 🟡 | CORREGIDO (etapa 22a) | sus `handleOpen*` no llaman `setUltimoTrenActive`/`setSaltoMiradorActive` | Controlador único |
| 11 | Etiquetas antiguas de motor/revisión | ⚪ | CORREGIDO (etapa 23, Plática) | `filmotecaCatalog.ts`: Plática «Human Presence 2.1 / V2.1» (actual HP2.2 r2). Las revisiones de El Último Golpe (Rev 01 / v1.0) son históricas y correctas | Etiquetas desde una fuente única (descriptor de producción) |
| 12 | URLs absolutas de raíz rompen subrutas de GitHub Pages | 🟡 | CORREGIDO (etapa 24a) | 12 rutas `'/renders/…'`: App.tsx l.1040, FinishedProductionOverlay.tsx l.30/32, subtitles/demos.ts (5), narrative/laCiudadEp01.ts (4) | Helper `publicAssetUrl()` con `import.meta.env.BASE_URL` |

## Hallazgos adicionales de la auditoría (INF3.0)
| ID | Problema | Sev. | Estado | Notas |
|---|---|---|---|---|
| A-01 | El cleanup de Video Studio en App.tsx (l.1664–1671) depende de `[videoExportResult]`: aborta/revoca cada vez que cambia el resultado | ⚪ | CONFIRMADO | Inofensivo hoy (el resultado cambia al terminar), frágil |
| A-02 | Salto al Mirador ausente en varias condiciones combinadas de App.tsx | 🟡 | CORREGIDO (22a) | Síntoma del diseño de booleanos sueltos (#9/#10) |
| A-03 | Subtitle Studio seguía y entregaba video MUDO si el audio del medio no se conectaba (AudioContext suspendido, sin `captureStream`, reproducción con sonido bloqueada) | 🟡 | CORREGIDO (21d) | Error recuperable `AUDIO_REQUIRED` con el motivo + botón «Exportar sin audio» explícito; el resultado avisa si salió sin sonido |
| A-04 | `narrative/laCiudadEp01.ts` referencia un MP4 inexistente en `public/renders` | ⚪ | DOCUMENTADO | Preexistente; no se inventa el archivo |
| A-05 | El total de cuadros anunciado (`ceil`) no coincidía con los codificados (Σ `round` por segmento): «998/999» | ⚪ | CORREGIDO (21d) | `countSegmentFrames`/`segmentFrameCount` fuente única |
| A-06 | La opción «Escena clave (16 s)» estaba fija aunque Plática dura 21,5 s | ⚪ | CORREGIDO (21d) | La etiqueta sale de `meta.highlight` |

## Human Presence 2.2 (limitaciones abiertas)
| ID | Problema | Sev. | Estado | Notas |
|---|---|---|---|---|
| H-01 | Salto al Mirador: Elena 35.6–37 s patina 2.35 m/s | 🟡 | CONFIRMADO | yaw 0.46π vs. desplazamiento −X/+Z (camina de lado/atrás). Orientar yaw con la trayectoria o marcha lateral |
| H-02 | Daniel 27.5–29.3 s patina 0.686 m/s | ⚪ | CONFIRMADO | gira 90° mientras camina |
| H-03 | Elena 15.05–15.95 s patina 0.656 m/s | ⚪ | CONFIRMADO | recorre 1.17 m en 1 s |
| H-04 | Pulgar del teléfono / visema O más ancho que alto | ⚪ | DOCUMENTADO | HP2.2 |
| H-05 | `jawLength` del perfil sin uso en el escultor | ⚪ | DOCUMENTADO | el test de sliders cubre los del editor |

## Human Presence 2.3 (limitaciones abiertas)
| ID | Descripción | Gravedad | Estado | Nota |
|---|---|---|---|---|
| HP3-01 | Peinados rizados algo ruidosos (mechones helicoidales) | ⚪ | DOCUMENTADO | biblioteca groomed |
| HP3-02 | Torso aún tubular y cintura muy fina con el top corto | 🟡 | MITIGADO | #33: tronco = anatomía única (`humanTorsoAnatomy`) con busto/vientre/glúteos |
| HP3-03 | Piel que asomaba por la pretina al girar la columna (pelvis y torso son piezas distintas) | ⚪ | MITIGADO | #33: `overlapRings` (estrechamiento 12 % en 1,4 cm bajo la pretina); prueba con 4 fases de pose |
| HP3-06 | Física de tejido blando: la sombra no sigue el rebote, las normales no se recalculan y el giro del tronco no excita los resortes (solo la traslación del ancla) | ⚪ | DOCUMENTADO | `humanSoftTissue.ts` |
| HP3-07 | Vestido en cuerpos obesos: pequeño labio en la cintura entre cuerpo y falda; línea fina en el elástico de la pierna de la ropa interior | ⚪ | ABIERTO | capas de ropa |
| HP3-08 | Peso + % de grasa: modelo VISUAL aproximado (no clínico). Obesidad extrema (≥150 kg) da un perfil de abdomen algo anguloso; los contornos se calibran solo entre ×0.8 y ×1.25 | ⚪ | DOCUMENTADO | `humanBodyComposition.ts` |
| HP3-09 | Al activar «Peso y % de grasa» con complexión ≠ Promedio el cuerpo cambia algo (cintura hasta −20 %): el modelo físico no ensancha cintura/pelvis con el músculo como hacía la complexión | ⚪ | DOCUMENTADO | aviso en el panel |
| HP3-04 | «Carrera en la banqueta»: Daniel gira el cuerpo en el sitio (sin pasos) al seguir a Elena; giro limitado a ±0.9 rad y el resto lo hace la cabeza | ⚪ | DOCUMENTADO | sin marcha de giro en el sitio |
| HP3-05 | Plática conserva su evaluador de actor propio (no usa aún `sceneActorPerformance`) | ⚪ | PENDIENTE | migrar sin cambiar su resultado |
| HBD-01 | Línea tenue de sombreado a la altura del trocánter (frente/costados) y banda en la cadera masculina | ⚪ | MITIGADO (r4 `trochRx`, r5 anillos de la entrepierna con el volumen del muslo: surco ≤ 0.9 cm en 8 cm, antes 1.3–2.3 cm) | anillos del tronco cerca de la entrepierna |
| HBD-02 | Unión sin costura (`humanCrotchJunction`) solo en el maniquí; ropa interior/pantalón siguen con pernera que entra en la pelvis (línea fina de sombreado) | ⚪ | ABIERTO | extender la unión a prendas |
| HBD-03 | Pezones = calcomanía conformada (no geometría de la piel): no en LOD 2; su sombra propia no cambia con el rebote; con camiseta no se marcan | ⚪ | DOCUMENTADO | `humanNipples.ts` |
| HBD-04 | Cuerpos obesos: el delantal del vientre aún cuelga con borde marcado en vista lateral; pliegue suave en el maniquí (crease 0.3) | ⚪ | MITIGADO (r5: la grasa llega a la pelvis — almohadilla suprapúbica + delantal hasta el pliegue natural). Queda: el delantal no se mete bajo la pretina de la ropa (descansa sobre ella) | `softDisplacementAt` (vientre, `pubic`) |
| HBD-05 | Pliegues por postura: se desplazan los vértices en la GPU pero las normales y la sombra no se recalculan; en cuerpos delgados el pliegue es mínimo; con mucha grasa y flexión fuerte el borde inferior de la panza se marca algo | ⚪ | DOCUMENTADO | `postureFoldAt` + `softFold × uSpineFlex` |
| HBD-06 | Pie descalzo: borde de la planta algo cuadrado; dedos son mallas aparte (sin dedos en LOD 2) | ⚪ | DOCUMENTADO | `humanFootAnatomy.ts` |
| HBD-07 | Mujeres musculosas: bulto algo brusco a media altura del muslo; capuchón del hombro visible en la vista de espalda; entrepierna del maniquí en forma de «V» | ⚪ | ABIERTO | relieve de extremidades / fillets |
| HBD-08 | Barba: mapa de vello en canvas (en Node/pruebas queda alfa uniforme); la barba larga mantiene el volumen antiguo bajo el mentón; cuello/nuca sin vello. Cabeza neutra (sin preset de cráneo) mide índice 85.5 (braquicéfala) — se conservó para no alterar a los personajes existentes | ⚪ | ABIERTO | humanBeardShell / escultor |
| HBD-09 | Calvos: collar dentado visible entre cuello y cabeza; gafas con aspecto de goggles | ⚪ | ABIERTO | escultor / accesorios |

## SILLA 04/07 — interacción con muebles (limitaciones medidas, dic-08)
- **SILLA-01** Residuos medidos con `humanSeatInteraction` (sonda LOD 1, recorrido completo cada 0.05 s):
  - Silla de oficina y sillón (reposabrazos): manos/dedos 6–8 mm dentro del reposabrazos sentado; hasta 20 mm al
    bajar/subir cuando las manos pasan junto al reposabrazos. Sillón profundo (0.58 m): el hombre adulto no alcanza el
    respaldo sin que las pantorrillas entren en el frente del cojín → se sienta adelante sin respaldo.
  - Silla de plástico: el hombre adulto y el cuerpo robusto quedan sin contacto con el respaldo (se adelantan para
    liberar las corvas); la mujer adulta sí lo toca.
  - Taburete alto: pies en el aro del reposapiés, pero 6–14 mm de roce de muslo/pierna con las patas delanteras.
  - Niño en silla de adulto: pies colgando (correcto) y 7–9 mm de roce de la mano con la pata delantera al bajar.
  - El muslo no se deforma: se admite un hundimiento de tejido blando de 15 mm en asientos (documentado en el código).
  - El CM sale de la base de apoyo en el último 30–40 % de la bajada (fase de descenso controlado; real en adultos).
- **SILLA-02** ✅ RESUELTO (v2, dic-08): subtítulos con el texto real. El usuario aprobó instalar el ASR («Instálalo»):
  faster-whisper 1.2.1 + Whisper small CT2 int8, offline en CPU → `sillaTranscript.ts` (80 palabras con tiempos) +
  `wordSubtitles.ts`. Corrección manual documentada: la «O» de 28.02–28.40 s.
- **SILLA-03** 🟡 Encuadres v2: la cámara solo evita penetrar cuerpos/silla/utilería; las oclusiones se resuelven en la
  composición de cada plano (revisadas con hojas de cuadros). El letrero del muro del fondo queda recortado arriba en J2.
- **SILLA-04** ⚪ v2: primer roce con el asiento a 10.10 s (palabra «culo» 10.06–10.38 s); peso en el asiento a
  11.06 s (pausa medida 11.04–11.40 s). Sentón en el suelo a 30.56 s (pausa 30.52–30.94 s).
- **SILLA-05** ⚪ Continuidad entre planos: los científicos cambian de marca en los cortes de 17.7 s y 33.2 s y Daniel
  en el de 30.95 s (no caminan en cuadro). No hay lip-sync del narrador (pedido explícito del usuario).
- **SILLA-06** 🟡 Sentarse en el suelo (`FLOOR_SEAT_SPEC`): 0 mm de penetración rígida, pero los pies se deslizan 33 mm
  mientras se estiran las piernas y los glúteos bajan 12.5 mm bajo el piso (tejido blando; límite de prueba 20 mm).
  Mejora futura: fase de «estirar piernas» con pies que se arrastran a propósito y apoyo de manos en el piso.
- **SILLA-07** ⚪ Utilería (`storyProps.ts`): presa = maqueta low poly 1:200 con agua de textura animada (sin fluidos);
  casco y martillo en sockets sin colisión propia; el confeti y los billetes no colisionan con los personajes (solo
  con el piso).

## iPhone (dic-08)
- **IOS-01** 🟡 En Safari sin `AudioEncoder` la exportación es en tiempo real (MediaRecorder): duración y audio exactos,
  pero la fluidez depende de la velocidad del teléfono (en este contenedor sin GPU: 91 de 1089 cuadros). Para 30 fps
  perfectos: computadora con WebCodecs. Verificado solo con emulación en Chromium, NO en un iPhone real.
- **IOS-02** ⚪ Botones M/S/🔒 de las pistas de la línea de tiempo: 26 px (compactos a propósito, columna de 128 px).
  Anatomía/Veterinaria: etiquetas 3D de 10 px.

## Decisiones pendientes del usuario
| ID | Tema |
|---|---|
| D-01 | RESUELTO (usuario, 2026-12-07): «que los cuerpos no se vean tan low poly… que se vean como animación 3D… como la cara». Estética humana = **semirrealista animado y LISO** (piel continua con skinning, sin facetas ni juntas visibles). LOD 2 sigue ligero para multitudes |
| D-02 | Pedro en el visor principal (Taller → Humanos, Video Studio, locomoción, vestidor) sigue con el modelo clásico `src/character/PedroCharacter.ts` (`createPedroAsset`, ~52 usos en PedroViewport). La versión de la fábrica (`createPedroProfile`, HP2.2) solo se usa en Human Studio y El Último Golpe. Elena, Daniel, Leo, Rosa y los personajes personalizados ya usan la fábrica por defecto (`legacyStyle` solo en la comparación «clásico» de Human Studio). Migrar a Pedro es rediseño: requiere autorización (INF3.0 lo prohíbe) |

## Notas de corrección (etapa 21a)
- #3: `src/export/exportAudioPolicy.ts` (`evaluateExportAudioPolicy`, `hasUsableMasterMix`, `audioDecodeFailedError`);
  `UniversalExportRequest.requireAudio/allowSilentExport`; códigos `AUDIO_REQUIRED`/`AUDIO_DECODE_FAILED`; el motor
  decide antes de renderizar. Video Studio: decodificación fallida → error + botón «Exportar sin audio» explícito.
  Las 5 producciones cinematográficas declaran `requireAudio: true` (El Último Golpe ya no convierte una mezcla vacía
  en video mudo). Pendiente: botón explícito «Exportar sin audio» en los workspaces cinematográficos (irá al Centro
  de Exportación, #24).
- #6: `src/utils/singleFlight.ts` + `ensureCompiledAudio` con try/finally y mensaje de error.
- #8: `ENCODER_CONFIG_PROBE_TIMEOUT_MS` (4 s) + señal de cancelación en los sondeos dentro de la exportación; el
  tiempo agotado cae al siguiente backend (MediaRecorder).
- Pruebas: `src/export/exportAudioPolicy.test.ts` (5). Suite 386/386.
- A-03 (nuevo, 🟡): Subtitle Studio (`subtitles/exporter.ts` l.309–331) continúa sin audio si el AudioContext no
  arranca, sin avisar. Pendiente de aplicar la misma política.

## Notas de corrección (etapa 22a)
- `src/app/workspaceController.ts` (estado único `active` + `retained`, exclusión total, retención de quien
  exporta, liberación al terminar, `planWorkspaceSwitch` con confirmación) + 5 pruebas.
- App.tsx: los 10 booleanos son derivados del controlador (shims `xActive`/`setXActive`); aperturas de producciones
  con `confirmWorkspaceSwitch` (window.confirm: continuar en segundo plano, o cancelar SOLO si la acción remonta el
  workspace — otra variante de F404 / relanzar El Último Golpe); las 5 producciones se renderizan en ranuras
  estables `RetainedWorkspaceSlot` (montadas y ocultas mientras exportan). #9: barra de Estudio, inspector y
  `handleSelectArea` usan `cinematicProductionActive` / `workspaceState.active`.
- Prueba de navegador `scripts/navQa/exportSurvivesNavigation.cjs`: Plática, Rápido, cambio a «Inicio» a mitad de
  render → ranura retenida (visibility hidden) → trabajo `completed` (WebM VP9+Opus, 12 024 702 B, con audio,
  223.6 s en SwiftShader) → ranura liberada; sin errores de página.
- Limitación: mientras un workspace está retenido y el usuario está en otra área con visor 3D, hay 2 contextos WebGL.
  Abrir otro workspace pesado pide confirmación. El render ocurre en esta pestaña: no continúa con la pestaña en
  segundo plano prolongado ni con el iPhone bloqueado (Safari suspende la página).
- Pendiente de verificar: exportación de Video Studio (vive en App, visor principal) al cambiar de área.

## Notas de corrección (etapa 23)
- `src/cinema/productionDescriptors.ts` (id, workspace, variante, título limpio, revisión, motores, set, reparto,
  prefijo de archivo, audio obligatorio) y `src/cinema/animaProductionBundle.ts` (`buildAnimaProductionBundle`:
  F404 actos/tomas fijas; Voz Viva tomas por intervención; Plática plan de tomas real `describePlaticaPlan` con el
  perfil del visor). F404 workspace: paquete ANIMA, título, prefijo y etiquetas de Plática desde el descriptor;
  Filmoteca: Plática «Human Presence 2.2 / HP2.2 r2». El id del proyecto de Plática NO cambia (exportaciones
  guardadas). `exportFrecuencia404AnimaBundle` se conserva (solo F404). Pruebas: `animaProductionBundle.test.ts` (2).

## Notas de corrección (etapa 24a)
- #12: `src/utils/publicAssetUrl.ts` (+test que además impide nuevas rutas `'/renders|/assets/…'` sin el helper);
  12 rutas migradas. Build `--base ./`: 0 cadenas `"/renders/` en el bundle.
- A-04 (nuevo, ⚪): `narrative/laCiudadEp01.ts` referencia `renders/Archivo_Insolito_La_Ciudad_Que_Nunca_Duerme_EP01.mp4`,
  que no existe en `public/renders` (preexistente; no se inventa el archivo).
- Centro de Exportación: `src/export/ExportJobsPanel.tsx` (trabajos activos con progreso, cuadros, tiempo,
  velocidad, ETA, «Ver producción», «Cancelar…» con confirmación; historial con estado real, archivo, formato,
  audio, error, descargar/compartir si el archivo está en memoria) dentro de Exportar → Salidas;
  `ActiveExportIndicator` global (cualquier área). Prueba de navegador `scripts/navQa/exportCenterCancel.cjs`:
  Voz Viva → indicador visible → trabajo activo en Exportar (720p 16:9 24 fps, 14 %) → confirmación con % → estado
  `cancelled`, motivo «Cancelado por el usuario desde el Centro de Exportación» → ranura liberada; sin errores.

## Notas de corrección (etapa 21c — memoria #5)
- `src/export/packetSpool.ts`: los paquetes salen del codificador → `spool.add()`; al llegar a 4 MB se vuelcan a un
  `Blob` (memoria gestionada por el navegador). En el heap de JS quedan solo referencias {bloque, desplazamiento,
  tamaño} + ≤ 4 MB pendientes. `spool.dispose()` en `finally` (éxito, error, cancelación).
- `isoMp4Muxer.ts` / `ebmlWebmMuxer.ts`: `data` admite `Uint8Array | Blob`; MP4 pasa los trozos al Blob final sin
  la copia por paquete que hacía; WebM construye SimpleBlock/Cluster como listas de trozos (solo cabeceras nuevas)
  → antes 3 copias por paquete, ahora 0.
- Verificación: comparación contra los muxers de HEAD con 300 paquetes de video + 600 de audio (13,7 MB):
  MP4 y WebM (con y sin audio) idénticos byte a byte tanto con `Uint8Array` como con `Blob`.
  Tests nuevos: `src/export/packetSpool.test.ts` (4).
- **H-06 (nuevo, corregido):** `ensureAvccFormat` tomaba por Annex-B cualquier paquete que empezara por
  `00 00 01`; un paquete AVCC (el motor pide `avc.format = 'avc'`) cuya primera NAL mide 256–511 bytes empieza así y
  se CORROMPÍA (tramas P pequeñas de escenas estáticas, MP4/H.264, sobre todo Safari). Ahora `isWellFormedAvcc`
  comprueba que las longitudes cubren el paquete exacto con cabeceras NAL válidas antes de convertir. Lo detectó la
  prueba de identidad de bytes (no se había visto antes porque Chromium sin GPU suele exportar WebM).

## Notas de corrección (etapa 21d)
- Subtitle Studio y Narrativa Urbana exportan como trabajos del Universal Export Manager (dueños `subtitleStudio`,
  `urbanNarrative`; una entrada por escena en Narrativa). «Ver producción» navega a su sección mediante
  `SECTION_EXPORT_OWNERS` (workspaceController) en vez de un caso especial por dueño.
- A-03 corregido (ver tabla). `SubtitleExportResult.audioWarning` informa la salida sin sonido elegida.

## Notas de corrección (etapa 4K / fMP4)
- **Nueva función (pedida por el usuario): exportar en 4K UHD (2160p).** Preset `ultra4k` (3840×2160, 24/30 FPS,
  26 Mbps) junto a 720p y 1080p en el Universal Export Engine, Video Studio, Narrativa y Subtitle Studio (todas las
  dimensiones salen de `resolveExportDimensions`, sin tablas duplicadas). El códec se elige por macrobloques
  (`videoCodecCandidates`: H.264 nivel 3.1/4.2/5.1, VP9 nivel 1.0/5.x) y se confirma con `isConfigSupported`;
  si el equipo no lo admite → `UNSUPPORTED_CODEC` con sugerencia de 1080p. `probeMaxRenderDimension()` comprueba
  el límite WebGL antes de empezar (`UNSUPPORTED_RESOLUTION`). **No es apto para iPhone** (`iphoneSafe:false`):
  memoria y codificador de Safari móvil suelen no admitir 4K; el selector lo indica.
- **H-07 (corregido):** el validador estricto rechazaba todo MP4 FRAGMENTADO (el que graba MediaRecorder en
  Chrome/Safari: `moov` vacío + `moof`/`mdat`), así que Subtitle Studio y el respaldo MediaRecorder fallaban con
  VALIDATION_FAILED aunque el archivo era bueno. `parseMoofBox` (tfhd/trun + trex) cuenta muestras y duración por
  pista; un fMP4 sin muestras de video sigue siendo inválido (rigor del Hotfix 01.4.1 intacto).
- **H-08 (corregido):** en Chromium sin AAC, el candidato MediaRecorder caía en `video/mp4` genérico, que mete VP9
  dentro del MP4 (poco compatible con iPhone). Se añade `video/mp4;codecs=avc1.42E01E,opus` (H.264 + Opus) antes.
- **El Último Golpe:** al exportar, el renderer se dimensiona a la resolución de salida (pixel ratio 1) y el
  ResizeObserver no lo pisa; antes se escalaba el lienzo de pantalla (borroso en 1080p/4K).

- **Prueba real 4K:** Voz Viva 16 s → WebM VP9 3840×2160 24 FPS + Opus, 384/384 cuadros decodificados, 33,2 MB,
  311,7 s de render en Chromium sin GPU (SwiftShader). En un equipo con GPU será bastante más rápido; en iPhone no
  se recomienda.
- **H-09 (corregido):** el enlace directo `?section=filmoteca` mostraba la cabecera «Estudio · Filmoteca» con el
  contenido del Taller (el área inicial no se derivaba del workspace abierto). `initialAreaForWorkspace`
  (workspaceController) usa la misma tabla `WORKSPACE_HOME_AREA` que la navegación normal, para todo workspace.
- **H-10 (corregido, reportado por el usuario en iPhone):** el botón «Filmoteca» era el último de la barra de Estudio
  (Video, Urbano, Micro, Subtítulos, Historia, Filmoteca); en iPhone 11 quedaba en x=436–540 con 414 px de ancho, fuera
  de pantalla en una barra deslizable sin indicador → «Plática antes de entrar» y las demás producciones parecían no
  existir. Ahora va PRIMERO (x=12–116, visible).
- **Menor (abierto):** la cabecera de Voz Viva y Plática dice «Estudio · Frecuencia 404» porque comparten el
  workspace `frecuencia404`; el título de la producción sí es correcto dentro del workspace.

## Limitación #4 — segmentos recuperables (decisión INF3.0)
- **Qué pasa hoy:** una exportación segmentada («Segmentar largo») es UNA sesión de codificador; si falla el
  segmento 3 de 5, se reintenta todo. Recargar la página a mitad también obliga a empezar de nuevo (el trabajo queda
  «Interrumpido», nunca «completado»). Excepción: Narrativa Urbana exporta un archivo por escena (cada escena es un
  trabajo independiente del gestor y sobrevive al fallo de las demás).
- **Por qué no se implementó ahora:** cada segmento ya empieza con fotograma clave y `PacketSpool` guarda los paquetes
  por bloques, que es la base necesaria. Falta recrear el codificador a mitad de exportación y, en MP4, comprobar que
  el nuevo avcC (SPS/PPS) coincide con el del primer tramo; si no coincide, el archivo resultante no se reproduce.
  Ese cambio va en la ruta crítica de TODAS las exportaciones y aquí no se puede probar contra un codificador real
  que falle (Chromium sin GPU solo da VP9; el H.264 de Safari no está disponible). Introducirlo sin poder probarlo
  arriesgaba romper lo que hoy funciona.
- **Diseño previsto:** (1) `videoEncoder.flush()` al cerrar cada segmento → punto de control {segmento, nº de
  paquetes de video}; (2) ante un error recuperable (ENCODER_ERROR, STALL_TIMEOUT; nunca CANCELLED) recortar los
  paquetes al último punto, recrear el codificador con la misma configuración y repetir SOLO ese segmento (1
  reintento); (3) MP4: comparar el avcC nuevo con el primero y, si difiere, fallar con un mensaje claro; (4) para
  sobrevivir a una recarga, volcar los bloques del spool a IndexedDB con un manifiesto (requiere cuota de
  almacenamiento: en iPhone puede no alcanzar).

## Regresiones conocidas
- Ninguna registrada a la fecha (381/381 tests, tsc OK, dic-06).
