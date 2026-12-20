# Movimiento de la infantería

Los modelos, las armas y el equipo se conservan en las cuatro mallas de Muster WWII. Los datos de movimiento se adaptaron a sus proporciones en el proyecto. No se distribuyen personajes de referencia ni se necesitan servicios en línea para jugar.

En la carrera normal y agachada, cada soldado tiene su propio ritmo, altura de paso, separación de pies, inclinación y balanceo. La bota gira sobre el talón al llegar, se apoya en la pendiente y pivota sobre la punta para despegar. La pelvis baja para absorber el peso sin estirar la pierna. En el taller, el suelo recorre la misma distancia que la zancada.

En campo abierto, la referencia de la escuadra avanza a 3,35 m/s a escala visual y velocidad de juego normal. Al detectar al enemigo baja a 2,21 m/s antes de aplicar los efectos del terreno y el estrés. El límite de carrera individual de pie es de 4,65 m/s. Son valores de diseño del juego.

Cada soldado elige tramos cortos según el espacio entre compañeros, los refugios próximos y la dirección de la amenaza. Las pausas para observar o disparar se escalonan. Los rezagados priorizan alcanzar al grupo y el grupo reduce la marcha si se queda atrás al menos la mitad. El cansancio se acumula al correr y disminuye al descansar.

La prueba `node test-motion.mjs` comprueba el ritmo individual y la cohesión al entrar en contacto, el tiempo de apoyo y vuelo, el deslizamiento con la suela cerca del suelo y el apoyo completo a 30, 60 y 120 fotogramas por segundo.

## Créditos y licencias

- [Open Motion Project](https://accad.osu.edu/research/motion-lab/mocap-system-and-data), ACCAD / The Ohio State University, [Creative Commons Reconocimiento 3.0](https://creativecommons.org/licenses/by/3.0/). Del archivo [Male 1 BVH](https://accad.osu.edu/sites/accad.osu.edu/files/Male1_bvh.zip) se usan fragmentos de B3 (marcha), C03 (carrera), A8 (descenso), A10 (incorporación) y A11 (arrastre militar).
- [The 100STYLE Dataset](https://www.ianxmason.com/100style/), Ian Mason, [Creative Commons Reconocimiento 4.0](https://creativecommons.org/licenses/by/4.0/). Se usan [Crouched_FR](https://drive.google.com/uc?export=download&id=1cua_jamSDluGghSQNnHfLqixP4klK88-) y [Crouched_FW](https://drive.google.com/uc?export=download&id=1JI5eG43F3MiK9AnJZe77wB5iaZxM_GVt). Referencia académica de Mason, Starke y Komura (2022), [Real-Time Style Modelling of Human Locomotion via Feature-Wise Transformations and Local Motion Phases](https://doi.org/10.1145/3522618).

Se recortaron las capturas, se cambiaron los ejes y la escala, se extrajeron trayectorias relativas a la cadera y se ajustaron los extremos de cada ciclo. La velocidad responde a la simulación. El arma, las manos, la postura del tronco, la cojera, los gestos de protección y el ajuste al suelo se resuelven dentro del juego. Al redistribuir las secuencias adaptadas, conserva los créditos, los enlaces de licencia y la indicación de cambios.

## Regeneración opcional

Los archivos derivados están incluidos. Para regenerarlos con los tres originales descargados, ejecuta desde la raíz del proyecto lo siguiente.

```sh
node tools/motion.mjs Male1_bvh.zip Crouched_FR.bvh Crouched_FW.bvh
npm run figures
npm run build
node test-motion.mjs
npm run test:motion
```

El primer comando necesita Node.js y unzip. El último utiliza Chrome. El proceso de generación guarda los puntos de articulación y los anclajes del arma en assets/bind.json, dos influencias por vértice en assets/skin.bin y las curvas de movimiento en assets/motion.json. Los dos niveles de detalle de cada figura comparten las mismas articulaciones.

## Acabados de los soldados

La tela de los uniformes, la lona del correaje y el cuero usan los mapas de normales OpenGL de 1K de [Denim Fabric 06](https://polyhaven.com/a/denim_fabric_06), [Hessian 230](https://polyhaven.com/a/hessian_230) y [Brown Leather](https://polyhaven.com/a/brown_leather) de Poly Haven, respectivamente. Los tres son [CC0](https://polyhaven.com/license). Los colores, la suciedad, la insignia de la manga y el desgaste se componen en el juego. La insignia es un diseño artístico.

Al ejecutar `npm run figures`, [three-mesh-bvh](https://github.com/gkjohnson/three-mesh-bvh) (MIT) permite ajustar las correas y la red del M1 y calcular la oclusión ambiental. Se usa solo durante la generación. El penúltimo byte de cada vértice de 14 bytes guarda la oclusión y el último combina el material en los cuatro bits bajos y el desgaste de aristas en los cuatro altos. Las mallas de cerca incluyen cordones y hebillas adicionales. Las de distancia conservan los materiales y los pliegues con menos triángulos.

## Carrera y lectura desde la cámara táctica

La pista de 20 canales de cada ciclo conserva los 12 controles de desplazamiento y extremidades. Los últimos ocho recogen giro e inclinación de la pelvis, giro e inclinación de los hombros, flexión y desplazamiento lateral del tronco, y diferencia de avance entre los codos y entre las rodillas. Los movimientos de la parte superior se centran y se filtran en bucle. El giro del tórax se aplica en el eje de la columna. La cintura tiene una articulación propia entre la pelvis y el pecho. Los dos brazos se resuelven hasta las empuñaduras originales y la cabeza compensa una parte del movimiento.

La posición y la fase del paso se interpolan entre los estados de la simulación. Durante una carrera de recuperación muy rápida, se limita la frecuencia para evitar que las piernas se aceleren en exceso. La simulación conserva su escala táctica, así que el apoyo no siempre queda fijo en un único punto del terreno.

Para el casco de los dos soldados alemanes se usaron el perfil lateral facilitado por el jugador y la [pieza M35/40 del Australian War Memorial](https://www.awm.gov.au/collection/C1036245) como referencias visuales. La forma se construye en la malla original. La fotografía no se incorpora al juego.
