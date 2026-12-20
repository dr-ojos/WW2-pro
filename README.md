# Frente del Río · Cuatro frentes

Juego de estrategia en tiempo real para escritorio, desarrollado con **Three.js y WebGL 2**. Dirige tanques e infantería en un mapa de 3,6 × 2,4 km con teclado y ratón.

## Jugar sin conexión

Descomprime Frente-del-Rio.zip y abre **index.html** en Chrome de escritorio. Si clonaste el repositorio, puedes abrir ese mismo archivo directamente. Mantén frente.js y style.css junto a index.html.

![El pelotón Bravo en la aldea antes de avanzar hacia los puentes](docs/despliegue.jpg)

## Escenarios y ambiente

Pulsa el nombre del frente, arriba a la derecha, para iniciar una partida en Normandía, las Ardenas, el Frente Oriental o el norte de África. Los cuatro escenarios comparten el objetivo de tomar tres puentes. Varían el curso del río, la distribución de la vegetación y las aldeas, el relieve, los blindados iniciales y el ambiente. Cambiar de escenario reinicia la misión.

**Operación Vado** transcurre en una comarca ficticia inspirada en el bocage normando de 1944. Una carretera de grava atraviesa la aldea central. Al norte, un camino de tierra serpentea entre bosques y granjas. Al sur, un carril estrecho desciende al río entre prados, huertos y sembrados. El mapa táctico muestra los cruces y las zonas boscosas. Para cavar, busca una superficie de pendiente suave, incluso en las lomas.

En Normandía, el puente norte se distingue por sus celosías de acero remachado. El del centro conserva tres arcos de piedra y una calzada adoquinada en pendiente. Al sur, un paso de campaña sobre pilotes lleva dos bandas de tablones para las ruedas y las orugas. Las unidades entran por los accesos y siguen la pendiente entre los pretiles.

En Normandía el ambiente inicial es **Cielo de plomo**. Si ya tenías un diseño aplicado, el juego lo conserva. Pulsa **T**, elige el ambiente y pulsa **Aplicar al juego** para cambiarlo. Las nubes proyectan sombras sobre el paisaje. Los diseños anteriores conservan sus colores e iluminación y el juego ignora el antiguo ajuste de niebla. Las fachadas combinan revoque erosionado, ladrillo expuesto, humedad y carpintería deteriorada.

En los patios hay pozos, carros, huertos, tendederos, pilas de leña, macetas y barriles. Las cercas incluyen portones, herrajes y listones irregulares. Las líneas eléctricas llevan aisladores y luminarias. Estos detalles de ambientación conservan las rutas de la misión. Las trincheras tienen suelo de tablones, refuerzos de madera, parapetos de tierra y escalera.

![Aldea bajo la lluvia](docs/aldea.jpg)

## Proporciones en el campo

Los modelos de infantería, vehículos y artillería comparten una escala de 2,55 unidades visuales por metro. La altura de referencia con casco es de 1,72 m, con variación individual de alrededor del 2,5 %. Cada soldado conserva su escala al subir y bajar. La referencia de las puertas domésticas es de 2,12 m desde el umbral y los postes enteros miden 9,2 m, con una base de unos 25 cm que se estrecha hacia la punta. El taller amplía cada pieza para inspeccionarla.

Las distancias del mapa, los alcances y los tiempos de marcha mantienen la escala táctica de la misión. Los patios y postes son decorativos.

El patrón de camuflaje y la distribución de barro y arañazos varían entre unidades. Las ruedas giran según la distancia recorrida. Los Willys llevan el parabrisas levantado o abatido. Los camiones llevan bancos laterales en la caja abierta. Las cajas y los bidones van detrás de la cabina, disminuyen al repartir la carga y vuelven al reponerla en el depósito.

![Infantería, Sherman y tendido eléctrico junto a la casa](docs/escala.jpg)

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

Los pasajeros conservan salud, experiencia y munición. El fuego se interrumpe durante la maniobra de subir o bajar y queda suspendido sin tiradores. Mientras viajan, los soldados no construyen ni capturan puentes. Si el transporte queda destruido, desembarcan de emergencia. El camión mantiene su capacidad de abastecimiento.

