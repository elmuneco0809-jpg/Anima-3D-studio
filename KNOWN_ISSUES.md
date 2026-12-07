# KNOWN_ISSUES.md

Severidad: 🔴 crítica (pérdida de trabajo/archivo inválido) · 🟠 alta · 🟡 media · ⚪ baja.
Estado: CONFIRMADO (verificado en código) · POR VERIFICAR · CORREGIDO (commit) · DOCUMENTADO (limitación).

## INF3.0 — 12 hallazgos externos
| # | Hallazgo | Sev. | Estado | Evidencia / causa | Corrección propuesta |
|---|---|---|---|---|---|
| 1 | App.tsx desactiva workspaces cinematográficos al cambiar de área | 🔴 | CONFIRMADO | `handleSelectArea` pone todos en false si area≠'estudio' (≈l.5620) → desmonta y aborta exportación | Controlador único; retener workspace que exporta |
| 2 | Frecuencia404Workspace cancela la exportación al desmontar | 🔴 | POR VERIFICAR | `exportAbortRef.current?.abort()` (l.258) | Exportación en gestor central, no atada al ciclo de vida del componente |
| 3 | Video Studio pierde audio obligatorio si `decodeAudioBlobToMasterMix` devuelve null | 🔴 | POR VERIFICAR | `videoRecorder.ts` l.108 (null en catch l.155–156 / sin AudioContext), uso l.192 | Error explícito si el proyecto exige audio; silencio solo por petición expresa |
| 4 | Segmentos sin puntos de recuperación independientes | 🟠 | POR VERIFICAR | `buildAutoExportSegments` l.1877 | Segmentos codificados por separado + manifiesto, o limitación documentada |
| 5 | WebCodecs retiene paquetes comprimidos en memoria hasta finalizar | 🟠 | POR VERIFICAR | `exportUniversalVideo` l.1487 | Volcado incremental / límites de memoria |
| 6 | Compilación de audio F404 síncrona y costosa; `compilingAudio` sin finally | 🟠 | POR VERIFICAR | `setCompilingAudio(true)` l.266 / `(false)` l.272 | try/finally + ceder al hilo / caché |
| 7 | Exportador ANIMA compartido usa escenas/reparto/actos/cámaras de F404 para Voz Viva y Plática | 🟠 | POR VERIFICAR | Frecuencia404Workspace | Descriptor de producción reutilizable |
| 8 | `VideoEncoder.isConfigSupported` sin timeout efectivo | 🟠 | POR VERIFICAR | `detectUniversalExportCapabilities` l.285 | Envolver con `withTimeoutAndAbort` |
| 9 | La barra de Estudio no detecta todas las producciones activas | 🟡 | POR VERIFICAR | App.tsx | Derivar de controlador único |
| 10 | Audio/Voice/Music Studio no desactivan todas las producciones | 🟡 | CONFIRMADO | sus `handleOpen*` no llaman `setUltimoTrenActive`/`setSaltoMiradorActive` | Controlador único |
| 11 | Etiquetas antiguas de motor/revisión | ⚪ | POR VERIFICAR | — | Fuente única de versión |
| 12 | URLs absolutas de raíz rompen subrutas de GitHub Pages | 🟡 | CONFIRMADO (parcial) | App.tsx ≈l.1040 `fetch('/renders/imperio_romano_jabon_audio.mp3')` | `import.meta.env.BASE_URL` |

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

## Regresiones conocidas
- Ninguna registrada a la fecha (381/381 tests, tsc OK, dic-06).
