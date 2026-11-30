import { notFound, redirect } from "next/navigation";

import { Solapa } from "@/components/solapa";
import { DisponibilidadEnVivo } from "@/components/disponibilidad/disponibilidad-en-vivo";
import { ListaDisponibilidad } from "@/components/disponibilidad/lista-disponibilidad";
import { obtenerContextoComercio } from "@/lib/comercio/contexto";
import { obtenerDisponibilidad } from "@/lib/disponibilidad/disponibilidad";
import { crearClienteServidor } from "@/lib/supabase/server";

/**
 * Disponibilidad de un sector: los productos que prepara (sector
 * efectivo), cada uno con su interruptor de "sin stock". Es la tercera
 * solapa de la pantalla del sector: cuando se acaba algo, quien se entera
 * primero es la cocina, y marcarlo acá lo saca de la carta enseguida.
 * Nada más: precios, nombres, categorías y el `activo` son del dueño.
 *
 * Acceso: el mismo que la pantalla del sector (dueño, o rol `sector` con
 * este sector asignado). La Server Action y la función de la base lo
 * vuelven a validar por su cuenta.
 *
 * **Es la única pantalla del paso 10 que no recibió iconos**, y no es un
 * olvido: la tabla de la sección 2 dice "sí en mozo y mostrador, no en
 * cocina y barra". Esta se lee de pie, de reojo, a un metro, muchas veces
 * con las manos ocupadas, y ahí la palabra grande gana a cualquier icono
 * porque no hay que interpretarla.
 */
export default async function PaginaDisponibilidadSector({
  params,
}: PageProps<"/app/sector/[id]/disponibilidad">) {
  const { id } = await params;

  const contexto = await obtenerContextoComercio();
  if (contexto.tipo !== "activo") {
    redirect("/app");
  }

  const esDuenio = contexto.rol === "duenio";
  const tieneSectorAsignado =
    contexto.rol === "sector" &&
    contexto.sectoresAsignados.some((sector) => sector.id === id);
  if (!esDuenio && !tieneSectorAsignado) {
    redirect("/app");
  }

  const supabase = await crearClienteServidor();
  const { data: sector } = await supabase
    .from("sectores")
    .select("id, nombre, activo")
    .eq("id", id)
    .eq("comercio_id", contexto.comercio.id)
    .maybeSingle();

  if (!sector) {
    notFound();
  }

  const sectores = await obtenerDisponibilidad(contexto.comercio, sector.id);
  const base = `/app/sector/${sector.id}`;

  return (
    <div className="space-y-4 pb-8">
      <h1 className="font-display text-display-sm uppercase">
        {sector.nombre}
      </h1>

      {/* Mismas solapas que la pantalla del sector: las dos primeras
          vuelven a ella, y la tercera es ésta — un `<span>` con
          `aria-current="page"`, no un link a donde ya estás. Las tres
          salen de `Solapa`, que es lo que antes eran tres cadenas
          repetidas acá a mano. */}
      <nav aria-label="Secciones del sector" className="flex flex-wrap gap-2">
        <Solapa densidad="operativa" href={base}>
          En cocina
        </Solapa>
        <Solapa densidad="operativa" href={`${base}?solapa=listos`}>
          Listos
        </Solapa>
        <Solapa densidad="operativa" elegida>
          Disponibilidad
        </Solapa>
      </nav>

      <DisponibilidadEnVivo
        comercioId={contexto.comercio.id}
        sectorId={sector.id}
        hrefPedidos={base}
      />

      <ListaDisponibilidad
        sectores={sectores}
        mostrarSectores={false}
        vacio={
          sector.activo
            ? "Este sector no tiene productos en la carta."
            : "Este sector está inactivo: sus productos no están en la carta."
        }
      />
    </div>
  );
}
