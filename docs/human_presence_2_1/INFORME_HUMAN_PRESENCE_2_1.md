# HUMAN PRESENCE 2.1 — Informe técnico

**Proyecto:** vizualisador 3D (Pedro Unified Studio) · **Fecha:** diciembre de 2026
**Alcance:** rostro, boca integrada, labios, mandíbula y visemas, ojos y miradas, expresiones coordinadas, cuerpo y
manos conversacionales, y la producción nueva «Plática antes de entrar» (Elena y Daniel).
**Principio rector:** evolución de los personajes, no reemplazo. Se mantiene el estilo low poly estilizado y legible en
móvil, sin hiperrealismo ni mallas pesadas.

---

## 1. Resumen

| Área | Antes (HP2.0) | Después (HP2.1) |
|---|---|---|
| Boca | Grupo de mallas sueltas **delante** de la piel (tubos, elipsoide oscuro, dientes en cajas, disco de «O»): boca flotante | **Una sola malla de cabeza** con parche radial de boca, rendija labial real, labios esculpidos en la piel y bolsa bucal cerrada |
| Mandíbula | Solo giraba dientes y lengua; la barbilla no se movía | Morph `jawOpen` sobre la bisagra ATM + dientes inferiores y lengua en la **misma** bisagra y ángulo |
| Visemas | Uno discreto por cuadro; MBP no cerraba si la emoción abría la boca | Coarticulación (`blendVisemeCues`, anticipación y mezcla) y MBP/press que **cierra siempre** |
| Ojos felices | Se ocultaban globos y párpados y aparecían arcos negros (calcomanía) | Párpados esferoidales reales + mejillas; sin intercambio de mallas |
| Cejas y frente | El cabello tapaba las cejas (nacimiento del pelo en y≈0.07 con la ceja en 0.077) | Línea de nacimiento conformada a la piel real: pelo desde y≈0.104–0.110 |
| Mirada | Dardo senoidal; sin objetivo 3D | Mirada a objetivos 3D (la cabeza del otro), sacadas, desvío al pensar y acoplamiento párpado-ojo |
| Parpadeo | Periódico | Determinista e irregular (12–32/min), cierre rápido y apertura lenta, dobles, ritmo propio por personaje |
| Cuerpo | Poses fijas de actuación; IK heurística imprecisa cerca de la línea media | Capa conversacional con peso, respiración, gestos de ritmo, escucha y 13 acciones, más **IK analítica exacta** |
| Triángulos | Elena 11 974 · Daniel 9 998 · Pedro 9 810 | Elena 11 858 · Daniel 9 882 · Pedro 9 694 (**menos** que antes; mismo método: hoja QA LOD0) |

Validación: **362/362 pruebas** aprobadas (336 previas + 26 nuevas de HP2.1), `tsc` y `vite build` correctos, y
render QA de rostro, cuerpo y producción (capturas en `docs/human_presence_2_1/capturas/`).

---

## 2. Diagnóstico: causas reales

La auditoría se hizo renderizando (hojas QA en `scripts/faceQa/`) y leyendo el código de construcción del rig:

1. **Boca flotante.** La cabeza era una esfera deformada cerrada, sin abertura bucal. La «boca» era un `MouthRig` de
   piezas superpuestas: labios-tubo a +4.5 mm, cavidad como elipsoide oscuro opaco sobre la piel, dientes en cajas
   delante y la «O» de sorpresa como disco y toro a +7.5 mm. Esta última era una calcomanía literal que se cambiaba
   por visibilidad, así que saltaba de golpe. En vista de 3/4 la boca se despegaba del rostro.
2. **Mandíbula desconectada.** `jawPivot` rotaba dientes y lengua, pero la piel de la barbilla quedaba estática; el
   labio inferior se deslizaba sobre piel inmóvil.
3. **MBP sin cierre.** `lipPress` existía en la tabla de visemas pero no se usaba: con alegría (mandíbula 0.18) la
   boca no se cerraba en /m/, /b/ y /p/.
4. **Ojos «^ ^».** Con alegría o risa ≥ 0.62 se ocultaban los ojos y se mostraban arcos negros.
5. **Esclerótica sobre el párpado al sonreír.** El párpado era un elipsoide escalado (1, 0.8) que giraba como sólido
   rígido: su eje corto dejaba asomar la esclerótica. La prueba de contención falla con la geometría vieja (1.186).