![Pasajeros de los tres transportes y detalles de la artillería](docs/transporte.jpg)

## Mando y suministros

Abre **Mando** con **B**. El rombo indica los suministros disponibles. La reserva inicial es de 480 y el límite es 999. La reserva crece con el tiempo, los puentes controlados y los depósitos activos. Para construir, elige una obra y haz clic en el terreno a menos de 150 m de un ingeniero vivo. El círculo verde indica un emplazamiento válido. Esc cancela la orden.

| Orden | Efecto |
| --- | --- |
| Cuartel | Permite reclutar grupos de cinco soldados. |
| Taller | Repara vehículos y habilita Sherman, Churchill VII, T-34/85, Cromwell IV e IS-2. Los rivales emplean Panzer IV, Panther G, Tiger I y StuG III según el escenario. |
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

![Parte de una escuadra](docs/personal.jpg)

## La línea de defensa

Pulsa **2** para centrar a Bravo y **G** para que sus escuadras caven donde haya espacio. Las que estén sobre el camino tendrán que salir de él. Espera ocho segundos de juego y usa la rueda para acercarte al parapeto. La posición queda disponible para cualquiera de los dos bandos.

![La infantería de Bravo se atrinchera](docs/posicion.jpg)

- **Cobertura.** Los sacos protegen del fuego que llega desde su lado de la trinchera. Los flancos y la retaguardia quedan expuestos. Los restos de un tanque protegen a la infantería cercana cuando están entre ella y el atacante.
- **Blindados en marcha.** Cada cadena avanza según la distancia recorrida por su lado del carro. Las ruedas suben y bajan con el relieve y el casco amortigua el movimiento. Las orugas dejan dos huellas superficiales que se atenúan con el tiempo. Se distinguen mejor en campo abierto que en los caminos y puentes. Al iniciar la marcha aumenta brevemente el humo de los escapes. Acerca la cámara para escuchar el motor y las cadenas. Pulsa **M** para silenciar el juego.
- **Disparo de los blindados.** El tubo retrocede y recupera su posición mientras la suspensión amortigua el impulso en la dirección del tiro. Al destello le siguen una nube de humo y un abanico de polvo a ras del suelo. Sobre el agua y el tablero de los puentes no se levanta polvo.
- **Marcha y sonido de los carros.** Los carros aceleran de forma progresiva, conservan la marcha entre puntos de ruta y frenan al llegar. Los pesados tardan dos segundos en alcanzar su velocidad máxima en campo abierto y los demás tardan 1,4 segundos. Cuanto más lejos esté el cañón del centro de la cámara, más tarde llega el sonido y más destacan los ecos frente al golpe inicial.
- **Movimiento.** Las escuadras alcanzadas se agachan y reducen el ritmo de marcha y disparo. Si tienen un refugio adecuado cerca y están libres de órdenes, pueden replegarse. Pulsa **S** para mantener la posición. Moverse o detenerse cancela la excavación.
- **Heridos.** La primera vez que cae un soldado, una cruz marca su posición durante 38 segundos. Los sanitarios acuden desde 57 m y tardan tres segundos en atenderlo. Otros compañeros libres de combate pueden hacerlo desde 32 m en seis segundos. La ayuda se interrumpe si el rescatador vuelve a moverse por orden del jugador o queda bajo fuego intenso. El herido se reincorpora con un 68 % de su salud máxima si queda otro integrante de su escuadra en pie.
- **Cámara.** Las flechas desplazan la vista en los ejes de la pantalla. El minimapa mantiene el norte arriba y dibuja la zona visible con un marco inclinado.

## Taller de campaña

Pulsa **T** o el lápiz de la esquina superior derecha. La partida queda en pausa mientras trabajas.

