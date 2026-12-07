# Biblioteca de Objetos 3D (`assets/props/`)

Modelos 3D independientes construidos en Three.js con el estilo de Pedro (caricatura 3D suave, materiales mate y bordes ligeramente redondeados). Todas las medidas están en **metros (1 unidad = 1 m)** y el **origen de cada pieza se encuentra en el centro de su base (`y = 0`)** para apoyarla directamente en el suelo, sobre la cubierta del escritorio (`y = 0.74 m`) o sobre la calzada de la carretera (`y = 0.024 m`).

Ningún modelo depende del visor de Pedro ni de la interfaz de React.

---

## 1. Categoría: Escritorio y router

| Objeto | Ruta | Función principal | Dimensiones aprox. (ancho × fondo × alto) |
| --- | --- | --- | --- |
| **Escritorio** | `assets/props/desk.ts` | `createDeskProp()` | `1.20 m × 0.60 m × 0.74 m` |
| **Silla** | `assets/props/chair.ts` | `createChairProp()` | `0.48 m × 0.48 m × 0.83 m` (asiento a `0.45 m`) |
| **Monitor** | `assets/props/monitor.ts` | `createMonitorProp()` | `0.53 m × 0.19 m × 0.43 m` (pantalla `0.50 m` 16:9) |
| **Teclado** | `assets/props/keyboard.ts` | `createKeyboardProp()` | `0.43 m × 0.15 m × 0.03 m` |
| **Ratón** | `assets/props/mouse.ts` | `createMouseProp()` | `0.064 m × 0.11 m × 0.039 m` |
| **Router** | `assets/props/router.ts` | `createRouterProp()` | `0.20 m × 0.13 m × 0.17 m` (incluye antenas y cable) |
| **Escritorio armado** | `assets/props/assembledDesk.ts` | `createAssembledDeskScene()` | Conjunto completo 1:1 en metros |

Recursos compartidos de escritorio:
- `assets/props/propMaterials.ts`: texturas procedurales (madera clara, tela del cojín, imagen de prueba de videollamada 16:9 y panel frontal del router).
- `assets/props/propConfig.ts`: dimensiones, categorías, catálogo y coordenadas del ensamblado.

### Cómo cargar modelos de escritorio por separado

```ts
import * as THREE from 'three';
import { createDeskProp, createChairProp, createKeyboardProp } from '@/assets/props';

const scene = new THREE.Scene();

const desk = createDeskProp();
scene.add(desk.group); // Apoyado en y = 0

const chair = createChairProp();
chair.group.position.set(0, 0, 0.44);
chair.group.rotation.y = Math.PI;
scene.add(chair.group);

const keyboard = createKeyboardProp();
keyboard.group.position.set(0, 0.74, 0.10); // Directo sobre la cubierta del escritorio
scene.add(keyboard.group);
```

### Cómo cambiar la textura del monitor

La pantalla visible es una pieza dedicada (`monitor.screenMesh`) con su propio material (`monitor.screenMaterial`) y mapeo UV derecho 16:9 sin deformación:

```ts
import * as THREE from 'three';
import { createMonitorProp } from '@/assets/props';

const monitor = createMonitorProp({ initialMode: 'videocall' });
scene.add(monitor.group);

monitor.setScreenMode('off');
monitor.setScreenMode('videocall');
monitor.setScreenImageUrl('/mi-captura-16x9.png');

const customTexture = new THREE.TextureLoader().load('/otra-imagen.jpg');
monitor.setScreenTexture(customTexture);
```

### Cómo controlar cada LED del router

```ts
import { createRouterProp } from '@/assets/props';

const router = createRouterProp();
scene.add(router.group);

router.setLedState('internet', { on: false });
router.setLedState('wifi', { on: true, color: '#ef4444' });
router.setLedState('power', { on: true, color: '#22c55e' });
```

---

## 2. Categoría: Carretera y red

Todos los elementos de esta maqueta comparten escala en metros: **carriles de `0.20 m` de ancho**, **calzada a `y = 0.024 m`**, **vehículos de hasta `0.148 m` de ancho (incluidos retrovisores, ≤ 0.15 m)**, **origen en el centro de la base (`y = 0`)** y **mismo eje de avance `+Z`**.

