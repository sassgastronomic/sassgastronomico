/**
 * Tipos TypeScript derivados de `supabase/migrations/`.
 * Ver docs/SCHEMA.md para el detalle de cada tabla y las reglas de negocio.
 *
 * La forma de cada tabla (`Row` / `Insert` / `Update` / `Relationships`) y
 * la clave `Views` (vacía: no se usan todavía) siguen la convención de
 * `supabase gen types typescript`, que es lo que espera el genérico
 * `Database` de `@supabase/supabase-js`. `Functions` solo tiene tipadas
 * las que se llaman desde la app — agregar las demás cuando haga falta
 * usarlas.
 *
 * Mantener este archivo a mano con el esquema: si se agrega una tabla,
 * columna o función en `supabase/migrations/`, reflejarla acá.
 */

// ---------------------------------------------------------------------
// Enums
// ---------------------------------------------------------------------

export type PlanComercio = "take_away" | "salon" | "completo";
export type EstadoComercio = "activo" | "suspendido";
// El enum `rol_miembro` en Postgres todavía tiene 'cocina' y 'barra' (no se
// pueden sacar valores de un enum sin recrear el tipo), pero ya no se usan:
// los reemplazó 'sector' + la tabla `miembro_sectores` (qué sector concreto
// ve cada miembro). Se excluyen acá a propósito para no tener que sostener
// ramas muertas en cada `Record<RolMiembro, _>` de la app.
export type RolMiembro = "duenio" | "mostrador" | "mozo" | "sector";
export type EstadoCuenta = "abierta" | "cerrada";
export type EstadoCaja = "abierta" | "cerrada";
export type OrigenPedido = "landing" | "mozo" | "qr_mesa" | "mostrador";
export type EstadoPedido =
  | "pendiente_confirmar"
  | "confirmado"
  | "entregado"
  | "cancelado";
export type ModalidadPedido = "retiro" | "envio";
export type EstadoItem = "pendiente" | "en_preparacion" | "listo" | "entregado";

// ---------------------------------------------------------------------
// Funciones (RPC)
// ---------------------------------------------------------------------

/**
 * Lo que devuelve `carta_publica(p_slug)`: la carta activa de un comercio,
 * lista para mostrarle al cliente (landing, QR de mesa) o para armar una
 * vista previa fiel en el panel. `null` si el slug no existe o el
 * comercio está suspendido (la función solo mira `estado = 'activo'`).
 *
 * Ojo: esta función deja afuera las categorías y productos inactivos (su
 * SQL los filtra) y no incluye el sector de cada categoría — para una
 * vista que necesite mostrar también eso, hace falta completarla con
 * consultas propias (ver src/app/app/carta/page.tsx).
 */
/**
 * Lo que devuelve `estado_landing(p_slug)`. `tomando_pedidos` dice lo
 * mismo que `carta_publica` en `comercio.tomando_pedidos`; `sin_stock` son
 * los ids de los productos activos marcados sin stock.
 */
export type EstadoLandingResultado = {
  tomando_pedidos: boolean;
  sin_stock: string[];
};

export type CartaPublicaResultado = {
  // Sin el id del comercio a propósito: la función es pública y la carta no
  // lo necesita.
  comercio: {
    nombre: string;
    plan: PlanComercio;
    whatsapp: string | null;
    // Si el local toma pedidos por QR de mesa. Lo usa /{slug}/mesa para
    // mostrar una pantalla clara en vez de dejar armar un pedido que
    // `crear_borrador_qr` después va a rechazar. La landing de take away
    // lo ignora.
    qr_mesa_activo: boolean;
    // Si hay caja abierta. Con la caja cerrada la landing muestra la carta
    // pero no deja pedir (y crear_pedido_landing lo rechaza igual).
    tomando_pedidos: boolean;
  };
  categorias: {
    id: string;
    nombre: string;
    productos: {
      id: string;
      nombre: string;
      descripcion: string | null;
      precio: number;
      imagen_url: string | null;
      sin_stock: boolean;
      adicionales: { id: string; nombre: string; precio_extra: number }[];
    }[];
  }[];
};

// Un ítem tal como lo manda /app/salon/[id] a `crear_pedido_mozo` — no es
// la forma de `pedido_items` (eso lo arma la función adentro, con las
// copias de nombre/precio/sector).
export type ItemPedidoMozo = {
  producto_id: string;
  cantidad: number;
  nota: string;
  adicionales: string[];
};