1. Elige un vehículo, un bando de infantería, Edificios, Árboles o Terreno. Arrastra el modelo para girarlo, usa la rueda para acercarlo y el botón derecho para desplazar la vista. En Terreno hay encuadres de aldea, río y colinas.
2. Parte de un ambiente o de **Diseño actual**. **Crear variante** propone otra combinación para la pestaña activa. Las luces y el color del polvo se comparten en la escena.
3. Ajusta pintura, tonos de camuflaje, escala del patrón, cobertura, rugosidad, desgaste y polvo. Una cobertura baja deja más pintura base visible. La rugosidad reduce el brillo del metal. En Terreno puedes ajustar la intensidad de los detalles finos y los tonos de la tierra, edificios, puentes y vegetación.
4. **Ver original** muestra el aspecto aplicado al entrar en el taller. **Ver edición** vuelve a tu propuesta.
5. Escribe un nombre nuevo y pulsa **Guardar variante** para añadir una copia a la lista local. **Aplicar al juego** conserva el aspecto en ese navegador. **Cancelar** o Esc vuelven a la misión sin cambiar el diseño activo.
6. **Exportar JSON** guarda una copia de todos los ajustes, incluidos los de las otras pestañas. Para llevarla a otra carpeta, navegador o equipo usa **Importar JSON** y después **Aplicar al juego**. El almacenamiento local puede variar según la ubicación del archivo y las preferencias del navegador.

### Inspección de modelos

- En las dos primeras pestañas, el selector **Vehículos y artillería** permite inspeccionar nueve blindados, dos camiones, el jeep y cuatro piezas de artillería. Cada uno conserva su propia pintura, desgaste y polvo. Los diseños antiguos mantienen los ajustes de los dos carros originales.
- **EE. UU.** y **Alemania** permiten alternar entre fusilero y jefe de escuadra. Cada bando tiene uniformes, cascos, equipo de campaña y armas diferentes. El selector de movimiento permite examinar la marcha, la carrera, el arrastre, el tiro tendido y otras posturas. Usa **Ver uniforme** para acercarte al rostro y al equipo en postura de vigilancia y **Cuerpo entero** para alejarte. Pulsa **Pausar** para girar la figura detenida y **Continuar** para reanudar la secuencia.
- **Edificios** permite recorrer seis construcciones con **Otro edificio**. Usa **Dañar**, **Derrumbar** y **Restaurar** para inspeccionar cada etapa sin cambiar la partida.
- **Árboles** muestra los modelos de roble, pino y fresno. Puedes cambiar el tono general de las hojas y comprobarlo en el mapa.

Las selecciones de modelos y el estado de daño son vistas de inspección. Las variantes guardan los ajustes de arte, sin incluir las vistas de inspección ni la partida.

El taller personaliza materiales e iluminación de los modelos incluidos. Crear otra clase de vehículo requiere incorporar su geometría y adaptar el movimiento de la torreta en el proyecto fuente.

## Misión

Toma los tres puentes con infantería y consérvalos durante 65 segundos. Cada objetivo genera un contraataque desde el este. La guarnición recibe menos daño dentro del círculo después de tomar la bandera. La escala de unidades, las velocidades y los tiempos están adaptados a la jugabilidad.

| Control | Acción |
| --- | --- |
| 1, 2, 3 | Seleccionar y centrar Alfa, Bravo o Charlie |
| Clic o arrastre izquierdo | Seleccionar una unidad o varias |
| Mayús y clic | Añadir o quitar una unidad |
| Clic derecho en terreno o minimapa | Ordenar movimiento |
| Clic derecho en un rival visible | Concentrar fuego |
| X y clic izquierdo en un enemigo | Atacar al objetivo prioritario y acercarse hasta tenerlo a tiro |
| X y clic izquierdo en terreno | Avanzar, detenerse para combatir y reanudar la marcha al despejar la zona |
| V | Fuego a discreción, automático desde el inicio |
| O | Solo observar, detectar sin disparar ni responder al fuego |
| B, I | Mando y parte de personal |
| E | Bajar o subir soldados con el transporte detenido |
| G | Cavar una trinchera en terreno llano y libre |
| R y clic izquierdo en el campo | Artillería con fuego amigo |
| Esc | Cancelar la orden pendiente o limpiar la selección |
| Espacio | Pausar para dar órdenes |
| Flechas o arrastre con botón central | Mover la cámara |
| Rueda | Acercar o alejar |
| Clic en minimapa o nombre de puente | Saltar a la zona |
| A, F, S | Seleccionar todos, centrar o detener |
| H, M, T | Ayuda y reinicio, sonido o taller |

