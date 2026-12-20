# Frente del Río · Operación Vado

Juego de estrategia en tiempo real para escritorio, desarrollado con **Three.js y WebGL 2**. Dirige tanques e infantería en un mapa de 3,6 × 2,4 km con teclado y ratón.

## Jugar sin conexión

Descarga [Frente-del-Rio.zip desde GitHub](https://github.com/dr-ojos/WW2-pro/releases/latest), descomprímelo y abre **index.html** en Chrome de escritorio. Si clonaste el repositorio, puedes abrir ese mismo archivo directamente. Mantén frente.js y style.css junto a index.html.

![Impacto de artillería en la misión Operación Vado](docs/impacto.jpg)

## Taller de campaña

Pulsa **T** o el lápiz de la esquina superior derecha. La partida queda en pausa mientras trabajas.

1. Elige un vehículo, un bando de infantería, Edificios, Árboles o Terreno. Arrastra el modelo para girarlo, usa la rueda para acercarlo y el botón derecho para desplazar la vista. En Terreno hay encuadres de aldea, río y colinas.
2. Parte de un ambiente o de **Diseño actual**. **Crear variante** propone otra combinación para la pestaña activa. Las luces y el color del polvo se comparten en la escena.
3. Ajusta pintura, tonos de camuflaje, escala del patrón, cobertura, rugosidad, desgaste y polvo. Una cobertura baja deja más pintura base visible. La rugosidad reduce el brillo del metal. En Terreno puedes ajustar la intensidad de los detalles finos y los tonos de la tierra, edificios, puentes y vegetación.
4. **Ver original** muestra el aspecto aplicado al entrar en el taller. **Ver edición** vuelve a tu propuesta.
5. Escribe un nombre nuevo y pulsa **Guardar variante** para añadir una copia a la lista local. **Aplicar al juego** conserva el aspecto en ese navegador. **Cancelar** o Esc vuelven a la misión sin cambiar el diseño activo.
6. **Exportar JSON** guarda una copia de todos los ajustes, incluidos los de las otras pestañas. Para llevarla a otra carpeta, navegador o equipo usa **Importar JSON** y después **Aplicar al juego**. El almacenamiento local puede variar según la ubicación del archivo y las preferencias del navegador.

### Inspección de modelos

- **EE. UU.** y **Alemania** permiten alternar entre fusilero y jefe de escuadra. Cada bando tiene uniformes, cascos, equipo de campaña y armas diferentes.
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
| R y clic izquierdo en el campo | Artillería con fuego amigo |
| Esc | Cancelar una orden de artillería o limpiar selección |
| Espacio | Pausar para dar órdenes |
| Flechas o arrastre con botón central | Mover la cámara |
| Rueda | Acercar o alejar |
| Clic en minimapa o nombre de puente | Saltar a la zona |
| A, F, S | Seleccionar todos, centrar o detener |
| H, M, T | Ayuda y reinicio, sonido o taller |

Es una primera misión local contra la computadora. Solo se conservan los diseños. Reiniciar o cerrar la ventana descarta la partida. La cámara del campo tiene ángulo fijo. La infantería, los árboles y las casas se representan con modelos 3D. La maleza baja utiliza una textura recortada. Al alejar la cámara se usan versiones de menor complejidad.

Para comprobar la destrucción, apunta con **R** y haz clic en una casa alejada de tus tropas. Los impactos pueden dañar tejados y muros, derribar árboles y dejar marcas, vigas o escombros hasta el final de la misión. El fuego y el humo se disipan. Los últimos 140 impactos terrestres conservan su marca. Las ruinas siguen bloqueando la ruta y la línea de tiro como antes del impacto. El derribo de árboles es visual y mantiene la protección de la zona de bosque. Los puentes que forman parte del objetivo permanecen transitables.

## Recursos y créditos

- [Three.js](https://github.com/mrdoob/three.js) con licencia MIT incluida en LICENSE-three.txt.
- [Muster WWII de Kenton Wang](https://github.com/Kenton-GMI/muster-ww2/tree/7d2fa86ebc3b999eaf085831cdcd5dccefea63d4) con licencia MIT incluida en vendor/muster/LICENSE. Se adaptaron el M4A3 Sherman y el Panzer IV H, el camuflaje y el desgaste. El juego separa torre y chasis al agrupar sus piezas. La infantería utiliza cuatro modelos de este mismo archivo, con poses modificadas, dos niveles de detalle y animación propia de marcha.
- [EZ-Tree de Daniel Greenheck](https://github.com/dgreenheck/ez-tree/tree/dcf309bd86bd521083d9c70f01f2de45fdc7c457) aporta geometría vegetal y hojas bajo licencia MIT. Se incluyen vendor/ez-tree/LICENSE y vendor/ez-tree/TEXTURES.md. La corteza [Bark001 de ambientCG](https://ambientcg.com/view?id=Bark001) es CC0.
- Materiales [CC0 de Poly Haven](https://polyhaven.com/license) de [hierba](https://polyhaven.com/a/leafy_grass), [camino](https://polyhaven.com/a/grass_path_2), [barro](https://polyhaven.com/a/dry_mud_field_001), [acero](https://polyhaven.com/a/green_metal_rust), [tablones](https://polyhaven.com/a/weathered_planks), [revoque dañado](https://polyhaven.com/a/damaged_plaster), [tejas](https://polyhaven.com/a/roof_tiles) y [ladrillo](https://polyhaven.com/a/worn_brick_wall).
- Arte de arbustos creado con ImageGen. Arquitectura, efectos de destrucción, escenario, reglas y taller desarrollados para esta misión. Sin archivos de Steam.

## Desarrollo

Para trabajar con las fuentes instala Node.js 22 y Chrome de escritorio. Ejecuta los siguientes comandos desde la raíz del repositorio.

```sh
npm ci
npm run build
npm test
npm run test:art
```

La compilación genera frente.js con los modelos y las texturas integrados. Las pruebas simulan victoria y derrota, abren el juego en Chrome y generan capturas locales. Para crear y verificar el paquete portátil usa `npm run portable` en macOS o Linux con zip y unzip instalados.

- src/studio.js define los controles, ambientes y el formato de los diseños.
- src/armor.js agrupa la geometría y aplica los materiales compartidos entre el taller y la misión.
- src/terrain.js y src/world.js construyen el mapa, el relieve y las rutas. La lámina trees.png se utiliza para la maleza baja.
- src/models.js y src/infantry.js gestionan vehículos y soldados. npm run figures regenera las cuatro mallas binarias de infantería con las fuentes de Muster y el simplificador Meshopt incluido en Three.js. Después, ejecuta npm run build.
- src/grove.js prepara los tres niveles de detalle de los árboles. src/village.js construye los módulos y sus estados de daño. src/destruction.js gestiona fuego, humo, fragmentos, luces y marcas de impactos.
- node check-art.mjs comprueba la presentación en Chrome de escritorio y genera capturas de los modelos y de un bombardeo en previews/.
- src/battle.js simula el combate. src/view.js y src/main.js controlan la presentación y las órdenes.