6. **Cejas tapadas por el pelo.** El frente del casquete de cabello no seguía la piel real.
7. **Caja de la cabeza inflada.** `computeBoundingBox()` de three.js suma los morph targets relativos: la cabeza
   crecía 6 cm (calvo de 1.85 m en vez de 1.75 m) y desajustaba encuadres y alturas.
8. **Cuerpo rígido.** Las producciones aplicaban una expresión, un visema discreto y yaw/pitch fijos. La IK del brazo
   del builder es heurística y no alcanza objetivos cerca de la línea media (manos juntas, teléfono).

---

## 3. Arquitectura nueva (permanente y reutilizable)

### 3.1 Rostro
- **`src/humanStudio/humanFaceMesh.ts`**: cabeza en una sola malla. Rejilla lat-long no uniforme, más densa en el
  rostro. Parche radial de boca en anillos (tipo orbicular) con hendidura real (vértices superior e inferior
  separados). Labios esculpidos con color por vértice (piel → bermellón → labio interno) y saco bucal continuo.
  - **13 morphs** con normales: jawOpen, smileL/R, frownL/R, pucker, wide, press, lowerLipTuck, upperLipRaise,
    chinRaise y mouthShiftL/R.
  - `FACE_JAW_MAX_RAD = 0.26`. Al hablar la apertura queda entre 5° y 11°.
  - La caja envolvente se calcula como reposo ∪ cada morph por separado.
  - Triángulos de la cabeza por LOD: **2 368 / 1 376 / 688**.
- **`humanFaceSolver.ts`** (puro y probado): convierte expresiones, visemas coarticulados y canales directos en pesos
  de morph, mandíbula, párpados y cejas. Resuelve la competencia sonrisa/U (pucker), el pliegue de FV, la asimetría
  de la vergüenza y el ceño de la tristeza.
- **Ojos**:
  - Párpados esferoidales (y = z) que giran alrededor de su eje: `UPPER_LID_OPEN_RAD = -1.19` y
    `LOWER_LID_OPEN_RAD = 0.92`.
  - Esclerótica (1.06, 0.84, 0.74). La contención se comprobó en yaw ±0.42, pitch ±0.3 y 7 estados de párpado.
- **Cabello**: `hairlineSpecForStyle` y `applyHairline`. `createFrontSurfaceSampler` invierte el escultor para que
  el frente del casquete nazca de la piel real.
- **`humanFacePerformance.ts`**: parpadeo natural, sacadas, desvíos de mirada, asentimientos ligados al habla y
  `blendVisemeCues` (anticipación y suma ≤ 1). Todo es determinista, así que la exportación reproduce exactamente
  la vista previa.

### 3.2 Cuerpo y manos — `src/humanStudio/humanConversationBody.ts`
- **Temperamentos** con energía, nerviosismo, calidez, escala de gesto y mano dominante: `daniel_nervioso`,
  `elena_tranquila` y `neutro`.
- **Capas**:
  - cambio de peso y respiración;
  - gestos de ritmo ligados a la energía real del habla;
  - escucha activa (asentir, inclinar, acercarse);
  - desvío de mirada al pensar;
  - seguimiento de cabeza.
- **13 acciones** con envolventes suaves: ajustar ropa, mirar el teléfono, guardarlo, manos nerviosas, manos juntas,
  saludar, risa, suspiro, rascarse la nuca, tocar el brazo del otro, señalar, **tomar manija** (nueva: agarre
  cilíndrico, IK a la manija real e inclinación del torso según la distancia) y sentarse (cinemática real de asiento
  con las manos sobre los muslos).
- **IK analítica exacta de dos huesos** (`solveArmJointsExact`) con polo de codo por acción y mezcla por cuaterniones
  desde la pose colgante.
- **Anclaje de objetivos** (`ArmTarget.anchor`):
  - `'torso'`: objetivos definidos respecto al cuerpo de pie que acompañan el desplazamiento real de la pelvis
    (sentarse, cambiar el peso).
  - `'root'`: objetivos absolutos (el brazo del otro, una manija, los muslos).
