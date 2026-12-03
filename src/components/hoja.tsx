"use client";

import { useEffect, useId, useRef, type ReactNode } from "react";

import { Boton } from "./boton";
import { IconoCruz } from "./iconos";

/**
 * La hoja del sistema de diseño (docs/DISENO.md, 4.4).
 *
 * Reemplaza los 10 lugares que abrían una capa encima de la pantalla con 7
 * cadenas distintas, dos patrones de fondo y `z-50` / `z-60` sin regla
 * escrita. Ahora la capa es un token (`--z-hoja`) y el fondo es `--color-velo`
 * en las tres densidades.
 *
 * **Es el único de los cinco componentes con `"use client"`**, y no por
 * estilo: necesita el DOM para cerrar con Escape, para atrapar el foco y
 * para devolverlo a donde estaba.
 *
 * Se monta cuando está abierta y se desmonta cuando se cierra —
 * `{abierto && <Hoja …/>}`— en vez de llevar una prop `abierta`. Así el
 * trabajo de montaje (bloquear el scroll, guardar el foco) y el de
 * desmontaje (devolverlo) son el efecto y su propia limpieza, sin una rama
 * que decida si corresponde.
 */

type Densidad = "cliente" | "operativa" | "interna";

/**
 * **El ancho decide si ocupa todo, no la densidad.** A pantalla completa en
 * anchos de celular, donde una tarjeta centrada con velo alrededor
 * desperdicia la mitad de la pantalla; tarjeta centrada de `sm` para
 * arriba, en las tres densidades.
 *
 * La regla vieja ataba el "pantalla completa" a cliente y operativa, y eso
 * se rompía en el primer monitor: la confirmación de cerrar caja tapaba la
 * pantalla entera, con el contenido apretado arriba y los dos botones
 * estirados a lo ancho. La densidad no sabe en qué pantalla está.
 *
 * Lo que sí cambia por densidad es el **tamaño del contenido**: el título,
 * el ancho del borde, el separador del encabezado y hasta dónde puede
 * crecer la tarjeta — cliente tiene la letra más grande, así que necesita
 * algo más de ancho para que un título de display no corte en tres líneas.
 */
const DENSIDAD: Record<
  Densidad,
  {
    tarjeta: string;
    titulo: string;
    borde: string;
    separador: string;
    separadorPie: string;
  }
> = {
  cliente: {
    tarjeta: "sm:max-w-xl",
    titulo: "font-display text-display-sm uppercase",
    borde: "borde-cliente border-tinta",
    separador: "borde-b-cliente border-tinta",
    separadorPie: "borde-t-cliente border-tinta",
  },
  operativa: {
    tarjeta: "sm:max-w-lg",
    titulo: "font-display text-xl uppercase",
    borde: "borde-operativa border-tinta",
    separador: "borde-b-operativa border-tinta",
    separadorPie: "borde-t-operativa border-tinta",
  },
  interna: {
    // El único radio que vuelve al cerrar la pantalla completa: en celular
    // la hoja llega a los cuatro bordes y ahí el canto es recto igual.
    tarjeta: "sm:max-w-lg sm:rounded-interna",
    titulo: "text-lg font-extrabold",
    borde: "borde-interna border-borde-suave",
    separador: "borde-b-interna border-borde-suave",
    separadorPie: "borde-t-interna border-borde-suave",
  },
};

/**
 * Las hojas abiertas, de la de más abajo a la de más arriba.
 *
 * **Hace falta porque se apilan.** En la landing del cliente, la
 * confirmación del pedido se abre encima de la hoja del pedido: dos hojas
 * montadas a la vez. Sin esto, las dos escuchan Escape y una sola tecla
 * cierra las dos — el cliente perdía la revisión **y** el pedido armado.
 * Con la pila, Escape y el foco atrapado son solo de la última.
 *
 * Un array a nivel de módulo y no un contexto: una hoja no necesita saber
 * quién la contiene, solo si es la de arriba, y el orden de montaje de React
 * ya es el orden de apilado.
 */
const PILA: symbol[] = [];

/**
 * El `overflow` que el `<body>` tenía antes de que se abriera la **primera**
 * hoja. `null` mientras no hay ninguna abierta.
 *
 * **El bloqueo del fondo lo lleva la pila y no cada hoja**, igual que
 * Escape. Antes cada una guardaba el valor que encontraba al montarse y lo
 * restauraba al desmontarse, y eso falla en cuanto hay **dos escritores**:
 * el segundo guarda como "valor anterior" el candado que puso el primero, y
 * al restaurarlo vuelve a trabar la página. Pasó en producción — las dos
 * pantallas del cliente tenían su propio bloqueo, de antes del sistema de
 * diseño, y la carta quedaba sin scroll después de agregar un producto.
 *
 * Con el contador no importa quién corre primero ni cuántas hojas se
 * apilen: se bloquea cuando entra la primera y se libera cuando sale la
 * última, y el valor original se guarda una sola vez.
 */
