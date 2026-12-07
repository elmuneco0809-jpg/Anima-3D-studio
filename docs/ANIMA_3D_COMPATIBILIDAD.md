# Compatibilidad y Esquemas · ANIMA 3D Studio (Vol. 01)

Guía técnica de compatibilidad modular entre el Visualizador 3D de Pedro, los personajes humanos ANIMA, el sistema de vestuario (`OutfitConfig`) y la exportación de paquetes 3D (`anima-3d-asset-bundle`).

---

## 1. Esquema de Vestuario (`OutfitConfig`)

Todas las prendas históricas utilizan exactamente el esquema existente definido en `assets/wardrobe/outfitConfig.ts`:

```json
{
  "format": "pedro-outfit-config",
  "schemaVersion": 1,
  "id": "outfit-hist-legionario_romano",
  "name": "Legionario romano",
  "professionPresetId": "legionario_romano",
  "slots": {
    "cabeza": {
      "slotId": "cabeza",
      "itemId": "casco_legionario",
      "primaryColor": "#9ea6b2",
      "secondaryColor": "#b98b3c",
      "material": "metalico",
      "anchorPoint": "cabeza",
      "visible": true
    }
  }
}
```

### Puntos de anclaje compatibles
El ensamblador `assets/civilizations/historicalWardrobeBuilder.ts` adjunta las mallas 3D a los mismos huesos/anclas usados por `WardrobeBuilder.ts` en **Pedro**, **Daniel**, **Elena**, **Leo**, **Rosa** y humanos personalizados:
- `cabeza`, `cuello`, `pecho`, `espalda`, `cintura`, `piernas`, `pies`
- `mano_der`, `mano_izq`, `ambas_manos` (con convención anatómica verificada: `+X` = lado izquierdo del personaje = índice `1` en `CustomHumanBuilder`, `-X` = lado derecho = índice `0`).
- **Seguridad facial:** Los cascos (`casco_legionario`, `casco_oficial`, `casco_bizantino`), coronas (`corona_laurel`) y diademas (`diadema_ciudadana`) mantienen abertura frontal y elevación superior para que las expresiones faciales, cejas, ojos y boca permanezcan visibles durante animaciones y grabaciones.

---

## 2. Esquema de Exportación ANIMA 3D (`anima-3d-asset-bundle`)

Definido en `assets/civilizations/animaExport.ts` mediante `serializeObject3DToAnimaBundle` y `reconstructObject3DFromAnimaBundle`:

```ts
export interface AnimaAssetExportBundle {
  format: 'anima-3d-asset-bundle';
  version: string; // CIVILIZATION_SYSTEM_VERSION
  exportedAt: string;
  id: string;
  name: string;
  category:
    | 'personaje_historico'
    | 'vestuario_historico'
    | 'objeto_historico'
    | 'escenario_historico'
    | 'bano_moderno'
    | 'ruta_comercial';
  compatibleAnimations: string[];
  dependencies: string[];
  configs: Record<string, unknown>;
  materials: SerializedAnimaMaterial[];
  root: SerializedAnimaMeshNode;
  stats: {
    meshCount: number;
    vertexCount: number;
    triangleCount: number;
  };
}
```

- Cada nodo conserva `position`, `rotation`, `scale`, `materialId` y atributos de geometría (`position`, `normal`, `uv`, `index`).
- La función `reconstructObject3DFromAnimaBundle(bundle)` permite reconstruir íntegramente un `THREE.Group` a partir del JSON exportado, preservando conteo de mallas, materiales PBR y transformaciones.

---

## 3. Red Comercial (`TradeRouteNetwork`)

Persistida en `localStorage` (`pedro_visor_trade_routes_v1`) con soporte de importación/exportación JSON y edición interactiva en `TradeRouteMapModal.tsx`:
- **Nodos (`TradeCityNode`):** `id`, `name`, `xNorm`, `yNorm`, `civilization`, `specialty`.
- **Rutas (`TradeRouteEdge`):** `id`, `fromCityId`, `toCityId`, `label`, `goods`, `mode` (`'maritima' | 'terrestre'`), `animated`, `color`.

---

## 4. Resolución de Personajes en `Historia` y `Baño Moderno`

1. En escenarios históricos (`constantinopla`, `foro_romano`, `campamento_legiones`, `construccion_historica`), el personaje seleccionado (`pedro`, `daniel`, `elena-adult-f`, `leo`, `rosa` o humano personalizado) recibe el preset histórico del arquetipo activo sin mutar de forma permanente el vestuario guardado del usuario en `Vestidor` ni `localStorage`.
2. Al entrar en `bano_moderno`, se respeta el vestuario propio actual del actor seleccionado (`builtInOutfits[actorId]` o `pedroOutfit`) evitando armaduras romanas en el lavabo.
3. Al salir de la sección `historia`, Pedro restaura automáticamente su `pedroOutfit` vigente.
