# Pedro 3D Studio — Human Evolution 2.0 (Animation & Interaction Engine)

## 1. Arquitectura de Animación e Interacción

Human Evolution 2.0 amplía **Human Studio** sobre la base modular de Pedro Unified Studio sin alterar Planet Studio, Micro Mundo ni las 18 secciones previas.

### Módulos principales
- `src/humanStudio/humanIK.ts`: Cinemática inversa analítica de 2 huesos para brazos (`solveTwoBoneArmIK`) y piernas (`solveTwoBoneLegIK`), postura sentada adaptable a altura de muebles (`computeSeatedFurnitureKinematics`) y pasos de escalera (`computeStairStepKinematics`).
- `src/humanStudio/humanAnimationEngine.ts`:
  - **Locomoción biomecánica**: ciclo asimétrico (apoyo 55% / balanceo 45%), transferencia lateral de peso en pelvis, balanceo pélvico y contragiro lumbar, compensación de planta del pie para evitar deslizamiento e inversión de rodillas, y retardo natural del braceo.
  - **12 interacciones físicas con contacto coherente**: `abrazar`, `estrechar_manos`, `sentarse_muebles` (silla, sofá, banco), `acostarse_levantarse`, `recoger_suelo`, `entregar_objeto`, `abrir_cerrar_puerta`, `comer_beber`, `usar_telefono`, `cargar_caja`, `empujar_arrastrar`, `subir_bajar_escaleras`.
  - **Transiciones suaves y evaluación determinista**: mezcla de instantáneas de pose (`blendHumanPoseSnapshots`) con duración y curva configurables (`smoothstep`, `ease_in_out`, `spring_damped`), conservando la evaluación determinista por `timeSec`.
  - **Editor de clips con fotogramas clave reales**: interpolación entre múltiples fotogramas clave de posición/rotación raíz, 17 articulaciones, expresiones, visemas, mirada, poses de manos y objetivos IK, reutilizable entre Elena, Daniel, Pedro y personajes personalizados.
- `src/humanStudio/humanCinematicDemo.ts`: Escena cotidiana determinista de 18 segundos protagonizada por **Elena, Daniel y Pedro** en 4 actos (entrada por puerta, saludo y conversación con miradas, sentarse y entrega de taza, reacción grupal con teléfono).
- `src/humanStudio/humanGlbAnimationBaker.ts`: Hornea clips procedurales y clips de la línea temporal en `THREE.AnimationClip` (`VectorKeyframeTrack` + `QuaternionKeyframeTrack`) optimizados e incrustados directamente en el archivo `.glb` exportado.

## 2. Exportación GLB Animado vs. Motor Procedural

| Propiedad | ¿Se traslada en `.glb`? | Detalle técnico |
| --- | --- | --- |
| Jerarquía de 17 articulaciones (`Pelvis`..`Ankle_R`) | **Sí (horneado)** | Pistas TRS (`VectorKeyframeTrack` / `QuaternionKeyframeTrack`) muestreadas de forma determinista (24 fps) y optimizadas. |
| 6 Sockets (`Socket_HandR/L`, `Head`, `Back`, `Waist`, `Chest`) | **Sí** | Nodos nombrados dentro de la jerarquía del rig. |
| Clips personalizados de línea temporal | **Sí (horneado)** | Se hornean al seleccionar "Clip personalizado activo" en Exportar; también se guardan editables en `.pedroClip.json` y `.pedroCharacter.json`. |
| Expresiones faciales, visemas y mirada | **Parcial** | Las transformaciones resultantes se hornean en los nodos durante el muestreo; el control interactivo continuo por capas y las microexpresiones requieren el motor procedural. |
| IK dinámico de 2 huesos en tiempo real | **Parcial** | La postura resuelta se hornea por fotograma en el GLB; adaptar dinámicamente brazos/piernas a nuevos objetos o muebles en otro motor requiere el solver procedural. |
| Física secundaria de cabello/viento y lip-sync por audio | **Solo procedural** | Se conservan como metadatos en `.pedroCharacter.json` y `.anima3d-package.json`. |

## 3. Estado de Integración con ANIMA 3D Studio

El paquete sidecar `.anima3d-package.json` (schema v2, `evolutionVersion: "2.0"`) y el archivo `.glb` con clips horneados siguen las convenciones de ejes (+Y arriba, +Z frente, metros, pies en `y = 0`) y nomenclatura de nodos definida para el estudio.

**Nota de verificación honesta**: No se declara compatibilidad completa certificada con ANIMA 3D Studio hasta realizar y confirmar una prueba real de importación de un `.glb` horneado y su paquete sidecar directamente dentro de la aplicación ANIMA 3D Studio.
