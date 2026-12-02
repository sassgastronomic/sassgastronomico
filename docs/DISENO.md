# Sistema de diseño — micomanda

Este archivo manda sobre cualquier decisión visual del proyecto. Si una pantalla
contradice algo de acá, la pantalla está mal, no el archivo.

Se escribió el 25/11/2026, después de relevar los 159 archivos de `src/` y
encontrar 120 decisiones de color distintas, 25 cadenas de botón primario y 22
cajas de error para el mismo significado. Nada de eso fue decidido: emergió.
Esto lo reemplaza.

---

## 1. El carácter: chapa y esmalte

La referencia es la **chapa enlozada de cantina**: el cartel de bar de los 60 y
70, de los que todavía cuelgan en las paredes de los bodegones. Lo que define a
una chapa:

- **Color plano.** Ningún degradado, ningún difuminado, ninguna transparencia
  decorativa. Un bloque de color es un bloque de color.
- **Borde grueso y oscuro.** La chapa tiene canto. El borde es un elemento de
  diseño, no una línea para separar cosas.
- **Canto recto.** Radios de 0 a 2px. Una chapa redondeada no es una chapa.
- **Sombra dura.** Desplazada, sin difuminar: `4px 4px 0`. Es el relieve del
  esmalte sobre la pared, no una sombra de material design.
- **Letra condensada y gruesa en los títulos.** Que se lea de lejos.
- **Nada de textura.** El carácter lo pone la forma. La textura cansa y pesa.

Lo que esto **no** es: no es retro irónico, no es neón, no es "vintage filter".
No hay fuentes manuscritas, ni sellos, ni papel arrugado, ni iconos de emoji.

### La regla de oro del carácter

> La chapa va fuerte donde el cliente mira una vez, y queda quieta donde un
> empleado mira trescientas veces por turno.

Esto no es una concesión: es la decisión de diseño más importante del producto.
Un mozo con el celular en una mano y tres platos en la otra no necesita
personalidad, necesita contraste. Un cliente que nunca oyó hablar de micomanda
necesita que el local se sienta como un local.

---

## 2. Las tres audiencias

Ya existían de hecho en el código. Acá quedan escritas, y de ahora en más una
pantalla nueva no las adivina: elige una.

| | **Cliente** | **Operativa** | **Interna** |
| --- | --- | --- | --- |
| Quién | Un desconocido de cualquier edad | Mozo, cocina, barra, mostrador | Dueño y admin |
| Dónde | Su celular, una vez | Celular o tablet, todo el turno | Compu, sentado |
| Rutas | `/{slug}`, `/{slug}/mesa`, `/pedido/{codigo}` | `/app/salon`, `/app/sector`, `/app/qr`, `/app/caja` | `/app/*` restante, `/admin/*` |
| Texto base | 15px | 15px, etiquetas 13px | 13px |
| Títulos | Display 26–40px | Display 19–30px, solo en el encabezado | Sin display: texto 17px grueso |
| Peso del cuerpo | 500 | 700 | 500 |
| Borde | 3px tinta | 2px tinta | 1px borde-suave |
| Sombra dura | Sí, en lo clickeable | Solo en el botón primario | Nunca |
| Radio | 0 | 0 | 2px |
| Alto mínimo clickeable | 46px | 52px, primario 58px | 36px |
| Interacción | `active:` | `active:` | `hover:` + `transition` |
| Mayúsculas | En etiquetas y botones | Solo en pastillas de estado | Nunca |
| Iconos | Sí, acompañando texto | **Sí en mozo y mostrador. No en cocina y barra: ahí va palabra grande** | Sí, chicos, acompañando texto |

La diferencia entre operativa e interna es deliberada: dedo contra mouse, grande
contra denso. La diferencia entre cliente y operativa también: marca contra
herramienta.

### Por qué cocina no lleva iconos

La pantalla de sector se lee de pie, de reojo, a un metro de distancia, muchas
veces con las manos ocupadas. Ahí la palabra grande (`EN PREPARACIÓN`) gana a
cualquier icono, porque no hay que interpretarla. El mozo es el caso opuesto:
mira de cerca, toca mucho y necesita recorrer la pantalla rápido.

---

## 3. Tokens

Van en `src/app/globals.css` con `@theme`. **Ningún color, tamaño de texto,
radio o sombra se escribe a mano en una clase de Tailwind.** Si hace falta un
valor que no está acá, se agrega acá primero.

### Lo primero: borrar el bug

`globals.css` tiene hoy `body { font-family: Arial, Helvetica, sans-serif; }`,
que pisa la fuente cargada en `layout.tsx`. Por eso el cliente ve una fuente y
toda la app interna y operativa ven Arial. **Esa línea se borra**, junto con los
cuatro tokens `--background` / `--foreground` / `--color-background` /
`--color-foreground`, que no se usan en ningún lado (0 usos de `bg-background` o
`text-foreground` en el proyecto).

### Marca

| Token | Valor | Para qué |
| --- | --- | --- |
| `--color-esmalte` | `#11453A` | **Principal.** Fondo de encabezados, botón primario |
| `--color-esmalte-oscuro` | `#0C332B` | `active:` del primario |
| `--color-tomate` | `#BE3A26` | **Secundario.** Acento del cliente, barra del pedido |
| `--color-mostaza` | `#E8B22B` | **Detalle.** Precios, franjas, destacados chicos |
| `--color-tinta` | `#17120E` | Bordes gruesos y texto principal |
| `--color-crema` | `#F2EADB` | Fondo de página |
| `--color-papel` | `#FFFCF4` | Fondo de tarjetas y campos |
| `--color-borde-suave` | `#E2D7C2` | Separadores internos de una tarjeta |
| `--color-tinta-suave` | `#5E5345` | Texto secundario |
| `--color-apagado` | `#6E6354` | Deshabilitado y sin stock |

Jerarquía: **esmalte** es el principal, **tomate** el secundario, **mostaza** el
de detalle. El verde chimichurri sale de la marca y queda solo como color
semántico de éxito.

Mueren: `indigo`, `purple`, `violet`, `sky`, `emerald` y las dos familias
paralelas de verde. No se usa ninguna escala `neutral-*` de Tailwind para texto
ni fondos: `tinta` y `crema` las reemplazan, y eso solo ya le saca el olor a
plantilla a toda la app interna.

### Semánticos: cuatro, y nada más

Cada significado tiene **tres** valores: sólido (fondo de color con texto claro),
suave (fondo pálido con texto oscuro) y el borde. Los contrastes de abajo pasan
4.5:1.

| Significado | Sólido | Texto del sólido | Suave | Texto del suave |
| --- | --- | --- | --- | --- |
| **Error** `--color-error-*` | `#BE3A26` | `#FFFCF4` | `#F7DED8` | `#8E2516` |
| **Aviso** `--color-aviso-*` | `#E8B22B` | `#17120E` | `#F6E0B0` | `#6B4A08` |
| **Éxito** `--color-exito-*` | `#2E6B22` | `#F2EADB` | `#DCEFD2` | `#27591C` |
| **Atención** `--color-atencion-*` | `#1F5F8B` | `#F2EADB` | `#DBE9F3` | `#174A6E` |

El borde de cualquiera de los cuatro es `tinta` en cliente y operativa, y el
texto del suave en interna.

**Atención** (azul) es el que ya usábamos para "listo para llevar", y esa
decisión estaba bien tomada: el verde ya significa "mesa libre", así que no puede
significar también "llevátelo". Se queda.

**El color nunca comunica solo.** Toda pastilla de estado lleva palabra, y en
cliente y operativa también icono. Un cocinero con daltonismo tiene que poder
trabajar, y además la mitad de estas pantallas se miran a un metro con brillo
mal calibrado.

### Tipografía

Dos fuentes, cargadas con `next/font` en `layout.tsx`:

