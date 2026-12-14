# Borrar dos tablas sin uso y volcar el esquema real

No se cambia nada en `src/`, salvo el archivo de tipos generado que pides regenerar.

## Comprobaciones previas (ya hechas, solo lectura)

| Comprobación | subscriptions | feedback |
|---|---|---|
| Filas | 0 | 0 |
| Funciones que la usan | ninguna | ninguna |
| Vistas | ninguna | ninguna |
| Triggers | ninguno | ninguno |
| Políticas en otras tablas que la citen | ninguna | ninguna |
| Trabajos programados que la usen | ninguno | ninguno |

Lo único ligado a ellas son piezas propias, que desaparecen con la tabla:
- `subscriptions`: su política de lectura `subscriptions_own_read`.
- `feedback`: su clave ajena hacia `alertas` (`feedback_alerta_id_fkey`). Ninguna tabla apunta a `feedback`.

Pagos: no hay ninguna integración de pagos conectada al proyecto, ni secretos de Stripe o Paddle, ni paquetes de pagos instalados, ni código en `src/` que lea o escriba estas dos tablas.

Conclusión: las dos cumplen tus condiciones para borrarse.

## Paso 1 · Borrar las tablas

1. Repetir el recuento de filas justo antes de borrar; si alguna ya no está vacía, parar y avisarte.
2. Una migración nueva (la siguiente a la 0022) con `DROP TABLE public.subscriptions` y `DROP TABLE public.feedback`, sin `CASCADE`, para que falle en lugar de arrastrar algo inesperado.
3. Copia portable en `supabase/migrations/`.
4. Los tipos (`src/integrations/supabase/types.ts`) se regeneran con la migración; comprobar que ya no aparecen las dos tablas.

Borrar tablas es un cambio que Lovable te pedirá aprobar expresamente cuando lo ejecute. Si tu ajuste «Execute backward incompatible database migrations» está en «Never allow», habrá que pasarlo a «Ask each time» en Settings → Agent permissions.

## Paso 2 · `supabase/esquema_actual.sql`

Generado a partir de la base de datos real después del borrado, no de las migraciones:

1. Volcado solo de esquema de `public` (sin datos): tablas, columnas, valores por defecto, restricciones, índices, secuencias, funciones, triggers, RLS activado, políticas y permisos, incluidos los de columna.
2. Sección de extensiones instaladas (pg_cron, pg_net y las demás que haya), leídas del catálogo.
3. Sección de trabajos programados: nombre, horario y comando de cada uno, leídos de `cron.job`, con sustituciones:
   - cabeceras Authorization, tokens y claves → `<CRON_SECRET>`
   - dirección de la app → `<APP_URL>`
   - dirección del backend → `<SUPABASE_URL>`
4. Limpieza para repositorio público:
   - ninguna fila de ninguna tabla ni valores de `config`;
   - sin emails ni nombres de personas o del medio. Si algún valor por defecto, comentario o función los contiene, se sustituye por un marcador (`<EMAIL>`, `<MEDIO>`) y te lo indico.
5. Verificación automática del archivo final: búsqueda de patrones de emails, tokens, claves, `Bearer`, identificador del proyecto y dominios de la app; el resultado debe ser cero coincidencias.

## Al terminar te diré

- Qué tablas se han borrado (o por qué no).
- Confirmación de que el archivo no contiene secretos, con el resultado de la verificación.

## Aviso

`src/lib/seguridad.test.ts` tiene una comprobación que espera que `subscriptions` siga teniendo su política. Tras el borrado esa comprobación fallará. Como pides no tocar `src/`, la dejaré como está y te lo recordaré al final; es una línea que podéis ajustar al subir vuestro código.

## Detalles técnicos

- Migración mediante la herramienta de migraciones (Drizzle), que regenera los tipos.
- Volcado con `pg_dump --schema-only --schema=public --no-owner`, más consultas a `pg_extension` y `cron.job`; si el acceso de solo lectura no permite leer `cron.job`, los comandos se reconstruyen desde el listado de tareas y los archivos `supabase/*-cron.sql`, y lo señalo en el archivo.
- Sin cambios en tareas programadas, secretos, RLS de otras tablas ni `AGENTS.md`.
