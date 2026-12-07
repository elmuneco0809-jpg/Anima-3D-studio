import * as THREE from 'three';
import { createDataPacketProp, type DataPacketPropHandle } from './dataPacket';
import type { PropDimensions } from './propConfig';
import { createRoundedRectShape } from './propMaterials';
import {
  PACKET_FLOW_COLORS,
  PACKET_TRACK_Y,
  evaluatePacketFlow,
} from './trafficSim';

export interface PacketFlowTestSceneHandle {
  group: THREE.Group;
  dimensions: PropDimensions;
  reset: () => void;
  step: (dtSec: number) => void;
  dispose: () => void;
}

const INITIAL_PACKET_ELAPSED_SEC = 1.95;

/**
 * Standalone animated test scene demonstrating multiple instances of createDataPacketProp():
 * - Moving in line along +Z on a clean miniature network conduit
 * - Pausing neatly spaced in a waiting buffer queue
 * - Dropping one packet smoothly (scale -> 0, visible = false) to illustrate packet loss
 */
export function createPacketFlowTestScene(): PacketFlowTestSceneHandle {
  const group = new THREE.Group();
  group.name = 'scene_flujo_paquetes';

  const ownedGeos: THREE.BufferGeometry[] = [];
  const ownedMats: THREE.Material[] = [];

  // Miniature fiber-channel track base (1.36 m long along +Z, 0.22 m wide)
  const baseShape = createRoundedRectShape(0.21, 1.34, 0.022);
  const baseGeo = new THREE.ExtrudeGeometry(baseShape, {
    depth: PACKET_TRACK_Y - 0.004,
    bevelEnabled: true,
    bevelThickness: 0.002,
    bevelSize: 0.004,
    bevelSegments: 2,
    curveSegments: 8,
  });
  baseGeo.rotateX(-Math.PI / 2);
  baseGeo.computeBoundingBox();
  if (baseGeo.boundingBox) {
    baseGeo.translate(0, -baseGeo.boundingBox.min.y, 0);
  }
  ownedGeos.push(baseGeo);

  const baseMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    roughness: 0.78,
    metalness: 0.03,
  });
  const channelMat = new THREE.MeshStandardMaterial({
    color: 0x334155,
    roughness: 0.72,
    metalness: 0.06,
  });
  const railAccentMat = new THREE.MeshStandardMaterial({
    color: 0x0ea5e9,
    emissive: new THREE.Color(0x0284c7),
    emissiveIntensity: 0.24,
    roughness: 0.4,
  });
  const gateMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.52,
    metalness: 0.14,
  });
  const gateRingMat = new THREE.MeshStandardMaterial({
    color: 0xf97316,
    emissive: new THREE.Color(0xea580c),
    emissiveIntensity: 0.35,
    roughness: 0.38,
  });
  const dropZoneMat = new THREE.MeshStandardMaterial({
    color: 0xf43f5e,
    roughness: 0.55,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  ownedMats.push(baseMat, channelMat, railAccentMat, gateMat, gateRingMat, dropZoneMat);

  const baseMesh = new THREE.Mesh(baseGeo, baseMat);
  baseMesh.receiveShadow = true;
  baseMesh.castShadow = true;
  group.add(baseMesh);

  // Dark inner track strip & bright center guide line
  const innerStripGeo = new THREE.BoxGeometry(0.135, 0.003, 1.30);
  ownedGeos.push(innerStripGeo);
  const innerStrip = new THREE.Mesh(innerStripGeo, channelMat);
  innerStrip.position.set(0, PACKET_TRACK_Y - 0.001, 0);
  innerStrip.receiveShadow = true;
  group.add(innerStrip);

  const centerGuideGeo = new THREE.BoxGeometry(0.012, 0.0035, 1.26);
  ownedGeos.push(centerGuideGeo);
  const centerGuide = new THREE.Mesh(centerGuideGeo, railAccentMat);
  centerGuide.position.set(0, PACKET_TRACK_Y - 0.0005, 0);
  group.add(centerGuide);

  // Subtle side guard rails
  const sideRailGeo = new THREE.BoxGeometry(0.012, 0.012, 1.30);
  ownedGeos.push(sideRailGeo);
  for (const s of [-1, 1]) {
    const rail = new THREE.Mesh(sideRailGeo, gateMat);
    rail.position.set(s * 0.088, PACKET_TRACK_Y + 0.005, 0);
    rail.castShadow = true;
    group.add(rail);
  }

  // Buffer gate archway near the front of the queue (z = +0.16) showing where packets wait
  const gateGroup = new THREE.Group();
  gateGroup.name = 'packet_buffer_gate';
  gateGroup.position.set(0, PACKET_TRACK_Y, 0.16);

  const pillarGeo = new THREE.BoxGeometry(0.022, 0.155, 0.028);
  const crossGeo = new THREE.BoxGeometry(0.20, 0.022, 0.030);
  const indicatorGeo = new THREE.BoxGeometry(0.11, 0.009, 0.032);
  ownedGeos.push(pillarGeo, crossGeo, indicatorGeo);

  for (const s of [-1, 1]) {
    const pillar = new THREE.Mesh(pillarGeo, gateMat);
    pillar.position.set(s * 0.088, 0.0775, 0);
    pillar.castShadow = true;
    gateGroup.add(pillar);
  }
  const crossbar = new THREE.Mesh(crossGeo, gateMat);
  crossbar.position.set(0, 0.152, 0);
  crossbar.castShadow = true;
  gateGroup.add(crossbar);

  const indicator = new THREE.Mesh(indicatorGeo, gateRingMat);
  indicator.position.set(0, 0.152, 0);
  gateGroup.add(indicator);
  group.add(gateGroup);

  // Subtle red overflow marker pad at queue tail (z = -0.52) where lost packet drops
  const dropPadGeo = new THREE.BoxGeometry(0.105, 0.003, 0.105);
  ownedGeos.push(dropPadGeo);
  const dropPad = new THREE.Mesh(dropPadGeo, dropZoneMat);
  dropPad.position.set(0, PACKET_TRACK_Y + 0.0005, -0.52);
  group.add(dropPad);

  // Instantiate 6 identical copies of createDataPacketProp() with distinct colors
  const packetHandles: DataPacketPropHandle[] = PACKET_FLOW_COLORS.map((color, idx) => {
    const packet = createDataPacketProp({ color });
    packet.group.name = `packet_instance_${idx}`;
    group.add(packet.group);
    return packet;
  });

  let elapsedSec = INITIAL_PACKET_ELAPSED_SEC;

  const syncPackets = () => {
    const states = evaluatePacketFlow(elapsedSec);
    for (let i = 0; i < states.length; i++) {
      const st = states[i];
      const handle = packetHandles[i];
      handle.setInstanceVisible(st.visible);
      if (st.visible) {
        handle.setInstancePosition(st.x, st.y, st.z);
        handle.setInstanceScale(st.scale);
      }
    }
  };

  syncPackets();

  return {
    group,
    dimensions: { width: 0.22, depth: 1.36, height: 0.18 },
    reset: () => {
      elapsedSec = INITIAL_PACKET_ELAPSED_SEC;
      syncPackets();
    },
    step: (dtSec: number) => {
      const dt = Math.max(0, Math.min(0.25, dtSec));
      if (dt <= 0) return;
      elapsedSec += dt;
      syncPackets();
    },
    dispose: () => {
      for (const p of packetHandles) {
        p.dispose();
      }
      for (const g of ownedGeos) g.dispose();
      for (const m of ownedMats) m.dispose();
    },
  };
}