| Token | Fuente | Dónde |
| --- | --- | --- |
| `--font-display` | **Anton** | Nombre del local, número de mesa, totales, precios, títulos de categoría. **Siempre en mayúsculas** |
| `--font-texto` | **Archivo** | Todo lo demás. Pesos 400 / 500 / 700 / 800 |

Más una tercera que no se carga, porque es la del sistema:

| Token | Valor | Dónde |
| --- | --- | --- |
| `--font-codigo` | `ui-monospace, SFMono-Regular, Menlo, Consolas, monospace` | La contraseña generada en `/app/usuarios` y el código de seguimiento del cliente |

No se carga una tercera familia de Google por cuatro lugares. Geist Mono se
fue junto con Geist, así que esos cuatro lugares ya están cayendo al stack del
sistema: `--font-codigo` lo hace explícito. El `font-mono` escrito a mano que
hay hoy en esas pantallas se reemplaza por `font-codigo` cuando se las toque.

Reglas de Anton:

- Nunca en un párrafo, nunca en más de cuatro palabras, nunca por debajo de 17px.
- Nunca en la app interna. Ahí los títulos son Archivo 800.
- En la operativa, solo en el encabezado y en los números grandes (cantidad,
  total, número de mesa).

Geist se va: nadie la eligió y hoy la ve el cliente por accidente.

### Escala de texto

Nueve tamaños sueltos de Tailwind más un `text-[10px]` a mano se reemplazan por
siete:

| Token | px | Uso |
| --- | --- | --- |
| `--text-micro` | 11 | Etiquetas en mayúsculas, pastillas |
| `--text-xs` | 12 | Metadatos, contadores |
| `--text-sm` | 13 | Texto base de la interna, secundario del resto |
| `--text-base` | 15 | Texto base de cliente y operativa |
| `--text-lg` | 17 | Títulos de la interna, nombre de producto destacado |
| `--text-xl` | 21 | Título de categoría |
| `--text-2xl` | 25 | Títulos que **no pueden ser Anton** porque pasan de cuatro palabras. Va en Archivo 800. **La interna no lo usa**: ahí los títulos cortan en `lg` |
| `--text-display` | 26 / 34 / 40 | Anton. `-sm` / `-md` / `-lg` |

Más un tamaño que no es decorativo, y por eso va aparte de la escala:

| Token | px | Uso |
| --- | --- | --- |
| `--text-campo` | 16 | **Todo** `<input>`, `<select>` y `<textarea>` |

**Excepción que no se discute:** todo `<input>`, `<select>` y `<textarea>` usa
`text-campo`, **nunca `text-base`**. Safari en iOS agranda la página al enfocar
un campo con letra de menos de 16px y no vuelve solo. Ya nos pasó con 18 campos.

El token existe porque las dos reglas no podían convivir: con la escala nueva
`text-base` quedó en **15px**, y la regla 4 de la sección 8 pide 16 como mínimo.
Los 43 campos que había (39 de `ESTILO_INPUT_BASE`, 2 del login y 2 de la
landing) usaban `text-base` justamente para llegar a ese mínimo, así que el paso
1 se lo llevó puesto.

Durante nueve pasos hubo un andamio en `globals.css` que los sostenía: una regla
acotada a los campos que declaran `text-base`, solo por debajo de `40rem`. **Se
borró en el paso 11**, cuando el `<textarea>` de la nota del producto —el último
campo visible escrito a mano del proyecto— pasó a `Campo`. De los 43 campos
originales no queda ninguno afuera: los únicos `<input>` que siguen fuera de
`Campo` son **once `type="hidden"`**, que no tienen letra ni se ven, así que no
hay nada que proteger.

### Forma

| Token | Valor |
| --- | --- |
| `--radius-chapa` | `0` |
| `--radius-interna` | `2px` |
| `--borde-cliente` | `3px` |
| `--borde-operativa` | `2px` |
| `--borde-interna` | `1px` |
| `--borde-perilla` | `2px` |
| `--shadow-chapa` | `4px 4px 0 var(--color-tinta)` |
| `--shadow-chapa-sm` | `3px 3px 0 var(--color-tinta)` |

Una sola sombra en todo el producto, y es dura. Las ocho variantes de
`shadow-sm` / `shadow-lg` que hay hoy se van.

**El canto es recto en todas las superficies del sistema.** La única clase de
excepción es la que sigue: **donde la forma del control es lo que dice qué
hace**. Un radio es redondo y un checkbox es cuadrado desde mucho antes de que
existiera este producto; quien aprendió a usar una pantalla aprendió esa
diferencia sin que nadie se la explique, y cuadrar el radio por coherencia
estética le saca la única señal que distingue "elegí una" de "elegí las que
quieras". Son tres casos, y están cerrados:

| Control | Forma | Qué comunica |
| --- | --- | --- |
| Radio | Redondo | "Una sola de estas" |
| Checkbox | Cuadrado | "Las que quieras, o ninguna" |
| Interruptor | Riel y perilla redondos | "Prendido / apagado", no "progreso" |

Los dos primeros no llevan ninguna clase de forma: son el control nativo del
navegador teñido con `accent-esmalte`, así que la forma viene de arriba y lo
que había que decidir era no pisarla. El interruptor sí se dibuja a mano, con
`rounded-full` en el riel y en la perilla: un riel rectangular con perilla
cuadrada se lee como barra de progreso, no como algo que se prende y se apaga.

Fuera de esos tres, la forma de cualquier superficie sale de
`--radius-chapa` o `--radius-interna`. El único otro redondeo del sistema no
es una forma sino un remate de trazo, y vive en los iconos (sección 5).

Los tres anchos de borde se consumen como clase (`borde-cliente`,
`borde-operativa`, `borde-interna`), con una regla `@utility` cada uno en
`globals.css`: `--borde-*` no cae en ningún namespace de Tailwind, así que sin
eso había que escribir `[border-width:var(--borde-cliente)]` en cada
superficie.

`--borde-perilla` es el único ancho de borde que **no** es de densidad, y
por eso está aparte: su trabajo no es decir de qué audiencia es la pieza sino
separar dos superficies que se tocan, la perilla del interruptor y su riel.
Con el ancho de la interna (1px) no se distinguía en pantalla. Vale saber
contra qué contrasta: sobre el riel ámbar el aro queda en 9.7:1 y se lee
nítido —que es el caso para el que existe, porque una perilla de papel sobre
mostaza es 1.9:1 y desaparece— y sobre los rieles oscuros queda en 1.8:1 y se
funde con el riel, donde no hace falta porque la perilla ya tiene 10:1 contra
el fondo.

Los cuatro anchos se consumen con **una sola regla funcional**
(`@utility borde-*`), no con una por nombre: `borde-cliente`,
`borde-operativa`, `borde-interna` y `borde-perilla` salen de ahí.

Para un borde de un solo lado —un separador, el pie de un encabezado, el
costado de un lateral— hay cuatro utilidades funcionales más, que toman el
ancho del mismo token: `borde-t-*`, `borde-b-*`, `borde-y-*` y `borde-r-*`
(por ejemplo `borde-t-interna`). **No alcanza con el `border-t` de
Tailwind**, que es de 1px fijo: coincide con `--borde-interna` de casualidad,
así que una pantalla de operativa escrita con `border-t` queda con un
separador la mitad de fino que su propio borde, y el día que una densidad
cambie de ancho los separadores se quedan atrás sin que nada avise. Un nombre
sin token detrás (`borde-t-nada`) no genera ninguna clase, así que un error
de tipeo se ve en la pantalla y no pasa silencioso.

### Altos mínimos clickeables

