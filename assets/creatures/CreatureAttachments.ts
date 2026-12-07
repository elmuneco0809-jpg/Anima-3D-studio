import * as THREE from 'three';
import {
  CREATURE_QUALITY_LIMITS,
  type CreatureAttachmentItem,
  type CreatureConfig,
} from './CreatureConfig';
import type { CreatureRigJoints } from './CreatureRig';

interface SharedAttachmentGeometries {
  hornCone: THREE.ConeGeometry;
  clawCone: THREE.ConeGeometry;
  fangCone: THREE.ConeGeometry;
  spineFin: THREE.ConeGeometry;
  wingMembrane: THREE.BufferGeometry;
  featherBlade: THREE.BoxGeometry;
  segmentSphere: THREE.SphereGeometry;
  plateBox: THREE.BoxGeometry;
  lumpIco: THREE.IcosahedronGeometry;
  eyeSphere: THREE.SphereGeometry;
  antennaCyl: THREE.CylinderGeometry;
}

let cachedGeos: SharedAttachmentGeometries | null = null;

function getSharedAttachmentGeos(): SharedAttachmentGeometries {
  if (cachedGeos) return cachedGeos;
  const wingShape = new THREE.Shape();
  wingShape.moveTo(0, 0);
  wingShape.lineTo(0.45, 0.24);
  wingShape.lineTo(0.88, 0.1);
  wingShape.lineTo(0.68, -0.24);
  wingShape.lineTo(0.36, -0.14);
  wingShape.lineTo(0.14, -0.28);
  wingShape.closePath();

  cachedGeos = {
    hornCone: new THREE.ConeGeometry(0.036, 0.26, 6),
    clawCone: new THREE.ConeGeometry(0.015, 0.11, 5),
    fangCone: new THREE.ConeGeometry(0.014, 0.068, 5),
    spineFin: new THREE.ConeGeometry(0.032, 0.15, 5),
    wingMembrane: new THREE.ShapeGeometry(wingShape),
    featherBlade: new THREE.BoxGeometry(0.24, 0.025, 0.085),
    segmentSphere: new THREE.SphereGeometry(0.045, 7, 6),
    plateBox: new THREE.BoxGeometry(0.14, 0.09, 0.12),
    lumpIco: new THREE.IcosahedronGeometry(0.055, 0),
    eyeSphere: new THREE.SphereGeometry(0.026, 8, 6),
    antennaCyl: new THREE.CylinderGeometry(0.006, 0.013, 0.28, 5),
  };
  return cachedGeos;
}

export interface BuiltAttachmentsResult {
  roots: THREE.Group[];
  disposables: THREE.Material[];
}

/**
 * Mounts all modular anatomical attachments directly onto their target joint anchors
 * so every horn, wing, claw, tentacle, spine, and extra eye stays locked during animations.
 */
