# VOICE ENGINE 2.0 — Human Voice Evolution · Informe técnico

Proyecto: **vizualisador 3D** (Pedro Unified Studio) · diciembre de 2026
Motor nuevo: `formant_es_mx_v2` (`src/audio/voiceEngine2/`) · Motores conservados: 1.0 `formant_es_mx_v1` y 1.1 `formant_es_mx`.

> **Nota de honestidad.** Todas las cifras de este informe se midieron en este entorno con las muestras WAV incluidas en el proyecto (`docs/audio/voice_engine_2/`). **No pude escuchar el audio.** Lo validé con espectrogramas, LPC, F0, sonoridad, niveles por segmento y pruebas automáticas. Tampoco hubo reconocimiento automático de voz (ASR): los servidores de modelos (HuggingFace, openaipublic/Whisper, alphacephei/Vosk y las descargas de GitHub) están bloqueados por la red de este entorno. La inteligibilidad y la naturalidad percibida **deben confirmarse escuchando** las muestras A/B/C entregadas.

---

## 1. Resumen

Voice Engine 2.0 sustituye, solo para las voces humanas, la cadena del motor 1.1 por un sintetizador fuente-filtro reescrito. Lo componen una **fuente glotal LF (Liljencrants-Fant) parametrizada por Rd**, **pistas de parámetros continuas con coarticulación**, un **tracto Klatt en cascada con par nasal** y fricción paralela, **prosodia ES-MX por frases entonativas** (Sp_ToBI), **actuación emocional multiparámetro** en 15 emociones con 3 niveles e **identidades vocales propias**. Funciona en local, en un único hilo, de forma síncrona y determinista, a 24 kHz, sin red ni modelos, con un factor de tiempo real medido de **≈0,01** (≈24 ms por frase de 2,4 s en Node).

Las criaturas, robots, entidades y objetos **siguen en el motor 1.1** (conservan su carácter artificial). Los motores 1.0 y 1.1 quedan intactos como respaldo y para las producciones históricas.

## 2. Auditoría del motor anterior (resumen)

Revisé `voiceEngine.ts` (1.0/1.1), `VoiceStudioWorkspace.tsx`, `dialogueEngine.ts`, `dialogueScheduler.ts`, `audioMixer.ts`, `audioLibrary.ts` y `voicePerformanceV1.test.ts`. Estas fueron las limitaciones reales que encontré, con su causa en el código (detalle completo en `DEVELOPMENT_PROGRESS.md`):

| # | Limitación | Efecto audible |
|---|---|---|
| 1 | Pausa fija de 28 ms tras **cada palabra** | Habla entrecortada, «palabra por palabra» |
| 2 | Envolvente de amplitud por segmento | Bombeo y clics en las uniones |
| 3 | Los formantes reinician desde el locus en cada vocal | Transiciones discontinuas, sonido «robótico» |
| 4 | Capa «depth» desfasada (`input[i*0.76]`) en las voces humanas | Coloración metálica o de flanger |
| 5 | Pulso glotal con salto en el pico | Zumbido y armónicos agudos ásperos |
| 6 | Anchos de banda fijos y estrechos | Resonancias «de tubo» |
| 7 | F0 con LFO senoidal sin acentos alineados | Melodía monótona y artificial |
| 8 | Duraciones fijas por fonema | Ritmo mecánico |
| 9 | Jitter/shimmer por muestra, no por ciclo | Ruido granulado en lugar de micro-variación |
| 10 | Identidad = F0 + escala uniforme | Las voces suenan como una misma voz transpuesta |
| 11 | Emociones = multiplicadores globales | Emociones caricaturescas o indistintas |
| 12 | Saturación por `tanh` | Distorsión en los picos |
| 13 | G2P sin reglas entre palabras | Sin sinalefa, asimilación ni espirantización |

Conservé lo que funcionaba: el G2P léxico de `textToSpanishPhonemes`, el formato de visemas y fonemas, la caché, `encodePcmToWavBlob`, la cadena efectos → mezclador → exportación y todos los perfiles de voz.

## 3. Investigación de alternativas

Criterios: licencia compatible y sin servicios de pago, tamaño y memoria en un iPhone con Safari, CPU, control fino de emoción e identidad, audio exportable, funcionamiento sin conexión y compatibilidad con una cadena de diálogo **síncrona**.
*La información sobre proyectos externos procede de su documentación pública conocida; no pude volver a verificarla en línea desde este entorno porque los hosts están bloqueados.*