| Token | Valor | Dónde |
| --- | --- | --- |
| `--alto-cliente` | `46px` | Todo lo clickeable del cliente |
| `--alto-operativa` | `52px` | Todo lo clickeable de la operativa |
| `--alto-primario` | `58px` | El botón primario de la operativa |
| `--alto-interna` | `36px` | Todo lo clickeable de la interna |
| `--alto-tactil` | `44px` | El piso de la regla 5, para una pieza de densidad interna que igual se toca con el dedo |

La regla 5 de la sección 8 pide 44px como piso en cliente y operativa; estos
ya lo cumplen. El primario de la operativa es el más alto porque es el que se
toca con el pulgar sin mirar.

`--alto-tactil` no es una cuarta densidad: es el piso de la regla 5 de la
sección 8. La regla no habla de audiencias sino de dedos, así que cuando una
pieza de armazón interna se toca igual en un celular —el menú de `/app`, que
abren el mozo y la gente de sector— **no se le cambia la densidad, se le
sube el alto con un breakpoint**: `--alto-tactil` hasta `lg`,
`--alto-interna` a partir de ahí.

### El velo

| Token | Valor | Dónde |
| --- | --- | --- |
| `--color-velo` | `tinta` al 60% | El fondo de las hojas a pantalla completa (sección 4.4) |

**Es la única transparencia que el sistema admite.** Todo lo demás es color
plano: ningún degradado, ningún difuminado, ninguna opacidad decorativa. Se
deriva de `tinta` con `color-mix` y no es un hex con alfa, para que siga al
token en modo oscuro.

### Modo oscuro

Se diseña ahora y se implementa después. Los tokens se declaran en `:root` y se
redefinen bajo `[data-tema="oscuro"]`, **y solo ahí**.

En oscuro, el esmalte deja de ser acento y pasa a ser suelo:

| Token | Claro | Oscuro |
| --- | --- | --- |
| `crema` (fondo) | `#F2EADB` | `#0C1F1A` |
| `papel` (tarjeta) | `#FFFCF4` | `#143830` |
| `tinta` (texto y borde) | `#17120E` | `#EDE5D6` |
| `tinta-suave` | `#5E5345` | `#A9BDB3` |
| `esmalte` (primario) | `#11453A` | `#E8B22B` |
| `esmalte-texto` (sobre el primario) | `#F2EADB` | `#17120E` |

`esmalte-texto` no estaba en la primera versión de esta tabla: hacía falta
porque en oscuro el primario pasa a mostaza y su texto tiene que volverse
tinta, y sin un token propio eso no se puede expresar. En oscuro va el hex
literal, no `var(--color-tinta)`: ahí tinta ya es casi blanca.

### Por qué no hay `@media (prefers-color-scheme: dark)`

Lo hubo, y se sacó en el paso 2. **Solo 6 de los 46 tokens tienen valor
oscuro**, así que con el media query puesto cualquiera con el sistema operativo
en modo oscuro veía el fondo y el texto invertidos pero los semánticos, el
tomate y la mostaza en sus valores claros. Un estado roto, que se disparaba
solo y sin que nadie lo pidiera. Comprobado: en una máquina con el sistema en
oscuro, `--color-esmalte` devolvía `#E8B22B` en vez de `#11453A`.

**El media query vuelve recién cuando estén definidos los 40 tokens que
faltan.** De esos 40, los que de verdad necesitan un valor oscuro son **21, y
son todos de color**:

| Grupo | Tokens de color sin valor oscuro |
| --- | --- |
| Marca (5) | `esmalte-oscuro`, `tomate`, `mostaza`, `borde-suave`, `apagado` |
| Error (4) | `error-solido`, `error-texto-solido`, `error-suave`, `error-texto` |
| Aviso (4) | `aviso-solido`, `aviso-texto-solido`, `aviso-suave`, `aviso-texto` |
| Éxito (4) | `exito-solido`, `exito-texto-solido`, `exito-suave`, `exito-texto` |
| Atención (4) | `atencion-solido`, `atencion-texto-solido`, `atencion-suave`, `atencion-texto` |

Los cuatro semánticos suben de luminosidad en oscuro, manteniendo 4.5:1.

Los otros 19 (la escala de texto, los radios, los anchos de borde, la sombra y
las familias tipográficas) **no cambian en oscuro y no hay que definirlos**: una
chapa no se redondea de noche, y la sombra dura se invierte sola porque toma su
color de `tinta`.

Falta además decidir dos cosas que no son tokens: `color-scheme`, que hoy está
fijo en `light` para que los controles nativos no se pinten oscuros mientras las
pantallas siguen claras, y cómo se fuerza el modo claro — hoy `[data-tema]` solo
tiene valor `"oscuro"`, así que no hay forma de volver.

**Primera superficie que lo lleva: la pantalla de sector.** Una tablet de cocina
a brillo máximo en la cara del cocinero a las dos de la mañana es un caso real,
y esa pantalla es la que menos riesgo tiene: casi no tiene color propio.

---

## 4. Los componentes

Van en `src/components/`. Cada uno toma una prop `densidad: "cliente" |
"operativa" | "interna"` que resuelve tamaño, borde, radio, sombra y tipo de
interacción según la tabla del punto 2. **Ninguna pantalla vuelve a escribir
esas clases a mano.**

Esta sección empezó con cuatro y hoy son nueve, y ninguna de las cinco que
se sumaron se diseñó de entrada: todas aparecieron migrando. `Opcion` en el
paso 4, `Interruptor` en el 5, `Pastilla` en el 7, `Tarjeta` en el 9 al
ratificarse y `Solapa` en el 10. Con los once pasos terminados **no queda
ninguna cadena de estilos repetida sin dueño en todo el producto**: la única
pantalla que todavía escribe las suyas es `app/page.tsx`, que no se normaliza
porque se rediseña.

Hay además una pieza que **a propósito no es un componente**: el vacío en
línea de la sección 4.3.

### 4.1 `Campo`

Reemplaza 32 copias. Hoy `ESTILO_LABEL` está copiado 16 veces y
`ESTILO_INPUT_BASE` otras 16.

```
Campo: label (obligatorio) + input/select/textarea + ayuda + error
```

- El `<label>` siempre existe y siempre está asociado con `htmlFor`. Si el
  diseño no lo muestra, va oculto para lectores de pantalla, nunca ausente.
- Error: borde `error-solido`, mensaje debajo en `error-texto` con
  `role="alert"`. Los 48 `role="alert"` que ya hay en el proyecto se conservan:
  la accesibilidad se respetó aunque el estilo no.
- Fondo `papel`, borde según densidad, radio según densidad.
- **16px de letra en móvil, sin excepción.**
- `claseControl` es la única forma de llegar al `<input>` desde una pantalla:
  `className` va al bloque (etiqueta + control + error). Entró en el paso 10
  por el código del QR del mozo, que necesita la monoespaciada y mayúsculas —
  ocho caracteres que se leen uno por uno contra la pantalla de un cliente, en
  un alfabeto que excluye I, L, O y U justamente para que no se confundan con
  1 y 0, y eso solo se nota si todos los caracteres miden lo mismo. **Es para
  lo que la densidad no define**: tipografía, mayúsculas, alineado,
  `tabular-nums`. Nunca para el tamaño, el relleno, el borde ni el color —
  ésos los pone la densidad, y una segunda clase de la misma propiedad la
  resuelve el orden en que Tailwind la genera.
- Nunca un `<select>` controlado por estado de React dentro de un
  `<form action={...}>`: React 19 resetea los campos tras el envío y el DOM
  vuelve a la primera opción sin que React lo note. Ya nos costó cuatro
  formularios.

### 4.2 `Boton`

Reemplaza 25 cadenas distintas de botón primario y 8 de confirmar.

Variantes: `primario`, `secundario`, `peligro`, `texto`.

| Variante | Fondo | Texto | Borde | Sombra |
| --- | --- | --- | --- | --- |
| `primario` | `esmalte` | `crema` | `tinta` | dura (no en interna) |
| `secundario` | `papel` | `tinta` | `tinta` | no |
| `peligro` | `error-solido` | `error-texto-solido` | `tinta` | no |
| `texto` | nada | `tinta` | no | no |

