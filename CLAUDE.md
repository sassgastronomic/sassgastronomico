@AGENTS.md

# Los documentos del proyecto

Antes de tocar algo, leer el que corresponda. Mandan sobre el código: si una
pantalla o una migración los contradice, está mal la pantalla, no el documento.

- **`docs/DISENO.md`** — el sistema de diseño. Fuente de verdad de **cualquier
  decisión visual**: tokens de color, tipografía, escala de texto, formas, las
  tres audiencias (cliente / operativa / interna), los componentes
  compartidos, los iconos, los estados de carga y la voz de los textos. Ningún
  color, tamaño, radio ni sombra se escribe a mano en una clase: si no hay
  token, se agrega el token.
- **`docs/SCHEMA.md`** — el esquema de datos y las decisiones detrás: tablas,
  roles, RLS, planes, la convención de permisos de las funciones
  (`revoke`/`grant`) y los advisors de Supabase que están aceptados a propósito.
- **`docs/ARQUITECTURA.md`** — el mapa de carpetas, el recorrido de una
  request, las capas de seguridad, el patrón de los ABM, el modelo de acceso y
  la guía de diagnóstico.
- **`docs/schema-inicial.sql`** — foto histórica de antes de las migraciones.
  Referencia nada más, no se mantiene al día.

# La base de datos

El esquema vive en `supabase/migrations/`, que es la fuente de verdad. Los
cambios se escriben como migración nueva (`npx supabase migration new <nombre>`)
y los aplica el usuario con `npx supabase db push`. Nunca se corre SQL suelto a
mano en el editor de Supabase, y nunca se aplica una migración sin que el
usuario lo pida.

Contra la base real, solo diagnósticos de lectura o pruebas dentro de una
transacción que se revierte.
