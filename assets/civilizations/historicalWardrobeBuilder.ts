import * as THREE from 'three';
import type { HumanBodyProportions } from '../characters/characterConfig';
import type { WardrobeAnchorMap, WardrobeRigConfig } from '../wardrobe/WardrobeBuilder';
import type { WardrobeSlotEntry, WardrobeSlotId } from '../wardrobe/outfitConfig';

export interface HistoricalBuiltSlotRecord {
  nodes: THREE.Object3D[];
  skirtPanels: THREE.Object3D[];
  backPacks: THREE.Object3D[];
}

export interface HistoricalSlotBuildContext {
  entry: WardrobeSlotEntry;
  props: HumanBodyProportions;
  anchors: WardrobeAnchorMap;
  offsets: WardrobeRigConfig['offsets'];
  castShadow: boolean;
  record: HistoricalBuiltSlotRecord;
  geos: {
    box: THREE.BufferGeometry;
    plank: THREE.BufferGeometry;
    round: THREE.BufferGeometry;
    disk: THREE.BufferGeometry;
    cone: THREE.BufferGeometry;
    ring: THREE.BufferGeometry;
    arc: THREE.BufferGeometry;
    capsule: THREE.BufferGeometry;
  };
  getMaterial: (opts: {
    color: string;
    materialId: WardrobeSlotEntry['material'];
    condition: WardrobeSlotEntry['condition'];
    conditionIntensity: number;
  }) => THREE.Material;
}

function addPart(
  parent: THREE.Object3D,
  ctx: HistoricalSlotBuildContext,
  params: {
    geo?: keyof HistoricalSlotBuildContext['geos'];
    at?: [number, number, number];
    size: [number, number, number];
    rot?: [number, number, number];
    mat: THREE.Material;
    name?: string;
  }
): THREE.Group {
  const g = new THREE.Group();
  if (params.name) g.name = params.name;
  const at = params.at ?? [0, 0, 0];
  g.position.set(at[0], at[1], at[2]);
  if (params.rot) g.rotation.set(params.rot[0], params.rot[1], params.rot[2]);

  const mesh = new THREE.Mesh(ctx.geos[params.geo ?? 'box'], params.mat);
  mesh.scale.set(params.size[0], params.size[1], params.size[2]);
  mesh.castShadow = ctx.castShadow;
  mesh.receiveShadow = true;
  g.add(mesh);
  parent.add(g);
  return g;
}

function createSlotNode(
  anchor: THREE.Object3D,
  slot: WardrobeSlotId,
  suffix: string,
  record: HistoricalBuiltSlotRecord
): THREE.Group {
  const g = new THREE.Group();
  g.name = `Historical_${slot}_${suffix}`;
  anchor.add(g);
  record.nodes.push(g);
  return g;
}

/**
 * Builds stylized low-poly Roman & Byzantine 3D wardrobe items directly on existing character joints.
 * Intentionally omits dark ink outlines (per Vol.01 Art Direction) and keeps open frontal apertures
 * on all helmets so Pedro's / Elena's / Daniel's facial expressions never clip.
 */