- Ancho mínimo táctil: 46 / 52 / 36 según densidad. El primario de la operativa
  va a 58.
- `disabled`: fondo `apagado`, texto `crema`, `cursor-not-allowed`, sin sombra.
  **No se usa opacidad**: `opacity-60` sobre un botón oscuro deja un contraste
  flojo, y hoy conviven cuatro opacidades distintas sin criterio.
- Icono opcional a la izquierda. Un botón con solo icono lleva `aria-label`.
- Estado cargando: ver punto 6.
- **`texto` acepta un `tono`, y es la única variante que lo acepta.** Los
  cuatro semánticos de la sección 3, con el color de la palabra en el `texto`
  del par y el `hover:`/`active:` yendo al `solido` del mismo tono — y no a
  `esmalte`, que es a donde va un `texto` sin tono: sobre una acción
  destructiva, ponerse verde al tocarla la contradice.

  Esto no contradice la decisión del paso 9 de no meterle tonos a `Boton`:
  ahí se hablaba de botones **con fondo**, donde un relleno de colores
  arbitrarios abre la puerta a un arcoíris. `texto` no tiene fondo ni borde,
  así que el tono es nada más que el color de la palabra. Lo pide el
  **destructivo de poca jerarquía**: `peligro` está bien para el botón que
  rechaza un pedido entre otros dos, pero "Quitar" un ítem del carrito,
  "Cerrar la cuenta…" al final de cada mesa y "Cancelar pedido" en la última
  fila de una tarjeta no merecen ese peso, y al pasar a `texto` —que es
  `tinta`— perdían el rojo que tenían antes.

  Lo impone el compilador: un `variante="primario" tono="error"` no compila, y
  tampoco un `variante={x ? "texto" : "peligro"}` con un `tono` calculado. Una
  pantalla que necesita las dos escribe las dos ramas, que es lo que hace el
  "Quitar" del carrito del salón.

### 4.3 `CajaDeEstado`

Reemplaza 22 cajas de error distintas y las dos variantes de vacío.

Tono: `error` | `aviso` | `exito` | `atencion` | `vacio`.

- Los cuatro primeros usan el par suave + borde del tono, con icono y
  `role="alert"` **solo** cuando son error. Un lector de pantalla interrumpe
  lo que está leyendo para anunciar un `alert`, así que ponerlo en los cinco
  tonos convierte un estado vacío —que es decoración de una pantalla que
  cargó bien— en una interrupción.

**Hay dos clases de vacío y no son el mismo componente.** El doc definía una
sola y en la app conviven las dos:

| | **Vacío de pantalla** | **Vacío en línea** |
| --- | --- | --- |
| Dónde | Ocupa el lugar del contenido que no hay: una tabla sin filas, un listado sin nada | Adentro de un contenedor que **ya tiene marco propio**: un `<fieldset>`, una tarjeta, una celda |
| Qué es | Una caja: borde `2px dashed borde-suave`, fondo `papel`, centrado, con lugar para un botón de acción | Una línea de texto, sin caja |
| Cómo se escribe | `CajaDeEstado` con `tono="vacio"` | Un `<p>` con el texto apagado de la densidad |

El de pantalla es el patrón que el proyecto ya tenía bien —15 lugares con la
misma cadena— y se conserva casi igual; el borde pasa de 1px a los 2px de esta
tabla, porque punteado de 2px se lee más liviano que sólido de 1px (más de la
mitad del trazo es aire).

El de línea **no tiene componente a propósito**, y es la única pieza de esta
sección que no lo tiene: lo que lo define es justamente *no* tener caja, así
que encapsularlo en algo llamado `CajaDeEstado` sería mentir sobre lo que
devuelve. Lo que hay que respetar es el tono de texto, que ya es un token.
Ejemplos en el producto: "No hay sectores activos para asignar." adentro del
grupo de sectores, "Todavía no hay adicionales cargados." adentro del grupo de
adicionales de un producto.

### 4.4 `Hoja`

Reemplaza 10 lugares con 7 cadenas y dos patrones de fondo distintos, con
`z-50` y `z-60` sin regla escrita.

- Un único `z-index`, definido como token (`--z-hoja`). Hay **un** segundo
  token de capa, `--z-tapa`, y un solo consumidor: el aviso de "esta mesa se
  cerró" de /app/salon. Es el único lugar del sistema donde algo tiene que
  estar arriba de un diálogo modal — el mozo puede tener la hoja del carrito
  abierta cuando otro mozo cierra la cuenta, y con el mismo `z` gana la hoja
  por ir después en el DOM, así que seguiría tocando "Confirmar" sobre una
  cuenta que ya no existe. Antes era un `z-60` suelto en esa pantalla, uno de
  los dos que `--z-hoja` vino a reemplazar.
- Fondo: `--color-velo`, que es `tinta` al 60%, en las tres densidades.
- Encabezado con título, botón de cerrar con `aria-label`, y el contenido con
  scroll propio.
- Cierra con Escape, con el botón de cerrar y con clic en el velo. El foco
  queda atrapado adentro y vuelve a donde estaba al cerrar.

**El ancho decide si ocupa todo, no la densidad.** A pantalla completa en
anchos de celular; tarjeta centrada sobre el velo de `sm` para arriba, en las
tres densidades.

Esta regla estaba mal escrita hasta el paso 9: decía "en cliente y operativa,
a pantalla completa", atando el tamaño a la audiencia. Se rompió en el primer
monitor —la confirmación de cerrar caja tapaba la pantalla entera, con el
contenido apretado arriba y los dos botones estirados a lo ancho— y el motivo
es que **la densidad no sabe en qué pantalla está**: la operativa se usa en
un celular y también en la compu del mostrador. El ancho de la ventana sí lo
sabe.

Lo que cambia por densidad es el **tamaño del contenido**: el título, el
ancho del borde, el separador del encabezado y hasta dónde puede crecer la
tarjeta (cliente llega a `max-w-xl` porque su título va en display de 26px y
con menos corta en tres líneas; operativa e interna, a `max-w-lg`). El radio
vuelve en interna recién de `sm` para arriba: en celular la hoja llega a los
cuatro bordes y ahí el canto es recto igual.

El clic en el velo **necesita que haya velo**: debajo de `sm` la tarjeta
ocupa todo y no hay afuera, así que ahí cierran Escape y el botón. De `sm`
para arriba el contenedor deja un marco de 16px alrededor de la tarjeta, y
ese marco es el afuera.

**El pie es una ranura aparte** (`pie`), para la acción principal. Va fuera
del scroll del contenido, igual que el encabezado, con el separador de la
densidad arriba.

Existe porque las cuatro hojas del salón y del mostrador tenían su botón en
un `fixed inset-x-0 bottom-0`: eso funciona mientras la capa tapa la pantalla
entera y se escapa de la tarjeta en cuanto deja de taparla, o sea desde que
la regla del ancho entró en vigencia. Es el mismo error de fondo que la regla
vieja de arriba, en otro lugar.

El botón de cerrar es un `Boton variante="texto"` con el icono `cruz` del
juego de la sección 5, y no un `✕` de texto en un `<button>` a mano: así
hereda el alto mínimo de la densidad —el relleno que tenía dejaba 32px de
alto, por debajo de los 52 que la regla 5 le pide a un blanco de dedo en
operativa— y el `aria-label` lo garantiza el tipo.

El pie respeta el **área segura** de abajo
(`pb-[max(0.75rem,env(safe-area-inset-bottom))]`): en un iPhone con barra de
gestos, la franja de abajo de la pantalla no es tocable y un botón pegado al
borde queda medio tapado. Pasa en las tres densidades —el mozo y el del
mostrador también usan celular—, así que va en el componente y no en cada
pantalla, que es donde estaba escrito en las cuatro hojas a mano del cliente.