let overflowOriginal: string | null = null;

/** Se llama con la hoja ya anotada en la pila. */
function bloquearFondo(): void {
  if (PILA.length !== 1) return;
  overflowOriginal = document.body.style.overflow;
  document.body.style.overflow = "hidden";
}

/**
 * Se llama con la hoja ya sacada de la pila.
 *
 * Se restaura el valor original en vez de poner `""` a secas: si alguna
 * pantalla llega con su propio `overflow` puesto, no se lo pisamos.
 *
 * **No se toca la posición del scroll**, ni al bloquear ni al liberar.
 * `overflow: hidden` sobre el `<body>` impide desplazarse pero no mueve el
 * viewport, así que al cerrar la hoja la carta queda exactamente donde
 * estaba. Es el motivo por el que esto no usa `position: fixed` + guardar y
 * reponer `scrollY`, que es el truco habitual para iOS: ese sí salta: en
 * cuanto el cuerpo pasa a `fixed` el viewport se va arriba, y reponerlo
 * después se ve como un salto.
 */
function liberarFondo(): void {
  if (PILA.length !== 0) return;
  document.body.style.overflow = overflowOriginal ?? "";
  overflowOriginal = null;
}

/** Lo que puede recibir foco adentro de la hoja. */
const FOCUSABLES = [
  "a[href]",
  "button:not([disabled])",
  "input:not([disabled])",
  "select:not([disabled])",
  "textarea:not([disabled])",
  '[tabindex]:not([tabindex="-1"])',
].join(",");