// La landing manda los ítems con la misma forma.
export type ItemPedidoLanding = ItemPedidoMozo;

// Un ítem tal como quedó guardado en un pedido: las copias de nombre,
// categoría y precio (regla de oro #3), no lo que mandó el navegador.
export type ItemPedidoGuardado = {
  nombre: string;
  categoria_nombre: string | null;
  precio_unitario: number;
  cantidad: number;
  nota: string | null;
  adicionales: { nombre: string; precio_extra: number }[];
};

/**
 * Lo que devuelve `seguimiento_pedido(p_slug, p_codigo)`: lo justo para
 * que el cliente vea cómo va su pedido de la landing (sin su teléfono ni
 * ids internos). `null` si el código no existe, es de otro comercio, el
 * comercio está suspendido o el pedido tiene más de 24 horas.
 */
export type SeguimientoPedidoResultado = {
  comercio: { nombre: string; whatsapp: string | null; zona_horaria: string };
  numero: number;
  estado: EstadoPedido;
  modalidad: ModalidadPedido;
  cliente_nombre: string;
  direccion: string | null;
  nota: string | null;
  creado_en: string;
  items: (ItemPedidoGuardado & { estado: EstadoItem })[];
};

/**
 * Una línea del borrador del QR de mesa, ya resuelta por
 * `leer_borrador_qr` para la pantalla del mozo: el borrador guarda ids
 * pelados, esto trae nombre, categoría y precio.
 *
 * Ojo con la diferencia entre los dos campos de disponibilidad, porque la
 * pantalla las trata distinto:
 *
 * - `disponible: false` **bloquea** la carga: `crear_ronda_en_cuenta` es
 *   todo o nada, así que una sola línea en false hace fallar la ronda
 *   entera.
 * - `adicionales_caidos > 0` **no** bloquea nada: son agregados que el
 *   cliente eligió y hoy ya no aplican; la conversión los filtra y carga
 *   la línea sin ellos. Solo hay que avisarle al mozo.
 *
 * `nombre` es null cuando el producto ya no está en la tabla (borrado, no
 * desactivado): ahí no hay nada que mostrar más que "ya no está".
 */
export type ItemBorradorQr = {
  producto_id: string;
  nombre: string | null;
  categoria_nombre: string | null;
  // El precio de HOY, que es el que va a quedar copiado en `pedido_items`
  // al convertir — no el de cuando el cliente armó el pedido.
  precio: number;
  cantidad: number;
  nota: string | null;
  disponible: boolean;
  adicionales: { nombre: string; precio_extra: number }[];
  adicionales_caidos: number;
  subtotal: number;
};

/**
 * Lo que devuelve `leer_borrador_qr(p_codigo)` para la pantalla del mozo
 * (/app/qr/[codigo]). `null` si el código no existe **o** si quien
 * pregunta no es dueño ni mozo de ese comercio: las dos cosas se
 * contestan igual a propósito.
 *
 * `cargado` viene con datos solo cuando `estado` es `usado`: es el "ya lo
 * cargaste, es la ronda #N".
 */
export type BorradorQrLeido = {
  comercio_id: string;
  codigo: string;
  estado: "vigente" | "vencido" | "usado";
  creado_en: string;
  vence_en: string;
  items: ItemBorradorQr[];
  total: number;
  hay_no_disponibles: boolean;
  cargado: {
    pedido_numero: number | null;
    mesa_id: string | null;
    mesa_nombre: string | null;
    usado_en: string;
  } | null;
};

/**
 * Resumen de gestión de una jornada (`resumen_caja`, y la foto que guarda
 * `cerrar_caja`): solo los pedidos de esa jornada, sin los cancelados en
 * el total. Es un resumen interno: no es un comprobante ni reemplaza el
 * cierre fiscal.
 */
export type ResumenJornada = {
  jornada: string;
  pedidos: {
    salon_mesas: number;
    salon_rondas: number;
    take_away: number;
    cancelados: number;
  };
  total: number;
  categorias: {
    nombre: string;
    unidades: number;
    total: number;
    productos: { nombre: string; unidades: number; total: number }[];
  }[];
};

// Lo que impide cerrar la caja (mismo criterio que al cerrar una mesa).
export type PendientesCaja = {
  mesas_abiertas: string[];
  pedidos_sin_entregar: number[];
};

