/**
 * INF3.0 #22 — Ranura estable para un workspace que puede quedar retenido (montado y oculto) mientras exporta.
 * `display: contents` no altera el layout de los contenedores fijos de cada workspace; al ocultarlo, `visibility`
 * y `pointer-events` se heredan (no pinta ni recibe toques) y `inert`/`aria-hidden` lo sacan del foco y del
 * lector de pantalla. El componente hijo NO se remonta al pasar de visible a retenido: conserva su exportación,
 * su WebGL y su estado.
 */
import type { CSSProperties, ReactNode } from 'react';

const VISIBLE: CSSProperties = { display: 'contents' };
const HIDDEN: CSSProperties = { display: 'contents', visibility: 'hidden', pointerEvents: 'none' };

export function RetainedWorkspaceSlot({ visible, slotId, children }: { visible: boolean; slotId: string; children: ReactNode }) {
  return (
    <div
      data-workspace-slot={slotId}
      data-retained={visible ? undefined : 'true'}
      aria-hidden={visible ? undefined : true}
      inert={!visible}
      style={visible ? VISIBLE : HIDDEN}
    >
      {children}
    </div>
  );
}
