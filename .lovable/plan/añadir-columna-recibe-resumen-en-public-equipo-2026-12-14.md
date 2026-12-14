# Añadir columna `recibe_resumen` en `public.equipo`

## Qué se va a hacer
1. Aplicar únicamente el cambio de esquema solicitado sobre la tabla `public.equipo` en la base de datos de Lovable Cloud para añadir la columna `recibe_resumen` (`boolean`, obligatoria, valor por defecto `false`).
2. Comprobar directamente en la base de datos que la columna existe con el tipo, obligatoriedad y valor por defecto esperados, y confirmarlo.

## Qué no se va a cambiar
- No se modificará ni escribirá ningún archivo de código de la aplicación.
- No se modificarán las reglas de acceso (RLS) ni los permisos existentes de `public.equipo`.
- No se tocará ninguna otra tabla ni tarea programada.

## Detalles técnicos
- Estado verificado actualmente en `public.equipo`: solo existe la columna `email` (`text`, `NOT NULL`).
- Migración a aplicar mediante la herramienta de migraciones de Lovable Cloud:
  ```sql
  alter table public.equipo add column if not exists recibe_resumen boolean not null default false;
  ```
- La herramienta registrará la nueva migración en `drizzle/migrations/` y regenerará automáticamente `src/integrations/supabase/types.ts` (archivo autogenerado del esquema), sin tocar el resto del código.
- Verificación final mediante consulta de lectura sobre `information_schema.columns` para confirmar `column_name = 'recibe_resumen'`, `data_type = 'boolean'`, `is_nullable = 'NO'` y `column_default = 'false'`.