| Enfoque | Ejemplos | Licencia | Tamaño / CPU | Control emoción/identidad | Encaje |
|---|---|---|---|---|---|
| Formantes avanzada (Klatt/KLSYN88) | Klatt 1980/1990 | Algoritmo publicado | Kilobytes; muy ligero | Total y paramétrico | ✅ Base elegida |
| Fuente glotal LF / Rd | Fant 1985/1995 | Algoritmo publicado | Tablas de ≈0,4 MB | Total (voz soplada, tensa, crepitante) | ✅ Adoptada |
| Paramétrica estadística (HMM) | HTS, Flite+HTS | BSD/MIT (voces variables) | 1–10 MB por voz | Limitado sin reentrenar | ⚠️ Requiere voces ES-MX entrenadas |
| Concatenativa / difonos | MBROLA | Motor AGPL; muchas voces de uso no comercial | 5–20 MB por voz | Bajo (identidad fija) | ❌ Licencias de voces y artefactos de unión |
| Vocoders (análisis-síntesis) | WORLD (BSD), STRAIGHT | BSD / restringida | Ligero | Alto, pero necesita grabaciones fuente | ⚠️ Útil a futuro con voces grabadas propias |
| Neuronal VITS/Piper | Piper (MIT) + espeak-ng (**GPL-3**) | Mixta | 20–75 MB por voz ONNX; ~10 MB de runtime WASM | Sin control de emoción; identidad = voz entrenada | ❌ Como base; ✅ opción futura opcional |
| Neuronal ligero | Kokoro-82M (Apache-2.0), MeloTTS (MIT) | Permisiva | ~80–330 MB según cuantización | Sin emoción explícita | ❌ Peso en iPhone y cadena asíncrona |
| Clonación/zero-shot | XTTS, F5-TTS | No comercial (CPML) / variable | >400 MB, GPU | Alto | ❌ |
| Voces del navegador | Web Speech API | — | — | Ninguno; no exportable a WAV | ❌ (el brief lo excluye como dependencia) |
| Híbrida | Formantes + capa neuronal opcional | — | — | — | ✅ Arquitectura preparada (ver §11) |

**Decisión:** un motor **fuente-filtro avanzado propio** (Klatt + LF + reglas prosódicas ES-MX), por cinco razones:

1. Es el único enfoque que ofrece **control explícito** de emoción, intensidad e identidad, como pide el brief.
2. Pesa **0 MB adicionales** y funciona en un iPhone sin descargas.
3. Es **síncrono y determinista**, de modo que no rompe la regla de oro del Dialogue Engine (la duración real primero).
4. No arrastra licencias GPL ni de uso no comercial.
5. No depende de servicios externos.

Los motores neuronales serían más naturales en lectura neutral, pero no cumplen a la vez los requisitos de peso, licencia, control emocional y sincronía. Además, no pude probarlos aquí porque no se pueden descargar.

## 4. Arquitectura

```
texto ─► phonology.ts   G2P léxico + habla conectada (sinalefa, n→m/ŋ, s→z, espirantización, d final débil)
                         silabeo, acento léxico, palabras de función, énfasis (*palabra* / MAYÚSCULAS),
                         etiquetas [risa] [suspiro] [duda] [pausa] [respiro], números en letras,
                         frases entonativas: declarativa, sí/no, qu-, exclamativa, continuación, suspensión, vocativo
      ─► planner.ts     duraciones por reglas (acento ×1.36, final de frase ×1.42, átonas breves, ritmo)
                         + actuación + identidad; vacilaciones, respiraciones automáticas; objetivos de F0 Sp_ToBI
      ─► renderer.ts    pistas a 1 kHz (F1–F5, B1–B5, AV, AH, AF, nasalidad, F0, Rd, creak) con interpolación
                         coseno, transiciones por pares de clases, ecuaciones de locus, suavizado de fase cero
                         fuente LF por ciclo (jitter, shimmer, Rd y creak por ciclo; deriva 1/f; temblor)
                         + aspiración pulsada por el flujo glotal
                         cascada: polo nasal → cero nasal → F1..F5 → corrección de polos superiores
                         fricción paralela (3 pasabandas + bypass) y explosiones con VOT
                         normalización por sonoridad de habla activa + limitador con anticipación (sin tanh)
      ─► index.ts       PCM 24 kHz + visemas alineados con los segmentos reales + fonemas compatibles
```

Integración en `voiceEngine.ts`: el proveedor `formant_es_mx_v2` se enruta **antes** de la normalización de etiquetas. `isVoiceV2HumanProfile()` decide si un perfil es humano; cualquier perfil de criatura, robot u objeto pasa al motor 1.1. La caché incluye ahora el nivel de actuación, las pausas y el timbre.

