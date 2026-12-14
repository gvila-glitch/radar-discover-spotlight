-- Resumen por email por persona: cada miembro del equipo elige (lo marca un admin en Configuración → Usuarios)
-- si recibe el resumen de las 8:00 y las 16:00. Empieza desmarcado para todos: nadie recibe correos sin decidirlo.
-- Solo lo leen y cambian las funciones del servidor (clave de servidor); equipo sigue con RLS y sin acceso desde el navegador.
alter table public.equipo add column if not exists recibe_resumen boolean not null default false;
