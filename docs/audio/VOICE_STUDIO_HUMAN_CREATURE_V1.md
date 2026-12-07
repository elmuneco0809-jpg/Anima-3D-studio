# VOICE STUDIO — HUMAN & CREATURE PERFORMANCE V1.0

**Pedro Unified Studio · Informe Técnico Honesto**

## 1. Arquitectura Dual del Motor Vocal (`src/audio/voiceEngine.ts`)

Voice Studio evoluciona hacia dos subsistemas complementarios en lugar de intentar forzar una sola estética:

### A. Human Voice Engine (v1.2)
- **Pronunciación ES-LA**: G2P completo de español latinoamericano con diptongos, hiatos, espirantización intervocálica, oclusivas, nasales, fricativas balanceadas, vibrante simple/múltiple y marcadores `[pausa]` / `[respiro]`.
- **Naturalidad mejorada frente a v1.0**:
  - Fase de retorno glotal suavizada (coseno al cuadrado) y doble etapa de inclinación espectral que atenúa el zumbido metálico.
  - Micro-jitter de tono (paso bajo) y shimmer orgánico en vocales sostenidas.
  - Modos acústicos dedicados para **susurros** (aire turbulento aspirado) y **gritos** (glotis presionada), además de temblor vocal de 8 Hz para **miedo** y **nerviosismo**.
  - Caída natural de energía al cierre de cláusula y comparación A/B directa contra el motor legado `formant_es_mx_v1`.
- **Identidades Vocales Permanentes** (`localStorage`): **Elena, Daniel, Pedro y Mateo** conservan su configuración de tono (`basePitchHz`), velocidad (`baseSpeed`), timbre (`tractScale`), profundidad (`depth`), energía (`energy`) y expresividad (`expressiveness`) entre sesiones y producciones, con restauración a valores base.

### B. Creature Voice Engine (Preservación de ENTIDAD-01 + 8 Presets)
- **Preservación auténtica**: `ENTIDAD-01` conserva explícitamente el núcleo vocal artificial e inquietante original de Mateo v1.0 (`preserveOriginalEerieCore: true`), combinado con articulación legible en español y cadena DSP espectral.
- **8 Presets oficiales**: `ENTIDAD-01`, `ENTIDAD-02`, `IMITADOR`, `PARÁSITO`, `TRANSMISIÓN-09`, `MÁQUINA`, `ECHO` y `ELECTRODOMÉSTICO`. Todos sintetizan cualquier texto personalizado escrito por el usuario en español.
- **11+ Controles DSP**: Profundidad, Resonancia, Distorsión, Reverberación, Ecos (mezcla y ms), Susurros, Velocidad, Variaciones de tono, Superposición de voces, Interferencias, Respiraciones, Distorsión progresiva, Modulación robótica, Coro oscuro y Filtro de radio.

### C. Motor Emocional
- **9 Emociones Humanas**: Neutralidad, Alegría, Tristeza, Miedo, Enojo, Confusión, Nerviosismo, Susurros y Gritos.
- **7 Intenciones de Criatura**: Amenaza, Curiosidad, Imitación humana, Confusión (entidad), Calma inquietante, Agresividad y Distorsión progresiva.
- **Retrocompatibilidad total**: Se preservan las 9 emociones cinematográficas previas (`calma`, `serio`, `provocador`, etc.) para que «El último golpe» y «Frecuencia 404» sigan funcionando sin cambios.

## 2. Editor de Conversaciones (`src/audio/dialogueEngine.ts`, `DialogueStudioWorkspace.tsx`)
- Soporta múltiples personajes humanos y criaturas en una misma escena con selección de personaje, texto, voz, emoción, intensidad, tiempo de inicio explícito (`startSecOverride`), pausa, expresión facial, animación corporal y paneo espacial (`spatialPanOverride`).
- Incluye caché por línea (`synthesizeSpanishVoiceCached`), audición individual y exportación a WAV individual (`exportDialogueTurnWavBlob`) o mezcla estéreo completa, con precarga directa del guion **«Algo está aprendiendo a ser humano»** y **«Frecuencia 404»**.

## 3. Cortometraje «Algo está aprendiendo a ser humano» (`src/cinema/algoAprendiendo/*`)
- **Duración**: 78 segundos · **Sin narrador externo** · **Protagonista**: Elena (Human Evolution 2.0 + Human Voice Engine) · **Antagonista**: ENTIDAD-01 (voz original preservada; jamás revelada de cuerpo entero).
- **Recursos permanentes reutilizables** (`src/cinema/horror/horrorLibrary.ts`):
  - 4 presets de iluminación de terror y parpadeo eléctrico determinista (`evaluateFlickerIntensity`).
  - 5 presets de actuación facial y corporal de miedo, parálisis, retroceso y sonrisa anómala.
  - 7 generadores procedurales de foley espacializado + cama ambiental nocturna con bolsillos de silencio intencional.
  - **Motor de Reflejo Anómalo 3D** (`evaluateAnomalousReflection`): cámara de espejo 3D con un segundo rig independiente de Elena; inicialmente sincronizado, luego congelado frente al cristal mientras Elena retrocede asustada y formando lentamente una sonrisa inquietante antes del corte a negro.
- **Exportación**: Video real (480p / 720p / 1080p) con audio estéreo muxado y subtítulos limpios, Master WAV estéreo, WAV individual por intervención, subtítulos SRT, PNG y paquete JSON compatible con **ANIMA 3D Studio**.

## 4. Limitaciones Honestas y Compatibilidad Móvil (iPhone 11)
- **Realismo vocal**: Toda la síntesis local usa modelado acústico Klatt en cascada + DSP en tiempo real dentro del navegador (0 claves, 0 dependencias externas). Aunque la versión 1.2 reduce la aspereza robótica frente a v1.0 y brilla especialmente para entidades, criaturas, robots y prototipado narrativo, **no equivale al realismo fotorrealista de modelos neuronales en la nube** (como ElevenLabs o voces grabadas por actores reales). Por ello Voice Studio y Audio Mixer permiten importar archivos reales WAV/MP3/M4A externos y combinarlos en la misma línea de tiempo.
- **Rendimiento en móvil / iPhone 11 (`390×844`)**: El sintetizador de 24 kHz mono/estéreo usa caché determinista por línea para evitar resíntesis redundantes, el visor 3D adapta automáticamente el LOD y desactiva sombras pesadas en renderizadores limitados, y toda la interfaz fluye sin desbordamiento horizontal en pantalla móvil.