## 5. Naturalidad del timbre (qué se hizo y qué se midió)

- **Fuente LF por Rd** (tablas de 1024 muestras con Rd de 0,3 a 2,9 en pasos de 0,05). **Error encontrado y corregido:** interpolar entre dos tablas con instantes de cierre `te` distintos creaba un filtro peine con un nulo móvil entre 2 y 3 kHz, lo que daba un timbre apagado y metálico. Ahora se usa la tabla más cercana, fijada por ciclo glotal. Medición: con Rd 1,05 la caída a 2 kHz pasó de −46,2 a −36,6 dB respecto a H1 (con LF_RA_SCALE = 1), sin el nulo.
- **Retorno glotal** escalado (`LF_RA_SCALE = 0.35`): la pendiente de la fuente modal queda en ≈−6 dB/oct.
- **Anchos de banda dependientes de la frecuencia** (B1 = 45 + 0,05·F1 …) y **corrección de polos superiores** (shelving de +9 dB a 2,5 kHz × escala del tracto). Medición LPC en una /a/ de Pedro: F1 725/66 Hz, F2 1317/89 Hz, F3 2525/131 Hz, con amplitudes L2−L1 ≈ −10 dB y L3−L1 ≈ −24 dB (referencia de Peterson y Barney para /a/ masculina: −5 y −27 dB).
- **Coarticulación continua:** sin pausas entre palabras, con transiciones de formantes por ecuaciones de locus y reducción de vocales átonas.
- **Consonantes calibradas** respecto a la vocal tónica (en el habla natural, /s/ queda unos 12–18 dB por debajo):

  | Clase | Medido en v2 | Centroide |
  |---|---|---|
  | /s/ | −17…−19 dB | 5,7–5,8 kHz (hombre) / ≈6,8 kHz (mujer) |
  | /tʃ/ | ≈−17 dB | ≈4,3 kHz |
  | /f/ | ≈−25 dB | — |
  | /x/ (jota mexicana suave) | ≈−22 dB | — |

  La /s/ se suavizó (menos energía hacia 8 kHz) para reducir la sibilancia.
- **Variación orgánica:** jitter y shimmer por ciclo, deriva de F0 de tipo 1/f, temblor filtrado en las emociones que lo requieren, crepitación (creak) al final de las frases graves y aspiración pulsada por el flujo. Todo ello **sin** reverberación, ruido añadido ni distorsión.
- **Sin saturación:** la normalización es por sonoridad (RMS de habla activa) y el limitador tiene un ataque de 1,2 ms. En las 73 muestras: 0 valores no finitos y pico ≤ 0,94. En las frases obligatorias de v2 hay 0 saltos entre muestras mayores de 0,35; en las mismas frases, el motor 1.0 los presenta en 5 de 9 (hasta 15 por frase). La única muestra de v2 con saltos (`elena_enojo_intensa`, 8) los tiene en los cierres glotales de una voz muy tensa y fuerte. Revisé la forma de onda: es continua (−0,84 → −0,27 → 0,53 → 0,91), no hay discontinuidad.

## 6. Prosodia ES-MX

- Acentos prenucleares **L+>H*** con pico desplazado a la postónica (salvo en palabras agudas y pronombres qu-), *downstep* y valle **parcial** entre acentos próximos. Este último era un error: antes el suavizado aplanaba la melodía.
- Núcleos: declarativa **H+L* L%** o **circunflejo mexicano L+¡H* L%** (probabilidad por identidad y emoción); sí/no **L* H%** con subida acotada (≤ ≈+11 st); qu- con pico inicial y final amable; exclamativa; continuación; suspensión («…»); vocativo.
- El tono de frontera se ancla en la **última porción sonora**, no en una /s/ final sorda.
- Palabras de función sin acento tonal, foco por énfasis y desacentuación posfocal.
- Velocidad conversacional calibrada en ≈5,5–6 síl/s en neutral (`TEMPO_BASE`).

En los espectrogramas (`docs/audio/voice_engine_2/analysis/espectrograma_ABC_*.png`) se ve que el motor C tiene contornos de F0 con subidas interrogativas reales y transiciones de formantes continuas. A deja huecos entre palabras y formantes planos; B muestra transitorios verticales (clics de explosión) y un F0 casi plano.

## 7. Actuación emocional (15 emociones × 3 niveles)

