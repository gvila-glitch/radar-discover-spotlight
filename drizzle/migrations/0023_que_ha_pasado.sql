-- «Qué ha pasado» de cada alerta: resumen de 1 o 2 frases que escribe la IA con las noticias de las últimas 24 horas
-- en Google Noticias, los titulares que lo cuentan (titular, medio, enlace y fecha) y cuándo se miró por última vez.
-- Lo rellena la tarea de cada hora (clave de servidor). La tabla alertas sigue con su RLS: solo lee el equipo.
alter table public.alertas add column if not exists que_ha_pasado text;
alter table public.alertas add column if not exists que_ha_pasado_fuentes jsonb not null default '[]'::jsonb;
alter table public.alertas add column if not exists que_ha_pasado_en timestamptz;
