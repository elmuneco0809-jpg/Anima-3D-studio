import * as THREE from 'three';
import { createChairProp } from './chair';
import { createDeskProp, type StandalonePropHandle } from './desk';
import { createKeyboardProp } from './keyboard';
import { createMonitorProp, type MonitorPropHandle } from './monitor';
import { createMouseProp } from './mouse';
import {
  ASSEMBLED_DESK_LAYOUT,
  type MonitorScreenMode,
  type PropDimensions,
  type RouterLedMap,
} from './propConfig';
import { createRouterProp, type RouterPropHandle } from './router';

export interface AssembledDeskHandle {
  group: THREE.Group;
  desk: StandalonePropHandle;
  chair: StandalonePropHandle;
  monitor: MonitorPropHandle;
  keyboard: StandalonePropHandle;
  mouse: StandalonePropHandle;
  router: RouterPropHandle;
  dimensions: PropDimensions;
  dispose: () => void;
}

export interface AssembledDeskOptions {
  maxAnisotropy?: number;
  initialMonitorMode?: MonitorScreenMode;
  initialRouterLeds?: RouterLedMap;
}

/**
 * Assembles all six standalone prop models together at exact 1:1 meter scale:
 * - Desk & Chair grounded on floor at y = 0.000 (chair tucked neatly with knee clearance)
 * - Monitor, Keyboard, Mouse, and Router seated strictly on tabletop at y = 0.740 m.
 */
export function createAssembledDeskScene(options: AssembledDeskOptions = {}): AssembledDeskHandle {
  const maxAnisotropy = options.maxAnisotropy ?? 4;

  const desk = createDeskProp({ maxAnisotropy });
  const chair = createChairProp({ maxAnisotropy });
  const monitor = createMonitorProp({
    maxAnisotropy,
    initialMode: options.initialMonitorMode ?? 'videocall',
  });
  const keyboard = createKeyboardProp();
  const mouse = createMouseProp();
  const router = createRouterProp({
    maxAnisotropy,
    initialLeds: options.initialRouterLeds,
  });

  const group = new THREE.Group();
  group.name = 'scene_escritorio_armado';

  const entries: Array<{
    key: keyof typeof ASSEMBLED_DESK_LAYOUT;
    obj: THREE.Group;
  }> = [
    { key: 'escritorio', obj: desk.group },
    { key: 'silla', obj: chair.group },
    { key: 'monitor', obj: monitor.group },
    { key: 'teclado', obj: keyboard.group },
    { key: 'raton', obj: mouse.group },
    { key: 'router', obj: router.group },
  ];

  for (const { key, obj } of entries) {
    const placement = ASSEMBLED_DESK_LAYOUT[key];
    obj.position.set(placement.position[0], placement.position[1], placement.position[2]);
    obj.rotation.y = placement.rotationY;
    group.add(obj);
  }

  return {
    group,
    desk,
    chair,
    monitor,
    keyboard,
    mouse,
    router,
    dimensions: { width: 1.2, depth: 0.92, height: 1.17 },
    dispose: () => {
      desk.dispose();
      chair.dispose();
      monitor.dispose();
      keyboard.dispose();
      mouse.dispose();
      router.dispose();
    },
  };
}
