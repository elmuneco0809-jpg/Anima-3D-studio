import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ASSEMBLED_DESK_LAYOUT,
  CHAIR_SEAT_Y,
  DESK_APRON_CLEAR_Y,
  DESK_LEG_INNER_HALF_X,
  DESK_TOP_Y,
  INDIVIDUAL_PROP_ORDER,
  MONITOR_SCREEN_ASPECT,
  MONITOR_SCREEN_HEIGHT,
  MONITOR_SCREEN_WIDTH,
  PROP_CATALOG,
  PROP_ORDER,
  ROAD_INDIVIDUAL_PROP_ORDER,
  ROAD_PROP_ORDER,
  ROUTER_LED_ORDER,
  computePropOrthoZoom,
  createDefaultRouterLeds,
  updateSingleRouterLed,
} from './propConfig';

test('all 6 individual props and assembled desk exist with accurate meter-scale dimensions', () => {
  assert.equal(INDIVIDUAL_PROP_ORDER.length, 6);
  assert.equal(PROP_ORDER.length, 7);
  assert.equal(ROAD_INDIVIDUAL_PROP_ORDER.length, 5);
  assert.equal(ROAD_PROP_ORDER.length, 7);

  assert.equal(PROP_CATALOG.escritorio.dimensions.width, 1.2);
  assert.equal(PROP_CATALOG.escritorio.dimensions.depth, 0.6);
  assert.equal(PROP_CATALOG.escritorio.dimensions.height, 0.74);

  assert.equal(CHAIR_SEAT_Y, 0.45);
  assert.equal(MONITOR_SCREEN_WIDTH, 0.5);
  assert.ok(Math.abs(MONITOR_SCREEN_WIDTH / MONITOR_SCREEN_HEIGHT - MONITOR_SCREEN_ASPECT) < 0.01);

  assert.equal(PROP_CATALOG.teclado.dimensions.width, 0.43);
  assert.equal(PROP_CATALOG.raton.dimensions.depth, 0.11);
  assert.equal(PROP_CATALOG.router.dimensions.width, 0.2);
});

test('chair fits cleanly beneath desk apron and between desk legs', () => {
  const seatClearance = DESK_APRON_CLEAR_Y - CHAIR_SEAT_Y;
  assert.ok(seatClearance >= 0.2, `Expected >= 0.20 m knee clearance, got ${seatClearance}`);

  const chairHalfWidth = PROP_CATALOG.silla.dimensions.width / 2;
  const chairX = ASSEMBLED_DESK_LAYOUT.silla.position[0];
  assert.ok(
    Math.abs(chairX) + chairHalfWidth < DESK_LEG_INNER_HALF_X,
    'Chair must fit comfortably between desk legs'
  );
  assert.equal(ASSEMBLED_DESK_LAYOUT.silla.position[1], 0);
  assert.equal(ASSEMBLED_DESK_LAYOUT.escritorio.position[1], 0);
});

test('all tabletop props rest strictly on desk surface y = 0.74 within bounds without XZ overlap', () => {
  const tabletopIds = ['monitor', 'teclado', 'raton', 'router'] as const;
  const deskHalfW = PROP_CATALOG.escritorio.dimensions.width / 2;
  const deskHalfD = PROP_CATALOG.escritorio.dimensions.depth / 2;

  for (const id of tabletopIds) {
    const placement = ASSEMBLED_DESK_LAYOUT[id];
    const dim = PROP_CATALOG[id].dimensions;

    assert.equal(placement.position[1], DESK_TOP_Y, `${id} must rest flush at y = ${DESK_TOP_Y}`);
    assert.ok(
      Math.abs(placement.position[0]) + dim.width / 2 <= deskHalfW + 0.02,
      `${id} X extent must stay on desk surface`
    );
    assert.ok(
      Math.abs(placement.position[2]) + dim.depth / 2 <= deskHalfD + 0.02,
      `${id} Z extent must stay on desk surface`
    );
  }

  const kb = ASSEMBLED_DESK_LAYOUT.teclado.position;
  const ms = ASSEMBLED_DESK_LAYOUT.raton.position;
  const kbRight = kb[0] + PROP_CATALOG.teclado.dimensions.width / 2;
  const msLeft = ms[0] - PROP_CATALOG.raton.dimensions.width / 2;
  assert.ok(msLeft > kbRight + 0.02, 'Mouse should have clean clearance to the right of keyboard');

  const mon = ASSEMBLED_DESK_LAYOUT.monitor.position;
  const rtr = ASSEMBLED_DESK_LAYOUT.router.position;
  const monRight = mon[0] + PROP_CATALOG.monitor.dimensions.width / 2;
  const rtrLeft = rtr[0] - PROP_CATALOG.router.dimensions.width / 2;
  assert.ok(rtrLeft > monRight + 0.05, 'Router should have clean clearance beside monitor');
});

test('router LEDs update independently without affecting the other two indicators', () => {
  assert.deepEqual([...ROUTER_LED_ORDER], ['power', 'internet', 'wifi']);
  const initial = createDefaultRouterLeds();
  assert.equal(initial.power.on, true);
  assert.equal(initial.internet.on, true);
  assert.equal(initial.wifi.on, true);

  const afterInternetOff = updateSingleRouterLed(initial, 'internet', { on: false });
  assert.equal(afterInternetOff.internet.on, false);
  assert.equal(afterInternetOff.power.on, true);
  assert.equal(afterInternetOff.wifi.on, true);

  const afterWifiRed = updateSingleRouterLed(afterInternetOff, 'wifi', { color: '#ef4444' });
  assert.equal(afterWifiRed.wifi.color, '#ef4444');
  assert.equal(afterWifiRed.power.color, initial.power.color);
  assert.equal(afterWifiRed.internet.on, false);
});

test('orthographic framing scales small props closer than large props on desktop and iPhone', () => {
  const deskZoomDesktop = computePropOrthoZoom('escritorio', 1440, 900);
  const mouseZoomDesktop = computePropOrthoZoom('raton', 1440, 900);
  const routerZoomMobile = computePropOrthoZoom('router', 390, 844);
  const packetZoomDesktop = computePropOrthoZoom('paquete_datos', 1440, 900);
  const trafficZoomDesktop = computePropOrthoZoom('trafico_embotellamiento', 1440, 900);

  assert.ok(mouseZoomDesktop > deskZoomDesktop * 4, 'Mouse must zoom much closer than desk');
  assert.ok(routerZoomMobile > 2.5 && routerZoomMobile < 18, 'Router framing stays within bounds');
  assert.ok(
    packetZoomDesktop > trafficZoomDesktop * 4,
    'Data packet cube should zoom much closer than full 1.80 m traffic diorama'
  );
});

test('Carretera y red category exposes all 5 standalone models and both test scenes within meter scale', () => {
  for (const id of ROAD_PROP_ORDER) {
    assert.equal(PROP_CATALOG[id].category, 'carretera_red');
  }
  assert.ok(PROP_CATALOG.auto.dimensions.width <= 0.15);
  assert.ok(PROP_CATALOG.camioneta.dimensions.width <= 0.15);
  assert.equal(PROP_CATALOG.trafico_embotellamiento.isTestScene, true);
  assert.equal(PROP_CATALOG.flujo_paquetes.isTestScene, true);
});
