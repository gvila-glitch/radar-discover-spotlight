# Volcar el esquema real a `supabase/esquema_actual.sql`

Cambio respecto al plan anterior: no se borra ninguna tabla. `subscriptions` y `feedback` se quedan como están, y no se tocan permisos, el archivo de tipos, migraciones, tareas programadas ni nada de `src/`. El único archivo nuevo es `supabase/esquema_actual.sql`.

## Contenido del archivo

1. Comentario inicial: fecha del volcado, aviso de que sale de la base de datos real y no de las migraciones, y nota de que `subscriptions` y `feedback` están vacías, sin uso en el código, y no hace falta migrarlas.
2. Extensiones instaladas, leídas de la base: pg_cron, pg_net, pgcrypto, uuid-ossp, supabase_vault, pg_stat_statements.
3. Esquema `public`, solo estructura: tablas, columnas, valores por defecto, restricciones, índices, secuencias, funciones, triggers, RLS activado, políticas y permisos (GRANT/REVOKE, incluidos los de columna).
4. Trabajos programados: nombre, horario y comando de cada uno, con marcadores en lugar de valores reales:
   - cabeceras Authorization, tokens y claves → `<CRON_SECRET>`
   - dirección de la app → `<APP_URL>`
   - dirección del backend → `<SUPABASE_URL>`

## Reglas (repositorio público)

- Sin datos: ninguna fila de ninguna tabla ni valores de `config`.
- Sin secretos ni direcciones privadas.
- Sin emails ni nombres de personas o del medio. Si aparecen dentro de una función, un valor por defecto o un comentario, se sustituyen por `<EMAIL>` o `<MEDIO>` y te digo dónde.

## Verificación automática final

Búsqueda en el archivo terminado de: emails, `Bearer`, cabeceras Authorization con valor, claves y tokens (formas JWT, `sb_`, cadenas largas aleatorias), el identificador del proyecto, dominios de la app y del backend, el nombre del medio y sentencias de datos (`INSERT`, `COPY`). El resultado debe ser cero coincidencias; te daré el recuento por patrón.

## Límite conocido

He comprobado que la consulta directa a la lista interna de trabajos programados está bloqueada para mí. Probaré primero con el volcado directo; si tampoco da acceso, la sección de trabajos se escribirá con el nombre y horario reales (los nueve que devuelve el listado de tareas) y el comando reconstruido a partir de los archivos `supabase/*-cron.sql` del repo, marcado en el archivo como «reconstruido, no leído de la base». Te lo indicaré al terminar.

## Al terminar

Confirmación de que el archivo no contiene secretos, con el resultado de la verificación.

## Detalles técnicos

- `pg_dump --schema-only --schema=public --no-owner` contra la base real, con las credenciales gestionadas del entorno (no se escriben en ningún archivo).
- Limpieza y verificación con un script temporal fuera del repo.
- Commit con solo `supabase/esquema_actual.sql`.