**Las hojas se apilan, y solo la de arriba escucha Escape.** El componente
lleva una pila a nivel de módulo: cada hoja se anota al montarse y se saca al
desmontarse, y el Escape y el foco atrapado son de la última. Hace falta por
un caso real: en la landing, la confirmación del pedido se abre encima de la
hoja del pedido. Sin la pila, las dos escuchan la tecla y una sola pulsación
cerraría la revisión **y** el pedido armado. El `overflow` del fondo no
necesita nada especial: la de arriba guarda el valor que había al montarse
—que ya era `hidden`, puesto por la de abajo— y lo restaura al cerrarse.

### 4.5 `Pastilla`

Reemplaza la misma cadena copiada en cuatro listados: usuarios, zonas,
comercios y el dueño de un comercio.

**Es un componente propio y no un tono de `CajaDeEstado`**, aunque los dos
pinten el par suave de un semántico. La diferencia no es de color: una caja
ocupa el ancho, puede llevar título y acción, y cuando es `error` anuncia con
`role="alert"`; una pastilla vive dentro de una celda de tabla, mide lo que
mide su texto y **no anuncia nada**. Mezclarlas obligaría a una de las dos a
cargar con la forma de la otra.

Tonos: `error` | `aviso` | `exito` | `atencion` | `neutro`, cada uno en dos
intensidades (`suave` y `solido`).

- Sin `role` y sin `aria-live`: es texto con fondo. Lo que la pastilla dice ya
  está escrito en su texto, que es lo que cumple la regla 2 de la sección 8.
- Mayúsculas en cliente y operativa, nunca en interna. En operativa es el
  **único** lugar donde van, como dice la tabla de la sección 2.
- Las dos intensidades existen por un caso concreto: una **categoría con
  orden**. El plan de un comercio no es un estado —no dice "salió bien o
  mal"— sino una escalera: take away ⊂ salón ⊂ completo. Antes eran tres
  matices distintos (azul, violeta, índigo), que no entran en un sistema de
  cuatro semánticos. Con las intensidades se dibuja como lo que es: el mismo
  tono en neutro → suave → sólido.

### 4.6 `Opcion`

Radios y checkboxes. Es un componente aparte de `Campo` y no una variante
suya por una razón estructural, no estética: acá **el `<label>` envuelve al
control**, en vez de precederlo. Eso es lo que hace que toda la fila sea
clickeable —el texto incluido, no solo el cuadradito— y es imposible de
conseguir con la forma de `Campo`, donde la etiqueta va arriba y el control
abajo. Dos armados distintos, dos componentes.

- El alto mínimo de la densidad aplica a la **fila entera**, que es el área
  clickeable. En cliente y operativa eso es lo que cumple la regla 5 de la
  sección 8.
- El control es el **nativo del navegador**, teñido con `accent-esmalte`. Es
  la única forma de pintarlo sin reemplazarlo por un cuadrado dibujado a
  mano, y un control nativo trae gratis el foco del teclado y el modo de alto
  contraste. De ahí que el radio sea redondo y el checkbox cuadrado: la forma
  viene de arriba y lo que había que decidir era no pisarla (sección 3,
  "Forma").
- **Siempre `defaultChecked`, nunca `checked`.** React mantiene al día el
  atributo por defecto solo cuando el campo va sin controlar, y en cada envío
  de un `<form action={...}>` pide un `form.reset()` que devuelve el control a
  ese atributo. Con `checked` el reset lo manda al valor que pintó el
  servidor; con `defaultChecked`, al que el estado tiene ahora. Por eso la
  prop se llama así y no `marcada`: para que se vea en el lugar de uso. Ver
  "Trampa conocida: el reset del formulario" en docs/ARQUITECTURA.md.
- La única excepción a lo anterior son los controles que **no viajan en
  ningún `<form>`** —los radios que eligen qué formulario se muestra en el
  alta de mesas—: ahí no hay reset que los toque y controlarlos es lo
  correcto.

`GrupoOpciones` los agrupa con `<fieldset>` + `<legend>`, y no con un `<p>`
con aspecto de etiqueta: es lo que hace que un lector de pantalla anuncie
"Contraseña, grupo" antes de leer cada opción, en vez de leer dos radios
sueltos sin contexto. **Un grupo de radios siempre va con esto**; uno de
checkboxes también, cuando tiene nombre propio. Su `error` lleva
`role="alert"`, igual que en `Campo`: es el error del grupo, no de una opción.

### 4.7 `Tarjeta`

La superficie que envuelve a un bloque de contenido. Apareció en el paso 7
sin estar en el doc —era la séptima de las siete cadenas de
`estilos-interna.ts`, la única que no encontraba dueño porque ninguno de los
seis componentes de entonces era una superficie— y quedó ratificada en el
paso 9.

- `as` resuelve **qué elemento es**: `div` (el defecto), `form`, `section` o
  `article`. La superficie *es* el formulario, no un `div` que lo envuelve:
  envolverlo cuesta un nodo por tarjeta y deja el `space-y` del contenido en
  un elemento distinto del que tiene el relleno. `article` entró con las
  tarjetas de pedido del mostrador, que son piezas autocontenidas; un
  `<section>` con `aria-label` habría hecho de cada pedido un landmark, y una
  pantalla con doce landmarks no se navega.
- `relleno` es `normal` (el de la densidad) o `sin`. **El `sin` es el que
  resolvió el caso de la tabla**, que estuvo abierto entre los pasos 8 y 9:
  una tabla necesita que cada fila llegue hasta el borde —el `px-4` lo pone
  cada celda— y lo mismo una lista de `<details>`, donde la línea que separa
  las filas va de lado a lado. Son nueve lugares.

**Por qué una prop y no un `p-0` por `className`:** dos clases de relleno
sobre el mismo elemento las resuelve el orden en que Tailwind las genera, no
el orden del `className`. `p-0 p-6` y `p-6 p-0` dan lo mismo, y cuál gana no
se puede leer en el lugar de uso. Es la trampa que este sistema vino a sacar,
así que el relleno se elige y no se pisa. Por la misma razón no se hizo un
componente aparte: duplicaría el borde, el radio y el fondo, que es
exactamente lo que `Tarjeta` ya resuelve.

**Puede ser el elemento clickeable**, con `as="a"` (un `next/link`) o
`as="button"`. Las dos llevan el `active:` de cliente y operativa o el
`hover:` de interna, el foco visible como `outline`, y un `block w-full
text-left` que las deja idénticas a las otras cuatro formas — un `<a>` es
inline por defecto y un `<button>` centra su texto.

Entró en el paso 11 y cierra lo que el 10 dejó abierto. El motivo: la grilla
de mesas del salón son tejas tocables, y como `Tarjeta` no podía ser el
elemento clickeable, la cadena de la superficie terminaba escrita en un
componente local de esa pantalla, que es justo lo que el sistema vino a sacar.
Y es lo correcto por el dedo: una teja entera como blanco de toque es lo que
necesita un mozo con las manos ocupadas, y un cliente con el celular en una
mano. Hoy lo usan la teja del salón, la tarjeta de producto del cliente, el
"Tu pedido #N" de la landing y el código guardado de la carta de mesa.

### 4.8 `Interruptor`

Prendido / apagado. No lo cubre `Campo` (etiqueta arriba, control abajo) ni
`Opcion` (una fila con un control nativo adentro): esto es un
`<button role="switch">` que no tiene estado intermedio.

**Y no es un `Boton`, aunque un `Boton` pueda pintarse igual.** Lo que hay
acá es un estado que se puede alternar, que es lo que un switch significa, y
eso da dos cosas que un botón no: el lector de pantalla anuncia "activado /
desactivado" por el `aria-checked`, y el tono semántico queda **acotado a
este control**. Lo segundo es la razón de fondo: un botón con tono abre la
puerta a botones de colores por toda la app, y la sección 4.2 tiene cuatro
variantes a propósito.