// ---------------------------------------------------------------------
// Tablas
// ---------------------------------------------------------------------

export interface Database {
  public: {
    Tables: {
      comercios: {
        Row: {
          id: string;
          nombre: string;
          slug: string;
          plan: PlanComercio;
          estado: EstadoComercio;
          limite_usuarios: number;
          zona_horaria: string;
          hora_corte: string;
          // Solo dígitos, con código de país y sin "+" (lo que pide wa.me).
          // Null: la landing no ofrece avisar por WhatsApp.
          whatsapp: string | null;
          // Si el local toma pedidos por QR de mesa (/{slug}/mesa). Apagado
          // por defecto; lo prende el dueño desde /app/mesas, con la
          // función `cambiar_qr_mesa` — no hay policy de UPDATE sobre esta
          // tabla para el dueño a propósito (habilitaría la fila entera:
          // plan, estado y límite de usuarios incluidos).
          qr_mesa_activo: boolean;
          creado_en: string;
        };
        Insert: {
          id?: string;
          nombre: string;
          slug: string;
          plan?: PlanComercio;
          estado?: EstadoComercio;
          limite_usuarios?: number;
          zona_horaria?: string;
          hora_corte?: string;
          whatsapp?: string | null;
          qr_mesa_activo?: boolean;
          creado_en?: string;
        };
        Update: Partial<Database["public"]["Tables"]["comercios"]["Insert"]>;
        Relationships: [];
      };

      perfiles: {
        Row: {
          id: string;
          nombre: string;
          email: string | null;
          // Nombre de usuario del personal sin email real (mostrador/mozo/
          // sector). Null para el dueño y los admins, que entran con email.
          // Único en todo el sistema (no por comercio).
          usuario: string | null;
          es_admin: boolean;
          creado_en: string;
        };
        Insert: {
          // Debe coincidir con auth.users.id; en la práctica lo crea el
          // trigger `crear_perfil_nuevo_usuario` al registrarse el usuario.
          id: string;
          nombre?: string;
          email?: string | null;
          usuario?: string | null;
          es_admin?: boolean;
          creado_en?: string;
        };
        Update: Partial<Database["public"]["Tables"]["perfiles"]["Insert"]>;
        Relationships: [];
      };

      miembros: {
        Row: {
          id: string;
          comercio_id: string;
          perfil_id: string;
          rol: RolMiembro;
          activo: boolean;
          creado_en: string;
        };
        Insert: {
          id?: string;
          comercio_id: string;
          perfil_id: string;
          rol: RolMiembro;
          activo?: boolean;
          creado_en?: string;
        };
        Update: Partial<Database["public"]["Tables"]["miembros"]["Insert"]>;
        Relationships: [
          {
            foreignKeyName: "miembros_comercio_id_fkey";
            columns: ["comercio_id"];
            referencedRelation: "comercios";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "miembros_perfil_id_fkey";
            columns: ["perfil_id"];
            referencedRelation: "perfiles";
            referencedColumns: ["id"];
          },
        ];
      };

      sectores: {
        Row: {
          id: string;
          comercio_id: string;
          nombre: string;
          orden: number;
          activo: boolean;
        };
        Insert: {
          id?: string;
          comercio_id: string;
          nombre: string;
          orden?: number;
          activo?: boolean;
        };
        Update: Partial<Database["public"]["Tables"]["sectores"]["Insert"]>;
        Relationships: [
          {
            foreignKeyName: "sectores_comercio_id_fkey";
            columns: ["comercio_id"];
            referencedRelation: "comercios";
            referencedColumns: ["id"];
          },
        ];
      };

      // Qué sectores concretos ve cada miembro con rol 'sector'.
      miembro_sectores: {
        Row: {
          comercio_id: string;
          miembro_id: string;
          sector_id: string;
        };
        Insert: {
          comercio_id: string;
          miembro_id: string;
          sector_id: string;
        };
        Update: Partial<
          Database["public"]["Tables"]["miembro_sectores"]["Insert"]
        >;
        Relationships: [
          {
            foreignKeyName: "miembro_sectores_comercio_id_fkey";
            columns: ["comercio_id"];
            referencedRelation: "comercios";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "miembro_sectores_miembro_id_fkey";
            columns: ["miembro_id"];
            referencedRelation: "miembros";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "miembro_sectores_sector_id_fkey";
            columns: ["sector_id"];
            referencedRelation: "sectores";
            referencedColumns: ["id"];
          },
        ];
      };

      categorias: {
        Row: {
          id: string;
          comercio_id: string;
          nombre: string;
          sector_id: string;
          orden: number;
          activo: boolean;
        };
        Insert: {
          id?: string;
          comercio_id: string;
          nombre: string;
          sector_id: string;
          orden?: number;
          activo?: boolean;
        };
        Update: Partial<Database["public"]["Tables"]["categorias"]["Insert"]>;
        Relationships: [
          {
            foreignKeyName: "categorias_comercio_id_fkey";
            columns: ["comercio_id"];
            referencedRelation: "comercios";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "categorias_sector_id_fkey";
            columns: ["sector_id"];
            referencedRelation: "sectores";
            referencedColumns: ["id"];
          },
        ];
      };

      productos: {
        Row: {
          id: string;
          comercio_id: string;
          categoria_id: string;
          nombre: string;
          descripcion: string | null;
          precio: number;
          imagen_url: string | null;
          sector_id: string | null;
          sin_stock: boolean;
          activo: boolean;
          orden: number;
        };
        Insert: {
          id?: string;
          comercio_id: string;
          categoria_id: string;
          nombre: string;
          descripcion?: string | null;
          precio: number;
          imagen_url?: string | null;
          sector_id?: string | null;
          sin_stock?: boolean;
          activo?: boolean;
          orden?: number;
        };
        Update: Partial<Database["public"]["Tables"]["productos"]["Insert"]>;
        Relationships: [
          {
            foreignKeyName: "productos_comercio_id_fkey";
            columns: ["comercio_id"];
            referencedRelation: "comercios";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "productos_categoria_id_fkey";
            columns: ["categoria_id"];
            referencedRelation: "categorias";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "productos_sector_id_fkey";
            columns: ["sector_id"];
            referencedRelation: "sectores";
            referencedColumns: ["id"];
          },
        ];
      };

      adicionales: {
        Row: {
          id: string;
          comercio_id: string;
          nombre: string;
          precio_extra: number;
          activo: boolean;
        };
        Insert: {
          id?: string;
          comercio_id: string;
          nombre: string;
          precio_extra?: number;
          activo?: boolean;
        };
        Update: Partial<Database["public"]["Tables"]["adicionales"]["Insert"]>;
        Relationships: [
          {
            foreignKeyName: "adicionales_comercio_id_fkey";
            columns: ["comercio_id"];
            referencedRelation: "comercios";
            referencedColumns: ["id"];
          },
        ];
      };

      producto_adicionales: {
        Row: {
          comercio_id: string;
          producto_id: string;
          adicional_id: string;
        };
        Insert: {
          comercio_id: string;
          producto_id: string;
          adicional_id: string;
        };
        Update: Partial<
          Database["public"]["Tables"]["producto_adicionales"]["Insert"]
        >;
        Relationships: [
          {
            foreignKeyName: "producto_adicionales_producto_id_fkey";
            columns: ["producto_id"];
            referencedRelation: "productos";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "producto_adicionales_adicional_id_fkey";
            columns: ["adicional_id"];
            referencedRelation: "adicionales";
            referencedColumns: ["id"];
          },
        ];
      };

      zonas: {
        Row: {
          id: string;
          comercio_id: string;
          nombre: string;
          orden: number;
          activo: boolean;
        };
        Insert: {
          id?: string;
          comercio_id: string;
          nombre: string;
          orden?: number;
          activo?: boolean;
        };
        Update: Partial<Database["public"]["Tables"]["zonas"]["Insert"]>;
        Relationships: [
          {
            foreignKeyName: "zonas_comercio_id_fkey";
            columns: ["comercio_id"];
            referencedRelation: "comercios";
            referencedColumns: ["id"];
          },
        ];
      };

      mesas: {
        Row: {
          id: string;
          comercio_id: string;
          nombre: string;
          zona_id: string;
          orden: number;
          activo: boolean;
        };
        Insert: {
          id?: string;
          comercio_id: string;
          nombre: string;
          zona_id: string;
          orden?: number;
          activo?: boolean;
        };
        Update: Partial<Database["public"]["Tables"]["mesas"]["Insert"]>;
        Relationships: [
          {
            foreignKeyName: "mesas_comercio_id_fkey";
            columns: ["comercio_id"];
            referencedRelation: "comercios";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "mesas_zona_id_fkey";
            columns: ["zona_id"];
            referencedRelation: "zonas";
            referencedColumns: ["id"];
          },
        ];
      };

      cuentas: {
        Row: {
          id: string;
          comercio_id: string;
          mesa_id: string;
          mozo_id: string | null;
          estado: EstadoCuenta;
          abierta_en: string;
          cerrada_en: string | null;
        };
        Insert: {
          id?: string;
          comercio_id: string;
          mesa_id: string;
          mozo_id?: string | null;
          estado?: EstadoCuenta;
          abierta_en?: string;
          cerrada_en?: string | null;
        };
        Update: Partial<Database["public"]["Tables"]["cuentas"]["Insert"]>;
        Relationships: [
          {
            foreignKeyName: "cuentas_comercio_id_fkey";
            columns: ["comercio_id"];
            referencedRelation: "comercios";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "cuentas_mesa_id_fkey";
            columns: ["mesa_id"];
            referencedRelation: "mesas";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "cuentas_mozo_id_fkey";
            columns: ["mozo_id"];
            referencedRelation: "perfiles";
            referencedColumns: ["id"];
          },
        ];
      };

      pedidos: {
        Row: {
          id: string;
          comercio_id: string;
          // Los completa el trigger `asignar_numero_pedido`.
          jornada: string | null;
          numero: number | null;
          origen: OrigenPedido;
          cuenta_id: string | null;
          estado: EstadoPedido;
          cliente_nombre: string | null;
          cliente_telefono: string | null;
          modalidad: ModalidadPedido | null;
          direccion: string | null;
          nota: string | null;
          creado_por: string | null;
          creado_en: string;
          confirmado_en: string | null;
          cancelado_en: string | null;
          motivo_cancelacion: string | null;
          // Solo pedidos de la landing: lo genera crear_pedido_landing y es
          // lo que va en el link de seguimiento del cliente.
          codigo_seguimiento: string | null;
        };
        Insert: {
          id?: string;
          comercio_id: string;
          jornada?: string | null;
          numero?: number | null;
          origen: OrigenPedido;
          cuenta_id?: string | null;
          estado?: EstadoPedido;
          cliente_nombre?: string | null;
          cliente_telefono?: string | null;
          modalidad?: ModalidadPedido | null;
          direccion?: string | null;
          nota?: string | null;
          creado_por?: string | null;
          creado_en?: string;
          confirmado_en?: string | null;
          cancelado_en?: string | null;
          motivo_cancelacion?: string | null;
          codigo_seguimiento?: string | null;
        };
        Update: Partial<Database["public"]["Tables"]["pedidos"]["Insert"]>;
        Relationships: [
          {
            foreignKeyName: "pedidos_comercio_id_fkey";
            columns: ["comercio_id"];
            referencedRelation: "comercios";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "pedidos_cuenta_id_fkey";
            columns: ["cuenta_id"];
            referencedRelation: "cuentas";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "pedidos_creado_por_fkey";
            columns: ["creado_por"];
            referencedRelation: "perfiles";
            referencedColumns: ["id"];
          },
        ];
      };

      pedido_items: {
        Row: {
          id: string;
          comercio_id: string;
          pedido_id: string;
          producto_id: string | null;
          nombre: string;
          // Copia, como `nombre`. Null en ítems viejos sin producto.
          categoria_nombre: string | null;
          precio_unitario: number;
          cantidad: number;
          nota: string | null;
          sector_id: string;
          estado: EstadoItem;
          listo_en: string | null;
          entregado_en: string | null;
        };
        Insert: {
          id?: string;
          comercio_id: string;
          pedido_id: string;
          producto_id?: string | null;
          nombre: string;
          categoria_nombre?: string | null;
          precio_unitario: number;
          cantidad: number;
          nota?: string | null;
          sector_id: string;
          estado?: EstadoItem;
          listo_en?: string | null;
          entregado_en?: string | null;
        };
        Update: Partial<Database["public"]["Tables"]["pedido_items"]["Insert"]>;
        Relationships: [
          {
            foreignKeyName: "pedido_items_pedido_id_fkey";
            columns: ["pedido_id"];
            referencedRelation: "pedidos";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "pedido_items_producto_id_fkey";
            columns: ["producto_id"];
            referencedRelation: "productos";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "pedido_items_sector_id_fkey";
            columns: ["sector_id"];
            referencedRelation: "sectores";
            referencedColumns: ["id"];
          },
        ];
      };

      pedido_item_adicionales: {
        Row: {
          id: string;
          comercio_id: string;
          item_id: string;
          adicional_id: string | null;
          nombre: string;
          precio_extra: number;
        };
        Insert: {
          id?: string;
          comercio_id: string;
          item_id: string;
          adicional_id?: string | null;
          nombre: string;
          precio_extra: number;
        };
        Update: Partial<
          Database["public"]["Tables"]["pedido_item_adicionales"]["Insert"]
        >;
        Relationships: [
          {
            foreignKeyName: "pedido_item_adicionales_item_id_fkey";
            columns: ["item_id"];
            referencedRelation: "pedido_items";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "pedido_item_adicionales_adicional_id_fkey";
            columns: ["adicional_id"];
            referencedRelation: "adicionales";
            referencedColumns: ["id"];
          },
        ];
      };

      cajas: {
        Row: {
          id: string;
          comercio_id: string;
          jornada: string;
          estado: EstadoCaja;
          abierta_por: string | null;
          abierta_en: string;
          cerrada_por: string | null;
          cerrada_en: string | null;
          resumen: ResumenJornada | null;
          productos_reactivados: number | null;
        };
        // Nadie la escribe directo: abrir_caja / cerrar_caja.
        Insert: {
          id?: string;
          comercio_id: string;
          jornada: string;
          estado?: EstadoCaja;
          abierta_por?: string | null;
          abierta_en?: string;
          cerrada_por?: string | null;
          cerrada_en?: string | null;
          resumen?: ResumenJornada | null;
          productos_reactivados?: number | null;
        };
        Update: Partial<Database["public"]["Tables"]["cajas"]["Insert"]>;
        Relationships: [
          {
            foreignKeyName: "cajas_comercio_id_fkey";
            columns: ["comercio_id"];
            referencedRelation: "comercios";
            referencedColumns: ["id"];
          },
        ];
      };

      contadores_pedidos: {
        Row: {
          comercio_id: string;
          jornada: string;
          ultimo: number;
        };
        Insert: {
          comercio_id: string;
          jornada: string;
          ultimo?: number;
        };
        Update: Partial<
          Database["public"]["Tables"]["contadores_pedidos"]["Insert"]
        >;
        Relationships: [
          {
            foreignKeyName: "contadores_pedidos_comercio_id_fkey";
            columns: ["comercio_id"];
            referencedRelation: "comercios";
            referencedColumns: ["id"];
          },
        ];
      };
    };
    Views: Record<string, never>;
    Functions: {
      carta_publica: {
        Args: { p_slug: string };
        Returns: CartaPublicaResultado | null;
      };
      // Lo que la landing abierta consulta cada tanto (vía
      // /api/landing/[slug]/estado, cacheado en el CDN). null si el
      // comercio no existe o no está activo.
      estado_landing: {
        Args: { p_slug: string };
        Returns: EstadoLandingResultado | null;
      };
      // Marca un producto sin stock (o con stock de nuevo). Dueño y
      // mostrador: cualquiera del comercio; sector: solo los de sus
      // sectores asignados (sector efectivo). Valida adentro y solo toca
      // `sin_stock`.
      cambiar_stock_producto: {
        Args: { p_producto_id: string; p_sin_stock: boolean };
        Returns: void;
      };
      // Miembros activos que cuentan para `comercios.limite_usuarios`: ver
      // src/lib/miembros/plan.ts para el espejo en TypeScript de esta misma
      // regla (usado donde ya se tiene una lista de miembros en memoria y
      // llamar a esta función por cada comercio sería una consulta de más).
      usuarios_ocupados: {
        Args: { p_comercio: string };
        Returns: number;
      };
      // Actualiza `perfiles.nombre` de un miembro del propio comercio,
      // validando `tiene_rol` adentro (ver supabase/migrations/ — `perfiles`
      // no tiene policy de UPDATE para esto a propósito).
      actualizar_nombre_miembro: {
        Args: { p_miembro_id: string; p_nombre: string };
        Returns: void;
      };
      // ¿Está libre este nombre de usuario? Único en todo el sistema, no
      // por comercio — ver supabase/migrations/ para por qué hace falta
      // security definer acá.
      usuario_disponible: {
        Args: { p_usuario: string };
        Returns: boolean;
      };
      // Actualiza nombre/activo de una zona y, si `activo` cambió, arrastra
      // el mismo valor a todas sus mesas — ver
      // src/app/app/mesas/zonas/[id]/actions.ts y supabase/migrations/.
      actualizar_zona_con_mesas: {
        Args: { p_id: string; p_nombre: string; p_activo: boolean };
        Returns: void;
      };
      // Borrado real de una mesa, la excepción a la regla de oro 2: solo si
      // no tiene **ninguna** cuenta asociada, ni abierta ni cerrada. Con
      // una sola, lanza `P0001` con el mensaje para mostrar tal cual y el
      // único camino sigue siendo desactivarla — ver
      // src/app/app/mesas/[id]/actions.ts y supabase/migrations/.
      borrar_mesa: {
        Args: { p_id: string };
        Returns: void;
      };
      // Idem para una zona: solo si no tiene **ninguna** mesa, activa o
      // inactiva. No borra nada en cascada.
      borrar_zona: {
        Args: { p_id: string };
        Returns: void;
      };
      // Crea una ronda de pedido sobre una cuenta abierta: valida rol,
      // cuenta abierta y disponibilidad de cada producto (mismo criterio
      // que carta_publica, sector efectivo incluido) en una sola
      // transacción — ver src/app/app/salon/[id]/actions.ts y
      // supabase/migrations/.
      crear_pedido_mozo: {
        Args: { p_cuenta_id: string; p_items: ItemPedidoMozo[] };
        Returns: { pedido_id: string; numero: number };
      };
      // Pedido de la landing pública (anónimo): valida comercio (activo,
      // con take away y con WhatsApp cargado), datos del cliente y
      // disponibilidad; los precios salen de la base. Nace
      // `pendiente_confirmar`. Devuelve el código de seguimiento (se genera
      // en el mismo insert del pedido) y el detalle guardado para armar el
      // mensaje de WhatsApp — ver src/app/[slug]/actions.ts. También
      // `vence_en` (el tope del link, ver plazos_seguimiento en
      // supabase/migrations/), que hoy la app no usa.
      crear_pedido_landing: {
        Args: {
          p_slug: string;
          p_cliente_nombre: string;
          // Opcional: la landing ya no lo pide (el contacto es el chat de
          // WhatsApp). La columna queda por los pedidos viejos.
          p_cliente_telefono: string | null;
          p_modalidad: ModalidadPedido;
          p_direccion: string | null;
          p_nota: string | null;
          p_items: ItemPedidoLanding[];
        };
        Returns: {
          numero: number;
          codigo_seguimiento: string;
          vence_en: string;
          items: ItemPedidoGuardado[];
        };
      };
      seguimiento_pedido: {
        Args: { p_slug: string; p_codigo: string };
        Returns: SeguimientoPedidoResultado | null;
      };
      // Borrador del pedido que un cliente arma en la mesa con el QR
      // (anónimo, igual que la landing): valida comercio activo, plan con
      // salón, interruptor prendido, caja abierta y disponibilidad
      // efectiva de cada producto. No crea ningún pedido — eso pasa
      // recién cuando el mozo escanea (`convertir_borrador_qr`). Devuelve
      // el código corto que va en el QR y hasta cuándo vale.
      crear_borrador_qr: {
        Args: { p_slug: string; p_items: ItemPedidoLanding[] };
        Returns: { codigo: string; vence_en: string };
      };
      // El borrador del QR resuelto para la pantalla del mozo
      // (/app/qr/[codigo]): nombres, precios y disponibilidad del momento,
      // con la misma cadena que revalida la conversión. No escribe nada.
      // `null` si el código no existe o si quien pregunta no es dueño ni
      // mozo de ese comercio.
      leer_borrador_qr: {
        Args: { p_codigo: string };
        Returns: BorradorQrLeido | null;
      };
      // El estado de un borrador para el **cliente anónimo** que tiene el
      // código: vigente / usado / vencido, y si ya se cargó, en qué mesa y
      // cuándo. Sin ítems, sin precios y sin identidad del comercio — para
      // eso está `leer_borrador_qr`, que exige rol. `null` si el código no
      // existe. Es la única de las tres concedida a `anon`, además de
      // `crear_borrador_qr`.
      estado_borrador_qr: {
        Args: { p_codigo: string };
        Returns: {
          estado: "vigente" | "usado" | "vencido";
          vence_en: string;
          usado_en: string | null;
          pedido_numero: number | null;
          mesa_nombre: string | null;
        } | null;
      };
      // El mozo convierte el borrador en una ronda de la mesa que eligió:
      // valida rol, borrador vigente y sin usar, abre la cuenta si la mesa
      // no la tiene y revalida la disponibilidad de cada producto, todo en
      // una transacción — ver src/app/app/qr/[codigo]/actions.ts.
      convertir_borrador_qr: {
        Args: { p_codigo: string; p_mesa_id: string };
        Returns: {
          pedido_id: string;
          numero: number;
          cuenta_id: string;
          // true si la mesa estaba libre y se abrió en este mismo gesto.
          mesa_abierta_ahora: boolean;
        };
      };
      // El interruptor del QR de mesa, en manos del dueño (/app/mesas).
      // Valida `tiene_rol(duenio)` y el plan adentro, y toca una sola
      // columna: `comercios` no tiene policy de UPDATE para el dueño
      // porque habilitaría la fila entera.
      cambiar_qr_mesa: {
        Args: { p_comercio_id: string; p_activo: boolean };
        Returns: void;
      };
      // Mostrador (src/app/app/pedidos/): una función por acción sobre un
      // pedido de la landing. Validan adentro rol (dueño o mostrador),
      // estado y origen, y bloquean el pedido mientras trabajan — ver
      // supabase/migrations/.
      aceptar_pedido_landing: {
        Args: { p_pedido_id: string };
        Returns: void;
      };
      cancelar_pedido_landing: {
        Args: { p_pedido_id: string };
        Returns: void;
      };
      // Cantidad 0 = sacar el ítem. Solo con el pedido todavía pendiente.
      cambiar_item_pedido_landing: {
        Args: { p_item_id: string; p_cantidad: number };
        Returns: void;
      };
      entregar_pedido_landing: {
        Args: { p_pedido_id: string };
        Returns: void;
      };
      // Salón (src/app/app/salon/[id]/): el mozo entrega lo que está
      // listo. Con `p_item_id`, ese ítem; sin él, todo lo listo de la
      // mesa. Valida adentro rol, cuenta abierta y que el ítem sea de un
      // pedido confirmado de esa cuenta. Devuelve cuántos entregó.
      entregar_items_cuenta: {
        Args: { p_cuenta_id: string; p_item_id?: string };
        Returns: number;
      };
      // Cocina (src/app/app/sector/[id]/): avanzar un paso
      // (pendiente -> en preparación -> listo) o retroceder uno
      // (listo -> en preparación, de a un ítem). El destino lo calcula la
      // base: no se elige desde acá. Con `p_item_id` va un ítem; con
      // `p_pedido_id`, todos los de ese pedido en el sector. Devuelve
      // cuántos cambió.
      cambiar_estado_item_sector: {
        Args: {
          p_sector_id: string;
          p_avanzar: boolean;
          p_item_id?: string;
          p_pedido_id?: string;
        };
        Returns: number;
      };
      // Caja (src/app/app/caja/): solo dueño y mostrador, validado adentro.
      // situacion_caja devuelve null si quien pregunta no lo es.
      situacion_caja: {
        Args: { p_comercio_id: string };
        Returns: {
          jornada_actual: string;
          abierta: {
            id: string;
            jornada: string;
            abierta_en: string;
            hora_apertura: string;
            abierta_por: string | null;
          } | null;
          cerrada_hoy: boolean;
        } | null;
      };
      abrir_caja: {
        Args: { p_comercio_id: string };
        Returns: { id: string; jornada: string; reabierta: boolean };
      };
      resumen_caja: {
        Args: { p_caja_id: string };
        Returns: ResumenJornada & { pendientes: PendientesCaja };
      };
      cerrar_caja: {
        Args: { p_caja_id: string };
        Returns:
          | { ok: true; reactivados: number; resumen: ResumenJornada }
          | { ok: false; pendientes: PendientesCaja };
      };
      // Cierra la cuenta solo si no queda nada sin entregar; si queda,
      // devuelve `ok: false` con cuántos ítems hay en cada estado (y no
      // cierra). Bloquea la cuenta mientras tanto — ver supabase/migrations/.
      cerrar_cuenta: {
        Args: { p_cuenta_id: string };
        Returns: {
          ok: boolean;
          pendiente: number;
          en_preparacion: number;
          listo: number;
        };
      };
    };
  };
}
