# AUDIO STUDIO 2.0 — Ecosistema de Producción Sonora

**Visualizador 3D de Pedro · Pedro Unified Studio · FER STUDIOS**

---

## 1. Arquitectura General

**AUDIO STUDIO 2.0** consolida, evoluciona e independiza todos los motores de producción sonora dentro de **Taller → AUDIO STUDIO**, sin alterar la navegación principal (`Inicio`, `Recursos`, `Taller`, `Estudio`, `Exportar`), personajes, escenarios, talleres ni producciones cinematográficas anteriores.

El ecosistema está compuesto por **seis estudios independientes**, conectados mediante la **Biblioteca Universal de Audio** y preparados para exportación hacia **ANIMA 3D Studio**:

1. **Voice Studio 2.0** (`src/audio/voiceEngine.ts`, `src/audio/VoiceStudioWorkspace.tsx`)
2. **Music Studio 2.0** (`src/audio/musicEngine.ts`, `src/audio/MusicStudioWorkspace.tsx`)
3. **Sound FX Studio 2.0** (`src/audio/soundEngine.ts`, `src/audio/SoundFxStudioWorkspace.tsx`)
4. **Audio Mixer 2.0** (`src/audio/audioMixer.ts`, `src/audio/AudioMixerWorkspace.tsx`)
5. **Dialogue Studio 2.0** (`src/audio/dialogueEngine.ts`, `src/audio/DialogueStudioWorkspace.tsx`)
6. **Subtitle Studio integrado** (`src/components/subtitles/AnimaSubtitleStudio.tsx`)
7. **Hub AUDIO STUDIO & Biblioteca Universal** (`src/audio/audioLibrary.ts`, `src/audio/AudioStudioWorkspace.tsx`)

---

## 2. Capacidades de Cada Módulo

### 2.1 Voice Studio 2.0
- **8 categorías vocales** con 17 perfiles integrados y creación/eliminación persistente de perfiles propios:
  - Humanas, Narradores, Criaturas, Entidades sobrenaturales (incluyendo `ENTIDAD-01`), Extraterrestres, Robots, Objetos conscientes y Voces experimentales.
- **Cadena DSP vocal** (`applyVocalEffectsChain`): radio/bandpass, distorsión, modulación robótica, modulación AM/pitch, sub-chorus oscuro, eco/delay con feedback, reverberación multipunto y limitador suave.
- **Control expresivo**: soporte de pausas `[pausa]` y respiraciones `[respiro]`, intensidad, expresividad, velocidad, tono y emociones.
- **Laboratorio de Pronunciación AFI**: comparación directa entre el motor mejorado y el legado `v1.0`.
- **Importación real de audio externo (WAV/MP3)** para usar grabaciones propias o voces neuronales externas (p. ej. ElevenLabs) junto a la síntesis local.

### 2.2 Music Studio 2.0
- **10 géneros destacados**: Terror psicológico, Ciencia ficción, Acción, Documentales científicos, Naturaleza, Tristeza, Suspenso, Humor absurdo, Aventuras y Recreaciones históricas.
- **10 instrumentos virtuales**: Piano, Cuerdas, Bajo, Percusión, Sintetizador, Guitarra, Metales, Flauta, Pads atmosféricos y **Campanas / Celesta** (`bells`).
- **Control musical real**: 7 escalas, 6 progresiones armónicas, 5 estilos rítmicos, generador de variantes con semilla y **evolución temporal en 5 fases** (`Introducción tranquila → Tensión creciente → Clímax → Silencio → Resolución`).
- **Traductor honesto de descripción a parámetros** (`interpretMusicPromptToParams`): convierte descripciones en español a género, tempo, escala, intensidad e instrumentación sin fingir generación neuronal externa.

### 2.3 Sound FX Studio 2.0
- **17 categorías** con 41 efectos procedurales listos para usar: Naturaleza, Animales, Movimiento humano, Respiraciones, Combate, Física, Impactos, Vehículos, Maquinaria, Electricidad, Agua, Fuego, Clima, Terror, Ciencia ficción, Humor y Ambientes urbanos/domésticos.
- **11 parámetros acústicos y DSP**: duración, intensidad, tono, profundidad subgrave, velocidad, resonancia, reverberación, distorsión, distancia en metros, paneo estéreo y semilla de variación.
- **Generador de 4 variantes orgánicas** y **Motor de Capas de Sonido** (`renderLayeredSoundEffect`) con presets compuestos y mezcla personalizada en estéreo.

