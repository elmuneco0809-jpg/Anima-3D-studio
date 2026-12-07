# Catálogo de Actuación Humana: Expresiones, Fatiga, 45 Animaciones y 16 Interacciones

Todos los sistemas se evalúan en `src/narrative/humanPerformance.ts` y se aplican sobre rigs humanos reales mediante `src/narrative/urbanRigAdapter.ts` (`AnimaCharacterBuilder.ts` y `CustomHumanBuilder.ts`).

---

## 1. Expresiones Faciales Mezclables (17) y Modos de Mirada (8)

### 17 Expresiones (`NARRATIVE_EXPRESSIONS`)
`neutral`, `alegria`, `confusion`, `preocupacion`, `agotamiento`, `irritacion`, `enojo`, `tristeza`, `miedo`, `desorientacion`, `panico`, `alivio`, `sorpresa`, `sospecha`, `incredulidad`, `concentracion`, `mirada_vacia`.

- Pueden combinarse en simultáneo con pesos `0..1` mediante `evaluateNarrativeFacialState({ expressions: [...] })`.
- Incluyen microexpresiones fisiológicas sutiles, parpadeo variable según fatiga y capa de visemas de diálogo.

### 8 Modos de Mirada (`NARRATIVE_GAZE_MODES`)
`mirar_otro_personaje`, `mirar_camara`, `mirar_objeto`, `mirar_ventana`, `mirar_suelo`, `mirar_horizonte`, `evitar_contacto_visual`, `mirada_perdida`.

- Separan independientemente rotación ocular (`eyeX`, `eyeY`), rotación de cabeza (`headYaw`, `headPitch`) y acompañamiento sutil de torso (`torsoYaw`).

---

## 2. Sistema Progresivo de Fatiga (`0–100%`)

### 5 Presets no vinculados a horas fijas (`FATIGUE_PRESETS`)
1. `descansado` — Descansado (`0%`)
2. `cansancio_leve` — Cansancio leve (`25%`)
3. `cansancio_moderado` — Cansancio moderado (`50%`)
4. `agotamiento_severo` — Agotamiento severo (`78%`)
5. `colapso_fisico` — Colapso físico / extremo (`96%`)

### 12 Parámetros independientes (`FatigueProfile`)
`darkCircles` (mallas sutiles de ojeras en el rig facial vía `updateEyeFatigueVisual`), `eyelidDroop`, `postureSlump`, `movementSpeed`, `blinkRate`, `coordination`, `stability`, `breathing`, `facialFatigue`, `headDroop`, `attentionDrift`, `hairWardrobeDishevel`.

---

## 3. Catálogo de 45 Animaciones Urbanas Avanzadas (`URBAN_ANIMATIONS`)

### A. Domésticas (14)
1. `acostarse` — Acostarse en cama
2. `intentar_dormir` — Intentar dormir (inquietud en cama)
3. `dar_vueltas_cama` — Dar vueltas en la cama
4. `despertar_bruscamente` — Despertar bruscamente
5. `sentarse_borde_cama` — Sentarse en el borde de la cama
6. `levantarse_cama` — Levantarse de la cama
7. `caminar_descalzo_casa` — Caminar despacio por casa
8. `mirar_reloj` — Mirar el reloj
9. `mirar_ventana` — Mirar por la ventana
10. `abrir_cerrar_cortina` — Abrir o cerrar cortina
11. `encender_apagar_lampara` — Encender o apagar lámpara
12. `preparar_cafe` — Preparar café
13. `beber_agua_cafe` — Beber agua o café
14. `usar_telefono` — Usar el teléfono móvil

### B. Agotamiento y Sueño (12)
15. `bostezar` — Bostezar profundamente
16. `frotarse_ojos` — Frotarse los ojos
17. `masajearse_sienes` — Masajearse las sienes
18. `apoyarse_pared` — Apoyarse contra la pared
19. `apoyarse_mesa` — Apoyarse sobre la mesa
20. `cabecear_sueno` — Cabecear de sueño (micro-cabeceo)
21. `microsueno_sentado` — Microsueño sentado con sobresalto
22. `caminar_agotado` — Caminar agotado y lento
23. `perder_equilibrio` — Perder brevemente el equilibrio
24. `sentarse_desplomado` — Sentarse desplomado
25. `respirar_pesadamente` — Respirar pesadamente
26. `colapsar_cansancio` — Colapsar por cansancio

### C. Emocionales y Sociales (11)
27. `escuchar_atento` — Escuchar atentamente
28. `conversar_gestos` — Conversar con gestos naturales
29. `asentir` — Asentir con la cabeza
30. `negar_cabeza` — Negar con la cabeza
31. `encogerse_hombros` — Encogerse de hombros
32. `discutir_tenso` — Discutir con tensión
33. `calmar_alguien` — Gesto calmado hacia otro personaje
34. `mirar_alrededor_inquieto` — Mirar alrededor con inquietud
35. `detenerse_sobresalto` — Detenerse sobresaltado
36. `retroceder_miedo` — Retroceder con miedo
37. `cubrirse_rostro` — Cubrirse el rostro con las manos

### D. Médicas y Urbanas (8)
38. `revisar_pulso` — Revisar el pulso
39. `examinar_pupilas` — Examinar pupilas con linterna
40. `tomar_notas_clinicas` — Tomar notas clínicas
41. `esperar_impaciente` — Esperar impaciente en sala
42. `hacer_fila` — Hacer fila
43. `comprar_supermercado` — Comprar en supermercado
44. `reportar_noticias_camara` — Reportar noticias frente a cámara
45. `conducir_vehiculo` — Conducir vehículo

---

## 4. 16 Interacciones Sincronizadas entre Dos Personajes (con IK de Brazo)

Evaluadas mediante `evaluateCharacterInteraction` y el solucionador analítico de 2 huesos `solveArmContactIK` (hombro → codo → mano, verificando error de contacto `< 3 cm` dentro de alcance anatómico):

1. `conversacion_cara_a_cara`
2. `mirarse_silencio`
3. `sentarse_juntos_hablar`
4. `caminar_conversando`
5. `tomar_mano` *(contacto IK)*
6. `poner_mano_hombro` *(contacto IK)*
7. `abrazar_consolar` *(contacto IK)*
8. `ayudar_levantarse` *(contacto IK)*
9. `sostener_agotado` *(contacto IK)*
10. `entregar_objeto` *(contacto IK)*
11. `recibir_objeto` *(contacto IK)*
12. `discutir_confrontacion`
13. `calmar_crisis` *(contacto IK)*
14. `medico_examinar_paciente` *(contacto IK)*
15. `observar_pantalla_juntos`
16. `despedida_preocupada`
