# ROADMAP.md

## Objetivo actual — Infrastructure 3.0 (mantenimiento, sin contenido nuevo)
Prioridad: 1 exportación + audio obligatorio · 2 estabilidad/recuperación · 3 navegación · 4 móvil · 5 pruebas.
| Tarea | Contenido | Estado |
|---|---|---|
| #20 | Auditoría: verificar 12 hallazgos + auditoría general | en curso |
| #21 | Audio obligatorio (#3, #6), timeout `isConfigSupported` (#8), Universal Export Manager (trabajos centrales), liberación de memoria, segmentos recuperables (#4, #5) o limitación documentada | pendiente |
| #22 | Controlador de navegación único (`src/app/workspaceController.ts` + pruebas); exportación sobrevive cambio de área; confirmar antes de cancelar (#1, #2, #9, #10) | pendiente |
| #23 | ANIMA por producción: descriptor reutilizable (#7), compatible con ANIMA 3D Studio | pendiente |
| #24 | Centro de Exportación (activos, terminados, historial, otras salidas, diagnóstico), Filmoteca 2.0, UI móvil (iPhone 11, vertical/horizontal, Simple/Pro), rutas BASE_URL (#12), etiquetas (#11) | pendiente |
| #25 | Pruebas reales (5/15/30 s, Voz Viva, Plática, otra producción, H/V, cancelar, reintentar, recargar, cambio de sección, fallos simulados), ffprobe, tiempos antes/después, informes, ZIP limpio | pendiente |

## Próximas actualizaciones (propuestas, sin fecha)
- HP2.x: corregir patinaje restante de Salto al Mirador (yaw siguiendo trayectoria / marcha lateral) — KNOWN_ISSUES H-01..H-03.
- Migrar El Último Golpe a la marcha plantada compartida; extraer gestos/prosodia de habla a módulos compartidos.

## Producciones planificadas
- Ninguna nueva durante INF3.0 (prohibido por el encargo). Existentes: Frecuencia 404, Voz Viva, Plática antes de
  entrar, Algo Aprendiendo, El Último Tren, Salto al Mirador, El Último Golpe, Horror, Imperio Romano Jabón.

## Prioridades técnicas
1. Exportación robusta e independiente de la UI (gestor central sobre UEE 2.0, sin codificadores duplicados).
2. Controlador de navegación único en lugar de booleanos sueltos.
3. Descriptores de producción reutilizables (ANIMA, exportación, Filmoteca).
4. Rutas relativas a BASE_URL en todo el proyecto.

## Sistemas a evolucionar
- Universal Export Engine 2.0 → + Universal Export Manager (trabajos, persistencia, recuperación).
- App.tsx (booleanos) → workspaceController.
- Frecuencia404Workspace (exportador ANIMA genérico) → descriptor por producción.
- ExportarWorkspace → Centro de Exportación.