- **Salidas**:
  - `armActive{L,R}`: mantiene el balanceo de brazos del ciclo de marcha cuando las manos están libres
    (`PhysicalActorFrame.locomotionArmsWeight`).
  - `handTargets`: para cámaras de plano de manos y utilería.
- **Dedos**: mezcla de poses por mano (`HumanHandPoseId`) más ajuste fino por dedo.

### 3.3 Producción y motor de cine (genérico)
- `Frecuencia404Project` acepta:
  - `customSfxCues`, con anclas `after_last_dialogue` que siguen la duración real del diálogo;
  - `tailPaddingSec`.
- Escena evaluada:
  - `EvaluatedFrecuencia404Actor.holdingPhone`;
  - `EvaluatedFrecuencia404Scene.setState.doorOpen`.
- `Frecuencia404Viewport`:
  - `environment` (`'observatorio'` por defecto, o `'entrada_calida'`);
  - `characterLod`;
  - teléfono low poly en el socket de cada mano;
  - puerta animada;
  - sombras siempre activas en el set exterior (sin ellas los pies «flotan»).
- `Frecuencia404Workspace`: configuración por variante (`VARIANT_META`). Frecuencia 404, Voz Viva y la nueva
  producción comparten timeline, mezcla, subtítulos y exportador universal.

---

## 4. Producción «Plática antes de entrar»

- **Ruta:** Filmoteca → «Plática antes de entrar», o `?production=platica_entrada`.
- **Duración real:** **51.0 s**, medida con Voice Engine 2.0 y el Dialogue Scheduler. Son 12 líneas, con 0 solapes y
  19 planos; el más corto dura 1.40 s.
- **Set** (`entradaCalidaSet.ts`):
  - fachada de estuco con vano real, puerta de bisagra derecha que abre hacia dentro e interior iluminado;
  - toldo, letrero «La Aurora», ventanas cálidas con jardineras, faroles con parpadeo leve y guirnalda de focos;
  - banca de madera, macetas, banqueta, calle y luz de atardecer.

### 4.1 Guion final (ajuste mínimo: un saludo inicial que motiva la llegada)
| # | Personaje | Línea | Actuación |
|---|---|---|---|
| 1 | Elena | ¡Hola! ¿Llevas mucho esperando? | Alegría sutil, saludo con la mano |
| 2 | Daniel | No, no… bueno, un poquito. | Nervios, se rasca la nuca, vergüenza |
| 3 | Daniel | ¿Sí nos vemos bien o todavía parece que vine a una entrevista? | Se acomoda la camisa |
| — | (pausa) | | Elena lo mira de arriba abajo (la mirada baja por la ropa y vuelve a sus ojos) |
| 4 | Elena | Un poco… pero ya vas mejorando. | Humor, manos juntas |
| 5 | Daniel | Qué alivio, porque llevo como diez minutos practicando qué decir. | Suspiro de alivio |
| — | (Elena sonríe) | | Plano de reacción |
| 6 | Elena | Se nota. | Daniel ríe tímido (reacción) |
| 7 | Daniel | Oye. | Afecto |
| 8 | Elena | ¿Qué? | Curiosidad |
| 9 | Daniel | Si hago el ridículo… disimula que me conoces. | Manos nerviosas |
| 10 | Elena | [risa] No prometo nada. | Ríe y le toca el brazo; Daniel mira su mano y suspira tranquilo |
| — | (pausa de 2.9 s) | | Plano a dos cálido |
| 11 | Elena | ¿Entramos? | Señala la puerta |
| — | (Daniel sonríe) | | |
| 12 | Daniel | Sí. Ahora sí. | Alegría y alivio |
| — | Final | | Daniel toma la manija y empuja la puerta, le cede el paso; entran juntos; fundido |

**Arranque (0–8.7 s):** Daniel espera en la banca mirando el teléfono, lo guarda en el bolsillo, se levanta y camina.
Elena llega caminando desde la calle. Daniel se acomoda la camisa y suspira.

### 4.2 Planos (§14)
Plano general de apertura → plano de manos (teléfono al bolsillo) → plano medio de Daniel → plano a dos de la llegada
→ sobre el hombro de Elena → primer plano de Daniel → plano medio a dos → primer plano de Elena → sobre el hombro de
Daniel → reacción de Elena → reacción de Daniel → plano cerrado a dos → primer plano de Daniel → primer plano de
Elena riendo → plano de manos (toque) → plano a dos → sobre el hombro de Elena → primer plano de Daniel (contrapicado
leve) → plano medio general (puerta) → plano general final de la entrada.

