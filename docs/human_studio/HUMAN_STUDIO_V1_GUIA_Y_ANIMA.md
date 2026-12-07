# Visualizador 3D de Pedro — Human Studio v1.0 & Compatibilidad ANIMA 3D Studio

Fecha: diciembre de 2026  
Formato de personaje editable: `.pedroCharacter.json` (`format: "pedro-human-character"`, `schemaVersion: 2`)

## 1. Estándar Visual: Stylized Low-Poly Human Design
Todos los personajes humanos principales (**Daniel**, **Elena**, **Pedro**, **Leo**, **Rosa**) y todos los personajes creados en **Taller → Creador humano (Human Studio)** utilizan el motor modular `StylizedHumanBuilder`:
- **Proporciones estilizadas limpias** (`heightMeters` real en metros, pies apoyados en `y = 0`).
- **Rostro articulado expresivo**: cráneo esculpido no esférico, nariz tridimensional, orejas esculpidas, ojos profundos con doble reflejo especular (*catchlights*), párpados, pestañas, cejas esculpidas, boca con cavidad interna, dientes y lengua animables, además de textura procedural de piel (pecas, rubor, arrugas, ojeras, lunares, barba incipiente).
- **Cabello 3D por mechones**: mechones extruidos con volumen y soporte de movimiento secundario con amortiguación (*coleta alta ondulada de Elena* con liga morada, *cabello despeinado por capas de Daniel*, *cabello clásico ordenado de Pedro* y 28 estilos totales).
- **Manos de 5 dedos articulados**: palma esculpida + pulgar, índice, medio, anular y meñique con 14 poses y control individual en Modo Pro + nodo `graspAnchor` para sujeción de objetos.
- **Vestuario por capas y accesorios**: camisa abierta sobre playera (Elena), camiseta con mangas dobladas (Daniel), polo corporativo IntechNology con cangurera de herramientas (Pedro), pantalones cargo/rectos/jeans/shorts/falda, calzado detallado y 12 accesorios.
- **Modo Comparar Clásico vs Nuevo**: permite visualizar lado a lado el modelo clásico original frente al nuevo estándar Human Studio v1.0.

## 2. Convenciones para Exportación a ANIMA 3D Studio
Al exportar un personaje desde **Human Studio → Exportar**:
- **Modelo 3D**: `.glb` (glTF 2.0 binario).
- **Editable**: `.pedroCharacter.json` (v2; también importa y migra automáticamente archivos legacy v1 `anima-character-config`).
- **Sidecar ANIMA 3D**: `.anima3d-package.json` (`format: "anima-3d-human-package"`, `schemaVersion: 2`).

### Convenciones espaciales y jerarquía canónica
- **Unidades**: metros (`1.0` unidad = `1.0 m`).
- **Orientación**: `+Y` arriba, `+Z` frente, sistema derecho (*right-handed*).
- **Origen**: centro inferior entre ambos pies (`y = 0`).
- **Compatibilidad multiescala**: listo para escala humana estándar (`1.0`) y escala reducida en Micro Mundo (`0.0028` – `1.0`).
- **Jerarquía de nodos**: `Root → Pelvis → Spine → Chest → Neck → Head`, `Shoulder_L/R → Elbow_L/R → Wrist_L/R → Hand_L/R`, `Hip_L/R → Knee_L/R → Ankle_L/R`, y pivote dinámico de cabello `Ponytail_DynamicPivot`.

## 3. Alcance Verificado y Transparencia Técnica
- **Sincronización labial**: los 13 visemas clave funcionan de forma determinista y directa. Al subir un archivo local WAV/MP3 en la pestaña *Voz*, la animación labial usa **sincronización aproximada por amplitud** en tiempo real (no transcripción fonética automática por IA).
- **Semejanza familiar**: herramienta artística visual para mezclar proporciones y paletas entre dos personajes; no es una simulación genética.
- **Rendimiento y LOD**: 4 perfiles de calidad (`Vista móvil`, `Equilibrado`, `Cinematográfico`, `Multitud`) y 3 niveles LOD (`LOD0`, `LOD1`, `LOD2`) con política estricta de **1 solo contexto WebGL activo**.