Cada emoción modifica entre 4 y 16 parámetros simultáneos: registro, rango y declinación de F0, velocidad y su variabilidad, pausas, alargamientos, sonoridad, Rd (voz tensa o soplada), aspiración, jitter, shimmer, temblor, crepitación, precisión articulatoria, sonrisa (formantes), laringe, fuerza y alineación de acentos, probabilidad de circunflejo, vacilaciones, respiraciones o suspiros previos, ataque duro, susurro y risa en la voz. Los niveles **sutil (0,35)**, **moderada (0,65)** e **intensa (1,0)** escalan los deltas: los aditivos de forma lineal y los multiplicativos como potencia.

Medido con la misma frase y la misma identidad (Daniel, «No sabía que ibas a venir.»):

| Emoción | Duración | RMS activo | F0 mediana | Rango F0 |
|---|---|---|---|---|
| Neutralidad | 1,45 s | −17,9 dB | 129 Hz | 3,9 st |
| Alegría | 1,42 s | −16,7 dB | 140 Hz | 5,2 st |
| Tristeza | 1,62 s | −21,2 dB | 116 Hz | 2,7 st |
| Enojo (intensa) | 1,40 s | −13,9 dB | 149 Hz | 15,0 st |
| Miedo | 1,77 s | −19,2 dB | 150 Hz | 9,4 st |
| Cansancio | 1,68 s | −20,8 dB | 113 Hz | 3,2 st |
| Susurros | 1,54 s | −25,4 dB | sin voz | — |
| Sorpresa sutil → moderada → intensa | — | — | — | 8,0 → 11,1 → 14,1 st |

En Susurros, la periodicidad medida es de 0,49 y la banda de 2–5 kHz sube a −4 dB, como corresponde a un susurro sin vibración de cuerdas vocales.

Tabla completa: `docs/audio/voice_engine_2/analysis/metricas.md`.

## 8. Identidades vocales

| Identidad | F0 base | Escala de formantes F1…F5 | Rd | Rango | Tempo | Rasgos |
|---|---|---|---|---|---|---|
| Pedro | 118 Hz | 1,00 / 0,98 / 0,97 / 0,99 / 1,00 | 0,92 | 4,4 st | 1,00 | Crepitación final moderada, circunflejo 0,3 |
| Elena | 216 Hz | 1,17 / 1,15 / 1,13 / 1,10 / 1,08 | 1,12 | 5,2 st | 1,00 | Voz algo soplada, /s/ 6,9 kHz, circunflejo 0,5 |
| Daniel | 130 Hz | 1,03 / 1,08 / 1,06 / 1,04 / 1,03 | 0,98 | 4,8 st | 1,06 | Juvenil (F2 adelantado), /s/ 5,9 kHz |
| Mateo | 102 Hz | 0,92 / 0,93 / 0,92 / 0,94 / 0,95 | 0,88 | 3,3 st | 0,92 | Grave y calmado, crepitación 0,55 |
| Bruno | 142 Hz | 1,06 / 1,02 / 1,03 / 1,01 / 1,00 | 0,80 | 5,8 st | 1,10 | Enérgico, voz tensa (F1 abierto) |
| Narrador / Narradora | 108 / 198 Hz | propios | 0,92 / 1,10 | 4,0 / 4,6 st | 0,95 | — |

Las identidades difieren en fuente, tracto (escala **no uniforme**), prosodia y articulación; no son una misma voz transpuesta. Las ediciones del usuario en Voice Studio (tamaño del tracto, soplo, aspereza, energía, expresividad, velocidad) se aplican como diferencias sobre la plantilla.

## 9. Integración y compatibilidad

- **Dialogue Engine:** campos opcionales `voiceEngine` y `emotionIntensity` por guion y por turno. Los guiones históricos, que no los definen, siguen en 1.1.
- **Scheduler:** la duración real manda y no hay solapes. `cleanDialogueDisplayText` elimina ahora **todas** las etiquetas `[...]` y los `*énfasis*` de los subtítulos.
- **Lip sync:** los visemas se generan a partir de los segmentos reales del plan, con intensidad según el acento y la precisión emocional.
- **Mezclador, exportación universal, WAV y persistencia:** sin cambios en sus módulos. La demo se exporta como `productionKind: 'custom'`.
- **Producciones históricas** (Frecuencia 404, Algo está aprendiendo, El último golpe, Último tren, Salto mirador): sin cambios de voz. En El último golpe se puede elegir 2.0 por línea.
- **iPhone/Safari:** sin WASM, workers ni modelos. Las tablas LF ocupan ≈0,4 MB y se crean al primer uso. RTF ≈0,01 en Node; aunque el JS móvil fuera 5–10 veces más lento, una frase de 2 s se generaría en ≈0,1–0,25 s.

## 10. Laboratorio A/B/C y demo

