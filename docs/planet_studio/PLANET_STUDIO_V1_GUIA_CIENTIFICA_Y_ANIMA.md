# Planet Studio v1.0 — Guía Científica, Arquitectura Física y Compatibilidad ANIMA 3D Studio

**Expansión 01/08 · Physics & World Simulation**  
**Fecha de referencia:** diciembre de 2026  
**Integración:** Pedro Unified Studio (`Inicio | Recursos | Taller | Estudio | Exportar`)

---

## 1. Fuentes Científicas y Unidades (Sistema Internacional)

Todos los cálculos base del módulo compartido `src/physics/` operan en unidades del **Sistema Internacional (SI)**: metros (`m`), kilogramos (`kg`), segundos (`s`), radianes (`rad`) y kelvin (`K`).

| Fuente | Organismo | Datos incorporados |
| --- | --- | --- |
| Planetary Fact Sheets | NASA NSSDC (Goddard) | Masas, radios volumétricos y ecuatoriales, densidades medias, inclinaciones axiales, períodos de rotación sideral y parámetros orbitales de los 8 planetas, Sol, Luna y Plutón. |
| Solar System Dynamics (SSD / HORIZONS) | NASA JPL | Parámetros físicos y orbitales de Ceres y los 9 satélites naturales representativos (Ío, Europa, Ganímedes, Calisto, Titán, Encélado, Tritón, Fobos, Deimos). |
| CODATA 2018 & IAU 2012 Res. B2 | CODATA / IAU | Constante gravitacional $G = 6.67430 \times 10^{-11}\ \text{m}^3\cdot\text{kg}^{-1}\cdot\text{s}^{-2}$ y Unidad Astronómica exacta $1\ \text{UA} = 149,597,870.7\ \text{km}$. |

---

## 2. Fórmulas Implementadas y Simplificaciones Documentadas

### 2.1 Motor de Gravedad (`src/physics/gravityEngine.ts`)
- **Gravedad superficial:** $g = \dfrac{G \cdot M}{R^2}$
- **Densidad media:** $\rho = \dfrac{M}{\frac{4}{3}\pi R^3}$
- **Aceleración gravitacional a distancia $r \ge R$:** $a(r) = \dfrac{G \cdot M}{r^2}$
- **Velocidad orbital circular:** $v_c = \sqrt{\dfrac{G \cdot M}{r}}$
- **Velocidad de escape:** $v_e = \sqrt{\dfrac{2 G \cdot M}{r}}$
- **Velocidad tangencial de rotación por latitud $\phi$:** $v(\phi) = \omega \cdot R \cdot \cos\phi$ (en la Tierra ecuatorial: $\approx 465.1\ \text{m/s} \approx 1,674\ \text{km/h}$).

**Simplificaciones declaradas:**
1. Cuerpo esférico ideal sin armónicos $J_2$ ni achatamiento polar en el cálculo de $g$.
2. No se resta la reducción centrífuga ecuatorial ($\approx 0.034\ \text{m/s}^2$ en la Tierra).
3. Para visualización dentro del radio ($r < R$) se emplea aproximación lineal de densidad uniforme.

### 2.2 Mecánica Orbital (`src/physics/orbitalMechanics.ts`)
- **Modelo:** Órbitas keplerianas analíticas de dos cuerpos mediante resolución iterativa (Newton-Raphson) de la ecuación de Kepler $M = E - e \sin E$, coordenadas perifocales rotadas por $(\Omega, i, \omega)$ y velocidad instantánea por ecuación *vis-viva*.
- **Honestidad técnica:** No es un integrador gravitacional numérico de $N$ cuerpos; su interfaz está desacoplada para permitir integradores numéricos en la futura Expansión 08 (Space Studio).

### 2.3 Aclaraciones Científicas Clave
- **Estaciones terrestres:** Impulsadas por la inclinación axial ($23.44^\circ$), **no** por la distancia Tierra-Sol.
- **Manto terrestre:** Representado como **roca sólida caliente convectiva** en escalas geológicas, nunca como un océano de lava líquida.
- **Detener la rotación planetaria (Demo 08 — «La Tierra deja de girar»):**
  - Detener la rotación de la corteza sólida **no** cancela la gravedad ($\approx 9.81\ \text{m/s}^2$) ni detiene la traslación orbital.
  - La visualización de flechas de velocidad tangencial, atmósfera y partículas oceánicas es una **visualización conceptual educativa y cinematográfica** de la conservación de momento tangencial; no constituye una simulación hidrodinámica ni una predicción catastrófica exacta.

---

## 3. Compatibilidad con ANIMA 3D Studio (GLB vs Código Procedural)

| Propiedad | Exportación `.glb` | Paquete Sidecar ANIMA (`.json` / `.pedroPlanet.json`) |
| --- | --- | --- |
| Esfera planetaria y corte interior | Sí (malla 3D exportada) | Sí (parámetros editables de corte y capas) |
| Texturas PBR (albedo sRGB, relieve/bump, rugosidad) | Sí (horneadas en la malla GLB) | Sí (semilla determinista + paleta regenerable) |
| Capa de nubes y anillos multibanda | Sí (geometría + textura) | Sí (velocidad independiente, densidad y presets) |
| Shader atmosférico Fresnel reactivo al Sol (`uSunDirection`) | No (GLB estándar no porta shaders GLSL custom) | Sí (reconstruido por el motor de Planet Studio / ANIMA) |
| Máscara nocturna dinámica de luces urbanas | No (requiere uniform solar en vivo) | Sí |
| Órbitas keplerianas, motor de gravedad e inercia What If | No | Sí (reproducible 100% determinista) |

---

## 4. Arquitectura Preparada para Futuras Expansiones (02–08)

La carpeta `src/physics/` actúa como cimiento compartido:
- **Expansión 02 (Water Engine):** consumirá `sampleGravityVector3D` y los datos de océano/marea.
- **Expansión 03 (Atmospheric & Weather):** consumirá `AtmosphereConfig`, `CloudConfig` y `computeLocalSolarState`.
- **Expansión 04 (Physics Sandbox):** consumirá `GravityFieldSample` y el sistema de coordenadas de origen flotante (`toFloatingOriginLocalUnits`).
- **Expansiones 05–08 (Destruction, Human Physical Reactions, Geological Studio, Space Studio):** reutilizarán `CelestialBodyProfile`, `InteriorConfig` y `KeplerianOrbitParams`.

---

## 5. Limitaciones Honestas de Planet Studio v1.0

1. Los océanos son capas visuales PBR (sin simulación de oleaje ni hidrodinámica 3D hasta Expansión 02).
2. Los satélites muy irregulares como Fobos y Deimos utilizan esferas con relieve craterizado aproximado en v1.0.
3. En modo WebGL por software (entornos sin GPU), las sombras proyectadas se desactivan automáticamente y la resolución de texturas se optimiza para mantener estabilidad.
4. No incluye integrador gravitacional de $N$ cuerpos, agujeros negros ni colisiones de asteroides (reservados para Space Studio, Expansión 08).
