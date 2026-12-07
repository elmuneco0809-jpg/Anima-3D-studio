# Formato de Intercambio y Exportación — ANIMA 3D Studio

**Formato:** `anima-3d-urban-narrative-exchange`  
**Versión de esquema:** `1.0.0`  
**Generador:** `buildUrbanAnimaExchangePackage()` y `exportObject3DToGlb()` en `assets/urban/urbanAnimaExchange.ts`.

---

## 1. Principios de Compatibilidad Real

Esta expansión no limita la interoperabilidad a un simple volcado JSON de etiquetas. Entrega dos mecanismos complementarios:

1. **Geometría 3D estándar binaria (`.glb`):** Exportación real mediante `GLTFExporter` de Three.js directamente desde la escena activa en `UrbanNarrativeViewport` (botón **«Exportar .GLB»** en la pestaña *Timeline / Exp.*), importable en ANIMA 3D Studio, Blender, Godot o cualquier motor compatible con glTF 2.0.
2. **Paquete de Intercambio Versionado (`.json`):** Archivo `ANIMA_3D_UrbanNarrative_ExchangePackage_v1.json` con definiciones completas de recursos, constructores, parámetros, rigs, pistas de línea temporal, catálogo de actuaciones y los 5 proyectos Demo A–E reconstruibles.

---

## 2. Estructura del Paquete JSON

```json
{
  "format": "anima-3d-urban-narrative-exchange",
  "version": "1.0.0",
  "exportedAt": "ISO-8601",
  "sourceEngine": "Visualizador 3D de Pedro (React + Three.js)",
  "targetEngine": "ANIMA 3D Studio",
  "engineDifferencesAndAdapters": [ ... ],
  "assets": [
    {
      "id": "sector_a_residencial | vivienda_daniel_elena | medico | automovil | ...",
      "category": "city_sector | interior | character_archetype | wardrobe | vehicle | brain_science | tv_system",
      "version": "1.0.0",
      "constructorModule": "assets/urban/...",
      "constructorExport": "buildModularCityStage | buildNarrativeInterior | ...",
      "rigSpec": { ... },
      "supportedAnimations": [ ... ],
      "configurableParams": { ... },
      "dependencies": [ ... ],
      "engineMapping": {
        "pedroVisor3D": "...",
        "anima3DStudioTarget": "...",
        "interoperableFormat": "glTF/GLB + JSON"
      }
    }
  ],
  "performanceEngineCatalog": {
    "expressions": [ ... ],
    "gazeModes": [ ... ],
    "fatiguePresets": [ ... ],
    "animations": [ ... ],
    "interactions": [ ... ],
    "directorCameras": [ ... ],
    "audioChannels": [ ... ],
    "timelineTracks": [ ... ],
    "cityEvolutionStates": [ ... ],
    "performanceProfiles": [ ... ]
  },
  "includedDemoProjects": [ "DEMO A", "DEMO B", "DEMO C", "DEMO D", "DEMO E" ]
}
```

---

## 3. Diferencias de Motor y Adaptadores Documentados

El campo `engineDifferencesAndAdapters` declara explícitamente qué requiere adaptación al migrar entre el Visualizador 3D de Pedro y ANIMA 3D Studio:

| Área | Visualizador 3D de Pedro | Adaptador requerido en ANIMA 3D Studio |
| :--- | :--- | :--- |
| **Rig humano y pose** | Jerarquía procedural `AnimaCharacterBuilder` / `CustomHumanBuilder` sin contornos por defecto, dirigida por `applyUrbanPoseToHumanRig`. | Mapear ángulos de `UrbanRigPose` (pelvis, columna, cabeza, brazos y flexión de codo) y `UniversalFacialState` al esqueleto/blendshapes destino de ANIMA 3D Studio. |
| **Geometría instanciada** | `THREE.InstancedMesh` para farolas, árboles, residuos, ventanas y ciudadanos de fondo. | Expandir o importar mediante `GLTFExporter` (`.glb`) o reconstruir instancias leyendo `CityEnvironmentParams` y `ActiveCitySectorsMap`. |
| **Pantalla TV 3D** | `THREE.CanvasTexture` procedural (`TvBroadcastSystem`) o `VideoTexture`. | Reenlazar la textura del plano `LivingRoomTV` / `StudioScreen` al compositor de video de ANIMA 3D Studio. |
| **Percepción alterada POV** | Capa óptica CSS + visibilidad condicionada de `SubjectiveAmbiguousSilhouette` y desplazamiento de cuadro solo cuando `isSubjectivePov === true`. | Conectar `EvaluatedPerceptionOutput` al grafo de postprocesado de cámara subjetiva en ANIMA 3D Studio manteniendo apagado el nodo en cámaras externas. |
| **Lip-Sync y audio** | `visemas_fonemas` (cues explícitos) y `amplitud_aproximada` (envolvente 20 Hz) en 6 canales. | Consumir `VisemeCuePoint[]` en el track de visemas de ANIMA o enlazar el archivo WAV/MP3 original. |