export function mountCreatureAttachments(
  rig: CreatureRigJoints,
  config: CreatureConfig,
  castShadow: boolean
): BuiltAttachmentsResult {
  const geos = getSharedAttachmentGeos();
  const limit = CREATURE_QUALITY_LIMITS[config.vfx.quality].maxAttachments;
  const items = config.attachments.slice(0, limit);
  const roots: THREE.Group[] = [];
  const disposables: THREE.Material[] = [];
  const scaleBase = Math.max(0.65, config.anatomy.heightMeters / 1.75);

  const makeMat = (colorHex: string, emissive = false, doubleSide = false) => {
    const m = new THREE.MeshStandardMaterial({
      color: new THREE.Color(colorHex),
      roughness: emissive ? 0.22 : 0.72,
      metalness: 0.08,
      emissive: emissive ? new THREE.Color(colorHex) : new THREE.Color('#000000'),
      emissiveIntensity: emissive ? 0.85 : 0,
      side: doubleSide ? THREE.DoubleSide : THREE.FrontSide,
      flatShading: !emissive,
    });
    disposables.push(m);
    return m;
  };

  for (const item of items) {
    const anchorGroup = rig.anchors[item.anchor] ?? rig.anchors.torso_espalda;
    const holder = new THREE.Group();
    holder.name = `Attachment_${item.type}_${item.id}`;
    holder.rotation.set(
      THREE.MathUtils.degToRad(item.pitchDeg),
      THREE.MathUtils.degToRad(item.yawDeg),
      THREE.MathUtils.degToRad(item.rollDeg)
    );
    const s = item.size * scaleBase;
    holder.scale.setScalar(s);

    const sides: readonly (-1 | 1)[] = item.symmetrical ? [-1, 1] : [1];
    buildAttachmentGeometry(item, holder, sides, geos, makeMat, castShadow);

    // Special case: claws mounted on 'manos' attach to BOTH left and right hands when symmetrical!
    if (item.anchor === 'manos' && rig.leftArm && rig.rightArm && item.symmetrical) {
      const leftHolder = new THREE.Group();
      leftHolder.name = `${holder.name}_L`;
      leftHolder.rotation.copy(holder.rotation);
      leftHolder.scale.setScalar(s);
      buildAttachmentGeometry(item, leftHolder, [-1], geos, makeMat, castShadow);
      rig.leftArm.endEffector.add(leftHolder);
      roots.push(leftHolder);

      const rightHolder = new THREE.Group();
      rightHolder.name = `${holder.name}_R`;
      rightHolder.rotation.copy(holder.rotation);
      rightHolder.scale.setScalar(s);
      buildAttachmentGeometry(item, rightHolder, [1], geos, makeMat, castShadow);
      rig.rightArm.endEffector.add(rightHolder);
      roots.push(rightHolder);
    } else if (item.anchor === 'brazos' && rig.leftArm && rig.rightArm && item.symmetrical) {
      const leftHolder = new THREE.Group();
      leftHolder.name = `${holder.name}_L`;
      leftHolder.rotation.copy(holder.rotation);
      leftHolder.scale.setScalar(s);
      buildAttachmentGeometry(item, leftHolder, [-1], geos, makeMat, castShadow);
      rig.leftArm.kneeOrElbow.add(leftHolder);
      roots.push(leftHolder);

      const rightHolder = new THREE.Group();
      rightHolder.name = `${holder.name}_R`;
      rightHolder.rotation.copy(holder.rotation);
      rightHolder.scale.setScalar(s);
      buildAttachmentGeometry(item, rightHolder, [1], geos, makeMat, castShadow);
      rig.rightArm.kneeOrElbow.add(rightHolder);
      roots.push(rightHolder);
    } else {
      anchorGroup.add(holder);
      roots.push(holder);
    }
  }

  rig.attachmentRoots.push(...roots);
  return { roots, disposables };
}

