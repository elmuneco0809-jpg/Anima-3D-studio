# SESSION_HANDOFF.md

Actualizado: 2026-12-07 · Misión: HUMAN PRESENCE 2.3 (tras INF3.0) · Rama: `claude/vizualisador-3d-hp22`

## Estado exacto
- HP2.3: (1)–(4) hechos; (5) video «Carrera en la banqueta» hecho (`src/cinema/carreraBanqueta/`, variante
  `carrera_banqueta`); exportación real: WebM determinista → MP4 H.264/AAC con ffmpeg (para iPhone).
  Siguiente: #33 variedad corporal con cuerpo base en ropa interior + prendas por capas (CLAUDE.md).
- INF3.0 ~85 %: gestor de exportación, controlador de workspaces, descriptores ANIMA, Centro de Exportación,
  Filmoteca 2.0, memoria (#5/H-06), audio obligatorio (A-03), 4K UHD, validador fMP4 (H-07), H.264+Opus (H-08).
- Ver bloque «Estado actual» de DEVELOPMENT_PROGRESS.md (fuente única de pendientes y siguiente acción).

## Último punto estable
- Último commit de etapa verificada (ver `git log --oneline -5`). Suite completa verde + tsc OK.
- gh-pages publicado desde esta rama con `vite build --base ./` (worktree temporal; conservar `.nojekyll`).

## Trabajo incompleto
- #4 segmentos recuperables: LIMITACIÓN DOCUMENTADA con diseño (KNOWN_ISSUES).
- Prueba móvil real en iPhone 11 Safari: solo emulación Chromium (`scripts/mobileQa/iphone11.cjs`).
- Informe final INF3.0 + ZIP con raíz `vizualisador 3D`.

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
  `export_platica22.cjs` / `export_carrera.cjs` (preview :4173), `carrera_probe.cjs` (vista previa por tiempos,
  dev :5174), `make_zip.sh`. Si faltan, recrearlas a partir de `scripts/`.