### 2.4 Audio Mixer 2.0
- **7 pistas multipista estéreo**: Voz A, Voz B, Narrador/Entidad, Música, Foley, Impactos/SFX y Ambiente.
- **Edición no destructiva por clip**: mover, recortar inicio/fin (`trimStartSec`/`trimEndSec`), dividir (`splitMixerClip`), duplicar (`duplicateMixerClip`), fades y curvas de automatización de volumen (`sampleAutomationGain`).
- **Procesamiento por canal y master**: volumen, paneo, Mute, Solo, **EQ de 3 bandas**, **compresor**, **auto-ducking** de música bajo diálogo, **normalización master (-0.6 dBFS)**, exportación de **stems individuales WAV** y **Master WAV estéreo**.
- **Importación directa de archivos WAV/MP3 externos** y recepción instantánea desde los demás estudios.

### 2.5 Dialogue Studio 2.0
- **Identidad vocal permanente por personaje** (`loadCharacterVoiceMap`, `saveCharacterVoiceBinding`) para Elena, Daniel, ENTIDAD-01, Pedro, Mateo, Bruno, Unidad AX-7 y Radio Consciente.
- **Monitor de actuación facial y corporal sincronizado** (`evaluateDialoguePerformanceAtTime`): evalúa en tiempo real apertura mandibular, labios/visemas, cejas, mirada, parpadeo, respiración, asentimiento/inclinación de cabeza, energía de gestos y animación corporal (caminar conversando, operar consola, sostener objetos, reacciones).
- Envío en un clic hacia **Audio Mixer** y **Subtitle Studio**.

### 2.6 Subtitle Studio integrado
- Integra `AnimaSubtitleStudio` directamente dentro de **AUDIO STUDIO 2.0** con recepción automática de líneas y marcas de tiempo desde Voice Studio, Dialogue Studio, Audio Mixer o el cortometraje demostrativo.
- Vista previa 16:9 y 9:16, estilos cinematográficos y exportación a **SRT, VTT, ASS y JSON**.

---

## 3. Biblioteca Universal & Compatibilidad con ANIMA 3D Studio

- Todos los activos guardados (voces, música, SFX, ambientes, mezclas, diálogos y audio externo) comparten un índice persistente en `localStorage` con deduplicación FNV-1a y caché binaria LRU limitada a 48 elementos (segura para dispositivos móviles como iPhone 11).
- El exportador `exportAudioProductionBundleForAnima` genera un paquete JSON versionado (`format: "anima-3d-studio-audio-bundle"`, `schemaVersion: "2.0.0"`, `requiresVisualizerRuntime: false`) listo para importarse en **ANIMA 3D Studio** sin depender del código de este visualizador.

---

## 4. Cortometraje Demostrativo: «Frecuencia 404: El Inventario Nocturno»

- Ubicado en `src/cinema/audioStudioDemo/` y accesible desde **Inicio**, **Estudio → Frecuencia 404**, **AUDIO STUDIO 2.0** o vía `?production=frecuencia_404`.
- Duración: **82 segundos**, 4 actos y 14 planos de cámara en un Observatorio Nocturno 3D con **Elena** y **Daniel** (rigs Human Evolution 2.0) y el núcleo holográfico reactivo de **ENTIDAD-01**.
- Combina simultáneamente los 6 motores de Audio Studio 2.0 e incluye panel persistente de exportación real de video (480p / 720p / 1080p), descarga de Audio Master WAV, subtítulos SRT, captura PNG y Paquete ANIMA 3D Studio.

---

## 5. Alcance Técnico Honesto

- La síntesis vocal local se basa en un motor de formantes Klatt ES-LA en tiempo real con cadena DSP: es útil para previsualización inmediata, prototipado sin conexión y voces estilizadas/entidades, pero **no sustituye** a voces neuronales externas como ElevenLabs.
- La síntesis musical y de efectos sonoros es 100 % procedural en Web Audio / PCM sin modelos generativos externos (como Lyria).
- Para resultados finales con voces o música externa, **Voice Studio** y **Audio Mixer** permiten importar directamente archivos **WAV o MP3** reales y combinarlos con los subtítulos, diálogos y escenas 3D del estudio.
