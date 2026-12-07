import * as THREE from 'three';
import {
  actionAt,
  ease,
  evaluateBlinkWeight,
  evaluatePocketCheckWeight,
  type AnimaActionCue,
} from './animaCharactersData';
import {
  computeHumanProportions,
  type CharacterConfig,
  type HumanBodyProportions,
} from './characterConfig';
import {
  createWardrobeRigController,
  type OutfitConfig,
  type WardrobeRigController,
} from '../wardrobe';
import {
  applyUniversalFacialStateToAnimaFace,
  buildAnimaArticulatedFaceRig,
  createNeutralUniversalFacialState,
  type UniversalFacialState,
} from '../../src/facial';
import {
  computeCharacterSeedOffset,
  evaluateQuickStudioLocomotion,
  type HumanLocomotionFrame,
  type HumanProportions,
} from '../../src/locomotion';
import {
  applyHistoricalPoseToHumanRig,
  evaluateHistoricalAnimationPose,
  type HistoricalAnimationId,
} from '../civilizations';
import {
  applyUrbanPoseToHumanRig,
  type UrbanPerformanceInput,
} from '../../src/narrative/urbanRigAdapter';

export type SharedToonShape =
  | 'round'
  | 'box'
  | 'plank'
  | 'disk'
  | 'cone'
  | 'leafy'
  | 'ring'
  | 'arc'
  | 'sparkle';

export interface SharedAnimaBuilderContext {
  geometries: Record<SharedToonShape, THREE.BufferGeometry>;
  elenaHair: {
    crown: THREE.BufferGeometry;
    back: THREE.BufferGeometry;
    swept: THREE.BufferGeometry;
    tucked: THREE.BufferGeometry;
  };
  inkMaterial: THREE.MeshBasicMaterial;
  getToonMaterial: (color: string) => THREE.MeshToonMaterial;
}

interface CustomToonPartParams {
  shape?: SharedToonShape;
  geometry?: THREE.BufferGeometry;
  at?: [number, number, number];
  size: [number, number, number];
  color: string;
  rotate?: [number, number, number];
  outline?: boolean;
  castShadow?: boolean;
  name?: string;
}

const UP_Y = new THREE.Vector3(0, 1, 0);
const _tmpDir = new THREE.Vector3();
const _tmpUnit = new THREE.Vector3();

function darkenHex(hex: string, factor = 0.78): string {
  const c = new THREE.Color(hex);
  c.multiplyScalar(factor);
  return `#${c.getHexString()}`;
}

function lightenHex(hex: string, mix = 0.22): string {
  const c = new THREE.Color(hex);
  c.lerp(new THREE.Color('#ffffff'), mix);
  return `#${c.getHexString()}`;
}

function pointSegment(
  segment: THREE.Group,
  fromY: number,
  fromZ: number,
  toY: number,
  toZ: number
): void {
  _tmpDir.set(0, toY - fromY, toZ - fromZ);
  const len = _tmpDir.length();
  segment.position.set(0, (fromY + toY) * 0.5, (fromZ + toZ) * 0.5);
  segment.scale.y = Math.max(0.0001, len);
  if (len > 1e-5) {
    _tmpUnit.copy(_tmpDir).divideScalar(len);
    segment.quaternion.setFromUnitVectors(UP_Y, _tmpUnit);
  }
}

function pointSegment3D(
  segment: THREE.Object3D,
  fromX: number,
  fromY: number,
  fromZ: number,
  toX: number,
  toY: number,
  toZ: number
): void {
  _tmpDir.set(toX - fromX, toY - fromY, toZ - fromZ);
  const len = _tmpDir.length();
  segment.position.set(
    (fromX + toX) * 0.5,
    (fromY + toY) * 0.5,
    (fromZ + toZ) * 0.5
  );
  segment.scale.y = Math.max(0.0001, len);
  if (len > 1e-5) {
    _tmpUnit.copy(_tmpDir).divideScalar(len);
    segment.quaternion.setFromUnitVectors(UP_Y, _tmpUnit);
  }
}