export function Hoja({
  densidad,
  titulo,
  onCerrar,
  etiquetaCerrar = "Cerrar",
  children,
  pie,
  className,
}: {
  densidad: Densidad;
  titulo: string;
  onCerrar: () => void;
  /** El `aria-label` del botón de cerrar. */
  etiquetaCerrar?: string;
  children: ReactNode;
  /**
   * La acción principal, fija abajo de la hoja — no entra al scroll del
   * contenido, igual que el encabezado no entra.
   *
   * **Es una prop y no algo que el contenido resuelva solo**, y la razón es
   * que las cuatro hojas del salón lo hacían con `fixed inset-x-0 bottom-0`:
   * eso funcionaba cuando la hoja tapaba la pantalla entera, pero con la
   * tarjeta centrada de `sm` para arriba (sección 4.4) el botón se escapa
   * de la tarjeta y queda pegado al borde del monitor. Acá va dentro de la
   * columna flex, así que se queda en la tarjeta en los dos tamaños.
   */
  pie?: ReactNode;
  className?: string;
}) {
  const d = DENSIDAD[densidad];
  const idTitulo = useId();
  const refTarjeta = useRef<HTMLDivElement>(null);
  const refCerrar = useRef<HTMLButtonElement>(null);

  // Una sola referencia a `onCerrar` para que el efecto de abajo no se
  // vuelva a armar en cada render por una función nueva. Sin esto hay que
  // elegir entre pedirle a cada pantalla que memorice su handler, o volver a
  // guardar el foco previo y re-enfocar el botón de cerrar en cada render.
  //
  // La sincronización va en su propio efecto y no en el render: escribir un
  // ref mientras se renderiza es lo que marca `react-hooks/refs`, y con
  // razón. El valor inicial ya lo pone `useRef`, así que el primer montaje
  // sale correcto sin esperar este efecto.
  const refCerrarFn = useRef(onCerrar);
  useEffect(() => {
    refCerrarFn.current = onCerrar;
  }, [onCerrar]);

  // La identidad de esta hoja dentro de la pila. `useRef` y no una
  // constante del render: tiene que sobrevivir a los re-renders, porque es
  // con lo que el efecto se saca de la pila al desmontarse.
  const simbolo = useRef<symbol>(undefined);
  simbolo.current ??= Symbol("hoja");

  useEffect(() => {
    const yo = simbolo.current;
    PILA.push(yo!);
    bloquearFondo();

    // Quién tenía el foco antes de abrir, para devolverlo al cerrar: si no,
    // el foco cae al principio del documento y quien navega con teclado
    // pierde el lugar.
    const focoPrevio = document.activeElement;

    refCerrar.current?.focus();

    function alTeclear(evento: KeyboardEvent) {
      // Solo la hoja de más arriba responde: con dos apiladas, las dos
      // tienen su listener puesto.
      if (PILA[PILA.length - 1] !== yo) return;

      if (evento.key === "Escape") {
        evento.preventDefault();
        refCerrarFn.current();
        return;
      }

      if (evento.key !== "Tab") return;

      // Foco atrapado: el Tab circula entre el primero y el último elemento
      // enfocable de la tarjeta, sin salir a la pantalla de atrás.
      const tarjeta = refTarjeta.current;
      if (!tarjeta) return;
      const enfocables = Array.from(
        tarjeta.querySelectorAll<HTMLElement>(FOCUSABLES),
      );
      if (enfocables.length === 0) return;

      const primero = enfocables[0];
      const ultimo = enfocables[enfocables.length - 1];
      const activo = document.activeElement;

      if (evento.shiftKey && activo === primero) {
        evento.preventDefault();
        ultimo.focus();
      } else if (!evento.shiftKey && activo === ultimo) {
        evento.preventDefault();
        primero.focus();
      }
    }

    document.addEventListener("keydown", alTeclear);

    return () => {
      const indice = PILA.indexOf(yo!);
      if (indice !== -1) PILA.splice(indice, 1);
      liberarFondo();
      document.removeEventListener("keydown", alTeclear);
      if (focoPrevio instanceof HTMLElement) {
        focoPrevio.focus();
      }
    };
  }, []);

  return (
    <div
      // El velo. `onClick` con la comparación de `target` y `currentTarget`
      // en vez de un `stopPropagation` en la tarjeta: así un clic que empieza
      // adentro y termina afuera (arrastrar para seleccionar texto) no cierra
      // la hoja por accidente.
      onClick={(evento) => {
        if (evento.target === evento.currentTarget) onCerrar();
      }}
      // Debajo de `sm` no hay `items-*`, así que el `stretch` por defecto
      // hace que la tarjeta llene la altura: no queda velo alrededor y el
      // clic afuera no existe, que es lo correcto ahí. De `sm` para arriba
      // el `p-4` deja un marco de velo clickeable alrededor de la tarjeta,
      // que es lo que hace que "cerrar haciendo clic afuera" tenga un afuera.
      className="fixed z-hoja inset-0 flex justify-center bg-velo sm:items-center sm:p-4"
    >
      <div
        ref={refTarjeta}
        role="dialog"
        aria-modal="true"
        aria-labelledby={idTitulo}
        className={`flex h-full w-full flex-col overflow-hidden rounded-chapa bg-papel sm:h-auto sm:max-h-full ${d.tarjeta} ${d.borde} ${className ?? ""}`}
      >
        <div
          className={`flex shrink-0 items-start justify-between gap-4 px-4 py-3 ${d.separador}`}
        >
          <h2 id={idTitulo} className={d.titulo}>
            {titulo}
          </h2>
          {/* Era un `<button>` a mano con un `✕` de texto. Pasa a `Boton`
              con el icono del juego compartido, y con eso gana dos cosas que
              no tenía: el alto mínimo de la densidad —el `px-2 py-1` de
              antes daba 32px de alto, por debajo de los 52 que la regla 5
              le pide a un blanco de dedo en operativa— y el `aria-label`
              garantizado por el tipo, en vez de por acordarse.

              `ref` llega al `<button>` por `soloNativas`: en React 19 es
              una prop común de un componente de función, así que el foco
              que la hoja le pone al abrirse sigue funcionando igual. */}
          <Boton
            ref={refCerrar}
            densidad={densidad}
            variante="texto"
            type="button"
            onClick={onCerrar}
            icono={<IconoCruz densidad={densidad} />}
            aria-label={etiquetaCerrar}
            className="px-2"
          />
        </div>

        {/* El contenido tiene su propio scroll: el encabezado queda fijo
            arriba, que es lo que hace que una hoja larga siga teniendo a
            mano el botón de cerrar. */}
        <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4">
          {children}
        </div>

        {pie && (
          // El separador del pie va escrito entero en la tabla de arriba y
          // no derivado del de abajo: una clase armada con un `replace`
          // —o con un template— no la detecta Tailwind, así que
          // `borde-t-operativa` nunca se habría generado.
          // `pb-[max(...)]` con el área segura: en un iPhone con barra de
          // gestos, la franja de abajo de la pantalla no es tocable, y un
          // botón pegado al borde queda medio tapado. Pasa en las tres
          // densidades —el mozo y el del mostrador también usan celular—,
          // así que va acá y no en cada pantalla, que es donde estaba
          // escrito en las cuatro hojas a mano del cliente.
          //
          // El `max()` conserva el `py-3` como piso: en una pantalla sin
          // barra de gestos el inset es 0 y el pie tiene que seguir
          // separado del borde.
          <div
            className={`shrink-0 px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] ${d.separadorPie}`}
          >
            {pie}
          </div>
        )}
      </div>
    </div>
  );
}
