# Croqui.

[Português](README.md) · [English](README.en.md) · Español

Planificador de home office en 3D, para la web. La persona indica las medidas de la habitación, coloca puerta, ventana y muebles, compara dos alternativas y ve qué cabe antes de comprar.

Este repositorio es la versión abierta de Croqui.: el planificador entero, sin publicación en línea, sin enlaces de afiliado, sin venta, sin cuentas de usuario, sin IA y sin servidor. Todo corre en tu computadora, y el código es libre para estudiar y cambiar (véase [Licencia](#licencia)).

El nombre es "Croqui.", con el punto final: así aparece en el título, en la marca y en el pie. En medio de una frase aparece sin el punto ("Croqui avisa…"). El nombre interno `cabe`, que aparece en las claves del navegador, es del comienzo del proyecto y se mantiene a propósito.

## Ejecutar

Hace falta Node 22 o más reciente.

```bash
npm install
npm run dev
```

Se abre en http://localhost:5173. Para probarlo en el celular, usa la dirección de red que aparece en la terminal.

| Comando | Qué hace |
|---|---|
| `npm run dev` | Servidor de desarrollo |
| `npm test` | Pruebas de las reglas (encaje, puerta, precios, tiendas) |
| `npm run build` | Verifica los tipos y genera el sitio en `dist/` |
| `npm run preview` | Abre el sitio generado en `dist/` |

En GitHub, el CI (`.github/workflows/ci.yml`) prueba y genera cada rama y cada pull request.

El resultado en `dist/` es un sitio estático, sin servidor. Este repositorio no incluye publicación.

## Dónde está cada cosa

- `src/model/`: medidas, reglas de encaje, catálogo, precios y tiendas. Todo en centímetros. La lista de piezas está en `src/model/pieces.ts`; `src/model/catalog.ts` consulta y redimensiona.
- `src/scene/`: el ambiente 3D en Three.js, con muebles, materiales, cámara y gestos. Los modelos 3D están en `src/scene/furniture/`; las texturas, en `src/scene/textures/`.
- `src/ui/`: paneles y pantallas en Preact.
- `src/app/`: estado del proyecto (`store.ts`), proyectos guardados, resumen y cinta métrica de realidad aumentada.
- `src/pdf/`: hoja de montaje, pedido de presupuesto y fichas en PDF.
- `tests/`: pruebas de las reglas.

## Hoja de montaje

El botón "Folha de montagem", en el resumen, genera un PDF en A4 con la planta a escala, la distancia de cada pieza a las cuatro paredes, la lista de compras, las paredes vistas de frente y la ficha de cada mueble planeado, para cada alternativa con muebles. La planta y las tablas están en `src/pdf/`, con los cálculos en `src/model/assembly.ts`. Las vistas están en `src/pdf/elevation.ts`, con los cálculos en `src/model/elevation.ts`.

La hoja abre con una portada: la imagen 3D de la primera alternativa con muebles, lo que el proyecto pide a cada profesional (compra y montaje, instalación eléctrica, carpintería) con la página de cada parte, las medidas de la habitación y líneas para anotar a mano. La portada se dibuja al final, cuando ya se sabe dónde quedó cada parte, y pasa al frente del archivo.

Una pared solo gana página si tiene puerta, ventana, punto de la instalación o alguna pieza de espaldas a ella. Las alturas del techo, de la puerta y de la ventana se indican en Espaço. Mientras no se cambian, valen las de `HEIGHTS`, en `src/model/rules.ts`, y el PDF avisa que son de referencia.

La hoja se genera en el navegador y no tiene costo ni traba.

## Pedido de presupuesto al carpintero

Cuando la alternativa abierta tiene un mueble planeado, el Resumen muestra "Pedir orçamento". La persona escribe nombre, contacto, barrio, plazo y observaciones, todo opcional y guardado solo en el navegador. Sale un PDF (`src/pdf/quote.ts`) con una carta al frente (quién pide, qué pide, la habitación y un espacio para que el carpintero responda valor, plazo y validez), la planta, las paredes que reciben los planeados y la ficha de cada uno. La estimación de precio de Croqui solo va si la persona la marca.

En el celular, el PDF y el mensaje van juntos por el compartir del sistema, y la persona elige WhatsApp o el correo. En la computadora el PDF se descarga, y la pantalla ofrece abrir WhatsApp o un correo con el mensaje listo, para adjuntar el archivo. Croqui no envía nada.

## Medir la habitación con el celular

En Espaço, "Medir passo a passo, com a trena" abre una secuencia para hacer de pie, en la habitación: la pared del frente, la de la derecha, el techo, la puerta y la ventana. Cada paso destaca en el dibujo lo que hay que medir. La persona se queda de espaldas a la puerta, que va a la pared del frente del modelo. Puerta y ventana se miden desde la esquina izquierda de quien mira la pared, la misma regla de la tabla de puntos de la hoja. La cuenta está en `src/model/measure.ts`.

Donde el navegador tiene realidad aumentada (WebXR `immersive-ar` con `hit-test`, hoy Chrome en Android), cada campo gana un botón de cámara: la persona toca las dos puntas y la distancia va al campo (`src/app/ar-ruler.ts`). En el iPhone el botón no aparece. Esta cinta aún no se ha probado en un aparato.

## Mis proyectos

Cada persona puede tener más de un proyecto. El abierto se guarda como siempre; los otros quedan guardados en `src/app/library.ts`, en este navegador. Empezar un proyecto nuevo o abrir uno guardado guarda el abierto, salvo que sea solo el ejemplo o la habitación vacía.

Caben hasta 20 (`MAX_PROJECTS`, en `src/app/library.ts`): el abierto cuenta como uno.

## Mueble planeado

Las piezas `planejado` y `planejado-aereo` se arman en módulos: puertas, cajones, abierto o vano libre. Los módulos están en `item.plan`, y la suma de los anchos es el ancho del mueble. Todo el cálculo está en `src/model/planned.ts`, en milímetros: alimenta el 3D, las colisiones, la estimación y la ficha del carpintero (`src/pdf/planned.ts`).

La ficha del carpintero sale en la hoja de montaje y en el pedido de presupuesto. Los valores en `RATE` y `UNIT` son una estimación inicial y hay que confirmarlos con carpinteros.

## Medidas de los muebles

Cada pieza acepta medida propia: selecciona el mueble y toca las medidas. Los límites están en `range`, en el catálogo. Una medida alterada tiene precio propio en la lista y empieza con el precio de la pieza original.

## Piezas de pared

Cuadros y aire acondicionado tienen `wall` en el catálogo: la altura sugerida de la base hasta el suelo. Quedan sujetos a una pared, y arrastrar cambia el lugar y la altura. Croqui avisa cuando una de ellas queda encima de la ventana, en el vano de la puerta o choca con un mueble alto. En 3D, desaparecen cuando su pared está recogida y reaparecen al girar la vista.

## Modelos listos

"Começar projeto novo" abre la elección entre la habitación en blanco y los modelos de `src/model/templates.ts`. Cada modelo indica la habitación y la lista de piezas en orden; Croqui pone una por una con la misma sugerencia de lugar de cuando la persona agrega un mueble. Las pruebas confirman que ningún modelo nace con conflicto.

## Tomas, interruptores, red y luz

La categoría Elétrica trae toma, interruptor, punto de red y punto de luz en el techo. Tienen `point` en el catálogo: no entran en la lista de compras ni en el total y no chocan con los muebles, solo unos con otros. Cada uno recibe un código propio (T1, I1, R1, L1), contado a partir de la pared del fondo, que aparece en la planta, en las vistas de las paredes y en la tabla "Pontos da instalação" de la hoja.

En la pared, la posición va de la esquina izquierda de quien mira la pared de frente hasta el centro de la caja, y la altura, del suelo hasta el centro, como marca el electricista. El punto de luz queda al ras del techo indicado en Espaço.

Después de que la persona marca el primer punto, Croqui avisa cuando una mesa queda sin toma a hasta 120 cm, cuando el aire acondicionado no tiene toma alta cerca y cuando una toma queda detrás de un armario o estantería. Los límites están en `REACH`, en `src/model/rules.ts`.

## Registrar productos de las tiendas

Los productos y enlaces están en `src/model/stores.ts`, con un ejemplo al inicio del archivo. La primera oferta de cada pieza define el precio de la estimación. Sin oferta registrada, el botón abre una búsqueda por medida en Amazon, sin ningún código de afiliado: cambia la dirección en `SEARCH`, o pon `null` para ocultar la búsqueda.

Después de editar, ejecuta `npm test`: las pruebas acusan enlace, precio, fecha o medida inválidos. Los precios no se actualizan solos.

Los precios del catálogo en `src/model/pieces.ts` son ilustrativos.

## Contribuir

Antes de abrir un pull request, ejecuta `npm test` y `npm run build`. Las reglas y la geometría están en `src/model/`, sin pantalla ni 3D, con pruebas en `tests/`. Las medidas del modelo van en centímetros. Los textos de la pantalla están en `src/i18n/` (portugués, inglés y español), cortos y sin jerga. La persona cambia el idioma en la pantalla inicial y en el menú del proyecto.

## Licencia

[GNU AGPL, versión 3 o posterior](LICENSE). Puedes usar, estudiar y cambiar el código. La condición es que quien publique una versión modificada, incluso solo como sitio que otras personas usan, también ofrezca el código fuente, bajo la misma licencia (sección 13 de la AGPL).

El nombre y el dibujo de la marca "Croqui." no vienen junto con la licencia del código.
