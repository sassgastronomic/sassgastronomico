# Arquitectura — SaaS gastronómico

Este documento es el mapa del código: para dónde mirar cuando algo falla, cómo está armada una pantalla típica, y por qué las cosas están donde están. Complementa a `docs/SCHEMA.md` (que describe las tablas, los roles y las reglas de negocio) — acá el foco es el código de `src/`, no el modelo de datos.

Si algo de lo que describe este documento cambia (una carpeta se reorganiza, un patrón deja de usarse), actualizalo en el mismo cambio: un mapa desactualizado es peor que no tener mapa.

## Índice

1. [Mapa de carpetas](#mapa-de-carpetas)
2. [El recorrido de una request](#el-recorrido-de-una-request)
3. [Las capas de seguridad](#las-capas-de-seguridad)
4. [Patrón repetido: cómo está armado un ABM](#patrón-repetido-cómo-está-armado-un-abm)
5. [Trampa conocida: el reset del formulario](#trampa-conocida-el-reset-del-formulario-se-come-el-select-el-radio-y-el-checkbox)
6. [Modelo de acceso](#modelo-de-acceso)
7. [Trampa conocida: Realtime se suscribe como anónimo](#trampa-conocida-realtime-se-suscribe-como-anónimo)
8. [Trampa conocida: el valor optimista que se limpia a mano](#trampa-conocida-el-valor-optimista-que-se-limpia-a-mano)
9. [Guía de diagnóstico](#guía-de-diagnóstico)

---

## Mapa de carpetas

```
src/
├── proxy.ts                    # "Middleware" (Next 16 lo renombró). Corre en casi toda
│                                # request. Único trabajo: refrescar la sesión y redirigir
│                                # a /login si falta en una ruta protegida. No corre en
│                                # /api/landing/… (respuestas públicas cacheadas en el CDN:
│                                # nunca tienen que llevar una cookie).
│
├── app/                        # Next.js App Router: cada carpeta = un segmento de URL
│   ├── page.tsx                # "/": sin pantalla propia, solo redirige según quién sos
│   │                           # (sin sesión → /login, admin → /admin, resto → /app).
│   ├── layout.tsx              # Shell HTML + fuentes. lang="es"; el título por defecto
│   │                           # sigue siendo el de create-next-app (las páginas públicas
│   │                           # ponen el suyo).
│   ├── error.tsx               # Error boundary de TODA la app (/, /login, /admin, /app:
│   │                           # ninguno tiene un error.tsx propio entre éste y ellos).
│   │
│   ├── [slug]/                 # Pantallas públicas del cliente, sin sesión. Ver "Las
│   │   │                       # pantallas públicas" más abajo. Son dos: la landing de
│   │   │                       # take away (/{slug}) y el pedido por QR de mesa
│   │   │                       # (/{slug}/mesa). Comparten carta, carrito y navegación.
│   │   ├── carta/              # Lo compartido por las dos. Si algo sirve a las dos, va
│   │   │   │                   # acá; si es de una sola, va en su carpeta.
│   │   │   ├── tipos.ts        # La carta y las líneas del pedido, ya traducidas.
│   │   │   ├── armazon.tsx     # El cuerpo: título, barra de categorías, secciones, pie.
│   │   │   ├── piezas.tsx      # Tarjeta de producto, contador, barra del pedido, linea
│   │   │   │                   # del pedido. La hoja la pone components/hoja.tsx: acá vivía
│   │   │   │                   # una propia, que el paso 11 borró.
│   │   │   ├── usar-carrito.ts # El carrito y todo lo que se deriva de él.
│   │   │   └── vistas.ts       # Las vistas como parte de la URL (el "atrás" del celular
│   │   │                       # cierra la vista en vez de salir de la página).
│   │   ├── carta-leida.ts      # carta_publica una sola vez por request (cache), para
│   │   │                       # generateMetadata y la página.
│   │   ├── page.tsx            # /{slug}: → <Landing>, o el aviso de "no disponible".
│   │   ├── landing.tsx         # Lo propio del take away: qué datos se le piden al
│   │   │                       # cliente (nombre, modalidad, dirección) y el confirmar.
│   │   ├── actions.ts          # enviarPedido(): endpoint público → crear_pedido_landing.
│   │   ├── pantalla-enviado.tsx # Después de confirmar: el botón para mandarlo por
│   │   │                       # WhatsApp (un enlace de verdad) y el link de seguimiento.
│   │   ├── mesa/               # /{slug}/mesa: el QR impreso en las mesas. No pide ningún
│   │   │   │                   # dato — el cliente está sentado y el mozo lo tiene al lado.
│   │   │   ├── page.tsx        # Los casos de "acá no se puede pedir", cada uno con su
│   │   │   │                   # pantalla: plan sin salón, interruptor apagado, sin carta.
│   │   │   ├── carta-mesa.tsx  # El contenedor y la hoja del pedido (un solo paso).
│   │   │   ├── actions.ts      # crearBorradorMesa(): público → crear_borrador_qr.
│   │   │   ├── pantalla-qr.tsx # El QR que el cliente le muestra al mozo, el resumen y
│   │   │   │                   # cuánto falta para que venza.
│   │   │   └── vencimiento.ts  # El reloj del código, en un solo lugar: lo miran el aviso
│   │   │                       # de la carta y la pantalla del QR, y tienen que coincidir.
│   │   ├── almacen-local.ts    # Carrito, últimos pedidos, datos del cliente y el código
│   │   │                       # del QR de mesa en localStorage (comodidades, no datos
│   │   │                       # que importen).
│   │   ├── vigilar-estado-local.tsx # Mantiene las dos pantallas al día solas: caja
│   │   │                       # abierta o cerrada, y lo sin stock (/api/landing/…).
│   │   └── pedido/[codigo]/    # Seguimiento por código (se refresca solo). El link se lo
│   │                           # manda el local al cliente por WhatsApp.
│   │
│   ├── api/landing/[slug]/estado/ # GET público → { tomandoPedidos, sinStock, leidoEn }:
│   │                           # si el local tiene la caja abierta y qué está sin stock.
│   │                           # Cacheado 30 s en el CDN.
│   │
│   ├── api/qr-mesa/[codigo]/estado/ # GET público → { estado, usadoEn, mesaNombre,
│   │                           # pedidoNumero }: si el mozo ya escaneó el código del
│   │                           # cliente. SIN caché (es de un código y de un instante).
│   │                           # Las dos quedan fuera del proxy, por motivos distintos:
│   │                           # ver src/proxy.ts.
│   │
│   ├── (auth)/login/           # Route group: el "(auth)" no aparece en la URL → es /login.
│   │   ├── page.tsx            # Form (Client Component) con useActionState.
│   │   └── actions.ts          # iniciarSesion(): email o nombre de usuario + contraseña.
│   │
│   ├── admin/                  # Panel del equipo del producto (perfiles.es_admin = true).
│   │   ├── layout.tsx          # Guard: sesión + es_admin. Header común a todo /admin.
│   │   ├── page.tsx            # Listado de comercios.
│   │   └── comercios/
│   │       ├── nuevo/          # Alta de comercio + su dueño (Auth + rollback).
│   │       └── [id]/           # Edición de un comercio (no el slug: no se puede cambiar).
│   │
│   └── app/                    # La app que usa el comercio (dueño + su personal).
│       ├── layout.tsx          # Guard: obtenerContextoComercio(), arma el menú.
│       ├── menu.tsx             # Navegación lateral (Client Component, sabe qué link
│       │                       # está activo con usePathname).
│       ├── page.tsx             # Home de /app.
│       ├── caja/                # Abrir y cerrar la caja (dueño y mostrador, cualquier plan).
│       │                        # Sin caja abierta el local no opera. Antes de cerrar muestra
│       │                        # el resumen interno de la jornada y lo que falta (mesas
│       │                        # abiertas, pedidos sin entregar).
│       ├── carta/               # ABM sectores → categorías → productos (+ adicionales)
│       │                       # y la vista previa de lo que ve el cliente.
│       ├── usuarios/            # ABM del personal del comercio (solo rol duenio).
│       ├── mesas/                # ABM de mesas (solo rol duenio, solo plan salon/completo).
│       │                        # El alta tiene dos modos: una mesa por nombre, o varias
│       │                        # numeradas de una (prefijo + rango). Cada mesa pertenece a
│       │                        # una zona (mesas/zonas/, ABM aparte con el mismo patrón
│       │                        # que sectores); el listado se agrupa por zona. Abajo, el
│       │                        # interruptor del pedido por QR de mesa (cambiar_qr_mesa).
│       ├── pedidos/             # Mostrador (dueño y mostrador, plan con take away): los
│       │                        # pedidos online en pestañas Nuevos / En cocina / Listos.
│       │                        # Aceptar, rechazar/cancelar, editar antes de aceptar y
│       │                        # entregar, cada uno por su función de la base.
│       │   └── disponibilidad/  # 4.ª solapa: sin stock / disponible, todos los sectores.
│       ├── salon/               # Operativa de mesas (dueño y mozo, plan con salón): abrir
│       │                        # cuentas, cargar rondas, entregar lo que cocina terminó y
│       │                        # cerrar la mesa. salon/[id] es el detalle de una mesa.
│       ├── qr/                  # El pedido que un cliente armó con el QR de la mesa.
│       │                        # qr/[codigo] es donde cae el mozo al escanear: ve el
│       │                        # detalle (con lo que se quedó sin stock marcado), elige la
│       │                        # mesa y confirma. qr/ (sin código) es el campo para
│       │                        # escribirlo a mano cuando la cámara no quiere leer.
│       └── sector/[id]/         # Cocina/barra: ítems de pedidos confirmados del sector, en
│           │                    # vivo (escucha ítems del sector y pedidos del comercio).
│           └── disponibilidad/  # 3.ª solapa: sin stock / disponible, productos del sector.
│
├── components/                 # El sistema de diseño (docs/DISENO.md, sección 4). Cada
│   │                            # uno toma una prop `densidad` que resuelve tamaño, borde,
│   │                            # radio, sombra e interacción: ninguna pantalla vuelve a
│   │                            # escribir esas clases. Nueve, todos nacidos migrando.
│   ├── campo.tsx                # Etiqueta + input/select/textarea + ayuda + error.
│   ├── opcion.tsx               # Radios y checkboxes (el label envuelve al control), más
│   │                            # GrupoOpciones (fieldset + legend).
│   ├── boton.tsx                # <button> o <Link> según tenga href. Cuatro variantes.
│   ├── caja-de-estado.tsx       # Error, aviso, éxito, atención y vacío.
│   ├── pastilla.tsx             # El estado dentro de una celda o una fila.
│   ├── tarjeta.tsx              # La superficie que envuelve un bloque.
│   ├── hoja.tsx                 # La capa modal. El único con "use client": necesita el
│   │                            # DOM para el Escape, el foco atrapado y devolverlo.
│   ├── interruptor.tsx          # <button role="switch">, y Palanca para montarlo adentro
│   │                            # de otra fila clickeable.
│   ├── solapa.tsx               # La pestaña de la operativa: pestaña real, link con el
│   │                            # mismo aspecto, o la página actual. Con el contador.
│   ├── iconos/                  # El juego compartido (sección 5): diecinueve, trazo por
│   │                            # densidad, currentColor. Es el único del proyecto — el
│   │                            # del cliente (app/[slug]/iconos.tsx) se borró en el 11.
│   └── disponibilidad/          # Lo único compartido entre rutas que no es del sistema de
│                                # diseño: la lista de interruptores de "sin stock" y su
│                                # tiempo real, que usan la solapa de cada sector y la del
│                                # mostrador.
│
├── lib/
│   ├── caja/caja.ts             # obtenerCajaAbierta() y formatearJornada().
│   ├── disponibilidad/          # obtenerDisponibilidad() (carta_publica agrupada por sector
│   │                            # efectivo) y cambiarDisponibilidad() (Server Action).
│   ├── comercio/contexto.ts     # obtenerContextoComercio(): quién sos, en qué comercio,
│   │                            # con qué rol. La usan todas las páginas y Server Actions
│   │                            # de /app — es la pieza más importante del proyecto.
│   ├── supabase/
│   │   ├── server.ts            # Cliente para Server Components/Actions. Clave anónima,
│   │   │                        # RLS decide qué se ve. Éste es el que se usa casi siempre.
│   │   ├── client.ts             # Cliente para Client Components (navegador). Hoy se usa
│   │   │                        # solo para Realtime, siempre a través de realtime.ts; el
│   │   │                        # resto de la app lee y escribe por Server Components y
│   │   │                        # Server Actions, no hay fetch directo desde el browser.
│   │   ├── publico.ts            # Cliente sin cookies para las pantallas públicas: siempre
│   │   │                        # `anon`, aunque quien mire esté logueado.
│   │   ├── realtime.ts           # suscribirseConSesion(): la única forma de abrir un canal
│   │   │                        # de Realtime. Ver "Trampa conocida: Realtime se suscribe
│   │   │                        # como anónimo".
│   │   └── admin.ts              # Cliente con la `service_role key` (se salta RLS). Uso
│   │                             # exclusivo: `auth.admin.createUser` / `deleteUser` /
│   │                             # `updateUserById`. Nunca para leer/escribir tablas.
│   ├── auth/actions.ts           # cerrarSesion(), compartida por /admin y /app.
│   ├── landing/                  # Reglas del pedido online compartidas por la pantalla y la
│   │                             # Server Action: validación (mismos límites que la base),
│   │                             # precios, etapas del seguimiento y mensaje de WhatsApp.
│   │                             # estado.ts: el contrato del endpoint que la landing
│   │                             # consulta para saber si el local abrió y qué se acabó.
│   └── <dominio>/validacion.ts   # Un paquete por dominio: comercios/, sectores/,
│                                 # categorias/, productos/, adicionales/, usuarios/.
│       miembros/plan.ts          # Caso especial: no es "validación de formulario", son
│                                 # espejos en TS de funciones SQL (plan_permite_rol,
│                                 # usuarios_ocupados) para no llamarlas por RPC donde ya
│                                 # hay los datos en memoria.
│       usuarios/email-interno.ts # Construye el email falso (`usuario@usuarios.local`)
│                                 # para el personal sin email real.
│       usuarios/password.ts      # Generador de contraseña temporal (server-only).
│
├── types/database.ts             # Tipos escritos a mano, espejo del esquema real. No se
│                                 # generan con `supabase gen types`: si se cambia el
│                                 # esquema en una migración, este archivo hay que
│                                 # actualizarlo en el mismo cambio (nada avisa si queda
│                                 # desactualizado — ver "Guía de diagnóstico").
│
└── (sin carpeta hooks/; components/ tiene solo lo que de verdad usan dos rutas — hoy,
    la disponibilidad. Cada ruta sigue trayendo su propio formulario.tsx)
```

### Convención de nombres

Dentro de cada ruta de `/app/carta/*` y `/app/usuarios/*` (el patrón más nuevo y el que hay que copiar para lo próximo) los archivos siempre cumplen el mismo rol:

| Archivo | Qué es | Regla fija |
| --- | --- | --- |
| `page.tsx` | Server Component | Repite su propio chequeo de rol (nunca confía en el layout ni en el menú). Hace el fetch inicial con `crearClienteServidor()` y le pasa los datos por props al formulario. |
| `formulario.tsx` | Client Component (`"use client"`) | Tiene el `<form>`, usa `useActionState`, mantiene los campos controlados (para no perder lo tipeado si la Server Action devuelve error) y enfoca el campo que falló. Nunca hace fetch propio. |
| `actions.ts` | Server Actions (`"use server"`) | Un archivo por ruta. Orden fijo: validar campos → revalidar `obtenerContextoComercio()` → validar reglas de negocio contra la base → escribir → `revalidatePath` → `redirect`. |
| `acciones-listado.ts` / `acciones-orden.ts` | Server Actions sin `useActionState` | Para acciones de un clic desde un listado (reordenar, alternar "sin stock", desactivar). No devuelven un estado de error para mostrar: ante un caso inválido (id ajeno, límite superado) no hacen nada — "no-op silencioso", así está documentado en cada archivo. |
| `validacion.ts` | Funciones puras | Firma `(valor) => string \| null` (mensaje de error, o nada). Sin acceso a red ni a la base. Viven en `src/lib/<dominio>/`, no junto a la ruta. |

El ABM de comercios (`src/app/admin/comercios/`) es más viejo que esta convención: `nuevo/page.tsx` es un Client Component con el formulario adentro, sin `formulario.tsx` separado (`[id]/` sí lo separa). Es la única pantalla que no sigue el patrón nuevo, y se deja así a propósito: funciona bien, ya se auditó más de una vez, y uniformarla no traería ninguna mejora real — solo el riesgo de tocar código que anda.

---

## El recorrido de una request

```mermaid
flowchart TD
    A["Request entra"] --> B{"proxy.ts: ¿matchea?\n(todo menos _next/static, _next/image, favicon, imágenes)"}
    B -->|no| Z["Pasa directo, proxy no interviene"]
    B -->|sí| C["supabase.auth.getUser()\nrevalida la cookie contra Supabase Auth"]
    C --> D{"¿Ruta protegida?\n(empieza con /admin o /app)"}
    D -->|no| E["Deja pasar"]
    D -->|"sí, sin sesión"| F["redirect a /login"]
    D -->|"sí, con sesión"| E
    E --> G{"¿Qué segmento?"}
    G -->|"/login"| H["page.tsx: form + iniciarSesion()\n(email real o usuario→email interno)"]
    G -->|"/admin/*"| I["admin/layout.tsx:\ngetUser() + perfiles.es_admin"]
    G -->|"/app/*"| J["app/layout.tsx:\nobtenerContextoComercio()"]
    I -->|"no es admin"| F2["redirect a /app"]
    I -->|"es admin"| K["page.tsx de /admin/*\nqueries con RLS (comercios_admin, etc.)"]
    J -->|"sin_membresia"| L1["Pantalla fija: 'no formás parte\nde ningún comercio'"]
    J -->|"suspendido"| L2["Pantalla fija: 'servicio suspendido'"]
    J -->|"activo"| M["menu.tsx: secciones filtradas\npor rol + plan del comercio"]
    M --> N["page.tsx de /app/*:\nvuelve a chequear contexto.rol"]
    K --> O["Query a Supabase"]
    N --> O
    O --> P["Postgres evalúa las RLS policies:\nes_admin() / tiene_rol() / es_miembro()"]
    P --> Q["Solo las filas permitidas → render"]
```

La landing pública (`/{slug}`) y el QR de mesa (`/{slug}/mesa`) no pasan por nada de esto más que por `proxy.ts`, que las deja pasar: no tienen sesión (ver "Las pantallas públicas" más abajo). La otra mitad del QR de mesa —`/app/qr`, donde el mozo lo carga— sí es una pantalla de `/app` común, con su guard de rol y plan.

Diferencias entre los tres tipos de ruta:

- **Pública** (`/`, `/login`, `/{slug}`): sin guard de `proxy.ts` más allá de dejarlas pasar. `/` no tiene pantalla propia — resuelve `getUser()` + `perfiles.es_admin` y redirige (a `/login`, `/admin` o `/app`), mismo criterio que usa el login después de autenticar. `/login` no necesita `contexto`: solo intenta autenticar.
- **`/admin/*`**: un solo nivel de guard además de `proxy.ts` (`admin/layout.tsx`), que chequea `perfiles.es_admin`. No hay roles intermedios: o sos admin del producto, o no entrás.
- **`/app/*`**: dos niveles. `app/layout.tsx` resuelve el `contexto` (comercio + rol) una vez y arma el menú; cada `page.tsx` individual vuelve a chequear `contexto.rol` porque el layout no alcanza como barrera (ver la sección siguiente). Es la única rama con roles múltiples (`duenio`, `mostrador`, `mozo`, `sector`) y con reglas por plan (`comercios.plan`).

---

## Las capas de seguridad

| Capa | Dónde vive | Qué valida | ¿Es la que manda? |
| --- | --- | --- | --- |
| `proxy.ts` | `src/proxy.ts` | Que haya una sesión válida, para `/admin` y `/app` | No. Es un chequeo optimista — el comentario del archivo lo dice explícito. Si Supabase no responde, el proxy deja pasar el request en vez de tumbar la app entera. |
| Layout | `admin/layout.tsx`, `app/layout.tsx` | Sesión + rol/membresía, una vez por carga de página completa | No solo. Next.js no vuelve a ejecutar un layout en cada navegación del lado del cliente (Partial Rendering) — cubre la carga inicial, no cada click. |
| `page.tsx` | cada ruta | Vuelve a pedir el `contexto` y chequea `rol` antes de armar la pantalla | No por sí sola. Decide qué se **muestra**, no impide que alguien le pegue directo a una Server Action sin pasar por acá. |
| Server Action | cada `actions.ts` | Valida los campos del form, y **vuelve a revalidar el `contexto` desde cero** | No — ver el porqué abajo. Es la última capa de la aplicación, pero no la última capa del sistema. |
| Política RLS | Postgres, `supabase/migrations/` | Quién puede ver/tocar cada fila, evaluando `es_admin()`, `tiene_rol(comercio_id, roles)`, `es_miembro(comercio_id)` | **Sí. Esta es la que manda de verdad.** Corre adentro del motor de base — no hay forma de esquivarla desde la aplicación, ni siquiera con un bug en todas las capas de arriba. |
| Constraint de la base | `check`, `unique`, FK en las tablas | La forma y consistencia del dato, no quién lo toca | Sí, para lo suyo. Un `check` no le importa el rol de nadie, pero ninguna policy con un bug puede insertar, por ejemplo, dos comercios con el mismo slug. |

### Por qué cada Server Action revalida por su cuenta

Una Server Action es, en los hechos, su propio endpoint HTTP — Next.js la expone en una ruta interna, alcanzable directo con una request POST, sin pasar por el botón que la dispara en la UI. Ocultar un link en el menú (`menu.tsx`) o no mostrar un botón no impide que alguien con la sesión abierta (o con las cookies copiadas a mano) invoque la acción directamente.

Por eso el patrón se repite en todas las Server Actions del proyecto (`actions.ts`, `acciones-listado.ts`, `acciones-orden.ts` en cada ruta): la acción empieza llamando a `obtenerContextoComercio()` (o el chequeo de `es_admin` en las de `/admin`) sin asumir que quien la invocó ya pasó por el layout o la página. Los comentarios en el código lo dicen con estas palabras casi siempre: *"Autorización: solo dueño, sin depender del menú ni de la página."*

RLS es el motivo por el que esto es defendible incluso si alguien se olvida de este chequeo: cada policy vuelve a exigir `tiene_rol`/`es_admin`/`es_miembro` contra `auth.uid()` de la sesión real, sin importar lo que la Server Action haya asumido. La revalidación en la Server Action existe para dar un error claro y rápido ("no encontrado" en vez de un 403 críptico de Postgres) — RLS es la que efectivamente impide el acceso.

### Las pantallas públicas

`/{slug}` (la landing de take away), `/{slug}/mesa` (el pedido por QR de mesa) y `/{slug}/pedido/{codigo}` (el seguimiento) son las únicas pantallas que usa alguien sin cuenta. Reglas propias:

- **Siempre como `anon`.** Usan `crearClientePublico()` (`src/lib/supabase/publico.ts`), que no lee cookies: aunque el dueño abra su landing logueado, la base ve lo mismo que ve un cliente. Por no leer cookies, Next no se entera de que la página depende del request: las dos llaman a `connection()`.
- **Lo único que `anon` puede hacer son cinco funciones**: `carta_publica`, `crear_pedido_landing`, `crear_borrador_qr`, `seguimiento_pedido` y `estado_landing`. Ninguna tabla le deja leer nada: las policies llaman a `es_miembro`/`tiene_rol`, que `anon` ni siquiera puede ejecutar, así que un `select` directo con la clave anónima da *permission denied*, no filas.
- **La clave anónima es pública** (está en el JavaScript del navegador): cualquiera puede llamar a esas funciones directo, sin pasar por la pantalla ni por la Server Action. Por eso lo que valida `enviarPedido()` (`src/app/[slug]/actions.ts`) se repite adentro de `crear_pedido_landing` con los mismos límites (`src/lib/landing/validacion.ts`), y los precios salen siempre de la base.
- **Sin Realtime.** El seguimiento se actualiza consultando cada 10 segundos con la pantalla a la vista (`actualizar-seguimiento.tsx`): un anónimo no recibe eventos de `pedidos` por RLS, abrírselos sería exponer pedidos ajenos, y cada pantalla abierta gastaría una de las conexiones de Realtime contadas para las pantallas del local. La pantalla del QR de mesa hace lo mismo y por lo mismo, pero cada 5 segundos (`usar-estado-borrador.ts`): ahí el cliente está sentado mirando cómo el mozo apunta el celular a su pantalla, dura pocos minutos y se corta sola apenas la respuesta dice `usado`. La landing, para saber si el local abrió o cerró la caja y qué se quedó sin stock, consulta `/api/landing/{slug}/estado` (`vigilar-estado-local.tsx`): una respuesta igual para todos, que el CDN guarda 30 segundos, así que la base recibe a lo sumo una consulta por local cada 30 segundos, miren cuantos miren. Pregunta cada minuto y al volver a la pantalla (con el local cerrado, también al entrar). La respuesta trae cuándo se leyó y la landing descarta la que sea más vieja que su carta (las dos horas son del servidor). Si cambió la caja, recarga la página; el stock lo aplica sin recargar.
- **Sin `notFound()`.** Si el local no existe o el link de seguimiento no sirve, la página devuelve el aviso armado (`aviso-publico.tsx`) con `robots: noindex`. Con `notFound()`, Next manda un HTML vacío y el aviso lo dibuja recién el JavaScript: en un celular lento, pantalla en blanco.
- **El contacto es WhatsApp, no un teléfono.** La landing no pide teléfono: al confirmar se crea el pedido y se abre `wa.me` con el chat del local y el pedido escrito (lo arma la Server Action con lo que guardó la base). Sin `comercios.whatsapp`, el local no toma pedidos online. El link de seguimiento se le muestra al cliente apenas confirma (pantalla de "pedido enviado") y va también en su mensaje, así le queda en el chat; el mostrador lo tiene para reenviárselo.
- **WhatsApp no se abre por código.** Confirmar el pedido no abre nada: la pantalla de "pedido enviado" tiene un `<a href="https://wa.me/…">` ya armado —con el número de pedido y el link de seguimiento adentro del mensaje— y lo toca el cliente. Es la única forma de que iOS no pregunte: `wa.me` es un *universal link* (al tocarlo con la app instalada la abre sin cartel, y sin ella abre la web), mientras que `whatsapp://` es un esquema propio y esos son justo los que disparan el "¿Abrir en WhatsApp?"; y una navegación disparada por JavaScript la trata como "sin intención del usuario" y cae al navegador. El `href` no se puede armar antes de confirmar porque necesita el número y el código, que los genera la base. Nada de `preventDefault` ni `window.location` en ese botón.
- **El "atrás" del celular cierra las vistas.** La hoja de producto, la del pedido, la confirmación, la pantalla de "pedido enviado" y la del QR de mesa están en la URL (`?producto=…`, `?ver=pedido`, `?ver=confirmar`, `?enviado=N`, `?qr=1`) con `history.pushState`, que Next integra con `useSearchParams` (ver `[slug]/carta/vistas.ts`, compartido por las dos pantallas). Cada entrada guarda en `history.state` cuántas vistas propias hay hasta la carta (Next lo conserva al ir y volver; un `router.refresh()` lo borra, por eso la pantalla no recarga y vuelve atrás a la vez, ni se recarga sola con una vista abierta). Sin eso, "atrás" sacaba al cliente de la página.
- **El QR de mesa no crea ningún pedido.** `/{slug}/mesa` no pide nombre, teléfono ni modalidad: el cliente está sentado y el mozo lo tiene al lado. Confirmar llama a `crear_borrador_qr` y lo que se le muestra es un QR con un código corto, que vale 30 minutos y no vale nada hasta que un mozo lo escanea. El código y una foto de lo que pidió quedan en `localStorage`, así que puede cerrar la pestaña y volver a buscarlo; si vence, la pantalla lo dice y le devuelve el pedido al carrito (por eso la foto guarda también los ids, no solo los nombres). El carrito se vacía al confirmar: si no, agregar un postre después volvería a mandar todo lo de la primera ronda. El circuito lo cierra el mozo en `/app/qr/{codigo}` (ver "El pedido por QR, del lado del mozo").
- **Slugs reservados**: `admin`, `app`, `login` y `api` no se pueden usar como slug de un comercio (`validarSlug`): su landing quedaría tapada por esas rutas.

### El pedido por QR, del lado del mozo

La otra mitad del circuito (`src/app/app/qr/`) no es una pantalla pública: es `/app` común, con su guard de rol (dueño o mozo) y de plan, repetido en la página y en la acción.

- **No hay lector de QR dentro de la app, a propósito.** El mozo escanea con la cámara nativa de su celular, que es más rápida, no pide permisos a nada y no hay que mantenerla. El QR es un link común (`linkEscaneoMozo`, `src/lib/landing/link.ts`) a `/app/qr/{codigo}`, y el navegador lo abre en la sesión que el mozo ya tiene.
- **La pantalla no confía en el código para nada más que buscar.** Los nombres, los precios y la disponibilidad salen de `leer_borrador_qr` (ver docs/SCHEMA.md): el borrador guarda ids pelados, y el QR, ocho caracteres.
- **Lo que se quedó sin stock se ve antes de confirmar, no después.** `leer_borrador_qr` calcula la disponibilidad con la misma cadena que después revalida la conversión, así que lo que la pantalla marca en rojo es exactamente lo que haría fallar la carga. Y como `crear_ronda_en_cuenta` es todo o nada, con una sola línea caída no se ofrece el botón: se le pide al cliente que lo arme de nuevo, o el mozo lo carga a mano desde `/app/salon`.
- **La caja cerrada también se avisa en vez de dejar tocar.** Sin caja no entra ningún pedido (lo corta el trigger `pedido_numero`). El interruptor apagado, en cambio, **no** bloquea: solo se avisa, porque apagarlo corta los borradores nuevos y no el que un cliente ya tiene en la mano.
- **Un segundo escaneo no es un error.** Si el código ya se usó, la pantalla dice en qué ronda y en qué mesa entró, con un link a esa mesa. Es la respuesta a "¿entró?", que es justo por lo que el mozo volvería a escanear.
- **El código también se escribe a mano** en `/app/qr`, un `<form>` con Server Action (anda sin JavaScript). Existe porque la pantalla del cliente le muestra el código en letras grandes para cuando la cámara no quiere leerle la pantalla: sin este campo, esa promesa no se podía cumplir. Desde el detalle de una mesa el link lleva `?mesa=`, y la mesa queda preelegida.
- **La lista de mesas es `obtenerZonasConMesas`** (`src/lib/salon/mesas.ts`), la misma que usa `/app/salon` — ahí se le suma aparte cuántos ítems tiene cada cuenta listos para llevar, que es lo único propio de esa pantalla.

---

## Disponibilidad efectiva: sector → categoría → producto → adicional

Ningún nivel de la carta se auto-desactiva en cascada al apagar el de arriba (a diferencia de zonas → mesas, que sí cascadea — ver más abajo). En cambio, cada función y cada pantalla calcula "¿está esto efectivamente disponible?" mirando toda la cadena, sin reescribir `activo` de nada:

> *"Si apagás un sector, se apaga todo lo que cuelga de él — sus categorías, sus productos, y la posibilidad de que alguien los pida — sin que tengas que tocar cada cosa una por una; para prenderlas de nuevo alcanza con prender el sector, todo lo demás vuelve a aparecer tal como lo dejaste."*

Por qué no hay cascada física acá: son tres niveles y potencialmente cientos de productos. Escribir `activo = false` en cascada (como sí se hace en zonas → mesas, dos niveles y volumen chico) perdería el estado que el dueño ya configuró a mano en cada producto, y al reactivar el sector no habría forma de saber cuáles reactivar de verdad.

La fuente de verdad de "disponible" es una sola función SQL, `carta_publica` — reusada, nunca reimplementada en TypeScript: la vista previa de `/app/carta` la llama por RPC en vez de rearmar el filtro a mano, y cuando exista una pantalla de mozo para cargar pedidos manualmente, tiene que hacer lo mismo. `crear_pedido_landing` valida la misma cadena completa antes de aceptar un ítem de pedido. El "sector efectivo" de un producto es siempre `coalesce(productos.sector_id, categorias.sector_id)` (ver docs/SCHEMA.md) — nunca se asume que es directamente el de la categoría.

Detalle completo (qué mira cada función, tabla de combinaciones, y por qué `/app/sector/[id]` no bloquea un sector inactivo) en docs/SCHEMA.md, sección "Disponibilidad efectiva".

---

## Patrón repetido: cómo está armado un ABM

Los ABM del proyecto (sectores, categorías, productos, adicionales, usuarios, mesas, zonas) están armados igual. Ejemplo con **sectores** (`src/app/app/carta/sectores/`), el más simple:

```
sectores/
├── page.tsx              # Listado: obtenerSectores() trae sectores + cuenta de
│                          # categorías por sector en 2 queries (no 1 por fila). Sin
│                          # reordenamiento manual todavía — el `orden` se asigna solo al
│                          # crear (el último + 1); categorías y productos sí tienen
│                          # botones subir/bajar (`acciones-orden.ts` / `acciones-listado.ts`
│                          # en sus respectivas carpetas), sectores todavía no.
├── nuevo/
│   ├── page.tsx           # Chequea contexto.rol === "duenio", si no redirect("/app").
│   ├── formulario.tsx      # Client Component con el <form>, useActionState(crearSector).
│   └── actions.ts          # crearSector(): valida nombre → revalida contexto → chequea
│                            # nombre duplicado (case-insensitive, en memoria, no `ilike`
│                            # — evita inyección de comodines %/_) → calcula `orden` (último
│                            # + 1) → insert (RLS: sectores_duenio) → revalidatePath → redirect.
└── [id]/
    ├── page.tsx            # Trae el sector por id + comercio_id (un id ajeno da 404, no
    │                        # un permiso denegado ambiguo — RLS ya lo cubriría, pero así
    │                        # es más claro para quien navega mal un link).
    ├── formulario.tsx       # Igual que nuevo/, más el flujo de confirmación.
    └── actions.ts           # actualizarSector(): mismo orden de validación, más una
                              # regla de negocio ("no se puede desactivar el último sector
                              # activo"). Desactivar con categorías asignadas es directo,
                              # sin aviso — ver por qué en "Un aviso que hubo y ya no está"
                              # más abajo.
```

Categorías y productos agregan sobre esto: relación con su padre (categoría → sector, producto → categoría), y productos además la asignación de adicionales (diff entre lo que ya había y lo tildado, igual que la asignación inversa en adicionales). Usuarios agrega la parte de Auth (crear/borrar usuario, contraseña, rollback) — ver "Modelo de acceso" abajo.

Mesas y zonas (`src/app/app/mesas/`) agregan sobre esto: el alta de mesas tiene **dos modos** en la misma pantalla (una mesa por nombre, o varias numeradas de una con prefijo + rango — dos `<form>` con su propio `useActionState` cada uno, mismo mecanismo que el modo generar/escribir contraseña en usuarios), y bloqueos duros en vez de avisos: no se puede desactivar una mesa con una cuenta abierta, ni una zona que sea la última activa del comercio o que tenga una mesa con cuenta abierta. Zonas además cascadea: desactivar una zona desactiva todas sus mesas (y reactivarla las reactiva a todas), en una sola transacción vía la función `actualizar_zona_con_mesas` — mientras una mesa hereda "Inactiva" de su zona, `/app/mesas/[id]` rechaza editarla directamente.

### Un aviso que hubo y ya no está

La causa de fondo está en "Trampa conocida: el reset del formulario", más abajo. Sectores, categorías y adicionales tenían un paso de confirmación ("esta categoría tiene productos activos, ¿desactivar igual?") con un segundo botón de submit. Se sacó: el `<select>` de Estado, al ser un campo controlado, no sobrevive el reset nativo que React aplica a un `<form action={...}>` en cada envío (React nunca sincroniza `defaultSelected` en un `<select>` controlado, a diferencia de `defaultValue` en un `<input>`, que sí sincroniza en cada render) — con dos botones de submit visibles a la vez, confirmar después del primer envío terminaba mandando el valor que el navegador ya había reseteado, no el elegido. El mismo problema existía en zonas y se solucionó ahí primero; en los otros tres se optó por sacar el paso intermedio en vez de parchearlo, mismo criterio que terminó ganando en zonas. Desactivar con hijos activos asignados es hoy directo, sin aviso, en los cuatro.

Si se entiende sectores de punta a punta, los otros cuatro son la misma estructura con más columnas y una relación más.

---

## Trampa conocida: el reset del formulario se come el select, el radio y el checkbox

Esta es la causa de fondo de "Un aviso que hubo y ya no está", y es el mismo tema que ya mordió tres veces de formas distintas: el paso de confirmación de sectores/categorías/adicionales, el de zonas, y el alta de usuario perdiendo el rol y el modo de contraseña después de un error de validación. Las dos primeras veces se esquivó el síntoma. Acá queda la causa y el patrón correcto.

**React pide un `form.reset()` en cada envío de un `<form action={...}>`, antes incluso de correr la acción.** En `react-dom` (19.2.8, `react-dom-client.development.js`, `startHostTransition`):

```js
startTransition(formFiber, queue, pendingState, NotPendingTransition,
  action === null ? noop : function () {
    requestFormReset$1(formFiber);   // siempre, y antes de la acción
    return action(formData);
  });
```

No depende del resultado: salga bien o falle, el reset ya está pedido, y `recursivelyResetForms` lo aplica en el commit. **Y el reset no devuelve los campos "al valor inicial" en abstracto: los devuelve a su atributo HTML por defecto**, que para un campo controlado es el que pintó el servidor en la primera carga (el SSR emite los atributos `checked` y `selected` para campos controlados, y el atributo `checked` *es* `defaultChecked`, igual que `selected` *es* `defaultSelected`).

Lo que decide si un campo sobrevive es si React mantiene ese atributo al día. Y lo hace para unos y no para otros:

| Campo | ¿React sincroniza el atributo por defecto? | Qué pasa en el reset |
| --- | --- | --- |
| `<input>` de texto y `<textarea>` **controlados** | **Sí**, en cada render: `updateInput` hace `null != value ? setDefaultValue(element, type, value) : …` | Vuelven al valor que ya tenían. **El reset es inofensivo** |
| `<input type="radio" \| "checkbox">` **controlado** (`checked=`) | **No**: la línea es `null == checked && null != defaultChecked && (element.defaultChecked = …)`, y la guarda lo excluye | Vuelve al valor del servidor |
| `<input type="radio" \| "checkbox">` **sin controlar** (`defaultChecked=`) | **Sí**, en cada render, por la misma guarda al revés | Vuelve al valor que el estado tiene ahora. **Inofensivo** |
| `<select>` **controlado** (`value=`) | **No**: `updateOptions(el, multiple, value, /* setDefaultSelected */ false)` | Vuelve al valor del servidor |
| `<select>` **sin controlar** (`defaultValue=`) | **Solo al montar**: en el update la llamada está guardada por `!!lastMultiple !== !!multiple`, así que cambiar `defaultValue` después no hace nada | Vuelve al `defaultValue` del montaje |

### El patrón correcto

**Textos y `<textarea>`: nada.** Controlados como siempre. Ya sobreviven.

**Radios y checkboxes: `defaultChecked`, nunca `checked`.** Se mantiene el estado de React y el `onChange` igual; lo único que cambia es la prop. Con eso React reescribe `defaultChecked` en cada render y el reset los devuelve a donde ya estaban. **No hace falta remontar nada.** Vale porque en este proyecto esos campos solo cambian por un clic de la persona: si alguna vez hubiera que moverlos desde código, habría que volver a `checked` y remontar.

**`<select>`: `defaultValue` más un `key` que cambie en cada intento.** Es el único campo donde el remonte es inevitable. El `key` va **sobre el select solo**, no sobre el formulario: remontar los campos de texto les hace perder el foco y la posición del cursor, y no lo necesitan.

El número de intento no hace falta pedírselo a la Server Action: `useActionState` devuelve un objeto de estado nuevo por envío, así que alcanza contar cuántas veces cambió, con el patrón de estado derivado de props.

```tsx
const [intento, setIntento] = useState(0);
const [estadoPrevio, setEstadoPrevio] = useState(estado);
if (estadoPrevio !== estado) {
  setEstadoPrevio(estado);
  setIntento((numero) => numero + 1);
}

<Campo
  as="select"
  key={`rol-${intento}`}
  name="rol"
  defaultValue={estado.valores?.rol ?? rol}
  onChange={(evento) => setRol(evento.target.value)}
/>
```

Para que eso funcione, **la Server Action tiene que devolver en su estado los valores que recibió**, además del error — si no, no hay con qué rearmar el campo. `crearUsuario` ya lo hace (`valores` en todos sus `return` de error) y es lo que hay que copiar en el resto.

### Dónde está aplicado

**En todo el producto.** El patrón arrancó en `/app/usuarios/nuevo` y la normalización del sistema de diseño lo terminó de repartir: hoy los 19 `<select>` del proyecto van por `Campo as="select"`, los 19 con su `key` de intento, y no queda ni uno controlado con `value=`. Los radios y checkboxes que todavía usan `checked=` siguen sin vivir **ninguno adentro de un `<form action={...}>`** — son interruptores de pantalla (el filtro de la vista previa, el "una mesa / varias" del alta, el wake lock de cocina, los adicionales y la modalidad de entrega de la carta del cliente, los adicionales de un ítem del salón, el "entiendo que no se deshace" de cerrar la cuenta y los radios de mesa del QR del mozo), así que no hay reset que los toque. Esa es la excepción escrita en `docs/DISENO.md`, sección 4.6: ahí `checked` es lo correcto, y lo que manda es el estado de React porque quien guarda es un botón que lo lee, no un envío de formulario.

**Desde el paso 11 no queda ningún campo visible escrito a mano.** Todo `<input>`, `<select>` y `<textarea>` del producto sale de `Campo` o de `Opcion`; los únicos nativos que quedan en el árbol son **once `<input type="hidden">`** que llevan un id en su formulario, y que no tienen letra ni se ven. Por eso en ese paso se pudo borrar el andamio de los 16px de `globals.css`, que protegía del zoom de Safari en iOS a los campos que declaraban `text-base`.

Que esto quede cerrado no significa que no pueda volver: **cualquier campo nuevo adentro de un `<form action={...}>` tiene que nacer con este patrón**, y es lo que `Campo` y `Opcion` imponen por API (ver `docs/DISENO.md`, secciones 4.1 y 4.6). La prop se llama `defaultChecked` y no `marcada` justamente para que la decisión se vea en el lugar de uso.

El síntoma, cuando pasa, es peor que una pantalla fea: el estado de React **no** se resetea, así que quedan tres versiones distintas de la verdad — lo que se ve, lo que React cree, y lo que viaja en el `FormData`. En el alta de usuario eso se veía como el radio en "Generarla automáticamente" con el campo de contraseña todavía abierto.

Un `<input type="hidden">` controlado **no** alcanza como arreglo: salva lo que viaja (es un input, React le mantiene el `defaultValue`) pero deja la pantalla mintiendo.

---

## Modelo de acceso

```mermaid
flowchart LR
    Admin["Admin del producto\n(perfiles.es_admin)"] -->|"/admin/comercios/nuevo\ncrea con email real"| Comercio["Comercio + su dueño"]
    Duenio["Dueño\n(entra con email real)"] -->|"/app/usuarios/nuevo\ncrea con nombre de usuario"| Personal["Personal: mostrador / mozo / sector"]
```

- **Admin del producto** (`perfiles.es_admin = true`): no pertenece a ningún comercio. Crea comercios y su dueño desde `/admin/comercios/nuevo` (`src/app/admin/comercios/nuevo/actions.ts`). El dueño se crea con **email real** y contraseña que el admin define.
- **Dueño** (`miembros.rol = 'duenio'`): uno por comercio (índice único parcial en la base). Entra con **email real** — es el titular del servicio, tiene que poder recuperar el acceso por su cuenta. Ve y hace todo en su comercio: carta completa, usuarios, el ABM de mesas (si el plan incluye salón), y a futuro pedidos. Crea a su personal desde `/app/usuarios/nuevo`.
- **Personal** (`mostrador`, `mozo`, `sector`): no tiene email real. Entra con **nombre de usuario** (`perfiles.usuario`, único en todo el sistema — ver `docs/SCHEMA.md`, "Identificación del personal"). Por atrás se le arma un email interno (`usuario@usuarios.local`, `src/lib/usuarios/email-interno.ts`) solo porque Supabase Auth exige un email; ese email nunca se muestra en ninguna pantalla.
  - `mostrador`: abre y cierra la caja (`/app/caja`), atiende los pedidos de la landing (`/app/pedidos`): los acepta o rechaza, los edita antes de aceptarlos, los entrega y los puede cancelar; y marca productos sin stock de cualquier sector (`/app/pedidos/disponibilidad`). Al loguearse cae en la caja si la de hoy no está abierta; si ya está, en los pedidos (si el plan tiene take away).
  - `mozo`: abre y cierra las cuentas de mesa, carga rondas y entrega lo que cocina terminó (`/app/salon`); requiere plan `salon` o `completo`, si no el rol ni se ofrece al crear. No toca la disponibilidad.
  - `sector`: ve y avanza los ítems de los sectores que tiene asignados en `miembro_sectores` (`/app/sector/[id]`, policy `items_sector`) — no todos los sectores del comercio, solo los suyos — y marca sin stock los productos de esos mismos sectores (`/app/sector/[id]/disponibilidad`, función `cambiar_stock_producto`).
- Nadie puede asignarse ni asignar el rol `duenio` desde `/app/usuarios` — la lista de roles ofrecidos (`RolAsignable` en `src/lib/usuarios/validacion.ts`) ni siquiera lo incluye, y la policy `miembros_duenio` lo rechaza en la base aunque se lo fuerce.
- El login (`src/app/(auth)/login/actions.ts`) acepta ambos formatos en el mismo campo: si lo tipeado tiene `@` se usa tal cual como email; si no, se arma el email interno. No hay ambigüedad posible porque el formato de nombre de usuario nunca incluye `@`.

---

## Trampa conocida: Realtime se suscribe como anónimo

Pasó en la pantalla de cocina (`/app/sector/[id]`) y va a volver a pasar en cualquier pantalla con tiempo real (mozo, mostrador) si se abre un canal "a mano".

**Síntoma:** los cambios no aparecen hasta recargar la página. El canal dice `SUBSCRIBED`, no hay ningún error en consola, y al recargar los datos están (porque la página se arma en el servidor, con la sesión del usuario).

**Causa:** con el cliente de navegador de `@supabase/ssr`, `supabase.channel(...).subscribe()` manda el join al servidor sin esperar a que el cliente termine de leer la sesión de las cookies. Si el join sale antes, Realtime registra la suscripción como `anon`. RLS (`*_leer` → `es_miembro()`, que mira `auth.uid()`) no le deja ver ninguna fila a un anónimo, así que Realtime no le manda ningún evento. Cuando el token llega después, la librería solo se lo reenvía a los canales que ya terminaron de suscribirse: si el nuestro estaba a mitad del join, queda anónimo para siempre. Es una carrera de tiempos, así que no siempre falla igual — no sirve de prueba que "a mí me anduvo".

**Regla:** nunca abrir un canal directo. Siempre con `suscribirseConSesion()` de [`src/lib/supabase/realtime.ts`](../src/lib/supabase/realtime.ts), que pide el token antes de armar el canal y devuelve la función de limpieza para el `useEffect` (también maneja el doble montaje de React en desarrollo):

```tsx
useEffect(() => {
  const desuscribirse = suscribirseConSesion((supabase) =>
    supabase
      .channel(`algo-${id}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "...", filter: "..." }, alCambiar)
      .subscribe(),
  );
  return desuscribirse;
}, [id]);
```

**Cómo confirmarlo si vuelve a pasar:** con la pantalla abierta, mirar con qué rol quedó registrada la suscripción (es una consulta de solo lectura):

```bash
npx supabase db query --linked "select entity::text, claims_role::text, claims->>'sub' as usuario from realtime.subscription;"
```

Si `claims_role` es `anon` y `usuario` está vacío, es esto. Tiene que decir `authenticated` con el id del usuario logueado.

---

## Trampa conocida: el valor optimista que se limpia a mano

El síntoma era un parpadeo: en `/app/mesas`, al tocar el interruptor de
"Pedido por QR en la mesa", el bloque entero con el link y el botón de copiar
desaparecía y volvía a aparecer, y el interruptor se veía un instante en su
posición anterior.

La causa no era el render ni la Server Action, sino **el momento en que se
descarta el valor optimista**. El patrón era este:

```tsx
const [optimista, setOptimista] = useState<boolean | null>(null);
const prendido = optimista ?? activo; // `activo` viene por props

iniciarTransicion(async () => {
  const resultado = await cambiarQrMesa(siguiente);
  setOptimista(null); // ← acá
  if (!resultado.ok) setError(resultado.error);
});
```

`setOptimista(null)` corre apenas vuelve la acción, pero **las props nuevas
llegan en un render posterior**: la Server Action hace `revalidatePath` y el
payload del servidor se aplica después. Entre los dos queda al menos una
pasada donde `optimista` ya es `null` y `activo` todavía es el valor viejo,
así que la pantalla muestra el estado anterior por un frame. Si de ese valor
cuelga un `{prendido && …}`, el bloque se desmonta y se vuelve a montar.

**El arreglo es no limpiarlo a mano:**

```tsx
const [prendido, aplicarOptimista] = useOptimistic(
  activo,
  (_actual, siguiente: boolean) => siguiente,
);

iniciarTransicion(async () => {
  aplicarOptimista(siguiente);
  const resultado = await cambiarQrMesa(siguiente);
  if (!resultado.ok) setError(resultado.error);
});
```

`useOptimistic` sostiene el valor **hasta que la transición termina**, y la
revalidación entra en esa misma transición, así que no hay ventana
intermedia. Dos condiciones para que funcione: `aplicarOptimista` tiene que
llamarse **adentro** de la transición, y el valor base tiene que ser el de
las props (no una copia en estado), porque es lo que React usa cuando
descarta el optimista.

**La regla para el resto del proyecto:** cualquier pantalla que muestre un
valor del servidor de forma optimista va con `useOptimistic` y no con un
`useState` que se limpie a mano. Hoy son dos, `interruptor-qr.tsx` y
`components/disponibilidad/lista-disponibilidad.tsx`.

---

## Guía de diagnóstico

Regla general antes de entrar al detalle: **si una consulta a Supabase no tira error pero tampoco trae lo esperado, sospechá primero de RLS**, no de un bug de lógica. Postgres/PostgREST no distinguen "no existe" de "existe pero no tenés permiso" — las dos dan 0 filas, sin aviso.

| Síntoma | Orden en que revisar | Qué descartar primero |
| --- | --- | --- |
| **"No puedo entrar" (login falla)** | 1) ¿El usuario tipeó un nombre de usuario o un email? Si es nombre de usuario, `iniciarSesion()` (`src/app/(auth)/login/actions.ts`) lo traduce a `usuario@usuarios.local` — confirmar que esté bien escrito. 2) Revisar en Supabase Studio → Authentication si existe una cuenta con ese email exacto (real o `@usuarios.local`). 3) El mensaje "Email o contraseña incorrectos" es a propósito genérico (no filtra si el email existe) — no sirve para diferenciar los dos casos, hay que ir directo a Studio. | Que `miembros.activo` sea `false` **no** es la causa: el login solo depende de Auth, no de la membresía. Si loguea bien pero después no ve nada, ese es el siguiente síntoma, no éste. |
| **"Me rebota a /app" (esperaba /admin u otra sección)** | 1) Si esperaba `/admin`: revisar `perfiles.es_admin` para ese usuario — `admin/layout.tsx` redirige a `/app` si es `false`. 2) Si esperaba una sección de `/app/carta` o `/app/usuarios` y termina en el home de `/app`: esas rutas exigen `contexto.rol === "duenio"` (ver cada `page.tsx`) — revisar `miembros.rol` para esa persona en ese comercio. 3) Si el rebote pasa apenas entra a `/app` (nunca llega a ver el menú): `contexto.tipo` es `"sin_membresia"` o `"suspendido"` (`src/lib/comercio/contexto.ts`) — revisar si tiene una fila `activo = true` en `miembros` para algún comercio, o si `comercios.estado = 'suspendido'`. | Que el link no aparezca en el menú (`menu.tsx`) es un síntoma distinto (ver más abajo) — acá el problema es que la URL puesta a mano igual rebota. |
| **"No veo un producto en la carta"** | 1) `productos.activo` y, sobre todo, `categorias.activo` de su categoría — un producto activo bajo una categoría inactiva no aparece (mismo filtro que usa `carta_publica`, ver la migración). 2) `productos.sin_stock` no lo saca de la lista de la landing, solo lo grisea y bloquea el pedido (en la carta del mozo sí desaparece) — si "no lo ve" significa "no lo puede pedir", es esto. Lo marcan la cocina y el mostrador desde "Disponibilidad", y se reactiva todo al cerrar la caja. 3) Confirmar que se está mirando el comercio correcto: todo en `/app/carta` está scoped por `comercio_id`. 4) Si es el listado interno del dueño (`/app/carta/productos`): revisar el filtro de categoría activo (query param `?categoria=`) en la barra de "pastillas" — puede estar filtrando a otra categoría. | No confundir el listado interno (`/app/carta/productos`, muestra todo, activo o no) con la vista previa (`vista-previa.tsx`, simula lo que ve el cliente) — tienen criterios de visibilidad distintos a propósito. |
| **"Un cambio en la base no se refleja"** | 1) ¿Es un cambio de **dato** (una fila) o de **esquema** (columna/función/policy)? 2) Si es un dato: cada Server Action llama a `revalidatePath(...)` después de escribir — si el cambio se hizo por fuera de una Server Action (por ejemplo, editando la fila a mano en Supabase Studio), Next no se entera hasta que algo dispare esa ruta de nuevo. Un hard refresh del navegador no alcanza: el caché es del lado del servidor (Server Component), no del browser. 3) Si es de esquema: confirmar que la migración realmente se aplicó con `npx supabase db push` — revisar que el archivo esperado esté en `supabase/migrations/` y no haya quedado sin correr. 4) Si se agregó una columna o función nueva en la base: revisar `src/types/database.ts` — es un archivo escrito a mano, nada avisa si queda desactualizado; TypeScript no se queja porque el tipo simplemente no incluye el campo nuevo. | Que el build (`next build`) haya salido bien no confirma que la migración se corrió — son dos sistemas independientes (Next no sabe nada del estado de la base). |
| **"El menú no muestra una sección"** | 1) `menu.tsx` (`src/app/app/menu.tsx`) solo pinta lo que le pasa `construirSecciones()` en `app/layout.tsx` — revisar esa función: filtra por `rol` y por `plan` (ej. "Mesas" solo si el plan es `salon`/`completo` **y** el rol es `duenio` o `mozo`). 2) Si es una sección de sector (`/app/sector/[id]`): revisar `miembro_sectores` — un rol `sector` sin sectores asignados no tiene ningún link de sector. 3) Confirmar `miembros.rol` para esa persona en ese comercio. | Que la sección "no esté" en el menú no significa que la ruta esté rota — puede estar perfectamente accesible tipeando la URL a mano y solo faltar el link (revisar el síntoma de arriba, "me rebota", para saber si además está bloqueada). |
| **"Una pantalla en tiempo real no se actualiza sola"** | 1) Con la pantalla abierta, revisar `realtime.subscription` (consulta en la sección "Trampa conocida: Realtime se suscribe como anónimo"): si figura `anon`, el canal se abrió sin pasar por `suscribirseConSesion()`. 2) Confirmar que la tabla esté en la publicación: `select tablename from pg_publication_tables where pubname = 'supabase_realtime';`. 3) Confirmar que la policy de lectura de esa tabla deja ver las filas al rol que mira la pantalla — Realtime aplica RLS igual que una consulta. | Que el canal diga `SUBSCRIBED` no prueba nada: también lo dice cuando está suscripto como anónimo y no va a recibir ningún evento. |
| **"La landing o el seguimiento dicen 'no disponible' / 'no encontramos este pedido'"** | 1) Landing: `comercios.estado` tiene que ser `activo` y el plan `take_away` o `completo` (con `salon` muestra "no toma pedidos online"). 2) Seguimiento: el código tiene que estar completo (es un uuid, se corta fácil al copiar), el slug tiene que ser el del mismo comercio, y el link no tiene que haber vencido: anda mientras el pedido está en curso y hasta 2 horas después de entregado o cancelado, con un tope de 24 horas desde que se hizo (los dos plazos están en `plazos_seguimiento`, en la base). 3) Landing que dice "no toma pedidos online" con plan `take_away`/`completo`: falta `comercios.whatsapp`. | No es un problema de sesión: estas pantallas no la usan para nada (cliente público, siempre `anon`). |
| **"Una consulta devuelve vacío sin error"** | 1) Confirmar que el `id`/`comercio_id` que se está pidiendo es realmente el de la sesión actual (`contexto.comercio.id`), no uno copiado de otro lado. 2) Revisar qué policy aplica a esa tabla (`<tabla>_leer`, `<tabla>_duenio`, `<tabla>_admin` en `supabase/migrations/20260920144125_remote_schema.sql`) y si `tiene_rol()`/`es_miembro()`/`es_admin()` daría `true` para esa sesión concreta. 3) Revisar `miembros.activo`: `tiene_rol()` exige `m.activo = true` — una membresía desactivada pierde acceso a **todo** vía RLS aunque las filas sigan existiendo. 4) Revisar si el código usó `.single()` en vez de `.maybeSingle()` — `.single()` sí tira error si no hay filas, así que "vacío sin error" a veces es señal de que se usó `.maybeSingle()` justo donde no correspondía (esconde un caso que debería haber sido un error visible). | No asumir que es un bug de la query antes de mirar RLS — es, con diferencia, la causa más común de este síntoma en este proyecto. |

---

## Notas de estado (para no asumir de más)

Repaso hecho con el equipo (2026-09-20): de los puntos que siguen, el cliente de navegador sin usar y las pantallas públicas/de sector son simplemente trabajo que todavía no llegó (no hace falta "arreglarlos"), y el ABM de comercios se deja con su estructura propia a propósito — ya está auditado dos veces y uniformarlo solo por consistencia es tocar código que funciona sin necesidad.

- No hay suite de tests en el proyecto todavía. Verificar cambios corriendo `npx tsc --noEmit`, `npx eslint src --max-warnings=0` y `npx next build`, y probando a mano en el browser.
- `src/lib/supabase/client.ts` (cliente de navegador) ya está en uso, solo para Realtime y siempre a través de `src/lib/supabase/realtime.ts`. Lo usan la pantalla de cocina (`/app/sector/[id]/pantalla-sector.tsx`, suscripta a los `pedido_items` de su sector y a los `pedidos` del comercio, para enterarse de que el mostrador aceptó o canceló uno), las dos del mozo (`/app/salon/actualizar-en-vivo.tsx`, suscriptas a `pedido_items`, `cuentas` y `cajas`), la del mostrador (`/app/pedidos/pantalla-mostrador.tsx`, suscripta a `pedidos`, `pedido_items` y `cajas` del comercio) la de la caja (`/app/caja/pantalla-caja.tsx`, suscripta a `cajas`, `pedidos` y `cuentas`) y las de disponibilidad (`src/components/disponibilidad/disponibilidad-en-vivo.tsx`, suscriptas a `productos`, `categorias` y `sectores`, y a los pedidos nuevos para avisar).
- `src/app/layout.tsx` (shell HTML, fuentes) ya tiene `lang="es"`, pero el título por defecto sigue siendo "Create Next App" (las pantallas públicas ponen el suyo). `src/app/globals.css` ya no tiene el modo oscuro de la plantilla: la app es solo clara. `src/app/page.tsx` redirige según quién sos.
- El circuito interno del salón está completo: abrir una cuenta, cargar rondas, marcar entregado lo que cocina terminó y cerrar la mesa (`/app/salon`), con la cocina viendo y avanzando los ítems en tiempo real (`/app/sector/[id]`).
- El circuito de take away también está completo: la landing (`/{slug}`) toma pedidos que nacen `pendiente_confirmar`; el mostrador (`/app/pedidos`) los acepta — ahí se convierten en comanda y cocina los ve igual que una ronda de salón —, y los entrega cuando cocina termina. Un solo flujo de cocina, dos puertas de entrada.
- La caja (`/app/caja`) marca la jornada: sin caja abierta no entran pedidos de ningún canal ni se abren mesas (lo impone la base, las pantallas solo lo avisan). El resumen de cierre es gestión interna, no un cierre fiscal.
- Pendiente a propósito (fuera de esta versión): motivo de rechazo, paso "salió" para envíos, aviso sonoro, auto-cancelación de pedidos olvidados, el rol mostrador en plan salón, y cerrar los permisos generales de `pedidos`/`pedido_items` por acción (hoy la regla "el mozo no acepta" la imponen las funciones y la pantalla, pero la policy de la tabla todavía le deja escribir).
- `src/app/admin/comercios/nuevo/page.tsx` se deja con su estructura propia (sin `formulario.tsx` separado) a propósito, no por descuido — ver "Convención de nombres" más arriba.