| Objeto | Ruta | Función principal | Dimensiones aprox. (ancho × largo × alto) |
| --- | --- | --- | --- |
| **Tramo recto** | `assets/props/roadStraight.ts` | `createStraightRoadProp()` | `0.472 m × 0.80 m × 0.035 m` (2 carriles de `0.20 m`) |
| **Estrechamiento** | `assets/props/roadBottleneck.ts` | `createBottleneckRoadProp()` | `0.472 m → 0.292 m × 1.00 m × 0.071 m` (2 a 1 carril) |
| **Auto** | `assets/props/car.ts` | `createCarProp({ color })` | `0.144 m × 0.228 m × 0.108 m` (eje frontal `+Z`) |
| **Camioneta** | `assets/props/pickup.ts` | `createPickupProp({ color })` | `0.148 m × 0.264 m × 0.122 m` (pickup, eje `+Z`) |
| **Paquete de datos** | `assets/props/dataPacket.ts` | `createDataPacketProp({ color })` | `0.088 m × 0.088 m × 0.089 m` (cubo redondeado) |
| **Tráfico y embotellamiento** | `assets/props/trafficScene.ts` | `createTrafficTestScene()` | Escena de prueba (`1.80 m`, 6 vehículos, Fluido / Embotellamiento) |
| **Flujo de paquetes** | `assets/props/packetFlowScene.ts` | `createPacketFlowTestScene()` | Escena de prueba (6 copias en cola + pérdida de paquete) |

Recursos compartidos de carretera y red:
- `assets/props/roadMaterials.ts`: constantes de escala (`ROAD_LANE_WIDTH = 0.20`, `ROAD_SURFACE_Y = 0.024`), paletas y geometrías/materiales compartidos entre copias para mantener bajo el consumo de memoria.
- `assets/props/trafficSim.ts`: simulación pura sin colisiones (`createTrafficSimState`, `stepTrafficSim`, `evaluatePacketFlow`).

### Orientación y cómo conectar tramos sin huecos

- **Eje hacia delante**: **`+Z`** en los tramos, en el Auto y en la Camioneta (faros delanteros hacia `+Z`, calaveras hacia `-Z`, flechas pintadas hacia `+Z`).
- **Empalme exacto**:
  - `Tramo recto` (`0.80 m`): entrada en `z = -0.40 m`, salida en `z = +0.40 m`.
  - `Estrechamiento` (`1.00 m`): entrada de 2 carriles en `z = -0.50 m` (perfil idéntico al tramo recto), salida de 1 carril en `z = +0.50 m`.
  - Para conectar un `Tramo recto` con un `Estrechamiento` sin huecos, separa sus centros **`0.90 m`** en `Z` (por ejemplo, tramo recto en `z = -0.60` y estrechamiento en `z = +0.30`; ambos se unen exactamente en `z = -0.20 m`).
  - Para encadenar dos tramos rectos, sepáralos exactamente **`0.80 m`** en `Z`.
- **Puntos de referencia para ANIMA**:
  - `bottleneck.waypoints` (y el subgrupo `anima_waypoints` dentro de `bottleneck.group`) expone las coordenadas locales exactas para animar vehículos en ANIMA:
    - `leftLaneEntry`: `(-0.10, 0.024, -0.50)`
    - `rightLaneEntry`: `(+0.10, 0.024, -0.50)`
    - `leftLaneMid` / `rightLaneMid`: inicio de la incorporación (`z = -0.15`)
    - `mergePoint`: punto de incorporación a carril único `(0.00, 0.024, +0.18)`
    - `exitPoint`: salida centrada `(0.00, 0.024, +0.50)`
  - También puedes consultar la curva exacta con `bottleneck.sampleLanePosition('left' | 'right', t)` (`t ∈ [0, 1]`).

### Cómo cambiar el color de vehículos y paquetes de forma independiente

Cada instancia reutiliza las geometrías y materiales secundarios compartidos, pero crea su propio material de carrocería/cubo (`bodyMaterial`) para que puedas cambiar el color de una copia sin afectar a las demás:

```ts
import {
  ROAD_SURFACE_Y,
  createCarProp,
  createPickupProp,
  createDataPacketProp,
  createStraightRoadProp,
  createBottleneckRoadProp,
} from '@/assets/props';

// Conectar tramo recto + estrechamiento sin huecos (unión en z = -0.20)
const straight = createStraightRoadProp();
straight.group.position.set(0, 0, -0.60);

const bottleneck = createBottleneckRoadProp();
bottleneck.group.position.set(0, 0, 0.30);

// Dos copias del mismo auto con colores independientes sobre la calzada
const carA = createCarProp({ color: '#f97316' });
carA.group.position.set(-0.10, ROAD_SURFACE_Y, -0.60);

const carB = createCarProp({ color: '#22c55e' });
carB.group.position.set(0.10, ROAD_SURFACE_Y, -0.40);
carB.setColor('#ef4444'); // Cambia solo carB; carA sigue naranja

// Camioneta pickup con el mismo eje frontal (+Z)
const pickup = createPickupProp({ color: '#0ea5e9' });
pickup.group.position.set(0.10, ROAD_SURFACE_Y, -0.80);

// Paquetes de datos: posición, escala, color y visibilidad independientes por copia
const packet1 = createDataPacketProp({ color: '#f97316' });
packet1.setInstancePosition(0, 0.018, -0.20);
packet1.setInstanceScale(1.0);

const packet2 = createDataPacketProp({ color: '#f43f5e' });
packet2.setInstancePosition(0, 0.018, -0.35);
packet2.setInstanceVisible(false); // Simular pérdida de paquete
```
