# SESSION_HANDOFF.md

Actualizado: 2026-12-08 · Misión: ARCHIVO INSÓLITO 04/07 «sentarte en una silla» (tras HBD 4.1) · Rama: `claude/vizualisador-3d-hp22`

## Estado exacto
- iPhone (dic-08, pedido «adapta toda la app para iPhone» + «pon para poder exportar»): HECHO — reglas táctiles en
  `src/index.css`, barra fija de exportar en la silla, MediaRecorder con reloj real (`universalExportEngine.ts`
  `runMediaRecorderExport`). Auditoría: `node scripts/mobileQa/iphoneAudit.cjs <url> <carpeta> [filtro]`.
- SILLA 04/07 v2 ~97 % (498/498, tsc OK): la imagen sigue a la narración (ASR real aprobado por el usuario,
  `sillaTranscript.ts`; utilería `src/cinema/shared/storyProps.ts`; subtítulos `wordSubtitles.ts`). Siguiente:
  exportación real v2 → MP4 (`post_export.sh`/ffmpeg), hoja de cuadros, informe §7, deploy gh-pages, ZIP.
- (v1) SILLA 04/07 ~90 % (494/494, tsc OK): producción en `src/cinema/sillaProduction/` (workspace `archivoSilla`,
  `?production=silla_archivo_insolito`), timeline genérico `src/editor/`, gestos `humanGestureLibrary.ts`, cámara y
  rótulos en `src/cinema/shared/`. Entregables de audio/proyecto: `scripts/sillaDeliverables.ts`. Exportación real:
  `scripts/exportQa/sillaRealExport.cjs` contra el servidor de desarrollo (5174) → MP4 final en
  `docs/productions/silla_0407/` (ignorado por git, va en el ZIP) + INFORME_TECNICO.md. Pendiente: subtítulos (falta la
  transcripción, ver KNOWN_ISSUES SILLA-02) y re-exportar. Pedro: NO migrar.
- HBD 4.1 r6 HECHO (465/465): pies descalzos (`humanFootAnatomy.ts`, misma piel que la pierna), pulgar, rostro
  según grasa, hombros/cuello con fillets, codos, grasa más baja, pliegues por postura (`postureFoldAt`, `softFold`).
  UI de Cuerpo por categorías HECHA (#36, `HumanBodyCategoryEditor.tsx`, 470/470). Siguiente: #37 galería de
  validación (frente/perfil/¾/espalda) + `docs/HUMAN_BODY_DIVERSITY_4_1.md`.
  main = rama. HECHO por el usuario (dic-08): repos viejos borrados y este renombrado a `Vizualisador-3D`
  (remote: lectura con el nombre nuevo; push por la URL vieja, que GitHub redirige — la sesión solo autoriza push al
  nombre viejo).
- HBD 4.1: etapas 1–2 (bases v3, composición, tipos por sexo/edad) y etapa 3 (cuerpo liso: piel continua con
  skinning en brazos/piernas/dedos, `humanLimbSkin.ts`; ropa que se tensa sobre el pecho, `contourBridge`) HECHAS.
  #36 UI por categorías HECHA; siguiente #37 galería de validación + `docs/HUMAN_BODY_DIVERSITY_4_1.md` + deploy; quitar worktree
  `scratchpad/basewt`.
- HP2.3: (1)–(4) hechos; (5) video «Carrera en la banqueta» hecho (`src/cinema/carreraBanqueta/`, variante
  `carrera_banqueta`); exportación real: WebM determinista → MP4 H.264/AAC con ffmpeg (para iPhone).
  #33 variedad corporal HECHO (cuerpo base en ropa interior + capas + física); #34 peso + % de grasa HECHO
  (`humanBodyComposition.ts`). Siguiente: gh-pages, informe INF3.0 + ZIP, HP3-05.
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
- Estética: lisa tipo animación 3D, como la cara (D-01 resuelto por el usuario, dic-07).

## Siguiente paso exacto
- El indicado en DEVELOPMENT_PROGRESS.md → «Siguiente acción exacta» (fuente única; no duplicar aquí).

## Cómo continuar sin repetir trabajo
- No re-auditar los 12 hallazgos (todos verificados; ver KNOWN_ISSUES). No rehacer 21a/21b/22a. No rehacer HP2.2. No volver a subir el ZIP ni gh-pages salvo cambio.
- Herramientas QA del scratchpad (pueden perderse): `faceqa_shot.cjs`, `platica_shots.cjs`,
  `export_platica22.cjs` / `export_carrera.cjs` (preview :4173), `carrera_probe.cjs` (vista previa por tiempos,
  dev :5174), `make_zip.sh`, `hs_weight.cjs` (Human Studio → Peso y % de grasa). Sondas en `scripts/.tmp/`
  (ignorado): `comp.ts`, `vol.ts`, `cont.ts`, `bustpoke.ts`. Si faltan, recrearlas a partir de `scripts/`.
