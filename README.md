# Frente del Río · Stalingrado, 1942

Juego de estrategia en tiempo real para escritorio, desarrollado con **Three.js y WebGL 2**. Dirige tanques e infantería en un mapa de 3,6 × 2,4 km con teclado y ratón.

## Jugar sin conexión

Descomprime Frente-del-Rio.zip y abre **index.html** en Chrome de escritorio. Si clonaste el repositorio, puedes abrir ese mismo archivo directamente. Mantén frente.js y style.css junto a index.html.

![Bravo en las calles de Stalingrado](docs/stalingrado.jpg)

## Stalingrado · invierno de 1942

Pulsa **9 de Enero**, **Estación** o **Caídos** para recorrer el centro urbano. Lleva infantería a cada bandera y mantén los tres sectores durante 65 segundos. El Volga limita el avance por el este.

[Comparar el plano de época con las calles del escenario](docs/plano.html)

![Vista general de las manzanas a ambos lados de la vía](docs/barrios.jpg)

### Barrios y patios

Las fachadas se agrupan a lo largo de las calles. De las 1.400 construcciones, 1.020 comparten al menos una pared. Los pasos entre las alas de las manzanas conducen a 99 patios interiores. La infantería busca rutas por los callejones con menos margen que los vehículos. Las entradas de los edificios se orientan hacia la calle o hacia un patio y las medianeras quedan cerradas.

![Patio interior entre edificios adosados](docs/patio.jpg)

### Arquitectura de invierno

En los barrios de viviendas se alternan techos a dos y cuatro aguas, mansardas con buhardillas, balcones y miradores. Los talleres y las manzanas junto a las vías se distinguen por las cubiertas dentadas y las escaleras acristaladas. Una nevada ligera deja zonas de nieve en los tejados y las aceras. En las avenidas se ve el pavimento entre las marcas del tránsito y los incendios.

![Torre de esquina, frontón y miradores en el barrio sur](docs/torre.jpg)

