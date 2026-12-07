/**
 * HUMAN PRESENCE 2.3 — Capas de ropa generadas desde el cuerpo (fábrica de humanos).
 *
 * Cada estilo de prenda se describe por cómo se relaciona con el cuerpo base: holgura (`ease`), si la tela entra en
 * la cintura o cae recta (`loose`), cuánto suaviza los relieves (`smooth`) y cómo sigue los volúmenes blandos
 * (puente sobre el escote, caída desde el busto, puente entre glúteos, sujeción). El constructor genera la prenda con
 * `dressRings` + `displaceSoftTissue` (humanTorsoAnatomy): cualquier cuerpo se viste sin modelar nada a mano.
 *
 * Orden de capas (de dentro afuera, siempre con holgura creciente para que nunca se crucen):
 *   piel (1.0) < ropa interior / prendas ceñidas (≈1.01–1.03: cubren el relieve del pectoral) < pantalón (≈1.02–1.05) < playera/camisa metida (≈1.03–1.04 · ajuste)
 *   < cinturón (≈1.07) < chamarra/abrigo (≥1.10).
 */
import type { HumanBottomStyleId, HumanTopStyleId } from './humanTypes';
import type { SoftLayerOptions } from './humanTorsoAnatomy';

/** Quién lleva la capa base de ropa interior (nunca desnudo, sin detalles íntimos). */
export type UnderwearKind = 'mujer' | 'hombre' | 'nino';

export interface GarmentLayer {
  ease: number;
  loose: number;
  smooth: number;
  soft: SoftLayerOptions;
  /** Sujeción del busto (física de tejido blando). */
  support: number;
}

const layer = (ease: number, loose: number, smooth: number, soft: SoftLayerOptions, support = 0): GarmentLayer => ({
  ease,
  loose,
  smooth,
  soft,
  support,
});

/** Capa del tronco superior. `null` = sin prenda (hombre en ropa interior: torso al aire). */
export function upperGarmentLayer(top: HumanTopStyleId, kind: UnderwearKind, topFit = 1): GarmentLayer | null {
  const fit = Math.max(0.94, Math.min(1.15, topFit || 1));
  switch (top) {
    case 'ropa_interior':
      if (kind === 'hombre') return null;
      if (kind === 'nino') return layer(1.035, 0.5, 0.6, { bridge: 1, drape: 0.6, gluteBridge: 0.9 }, 0.15);
      // Bralette/top interior: copas que siguen el busto con algo de escote, banda bajo el busto
      return layer(1.026, 0, 0.2, { bridge: 0.35, drape: 0, gluteBridge: 0.9, support: 0.45 }, 0.45);
    case 'top_deportivo':
      return layer(1.028, 0, 0.25, { bridge: 0.85, drape: 0.15, gluteBridge: 0.9, support: 0.85 }, 0.85);
    case 'tirantes':
      return layer(1.028, 0.2, 0.45, { bridge: 0.9, drape: 0.45, gluteBridge: 0.9, support: 0.3 }, 0.3);
    case 'sudadera':
      return layer(1.075 * fit, 0.85, 0.8, { bridge: 1, drape: 0.9, gluteBridge: 1, scale: 0.92 }, 0.2);
    case 'camisa':
    case 'blusa':
      return layer(1.03 * fit, 0.45, 0.6, { bridge: 1, drape: 0.75, gluteBridge: 1 }, 0.15);
    case 'vestido':
      return layer(1.025 * fit, 0.25, 0.6, { bridge: 1, drape: 0.65, gluteBridge: 1 }, 0.2);
    case 'camisa_abierta_playera':
    case 'chamarra':
    case 'abrigo':
    case 'chaleco':
      // Playera interior bajo la prenda abierta
      return layer(1.02 * fit, 0.5, 0.65, { bridge: 1, drape: 0.6, gluteBridge: 1 }, 0.15);
    default:
      // camiseta, playera, polo, uniforme
      return layer(1.035 * fit, 0.55, 0.6, { bridge: 1, drape: 0.6, gluteBridge: 1 }, 0.15);
  }
}

/** Capa de la cadera (pantalón, short, leggings o ropa interior). */
export function lowerGarmentLayer(bottom: HumanBottomStyleId, kind: UnderwearKind): GarmentLayer {
  switch (bottom) {
    case 'ropa_interior':
      if (kind === 'nino') return layer(1.04, 0, 0.6, { bridge: 1, drape: 0, gluteBridge: 0.85 });
      if (kind === 'mujer') return layer(1.01, 0, 0.5, { bridge: 1, drape: 0, gluteBridge: 0.45 });
      return layer(1.018, 0, 0.55, { bridge: 1, drape: 0, gluteBridge: 0.6 });
    case 'leggings':
      return layer(1.008, 0, 0.4, { bridge: 1, drape: 0, gluteBridge: 0.55 });
    case 'shorts_deportivo':
      return layer(1.035, 0, 0.6, { bridge: 1, drape: 0, gluteBridge: 0.8 });
    case 'deportivo':
      return layer(1.05, 0, 0.7, { bridge: 1, drape: 0, gluteBridge: 0.9 });
    case 'jeans':
    case 'trabajo':
      return layer(1.022, 0, 0.6, { bridge: 1, drape: 0, gluteBridge: 0.75 });
    default:
      return layer(1.03, 0, 0.65, { bridge: 1, drape: 0, gluteBridge: 0.85 });
  }
}

/** Tipo de capa base por malla base (edad/género). */
export function underwearKindFor(baseMesh: string | undefined): UnderwearKind {
  if (!baseMesh) return 'hombre';
  if (baseMesh === 'nino' || baseMesh === 'nina') return 'nino';
  return /(_f$|^mujer)/.test(baseMesh) ? 'mujer' : 'hombre';
}
