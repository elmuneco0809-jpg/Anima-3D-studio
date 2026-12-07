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

## Decisiones pendientes del usuario
| ID | Tema |
|---|---|
| D-01 | Estética: HP2.2 = «semirrealista animado» (decisión del usuario) vs. Memory 1.0 «estilizada low poly». Se mantiene lo implementado; no se rediseña en INF3.0 |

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