La galería curva junto a la estación toma como referencia la [fotografía de la Casa de los Trabajadores Comunales](https://gorvesti.ru/columns/putevie-zametki/roman-shkoda-vspomnil-odin-iz-samykh-neobychnykh-domov-stalingrada-87663.html). La torre del sur y los aleros se inspiran en [una fotografía de noviembre de 1942 del Bundesarchiv](https://commons.wikimedia.org/wiki/File:Bundesarchiv_Bild_183-B22800,_Russland,_Kampf_um_Stalingrad,_Zerst%C3%B6rungen.jpg). También se consultaron la [vista del centro de 1937](https://volgaland.volsu.ru/en/object/4) y [una calle fotografiada en 1942](https://russiainphoto.ru/photos/4546/). Son interpretaciones para el escenario. La posición y el estado de los edificios y vehículos no reproducen una fecha concreta.

![Galerías y vanos del barrio de la estación](docs/galeria.jpg)

### Calles y ruinas

Las calles se unen en ángulo recto, incluso en las manzanas giradas al sur de la estación. El terreno urbano es plano salvo por los cráteres poco profundos y la bajada al Volga. En las cunetas se acumulan barro, hollín y cascotes. Hay rejillas de desagüe, tapas de registro y rodadas sobre el pavimento.

![Avenida y fachadas de la zona de despliegue](docs/avenida.jpg)

Los derrumbes se extienden desde los muros hasta las veredas y el borde de la calzada. Cerca de los edificios quedan losas y secciones de pared. Más lejos se mezclan vigas partidas, ladrillos, marcos y restos de cubiertas. El polvo de ladrillo y la ceniza interrumpen la nieve.

![Derrumbes sobre la calle](docs/derrumbe.jpg)

Los postes partidos dejan crucetas y aisladores en el suelo. Hay cables colgantes y tramos sueltos sobre el asfalto. Junto a los derrumbes aparecen árboles calcinados y troncos quebrados.

![Cableado cortado y postes caídos](docs/cableado.jpg)
![Árboles carbonizados junto a una fachada derrumbada](docs/vereda.jpg)

Cuando una fachada orientada a la calle cede durante la partida, los fragmentos salen despedidos y quedan sobre el pavimento. Los escombros sueltos permiten el paso. Los edificios en ruinas conservan su huella y los vehículos destruidos siguen bloqueando la ruta.

[Antes del impacto](docs/antes.jpg) · [Después del derrumbe](docs/despues.jpg)

En las calles hay 19 camiones, 13 automóviles y 21 blindados destruidos. Las rutas rodean estos restos. Los 84 puntos de basura y escombros son transitables. La ceniza y el hollín se concentran bajo los vehículos y cerca de las fachadas dañadas.

![Camión calcinado junto al bordillo](docs/camion.jpg)

![Blindado con la torreta desplazada](docs/blindado.jpg)

Las roturas dejan a la vista el interior de los muros y las losas fracturadas. Se conservan ventanas y vigas donde queda parte de la estructura en pie.

![Detalle de muros rotos y forjados](docs/ruinas.jpg)

### Ferrocarril

Las dos vías principales se curvan al oeste de la estación y un ramal vuelve a enlazar con ellas. Hay nueve pasos a nivel con cruces de advertencia, postes y entablado entre los rieles. En las avenidas hay barreras levantadas con brazos de madera estrechos, pintura desgastada y contrapesos de hierro. No circulan trenes.

![Paso a nivel en la avenida de la estación](docs/paso.jpg)

Pulsa **T**, elige **Terreno** y utiliza **Derrumbe**, **Cables**, **Camión**, **Galería**, **Torre**, **Patio**, **Ruinas**, **Paso a nivel** o **Barrio** para recorrer estas zonas. Al cerrar el taller vuelves a la posición anterior de la cámara.

### Ocupar un edificio

Pulsa **2** para centrar a Bravo. Pasa el ratón sobre el bloque de viviendas al sur de la avenida. Un contorno y un mensaje indican si puedes entrar. Con **clic derecho** sobre el tejado, la escuadra seleccionada más cercana se dirige a la puerta. Pulsa **F** para centrarla y acerca la cámara con la rueda.

![Planta baja ocupada, con cinco posiciones de tiro](docs/interior.jpg)

Al entrar se oculta la parte superior del edificio. Cada soldado ocupa una ventana y puede disparar hacia fuera si tiene munición, alcance y línea de tiro. **O** ordena observar, **V** permite disparar y el **clic derecho sobre un enemigo** concentra el fuego sin abandonar el puesto. Para salir, haz **clic derecho en la calle**. La salida devuelve la escuadra al acceso. Si el edificio se derrumba, la evacuación es automática.

Al inicio, 1.082 edificios admiten una escuadra cada uno. Hay viviendas, comercios, escuelas, edificios públicos y un molino. Las casas pequeñas de madera, los talleres de patio, los almacenes ferroviarios y los edificios derrumbados quedan cerrados. Los muros protegen menos después de sufrir daños.

### El sector del plano

El trazado parte de la sección superior derecha de [Stalingrad-Süd, octubre de 1942](https://commons.wikimedia.org/wiki/File:1942_German_map_of_Stalingrad.jpg), escala 1:25 000, Estado Mayor alemán, Library of Congress, G7064.V6S7 1942 .G4, dominio público. El recorte está girado para situar la ribera a la derecha. Se trazaron a mano la curva ferroviaria, las vías principales y las diagonales del centro. Las distancias están comprimidas y los callejones secundarios, las parcelas y el estado de cada fachada se adaptaron a la misión.

**Norte · Plaza del 9 de Enero.** Bloques de viviendas con balcones y el molino de ladrillo de Gerhardt al este. Para extender la zona norte de la hoja se consultaron la reconstrucción [Stalingrad-Mitte](https://commons.wikimedia.org/wiki/File:Stalingrad-Mitte.png) y la [ficha del molino](https://stalingrad-battle.ru/qr/ruiny-melnitsy-im-grudinina.php) del Museo de la Batalla de Stalingrado.

![Viviendas de la plaza del 9 de Enero](docs/enero.jpg)

**Centro · Estación Stalingrado I.** Las vías separan los depósitos y talleres del barrio residencial. La estación tiene marquesina y reloj. Frente al acceso hay una explanada adoquinada con una fuente, bancos y farolas.

![Estación y plaza ferroviaria](docs/estacion.jpg)

**Sur · Plaza de los Combatientes Caídos.** Las diagonales conducen hasta el obelisco, la Casa de los Sóviets, el Correo Central y los almacenes Univermag. La referencia para los edificios y monumentos fue la [historia de la plaza del Museo de la Batalla de Stalingrado](https://stalingrad-battle.ru/projects/emploee-writes/2021/7457/).

![Obelisco y Casa de los Sóviets](docs/plaza.jpg)

### Arte y alcance histórico

El acabado **Ceniza del Volga** combina sombras frías, ladrillo, revoque descascarado, asfalto y adoquines. Las veredas tienen losas y bordillos elevados. El taller conserva los diseños guardados. Pulsa **T** y elige **Edificios** para girar cada modelo o **Terreno** para ver los sectores y los muelles.

Los edificios son interpretaciones originales en 3D. Las posiciones, las oleadas desde el este y los tiempos responden a la misión. El juego conserva el catálogo mixto de unidades y los uniformes anteriores, incluido el de infantería estadounidense. El modelo disponible del T-34 es el T-34/85, posterior a la batalla.

## Proporciones en el campo

Los modelos de infantería, vehículos y artillería comparten una escala de 2,55 unidades visuales por metro. La altura de referencia con casco es de 1,72 m, con variación individual de alrededor del 2,5 %. Cada soldado conserva su escala al subir y bajar. La referencia de las puertas domésticas es de 2,12 m desde el umbral y los postes enteros miden 9,2 m, con una base de unos 25 cm que se estrecha hacia la punta. El taller amplía cada pieza para inspeccionarla.

Las distancias del mapa, los alcances y los tiempos de marcha mantienen la escala táctica de la misión. Los patios son transitables. Los blindados de orugas de ambos bandos pueden abrirse paso entre los obstáculos ligeros.

El patrón de camuflaje y la distribución de barro y arañazos varían entre unidades. Las ruedas giran según la distancia recorrida. Los Willys llevan el parabrisas levantado o abatido. Los camiones llevan bancos laterales en la caja abierta. Las cajas y los bidones van detrás de la cabina, disminuyen al repartir la carga y vuelven al reponerla en el depósito.

![Vehículos y artillería en el taller, con el encuadre ajustado a cada modelo](docs/parque-movil.jpg)

## Tripulaciones

Pulsa **T** y elige **Conductor** para ver la cabina, **Artillero** en el jeep o **Pasajeros** en los camiones, **Dotación** o **Cañón** para la artillería y **Ver tripulación** para los blindados. Con **Vista general** recuperas el encuadre completo. El Willys, el Opel y el ZiS-5V llevan conductor. En los nueve blindados el jefe de carro se asoma por la escotilla y se agacha al disparar.

El PaK 40, el ZiS-3 y los dos obuses cuentan con un apuntador y un cargador. En el taller repiten el movimiento para poder inspeccionarlo. En partida ocupan la pieza al terminar su construcción y la recargan después de cada disparo. Los tripulantes forman parte de la unidad y comparten su estado. Los mandos, costes y tiempos de recarga se mantienen.

![Conductores, jefe de carro y dotaciones de las cuatro piezas](docs/tripulacion.jpg)

## Transporte de infantería

![El mismo fusilero a pie junto al Willys, el Opel, el ZiS-5V y el Sherman](docs/proporcion.jpg)

Los camiones llegan con cinco pasajeros y el Willys con tres. El conductor permanece al volante. Uno de los tres pasajeros del Willys maneja la Browning M2. La ametralladora dispara en ráfagas hacia delante y tiene una cinta de 105 cartuchos. Los fusileros del Opel y del ZiS-5V disparan en cuclillas por su propio costado.

El fuego es automático contra infantería visible. Usa el clic derecho sobre una escuadra enemiga para darle prioridad. En marcha se respeta la ruta y disminuye la precisión. Al detenerse, el vehículo puede orientarse para cubrir al objetivo. Consulta la munición con **I**. Un depósito u otro camión con carga pueden reponerla.

1. Selecciona el vehículo, detén la marcha con **S** y pulsa **E** o **Bajar**. Deja espacio a ambos lados. Si estás en pausa, reanuda con **Espacio** para ver la maniobra.
2. Selecciona la escuadra que se reúne detrás del vehículo y dale órdenes como al resto de la infantería.
3. Para volver a subir, acerca la escuadra a menos de 55 m, selecciona el vehículo vacío y pulsa **E** o **Subir**. Tiene prioridad la última escuadra que bajó. También puedes añadir la escuadra que prefieras a la selección con **Mayús + clic**. Deben caber todos sus soldados vivos y los heridos pendientes deben recibir atención antes de embarcar.

Los pasajeros conservan salud, experiencia y munición. El fuego se interrumpe durante la maniobra de subir o bajar y queda suspendido sin tiradores. Mientras viajan, los soldados no construyen ni capturan sectores. Si el transporte queda destruido, desembarcan de emergencia. El camión mantiene su capacidad de abastecimiento.

![Pasajeros de los tres transportes y detalles de la artillería](docs/transporte.jpg)

## Mando y suministros

Abre **Mando** con **B**. El rombo indica los suministros disponibles. La reserva inicial es de 480 y el límite es 999. La reserva crece con el tiempo, los sectores controlados y los depósitos activos. Para construir, elige una obra y haz clic en el terreno a menos de 150 m de un ingeniero vivo. El círculo verde indica un emplazamiento válido. Esc cancela la orden.

| Orden | Efecto |
| --- | --- |
| Cuartel | Permite reclutar grupos de cinco soldados. |
| Taller | Repara vehículos y habilita Sherman, Churchill VII, T-34/85, Cromwell IV e IS-2. Los rivales emplean Panzer IV y StuG III. |
| Hospital | Recupera salud de soldados vivos en su radio. |
| Depósito | Recarga combustible y munición, y repone la carga del camión. |
| Jeep Willys MB | Explora hasta 465 m en línea de visión. La M2 cubre hasta 212 m con artillero a bordo. |
| Opel Blitz y ZiS-5V | Llevan 100 y 125 unidades de carga, respectivamente. Sus pasajeros cubren los costados hasta 145 m. Selecciona el pelotón que recibirá el camión y envíalo con clic derecho a las unidades que quieras abastecer. |
| Búnker | Protege a infantes próximos y dispara. |
| PaK 40 y ZiS-3 | Priorizan vehículos en línea de visión. El ZiS-3 recarga más rápido. |
| M2A1 de 105 mm y QF de 25 libras | Disparan automáticamente contra enemigos detectados a más de 90 m. Alcances de 520 y 455 m. Evitan disparar si hay tropas propias en la zona, pero las que entren antes del impacto pueden sufrir daños. La orden R sigue disponible por separado. |
| Minas y alambradas | Las minas detonan una vez al paso del enemigo. Las alambradas ralentizan a ambos bandos. |
| P-47, Stuka y bombardero | Pasada en línea, ataque en picado o cinco bombas sucesivas. Comparten recarga y pueden dañar unidades propias. |

Los edificios de servicio tienen un radio de 76 m y el camión abastece a 68 m. Los refuerzos aparecen cerca del último edificio del tipo correspondiente que esté operativo. Las posiciones construidas reciben daño de fuego directo y explosiones.

## Soldados

La infantería adapta su paso al terreno, las amenazas y las órdenes. Ante fuego cercano puede correr agachada, echarse al suelo, avanzar a rastras y levantarse al bajar la presión. La reacción depende de la moral, la experiencia y el valor de cada soldado. Estar tendido reduce en un 24 % la probabilidad de impacto del fuego individual y correr agachado en un 10 % respecto al mismo desplazamiento sin esa postura. Estas reducciones no se aplican a las explosiones.

Pulsa **I** y usa las flechas del panel para recorrer los grupos seleccionados. Cada soldado tiene salud, munición, experiencia, moral, personalidad y tiempos de reacción propios. La escuadra recibe una ruta común. Cada integrante evalúa adversarios visibles, busca cobertura y decide si avanza, dispara, se agacha o auxilia a un herido. La presencia del oficial ayuda a recuperarse de la supresión. El francotirador tiene mayor alcance. El rango y la experiencia se mantienen durante la misión.

## La línea de defensa

Pulsa **2** para centrar a Bravo y **G** para que sus escuadras caven donde haya espacio. Las que estén sobre el camino tendrán que salir de él. Espera ocho segundos de juego y usa la rueda para acercarte al parapeto. La posición queda disponible para cualquiera de los dos bandos.

Para **prolongar una trinchera**, coloca la escuadra más allá de un extremo, aproximadamente a una longitud de trinchera del centro de la posición anterior, y pulsa **G**. La escuadra busca un trazado libre, retira los obstáculos ligeros de la pasarela y conserva la orientación del parapeto. También puede unir dos líneas compatibles si cabe una posición entre ellas. Las calles, los edificios y los restos de vehículos limitan el recorrido. Al abrir una línea independiente, la escuadra orienta los sacos hacia su objetivo visible o hacia donde apunta.

- **Cobertura.** Los sacos protegen del fuego que llega desde su lado de la trinchera. Los flancos y la retaguardia quedan expuestos. Los restos de un tanque protegen a la infantería cercana cuando están entre ella y el atacante.
- **Derribos.** Al pasar sobre una farola, un poste eléctrico o una señal, el tanque lo tumba en la dirección de marcha. Los cables caen y los muros bajos, las cercas, los carros de mano y los bancos se rompen en piezas. También puede tumbar árboles jóvenes y barreras ferroviarias. Se oye el crujido de la madera, el desplome de los ladrillos o el golpe apagado de los sacos según el obstáculo. Las farolas golpean el suelo y, si aún tienen vidrio, se oye cómo se rompe. Los restos permanecen en el suelo y permiten el paso. Los edificios y las defensas construidas mantienen sus reglas de daño.
- **Blindados en marcha.** Cada cadena avanza según la distancia recorrida por su lado del carro. Las ruedas suben y bajan con el relieve y el casco amortigua el movimiento. Las orugas dejan dos huellas superficiales que se atenúan con el tiempo. Se distinguen mejor en campo abierto que en las calles. Al iniciar la marcha aumenta brevemente el humo de los escapes. Acerca la cámara para escuchar el motor y las cadenas. Pulsa **M** para silenciar el juego.
- **Disparo de los blindados.** El tubo retrocede y recupera su posición mientras la suspensión amortigua el impulso en la dirección del tiro. Al destello le siguen una nube de humo y un abanico de polvo a ras del suelo. Sobre el agua no se levanta polvo.
- **Fuego de infantería.** Cada disparo produce un fogonazo de forma variable que sigue la boca del arma. El humo se separa al retroceder el fusil y las vainas rebotan en la calle. Observa la dirección de la que viene el golpe en la reacción del soldado. La tierra levanta polvo, el pavimento desprende gravilla, los muros sueltan fragmentos y el metal produce chispas que se enfrían al caer. Las marcas duran hasta 18 segundos.
- **Granadas de mano.** Cada soldado lleva una granada. Ambos bandos las usan contra infantería a 22–72 m, con ocho segundos entre lanzamientos de una misma escuadra. Para elegir un punto, selecciona infantería, pulsa **N** y haz clic sobre el terreno. El círculo representa los 15 m de alcance de la explosión. **Esc** o el clic derecho cancelan la mira. El modo **Solo observar** también interrumpe la preparación. Si hay aliados junto al objetivo o un muro en medio, el soldado no lanza. Una vez en el aire, la granada puede herir a cualquiera que entre en la zona. El daño disminuye con la distancia y la cobertura. Los depósitos y camiones de suministro reponen las granadas.
- **Sonido del frente.** El viento y el combate lejano se oyen desde la primera interacción. La distancia a la cámara modifica el volumen, el retardo y los agudos de los disparos. Las paredes cercanas devuelven un eco más marcado. Los francotiradores accionan el cerrojo y las ráfagas del Willys siguen la longitud de cada serie. Los búnkeres y el P-47 tienen sus propias ráfagas. Se oyen gritos ocasionales al atacar o recibir un impacto. Las minas combinan detonaciones de granadas con un refuerzo grave. Pulsa **M** para silenciar o reactivar el sonido.
- **Marcha y sonido de los carros.** Los carros aceleran de forma progresiva, conservan la marcha entre puntos de ruta y frenan al llegar. Los pesados tardan dos segundos en alcanzar su velocidad máxima en campo abierto y los demás tardan 1,4 segundos. Cuanto más lejos esté el cañón del centro de la cámara, más tarde llega el sonido y más destacan los ecos frente al golpe inicial.
- **Movimiento.** Al entrar en contacto durante la marcha, unos soldados avanzan agachados y otros cubren el avance. Cuando no hay una ruta de flanqueo, se relevan cada 1,65 segundos. Los rezagados intentan alcanzar al grupo. Al detenerse, comparan su posición con trincheras, esquinas y restos de blindados según la dirección del fuego, la posibilidad de responder y el espacio entre compañeros. Pulsa **S** para mantener la posición. Moverse o detenerse cancela la excavación.
- **Flanqueo.** Con al menos tres soldados en condiciones de disparar, la escuadra compara los dos costados y busca refugios desde los que pueda ver al enemigo. Uno o dos soldados se abren por el lado elegido cuando sus compañeros empiezan a disparar. Al llegar, cubren al segundo grupo desde la nueva posición. Si se corta el fuego de apoyo, los que avanzan hacen una pausa. Las órdenes de alto, observación y retirada tienen prioridad, al igual que el rescate de heridos.
- **En reposo.** Cada soldado cambia de postura a su ritmo. Alterna entre cinco formas de vigilar, apoya una rodilla, cambia el peso de pierna y ajusta la altura del fusil. En terreno despejado puede dar unos pasos cerca de su puesto. Si tiene una orden de mantener la posición, conserva el sitio.
- **Bajo fuego.** Al recibir un impacto o un disparo cercano, los soldados expuestos se tiran al suelo y buscan refugio arrastrándose. Si no encuentran protección, responden tendidos. A cubierto se agachan entre disparos y se asoman brevemente para apuntar y disparar. Al cesar el fuego, retoman la marcha o la vigilancia.
- **Posiciones de tiro.** Al detectar un enemigo, los soldados buscan ángulos de tiro por turnos. Si una esquina les tapa la vista, aprovechan los avisos de sus compañeros para buscar una posición desde la que puedan ver al objetivo. Conservan las trincheras que los protegen y, dentro de los edificios, pueden cambiar a otra ventana libre.
- **Rescate.** La primera vez que cae un soldado, una cruz marca su posición durante 38 segundos. El sanitario puede acudir desde 57 m y otro compañero desde 32 m. Si está expuesto, el rescatador se cuelga el fusil y lo arrastra de espaldas hacia una posición protegida. Busca trincheras, restos de blindados o lugares fuera de la vista del atacante. En terreno abierto intenta alejarlo del fuego. Si ya está protegido, no hay paso o queda poco tiempo, lo atiende donde está.
- **Fuego de cobertura.** Los compañeros priorizan a los enemigos visibles que amenazan al herido o al rescatador. Se mantiene la orden de solo observar. Una nueva orden de marcha puede interrumpir el auxilio. Si el rescatador cae, otro puede continuar desde la última posición del herido.
- **Atención.** La curación comienza cuando termina el traslado. Tarda tres segundos con un sanitario o seis con otro compañero. El herido se reincorpora con un 68 % de su salud máxima si queda otro integrante de la escuadra en pie. Pulsa **I** para ver las tareas de cada soldado.
- **Cámara.** Las flechas desplazan la vista en los ejes de la pantalla. Gira 360° con **Q** y **D** o arrastra con **Mayús + botón central**. **C** recupera el ángulo inicial. El minimapa mantiene la orilla del Volga a la derecha y su marco gira con la vista.
- **Visibilidad y recursos.** Una silueta verde muestra las partes de tus unidades ocultas por el escenario. Selecciona una escuadra o un pelotón para ver la salud en verde y la munición en amarillo sobre cada soldado. Los tanques seleccionados también muestran el combustible en azul. Las barras se vuelven rojas al quedar un 20 % o menos. Acerca la cámara para ver los puntos de salud, los cartuchos o proyectiles y el porcentaje de combustible.

## Taller de campaña

Pulsa **T** o el lápiz de la esquina superior derecha. La partida queda en pausa mientras trabajas.

1. Elige un vehículo, un bando de infantería, Edificios, Árboles o Terreno. Arrastra el modelo para girarlo, usa la rueda para acercarlo y el botón derecho para desplazar la vista. En Terreno hay encuadres del molino, la estación, la Casa de los Sóviets y el Volga.
2. Parte de un ambiente o de **Diseño actual**. **Crear variante** propone otra combinación para la pestaña activa. Las luces y el color del polvo se comparten en la escena.
3. Ajusta pintura, tonos de camuflaje, escala del patrón, cobertura, rugosidad, desgaste y polvo. Una cobertura baja deja más pintura base visible. La rugosidad reduce el brillo del metal. En Terreno puedes ajustar la intensidad de los detalles finos y los tonos de la tierra, edificios, traviesas y vegetación.
4. **Ver original** muestra el aspecto aplicado al entrar en el taller. **Ver edición** vuelve a tu propuesta.
5. Escribe un nombre nuevo y pulsa **Guardar variante** para añadir una copia a la lista local. **Aplicar al juego** conserva el aspecto en ese navegador. **Cancelar** o Esc vuelven a la misión sin cambiar el diseño activo.
6. **Exportar JSON** guarda una copia de todos los ajustes, incluidos los de las otras pestañas. Para llevarla a otra carpeta, navegador o equipo usa **Importar JSON** y después **Aplicar al juego**. El almacenamiento local puede variar según la ubicación del archivo y las preferencias del navegador.

### Inspección de modelos

- En las dos primeras pestañas, el selector **Vehículos y artillería** permite inspeccionar nueve blindados, dos camiones, el jeep y cuatro piezas de artillería. Cada uno conserva su propia pintura, desgaste y polvo. Los diseños antiguos mantienen los ajustes de los dos carros originales.
- **EE. UU.** y **Alemania** permiten alternar entre fusilero y jefe de escuadra. Cada bando tiene uniformes, cascos, equipo de campaña y armas diferentes. El selector de movimiento permite examinar la marcha, la carrera, el arrastre, el tiro tendido y otras posturas. Usa **Ver uniforme** para acercarte al rostro y al equipo en postura de vigilancia y **Cuerpo entero** para alejarte. Pulsa **Pausar** para girar la figura detenida y **Continuar** para reanudar la secuencia.
- **Edificios** permite recorrer 17 modelos con **Otro edificio**. Usa **Dañar**, **Derrumbar** y **Restaurar** para inspeccionar cada etapa sin cambiar la partida.
- **Árboles** muestra los modelos de roble, pino y fresno. Puedes cambiar el tono general de las hojas y comprobarlo en el mapa.

Las selecciones de modelos y el estado de daño son vistas de inspección. Las variantes guardan los ajustes de arte, sin incluir las vistas de inspección ni la partida.

El taller personaliza materiales e iluminación de los modelos incluidos. Crear otra clase de vehículo requiere incorporar su geometría y adaptar el movimiento de la torreta en el proyecto fuente.

## Misión

Toma los tres sectores con infantería y consérvalos durante 65 segundos. Cada objetivo genera un contraataque desde el este. La guarnición recibe menos daño dentro del círculo después de tomar la bandera. La escala de unidades, las velocidades y los tiempos están adaptados a la jugabilidad.

| Control | Acción |
| --- | --- |
| 1, 2, 3 | Seleccionar y centrar Alfa, Bravo o Charlie |
| Clic o arrastre izquierdo | Seleccionar una unidad o varias |
| Mayús y clic | Añadir o quitar una unidad |
| Clic derecho en terreno o minimapa | Salir del edificio y ordenar movimiento |
| Clic derecho en edificio disponible | Ocupar con una escuadra |
| Clic derecho en un rival visible | Concentrar fuego |
| X y clic izquierdo en un enemigo | Atacar al objetivo prioritario y acercarse hasta tenerlo a tiro |
| X y clic izquierdo en terreno | Avanzar, detenerse para combatir y reanudar la marcha al despejar la zona |
| V | Fuego a discreción, automático desde el inicio |
| O | Solo observar, detectar sin disparar ni responder al fuego |
| B, I | Mando y parte de personal |
| E | Bajar o subir soldados con el transporte detenido |
| N y clic izquierdo | Lanzar una granada de mano al punto indicado |
| G | Cavar una trinchera en terreno llano y libre |
| R y clic izquierdo en el campo | Artillería con fuego amigo |
| Esc | Cancelar la orden pendiente o limpiar la selección |
| Espacio | Pausar para dar órdenes |
| Flechas o arrastre con botón central | Mover la cámara |
| Q y D o Mayús + arrastre con botón central | Girar la cámara |
| C | Recuperar el ángulo inicial |
| Rueda | Acercar o alejar |
| Clic en minimapa o nombre de sector | Saltar a la zona |
| A, F, S | Seleccionar todos, centrar o detener |
| H, M, T | Ayuda y reinicio, sonido o taller |

El modo de fuego se guarda por unidad. **Mover** y **Alto** lo mantienen. **Atacar** vuelve a autorizar el fuego. Si seleccionas unidades con modos diferentes, pulsa **O** o **V** para unificarlos. El disparo depende de la munición, el alcance y la línea de tiro. Los tiradores a bordo solo atacan infantería. Las defensas fijas y la artillería de apoyo son independientes.

Es una primera misión local contra la computadora. Solo se conservan los diseños. Reiniciar o cerrar la ventana descarta la partida. La cámara utiliza una proyección ortográfica oblicua con inclinación fija y giro horizontal libre. Las trincheras se representan con parapetos elevados y suelo de tablones. La inteligencia individual se basa en reglas y comparte las órdenes de la escuadra. La producción y la aviación están disponibles para el jugador. El rival recibe contraataques programados. Las aeronaves son representaciones simplificadas. La infantería, los árboles y las casas se representan con modelos 3D. La maleza baja utiliza una textura recortada. Al alejar la cámara se usan versiones de menor complejidad.

Para comprobar la destrucción, apunta con **R** y haz clic en una casa alejada de tus tropas. Los impactos pueden dañar tejados y muros, derribar árboles y dejar marcas, vigas o escombros hasta el final de la misión. Cuando un proyectil de artillería da en el edificio, el destello y los fragmentos salen de la superficie alcanzada. El polvo se expande y una columna de humo asciende desde la brecha y se desvía con el viento. En los edificios que quedan en pie, el incendio empieza cerca del impacto, sale por los huecos de las ventanas y se extiende hacia las habitaciones vecinas y los pisos superiores. Si cae la fachada, los focos activos pasan a los escombros. Los cimientos permanecen fijos. La propagación es visual y no causa daño adicional. El fuego y el humo de los impactos se disipan. Algunas ruinas conservan focos de incendio ambientales. Los últimos 140 impactos terrestres conservan su marca. Las ruinas siguen bloqueando la ruta y la línea de tiro como antes del impacto. El derribo de árboles es visual y mantiene la protección de la zona de bosque.

## Recursos y créditos

- Las explosiones, las llamas y el humo usan [simulaciones de Houdini de Unity Labs Paris](https://unity.com/blog/engine-platform/free-vfx-image-sequences-flipbooks) publicadas por Thomas Iché bajo [CC0](https://creativecommons.org/publicdomain/zero/1.0/). En `assets/vfx` se conservan las hojas Explosion00, Explosion01, Explosion01-nofire, Explosion02HD, Flame03, WispySmoke01 y WispySmoke03 convertidas de TGA a PNG con transparencia. El juego interpola sus fotogramas en Three.js y las incluye en la versión sin conexión. Referencias técnicas de [SideFX Pyro](https://www.sidefx.com/docs/houdini/pyro/explode.html), [Visual Effect Graph Samples](https://github.com/Unity-Technologies/VisualEffectGraph-Samples), [VFX Toolbox](https://github.com/Unity-Technologies/VFXToolbox/blob/master/Documentation~/ImageSequencer.md) y [Three.quarks](https://github.com/Alchemist0823/three.quarks).
- Los derribos combinan doce fragmentos recortados y filtrados de Freesound con licencia [CC0](https://creativecommons.org/publicdomain/zero/1.0/). Madera de [LampEight](https://freesound.org/people/LampEight/sounds/400638/), [mlodydebus](https://freesound.org/people/mlodydebus/sounds/387014/) y [TheLittleCrow](https://freesound.org/people/TheLittleCrow/sounds/589866/). Escombros de [iwanPlays](https://freesound.org/people/iwanPlays/sounds/567249/) y [xkeril](https://freesound.org/people/xkeril/sounds/703247/). Metal de [xkeril](https://freesound.org/people/xkeril/sounds/612079/) y [alegemaate](https://freesound.org/people/alegemaate/sounds/667282/). Vidrio de [C_Rogers](https://freesound.org/people/C_Rogers/sounds/203371/) y sacos de [burbujafilms](https://freesound.org/people/burbujafilms/sounds/392008/).
- Efectos del frente de Freesound, todos [CC0](https://creativecommons.org/publicdomain/zero/1.0/). Los fusiles combinan [MPierluissi](https://freesound.org/people/MPierluissi/sounds/460851/), [bananplyte](https://freesound.org/people/bananplyte/sounds/452154/) y el cerrojo de [Zott820](https://freesound.org/people/Zott820/sounds/370345/). Ráfagas de [SuperPhat](https://freesound.org/people/SuperPhat/sounds/417688/) y qubodup ([M2](https://freesound.org/people/qubodup/sounds/239138/) y [ráfaga sostenida](https://freesound.org/people/qubodup/sounds/482122/)). Explosiones de qubodup ([M67](https://freesound.org/people/qubodup/sounds/67472/), [variante](https://freesound.org/people/qubodup/sounds/67470/) y [detonación lejana](https://freesound.org/people/qubodup/sounds/162363/)). Voces de [WelvynZPorterSamples](https://freesound.org/people/WelvynZPorterSamples/sounds/621341/), [MrFossy](https://freesound.org/people/MrFossy/sounds/547205/) y qubodup ([entrenamiento](https://freesound.org/people/qubodup/sounds/161340/) y [simulacro](https://freesound.org/people/qubodup/sounds/166943/)). Viento de [kyles](https://freesound.org/people/kyles/sounds/454358/) y fuego cruzado de [alanmcki](https://freesound.org/people/alanmcki/sounds/326442/). La recreación usa algunas grabaciones de armas modernas.

- Para los cañones se mezclaron y ecualizaron grabaciones de qubodup en Freesound, todas [CC0](https://creativecommons.org/publicdomain/zero/1.0/). Los 75 mm del Sherman, Churchill y Cromwell combinan [Tank Firing](https://freesound.org/people/qubodup/sounds/168707/) y [M1A1 Abrams](https://freesound.org/people/qubodup/sounds/67522/). Los 75 mm del Panzer IV, StuG III y Panther y el 88 mm del Tiger usan cortes distintos de [Tank Shots](https://freesound.org/people/qubodup/sounds/239135/) con el M1A1. El 85 mm del T-34 combina [XM360](https://freesound.org/people/qubodup/sounds/67526/) y Tank Firing. El 122 mm del IS-2 añade Tank Shots a esas dos fuentes. [Distant Tank Shots](https://freesound.org/people/qubodup/sounds/184275/) aporta la reverberación de campo junto a dos ecos estéreo. Son recreaciones por calibre a partir de grabaciones reales, algunas de armas modernas.

- Motores y orugas de [t26_moving_01.wav de greatmganga](https://freesound.org/people/greatmganga/sounds/329800/) y [Driving Tank Engine de qubodup](https://freesound.org/people/qubodup/sounds/187676/), ambos [CC0](https://creativecommons.org/publicdomain/zero/1.0/). Se recortaron, filtraron y mezclaron para el arranque y la marcha. Los blindados comparten esas dos grabaciones con variaciones de tono.
- [Three.js](https://github.com/mrdoob/three.js) con licencia MIT incluida en LICENSE-three.txt.
- [Muster WWII de Kenton Wang](https://github.com/Kenton-GMI/muster-ww2/tree/7d2fa86ebc3b999eaf085831cdcd5dccefea63d4) con licencia MIT incluida en vendor/muster/LICENSE. Se adaptaron los modelos de Sherman, Panzer IV, Tiger I, Panther G, StuG III, Churchill VII, T-34/85, Cromwell IV, IS-2, Willys MB, Opel Blitz, ZiS-5V, PaK 40, ZiS-3, M2A1 y QF 25, además del camuflaje y el desgaste. El juego separa torre y chasis al agrupar sus piezas. La infantería utiliza cuatro modelos de este mismo archivo, con poses modificadas, dos niveles de detalle y animación esquelética.
- [Materiales, capturas de movimiento y adaptaciones](MOTION.md) de ACCAD / The Ohio State University (CC BY 3.0) y 100STYLE de Ian Mason (CC BY 4.0).
- [EZ-Tree de Daniel Greenheck](https://github.com/dgreenheck/ez-tree/tree/dcf309bd86bd521083d9c70f01f2de45fdc7c457) aporta geometría vegetal y hojas bajo licencia MIT. Se incluyen vendor/ez-tree/LICENSE y vendor/ez-tree/TEXTURES.md. La corteza [Bark001 de ambientCG](https://ambientcg.com/view?id=Bark001) es CC0.
- Las piedras de la ribera utilizan [Rock 01](https://polyhaven.com/a/rock_01) de Rob Tuytel, CC0. La corriente adapta el agua de Ronin ASCII a la cámara y la escala del mapa.
- Materiales [CC0 de Poly Haven](https://polyhaven.com/license) de [hierba](https://polyhaven.com/a/leafy_grass), [camino](https://polyhaven.com/a/grass_path_2), [barro](https://polyhaven.com/a/dry_mud_field_001), [acero](https://polyhaven.com/a/green_metal_rust), [tablones con relieve y rugosidad](https://polyhaven.com/a/weathered_planks), [revoque dañado](https://polyhaven.com/a/damaged_plaster), [tejas](https://polyhaven.com/a/roof_tiles) y [ladrillo](https://polyhaven.com/a/worn_brick_wall).
- Arte de arbustos creado con ImageGen. Arquitectura, efectos de destrucción, escenario, reglas y taller desarrollados para esta misión. Sin archivos de Steam.

## Desarrollo

Para trabajar con las fuentes instala Node.js 22 y Chrome de escritorio. Ejecuta los siguientes comandos desde la raíz del repositorio.

```sh
npm ci
npm run build
npm test
npm run test:field
npm run test:art
npm run test:motion
npm run test:armor
npm run test:engines
npm run test:cannons
npm run test:shots
npm run test:heavy
npm run test:window-fire
npm run test:suspension
npm run test:stalingrad
npm run test:overrun
npm run test:impact-audio
npm run test:blocks
npm run test:command
```

La compilación genera frente.js con los modelos y las texturas integrados. Las pruebas simulan victoria y derrota, abren el juego en Chrome y generan capturas locales. Para crear y verificar el paquete portátil usa `npm run portable` en macOS o Linux con zip y unzip instalados.

- src/studio.js define los controles, ambientes y el formato de los diseños.
- src/armor.js agrupa la geometría y aplica los materiales compartidos entre el taller y la misión.
- src/terrain.js y src/world.js construyen el mapa, el relieve y las rutas. La lámina trees.png se utiliza para la maleza baja.
- Los nueve blindados y las cuatro piezas de campaña comparten el retroceso de `src/recoil.js`. En `src/muzzle.js` los gases salen por la boca y por las ventanas del freno cuando la pieza lo lleva. `src/shell-impact.js` separa los impactos en blindaje, suelo y agua. Se consultaron [THREE.Fire](https://github.com/mattatz/THREE.Fire) y [Three.js Fire Pro](https://github.com/dgreenheck/threejs-fire-pro) para el fuego volumétrico. El humo y las explosiones aprovechan las [secuencias CC0 de Unity Labs Paris](https://unity.com/blog/engine-platform/free-vfx-image-sequences-flipbooks). `npm run test:heavy` comprueba la alineación del cañón y guarda capturas. Con `-- --reel` genera fotogramas a cámara lenta en `previews/pesados`.
- src/weapon-flash.js dibuja el fogonazo en el taller y en combate. src/small-arms.js y src/shot-contact.js resuelven humo, vainas, superficies e impactos. Las referencias técnicas fueron [Three.quarks](https://github.com/Alchemist0823/three.quarks) para orientar partículas y el [ejemplo de Three.js](https://github.com/mrdoob/three.js/blob/dev/examples/webgpu_particles.html) para la evolución del humo. El juego genera estos efectos localmente.
- src/crew.js anima cada puesto y src/hatches.js abre las escotillas. npm run figures genera también assets/crew.json con las piezas del uniforme y los agarres para ambos niveles de detalle. npm run test:crew comprueba los 16 modelos en Chrome y guarda primeros planos en previews. También mide la altura de los ocupantes y compara el mismo fusilero a pie junto a cuatro vehículos.
- src/models.js y src/infantry.js gestionan vehículos y soldados. npm run figures regenera las cuatro mallas binarias de infantería con las fuentes de Muster y el simplificador Meshopt incluido en Three.js. Después, ejecuta npm run build.
- src/grove.js prepara los tres niveles de detalle de los árboles. src/stalingrad-art.js construye los módulos y sus estados de daño. src/destruction.js gestiona fuego, humo, fragmentos, luces y marcas de impactos.
- node check-art.mjs comprueba la presentación en Chrome de escritorio y genera capturas de los modelos y de un bombardeo en previews/.
- src/camera.js calcula la proyección y el punto de destino. src/fieldcraft.js gestiona las defensas, la búsqueda de cobertura y las trincheras. src/fortifications.js y src/verges.js dibujan las trincheras y la hierba de los caminos.
- src/battle.js simula el combate. src/view.js y src/main.js controlan la presentación y las órdenes.
- src/soldiers.js simula a cada integrante. src/operations.js gestiona la economía, las defensas y el apoyo. src/command.js presenta las órdenes y el parte individual.
- src/stalingrad-map.js distribuye los edificios, los cráteres, las vías y las calles. src/urban-ground.js y src/street-wear.js generan pavimentos, desgaste y mobiliario. src/masonry.js construye los bordes de muros y losas rotos. src/courtyards.js detalla los patios y accesos. src/railway.js construye los rieles, el balasto y las señales. src/garrison.js gestiona accesos, puestos de tiro y daños. node tools/plan.mjs actualiza la comparación cartográfica.
- src/reinforcements.js monta vehículos, aeronaves e instalaciones. src/patina.js define el desgaste de materiales. src/theaters.js reúne los parámetros de la misión.
- src/daylight.js ajusta la altura del sol, el color de la luz indirecta y la suavidad de las sombras del escenario. El mapa de sombras avanza en pasos de un píxel de su textura para mantener estables los bordes al desplazar la cámara.