Los planos se calculan con las posiciones reales de los actores en cada cuadro. Los cortes de menos de 1.3 s se
fusionan con el plano anterior en lugar de cortar rápido.

### 4.3 Audio
- Voz 2.0 ES-MX con emociones e intensidad por línea.
- Tema acústico cálido: guitarra, piano y campanas.
- Ambiente: brisa, aves y autos lejanos con efecto Doppler.
- Foley: pasos de ambos, ropa, suspiro y la puerta, anclados a la duración real del diálogo.
- Ducking del mezclador con prioridad a los diálogos.

---

## 5. Validación (resultados reales)

### 5.1 Pruebas automáticas — 362/362
- `humanPresence21.test.ts` (14) — rostro:
  - malla por LOD (13 morphs, finita, triángulos acotados, caja ajustada);
  - solver (cierre MBP con alegría y risa, competencia U/sonrisa, FV, valores acotados en todas las
    combinaciones, asimetría, ceño);
  - contención de párpados;
  - raycast de la línea del pelo;
  - parpadeo, sacadas, asentimientos y coarticulación.
- `humanConversationBody.test.ts` (7) — cuerpo:
  - determinismo y valores finitos en las 13 acciones;
  - envolventes;
  - **la palma llega al objetivo con la cinemática real del rig**: error < 3 cm en `tocar_brazo` y `tomar_manija`
    (Elena y Daniel) y en manos juntas sobre la línea media;
  - la mano acompaña a la pelvis al sentarse;
  - brazos libres sin acciones y teléfono que se suelta al guardarlo;
  - movimiento de cabeza al escuchar y al hablar (no estatua).
- `platicaEntrada.test.ts` (5) — producción:
  - 45–70 s, 12 líneas sin solapes, exportable y subtítulos limpios con el guion del usuario;
  - planos contiguos de ≥ 1.3 s que incluyen los 10 tipos exigidos;
  - **en cada línea el hablante tiene visemas activos en más del 45 % de la línea y el que escucha mira al
    hablante**;
  - cuadros finitos cada 0.25 s, teléfono al inicio, puerta que abre y personajes que entran por el vano;
  - apertura de puerta sin saltos de velocidad y manija coherente con el set.
- Pruebas actualizadas al nuevo rostro: `saltoMirador.test.ts` (sin calcomanías; párpados y morphs reales) y
  `humanStudio.test.ts` (32 expresiones).
- `tsc --noEmit` y `vite build` correctos.

### 5.2 Render QA y defectos encontrados (y corregidos de raíz)
Se renderizaron 25 cuadros de la producción en el navegador real (Chromium + WebGL), más hojas de rostro y de cuerpo.
La revisión encontró estos defectos, y cada uno se corrigió en su causa:

1. **Teléfono a la altura del pecho al estar sentado.** Los objetivos de mano eran relativos al cuerpo de pie →
   anclaje `'torso'`/`'root'` en la capa corporal (afecta a todas las producciones).
2. **Fachada sólida detrás de la puerta.** Al abrir se veía pared y los personajes la atravesaban → vano real en la
   fachada y en el zócalo.
3. **Plano sobre el hombro tapando al sujeto.** Con 0.3 m de desplazamiento lateral la línea de visión rozaba la
   cabeza del primer término → desplazamiento de 0.55 m (0.74 m sobre la coleta de Elena) y composición en tercios.
4. **Toque con el brazo recto y rígido.** Elena estaba demasiado lejos → se acerca y ambos se encaran durante el
   toque; el codo queda flexionado.
5. **Plano de la puerta con Elena tapando a Daniel, y hoja abierta ocultando la entrada** → cámara frontal con 19° de
   separación entre ambos y plano final desde la izquierda.
6. **Brazo de la nuca tapando la cara** en el primer plano → se usa la mano lejana a cámara.
7. **Inserto del teléfono a una posición fija** → la cámara sigue la palma real (`handTargets`).

### 5.3 Exportación de video
El video se exportó desde la app y se validó: WebM VP9 + Opus, 1280×720, 24 fps, 51.0 s, con audio estéreo. El
detalle está en el apartado 8.