- `tono` colorea el riel **prendido** y la palabra: `marca` (el defecto) más
  los cuatro semánticos. Apagado es `apagado` en los cinco, porque "apagado"
  no es un estado semántico sino la ausencia de uno.
- `type="submit"` lo deja vivir adentro de un `<form action={...}>`, donde el
  cambio lo hace la Server Action. Ahí no lleva `onAlternar`, y el tipo lo
  exige al revés también: un `type="button"` sin handler no haría nada.
- `children` es la palabra visible al lado de la palanca, y **puede
  aparecer en un solo estado**. Es lo que hace el "Sin stock" del listado de
  productos: con la palabra fija en los dos, el dueño que recorría su carta
  leía "Sin stock" diez veces seguidas y parecía que no tenía nada. Cuando
  hay stock lo dicen el encabezado de la columna y la posición de la palanca.
  La regla 2 de la sección 8 se sigue cumpliendo porque **cuando el estado
  importa hay palabra**, y en el tono.
- **El nombre accesible y el texto visible son dos cosas distintas, y por eso
  van en props distintas.** El nombre va en `etiqueta` y se queda fijo
  ("Sin stock: Milanesa"), porque un control no puede cambiar de nombre según
  su estado; el texto visible va en `children` y puede aparecer y
  desaparecer. El nombre contiene al texto visible cuando hay texto visible,
  que es lo que pide "Label in Name".
- `cargando` prende la franja de la sección 6 en el borde de abajo del
  control y lo deja inerte, sin cambiarlo de tamaño. Es para el interruptor
  que vive en una transición del cliente —el del QR— donde la palanca ya se
  ve en la posición nueva y sin la franja no habría ninguna señal de que
  todavía falta confirmar.
- El alto mínimo de la densidad va **siempre**, también cuando no hay
  palabra: es el blanco de toque, y un riel de 28px en una fila de tabla es
  menos de lo que pide la regla 5.
- La perilla lleva borde `tinta` en los cinco tonos. Sobre el esmalte oscuro
  alcanzaba el contraste del papel, pero `aviso` es mostaza y ahí una perilla
  de papel sin borde se pierde.

Hay **tres montajes** del mismo control, y por eso `Palanca` —el dibujo, sin
semántica, siempre `aria-hidden`— se exporta aparte:

| Dónde | Qué es el `<button>` |
| --- | --- |
| El pedido por QR en `/app/mesas` | El interruptor, al lado de un título que lo nombra por `aria-labelledby` |
| El "Sin stock" del listado de productos | El interruptor con su palabra, adentro de un `<form>`, con `type="submit"` |
| La lista de disponibilidad | **La fila entera**, con `Palanca` adentro como adorno, para acertarle con el dedo aunque se toque el nombre |

Es redondo, contra el canto recto del resto del sistema, y está en la tabla
de la sección 3: un riel rectangular con perilla cuadrada se lee como barra
de progreso.

### 4.9 `Solapa`

La pestaña de la operativa. Reemplaza a `SOLAPA`, `SOLAPA_ELEGIDA` y
`SOLAPA_SUELTA`, que eran tres cadenas repetidas en **cuatro** tiras: las
pestañas del mostrador, el link a Disponibilidad, la vuelta desde
Disponibilidad y la pantalla de sector.

**No es un `Boton`, y eso es lo que la hizo esperar hasta el paso 10.** Una
solapa elegida usa el color del primario para decir "estás acá", no para
decir "ésta es la acción", y `Boton` ata la sombra dura a la variante: en
operativa el relieve es exclusivo del primario, así que una solapa hecha con
`variante="primario"` levanta una sombra que la regla no le da. La otra
salida era separar la sombra de la variante en `Boton`, y esa regla de
`Boton` está bien. Lo que hay acá no es una acción: es estado de navegación.

**Tres formas, tres elementos**, porque la semántica de cada una es distinta
— y es la razón por la que `role` no es una prop libre:

| Forma | Cuándo | Qué es |
| --- | --- | --- |
| Pestaña | Misma página, cambia lo que se muestra abajo | `<button role="tab">`, con `id` propio y `aria-controls` al panel |
| Link | Otra página con el mismo aspecto | `<Link>`. **Sin** `role="tab"`, aunque se dibuje igual |
| Actual | La página en la que ya estás, en una tira de links | `<span aria-current="page">` |
| Lugar | Un lugar de la misma página: la barra de categorías de la carta | `<button aria-current="true">`, **sin** `role` |

La cuarta entró en el paso 11, con la barra de categorías del cliente. Su
diferencia con la pestaña es toda semántica: ahí no hay panel que cambie —la
carta entera está a la vista y el botón scrollea hasta una sección—, así que
un `role="tab"` prometería algo que no pasa. Se distingue por no llevar
`panelId`, y el compilador lo exige o no según eso.

Un `role="tab"` suelto no significa nada: tiene que vivir dentro de un
`role="tablist"` y apuntar a un `role="tabpanel"` que lo referencie de vuelta
con `aria-labelledby`. Por eso el `id` y el `panelId` son obligatorios en esa
forma, y por eso el link va **fuera** del `tablist` — anunciar "pestaña"
sobre algo que cambia de página es mentir. De las cuatro tiras, una sola
tenía ese cableado completo antes del paso 10.

- **Sin `uppercase` en operativa**, al revés de lo que hacían las cuatro
  tiras. Esas cadenas son del diseño viejo y contradicen la tabla de la
  sección 2, que reserva las mayúsculas de la operativa para las pastillas de
  estado: manda el doc. De paso compra el ancho que la solapa más larga
  necesitaba — "Listos para entregar" con un contador al lado, en una tira de
  tres que se reparte el ancho de un celular, es el renglón más apretado de
  la pantalla.
- **Sin sombra en ninguna densidad**, tampoco en cliente: la sombra dura de
  la sección 2 es de lo clickeable, y una tira con relieve se lee como tres
  botones en fila en vez de como una pestaña elegida.
- La elegida no responde al toque: ya estás ahí, y un `active:` que no lleva
  a ninguna parte miente.
- `ancho="reparte"` es `flex-1`, para las tres del mostrador que se parten el
  ancho. Por defecto `auto`, que es lo que quieren las dos del sector.

**El contador va adentro del componente**, no como un número suelto al lado.
El caso que lo justifica: un cliente pregunta por su pedido y el del
mostrador tiene que ver de un vistazo que hay cuatro esperando en otra
pestaña, sin entrar a mirar.

Y se anuncia entero. `cantidad` viene siempre con su `unidad`, en las dos
formas escritas a mano (`{ uno: "pedido", varios: "pedidos" }`) y no con una
regla de plural: el número se ve y no se lee, y al lado hay un `sr-only` con
la frase completa. Así se escucha "Listos para entregar, 4 pedidos" en vez de
"Listos para entregar 4", que es lo que decía hasta el paso 10 — la pastilla
vivía dentro del `<button>` y nada explicaba qué era ese 4. Que `unidad` sea
obligatoria cuando hay `cantidad` lo impone el compilador, igual que el
`aria-label` de un botón de solo icono.

---

## 5. Iconos

Están en `src/components/iconos/`, hechos en el paso 10. Hasta entonces los
únicos del producto eran los doce de `src/app/[slug]/iconos.tsx`, o sea solo
del cliente: la app interna y la operativa no tenían ninguno, y por eso se
apoyaban tanto en el color y en el tamaño de letra para comunicar.