- **Voice Studio → «Laboratorio A/B/C · Voz 2.0»** (`src/audio/VoiceLabABCPanel.tsx`): permite generar A (1.0), B (1.1) y C (2.0) con el mismo texto, identidad y emoción, y reproducir o descargar cada versión en WAV. Incluye lotes de las 9 frases obligatorias en A/B/C, barrido de emociones con la misma identidad, comparación de identidades B frente a C y la conversación Elena ↔ Daniel en los tres motores, informando del número de solapes. Voice Studio usa el motor 2.0 por defecto y añade el selector de nivel.
- **Demo «Voz Viva»** (Filmoteca → «Voz Viva · Voice Engine 2.0», o `?production=voz_viva`): 10 turnos de Elena y Daniel (nerviosismo, humor, sorpresa, afecto, alivio y alegría) en 41,6 s, sobre el set del observatorio. La cámara se calcula con la posición real de los actores, de modo que el hablante siempre queda en cuadro. La consola está en reposo y la mezcla prioriza la voz (música 0,30, ducking 0,62).

## 11. Resultados de pruebas reales

| Prueba | Resultado |
|---|---|
| Regresión completa (`tsx --test`, 325 previas + 11 nuevas de v2) | **336/336 aprobadas** (ejecución final del 6 de diciembre de 2026) |
| `tsc --noEmit` | Sin errores |
| `vite build` | Correcto (aviso de chunk grande preexistente) |
| Validación previa a la exportación de «Voz Viva» | `canExport: true`, 10 diálogos, **0 solapes accidentales**, 41,59 s |
| Exportación real en Chromium (headless, SwiftShader) | WebM VP9 + Opus, **1280×720, 41,6 s, 16,1 MB**, render de 62 s. Audio decodificado del archivo: estéreo, 41,59 s, RMS 0,124, pico 0,935. Escena destacada de 16 s a 854×480: correcta |
| Interfaz del laboratorio en el navegador | A/B/C, conversaciones, reproducción y descarga WAV funcionan, sin errores de página |
| 73 muestras WAV generadas | 0 valores no finitos; pico ≤ 0,94; 0 saltos > 0,35 en B y en las frases obligatorias de C (ver §5 sobre «enojo intenso») |
| Rendimiento (Node, CPU del contenedor) | v2: 23,7 ms por frase de 2,39 s de media (RTF 0,0099); 1.1: RTF 0,011; 1.0: RTF 0,0084 |

Muestras: `docs/audio/voice_engine_2/samples/` (índice en `indice_muestras.csv`; se regeneran con `./node_modules/.bin/tsx scripts/voiceEngine2Samples.ts`). Demo: `docs/audio/voice_engine_2/demo/voz_viva_v2_demo.webm` y `voz_viva_v2_master_mix.wav`.

## 12. Limitaciones (honestas)

1. **No es una voz humana grabada ni neuronal.** Mejora la continuidad, el timbre y la prosodia, pero un oyente atento seguirá identificándola como sintética, sobre todo en las vocales largas y en las risas.
2. **Validación perceptual pendiente:** no pude escuchar ni ejecutar ASR (hosts bloqueados). La inteligibilidad no está medida objetivamente; recomiendo una prueba de escucha A/B/C con las muestras.
3. La risa (`[risa]`) y los suspiros son aproximaciones paramétricas sencillas.
4. El G2P léxico conserva las limitaciones del 1.1 en préstamos y siglas (se añadió un pequeño léxico: ok, wey, etc.). Los números se leen en letras, pero no hay normalización de fechas ni de monedas.
5. Las emociones se calibraron por mediciones acústicas y criterio fonético, no con un jurado de oyentes.
6. El espectro de las vocales sigue algo oscuro por encima de 4 kHz en comparación con el habla natural (elegido así para evitar el zumbido metálico del 1.0).
7. Por regla del proyecto, las producciones históricas no se cambiaron a 2.0.

## 13. Evolución futura

- **Capa neuronal opcional** (Piper o Kokoro en ONNX, como descarga voluntaria) que reutilice el plan prosódico de v2. El motor procedural seguiría como respaldo garantizado. Antes habría que revisar la licencia del fonemizador (espeak-ng es GPL).
- Vocoder WORLD con **voces grabadas propias** de los personajes, con su consentimiento.
- Prueba de escucha MOS/MUSHRA y ASR offline (Vosk o whisper.cpp) cuando la red lo permita, para medir la inteligibilidad.
- Normalización de texto ampliada (fechas, monedas, siglas) y más regionalismos.
- Risas y respiraciones con fuente aspirada modulada y modelos de ciclo.
