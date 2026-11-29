import Link from "next/link";
import { redirect } from "next/navigation";

import { DisponibilidadEnVivo } from "@/components/disponibilidad/disponibilidad-en-vivo";
import { ListaDisponibilidad } from "@/components/disponibilidad/lista-disponibilidad";
import { obtenerContextoComercio } from "@/lib/comercio/contexto";
import { planPermiteTakeAway } from "@/lib/comercios/validacion";
import { obtenerDisponibilidad } from "@/lib/disponibilidad/disponibilidad";

// La solapa de la operativa: la misma cadena que /app/pedidos y que la
// pantalla de sector. No es un `Boton` porque en operativa la sombra dura es
// exclusiva del botón primario, y `Boton` la ata al color: una solapa
// elegida usa el color del primario para decir "estás acá", no para decir
// "esta es la acción". Está anotado en la sección 10 del doc.
const SOLAPA =
  "flex flex-1 items-center justify-center whitespace-nowrap rounded-chapa borde-operativa border-tinta px-6 py-3 min-h-[var(--alto-operativa)] font-bold uppercase";
const SOLAPA_ELEGIDA = "bg-esmalte text-esmalte-texto";
const SOLAPA_SUELTA = "bg-papel text-tinta active:bg-crema";

// Las solapas de pedidos, como links de vuelta a /app/pedidos.
const SOLAPAS_PEDIDOS = [
  { pestana: "nuevo", etiqueta: "Nuevos" },
  { pestana: "en_cocina", etiqueta: "En cocina" },
  { pestana: "listo", etiqueta: "Listos para entregar" },
] as const;

/**
 * Disponibilidad desde el mostrador: lo mismo que la solapa de cada sector,
 * pero de todos los sectores, con lo que está sin stock arriba de todo
 * para reactivarlo apenas reponen. Marcar y listo, sin confirmaciones.
 *
 * Acceso: el mismo que /app/pedidos (dueño o mostrador, plan con take
 * away). Sin redirigir por el plan, por la misma razón que allá (/app
 * manda al mostrador a los pedidos solo si el plan lo tiene).
 */
export default async function PaginaDisponibilidadMostrador() {
  const contexto = await obtenerContextoComercio();
  if (contexto.tipo !== "activo") {
    redirect("/app");
  }
  if (contexto.rol !== "duenio" && contexto.rol !== "mostrador") {
    redirect("/app");
  }

  if (!planPermiteTakeAway(contexto.comercio.plan)) {
    return (
      <div className="space-y-1">
        <h1 className="font-display text-display-sm uppercase">
          Disponibilidad
        </h1>
        <p className="text-base font-bold text-tinta-suave">
          El plan de este comercio no incluye pedidos online.
        </p>
      </div>
    );
  }

  const sectores = await obtenerDisponibilidad(contexto.comercio);

  return (
    <div className="space-y-5 pb-8">
      <div>
        <h1 className="font-display text-display-sm uppercase">
          Pedidos online
        </h1>
        <p className="text-sm text-tinta-suave">
          Qué hay y qué se acabó, en todos los sectores.
        </p>
      </div>

      <nav
        aria-label="Secciones del mostrador"
        className="flex gap-2 overflow-x-auto"
      >
        {SOLAPAS_PEDIDOS.map((solapa) => (
          <Link
            key={solapa.pestana}
            href={`/app/pedidos?pestana=${solapa.pestana}`}
            className={`${SOLAPA} ${SOLAPA_SUELTA}`}
          >
            {solapa.etiqueta}
          </Link>
        ))}
        <span aria-current="page" className={`${SOLAPA} ${SOLAPA_ELEGIDA}`}>
          Disponibilidad
        </span>
      </nav>

      <DisponibilidadEnVivo
        comercioId={contexto.comercio.id}
        sectorId={null}
        hrefPedidos="/app/pedidos"
      />

      <ListaDisponibilidad
        sectores={sectores}
        mostrarSectores
        vacio="La carta no tiene productos todavía."
      />
    </div>
  );
}
