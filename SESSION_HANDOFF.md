# SESSION_HANDOFF.md

Actualizado: 2026-12-07 · Misión: INFRASTRUCTURE 3.0 · Rama: `claude/vizualisador-3d-hp22`

## Estado exacto
- Memory 1.0 implementado. INF3.0: auditoría completa (KNOWN_ISSUES), 21a/21b/22a hechos y con commit.
- Ver bloque «Estado actual» de DEVELOPMENT_PROGRESS.md para lo pendiente y la siguiente acción exacta.

## Último punto estable
- Último commit de etapa verificada (ver `git log --oneline -5`). Pruebas: suite completa verde + build OK.

## Trabajo incompleto
- #21: memoria (#5), segmentos (#4), Subtitle Studio/Narrativa al gestor, A-03.
- #22: Video Studio al cambiar de área; prueba móvil.
- #23, #24, #25 sin empezar.

## Decisiones tomadas
- Controlador de workspaces único: estado `active: StudioWorkspaceId | null` + `retained` (montado y oculto
  mientras posee una exportación). `selectArea` retiene el workspace que exporta en vez de cerrarlo; abrir otro
  workspace pesado durante una exportación pide confirmación. Shims de compatibilidad: `xActive = active==='x'`.
- Universal Export Manager = capa de trabajos sobre UEE 2.0 (sin codificadores duplicados).
- Rama git ligera: medios de `docs/` y ZIP ignorados; viajan solo en el ZIP de entrega.
- Estética: se mantiene HP2.2 (ver KNOWN_ISSUES D-01).

## Siguiente paso exacto
- El indicado en DEVELOPMENT_PROGRESS.md → «Siguiente acción exacta» (fuente única; no duplicar aquí).

## Cómo continuar sin repetir trabajo
- No re-auditar los 12 hallazgos (todos verificados; ver KNOWN_ISSUES). No rehacer 21a/21b/22a. No rehacer HP2.2. No volver a subir el ZIP ni gh-pages salvo cambio.
- Herramientas QA del scratchpad (pueden perderse): `faceqa_shot.cjs`, `platica_shots.cjs`,
  `export_platica22.cjs` (preview :4173), `make_zip.sh`. Si faltan, recrearlas a partir de `scripts/`.