export function buildHistoricalWardrobeSlot(
  slot: WardrobeSlotId,
  ctx: HistoricalSlotBuildContext
): void {
  const { entry, props, anchors, offsets, record, getMaterial } = ctx;
  const off = offsets ?? {};
  const armAxis = off.armAxis ?? 'down-y';
  const legMode = off.legMode ?? 'normalized-y';
  const neckR = props.headW * 0.19;

  const mat1 = getMaterial({
    color: entry.primaryColor,
    materialId: entry.material,
    condition: entry.condition,
    conditionIntensity: entry.conditionIntensity,
  });
  const mat2 = getMaterial({
    color: entry.secondaryColor,
    materialId: entry.material === 'algodon' ? 'metalico' : entry.material,
    condition: entry.condition,
    conditionIntensity: entry.conditionIntensity,
  });
  const bronzeMat = getMaterial({
    color: entry.secondaryColor,
    materialId: 'metalico',
    condition: entry.condition,
    conditionIntensity: entry.conditionIntensity,
  });
  const leatherMat = getMaterial({
    color: '#5a3a26',
    materialId: 'cuero',
    condition: entry.condition,
    conditionIntensity: entry.conditionIntensity,
  });

  // ── 1. CABEZA (Helmets & Crowns — wide brow/cheek clearance) ─────────────────
  if (slot === 'cabeza') {
    const root = createSlotNode(anchors.head, 'cabeza', entry.itemId, record);
    const hw = props.headW * entry.size;
    const hh = props.headH * entry.size;
    const hd = props.headD * entry.size;
    const yOff = off.headY ?? 0;

    if (entry.itemId === 'corona_laurel') {
      // Imperial golden laurel wreath seated cleanly on crown without covering brows
      addPart(root, ctx, {
        geo: 'ring',
        at: [0, yOff + hh * 0.34, -hd * 0.02],
        size: [hw * 1.46, hd * 1.5, 0.18],
        rot: [Math.PI * 0.5 - 0.18, 0, 0],
        mat: mat1,
      });
      for (let i = 0; i < 8; i++) {
        const angle = -Math.PI * 0.72 + (i / 7) * Math.PI * 1.44;
        for (const side of [-1, 1]) {
          addPart(root, ctx, {
            geo: 'plank',
            at: [
              side * Math.sin(Math.abs(angle) * 0.65) * hw * 0.52,
              yOff + hh * (0.31 + Math.cos(angle) * 0.04),
              Math.cos(angle) * hd * 0.52,
            ],
            size: [0.028, 0.012, 0.048],
            rot: [0.22, angle * side * 0.5, side * 0.35],
            mat: i % 2 === 0 ? mat1 : mat2,
          });
        }
      }
      return;
    }

    if (entry.itemId === 'diadema_ciudadana') {
      addPart(root, ctx, {
        geo: 'arc',
        at: [0, yOff + hh * 0.36, 0.01],
        size: [hw * 1.38, hd * 1.32, 0.2],
        rot: [-Math.PI * 0.42, 0, 0],
        mat: mat1,
      });
      addPart(root, ctx, {
        geo: 'round',
        at: [0, yOff + hh * 0.46, hd * 0.46],
        size: [0.032, 0.028, 0.02],
        mat: mat2,
      });
      return;
    }

    // Dome raised slightly so eyes & brows remain 100% open & readable
    addPart(root, ctx, {
      geo: 'round',
      at: [0, yOff + hh * 0.37, -hd * 0.04],
      size: [hw * 1.24, hh * 0.64, hd * 1.26],
      mat: mat1,
    });
    // Brow reinforcement band above eyebrows
    addPart(root, ctx, {
      geo: 'box',
      at: [0, yOff + hh * 0.27, hd * 0.54],
      size: [hw * 1.06, 0.024, 0.032],
      mat: bronzeMat,
    });
    // Flared neck guard at rear (-Z)
    addPart(root, ctx, {
      geo: 'box',
      at: [0, yOff + hh * 0.04, -hd * 0.62],
      size: [hw * 1.12, hh * 0.28, hd * 0.38],
      rot: [0.46, 0, 0],
      mat: mat1,
    });

    if (entry.itemId === 'casco_legionario' || entry.itemId === 'casco_oficial') {
      // Wide cheek guards set outside jaw/cheek radius so mouth & cheeks stay visible
      for (const side of [-1, 1]) {
        addPart(root, ctx, {
          geo: 'box',
          at: [side * hw * 0.59, yOff - hh * 0.06, hd * 0.1],
          size: [0.022, hh * 0.42, hd * 0.36],
          rot: [0.08, side * 0.24, -side * 0.08],
          mat: mat1,
        });
      }
      if (entry.itemId === 'casco_oficial') {
        // Transverse officer crest (Crista transversa)
        addPart(root, ctx, {
          geo: 'box',
          at: [0, yOff + hh * 0.72, -hd * 0.02],
          size: [hw * 1.26, hh * 0.34, hd * 0.22],
          mat: mat2,
        });
        addPart(root, ctx, {
          geo: 'box',
          at: [0, yOff + hh * 0.56, -hd * 0.02],
          size: [hw * 0.92, 0.028, 0.045],
          mat: bronzeMat,
        });
      } else {
        // Legionary brass ear bosses & top ring finial
        addPart(root, ctx, {
          geo: 'round',
          at: [0, yOff + hh * 0.69, -hd * 0.04],
          size: [0.035, 0.035, 0.035],
          mat: bronzeMat,
        });
      }
    } else if (entry.itemId === 'casco_bizantino') {
      // Byzantine Spangenhelm ribs + conical spire + rear aventail skirt
      addPart(root, ctx, {
        geo: 'cone',
        at: [0, yOff + hh * 0.58, -hd * 0.03],
        size: [hw * 1.18, hh * 0.48, hd * 1.18],
        mat: mat1,
      });
      addPart(root, ctx, {
        geo: 'box',
        at: [0, yOff + hh * 0.54, 0],
        size: [0.028, hh * 0.52, hd * 1.22],
        mat: bronzeMat,
      });
      addPart(root, ctx, {
        geo: 'box',
        at: [0, yOff + hh * 0.54, 0],
        size: [hw * 1.2, hh * 0.52, 0.028],
        mat: bronzeMat,
      });
    }
    return;
  }

  // ── 2. CUELLO (Paludamentum & Imperial Byzantine Cape) ───────────────────────
  if (slot === 'cuello') {
    const root = createSlotNode(anchors.torso, 'cuello', entry.itemId, record);
    const baseY = off.torsoBaseY ?? 0;
    const neckY = baseY + props.torsoH * 0.93;
    const w = props.chestW * entry.size;
    const d = props.chestD * entry.size;

    // Draped collar mantle across shoulders
    addPart(root, ctx, {
      geo: 'box',
      at: [0, neckY - 0.03, -d * 0.14],
      size: [w * 1.24, 0.09, d * 1.12],
      mat: mat1,
    });
    // Ornamental gold fibula clasps at front shoulders
    for (const side of [-1, 1]) {
      addPart(root, ctx, {
        geo: 'disk',
        at: [side * w * 0.36, neckY - 0.03, d * 0.46],
        size: [0.044, 0.018, 0.044],
        rot: [Math.PI / 2, 0, 0],
        mat: bronzeMat,
      });
    }
    // Flowing back cape panel hanging below torso
    const capeLen = (props.torsoH + props.legLength * 0.54) * entry.length;
    const capeGroup = addPart(root, ctx, {
      geo: 'box',
      at: [0, neckY - capeLen * 0.48, -d * 0.64],
      size: [w * 1.28, capeLen, 0.028],
      rot: [0.1, 0, 0],
      mat: mat1,
    });
    // Gold embroidered lower border
    addPart(capeGroup, ctx, {
      geo: 'plank',
      at: [0, -capeLen * 0.46, -0.008],
      size: [w * 1.29, 0.048, 0.032],
      mat: bronzeMat,
    });
    record.backPacks.push(capeGroup);
    return;
  }

  // ── 3. TORSO INTERIOR (Túnicas históricas) ──────────────────────────────────
  if (slot === 'torso_interior') {
    const root = createSlotNode(anchors.torso, 'torso_interior', entry.itemId, record);
    const baseY = off.torsoBaseY ?? 0;
    const wScale = 1.07 * entry.size;
    const dScale = 1.08 * entry.size;
    const isLongSleeve = entry.itemId === 'tunica_bizantina' || entry.itemId === 'tunica_imperial';

    // Upper & lower tunic body
    addPart(root, ctx, {
      geo: 'box',
      at: [0, baseY + props.torsoH * 0.46, 0],
      size: [props.chestW * wScale, props.torsoH * 0.94 * entry.length, props.chestD * dScale],
      mat: mat1,
    });
    // Vertical clavi stripes (classic Roman / Byzantine tunic ornament)
    if (entry.itemId !== 'tunica_constructor') {
      for (const side of [-1, 1]) {
        addPart(root, ctx, {
          geo: 'plank',
          at: [side * props.chestW * 0.19, baseY + props.torsoH * 0.48, props.chestD * 0.56 * entry.size],
          size: [0.024, props.torsoH * 0.88, 0.01],
          mat: bronzeMat,
        });
      }
    }
    // Tunic neckline collar trim
    addPart(root, ctx, {
      geo: 'disk',
      at: [0, baseY + props.torsoH * 0.94, 0],
      size: [neckR * 3.1, 0.036, neckR * 3.1],
      mat: bronzeMat,
    });

    // Short or long tunic sleeves
    for (const side of [-1, 1] as const) {
      const armAnchor = side < 0 ? anchors.armL : anchors.armR;
      const sleeveRoot = createSlotNode(armAnchor, 'torso_interior', `sleeve_${side}`, record);
      const thick = props.armThickness * 1.24 * entry.size;
      if (armAxis === 'side-x') {
        const dirX = side < 0 ? 1 : -1;
        const len = props.upperArmLen * (off.armUpperScale ?? 1) * (isLongSleeve ? 0.98 : 0.65);
        addPart(sleeveRoot, ctx, {
          geo: 'disk',
          at: [dirX * len * 0.5, 0, 0],
          size: [thick * 1.15, len, thick * 1.15],
          rot: [0, 0, Math.PI / 2],
          mat: mat1,
        });
        if (isLongSleeve) {
          const foreAnchor = side < 0 ? anchors.forearmL : anchors.forearmR;
          const foreRoot = createSlotNode(foreAnchor, 'torso_interior', `fsleeve_${side}`, record);
          const fLen = props.forearmLen * (off.armForeScale ?? 1) * 0.9;
          addPart(foreRoot, ctx, {
            geo: 'disk',
            at: [dirX * fLen * 0.5, 0, 0],
            size: [thick * 1.05, fLen, thick * 1.05],
            rot: [0, 0, Math.PI / 2],
            mat: mat1,
          });
          addPart(foreRoot, ctx, {
            geo: 'disk',
            at: [dirX * fLen * 0.92, 0, 0],
            size: [thick * 1.12, 0.03, thick * 1.12],
            rot: [0, 0, Math.PI / 2],
            mat: bronzeMat,
          });
        }
      } else {
        const len = props.upperArmLen * (isLongSleeve ? 0.98 : 0.64);
        addPart(sleeveRoot, ctx, {
          geo: 'round',
          at: [0, 0, 0],
          size: [thick * 1.18, thick * 1.12, thick * 1.18],
          mat: mat1,
        });
        addPart(sleeveRoot, ctx, {
          geo: 'box',
          at: [0, -len * 0.5, 0],
          size: [thick, len, thick],
          mat: mat1,
        });
        if (isLongSleeve) {
          const foreAnchor = side < 0 ? anchors.forearmL : anchors.forearmR;
          const foreRoot = createSlotNode(foreAnchor, 'torso_interior', `fsleeve_${side}`, record);
          const fLen = props.forearmLen * 0.9;
          addPart(foreRoot, ctx, {
            geo: 'box',
            at: [0, -fLen * 0.5, 0],
            size: [thick * 0.92, fLen, thick * 0.92],
            mat: mat1,
          });
          addPart(foreRoot, ctx, {
            geo: 'box',
            at: [0, -fLen * 0.92, 0],
            size: [thick * 0.98, 0.028, thick * 0.98],
            mat: bronzeMat,
          });
        }
      }
    }
    return;
  }

  // ── 4. TORSO EXTERIOR (Armaduras, Togas, Stolas) ────────────────────────────
  if (slot === 'torso_exterior') {
    const root = createSlotNode(anchors.torso, 'torso_exterior', entry.itemId, record);
    const baseY = off.torsoBaseY ?? 0;
    const w = props.chestW * 1.15 * entry.size;
    const d = props.chestD * 1.17 * entry.size;

    if (entry.itemId === 'lorica_segmentata') {
      // Segmented steel bands + hinged shoulder guards + brass buckles
      for (let i = 0; i < 4; i++) {
        addPart(root, ctx, {
          geo: 'box',
          at: [0, baseY + props.torsoH * (0.2 + i * 0.16), 0],
          size: [w * (0.96 + i * 0.02), props.torsoH * 0.145, d * (0.96 + i * 0.02)],
          mat: mat1,
        });
      }
      // Vertical chest plates + brass straps
      for (const side of [-1, 1]) {
        addPart(root, ctx, {
          geo: 'box',
          at: [side * w * 0.25, baseY + props.torsoH * 0.78, 0],
          size: [w * 0.42, props.torsoH * 0.28, d * 1.04],
          mat: mat1,
        });
        addPart(root, ctx, {
          geo: 'box',
          at: [side * w * 0.14, baseY + props.torsoH * 0.48, d * 0.52],
          size: [0.028, props.torsoH * 0.72, 0.014],
          mat: bronzeMat,
        });
        // Shoulder Pauldrons (Epaulettes)
        addPart(root, ctx, {
          geo: 'box',
          at: [side * w * 0.56, baseY + props.torsoH * 0.86, 0],
          size: [0.095 * entry.size, 0.06, d * 0.92],
          rot: [0, 0, -side * 0.28],
          mat: mat1,
        });
      }
    } else if (entry.itemId === 'lorica_musculata') {
      // Sculpted bronze/gold officer cuirass + pteruges waist tabs + crimson sash
      addPart(root, ctx, {
        geo: 'box',
        at: [0, baseY + props.torsoH * 0.52, 0],
        size: [w * 1.02, props.torsoH * 0.82, d * 1.04],
        mat: mat1,
      });
      // Pectoral relief + Gorgon/Eagle chest boss
      for (const side of [-1, 1]) {
        addPart(root, ctx, {
          geo: 'box',
          at: [side * w * 0.21, baseY + props.torsoH * 0.68, d * 0.52],
          size: [w * 0.34, props.torsoH * 0.24, 0.028],
          mat: mat1,
        });
      }
      addPart(root, ctx, {
        geo: 'disk',
        at: [0, baseY + props.torsoH * 0.68, d * 0.55],
        size: [0.068, 0.02, 0.068],
        rot: [Math.PI / 2, 0, 0],
        mat: mat2,
      });
      // Officer waist sash (Cinctorium)
      addPart(root, ctx, {
        geo: 'box',
        at: [0, baseY + props.torsoH * 0.28, 0],
        size: [w * 1.05, 0.065, d * 1.08],
        mat: mat2,
      });
    } else if (entry.itemId === 'klivanion_bizantino') {
      // Byzantine lamellar armor: grid of overlapping metallic scales + shoulder lames
      addPart(root, ctx, {
        geo: 'box',
        at: [0, baseY + props.torsoH * 0.52, 0],
        size: [w * 1.02, props.torsoH * 0.84, d * 1.04],
        mat: mat1,
      });
      for (const rowY of [0.28, 0.46, 0.64, 0.8]) {
        addPart(root, ctx, {
          geo: 'plank',
          at: [0, baseY + props.torsoH * rowY, 0],
          size: [w * 1.05, 0.024, d * 1.07],
          mat: bronzeMat,
        });
      }
      for (const side of [-1, 1]) {
        addPart(root, ctx, {
          geo: 'box',
          at: [side * w * 0.56, baseY + props.torsoH * 0.84, 0],
          size: [0.09, 0.075, d * 0.9],
          rot: [0, 0, -side * 0.22],
          mat: mat1,
        });
      }
    } else if (entry.itemId === 'toga_ceremonial' || entry.itemId === 'stola_romana') {
      // Draped diagonal toga / stola wrap + broad purple/gold border band (Praetexta)
      addPart(root, ctx, {
        geo: 'box',
        at: [0, baseY + props.torsoH * 0.45, 0],
        size: [w * 1.02, props.torsoH * 0.86, d * 1.02],
        mat: mat1,
      });
      // Diagonal draped shoulder sash (Sinus & Umbo)
      addPart(root, ctx, {
        geo: 'box',
        at: [-w * 0.06, baseY + props.torsoH * 0.54, d * 0.49],
        size: [w * 0.36, props.torsoH * 0.96, 0.05],
        rot: [0, 0, 0.42],
        mat: mat1,
      });
      addPart(root, ctx, {
        geo: 'box',
        at: [-w * 0.06, baseY + props.torsoH * 0.54, d * 0.525],
        size: [w * 0.11, props.torsoH * 0.96, 0.018],
        rot: [0, 0, 0.42],
        mat: bronzeMat,
      });
      // Diagonal back drape
      addPart(root, ctx, {
        geo: 'box',
        at: [-w * 0.06, baseY + props.torsoH * 0.54, -d * 0.49],
        size: [w * 0.34, props.torsoH * 0.96, 0.045],
        rot: [0, 0, -0.42],
        mat: mat1,
      });
    } else {
      // Merchant leather over-tunic
      addPart(root, ctx, {
        geo: 'box',
        at: [0, baseY + props.torsoH * 0.5, 0],
        size: [w * 1.0, props.torsoH * 0.84, d * 1.02],
        mat: mat1,
      });
      addPart(root, ctx, {
        geo: 'plank',
        at: [0, baseY + props.torsoH * 0.5, d * 0.53],
        size: [0.045, props.torsoH * 0.82, 0.014],
        mat: bronzeMat,
      });
    }
    return;
  }

  // ── 5. CINTURA (Cíngulo militar + gladius, constructor belt, merchant pouches) ─
  if (slot === 'cintura') {
    const root = createSlotNode(anchors.pelvis, 'cintura', entry.itemId, record);
    const waistY = off.waistY ?? props.torsoH * 0.12;
    const w = props.pelvisW * 1.12 * entry.size;
    const d = props.pelvisD * 1.14 * entry.size;

    addPart(root, ctx, {
      geo: 'box',
      at: [0, waistY, 0],
      size: [w, 0.056, d],
      mat: mat1,
    });
    addPart(root, ctx, {
      geo: 'box',
      at: [0, waistY, d * 0.52],
      size: [0.072, 0.064, 0.022],
      mat: bronzeMat,
    });

    if (entry.itemId === 'cinturon_militar') {
      // Roman Balteus / Cingulum front apron strips
      for (const ox of [-0.055, 0, 0.055]) {
        addPart(root, ctx, {
          geo: 'plank',
          at: [ox, waistY - 0.11, d * 0.51],
          size: [0.024, 0.18, 0.012],
          mat: leatherMat,
        });
        addPart(root, ctx, {
          geo: 'round',
          at: [ox, waistY - 0.19, d * 0.515],
          size: [0.026, 0.026, 0.014],
          mat: bronzeMat,
        });
      }
      // Sheathed Gladius on right hip (-X)
      const swordGroup = addPart(root, ctx, {
        geo: 'box',
        at: [-w * 0.54, waistY - 0.14, 0.02],
        size: [0.044, 0.42, 0.032],
        rot: [0.35, 0, -0.08],
        mat: bronzeMat,
      });
      addPart(swordGroup, ctx, {
        geo: 'disk',
        at: [0, 0.25, 0],
        size: [0.026, 0.11, 0.026],
        mat: leatherMat,
      });
      addPart(swordGroup, ctx, {
        geo: 'round',
        at: [0, 0.31, 0],
        size: [0.048, 0.048, 0.048],
        mat: bronzeMat,
      });
    } else if (entry.itemId === 'bolsa_comerciante') {
      for (const side of [-1, 1]) {
        addPart(root, ctx, {
          geo: 'round',
          at: [side * w * 0.48, waistY - 0.06, d * 0.18],
          size: [0.09, 0.11, 0.09],
          mat: mat1,
        });
        addPart(root, ctx, {
          geo: 'disk',
          at: [side * w * 0.48, waistY - 0.01, d * 0.18],
          size: [0.048, 0.025, 0.048],
          mat: bronzeMat,
        });
      }
    } else {
      // Constructor leather pouch
      addPart(root, ctx, {
        geo: 'box',
        at: [w * 0.46, waistY - 0.05, d * 0.12],
        size: [0.085, 0.11, 0.085],
        mat: mat1,
      });
    }
    return;
  }

  // ── 6. MANOS (Shields, Tools, Imperial Scepter, Soap Bar, Scroll) ───────────
  if (slot === 'manos') {
    const useLeft = entry.anchorPoint === 'mano_izq';
    const useBoth = entry.anchorPoint === 'ambas_manos';
    const handAnchor = useLeft ? anchors.handL : anchors.handR;
    const sideSign = useLeft ? 1 : -1;
    const hX = armAxis === 'side-x' ? sideSign * (off.handOffsetX ?? 0.085) : off.handOffsetX ?? 0;
    const hY = off.handOffsetY ?? 0;
    const s = entry.size;

    const root = createSlotNode(handAnchor, 'manos', entry.itemId, record);

    if (entry.itemId === 'escudo_scutum' || entry.itemId === 'escudo_bizantino') {
      const shieldW = (entry.itemId === 'escudo_scutum' ? 0.42 : 0.36) * s;
      const shieldH = (entry.itemId === 'escudo_scutum' ? 0.66 : 0.58) * s;
      const shieldGeo = entry.itemId === 'escudo_bizantino' ? 'round' : 'box';
      const sg = addPart(root, ctx, {
        geo: shieldGeo,
        at:
          armAxis === 'side-x'
            ? [hX - sideSign * 0.05, hY - 0.04, 0.08]
            : [hX + sideSign * 0.06, hY + 0.02, 0.06],
        size: [0.042, shieldH, shieldW],
        rot: armAxis === 'side-x' ? [0, Math.PI * 0.5, 0] : [0, sideSign * 0.35, 0],
        mat: mat1,
      });
      // Metal boss (Umbo) + decorative cross/lightning rim
      addPart(sg, ctx, {
        geo: 'round',
        at: [sideSign * 0.032, 0, 0],
        size: [0.06, 0.14 * s, 0.14 * s],
        mat: bronzeMat,
      });
      addPart(sg, ctx, {
        geo: 'plank',
        at: [sideSign * 0.025, 0, 0],
        size: [0.015, shieldH * 0.94, 0.035],
        mat: bronzeMat,
      });
      addPart(sg, ctx, {
        geo: 'plank',
        at: [sideSign * 0.025, 0, 0],
        size: [0.015, 0.035, shieldW * 0.92],
        mat: bronzeMat,
      });
    } else if (entry.itemId === 'martillo_cincel') {
      // Hammer in right hand
      const hg = addPart(root, ctx, {
        geo: 'disk',
        at: [hX, hY, 0.08],
        size: [0.028 * s, 0.28 * s, 0.028 * s],
        rot: [Math.PI / 2, 0, 0],
        mat: mat1,
      });
      addPart(hg, ctx, {
        geo: 'box',
        at: [0, 0.14 * s, 0],
        size: [0.068 * s, 0.068 * s, 0.14 * s],
        mat: mat2,
      });
      // Chisel in left hand if ambas_manos
      if (useBoth) {
        const leftRoot = createSlotNode(anchors.handL, 'manos', 'chisel_L', record);
        const lhX = armAxis === 'side-x' ? off.handOffsetX ?? 0.085 : off.handOffsetX ?? 0;
        const lhY = off.handOffsetY ?? 0;
        addPart(leftRoot, ctx, {
          geo: 'cone',
          at: [lhX, lhY, 0.08],
          size: [0.022 * s, 0.22 * s, 0.022 * s],
          rot: [Math.PI / 2, 0, 0],
          mat: mat2,
        });
      }
    } else if (entry.itemId === 'cetro_imperial') {
      const sg = addPart(root, ctx, {
        geo: 'disk',
        at: [hX, hY + 0.14, 0.05],
        size: [0.026 * s, 0.92 * s, 0.026 * s],
        mat: mat1,
      });
      addPart(sg, ctx, {
        geo: 'round',
        at: [0, 0.48 * s, 0],
        size: [0.085 * s, 0.065 * s, 0.065 * s],
        mat: mat1,
      });
      addPart(sg, ctx, {
        geo: 'box',
        at: [0, 0.51 * s, 0],
        size: [0.16 * s, 0.04 * s, 0.03 * s],
        mat: mat1,
      });
    } else if (entry.itemId === 'jabon_barra_mano') {
      // Hero comedy soap bar — glossy pastel pink/ivory bar with embossed oval crest
      const soapMat = getMaterial({
        color: entry.primaryColor,
        materialId: 'impermeable',
        condition: 'mojada',
        conditionIntensity: 0.35,
      });
      addPart(root, ctx, {
        geo: 'box',
        at: [hX, hY + 0.015, 0.055],
        size: [0.085 * s, 0.044 * s, 0.125 * s],
        mat: soapMat,
      });
      addPart(root, ctx, {
        geo: 'round',
        at: [hX, hY + 0.039, 0.055],
        size: [0.052 * s, 0.012 * s, 0.072 * s],
        mat: mat2,
      });
    } else {
      // Sealed parchment scroll
      addPart(root, ctx, {
        geo: 'disk',
        at: [hX, hY, 0.06],
        size: [0.045 * s, 0.24 * s, 0.045 * s],
        rot: [0, 0, Math.PI / 2],
        mat: mat1,
      });
      addPart(root, ctx, {
        geo: 'disk',
        at: [hX, hY, 0.084],
        size: [0.048 * s, 0.036 * s, 0.048 * s],
        rot: [0, 0, Math.PI / 2],
        mat: mat2,
      });
    }
    return;
  }

  // ── 7. ESPALDA (Estandarte militar & Saco de mercancías) ────────────────────
  if (slot === 'espalda') {
    const root = createSlotNode(anchors.torso, 'espalda', entry.itemId, record);
    const baseY = off.torsoBaseY ?? 0;
    const backZ = -(props.chestD * 0.58 + (off.backZOffset ?? 0));
    const pack = new THREE.Group();
    pack.position.set(0, baseY + props.torsoH * 0.56, backZ);
    root.add(pack);
    record.backPacks.push(pack);

    if (entry.itemId === 'estandarte_aquila') {
      addPart(pack, ctx, {
        geo: 'disk',
        at: [props.chestW * 0.22, 0.42, -0.06],
        size: [0.026, 1.55, 0.026],
        mat: bronzeMat,
      });
      // Banner vexillum cloth
      addPart(pack, ctx, {
        geo: 'box',
        at: [props.chestW * 0.22, 0.88, -0.09],
        size: [0.34, 0.42, 0.018],
        mat: mat1,
      });
      // Golden eagle crest at top
      addPart(pack, ctx, {
        geo: 'box',
        at: [props.chestW * 0.22, 1.18, -0.06],
        size: [0.22, 0.06, 0.04],
        mat: bronzeMat,
      });
    } else {
      // Merchant cargo sack + leather strap
      addPart(pack, ctx, {
        geo: 'capsule',
        at: [0, -0.04, -0.11],
        size: [props.chestW * 0.72 * entry.size, props.torsoH * 0.76 * entry.length, 0.24 * entry.size],
        mat: mat1,
      });
      addPart(root, ctx, {
        geo: 'box',
        at: [0, baseY + props.torsoH * 0.56, props.chestD * 0.55],
        size: [0.042, props.torsoH * 0.92, 0.018],
        rot: [0, 0, -0.58],
        mat: mat2,
      });
    }
    return;
  }

  // ── 8. PIERNAS (Faldellines / Túnica inferior / Grebas) ─────────────────────
  if (slot === 'piernas') {
    const pelvisRoot = createSlotNode(anchors.pelvis, 'piernas', entry.itemId, record);
    const waistY = off.waistY ?? props.torsoH * 0.04;
    const skirtPivot = new THREE.Group();
    skirtPivot.position.set(0, waistY, 0);
    pelvisRoot.add(skirtPivot);
    record.skirtPanels.push(skirtPivot);

    const isByzantineLong = entry.itemId === 'faldellin_bizantino';
    const skirtLen = (isByzantineLong ? props.legLength * 0.68 : props.legLength * 0.42) * entry.length;
    addPart(skirtPivot, ctx, {
      geo: 'disk',
      at: [0, -skirtLen * 0.45, 0],
      size: [props.pelvisW * 1.24 * entry.size, skirtLen, props.pelvisD * 1.24 * entry.size],
      mat: mat1,
    });
    addPart(skirtPivot, ctx, {
      geo: 'disk',
      at: [0, -skirtLen * 0.92, 0],
      size: [props.pelvisW * 1.28 * entry.size, 0.032, props.pelvisD * 1.28 * entry.size],
      mat: bronzeMat,
    });

    // Bare thighs/calves (when base pants are hidden by Vestidor) + shin greaves / Byzantine hose
    const skinLegMat = getMaterial({
      color: '#e2b48d',
      materialId: 'algodon',
      condition: 'nueva',
      conditionIntensity: 0,
    });
    for (const side of [-1, 1] as const) {
      const upAnchor = side < 0 ? anchors.upperLegL : anchors.upperLegR;
      const upRoot = createSlotNode(upAnchor, 'piernas', `thigh_${side}`, record);
      const upperLen = legMode === 'normalized-y' ? 0.94 : props.legLength * 0.46;
      const upperY = legMode === 'normalized-y' ? 0 : off.legUpperY ?? 0;
      addPart(upRoot, ctx, {
        geo: legMode === 'normalized-y' ? 'box' : 'disk',
        at: [0, upperY, 0],
        size: [props.thighW * 0.96, upperLen, props.thighW * 0.96],
        mat: isByzantineLong ? mat1 : skinLegMat,
      });

      const loAnchor = side < 0 ? anchors.lowerLegL : anchors.lowerLegR;
      const loRoot = createSlotNode(loAnchor, 'piernas', `greave_${side}`, record);
      const lowerLen = legMode === 'normalized-y' ? 0.94 : props.legLength * 0.44;
      const lowerY = legMode === 'normalized-y' ? 0 : off.legLowerY ?? 0;
      addPart(loRoot, ctx, {
        geo: legMode === 'normalized-y' ? 'box' : 'disk',
        at: [0, lowerY, 0],
        size: [props.shinW * 0.98, lowerLen, props.shinW * 0.98],
        mat: isByzantineLong ? mat1 : skinLegMat,
      });
      if (!isByzantineLong) {
        // Front bronze shin greave over calf
        addPart(loRoot, ctx, {
          geo: 'box',
          at: [0, lowerY, props.shinW * 0.38],
          size: [props.shinW * 0.88, lowerLen * 0.72, props.shinW * 0.42],
          mat: bronzeMat,
        });
      }
    }
    return;
  }

  // ── 9. PIES (Caligae Roman Leather Sandals grounded cleanly on foot sole) ───
  if (slot === 'pies') {
    const footLen = Math.max(0.15, props.totalHeight * 0.148) * entry.size;
    const footW = Math.max(0.084, props.shinW * 1.16) * entry.size;
    const soleH = props.footHeight * 0.28;
    const bottomY = off.footBottomY ?? -props.footHalfH;

    for (const side of [-1, 1] as const) {
      const footAnchor = side < 0 ? anchors.footL : anchors.footR;
      const root = createSlotNode(footAnchor, 'pies', `caligae_${side}`, record);
      // Leather sole strictly grounded at bottomY
      addPart(root, ctx, {
        geo: 'box',
        at: [0, bottomY + soleH * 0.5, footLen * 0.18],
        size: [footW * 1.04, soleH, footLen * 1.02],
        mat: mat1,
      });
      // Crossed leather sandal straps
      for (const zFrac of [-0.04, 0.24, 0.48]) {
        addPart(root, ctx, {
          geo: 'box',
          at: [0, bottomY + soleH + 0.022, footLen * zFrac],
          size: [footW * 1.06, 0.024, 0.026],
          mat: mat2,
        });
      }
    }
  }
}