El modo de fuego se guarda por unidad. **Mover** y **Alto** lo mantienen. **Atacar** vuelve a autorizar el fuego. Si seleccionas unidades con modos diferentes, pulsa **O** o **V** para unificarlos. El disparo depende de la munición, el alcance y la línea de tiro. Los tiradores a bordo solo atacan infantería. Las defensas fijas y la artillería de apoyo son independientes.

Es una primera misión local contra la computadora. Solo se conservan los diseños. Reiniciar o cerrar la ventana descarta la partida. La cámara utiliza una proyección ortográfica oblicua de ángulo fijo. Las trincheras se representan con parapetos elevados y suelo de tablones. Los obstáculos de acero son decorativos. La inteligencia individual se basa en reglas y comparte las órdenes de la escuadra. La producción y la aviación están disponibles para el jugador. El rival recibe contraataques programados. Los escenarios son ficticios y comparten modelos de uniformes y un catálogo de apoyo mixto. Las aeronaves son representaciones simplificadas. La infantería, los árboles y las casas se representan con modelos 3D. La maleza baja utiliza una textura recortada. Al alejar la cámara se usan versiones de menor complejidad.

Para comprobar la destrucción, apunta con **R** y haz clic en una casa alejada de tus tropas. Los impactos pueden dañar tejados y muros, derribar árboles y dejar marcas, vigas o escombros hasta el final de la misión. El fuego y el humo se disipan. Los últimos 140 impactos terrestres conservan su marca. Las ruinas siguen bloqueando la ruta y la línea de tiro como antes del impacto. El derribo de árboles es visual y mantiene la protección de la zona de bosque. Los puentes que forman parte del objetivo permanecen transitables.

## Recursos y créditos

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
npm run test:suspension
npm run test:houses
npm run test:command
```

La compilación genera frente.js con los modelos y las texturas integrados. Las pruebas simulan victoria y derrota, abren el juego en Chrome y generan capturas locales. Para crear y verificar el paquete portátil usa `npm run portable` en macOS o Linux con zip y unzip instalados.

- src/studio.js define los controles, ambientes y el formato de los diseños.
- src/armor.js agrupa la geometría y aplica los materiales compartidos entre el taller y la misión.
- src/terrain.js y src/world.js construyen el mapa, el relieve y las rutas. La lámina trees.png se utiliza para la maleza baja.
- src/crew.js anima cada puesto y src/hatches.js abre las escotillas. npm run figures genera también assets/crew.json con las piezas del uniforme y los agarres para ambos niveles de detalle. npm run test:crew comprueba los 16 modelos en Chrome y guarda primeros planos en previews. También mide la altura de los ocupantes y compara el mismo fusilero a pie junto a cuatro vehículos.
- src/models.js y src/infantry.js gestionan vehículos y soldados. npm run figures regenera las cuatro mallas binarias de infantería con las fuentes de Muster y el simplificador Meshopt incluido en Three.js. Después, ejecuta npm run build.
- src/grove.js prepara los tres niveles de detalle de los árboles. src/village.js construye los módulos y sus estados de daño. src/destruction.js gestiona fuego, humo, fragmentos, luces y marcas de impactos.
- node check-art.mjs comprueba la presentación en Chrome de escritorio y genera capturas de los modelos y de un bombardeo en previews/.
- src/camera.js calcula la proyección y el punto de destino. src/fieldcraft.js gestiona las defensas, la búsqueda de cobertura y las trincheras. src/fortifications.js y src/verges.js dibujan las trincheras y la hierba de los caminos.
- src/battle.js simula el combate. src/view.js y src/main.js controlan la presentación y las órdenes.
- src/soldiers.js simula a cada integrante. src/operations.js gestiona la economía, las defensas y el apoyo. src/command.js presenta las órdenes y el parte individual.
- src/farm.js construye los patios, postes y vallas. La veta de la madera se orienta según el eje largo de cada pieza.
- src/reinforcements.js monta vehículos, aeronaves e instalaciones. src/patina.js define el desgaste de materiales. src/theaters.js reúne los parámetros de los cuatro escenarios.
- src/daylight.js ajusta la altura del sol, el color de la luz indirecta y la suavidad de las sombras en cada frente. El mapa de sombras avanza en pasos de un píxel de su textura para mantener estables los bordes al desplazar la cámara.