export function buildCustomHumanCharacter(
  ctx: SharedAnimaBuilderContext,
  config: CharacterConfig,
  outlineList: THREE.Mesh[],
  initialOutline: boolean,
  castShadow: boolean
): {
  rigGroup: THREE.Group;
  update: (cues: readonly AnimaActionCue[], time: number) => void;
  wardrobe: WardrobeRigController;
  setHistoricalAction: (actionId: HistoricalAnimationId | null, timeSec: number) => void;
  setUrbanPerformance: (input: UrbanPerformanceInput | null, timeSec: number) => void;
  setFacialState: (state: UniversalFacialState | null) => void;
  getHeadWorldPosition: (out: THREE.Vector3) => THREE.Vector3;
  applyLocomotionFrame: (
    frame: HumanLocomotionFrame,
    options?: { applyRootTransform?: boolean; applyFacialLayer?: boolean }
  ) => void;
  getLocomotionProportions: () => HumanProportions;
} {
  const props: HumanBodyProportions = computeHumanProportions(config);
  const { body, face, hair, clothing, accessories } = config;
  const skin = body.skinColor;
  const hairCol = hair.color;
  const facialHairCol = face.facialHairColor;
  const torsoCol = clothing.torsoColor;
  const torsoAccent = clothing.torsoAccentColor;
  const legsCol = clothing.legsColor;
  const shoeCol = clothing.footwearColor;
  const shoeSoleCol =
    clothing.footwearStyle === 'tenis' ? '#f2eee7' : darkenHex(shoeCol, 0.58);
  const darkDetail = '#2a221f';

  const part = (params: CustomToonPartParams): THREE.Group => {
    const {
      shape = 'round',
      geometry = ctx.geometries[shape],
      at = [0, 0, 0],
      size,
      color,
      rotate,
      outline = false,
      castShadow: partShadow = castShadow,
      name,
    } = params;

    const group = new THREE.Group();
    if (name) group.name = name;
    group.position.set(at[0], at[1], at[2]);
    if (rotate) group.rotation.set(rotate[0], rotate[1], rotate[2]);

    const mesh = new THREE.Mesh(geometry, ctx.getToonMaterial(color));
    mesh.scale.set(size[0], size[1], size[2]);
    mesh.castShadow = partShadow;
    group.add(mesh);

    if (outline) {
      const shell = new THREE.Mesh(geometry, ctx.inkMaterial);
      shell.scale.set(
        size[0] + Math.min(0.01, size[0] * 0.11),
        size[1] + Math.min(0.01, size[1] * 0.11),
        size[2] + Math.min(0.01, size[2] * 0.11)
      );
      shell.visible = initialOutline;
      outlineList.push(shell);
      group.add(shell);
    }

    return group;
  };

  const rigGroup = new THREE.Group();
  rigGroup.name = `Rig personalizado ${config.name}`;

  const pelvis = new THREE.Group();
  pelvis.name = 'Pelvis';
  rigGroup.add(pelvis);

  // ── 1. PELVIS & LOWER WAIST ────────────────────────────────────────────────
  const pelvisH = Math.max(0.11, props.torsoH * 0.31);
  pelvis.add(
    part({
      shape: 'box',
      at: [0, pelvisH * 0.14, 0],
      size: [props.pelvisW, pelvisH, props.pelvisD],
      color: legsCol,
      outline: true,
      name: 'PelvisBase',
    })
  );

  // Waistband / belt hint for denim or casual pants
  if (clothing.legsStyle === 'mezclilla') {
    pelvis.add(
      part({
        shape: 'box',
        at: [0, pelvisH * 0.56, 0],
        size: [props.pelvisW * 1.03, pelvisH * 0.22, props.pelvisD * 1.04],
        color: darkenHex(legsCol, 0.72),
        outline: false,
      })
    );
  }

  // Skirt attached to pelvis (moves naturally with hip sway & sitting!)
  let skirtGroup: THREE.Group | null = null;
  if (clothing.legsStyle === 'falda') {
    skirtGroup = new THREE.Group();
    skirtGroup.name = 'Falda';
    const skirtLen = Math.min(props.legLength * 0.56, props.torsoH * 0.82);
    // Upper flare
    skirtGroup.add(
      part({
        shape: 'disk',
        at: [0, -skirtLen * 0.28, 0],
        size: [props.pelvisW * 1.18, skirtLen * 0.65, props.pelvisD * 1.24],
        color: legsCol,
        outline: true,
      })
    );
    // Lower wider flare
    skirtGroup.add(
      part({
        shape: 'disk',
        at: [0, -skirtLen * 0.62, 0],
        size: [props.pelvisW * 1.34, skirtLen * 0.55, props.pelvisD * 1.38],
        color: legsCol,
        outline: true,
      })
    );
    // Hem trim
    skirtGroup.add(
      part({
        shape: 'disk',
        at: [0, -skirtLen * 0.87, 0],
        size: [props.pelvisW * 1.36, 0.024, props.pelvisD * 1.4],
        color: darkenHex(legsCol, 0.84),
        outline: false,
      })
    );
    pelvis.add(skirtGroup);
  }

  // Record pelvis-only child count so all upper torso/arms/head built below reparent cleanly into Spine
  const pelvisOnlyChildCount = pelvis.children.length;

  // ── 2. TORSO & MODULAR UPPER WARDROBE (7 STYLES) ──────────────────────────
  const torsoMainColor = clothing.torsoStyle === 'chaqueta' ? torsoAccent : torsoCol;
  const torsoBaseY = props.torsoH * 0.48;
  const hoodieBoost = clothing.torsoStyle === 'sudadera' ? 1.08 : 1.0;

  // Lower torso / waist
  pelvis.add(
    part({
      shape: 'box',
      at: [0, props.torsoH * 0.34, 0],
      size: [
        props.waistW * hoodieBoost,
        props.torsoH * 0.56,
        props.torsoD * 0.96 * hoodieBoost,
      ],
      color: torsoMainColor,
      outline: true,
      name: 'TorsoLower',
    })
  );

  // Upper chest (honors build: muscular / robusta / delgada / media)
  pelvis.add(
    part({
      shape: 'box',
      at: [0, props.torsoH * 0.68, props.chestD * 0.04],
      size: [
        props.chestW * hoodieBoost,
        props.torsoH * 0.46,
        props.chestD * hoodieBoost,
      ],
      color: torsoMainColor,
      outline: true,
      name: 'TorsoChest',
    })
  );

  // Muscular pectoral/deltoid definition
  if (body.build === 'musculosa') {
    for (const side of [-1, 1]) {
      pelvis.add(
        part({
          shape: 'round',
          at: [side * props.chestW * 0.24, props.torsoH * 0.72, props.chestD * 0.42],
          size: [props.chestW * 0.42, props.torsoH * 0.24, props.chestD * 0.34],
          color: clothing.torsoStyle === 'chaqueta' ? torsoCol : torsoMainColor,
          outline: false,
        })
      );
    }
  }

  // Style-specific torso details (grouped so Vestidor garments cleanly hide overlapping native collars/hoods/flaps)
  const nativeTorsoDetails = new THREE.Group();
  nativeTorsoDetails.name = 'NativeTorsoDetails';
  pelvis.add(nativeTorsoDetails);

  if (clothing.torsoStyle === 'polo') {
    // Collar + front placket + 2 buttons
    nativeTorsoDetails.add(
      part({
        shape: 'box',
        at: [0, props.torsoH * 0.9, 0.008],
        size: [props.chestW * 0.54, props.torsoH * 0.11, props.chestD * 0.78],
        color: darkenHex(torsoCol, 0.85),
        outline: true,
      })
    );
    nativeTorsoDetails.add(
      part({
        shape: 'box',
        at: [0, props.torsoH * 0.74, props.chestD * 0.51],
        size: [props.chestW * 0.13, props.torsoH * 0.28, 0.018],
        color: torsoAccent,
        outline: false,
      })
    );
    for (const by of [0.8, 0.7]) {
      nativeTorsoDetails.add(
        part({
          shape: 'round',
          at: [0, props.torsoH * by, props.chestD * 0.54],
          size: [0.018, 0.018, 0.012],
          color: darkDetail,
          outline: false,
        })
      );
    }
  } else if (clothing.torsoStyle === 'camisa') {
    // Crisp shirt collar + full button placket + chest pocket
    for (const side of [-1, 1]) {
      nativeTorsoDetails.add(
        part({
          shape: 'box',
          at: [side * props.chestW * 0.14, props.torsoH * 0.9, props.chestD * 0.32],
          size: [props.chestW * 0.22, props.torsoH * 0.12, 0.04],
          color: lightenHex(torsoCol, 0.14),
          rotate: [0.15, side * -0.25, side * -0.28],
          outline: true,
        })
      );
    }
    nativeTorsoDetails.add(
      part({
        shape: 'box',
        at: [0, props.torsoH * 0.49, props.chestD * 0.51],
        size: [props.chestW * 0.11, props.torsoH * 0.78, 0.016],
        color: lightenHex(torsoCol, 0.12),
        outline: false,
      })
    );
    for (const by of [0.76, 0.62, 0.48, 0.34]) {
      nativeTorsoDetails.add(
        part({
          shape: 'round',
          at: [0, props.torsoH * by, props.chestD * 0.54],
          size: [0.016, 0.016, 0.01],
          color: torsoAccent,
          outline: false,
        })
      );
    }
    // Pocket
    nativeTorsoDetails.add(
      part({
        shape: 'box',
        at: [props.chestW * 0.24, props.torsoH * 0.66, props.chestD * 0.51],
        size: [props.chestW * 0.22, props.torsoH * 0.17, 0.015],
        color: darkenHex(torsoCol, 0.9),
        outline: false,
      })
    );
  } else if (clothing.torsoStyle === 'sudadera') {
    // Hood resting behind neck + front kangaroo pocket + drawstrings
    nativeTorsoDetails.add(
      part({
        shape: 'round',
        at: [0, props.torsoH * 0.89, -props.chestD * 0.46],
        size: [props.chestW * 0.72, props.torsoH * 0.34, props.chestD * 0.68],
        color: darkenHex(torsoCol, 0.9),
        outline: true,
      })
    );
    nativeTorsoDetails.add(
      part({
        shape: 'box',
        at: [0, props.torsoH * 0.27, props.chestD * 0.52],
        size: [props.waistW * 0.68, props.torsoH * 0.24, 0.036],
        color: darkenHex(torsoCol, 0.88),
        outline: true,
      })
    );
    for (const side of [-1, 1]) {
      nativeTorsoDetails.add(
        part({
          shape: 'plank',
          at: [side * props.chestW * 0.08, props.torsoH * 0.73, props.chestD * 0.56],
          size: [0.014, props.torsoH * 0.22, 0.012],
          color: torsoAccent,
          outline: false,
        })
      );
    }
  } else if (clothing.torsoStyle === 'chaqueta') {
    // Open jacket left/right side panels + lapels + back shell over inner accent shirt
    const panelW = props.chestW * 0.39;
    for (const side of [-1, 1]) {
      nativeTorsoDetails.add(
        part({
          shape: 'box',
          at: [side * (props.chestW * 0.32), torsoBaseY + 0.01, props.chestD * 0.12],
          size: [panelW, props.torsoH * 0.92, props.chestD * 0.94],
          color: torsoCol,
          outline: true,
        })
      );
      // Lapel
      nativeTorsoDetails.add(
        part({
          shape: 'box',
          at: [side * (props.chestW * 0.16), props.torsoH * 0.78, props.chestD * 0.53],
          size: [props.chestW * 0.15, props.torsoH * 0.28, 0.025],
          color: darkenHex(torsoCol, 0.86),
          rotate: [0, 0, side * 0.2],
          outline: false,
        })
      );
    }
    // Back jacket coverage
    nativeTorsoDetails.add(
      part({
        shape: 'box',
        at: [0, torsoBaseY + 0.01, -props.chestD * 0.22],
        size: [props.chestW * 1.04, props.torsoH * 0.92, props.chestD * 0.64],
        color: torsoCol,
        outline: true,
      })
    );
  } else if (clothing.torsoStyle === 'blusa') {
    // Soft scoop collar trim + flared lower hem peplum
    nativeTorsoDetails.add(
      part({
        shape: 'disk',
        at: [0, props.torsoH * 0.14, 0],
        size: [props.waistW * 1.18, props.torsoH * 0.22, props.torsoD * 1.16],
        color: torsoCol,
        outline: true,
      })
    );
    nativeTorsoDetails.add(
      part({
        shape: 'ring',
        at: [0, props.torsoH * 0.88, props.chestD * 0.18],
        size: [props.chestW * 0.56, props.chestW * 0.44, 0.08],
        color: torsoAccent,
        rotate: [Math.PI * 0.45, 0, 0],
        outline: false,
      })
    );
  } else {
    // Camiseta / Manga larga crew neck trim
    nativeTorsoDetails.add(
      part({
        shape: 'disk',
        at: [0, props.torsoH * 0.89, 0.006],
        size: [props.chestW * 0.44, 0.032, props.chestD * 0.54],
        color: darkenHex(torsoCol, 0.88),
        outline: false,
      })
    );
  }

  // Neck
  pelvis.add(
    part({
      shape: 'disk',
      at: [0, props.torsoH + props.neckH * 0.2, 0.008],
      size: [props.headW * 0.38, props.neckH * 1.45, props.headD * 0.38],
      color: skin,
      outline: false,
      name: 'Neck',
    })
  );

  // Accessory: Scarf (Bufanda) wrapped around neck + draped front tail
  let nativeScarfGroup: THREE.Group | null = null;
  if (accessories.scarf) {
    nativeScarfGroup = new THREE.Group();
    nativeScarfGroup.name = 'NativeScarf';
    nativeScarfGroup.add(
      part({
        shape: 'ring',
        at: [0, props.torsoH * 0.96, 0.008],
        size: [props.headW * 0.96, props.headD * 0.96, props.neckH * 2.2],
        color: accessories.scarfColor,
        rotate: [Math.PI / 2, 0, 0],
        outline: true,
        name: 'ScarfWrap',
      })
    );
    nativeScarfGroup.add(
      part({
        shape: 'box',
        at: [props.chestW * 0.16, props.torsoH * 0.72, props.chestD * 0.54],
        size: [props.chestW * 0.24, props.torsoH * 0.42, 0.036],
        color: accessories.scarfColor,
        rotate: [0.08, 0, -0.06],
        outline: true,
        name: 'ScarfTail',
      })
    );
    pelvis.add(nativeScarfGroup);
  }

  // ── 3. ARMS, SLEEVES, HANDS & WATCH ────────────────────────────────────────
  const hasLongSleeves =
    clothing.torsoStyle === 'manga_larga' ||
    clothing.torsoStyle === 'camisa' ||
    clothing.torsoStyle === 'sudadera' ||
    clothing.torsoStyle === 'chaqueta';
  const sleeveColor = torsoCol;
  const shoulderLocalY = props.torsoH * 0.85;

  const arms: THREE.Group[] = [];
  const forearms: THREE.Group[] = [];
  const hands: THREE.Group[] = [];
  const nativeShoulderCaps: THREE.Object3D[] = [];
  for (const side of [-1, 1]) {
    const arm = new THREE.Group();
    arm.name = side < 0 ? 'LeftArm' : 'RightArm';
    arm.position.set(side * props.shoulderHalfW, shoulderLocalY, 0);

    // Shoulder cap (smooth joint transition, hidden when Vestidor covers torso sleeves)
    const shoulderCap = part({
      shape: 'round',
      at: [0, 0, 0],
      size: [
        props.armThickness * (clothing.torsoStyle === 'blusa' ? 1.38 : 1.24),
        props.armThickness * 1.18,
        props.armThickness * 1.22,
      ],
      color: sleeveColor,
      outline: true,
    });
    arm.add(shoulderCap);
    nativeShoulderCaps.push(shoulderCap);

    if (hasLongSleeves) {
      arm.add(
        part({
          shape: 'box',
          at: [0, -props.upperArmLen * 0.5, 0],
          size: [
            props.armThickness * (clothing.torsoStyle === 'sudadera' || clothing.torsoStyle === 'chaqueta' ? 1.14 : 1.04),
            props.upperArmLen * 1.04,
            props.armThickness * 1.06,
          ],
          color: sleeveColor,
          outline: true,
        })
      );
    } else {
      // Short sleeve top half + bare skin lower upper arm
      const sleeveLen = props.upperArmLen * 0.54;
      arm.add(
        part({
          shape: 'box',
          at: [0, -sleeveLen * 0.5, 0],
          size: [props.armThickness * 1.12, sleeveLen, props.armThickness * 1.12],
          color: sleeveColor,
          outline: true,
        })
      );
      arm.add(
        part({
          shape: 'box',
          at: [0, -props.upperArmLen * 0.72, 0],
          size: [props.armThickness * 0.88, props.upperArmLen * 0.56, props.armThickness * 0.88],
          color: skin,
          outline: true,
        })
      );
    }

    const forearm = new THREE.Group();
    forearm.name = side < 0 ? 'LeftForearm' : 'RightForearm';
    forearm.position.set(0, -props.upperArmLen, 0);

    if (hasLongSleeves) {
      forearm.add(
        part({
          shape: 'box',
          at: [0, -props.forearmLen * 0.46, 0],
          size: [props.armThickness * 0.96, props.forearmLen * 0.92, props.armThickness * 0.96],
          color: sleeveColor,
          outline: true,
        })
      );
      // Shirt cuff trim
      if (clothing.torsoStyle === 'camisa' || clothing.torsoStyle === 'sudadera') {
        forearm.add(
          part({
            shape: 'box',
            at: [0, -props.forearmLen * 0.88, 0],
            size: [props.armThickness * 1.02, props.forearmLen * 0.14, props.armThickness * 1.02],
            color: clothing.torsoStyle === 'camisa' ? lightenHex(sleeveColor, 0.15) : darkenHex(sleeveColor, 0.86),
            outline: false,
          })
        );
      }
    } else {
      forearm.add(
        part({
          shape: 'box',
          at: [0, -props.forearmLen * 0.46, 0],
          size: [props.armThickness * 0.84, props.forearmLen * 0.94, props.armThickness * 0.84],
          color: skin,
          outline: true,
        })
      );
    }

    // Accessory: Watch (Reloj) on left wrist (moves with forearm during wave/point/walk!)
    if (accessories.watch && side === -1) {
      const wristY = -props.forearmLen * 0.82;
      forearm.add(
        part({
          shape: 'disk',
          at: [0, wristY, 0],
          size: [props.armThickness * 1.12, 0.028, props.armThickness * 1.12],
          color: accessories.watchColor,
          outline: true,
          name: 'WristWatchBand',
        })
      );
      forearm.add(
        part({
          shape: 'disk',
          at: [-props.armThickness * 0.48, wristY, 0.012],
          size: [0.036, 0.018, 0.036],
          color: '#f5f3ef',
          rotate: [0, 0, Math.PI / 2],
          outline: true,
          name: 'WristWatchDial',
        })
      );
    }

    // Hand + dedicated skeletal anchor for gloves & held tools
    const handGroup = new THREE.Group();
    handGroup.name = side < 0 ? 'LeftHandAnchor' : 'RightHandAnchor';
    handGroup.position.set(0, -props.forearmLen * 0.98, 0);
    handGroup.add(
      part({
        shape: 'round',
        at: [0, 0, 0],
        size: [props.handRadius * 1.15, props.handRadius * 1.25, props.handRadius * 1.08],
        color: skin,
        outline: true,
        name: side < 0 ? 'LeftHand' : 'RightHand',
      })
    );
    forearm.add(handGroup);

    arm.add(forearm);
    pelvis.add(arm);
    arms.push(arm);
    forearms.push(forearm);
    hands.push(handGroup);
  }

  // ── 4. HEAD, FACE EDITOR, 9 HAIR STYLES & HEAD ACCESSORIES ────────────────
  const head = new THREE.Group();
  head.name = 'Head';
  const headLocalY = props.headY - props.hipY;
  head.position.set(0, headLocalY, 0.01);
  pelvis.add(head);

  // Face shape scaling
  let headShape: SharedToonShape = 'round';
  let shapeSX = 1.0;
  let shapeSY = 1.0;
  let shapeSZ = 1.0;
  switch (face.faceShape) {
    case 'redondo':
      shapeSX = 1.08;
      shapeSY = 0.96;
      shapeSZ = 1.04;
      break;
    case 'cuadrado':
      headShape = 'box';
      shapeSX = 0.95;
      shapeSY = 0.96;
      shapeSZ = 0.92;
      break;
    case 'alargado':
      shapeSX = 0.91;
      shapeSY = 1.08;
      shapeSZ = 0.96;
      break;
    case 'ovalado':
    default:
      break;
  }

  const effHeadW = props.headW * shapeSX;
  const effHeadH = props.headH * shapeSY;
  const effHeadD = props.headD * shapeSZ;
  const faceFrontZ = effHeadD * (headShape === 'box' ? 0.49 : 0.465);

  // Cranium
  head.add(
    part({
      shape: headShape,
      at: [0, 0.01, 0],
      size: [effHeadW, effHeadH, effHeadD],
      color: skin,
      outline: true,
      name: 'Cranium',
    })
  );

  // Sculpted jawline blended cleanly into the cranium (no sagging double-chin)
  const jawW = effHeadW * 0.60 * face.jawWidth;
  head.add(
    part({
      shape: face.faceShape === 'cuadrado' ? 'box' : 'round',
      at: [0, -effHeadH * 0.22, effHeadD * 0.01],
      size: [jawW, effHeadH * 0.36, effHeadD * 0.64],
      color: skin,
      outline: false,
      name: 'Jaw',
    })
  );

  // Ears
  for (const side of [-1, 1]) {
    head.add(
      part({
        shape: 'round',
        at: [side * effHeadW * 0.48, -effHeadH * 0.03, -effHeadD * 0.02],
        size: [effHeadW * 0.14, effHeadH * 0.24, effHeadD * 0.16],
        color: skin,
        outline: true,
      })
    );
  }

  // Nose
  const noseScale = face.noseSize;
  head.add(
    part({
      shape: 'round',
      at: [0, -effHeadH * 0.045, faceFrontZ + 0.014 * noseScale],
      size: [
        effHeadW * 0.125 * noseScale,
        effHeadH * 0.135 * noseScale,
        effHeadD * 0.145 * noseScale,
      ],
      color: darkenHex(skin, 0.92),
      outline: false,
      name: 'Nose',
    })
  );

  // Articulated 3D universal facial rig (eyeballs, upper/lower eyelids, independent brows, cheeks, jaw, lips, teeth, tongue)
  const browColor = darkenHex(hairCol, 0.85);
  const mouthW = effHeadW * 0.24 * face.mouthSize;
  const faceRig = buildAnimaArticulatedFaceRig(head, {
    headW: effHeadW,
    headH: effHeadH,
    headD: effHeadD,
    faceFrontZ,
    skinColor: skin,
    lipColor: '#75433e',
    scleraColor: '#faf7f2',
    eyeColor: face.eyeColor,
    browColor,
    eyebrowShape: face.eyebrowShape === 'recta' ? 'natural' : face.eyebrowShape,
    eyeSize: face.eyeSize,
    eyeSpacing: face.eyeSpacing,
    mouthSize: face.mouthSize,
    jawWidth: face.jawWidth,
    faceShape: face.faceShape,
    eyeYOffset: effHeadH * 0.055,
    mouthYOffset: -effHeadH * 0.205,
    isChild: config.body.template === 'nino' || config.body.template === 'nina',
    isOlder: config.body.template === 'adulto_mayor',
    isStylizedBuiltIn: false,
    getToonMaterial: (color: string) => ctx.getToonMaterial(color),
    castShadow,
  });

  let activeFacialState: UniversalFacialState | null = null;
  const idleFaceState = createNeutralUniversalFacialState();
  idleFaceState.smileL = 0.14;
  idleFaceState.smileR = 0.14;

  // Mustache (3 options) rigidly anchored to upperLipRig so it follows speech naturally
  const upperLipPos = faceRig.metrics.upperLipPos;
  if (face.mustacheStyle === 'clasico') {
    faceRig.mustacheAnchor.add(
      part({
        shape: 'box',
        at: [0, -effHeadH * 0.145 - upperLipPos[1], faceFrontZ + 0.014 - upperLipPos[2]],
        size: [mouthW * 1.42, 0.026, 0.022],
        color: facialHairCol,
        outline: false,
        name: 'MustacheClassic',
      })
    );
  } else if (face.mustacheStyle === 'fino') {
    faceRig.mustacheAnchor.add(
      part({
        shape: 'box',
        at: [0, -effHeadH * 0.148 - upperLipPos[1], faceFrontZ + 0.013 - upperLipPos[2]],
        size: [mouthW * 1.25, 0.013, 0.016],
        color: facialHairCol,
        outline: false,
        name: 'MustacheThin',
      })
    );
  }

  // Beard (4 options): chin beard anchored inside jawPivot so jaw opening moves beard seamlessly!
  const jawPos = faceRig.jawPivot.position;
  if (face.beardStyle === 'corta') {
    faceRig.beardAnchor.add(
      part({
        shape: 'round',
        at: [0, -effHeadH * 0.31 - jawPos.y, effHeadD * 0.16 - jawPos.z],
        size: [jawW * 1.06, effHeadH * 0.32, effHeadD * 0.72],
        color: facialHairCol,
        outline: true,
        name: 'BeardShort',
      })
    );
  } else if (face.beardStyle === 'completa') {
    faceRig.beardAnchor.add(
      part({
        shape: 'round',
        at: [0, -effHeadH * 0.33 - jawPos.y, effHeadD * 0.19 - jawPos.z],
        size: [jawW * 1.18, effHeadH * 0.44, effHeadD * 0.8],
        color: facialHairCol,
        outline: true,
        name: 'BeardFull',
      })
    );
    // Sideburn cheeks stay anchored on cranium
    for (const side of [-1, 1]) {
      head.add(
        part({
          shape: 'box',
          at: [side * effHeadW * 0.4, -effHeadH * 0.14, effHeadD * 0.12],
          size: [effHeadW * 0.14, effHeadH * 0.28, effHeadD * 0.38],
          color: facialHairCol,
          outline: false,
        })
      );
    }
  } else if (face.beardStyle === 'candado') {
    faceRig.beardAnchor.add(
      part({
        shape: 'round',
        at: [0, -effHeadH * 0.34 - jawPos.y, faceFrontZ - 0.015 - jawPos.z],
        size: [mouthW * 1.32, effHeadH * 0.24, effHeadD * 0.24],
        color: facialHairCol,
        outline: true,
        name: 'BeardGoatee',
      })
    );
  }

  // ── 5. MODULAR 3D HAIR SYSTEM (9 INTERCHANGEABLE STYLES) ──────────────────
  const hairGroup = new THREE.Group();
  hairGroup.name = `Hair_${hair.style}`;
  head.add(hairGroup);

  const hw = effHeadW;
  const hh = effHeadH;
  const hd = effHeadD;

  switch (hair.style) {
    case 'calvo':
      break;

    case 'corto':
      hairGroup.add(
        part({
          shape: headShape === 'box' ? 'box' : 'round',
          at: [0, hh * 0.2, -hd * 0.06],
          size: [hw * 1.07, hh * 0.72, hd * 1.06],
          color: hairCol,
          outline: true,
        })
      );
      hairGroup.add(
        part({
          shape: 'box',
          at: [0, hh * 0.36, hd * 0.24],
          size: [hw * 0.72, hh * 0.22, hd * 0.42],
          color: hairCol,
          rotate: [-0.22, 0, 0],
          outline: true,
        })
      );
      break;

    case 'lateral':
      hairGroup.add(
        part({
          shape: 'round',
          at: [0, hh * 0.2, -hd * 0.06],
          size: [hw * 1.08, hh * 0.76, hd * 1.07],
          color: hairCol,
          outline: true,
        })
      );
      // Swept side-part fringe
      hairGroup.add(
        part({
          shape: 'round',
          at: [hw * 0.14, hh * 0.34, hd * 0.24],
          size: [hw * 0.88, hh * 0.32, hd * 0.56],
          color: hairCol,
          rotate: [-0.14, 0.18, -0.24],
          outline: true,
        })
      );
      hairGroup.add(
        part({
          shape: 'box',
          at: [-hw * 0.38, hh * 0.12, hd * 0.16],
          size: [hw * 0.22, hh * 0.32, hd * 0.42],
          color: hairCol,
          outline: true,
        })
      );
      break;

    case 'medio':
      hairGroup.add(
        part({
          shape: 'round',
          at: [0, hh * 0.18, -hd * 0.08],
          size: [hw * 1.14, hh * 0.86, hd * 1.14],
          color: hairCol,
          outline: true,
        })
      );
      // Ear-length framing curtains + nape curtain
      for (const side of [-1, 1]) {
        hairGroup.add(
          part({
            shape: 'box',
            at: [side * hw * 0.47, -hh * 0.1, -hd * 0.04],
            size: [hw * 0.24, hh * 0.62, hd * 0.66],
            color: hairCol,
            rotate: [0, 0, side * -0.08],
            outline: true,
          })
        );
      }
      hairGroup.add(
        part({
          shape: 'box',
          at: [0, -hh * 0.16, -hd * 0.42],
          size: [hw * 0.96, hh * 0.58, hd * 0.36],
          color: hairCol,
          outline: true,
        })
      );
      break;

    case 'largo_lacio': {
      // Scale Elena's sculpted hair meshes cleanly to any head dimension!
      const sx = hw / 0.227;
      const sy = hh / 0.254;
      const sz = hd / 0.21;
      for (const [key, geom] of [
        ['crown', ctx.elenaHair.crown],
        ['back', ctx.elenaHair.back],
        ['swept', ctx.elenaHair.swept],
        ['tucked', ctx.elenaHair.tucked],
      ] as const) {
        hairGroup.add(
          part({
            geometry: geom,
            at: [0, 0.01, 0],
            size: [sx, sy, sz],
            color: hairCol,
            outline: true,
            name: `HairLongStraight_${key}`,
          })
        );
      }
      break;
    }

    case 'largo_ondulado':
      hairGroup.add(
        part({
          shape: 'round',
          at: [0, hh * 0.19, -hd * 0.08],
          size: [hw * 1.16, hh * 0.86, hd * 1.15],
          color: hairCol,
          outline: true,
        })
      );
      // 3 wavy cascading tiers down the back
      for (let t = 0; t < 3; t++) {
        hairGroup.add(
          part({
            shape: 'round',
            at: [
              (t % 2 === 0 ? 1 : -1) * hw * 0.06,
              -hh * (0.24 + t * 0.38),
              -hd * (0.44 + t * 0.07),
            ],
            size: [hw * (1.12 - t * 0.08), hh * 0.52, hd * (0.52 - t * 0.05)],
            color: hairCol,
            outline: true,
          })
        );
      }
      // Wavy front-side framing locks
      for (const side of [-1, 1]) {
        hairGroup.add(
          part({
            shape: 'round',
            at: [side * hw * 0.5, -hh * 0.16, hd * 0.05],
            size: [hw * 0.28, hh * 0.72, hd * 0.44],
            color: hairCol,
            rotate: [0.1, 0, side * -0.1],
            outline: true,
          })
        );
        hairGroup.add(
          part({
            shape: 'round',
            at: [side * hw * 0.48, -hh * 0.62, hd * 0.14],
            size: [hw * 0.25, hh * 0.56, hd * 0.36],
            color: hairCol,
            rotate: [-0.08, 0, side * 0.08],
            outline: true,
          })
        );
      }
      break;

    case 'rizado': {
      hairGroup.add(
        part({
          shape: 'round',
          at: [0, hh * 0.2, -hd * 0.06],
          size: [hw * 1.18, hh * 0.86, hd * 1.16],
          color: hairCol,
          outline: true,
        })
      );
      const curlOffsets: readonly [number, number, number, number][] = [
        [0, 0.52, 0.06, 0.44],
        [-0.36, 0.44, 0.14, 0.4],
        [0.36, 0.44, 0.14, 0.4],
        [-0.52, 0.2, -0.02, 0.42],
        [0.52, 0.2, -0.02, 0.42],
        [-0.48, -0.08, -0.18, 0.4],
        [0.48, -0.08, -0.18, 0.4],
        [-0.26, 0.34, -0.38, 0.44],
        [0.26, 0.34, -0.38, 0.44],
        [0, 0.08, -0.5, 0.48],
        [0, -0.2, -0.44, 0.44],
      ];
      for (const [cx, cy, cz, cr] of curlOffsets) {
        hairGroup.add(
          part({
            shape: 'leafy',
            at: [cx * hw, cy * hh, cz * hd],
            size: [hw * cr, hh * cr * 0.94, hd * cr],
            color: hairCol,
            outline: true,
          })
        );
      }
      break;
    }

    case 'coleta':
      hairGroup.add(
        part({
          shape: 'round',
          at: [0, hh * 0.17, -hd * 0.06],
          size: [hw * 1.07, hh * 0.8, hd * 1.07],
          color: hairCol,
          outline: true,
        })
      );
      // Hair tie
      hairGroup.add(
        part({
          shape: 'ring',
          at: [0, hh * 0.14, -hd * 0.56],
          size: [hw * 0.34, hw * 0.34, 0.04],
          color: torsoCol,
          rotate: [0.3, 0, 0],
          outline: false,
        })
      );
      // Flowing ponytail
      hairGroup.add(
        part({
          shape: 'round',
          at: [0, -hh * 0.08, -hd * 0.72],
          size: [hw * 0.46, hh * 0.66, hd * 0.46],
          color: hairCol,
          rotate: [0.32, 0, 0],
          outline: true,
        })
      );
      hairGroup.add(
        part({
          shape: 'round',
          at: [0, -hh * 0.56, -hd * 0.82],
          size: [hw * 0.38, hh * 0.64, hd * 0.38],
          color: hairCol,
          rotate: [0.12, 0, 0],
          outline: true,
        })
      );
      break;

    case 'mono':
      hairGroup.add(
        part({
          shape: 'round',
          at: [0, hh * 0.17, -hd * 0.06],
          size: [hw * 1.08, hh * 0.82, hd * 1.08],
          color: hairCol,
          outline: true,
        })
      );
      // Hair tie + high sculpted bun
      hairGroup.add(
        part({
          shape: 'ring',
          at: [0, hh * 0.36, -hd * 0.46],
          size: [hw * 0.42, hw * 0.42, 0.04],
          color: torsoCol,
          rotate: [0.75, 0, 0],
          outline: false,
        })
      );
      hairGroup.add(
        part({
          shape: 'round',
          at: [0, hh * 0.44, -hd * 0.54],
          size: [hw * 0.56, hh * 0.48, hd * 0.54],
          color: hairCol,
          outline: true,
        })
      );
      break;
  }

  // ── 6. HEAD ACCESSORIES (LENTES, GORRA, SOMBRERO) ──────────────────────────
  if (accessories.glasses) {
    const eyeX = effHeadW * 0.24 * face.eyeSpacing;
    const eyeY = effHeadH * 0.055;
    const eyeBaseR = Math.max(0.014, effHeadW * 0.088 * face.eyeSize);
    const lensR = eyeBaseR * 1.68;
    const frameZ = faceFrontZ + 0.022;
    for (const side of [-1, 1]) {
      head.add(
        part({
          shape: 'ring',
          at: [side * eyeX, eyeY, frameZ],
          size: [lensR, lensR * 0.88, 0.02],
          color: accessories.glassesColor,
          outline: false,
          name: side < 0 ? 'GlassesLeft' : 'GlassesRight',
        })
      );
      // Temple arm to ear
      head.add(
        part({
          shape: 'plank',
          at: [side * (effHeadW * 0.47), eyeY, effHeadD * 0.24],
          size: [0.01, 0.011, effHeadD * 0.56],
          color: accessories.glassesColor,
          outline: false,
        })
      );
    }
    // Bridge
    head.add(
      part({
        shape: 'plank',
        at: [0, eyeY + 0.004, frameZ],
        size: [Math.max(0.02, eyeX * 2 - lensR * 0.65), 0.01, 0.01],
        color: accessories.glassesColor,
        outline: false,
      })
    );
  }

  if (accessories.cap) {
    head.add(
      part({
        shape: 'round',
        at: [0, hh * 0.34, -hd * 0.02],
        size: [hw * 1.15, hh * 0.56, hd * 1.15],
        color: accessories.capColor,
        outline: true,
        name: 'CapDome',
      })
    );
    // Front visor
    head.add(
      part({
        shape: 'box',
        at: [0, hh * 0.27, hd * 0.56],
        size: [hw * 0.94, 0.024, hd * 0.58],
        color: darkenHex(accessories.capColor, 0.86),
        rotate: [0.12, 0, 0],
        outline: true,
        name: 'CapVisor',
      })
    );
    // Top button
    head.add(
      part({
        shape: 'round',
        at: [0, hh * 0.62, -hd * 0.02],
        size: [0.026, 0.016, 0.026],
        color: lightenHex(accessories.capColor, 0.2),
        outline: false,
      })
    );
  }

  if (accessories.hat) {
    // Wide brim hat (Sombrero)
    head.add(
      part({
        shape: 'disk',
        at: [0, hh * 0.36, 0],
        size: [hw * 1.95, 0.024, hd * 1.95],
        color: accessories.hatColor,
        outline: true,
        name: 'HatBrim',
      })
    );
    head.add(
      part({
        shape: 'disk',
        at: [0, hh * 0.57, 0],
        size: [hw * 1.08, hh * 0.46, hd * 1.08],
        color: accessories.hatColor,
        outline: true,
        name: 'HatCrown',
      })
    );
    head.add(
      part({
        shape: 'disk',
        at: [0, hh * 0.42, 0],
        size: [hw * 1.12, hh * 0.1, hd * 1.12],
        color: darkenHex(accessories.hatColor, 0.58),
        outline: false,
        name: 'HatBand',
      })
    );
  }

  // ── 7. ARTICULATED 2-SEGMENT LEGS & 4 FOOTWEAR STYLES ─────────────────────
  const legCols: THREE.Group[] = [];
  const upperLegs: THREE.Group[] = [];
  const lowerLegs: THREE.Group[] = [];
  const feet: THREE.Group[] = [];

  const isBareLowerLeg =
    clothing.legsStyle === 'pantalon_corto' || clothing.legsStyle === 'falda';
  const isBareUpperLeg = clothing.legsStyle === 'falda';
  const isBoots = clothing.footwearStyle === 'botas';
  const footLen = Math.max(0.145, props.totalHeight * 0.145);
  const footW = Math.max(0.08, props.shinW * 1.12);

  for (const side of [-1, 1]) {
    const col = new THREE.Group();
    col.position.x = side * props.legColX;
    rigGroup.add(col);

    // Upper leg (normalized length 1 so pointSegment scales Y cleanly)
    const up = new THREE.Group();
    if (clothing.legsStyle === 'pantalon_corto') {
      // Upper 68% shorts, lower 32% bare skin thigh
      up.add(
        part({
          shape: 'box',
          at: [0, 0.16, 0],
          size: [props.thighW * 1.06, 0.72, props.thighW * 1.08],
          color: legsCol,
          outline: true,
        })
      );
      up.add(
        part({
          shape: 'box',
          at: [0, -0.34, 0],
          size: [props.thighW * 0.88, 0.36, props.thighW * 0.88],
          color: skin,
          outline: true,
        })
      );
    } else {
      up.add(
        part({
          shape: 'box',
          size: [props.thighW, 1.04, props.thighW * 1.02],
          color: isBareUpperLeg ? skin : legsCol,
          outline: true,
        })
      );
    }
    col.add(up);

    // Lower leg
    const lo = new THREE.Group();
    if (isBoots) {
      // Upper shin (pants or skin) + lower 46% boot shaft!
      lo.add(
        part({
          shape: 'box',
          at: [0, 0.24, 0],
          size: [props.shinW, 0.58, props.shinW * 1.02],
          color: isBareLowerLeg ? skin : legsCol,
          outline: true,
        })
      );
      lo.add(
        part({
          shape: 'box',
          at: [0, -0.25, 0],
          size: [props.shinW * 1.16, 0.54, props.shinW * 1.18],
          color: shoeCol,
          outline: true,
        })
      );
    } else {
      lo.add(
        part({
          shape: 'box',
          size: [props.shinW, 1.04, props.shinW * 1.02],
          color: isBareLowerLeg ? skin : legsCol,
          outline: true,
        })
      );
      if (clothing.legsStyle === 'mezclilla') {
        // Folded denim cuff
        lo.add(
          part({
            shape: 'box',
            at: [0, -0.44, 0],
            size: [props.shinW * 1.1, 0.14, props.shinW * 1.1],
            color: lightenHex(legsCol, 0.16),
            outline: false,
          })
        );
      }
    }
    col.add(lo);

    // Footwear (sole bottom strictly at -props.footHalfH in local foot space!)
    const foot = new THREE.Group();
    foot.name = side < 0 ? 'LeftFoot' : 'RightFoot';
    const soleH = props.footHeight * 0.28;
    const upperH = props.footHeight - soleH;

    if (clothing.footwearStyle === 'sandalias') {
      // Slim sandal sole + bare skin foot + 2 straps
      foot.add(
        part({
          shape: 'box',
          at: [0, -props.footHalfH + soleH * 0.5, footLen * 0.2],
          size: [footW * 1.02, soleH, footLen],
          color: shoeCol,
          outline: true,
        })
      );
      foot.add(
        part({
          shape: 'box',
          at: [0, -props.footHalfH + soleH + upperH * 0.45, footLen * 0.18],
          size: [footW * 0.88, upperH * 0.9, footLen * 0.88],
          color: skin,
          outline: true,
        })
      );
      foot.add(
        part({
          shape: 'box',
          at: [0, -props.footHalfH + soleH + upperH * 0.62, footLen * 0.34],
          size: [footW * 0.98, 0.018, 0.032],
          color: shoeCol,
          outline: false,
        })
      );
    } else if (clothing.footwearStyle === 'tenis') {
      // Crisp sneaker sole + sporty upper + toe bumper
      foot.add(
        part({
          shape: 'box',
          at: [0, -props.footHalfH + soleH * 0.5, footLen * 0.2],
          size: [footW * 1.06, soleH, footLen * 1.02],
          color: shoeSoleCol,
          outline: true,
        })
      );
      foot.add(
        part({
          shape: 'box',
          at: [0, -props.footHalfH + soleH + upperH * 0.5, footLen * 0.18],
          size: [footW, upperH, footLen * 0.94],
          color: shoeCol,
          outline: true,
        })
      );
      foot.add(
        part({
          shape: 'box',
          at: [0, -props.footHalfH + soleH + upperH * 0.34, footLen * 0.56],
          size: [footW * 0.96, upperH * 0.55, footLen * 0.22],
          color: shoeSoleCol,
          outline: false,
        })
      );
    } else if (clothing.footwearStyle === 'botas') {
      // Heavy lug sole + sturdy boot vamp
      foot.add(
        part({
          shape: 'box',
          at: [0, -props.footHalfH + soleH * 0.5, footLen * 0.2],
          size: [footW * 1.12, soleH, footLen * 1.06],
          color: shoeSoleCol,
          outline: true,
        })
      );
      foot.add(
        part({
          shape: 'box',
          at: [0, -props.footHalfH + soleH + upperH * 0.5, footLen * 0.18],
          size: [footW * 1.08, upperH, footLen * 0.98],
          color: shoeCol,
          outline: true,
        })
      );
    } else {
      // Zapatos (clean dress shoe)
      foot.add(
        part({
          shape: 'box',
          at: [0, -props.footHalfH + soleH * 0.45, footLen * 0.2],
          size: [footW * 0.98, soleH * 0.9, footLen],
          color: shoeSoleCol,
          outline: false,
        })
      );
      foot.add(
        part({
          shape: 'box',
          at: [0, -props.footHalfH + soleH * 0.8 + upperH * 0.52, footLen * 0.19],
          size: [footW * 0.96, upperH * 0.96, footLen * 0.98],
          color: shoeCol,
          outline: true,
        })
      );
    }

    col.add(foot);
    legCols.push(col);
    upperLegs.push(up);
    lowerLegs.push(lo);
    feet.push(foot);
  }

  // Split upper torso/arms/head into articulated Spine pivot inside Pelvis
  // (zero resting coordinate shift; enables full pelvic vs thoracic counter-rotation!)
  const spine = new THREE.Group();
  spine.name = 'Spine';
  const spinePivotY = pelvisH * 0.52;
  spine.position.set(0, spinePivotY, 0);
  const spineBody = new THREE.Group();
  spineBody.name = 'SpineBodyOffset';
  spineBody.position.set(0, -spinePivotY, 0);
  spine.add(spineBody);

  const upperChildren = pelvis.children.slice(pelvisOnlyChildCount);
  for (const childObj of upperChildren) {
    spineBody.add(childObj);
  }
  pelvis.add(spine);

  const legTotal = Math.max(0.28, props.hipY - props.footHalfH);
  const locoProps: HumanProportions = {
    heightMeters: props.totalHeight,
    hipY: props.hipY,
    hipHalfWidth: props.legColX,
    thighLength: legTotal * 0.505,
    shinLength: legTotal * 0.495,
    footHeight: props.footHalfH,
    footLength: Math.max(0.14, props.totalHeight * 0.132),
    shoulderHalfWidth: props.shoulderHalfW,
    armLength: props.upperArmLen + props.forearmLen,
    ageGroup: props.isChildScale ? 'child' : props.isOlderPosture ? 'elder' : 'adult',
    seedOffset: computeCharacterSeedOffset(config.id || config.name || 'custom'),
  };

  // ── 8. MODULAR PHASE 3 WARDROBE CONTROLLER (INCREMENTAL PER-SLOT MOUNT) ───
  const wardrobe = createWardrobeRigController({
    rigKind: 'custom',
    proportions: props,
    anchors: {
      head,
      pelvis,
      torso: spineBody,
      armL: arms[1],
      armR: arms[0],
      forearmL: forearms[1],
      forearmR: forearms[0],
      handL: hands[1],
      handR: hands[0],
      upperLegL: upperLegs[1],
      upperLegR: upperLegs[0],
      lowerLegL: lowerLegs[1],
      lowerLegR: lowerLegs[0],
      footL: feet[1],
      footR: feet[0],
    },
    initialOutline,
    castShadow,
    onCoverageChange: (coverage) => {
      const hidesUpperNative = coverage.coversTorsoInner || coverage.coversTorsoOuter;
      nativeTorsoDetails.visible = !hidesUpperNative;
      for (const cap of nativeShoulderCaps) {
        cap.visible = !hidesUpperNative;
      }
      if (nativeScarfGroup) {
        nativeScarfGroup.visible = !coverage.coversNeck;
      }
      if (skirtGroup) {
        skirtGroup.visible = !coverage.coversLegs;
      }
    },
  });

  if (config.outfit) {
    wardrobe.applyOutfit(config.outfit);
  }

  const locoFaceState = createNeutralUniversalFacialState();

  const applyLocomotionFrame = (
    frame: HumanLocomotionFrame,
    options?: { applyRootTransform?: boolean; applyFacialLayer?: boolean }
  ) => {
    if (options?.applyRootTransform !== false) {
      rigGroup.position.set(frame.rootPos.x, frame.rootPos.y, frame.rootPos.z);
      rigGroup.rotation.y = frame.rootYaw;
    }

    pelvis.position.set(
      frame.pelvisLocalPos.x,
      frame.pelvisLocalPos.y,
      frame.pelvisLocalPos.z
    );
    pelvis.rotation.set(
      props.postureTilt * 0.35 + frame.pelvisRot.x,
      frame.pelvisRot.y,
      frame.pelvisRot.z
    );
    spine.rotation.set(
      props.postureTilt * 0.65 + frame.spineRot.x,
      frame.spineRot.y,
      frame.spineRot.z
    );

    const faceHeadYaw = activeFacialState ? activeFacialState.headYaw : 0;
    const faceHeadPitch = activeFacialState ? activeFacialState.headPitch : 0;
    const faceHeadRoll = activeFacialState ? activeFacialState.headRoll : 0;
    head.rotation.set(
      frame.headRot.x + faceHeadPitch,
      frame.headRot.y + faceHeadYaw,
      frame.headRot.z + faceHeadRoll
    );

    if (skirtGroup) {
      skirtGroup.rotation.x = Math.sin(frame.cyclePhase * Math.PI * 2) * 0.08;
    }
    const speedFactor = Math.min(1, frame.speedMs / 3.2);
    wardrobe.updateDynamicParts(0, 1 - speedFactor * 0.5, speedFactor, frame.cyclePhase * Math.PI * 2);

    // Legs & Arms: i=0 is Right (-X), i=1 is Left (+X)
    const legStates = [frame.rightLeg, frame.leftLeg] as const;
    const armStates = [frame.rightArm, frame.leftArm] as const;
    for (let i = 0; i < 2; i++) {
      const side = i === 0 ? -1 : 1;
      const colX = side * props.legColX;
      const leg = legStates[i];
      const a = armStates[i];

      arms[i].rotation.set(a.shoulderPitch, a.shoulderYaw, side * a.shoulderOut);
      forearms[i].rotation.set(-a.elbowFlex, 0, a.wristRoll);

      pointSegment3D(
        upperLegs[i],
        leg.hipLocal.x - colX,
        leg.hipLocal.y,
        leg.hipLocal.z,
        leg.kneeLocal.x - colX,
        leg.kneeLocal.y,
        leg.kneeLocal.z
      );
      pointSegment3D(
        lowerLegs[i],
        leg.kneeLocal.x - colX,
        leg.kneeLocal.y,
        leg.kneeLocal.z,
        leg.ankleLocal.x - colX,
        leg.ankleLocal.y,
        leg.ankleLocal.z
      );
      feet[i].position.set(
        leg.ankleLocal.x - colX,
        leg.ankleLocal.y,
        leg.ankleLocal.z
      );
      feet[i].rotation.order = 'YXZ';
      feet[i].rotation.set(leg.anklePitch, leg.ankleYaw, leg.ankleRoll);
    }

    if (activeFacialState) {
      applyUniversalFacialStateToAnimaFace(faceRig, activeFacialState);
    } else if (options?.applyFacialLayer !== false) {
      const f = frame.facial;
      const smileVal =
        f.expression === 'sonrisa'
          ? 0.72
          : f.expression === 'miedo'
            ? -0.35
            : f.expression === 'sorpresa'
              ? 0.05
              : Math.max(0.14, f.talkSmile);
      const openBase =
        f.expression === 'miedo' || f.expression === 'sorpresa' ? 1.24 : 1;
      const eyeOpen = Math.max(0, openBase * (1 - f.blink));
      locoFaceState.eyeOpenL = eyeOpen;
      locoFaceState.eyeOpenR = eyeOpen;
      locoFaceState.eyeSquintL = f.expression === 'sonrisa' ? 0.32 : f.expression === 'concentracion' ? 0.25 : 0;
      locoFaceState.eyeSquintR = locoFaceState.eyeSquintL;
      locoFaceState.jawOpen =
        f.expression === 'sorpresa' ? Math.max(f.talkJawOpen, 0.34) : f.talkJawOpen;
      locoFaceState.lowerLipDrop = locoFaceState.jawOpen * 0.45;
      locoFaceState.lipRound =
        f.expression === 'sorpresa' ? Math.max(f.talkLipRound, 0.42) : f.talkLipRound;
      locoFaceState.smileL = smileVal;
      locoFaceState.smileR = smileVal;
      locoFaceState.cheekL = Math.max(0, smileVal * 0.55);
      locoFaceState.cheekR = locoFaceState.cheekL;
      locoFaceState.browRaiseL =
        f.expression === 'miedo' || f.expression === 'sorpresa'
          ? 0.72
          : f.expression === 'concentracion'
            ? -0.22
            : 0;
      locoFaceState.browRaiseR = locoFaceState.browRaiseL;
      locoFaceState.browTiltL =
        f.expression === 'concentracion' ? 0.55 : f.expression === 'miedo' ? -0.58 : 0;
      locoFaceState.browTiltR = locoFaceState.browTiltL;
      locoFaceState.tension = f.expression === 'miedo' ? 0.5 : f.expression === 'concentracion' ? 0.3 : 0;
      applyUniversalFacialStateToAnimaFace(faceRig, locoFaceState);
    }
  };

  let activeHistoricalAction: HistoricalAnimationId | null = null;
  const setHistoricalAction = (actionId: HistoricalAnimationId | null, timeSec: number) => {
    activeHistoricalAction = actionId;
    if (!actionId) return;
    const pose = evaluateHistoricalAnimationPose(actionId, timeSec, locoProps.seedOffset);
    applyHistoricalPoseToHumanRig(
      {
        rigGroup,
        pelvis,
        spine,
        head,
        arms,
        forearms,
        upperLegs,
        lowerLegs,
        feet,
        hipY: props.hipY,
        legLength: props.legLength,
        footHalfH: props.footHalfH,
        legColX: props.legColX,
        footZOffset: 0,
        pointSegment3D,
      },
      pose,
      timeSec
    );
    wardrobe.updateDynamicParts(pose.sitWeight, pose.walkAmplitude, 0, timeSec * pose.walkFreq);
    if (activeFacialState) {
      applyUniversalFacialStateToAnimaFace(faceRig, activeFacialState);
    } else {
      const blink = evaluateBlinkWeight(timeSec + locoProps.seedOffset * 0.4);
      idleFaceState.eyeOpenL = 1 - blink;
      idleFaceState.eyeOpenR = 1 - blink;
      applyUniversalFacialStateToAnimaFace(faceRig, idleFaceState);
    }
  };

  const setUrbanPerformance = (input: UrbanPerformanceInput | null, timeSec: number) => {
    if (!input) return;
    applyUrbanPoseToHumanRig(
      {
        rigGroup,
        pelvis,
        spine,
        head,
        arms,
        forearms,
        upperLegs,
        lowerLegs,
        feet,
        hipY: props.hipY,
        legLength: props.legLength,
        footHalfH: props.footHalfH,
        legColX: props.legColX,
        footZOffset: 0,
        pointSegment3D,
      },
      input,
      timeSec
    );
    wardrobe.updateDynamicParts(
      input.pose.sitWeight,
      input.pose.walkAmplitude,
      0,
      timeSec * input.pose.walkFreq
    );
    if (input.facialState) {
      applyUniversalFacialStateToAnimaFace(faceRig, input.facialState);
    }
  };

  // ── 9. PROPORTION-AWARE ANIMATION EVALUATOR (ALL 9 HUMAN ANIMATIONS) ──────
  const update = (cues: readonly AnimaActionCue[], time: number) => {
    if (activeHistoricalAction) {
      setHistoricalAction(activeHistoricalAction, time);
      return;
    }
    const sample = actionAt(cues, time);
    const { action, previous, elapsed, blend } = sample;
    const walkW = (action === 'walk' ? blend : 0) + (previous === 'walk' ? 1 - blend : 0);
    const runW = (action === 'run' ? blend : 0) + (previous === 'run' ? 1 - blend : 0);
    const sitW =
      action === 'sit'
        ? blend
        : action === 'stand'
          ? 1 - blend
          : previous === 'sit'
            ? 1 - blend
            : 0;
    const lookW = (action === 'look' ? blend : 0) + (previous === 'look' ? 1 - blend : 0);
    const waveW = (action === 'wave' ? blend : 0) + (previous === 'wave' ? 1 - blend : 0);
    const pointW = (action === 'point' ? blend : 0) + (previous === 'point' ? 1 - blend : 0);
    const pocketW = action === 'pocket-check' ? evaluatePocketCheckWeight(elapsed) : 0;

    const locoW = Math.min(1, walkW + runW);

    if (locoW > 0.96 && sitW < 0.02 && waveW < 0.02 && pointW < 0.02 && pocketW < 0.02 && lookW < 0.02) {
      rigGroup.position.set(0, 0, 0);
      rigGroup.rotation.y = 0;
      const frame = evaluateQuickStudioLocomotion(
        runW >= walkW ? 'run' : 'walk',
        locoProps,
        time
      );
      applyLocomotionFrame(frame, { applyRootTransform: false, applyFacialLayer: !activeFacialState });
      return;
    }

    rigGroup.position.set(0, 0, 0);
    rigGroup.rotation.y = 0;
    const secT = time + locoProps.seedOffset;
    const breathWave = Math.sin(secT * 1.55);
    const idleSwayX = Math.sin(secT * 0.72) * 0.012 * (1 - sitW);

    const locoFrame =
      locoW > 0.02
        ? evaluateQuickStudioLocomotion(runW >= walkW ? 'run' : 'walk', locoProps, time)
        : null;

    pelvis.position.set(
      locoFrame ? THREE.MathUtils.lerp(idleSwayX, locoFrame.pelvisLocalPos.x, locoW) : idleSwayX,
      locoFrame
        ? THREE.MathUtils.lerp(props.hipY - sitW * props.sitDrop, locoFrame.pelvisLocalPos.y, locoW)
        : props.hipY - sitW * props.sitDrop + breathWave * 0.004,
      locoFrame
        ? THREE.MathUtils.lerp(-sitW * Math.min(0.16, props.legLength * 0.18), locoFrame.pelvisLocalPos.z, locoW)
        : -sitW * Math.min(0.16, props.legLength * 0.18)
    );
    pelvis.rotation.set(
      props.postureTilt * 0.4 +
        (locoFrame ? locoFrame.pelvisRot.x * locoW : 0) -
        sitW * 0.08 +
        pocketW * 0.12,
      (locoFrame ? locoFrame.pelvisRot.y * locoW : 0) +
        lookW * Math.sin(time * 1.45) * 0.14 -
        pocketW * 0.18,
      locoFrame ? locoFrame.pelvisRot.z * locoW : -idleSwayX * 0.65
    );
    spine.rotation.set(
      props.postureTilt * 0.6 + (locoFrame ? locoFrame.spineRot.x * locoW : breathWave * 0.012),
      locoFrame ? locoFrame.spineRot.y * locoW : 0,
      locoFrame ? locoFrame.spineRot.z * locoW : idleSwayX * 0.45
    );

    const faceHeadYaw = activeFacialState ? activeFacialState.headYaw : 0;
    const faceHeadPitch = activeFacialState ? activeFacialState.headPitch : 0;
    const faceHeadRoll = activeFacialState ? activeFacialState.headRoll : 0;

    head.rotation.set(
      Math.sin(secT * 1.35) * 0.025 +
        (locoFrame ? locoFrame.headRot.x * locoW : 0) +
        pocketW * 0.34 +
        faceHeadPitch,
      (locoFrame ? locoFrame.headRot.y * locoW : 0) +
        lookW * Math.sin(time * 1.45) * 0.62 -
        pocketW * 0.24 +
        faceHeadYaw,
      waveW * 0.09 + faceHeadRoll
    );

    if (activeFacialState) {
      applyUniversalFacialStateToAnimaFace(faceRig, activeFacialState);
    } else {
      const blink = evaluateBlinkWeight(time + locoProps.seedOffset * 0.4);
      idleFaceState.eyeOpenL = 1 - blink;
      idleFaceState.eyeOpenR = 1 - blink;
      applyUniversalFacialStateToAnimaFace(faceRig, idleFaceState);
    }

    const gaitAngle = locoFrame ? locoFrame.cyclePhase * Math.PI * 2 : time * props.gaitFreq;
    if (skirtGroup) {
      skirtGroup.rotation.x = -sitW * 0.45 + locoW * 0.08 * Math.sin(gaitAngle);
    }
    wardrobe.updateDynamicParts(sitW, walkW, runW, gaitAngle);

    const legStates = locoFrame ? ([locoFrame.rightLeg, locoFrame.leftLeg] as const) : null;
    const armStates = locoFrame ? ([locoFrame.rightArm, locoFrame.leftArm] as const) : null;

    for (let i = 0; i < 2; i++) {
      const side = i === 0 ? -1 : 1;
      const colX = side * props.legColX;
      let armX = -sitW * 0.48;
      let armZ = side * (0.09 + sitW * 0.08);
      let elbowX = -0.14 - sitW * 0.62;
      if (armStates) {
        armX = THREE.MathUtils.lerp(armX, armStates[i].shoulderPitch, locoW);
        armZ = THREE.MathUtils.lerp(armZ, side * armStates[i].shoulderOut, locoW);
        elbowX = THREE.MathUtils.lerp(elbowX, -armStates[i].elbowFlex, locoW);
      }

      if (i === 1 && waveW > 0.01) {
        armX = THREE.MathUtils.lerp(armX, -2.55, waveW);
        armZ = THREE.MathUtils.lerp(armZ, 0.36 + Math.sin(time * 7.4) * 0.26, waveW);
        elbowX = THREE.MathUtils.lerp(elbowX, -0.52, waveW);
      }
      if (i === 1 && pointW > 0.01) {
        armX = THREE.MathUtils.lerp(armX, -1.42, pointW);
        armZ = THREE.MathUtils.lerp(armZ, 0.12, pointW);
        elbowX = THREE.MathUtils.lerp(elbowX, -0.06, pointW);
      }
      if (i === 1 && pocketW > 0.01) {
        armX = THREE.MathUtils.lerp(armX, -0.32, pocketW);
        armZ = THREE.MathUtils.lerp(armZ, -0.24, pocketW);
        elbowX = THREE.MathUtils.lerp(elbowX, -0.82, pocketW);
      }

      arms[i].rotation.set(armX, armStates ? armStates[i].shoulderYaw * locoW : 0, armZ);
      forearms[i].rotation.set(elbowX, 0, 0);

      const idleLegY = pelvis.position.y - 0.025;
      const idlePawY = props.footHalfH;
      const idlePawZ = sitW * Math.min(0.42, props.legLength * 0.48);
      const idleKneeY = THREE.MathUtils.lerp(
        (idleLegY + idlePawY) * 0.5,
        idleLegY - props.legLength * 0.12,
        sitW
      );
      const idleKneeZ = THREE.MathUtils.lerp(
        0.04,
        Math.min(0.42, props.legLength * 0.48),
        sitW
      );

      if (legStates) {
        const leg = legStates[i];
        const hx = THREE.MathUtils.lerp(0, leg.hipLocal.x - colX, locoW);
        const hy = THREE.MathUtils.lerp(idleLegY, leg.hipLocal.y, locoW);
        const hz = THREE.MathUtils.lerp(0, leg.hipLocal.z, locoW);
        const kx = THREE.MathUtils.lerp(0, leg.kneeLocal.x - colX, locoW);
        const ky = THREE.MathUtils.lerp(idleKneeY, leg.kneeLocal.y, locoW);
        const kz = THREE.MathUtils.lerp(idleKneeZ, leg.kneeLocal.z, locoW);
        const ax = THREE.MathUtils.lerp(0, leg.ankleLocal.x - colX, locoW);
        const ay = THREE.MathUtils.lerp(idlePawY, leg.ankleLocal.y, locoW);
        const az = THREE.MathUtils.lerp(idlePawZ, leg.ankleLocal.z, locoW);

        pointSegment3D(upperLegs[i], hx, hy, hz, kx, ky, kz);
        pointSegment3D(lowerLegs[i], kx, ky, kz, ax, ay, az);
        feet[i].position.set(ax, ay, az);
        feet[i].rotation.order = 'YXZ';
        feet[i].rotation.set(
          leg.anklePitch * locoW,
          leg.ankleYaw * locoW,
          leg.ankleRoll * locoW
        );
      } else {
        pointSegment(upperLegs[i], idleLegY, 0, idleKneeY, idleKneeZ);
        pointSegment(lowerLegs[i], idleKneeY, idleKneeZ, idlePawY, idlePawZ);
        feet[i].position.set(0, idlePawY, idlePawZ);
        feet[i].rotation.set(0, side * 0.05, 0);
      }
    }
  };

  const setFacialState = (state: UniversalFacialState | null) => {
    activeFacialState = state;
    if (state) {
      applyUniversalFacialStateToAnimaFace(faceRig, state);
    } else {
      idleFaceState.eyeOpenL = 1;
      idleFaceState.eyeOpenR = 1;
      applyUniversalFacialStateToAnimaFace(faceRig, idleFaceState);
    }
  };

  const getHeadWorldPosition = (out: THREE.Vector3) => {
    head.getWorldPosition(out);
    return out;
  };

  const getLocomotionProportions = (): HumanProportions => ({ ...locoProps });

  return {
    rigGroup,
    update,
    wardrobe,
    setHistoricalAction,
    setUrbanPerformance,
    setFacialState,
    getHeadWorldPosition,
    applyLocomotionFrame,
    getLocomotionProportions,
  };
}