- `viewBox="0 0 24 24"`, sin relleno, solo trazo.
- Grosor: `2.4` en interna, `2.8` en cliente, `3.2` en operativa. La chapa pide
  trazo gordo. Va como número en un `Record` del componente y no como token de
  CSS, porque `stroke-width` es un atributo del `<svg>`: no hay nada que
  escribir a mano en un `className`, y ese `Record` es el único lugar donde
  viven los tres valores.
- Tamaño por densidad: 24px en cliente y operativa, 16px en interna, elegidos
  para el cuerpo de cada audiencia. `className` lo puede pisar, y es lo único
  que una pantalla le pasa — hay lugares donde el icono **es** el contenido de
  un botón, como el `+` y el `−` de la cantidad, y ahí 24px queda perdido en
  el medio.
- `stroke-linecap="round"`, `stroke-linejoin="round"`. Es un remate de trazo,
  no una forma: ablanda la punta de la línea sin redondear ninguna superficie,
  así que no contradice el canto recto. Decir que es "el único redondeo del
  sistema" sería falso —el radio, el checkbox y el interruptor tienen su forma
  propia porque la forma es lo que comunica qué hacen; están los tres nombrados
  en la sección 3, "Forma"—, pero sí es el único que no responde a un control.
- `currentColor` siempre, y ningún color propio: el icono hereda el del texto,
  así que un botón primario, una pastilla de error y un link le dan el suyo sin
  que el icono sepa de ninguno.
- Decorativo: `aria-hidden="true"`, que es el caso normal — el icono repite lo
  que ya dice el texto de al lado. Con significado propio: `role="img"` +
  `aria-label`, y eso lo decide la presencia de la prop `etiqueta`, no una
  convención que se olvida.
- `shrink-0` siempre: casi todos viven en una fila flex al lado de un texto que
  puede ser largo, y sin eso el icono se achata antes de que el texto se corte.
- Nunca emoji.

Son **diecinueve**: los doce que estaban nombrados —volver, más, menos, tilde,
cruz, reloj, persona, mesa, olla, vaso, moto, bolsa—, más `atencion` (el
triángulo que llena la ranura `icono` de `CajaDeEstado`, que existía desde el
paso 7 y no tenía con qué llenarse) y los seis que trajo el cliente en el paso
11: `listo`, `cancelado`, `local`, `chat`, `copiar` y `compartir`.

`listo` y `cancelado` son el tilde y la cruz **dentro de un círculo**, y son
glifos aparte por lo que significan y no por cómo se ven: `tilde` es "marcá
esto" y `cruz` es "cerrá esto" —los dos son acciones—, mientras que éstos son
estados terminados. Se usan a 40px en el seguimiento del pedido, donde son lo
primero que el cliente mira, y ahí un trazo suelto se lee como un adorno.

De los diecinueve quedan dos sin consumidor, `vaso` y `moto`: son los de las
modalidades de entrega, y esperan a que el mostrador las muestre con icono.

**Se adelantaron del final del plan al paso 10.** El motivo por el que iban
últimos era que la operativa comunica casi todo con color y que el color se
redefinía en el paso 1, así que hacerlos antes significaba rehacerlos. La
paleta quedó cerrada ahí, y las pantallas que los piden son las del paso 10:
dejarlos para después obligaba a volver a abrir once archivos.

**Quién lleva iconos y quién no** sale de la tabla de la sección 2, y no es
una preferencia: el mozo y el mostrador sí, la cocina y la barra no. Por eso
la disponibilidad de un sector es la única pantalla del paso 10 que no
recibió ninguno — se lee de pie, de reojo, a un metro, con las manos
ocupadas, y ahí la palabra grande gana.

Un icono que no tiene quién lo use no entra al juego. En el paso 10 se
dibujaron también una flecha "seguir" y una lupa, y se tiraron: los tres links
que empezaban con `→` pasaron a ser `Boton`, que ya se ve tocable sin una
flecha que lo explique, y el buscador del salón quedó con su texto de ayuda y
la ✕ al lado. El set se mide por lo que resuelve, no por lo que cubre.

**`src/app/[slug]/iconos.tsx` se borró en el paso 11.** Era el juego del
cliente, hecho antes del sistema, y no pueden convivir dos: tenía el trazo
fijo en `2` —sin densidad— y un `rx="2"` dibujado a mano en el icono de
copiar, que es un radio que el sistema no tiene. Los seis que no tenían
equivalente se mudaron acá; los otros seis ya estaban (reloj, olla, bolsa,
más, menos, y su "cerrar", que es `cruz`).

---

## 6. Cargando

Hoy no hay un solo spinner ni skeleton en todo el proyecto: solo cambia el texto
del botón ("Guardando…", "Creando…"). Eso se conserva, porque es honesto y
rapidísimo, y se le suma una sola pieza:

**La franja de esmalte.** Una barra de 3px del alto del borde, en `mostaza`, que
recorre el borde inferior del botón o del encabezado mientras hay una acción en
curso. Va y vuelve, no da la vuelta completa. Es CSS puro, sin JS, sin librería,
sin imagen.

Por qué esta y no un spinner: un spinner es el elemento más genérico que existe y
grita "plantilla". Una franja de color plano que se desplaza es exactamente lo
que haría un cartel de esmalte si pudiera moverse, pesa cero, y no hay que
rediseñarla para cada tamaño.

Reglas:

- El botón **nunca cambia de tamaño** al pasar a cargando. Cambia el texto y
  aparece la franja.
- Nada de skeletons en la operativa: las pantallas de sector llegan por Realtime
  y un skeleton parpadeando cada vez que entra un ítem es peor que nada.
- Un `loading.tsx` con la franja en el encabezado para las rutas de la interna,
  que son las que más tardan (`/app/usuarios`, `/admin/comercios`).

---

## 7. La voz

**Neutra y seca por defecto**, en toda la operativa y toda la interna. El dueño
lee estos textos todos los días y lo que es simpático la primera vez cansa a la
décima. "Guardando…", "Listo", "No se pudo guardar". Sin signos de exclamación,
sin emoji, sin chistes.

**Se permite tener gracia en tres lugares**, y solo porque casi nunca se ven o
porque los ve alguien una vez:

1. La página 404.
2. El estado vacío del cliente (una carta sin productos, una búsqueda sin
   resultados).
3. La pantalla de pedido confirmado, que el cliente ve una vez y con ganas.

En ningún caso en una pantalla operativa, y en ningún caso en un mensaje de
error.

El cliente, además, se trata de **usted a nadie**: tuteo rioplatense, como habla
un mozo. "Escaneá", "Pedí", "Mostrale el código al mozo".

---

## 8. Reglas que no se rompen

1. **Ningún color, tamaño, radio ni sombra escrito a mano en una clase.** Si no
   hay token, se agrega el token.
   - **Dos excepciones**, las dos fuera del CSS: el `themeColor` del viewport
     (lo lee el navegador del `<meta>` antes de que exista una hoja de estilos)
     y los `bgColor` / `fgColor` del QR (los consume `qrcode.react`, no el
     CSS). En esos dos lugares va el hex escrito, con un comentario que diga
     de qué token sale.
2. **El color nunca comunica solo.** Siempre con palabra, y en cliente y
   operativa también con icono.
3. **Contraste 4.5:1 como mínimo**, incluso en etiquetas grises de 11px.
4. **16px de letra en todo campo de formulario en móvil.**
5. **Alto táctil mínimo de 44px** en cualquier cosa clickeable de cliente y
   operativa.
6. **Un `<button>` es un `<button>`, un link es un `<a href>`.** Nunca un `div`
   con `onClick`: el Tab lo saltea.
7. **Una sola sombra, y es dura.**
8. **Ninguna pantalla nueva define su propio estilo.** Elige una densidad y usa
   los componentes compartidos de la sección 4.
