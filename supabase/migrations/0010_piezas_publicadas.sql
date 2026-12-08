-- Piezas que publicamos, leídas del sitemap de noticias propio (público). Sirve para saber si ya hemos publicado sobre un tema.
create table if not exists public.piezas_publicadas (
  id bigint generated always as identity primary key,
  url text unique not null,
  titulo text not null,
  publicada_en timestamptz not null,
  capturada_en timestamptz not null default now()
);
create index if not exists piezas_publicadas_fecha_idx on public.piezas_publicadas (publicada_en desc);
grant all on public.piezas_publicadas to service_role;
grant usage, select on all sequences in schema public to service_role;
alter table public.piezas_publicadas enable row level security;
revoke all on public.piezas_publicadas from anon, authenticated;
grant select on public.piezas_publicadas to authenticated;
create policy "equipo lee piezas publicadas" on public.piezas_publicadas for select to authenticated using (public.es_equipo());

-- Limpieza: se conservan 14 días.
create or replace function public.limpiar_piezas_publicadas() returns void language sql security definer set search_path = '' as $$
  delete from public.piezas_publicadas where publicada_en < now() - interval '14 days';
$$;
revoke all on function public.limpiar_piezas_publicadas() from public, anon, authenticated;
grant execute on function public.limpiar_piezas_publicadas() to service_role;