---

## 6. Limitaciones (honestas)

- **Sin hiperrealismo, por diseño.** Es actuación estilizada: las expresiones son legibles y suaves, no
  microgestos fotorrealistas.
- **Lip sync:** los visemas salen de la síntesis formántica (alineación por fonema del propio motor), no de una
  grabación humana. La sincronía es exacta respecto al audio generado.
- **Contacto de manos:** la palma llega al objetivo con un error menor a 3 cm, pero no hay solver de colisión por
  dedo. El agarre de la manija y el toque en el brazo son poses de mano sin contacto físico.
- **Puerta:** la mano acompaña la manija durante el empuje (~11°). Después la hoja sigue sola y la mano se retira;
  es intencional y está dentro del alcance real del brazo.
- **Cabello de Daniel:** su estilo «despeinado» tiene un mechón alto que desde ciertos ángulos parece un cuerno. Es
  geometría previa que no se modificó para no cambiar su identidad.
- **Planos a dos:** en los planos medios a dos se ven de perfil (están encarados, abiertos 0.24 rad a cámara).
- **Interior:** es una caja iluminada simple; la producción termina al cruzar la puerta.
- **Revisión visual:** se hizo con 25 cuadros muestreados y pruebas automáticas cada 0.25 s, no cuadro por cuadro.
- **Rendimiento de exportación:** en este entorno (GL por software, SwiftShader) es mucho más lento que en un
  dispositivo con GPU; el resultado es el mismo porque el motor es determinista.

---

## 7. Archivos clave

| Archivo | Función |
|---|---|
| `src/humanStudio/humanFaceMesh.ts` | Malla de cabeza integrada con 13 morphs |
| `src/humanStudio/humanFaceSolver.ts` | Expresiones + visemas → canales faciales |
| `src/humanStudio/humanFacePerformance.ts` | Parpadeo, sacadas, desvíos, asentimientos, coarticulación |
| `src/humanStudio/humanHairBuilder.ts` | Línea de nacimiento del cabello |
| `src/humanStudio/StylizedHumanBuilder.ts` | Integración en el rig: párpados, cejas, mandíbula, balanceo de brazos |
| `src/humanStudio/humanConversationBody.ts` | Capa corporal conversacional + IK exacta |
| `src/cinema/platicaEntrada/entradaCalidaSet.ts` | Set exterior cálido |
| `src/cinema/platicaEntrada/platicaEntradaProduction.ts` | Guion, bloqueo, actuación, cámaras, SFX |
| `src/cinema/audioStudioDemo/Frecuencia404Viewport.tsx` | Escenario, LOD, teléfono, puerta |
| `src/cinema/audioStudioDemo/Frecuencia404Workspace.tsx` | Variantes por producción (`VARIANT_META`) |
| `scripts/faceQa/`, `scripts/bodyQa/` | Hojas de QA visual (rostro y cuerpo) |

---

## 8. Exportación real

La exportación se hizo **desde la app** (Plática antes de entrar → Exportar → video completo, modo equilibrado) con el
exportador universal, en Chromium headless con GL por software (SwiftShader):

| Medida | Resultado |
|---|---|
| Validación del exportador | «Video validado (WebM Determinista (VP9 + Opus) · 1280×720 · 51.0 s)» |
| Contenedor y códecs (ffprobe) | WebM · VP9 1280×720 a 24 fps · Opus 48 kHz estéreo |
| Duración y cuadros | 51.02 s · 1 224 cuadros de video, decodificados sin errores (`ffmpeg -f null`) |
| Audio | 51.01 s, 2 canales, RMS 0.096, pico 0.937 (−0.6 dBFS); volumen medio −19.8 dB |
| Tamaño | 22.1 MB |
| Tiempo de exportación | 361 s en GL por software (en un equipo con GPU es mucho menor) |

Se extrajeron cuadros del archivo final (3.4, 12.5, 19.8, 36.4, 37.4, 45.9, 47.6 y 50.6 s) y coinciden con la vista
previa: subtítulos incrustados, planos, toque en el brazo, puerta abierta, entrada y fundido a negro.

Archivo: `docs/human_presence_2_1/platica_antes_de_entrar_hp21.webm`.
