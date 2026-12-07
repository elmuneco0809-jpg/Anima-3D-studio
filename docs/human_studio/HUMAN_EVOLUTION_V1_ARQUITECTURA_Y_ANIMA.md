# PEDRO 3D STUDIO — HUMAN EVOLUTION — Modular Character System V1.0

## 1. Arquitectura Modular Universal

**Human Evolution V1.0** evoluciona directamente `src/humanStudio/` dentro de **Pedro Unified Studio** (Taller → Human Studio) sin duplicar motores ni afectar el resto de secciones (Planet Studio v1.0, Animales, Criaturas, Micro Mundo, Narrativa, Subtítulos y Video Studio).

La arquitectura separa de forma estricta cinco capas independientes:

1. **Identidad y Anatomía (`identity`, `body`, `face`, `eyes`, `skin`, `facialHair`)**:
   - Define el ADN visual del personaje (proporciones reales en metros, forma craneal y mandibular, iris, pecas/rubor/arrugas, voz y personalidad).
   - **Nunca se altera** al cambiar de vestuario, peinado o accesorios.
2. **Cabello Modular Universal (`src/humanStudio/humanHairBuilder.ts`)**:
   - Más de 26 peinados 3D volumétricos compatibles con cualquier humano, con ajustes de color, volumen, largo, **posición vertical (Y)**, **posición frontal/trasera (Z)**, **escala universal** y movimiento secundario amortiguado ante viento y locomoción.
3. **Vestuario Modular por Capas (`src/humanStudio/humanIK.ts` + `StylizedHumanBuilder.ts`)**:
   - Motor determinista de capas (`computeWardrobeBodyMask`): capa base/interior (`ropa_interior`), camiseta interior, camisa abierta/chamarra/abrigo con geometría hueca frontal (`createOpenJacketLoftGeometry`) sin abultamiento ni Z-fighting, vestido de una pieza (`vestido`), pantalones rectos/cargo/shorts/falda, calzado y 12 accesorios 3D (incluidos collar, audífonos y cubrebocas).
   - **Conjuntos reutilizables independientes (`HumanReusableOutfitPreset`, formato `pedro-human-outfit`)**: 8 conjuntos universales integrados + biblioteca editable del usuario + exportación/importación `.pedroOutfit.json`, transferibles entre Elena, Daniel, Pedro o cualquier personaje personalizado mediante `applyOutfitPresetPreservingIdentity`.
4. **Rig Facial Expresivo V1.0 (`StylizedHumanBuilder.ts`)**:
   - **27 expresiones combinables** (incluyendo *Asco*), arcos oculares curvos para sonrisa feliz (*Alegre* / *Risa*), **asimetría independiente de cejas y boca** (`browAsymmetry`, `mouthAsymmetry`), **párpados superior e inferior independientes** (`eyelidUpper`, `eyelidLower`), apertura manual mandibular, 13 visemas de sincronización labial y mirada direccional.
5. **Rig Corporal, Sockets Reutilizables e IK Analítica (`src/humanStudio/humanIK.ts`)**:
   - **6 sockets nombrados** en todo humano (`Socket_HandR`, `Socket_HandL`, `Socket_Head`, `Socket_Back`, `Socket_Waist`, `Socket_Chest`).
   - **IK analítica de 2 huesos para ambos brazos (`solveTwoBoneArmIK`)**: permite sostener teléfono, taza, botella, herramientas, abrir puerta o cargar una caja con ambas manos sin objetos flotando.
   - **Anclaje de pies al suelo (`computeGroundedPelvisY`)**: impide que el calzado se hunda bajo `y = 0` durante sentarse, agacharse, saltar o caminar.
   - **18 poses cotidianas y 26 modos de locomoción**, además de manos articuladas de 5 dedos (14 poses + control por dedo).

---

## 2. Escena de Demostración (3 Actores)

Desde la barra superior de **Human Studio** (`Demo Evolución (3)`), o mediante `?section=creador&humanDemo=evolution`, el estudio monta simultáneamente a **Elena, Daniel y Pedro** en 4 cuadros demostrativos:

1. **Identidad Oficial**: Elena, Daniel y Pedro con su diseño estilizado low-poly oficial, paleta limpia sin contornos negros y proporciones coherentes.
2. **Cambio de Vestuario**: misma identidad facial intacta con conjuntos universales (Vestido, Ejecutivo Formal, Científico).
3. **Peinados y Expresiones**: intercambio de peinados modulares y expresiones asimétricas (*Sorpresa*, *Determinación asimétrica* y *Risa*).
4. **Animaciones y Sockets IK**: Elena usando teléfono con IK en `Socket_HandR`, Daniel caminando con mochila acoplada en `Socket_Back` y Pedro bebiendo de una taza en `Socket_HandR`.

---

## 3. Interoperabilidad con ANIMA 3D Studio

Al exportar desde la pestaña **Exportar** de Human Studio se generan activos listos para producción futura en **ANIMA 3D Studio**:

- **`.glb`**: jerarquía 3D estándar (+Y arriba, +Z frente, escala real en metros) con nodos de esqueleto y los 6 sockets `Socket_*` incluidos.
- **`.pedroCharacter.json` (v2)**: perfil editable completo con migración automática de archivos legacy v1.
- **`.pedroOutfit.json` (v1)**: paquete portátil de conjunto reutilizable independiente del personaje.
- **`.anima3d-package.json` (sidecar v2 · `evolutionVersion: "1.0"`)**: metadatos estructurados con jerarquía ósea, tabla de sockets (`sockets`), capas de vestuario (`modularWardrobe`), configuración modular de cabello (`modularHair`), capacidades del rig (`rigCapabilities`), lista de expresiones/visemas/locomoción y grafo de dependencias (`dependencies`).

---

## 4. Ruta de Evolución Futura (Fase 2)

De forma transparente, las siguientes mejoras quedan preparadas para futuras fases sin romper la compatibilidad de esquemas V1.0:

- Retargeting automático de clips BVH/GLTF externos sobre el mapa óseo unificado.
- Simulación ligera de colisión cabello-hombros y telas dinámicas (faldas/abrigos) en GPU.
- Fonemas automáticos a partir de transcripción de audio para complementar la aproximación por amplitud en tiempo real.