function buildAttachmentGeometry(
  item: CreatureAttachmentItem,
  holder: THREE.Group,
  sides: readonly (-1 | 1)[],
  geos: SharedAttachmentGeometries,
  makeMat: (hex: string, emissive?: boolean, doubleSide?: boolean) => THREE.MeshStandardMaterial,
  castShadow: boolean
): void {
  const mat = makeMat(
    item.color,
    item.type === 'ojos_adicionales',
    item.type === 'alas_membranosas' || item.type === 'alas_emplumadas'
  );

  switch (item.type) {
    case 'cuernos': {
      for (const side of sides) {
        const horn = new THREE.Group();
        horn.position.set(side * 0.085, 0.1, 0.02);
        horn.rotation.set(-0.28, 0, -side * 0.42);
        const lower = new THREE.Mesh(geos.hornCone, mat);
        lower.position.y = 0.09;
        lower.castShadow = castShadow;
        const tip = new THREE.Mesh(geos.hornCone, mat);
        tip.scale.set(0.62, 0.78, 0.62);
        tip.position.set(side * 0.03, 0.24, -0.04);
        tip.rotation.set(-0.35, 0, side * 0.35);
        tip.castShadow = castShadow;
        horn.add(lower, tip);
        holder.add(horn);
      }
      break;
    }

    case 'garras': {
      const count = Math.max(2, Math.min(4, item.count));
      for (const side of sides) {
        for (let i = 0; i < count; i++) {
          const offset = (i - (count - 1) * 0.5) * 0.024;
          const claw = new THREE.Mesh(geos.clawCone, mat);
          claw.position.set(offset, -0.055, 0.022);
          claw.rotation.set(Math.PI + 0.32, 0, side * 0.08);
          claw.castShadow = castShadow;
          holder.add(claw);
        }
      }
      break;
    }

    case 'colmillos': {
      for (const side of sides) {
        const fang = new THREE.Mesh(geos.fangCone, mat);
        fang.position.set(side * 0.042, 0.015, 0.085);
        fang.rotation.x = Math.PI + 0.14;
        holder.add(fang);
      }
      break;
    }

    case 'espinas_dorsales': {
      const count = Math.max(3, Math.min(7, item.count));
      for (let i = 0; i < count; i++) {
        const t = count === 1 ? 0 : i / (count - 1);
        const fin = new THREE.Mesh(geos.spineFin, mat);
        fin.position.set(0, 0.2 - t * 0.42, -0.11);
        fin.rotation.x = -Math.PI * 0.52;
        const sc = 0.65 + Math.sin(t * Math.PI) * 0.55;
        fin.scale.set(sc * 0.75, sc, sc);
        fin.castShadow = castShadow;
        holder.add(fin);
      }
      break;
    }

    case 'alas_membranosas': {
      const sparMat = makeMat('#231e24', false, false);
      for (const side of sides) {
        const wing = new THREE.Group();
        wing.position.set(side * 0.09, 0.08, -0.09);
        wing.rotation.y = side > 0 ? -0.32 : Math.PI + 0.32;
        const mem = new THREE.Mesh(geos.wingMembrane, mat);
        mem.castShadow = castShadow;
        const spar = new THREE.Mesh(geos.antennaCyl, sparMat);
        spar.scale.set(1.5, 2.2, 1.5);
        spar.rotation.z = -Math.PI * 0.4;
        spar.position.set(0.32, 0.14, 0.01);
        wing.add(mem, spar);
        holder.add(wing);
      }
      break;
    }

    case 'alas_emplumadas': {
      for (const side of sides) {
        const wing = new THREE.Group();
        wing.position.set(side * 0.1, 0.08, -0.09);
        wing.rotation.set(0.08, side * -0.28, side * 0.15);
        for (let i = 0; i < 5; i++) {
          const feather = new THREE.Mesh(geos.featherBlade, mat);
          feather.position.set(side * (0.18 + i * 0.12), 0.08 - i * 0.045, -i * 0.012);
          feather.rotation.z = side * (0.28 - i * 0.16);
          feather.scale.set(1.25 - i * 0.08, 1, 1.15);
          feather.castShadow = castShadow;
          wing.add(feather);
        }
        holder.add(wing);
      }
      break;
    }

    case 'cola': {
      const segs = 5;
      for (let i = 0; i < segs; i++) {
        const seg = new THREE.Mesh(geos.segmentSphere, mat);
        const t = i / (segs - 1);
        seg.position.set(0, -0.04 - t * 0.12, -0.1 - i * 0.11);
        const r = Math.max(0.32, 1.0 - t * 0.65);
        seg.scale.set(r * 0.85, r * 0.85, r * 1.65);
        seg.castShadow = castShadow;
        holder.add(seg);
      }
      break;
    }

    case 'tentaculos': {
      const pairCount = Math.max(1, Math.min(3, Math.ceil(item.count / 2)));
      for (const side of sides) {
        for (let p = 0; p < pairCount; p++) {
          const baseY = 0.08 - p * 0.14;
          for (let s = 0; s < 5; s++) {
            const t = s / 4;
            const node = new THREE.Mesh(geos.segmentSphere, mat);
            node.position.set(
              side * (0.1 + t * 0.34 + Math.sin(t * 2.5 + p) * 0.05),
              baseY + Math.sin(t * 3.1 + p) * 0.08 - t * 0.1,
              -0.1 - t * 0.24
            );
            const r = Math.max(0.28, 0.85 - t * 0.56);
            node.scale.set(r * 0.72, r * 0.72, r * 1.4);
            node.castShadow = castShadow;
            holder.add(node);
          }
        }
      }
      break;
    }

    case 'antenas': {
      for (const side of sides) {
        const ant = new THREE.Group();
        ant.position.set(side * 0.06, 0.12, 0.05);
        ant.rotation.set(0.35, 0, -side * 0.36);
        const shaft = new THREE.Mesh(geos.antennaCyl, mat);
        shaft.position.y = 0.14;
        const tip = new THREE.Mesh(geos.antennaCyl, mat);
        tip.scale.set(0.65, 0.72, 0.65);
        tip.position.set(side * 0.03, 0.32, 0.06);
        tip.rotation.x = 0.55;
        ant.add(shaft, tip);
        holder.add(ant);
      }
      break;
    }

    case 'mandibulas_extra': {
      for (const side of sides) {
        const pincer = new THREE.Group();
        pincer.position.set(side * 0.08, -0.02, 0.08);
        pincer.rotation.set(0.25, side * -0.45, side * 0.22);
        const blade = new THREE.Mesh(geos.hornCone, mat);
        blade.scale.set(0.65, 0.65, 0.65);
        blade.rotation.x = Math.PI * 0.45;
        blade.position.z = 0.06;
        pincer.add(blade);
        holder.add(pincer);
      }
      break;
    }

    case 'orejas_puntiagudas': {
      for (const side of sides) {
        const ear = new THREE.Mesh(geos.hornCone, mat);
        ear.position.set(side * 0.12, 0.05, -0.01);
        ear.rotation.set(-0.18, 0, -side * 0.95);
        ear.scale.set(0.85, 0.65, 0.55);
        ear.castShadow = castShadow;
        holder.add(ear);
      }
      break;
    }

    case 'placas_oseas': {
      for (const side of sides) {
        const plate = new THREE.Mesh(geos.plateBox, mat);
        plate.position.set(side * 0.21, 0.04, 0.0);
        plate.rotation.z = -side * 0.26;
        plate.castShadow = castShadow;
        holder.add(plate);
      }
      break;
    }

    case 'protuberancias': {
      const count = Math.max(1, Math.min(4, item.count));
      for (const side of sides) {
        for (let i = 0; i < count; i++) {
          const lump = new THREE.Mesh(geos.lumpIco, mat);
          lump.position.set(
            side * (0.1 + i * 0.05),
            0.05 - i * 0.055,
            0.05 - (i % 2) * 0.08
          );
          const sc = 0.72 + (i % 3) * 0.24;
          lump.scale.set(sc, sc * 0.85, sc);
          lump.castShadow = castShadow;
          holder.add(lump);
        }
      }
      break;
    }

    case 'ojos_adicionales': {
      const pupilMat = makeMat('#0f172a', false, false);
      const count = Math.max(1, Math.min(3, Math.ceil(item.count / 2)));
      for (const side of sides) {
        for (let i = 0; i < count; i++) {
          const eyeGroup = new THREE.Group();
          eyeGroup.position.set(
            side * (0.048 + i * 0.032),
            0.068 + i * 0.025,
            0.125 - i * 0.014
          );
          const orb = new THREE.Mesh(geos.eyeSphere, mat);
          const pupil = new THREE.Mesh(geos.eyeSphere, pupilMat);
          pupil.scale.set(0.45, 0.45, 0.45);
          pupil.position.z = 0.019;
          eyeGroup.add(orb, pupil);
          holder.add(eyeGroup);
        }
      }
      break;
    }
  }
}
