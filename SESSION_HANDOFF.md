# SESSION_HANDOFF.md

Actualizado: 2026-12-07 · Misión: INFRASTRUCTURE 3.0 · Rama: `claude/vizualisador-3d-hp22`

## Estado exacto
- Persistent Development Memory 1.0: implementado (docs en la raíz). Git inicializado en la raíz del proyecto.
- INF3.0 #20 (auditoría) en curso: #1 y #10 CONFIRMADOS, #12 confirmado parcial; el resto POR VERIFICAR con
  evidencia inicial en KNOWN_ISSUES.md.
- Código fuente sin cambios respecto a HP2.2 r2 (línea base 381/381 tests, tsc OK).

## Último punto estable
- Commit 4164a09 (línea base HP2.2 + informes de texto). Remoto: 177f79e (rama ligera previa).

## Trabajo incompleto
- Verificar #2 (`Frecuencia404Workspace.tsx` l.258 abort en desmontaje), #3 (`src/video/videoRecorder.ts`
  l.108–192), #6 (l.266/272 sin finally), #4/#5 (`universalExportEngine.ts` l.1487, l.1877), #7, #8 (l.285), #9, #11, #12.

## Decisiones tomadas
- Controlador de workspaces único: estado `active: StudioWorkspaceId | null` + `retained` (montado y oculto
  mientras posee una exportación). `selectArea` retiene el workspace que exporta en vez de cerrarlo; abrir otro
  workspace pesado durante una exportación pide confirmación. Shims de compatibilidad: `xActive = active==='x'`.
- Universal Export Manager = capa de trabajos sobre UEE 2.0 (sin codificadores duplicados).
- Rama git ligera: medios de `docs/` y ZIP ignorados; viajan solo en el ZIP de entrega.
- Estética: se mantiene HP2.2 (ver KNOWN_ISSUES D-01).

## Siguiente paso exacto
1. `grep -n "exportAbortRef\|compilingAudio" src/cinema/audioStudioDemo/Frecuencia404Workspace.tsx` y leer
   l.250–280 → marcar #2/#6.
2. `sed -n 100,200p src/video/videoRecorder.ts` → marcar #3.
3. Continuar #4, #5, #8 en `src/export/universalExportEngine.ts`; #7 en Frecuencia404Workspace; #9/#11/#12 por grep.
4. Registrar en KNOWN_ISSUES.md, commit, y pasar a #21.

## Cómo continuar sin repetir trabajo
- No re-auditar #1 ni #10 (confirmados). No rehacer HP2.2. No volver a subir el ZIP ni gh-pages salvo cambio.
- Herramientas QA del scratchpad (pueden perderse): `faceqa_shot.cjs`, `platica_shots.cjs`,
  `export_platica22.cjs` (preview :4173), `make_zip.sh`. Si faltan, recrearlas a partir de `scripts/`.