9. **`font-semibold` y `font-black` están prohibidos.** Archivo se carga con
   400 / 500 / 700 / 800, así que 600 renderiza como 700 y 900 como 800: la
   clase miente sobre lo que se ve. Se usan `font-medium`, `font-bold` y
   `font-extrabold`. Nada avisa de esto —no rompe el build ni el lint—, así que
   es una regla y no una advertencia. No hay que perseguirlos por todo el
   proyecto: se van cayendo cuando se repinta cada pantalla.

---

## 9. Orden de implementación

De a un paso, y cada uno es insumo del siguiente. Ninguno toca la base ni la
lógica: es todo presentación, así que puede ir en paralelo a los pendientes
funcionales sin competir por riesgo.

**El orden alterna entre componente y zona, y no es indecisión: es la misma
regla aplicada dos veces.** Un paso agrupa lo que hace que cada archivo se
abra una sola vez.

Los pasos 1 a 3 fueron por componente. Del 4 al 6 se agrupó por zona, porque
los 12 archivos a los que les faltaba el arreglo del reset (ver "Trampa
conocida: el reset del formulario" en docs/ARQUITECTURA.md) eran exactamente
los mismos donde había que migrar los campos y pasar los colores a tokens.

El 7 vuelve a ser por componente, y el motivo es el mismo al revés: las
pantallas que quedan tienen botones, cajas de error y vacíos en cada una. Si
se migraran por zona primero, habría que volver a abrirlas cuando los
componentes existieran. Del 8 al 11 se vuelve a agrupar por zona, ya con los
componentes en la mano.

| Paso | Qué | Por qué en ese orden |
| --- | --- | --- |
| **1** | Tokens en `@theme`, las dos fuentes, y borrar el `font-family: Arial` del body | Es el único que no se puede saltear: todo lo demás consume esto. Y el bug de la fuente cambia la cara de toda la app en una línea |
| **2** | Las tres densidades escritas en este archivo, aplicadas a mano a una pantalla de cada audiencia como prueba | Confirma que la tabla funciona antes de encapsularla |
| **3** | `Campo` | Borra 32 copias de una. El de mayor retorno |
| **4** | `Opcion`, y después la carta entera: campos, reset y tokens | `Campo` no cubre radios ni checkboxes, y la carta es donde están casi todos. Seis pantallas, 7 `<select>` y 2 grupos de checkbox |
| **5** | Mesas y zonas | Misma mecánica. El alta de mesas tiene dos `<form>` en una pantalla, así que va aparte |
| **6** | Usuarios y admin | Cierra los campos: al terminar no queda ninguno fuera de `Campo`, y ahí se borra el andamio de iOS de `globals.css` |
| **7** | Los componentes que faltan: `Boton`, `CajaDeEstado`, `Pastilla` y `Hoja` | Van antes de seguir migrando, porque si no cada archivo se toca dos veces. Acá también entra la franja de carga de la sección 6, que vive dentro de `Boton` |
| **8** | El resto de la interna: los 5 listados de la carta, la vista previa, los 6 wrappers de nuevo/\[id\], `app/layout.tsx`, `app/menu.tsx` y el login | Es la zona que los pasos 4 a 6 dejaron a medias: migraron los `formulario.tsx` y ningún listado. El login entra acá porque quedó afuera de todas las zonas |
| **9** | Mostrador y caja, más `components/disponibilidad/*` y `app/error.tsx` | 250 ocurrencias entre `pedidos/pantalla-mostrador.tsx` y `caja/pantalla-caja.tsx`, que no entraban en ninguna zona de los pasos anteriores. Es la **primera zona operativa**, así que es donde la densidad se usa en serio por primera vez: acá se ratificó `Tarjeta`, creció `Interruptor` y `Hoja` reemplazó sus dos primeras capas a mano |
| **10** | La operativa: salón, sector y el QR del mozo | 413 ocurrencias en 11 archivos, con `carga-pedido.tsx` a la cabeza. Acá nació `Solapa` —la novena, y la última que faltaba— , `texto` ganó su tono, `Hoja` ganó el pie y se adelantó el juego de iconos de la sección 5, que estaba agendado para el final |
| **11** | El cliente: la landing, la carta, la mesa y el seguimiento | Último porque es el que más superficie tiene y el único que ya está frente a gente de afuera. 423 ocurrencias en 10 archivos. Acá `Tarjeta` aprendió a ser clickeable, `Solapa` ganó su cuarta forma, `Hoja` la pila y el área segura, se unificó el juego de iconos —se borró el del cliente— y cayeron las últimas cuatro capas a mano y el andamio de iOS |

**`app/page.tsx`, el inicio del dueño, no está en la lista a propósito.** Hoy
solo saluda, así que no se normaliza: se rediseña cuando se decida qué
muestra.

**Los once pasos están hechos.** Lo que queda del plan original es una sola
cosa: **el `loading.tsx` de la interna** con la franja en el encabezado
(sección 6). Se suma, no reemplaza nada, así que puede ir en cualquier
momento.

El **set de iconos compartido** de la sección 5 también estaba en esa lista y
se hizo en el paso 10, adelantado: las pantallas que lo pedían eran las de ese
paso, y dejarlo para el final significaba volver a abrir once archivos. El
paso 11 lo cerró unificando los doce del cliente y borrando su archivo.

Al cierre, el barrido del diseño viejo da **15 ocurrencias en 2 archivos**: 13
en `app/page.tsx`, que se rediseña y por eso nunca entró al plan, y 2 en
`interruptor.tsx`, que son el `rounded-full` del riel y de la perilla —
deliberados y explicados en la sección 3.

---

## 10. Lo que queda abierto

- **El logotipo de micomanda** (la palabra escrita, no el icono `mc`). Se diseña
  aparte. Es la única pieza del producto que puede tener carácter fuerte sin
  cansar a nadie, porque se ve una vez por sesión.
- **El canvas de mesas** del dueño, con las mesas arrastrables en la posición
  real del salón. Marcado como última mejora.
- **La hoja imprimible del QR**, que tiene su propio problema: es vectorial y va
  a terminar grabada en madera o acrílico, así que no comparte casi nada con
  este sistema. Se diseña cuando se construya.
- **La superficie con tono.** `Tarjeta` ya puede ser el elemento clickeable
  (sección 4.7, resuelto en el paso 11), pero su fondo sigue siendo `papel` en
  las tres densidades: un `bg-*-suave` por `className` deja dos clases de
  fondo sobre el mismo elemento, donde gana la que Tailwind genere última.

  Los seis lugares donde apareció quedaron bien **con la respuesta que el
  sistema ya tenía** —superficie neutra y el estado en una `Pastilla`, o una
  `CajaDeEstado` adentro de la tarjeta—: la grilla de mesas del salón, la
  ronda recién cargada, la línea no disponible del carrito del mozo y la del
  cliente, el borrador del QR y el producto sin stock de la carta. En todos,
  el color terminó donde el sistema tiene lugar para el color y el sólido
  siguió saltando igual porque sigue siendo el único de su pantalla.

  Lo que queda por decidir es si eso **es** la regla —una superficie no tiene
  tono, lo tiene lo que va adentro— o si falta una prop. Seis casos resueltos
  sin ella inclinan la balanza a lo primero.
- **El color de una categoría**, que no es lo mismo que el color de un estado.
  Los cuatro semánticos responden "¿salió bien o mal?", y hay datos que solo
  responden "¿de qué tipo es?": el plan de un comercio, el rol de un usuario.
  Para una categoría **con orden** ya hay respuesta, y está en la sección 4.5:
  un solo tono en tres intensidades. Para una **sin** orden hay media: el
  paso 9 se topó con "Envío / Retiro" en el mostrador, que eran violeta y
  negro, y quedaron los dos en `neutro` separados por la intensidad —sólido
  el envío, que es el que obliga a mirar la dirección—. Funciona con **dos**
  valores, donde la intensidad alcanza para decir "este pide más atención".
  Con cinco no alcanza, y ahí sigue sin haber regla.
