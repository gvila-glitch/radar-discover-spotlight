-- =====================================================================================
-- ESQUEMA ACTUAL DE LA BASE DE DATOS (esquema public)
-- Volcado el 14 dic 2026 a partir de la base de datos real, NO de las migraciones.
-- Solo estructura: no contiene filas de ninguna tabla ni valores de config.
-- No contiene secretos, direcciones privadas, emails ni nombres: donde harían falta
-- hay marcadores (<CRON_SECRET>, <APP_URL>, <SUPABASE_URL>).
--
-- NOTA: las tablas public.subscriptions y public.feedback están vacías (0 filas) y
-- sin uso: ningún código, función, vista, trigger ni tarea programada depende de
-- ellas. No hace falta migrarlas.
--
-- Contenido:
--   1. Extensiones
--   2. Esquema public (tablas, restricciones, índices, funciones, triggers, RLS,
--      políticas y permisos, incluidos los de columna)
--   3. Tareas programadas (pg_cron)
--
-- Se han omitido los permisos de un rol interno de la plataforma de desarrollo, que
-- no forma parte de la aplicación.
-- =====================================================================================


-- =====================================================================================
-- 1. EXTENSIONES (leídas de pg_extension)
-- =====================================================================================
CREATE SCHEMA IF NOT EXISTS extensions;
CREATE EXTENSION IF NOT EXISTS pg_cron;                                  -- 1.6.4, tareas programadas
CREATE EXTENSION IF NOT EXISTS pg_net WITH SCHEMA public;                -- 0.20.4, llamadas HTTP desde las tareas
CREATE EXTENSION IF NOT EXISTS pgcrypto WITH SCHEMA extensions;          -- 1.3
CREATE EXTENSION IF NOT EXISTS "uuid-ossp" WITH SCHEMA extensions;       -- 1.1
CREATE EXTENSION IF NOT EXISTS pg_stat_statements WITH SCHEMA extensions; -- 1.11
CREATE EXTENSION IF NOT EXISTS supabase_vault WITH SCHEMA vault;         -- 0.3.2, gestionada por la plataforma


-- =====================================================================================
-- 2. ESQUEMA PUBLIC (pg_dump --schema-only --schema=public --no-owner)
-- =====================================================================================

--
-- PostgreSQL database dump
--


-- Dumped from database version 17.11
-- Dumped by pg_dump version 17.12

SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
SET transaction_timeout = 0;
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SELECT pg_catalog.set_config('search_path', '', false);
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;

--
-- Name: public; Type: SCHEMA; Schema: -; Owner: -
--

CREATE SCHEMA public;


--
-- Name: SCHEMA public; Type: COMMENT; Schema: -; Owner: -
--

COMMENT ON SCHEMA public IS 'standard public schema';


--
-- Name: adquirir_bloqueo_radar(text, uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.adquirir_bloqueo_radar(trabajo text, propietario uuid) RETURNS boolean
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
DECLARE llave text; instante timestamptz;
BEGIN
  IF trabajo NOT IN ('x-ingesta', 'trends-a-alertas', 'wikipedia-a-alertas') OR propietario IS NULL THEN RAISE EXCEPTION 'Trabajo no permitido'; END IF;
  llave := '__job_lock_' || trabajo;
  IF NOT pg_try_advisory_xact_lock(734211, CASE trabajo WHEN 'x-ingesta' THEN 1 WHEN 'trends-a-alertas' THEN 2 ELSE 3 END) THEN RETURN false; END IF;
  instante := clock_timestamp();
  INSERT INTO public.config AS c(clave, valor)
  VALUES (llave, jsonb_build_object('propietario', propietario, 'expira_en', instante + interval '5 minutes')::text)
  ON CONFLICT (clave) DO UPDATE SET valor = EXCLUDED.valor
  WHERE CASE WHEN left(c.valor, 1) = '{'
    THEN (c.valor::jsonb->>'expira_en')::timestamptz <= instante
    ELSE true END;
  RETURN FOUND;
END; $$;


--
-- Name: FUNCTION adquirir_bloqueo_radar(trabajo text, propietario uuid); Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON FUNCTION public.adquirir_bloqueo_radar(trabajo text, propietario uuid) IS 'Non-waiting five-minute lease. An expired lease cannot block a new execution; atomic takeover uses database time. Owner-checked release cannot remove a replacement lease.';


--
-- Name: alertas_prioridad_por_puntos(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.alertas_prioridad_por_puntos() RETURNS trigger
    LANGUAGE plpgsql
    SET search_path TO ''
    AS $$
begin
  select p.prioridad into new.prioridad
  from public.puntuar_alerta(new.entidad, new.creada_en, new.x_posicion, new.x_desde, new.trends_activo,
                              new.trends_crecimiento, new.wikipedia_ratio, new.medios_discover,
                             new.motivo_afinidad) p;
  return new;
end;
$$;


SET default_tablespace = '';

SET default_table_access_method = heap;

--
-- Name: descartes_ia; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.descartes_ia (
    id bigint NOT NULL,
    dia date NOT NULL,
    clave text NOT NULL,
    tema text NOT NULL,
    fuente text NOT NULL,
    creada_en timestamp with time zone DEFAULT now() NOT NULL,
    actualizada_en timestamp with time zone DEFAULT now() NOT NULL,
    puntos integer DEFAULT 0 NOT NULL,
    fuerte boolean DEFAULT false NOT NULL,
    x_posicion integer,
    x_desde timestamp with time zone,
    trends_crecimiento text,
    wikipedia_visitas integer,
    wikipedia_ratio numeric,
    contexto text DEFAULT ''::text NOT NULL,
    motivo_ia text DEFAULT ''::text NOT NULL,
    seccion_ia text DEFAULT ''::text NOT NULL,
    agencia boolean DEFAULT false NOT NULL,
    modelo text DEFAULT ''::text NOT NULL,
    veredicto text,
    veredicto_por text,
    veredicto_en timestamp with time zone,
    nota text,
    excepcion text,
    excepcion_tipo text,
    excepcion_por text,
    excepcion_en timestamp with time zone,
    CONSTRAINT descartes_ia_excepcion_check CHECK (((excepcion IS NULL) OR (length(excepcion) <= 500))),
    CONSTRAINT descartes_ia_excepcion_tipo_check CHECK (((excepcion_tipo IS NULL) OR (excepcion_tipo = ANY (ARRAY['criterio'::text, 'nombre'::text])))),
    CONSTRAINT descartes_ia_fuente_check CHECK ((fuente = ANY (ARRAY['x_trends'::text, 'wikipedia'::text]))),
    CONSTRAINT descartes_ia_nota_check CHECK (((nota IS NULL) OR (length(nota) <= 500))),
    CONSTRAINT descartes_ia_veredicto_check CHECK (((veredicto IS NULL) OR (veredicto = 'deberia_pasar'::text)))
);


--
-- Name: anadir_excepcion_descarte(bigint, text, text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.anadir_excepcion_descarte(p_id bigint, p_tipo text, p_linea text) RETURNS public.descartes_ia
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
DECLARE fila public.descartes_ia; v_clave text; v_linea text; v_actual text; v_valor text;
BEGIN
  IF public.es_admin() IS NOT TRUE THEN RAISE EXCEPTION 'Sin permiso'; END IF;
  IF p_tipo NOT IN ('criterio', 'nombre') THEN RAISE EXCEPTION 'Tipo no válido'; END IF;
  IF p_linea IS NULL OR char_length(p_linea) < 1 OR char_length(p_linea) > 300 THEN RAISE EXCEPTION 'Línea no válida'; END IF;
  PERFORM 1 FROM public.descartes_ia WHERE id = p_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'Descarte no encontrado'; END IF;
  v_clave := CASE WHEN p_tipo = 'nombre' THEN 'reglas_si' ELSE 'excepciones' END;
  v_linea := CASE WHEN p_tipo = 'nombre' THEN p_linea ELSE '- ' || p_linea END;
  SELECT valor INTO v_actual FROM public.config WHERE clave = v_clave FOR UPDATE;
  v_actual := rtrim(coalesce(v_actual, ''), E' \t\r\n');
  IF EXISTS (SELECT 1 FROM regexp_split_to_table(v_actual, E'\r?\n') l WHERE lower(btrim(l)) = lower(btrim(v_linea))) THEN
    v_valor := v_actual;
  ELSIF v_actual = '' THEN v_valor := v_linea;
  ELSE v_valor := v_actual || E'\n' || v_linea;
  END IF;
  INSERT INTO public.config (clave, valor, actualizado_en) VALUES (v_clave, v_valor, now())
    ON CONFLICT (clave) DO UPDATE SET valor = EXCLUDED.valor, actualizado_en = EXCLUDED.actualizado_en;
  UPDATE public.descartes_ia SET excepcion = p_linea, excepcion_tipo = p_tipo,
    excepcion_por = lower(auth.jwt()->>'email'), excepcion_en = now() WHERE id = p_id RETURNING * INTO fila;
  RETURN fila;
END $$;


--
-- Name: clave_entidad(text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.clave_entidad(texto text) RETURNS text
    LANGUAGE sql IMMUTABLE
    SET search_path TO ''
    AS $$
  select btrim(regexp_replace(regexp_replace(
    translate(
      translate(
        regexp_replace(regexp_replace(coalesce(texto, ''), '^\[(PRUEBA|SIN DISCOVER)\]\s*', '', 'i'), '\s*\([^)]*\)', '', 'g'),
        'ABCDEFGHIJKLMNOPQRSTUVWXYZ', 'abcdefghijklmnopqrstuvwxyz'),
      'ÀÁÂÃÄÅÇÈÉÊËÌÍÎÏÐÑÒÓÔÕÖØÙÚÛÜÝàáâãäåçèéêëìíîïðñòóôõöøùúûüýÿĀāĂăĄąĆćĈĉĊċČčĎďĐđĒēĔĕĖėĘęĚěĜĝĞğĠġĢģĤĥĨĩĪīĬĭĮįİıĴĵĶķĹĺĻļĽľŁłŃńŅņŇňŌōŎŏŐőŔŕŖŗŘřŚśŜŝŞşŠšŢţŤťŨũŪūŬŭŮůŰűŲųŴŵŶŷŸŹźŻżŽž', 'aaaaaaceeeeiiiidnoooooouuuuyaaaaaaceeeeiiiidnoooooouuuuyyaaaaaaccccccccddddeeeeeeeeeegggggggghhiiiiiiiiiijjkkllllllllnnnnnnoooooorrrrrrssssssssttttuuuuuuuuuuuuwwyyyzzzzzz'),
    '[^a-z0-9#]+', ' ', 'g'), '\s+', ' ', 'g'));
$$;


--
-- Name: cruzar_snoop(timestamp with time zone); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.cruzar_snoop(instante timestamp with time zone DEFAULT clock_timestamp()) RETURNS jsonb
    LANGUAGE plpgsql
    SET search_path TO ''
    AS $$
declare
  a record;
  d jsonb;
  vivo boolean;
  medios_nuevo integer;
  lista_nueva text[];
  titulares_nuevo jsonb;
  prioridad_nueva text;
  revisadas integer := 0;
  actualizadas integer := 0;
begin
  perform pg_catalog.pg_advisory_xact_lock(734210, 1);
  vivo := exists (select 1 from public.snoop_articulos s where s.recibido_en >= instante - interval '2 hours');
  if not vivo then
    return jsonb_build_object('snoop_vivo', false, 'revisadas', 0, 'actualizadas', 0);
  end if;
  for a in
    select id, entidad, creada_en, medios_discover, medios_lista, titulares_seo, x_posicion, prioridad
    from public.alertas where creada_en >= instante - interval '24 hours' order by id
  loop
    revisadas := revisadas + 1;
    -- Desde 3 h antes de crear la alerta hasta ahora: así no se pierde nada aunque se ejecute pocas veces al día.
    d := public.datos_discover_desde(a.entidad, a.creada_en - interval '3 hours', instante);
    medios_nuevo := greatest(a.medios_discover, (d->>'medios')::integer);
    lista_nueva := (a.medios_lista || array(
      select m.valor from jsonb_array_elements_text(d->'lista') as m(valor) where m.valor <> all (a.medios_lista)))[1:12];
    titulares_nuevo := coalesce((
      select jsonb_agg(u.e order by u.o, u.ord) from (
        select e, 1 as o, ord from jsonb_array_elements(a.titulares_seo) with ordinality as x(e, ord)
        union all
        select e, 2 as o, ord from jsonb_array_elements(coalesce(d->'titulares', '[]'::jsonb)) with ordinality as y(e, ord)
          where not exists (select 1 from jsonb_array_elements(a.titulares_seo) as z(e2) where z.e2->>'medio' = e->>'medio')
        order by o, ord limit 3
      ) u), '[]'::jsonb);
    prioridad_nueva := case when a.prioridad = 'media' and a.x_posicion is not null and medios_nuevo <= 2 then 'alta' else a.prioridad end;
    update public.alertas t set
      medios_discover = medios_nuevo,
      medios_lista = lista_nueva,
      titulares_seo = titulares_nuevo,
      entidad = regexp_replace(t.entidad, '^\[SIN DISCOVER\]\s*', '', 'i'),
      prioridad = prioridad_nueva
    where t.id = a.id
      and (t.medios_discover <> medios_nuevo
        or t.medios_lista is distinct from lista_nueva
        or t.titulares_seo is distinct from titulares_nuevo
        or t.entidad ~* '^\[SIN DISCOVER\]'
        or t.prioridad is distinct from prioridad_nueva);
    if found then actualizadas := actualizadas + 1; end if;
  end loop;
  return jsonb_build_object('snoop_vivo', true, 'revisadas', revisadas, 'actualizadas', actualizadas);
end;
$$;


--
-- Name: datos_discover(text, timestamp with time zone); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.datos_discover(nombre text, instante timestamp with time zone) RETURNS jsonb
    LANGUAGE sql STABLE
    SET search_path TO ''
    AS $$
  select public.datos_discover_desde(nombre, instante - interval '3 hours', instante);
$$;


--
-- Name: datos_discover_desde(text, timestamp with time zone, timestamp with time zone); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.datos_discover_desde(nombre text, desde timestamp with time zone, instante timestamp with time zone) RETURNS jsonb
    LANGUAGE plpgsql STABLE
    SET search_path TO ''
    AS $$
declare
  clave text := public.clave_entidad(coalesce(nombre, ''));
  vacias constant text[] := array['de','del','la','el','los','las','y','e','en','con','por','para','al'];
  comunes constant text[] := array['sanchez','garcia','lopez','martinez','gonzalez','rodriguez','fernandez','perez','gomez','martin','jimenez','ruiz','hernandez','diaz','moreno','alvarez','munoz','romero','alonso','gutierrez','navarro','torres','dominguez','vazquez','ramos','ramirez','serrano','blanco','suarez','molina','morales','ortega','delgado','castro','ortiz','rubio','marin','nunez','medina','garrido','santos','castillo','cortes','lozano','guerrero','prieto','mendez','calvo','gallego','vidal','herrera','flores','iglesias'];
  tokens text[];
  apellido text;
  vivo boolean;
  lista text[];
  titulares jsonb;
  total integer;
begin
  vivo := exists (select 1 from public.snoop_articulos s where s.recibido_en >= instante - interval '2 hours');
  if not vivo or clave = '' or left(clave, 1) = '#' then
    return jsonb_build_object('vivo', vivo, 'medios', 0, 'lista', '[]'::jsonb, 'titulares', '[]'::jsonb);
  end if;
  select coalesce(array_agg(t order by pos), '{}'::text[]) into tokens
    from unnest(string_to_array(clave, ' ')) with ordinality as u(t, pos)
    where length(t) >= 3 and t <> all (vacias);
  if cardinality(tokens) >= 2 then
    apellido := tokens[cardinality(tokens)];
    if length(apellido) < 5 or apellido = any (comunes) then apellido := null; end if;
  end if;
  with c as (
    select s.medio, s.titular, s.recibido_en
    from public.snoop_articulos s
    where s.recibido_en >= desde and s.recibido_en <= instante
      and (position(' ' || clave || ' ' in ' ' || public.clave_entidad(coalesce(s.titular, '')) || ' ') > 0
        or (apellido is not null
            and position(' ' || apellido || ' ' in ' ' || public.clave_entidad(coalesce(s.titular, '')) || ' ') > 0))
  ), medios as (
    select medio, min(recibido_en) as primero from c group by medio
  ), ultimos as (
    select distinct on (medio) medio, titular, recibido_en from c order by medio, recibido_en desc
  )
  select
    coalesce((select array_agg(m.medio order by m.primero) from (select medio, primero from medios order by primero limit 12) m), '{}'::text[]),
    coalesce((select jsonb_agg(jsonb_build_object('medio', u.medio, 'titular', u.titular) order by u.recibido_en desc)
              from (select medio, titular, recibido_en from ultimos order by recibido_en desc limit 3) u), '[]'::jsonb),
    (select count(*) from medios)::integer
  into lista, titulares, total;
  return jsonb_build_object('vivo', true, 'medios', total, 'lista', to_jsonb(lista), 'titulares', titulares);
end;
$$;


--
-- Name: entidades_equivalentes(text, text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.entidades_equivalentes(a text, b text) RETURNS boolean
    LANGUAGE plpgsql IMMUTABLE
    SET search_path TO ''
    AS $$
declare
  ka text := public.clave_entidad(a);
  kb text := public.clave_entidad(b);
  pa text := public.parentesis_entidad(a);
  pb text := public.parentesis_entidad(b);
  vacias constant text[] := array['de','del','la','el','los','las','y','e','en','con','por','para','al'];
  oa text[];
  ob text[];
  ta text[];
  tb text[];
  corto_ord text[];
  largo_ord text[];
  cantidad_corto integer;
  cantidad_largo integer;
  i integer;
begin
  if ka = '' or kb = '' then return false; end if;
  if pa <> '' and pb <> '' and pa <> pb then return false; end if;
  if ka = kb then return true; end if;
  select coalesce(array_agg(t order by pos), '{}'::text[]) into oa
    from unnest(string_to_array(ka, ' ')) with ordinality as u(t, pos) where length(t) >= 3 and t <> all (vacias);
  select coalesce(array_agg(t order by pos), '{}'::text[]) into ob
    from unnest(string_to_array(kb, ' ')) with ordinality as u(t, pos) where length(t) >= 3 and t <> all (vacias);
  select coalesce(array_agg(distinct x), '{}'::text[]) into ta from unnest(oa) as x;
  select coalesce(array_agg(distinct x), '{}'::text[]) into tb from unnest(ob) as x;
  if cardinality(ta) = 0 or cardinality(tb) = 0 then return false; end if;
  if ta @> tb and tb @> ta then return true; end if;
  if cardinality(ta) <= cardinality(tb) then
    corto_ord := oa; largo_ord := ob;
  else
    corto_ord := ob; largo_ord := oa;
  end if;
  cantidad_corto := cardinality(corto_ord);
  cantidad_largo := cardinality(largo_ord);
  if length(array_to_string(corto_ord, '')) < 5 then return false; end if;
  if cantidad_corto = 1 then
    return corto_ord[1] = largo_ord[cantidad_largo];
  end if;
  for i in 1 .. (cantidad_largo - cantidad_corto + 1) loop
    if largo_ord[i : i + cantidad_corto - 1] = corto_ord then return true; end if;
  end loop;
  return false;
end;
$$;


--
-- Name: es_admin(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.es_admin() RETURNS boolean
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
  SELECT public.es_equipo() AND EXISTS (SELECT 1 FROM public.equipo_roles WHERE lower(email) = lower(auth.jwt()->>'email') AND rol = 'admin')
$$;


--
-- Name: es_equipo(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.es_equipo() RETURNS boolean
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
  select exists (select 1 from public.equipo where email = auth.jwt()->>'email');
$$;


--
-- Name: fusionar_alerta_reciente(jsonb, timestamp with time zone); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.fusionar_alerta_reciente(fila jsonb, instante timestamp with time zone) RETURNS jsonb
    LANGUAGE plpgsql
    SET search_path TO ''
    AS $_$
declare
  nombre text := coalesce(fila->>'entidad', '');
  clave text := public.clave_entidad(coalesce(fila->>'entidad', ''));
  ids bigint[];
  exactas bigint[];
  destino bigint;
  actual public.alertas%rowtype;
  x_pos integer;
  x_des timestamptz;
  trends_vol text;
  w_vis integer;
  w_rat numeric;
  aporta_x boolean := false;
  aporta_trends boolean := false;
  aporta_wiki boolean := false;
  fuentes text[] := '{}'::text[];
begin
  if clave = '' then return null; end if;
  select array_agg(a.id order by a.id) into ids from public.alertas a
    where a.creada_en >= instante - interval '24 hours' and public.entidades_equivalentes(a.entidad, nombre);
  if ids is null then return null; end if;
  -- «Idénticas»: mismo nombre y también los mismos paréntesis. Con dos homónimas ("(política)" y "(cantante)") y una
  -- candidata sin paréntesis no hay ninguna idéntica: es ambiguo y no se combina.
  select array_agg(a.id order by a.id) into exactas from public.alertas a
    where a.id = any (ids) and public.clave_entidad(a.entidad) = clave
      and public.parentesis_entidad(a.entidad) = public.parentesis_entidad(nombre);
  if exactas is not null then
    destino := exactas[cardinality(exactas)];
  elsif cardinality(ids) = 1 then
    destino := ids[1];
  else
    return null;
  end if;
  select * into actual from public.alertas where id = destino for update;

  if (fila->>'x_posicion') ~ '^[0-9]{1,3}$' then x_pos := (fila->>'x_posicion')::integer; end if;
  if (fila->>'x_desde') ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9:.]+(Z|[+-][0-9]{2}:?[0-9]{2})$' then
    begin
      x_des := (fila->>'x_desde')::timestamptz;
    exception when others then
      x_des := null;
    end;
  end if;
  if x_pos is not null and actual.x_posicion is null then
    aporta_x := true;
    fuentes := array_append(fuentes, 'X (puesto ' || x_pos::text || ')');
  end if;

  trends_vol := nullif(trim(coalesce(fila->>'trends_crecimiento', '')), '');
  if trends_vol is not null and coalesce(fila->>'trends_activo', 'true') <> 'false'
     and (not actual.trends_activo or actual.trends_crecimiento is null) then
    aporta_trends := true;
    fuentes := array_append(fuentes, 'Google Trends (' || trends_vol || ')');
  end if;

  if (fila->>'wikipedia_visitas') ~ '^[0-9]{1,9}$' then w_vis := (fila->>'wikipedia_visitas')::integer; end if;
  if (fila->>'wikipedia_ratio') ~ '^[0-9]{1,6}(\.[0-9]+)?$' then w_rat := (fila->>'wikipedia_ratio')::numeric; end if;
  if w_rat is not null and actual.wikipedia_ratio is null then
    aporta_wiki := true;
    fuentes := array_append(fuentes, 'Wikipedia (×' || w_rat::text || ')');
  end if;

  if not (aporta_x or aporta_trends or aporta_wiki) then
    return jsonb_build_object('resultado', 'ya_avisada', 'id', destino);
  end if;

  update public.alertas a set
    x_posicion = case when aporta_x then x_pos else a.x_posicion end,
    x_desde = case when aporta_x then x_des else a.x_desde end,
    trends_activo = case when aporta_trends then true else a.trends_activo end,
    trends_crecimiento = case when aporta_trends then trends_vol else a.trends_crecimiento end,
    wikipedia_visitas = case when aporta_wiki then coalesce(w_vis, a.wikipedia_visitas) else a.wikipedia_visitas end,
    wikipedia_ratio = case when aporta_wiki then w_rat else a.wikipedia_ratio end,
    contexto = a.contexto || ' · También en ' || array_to_string(fuentes, ', '),
    seccion_sugerida = case
      when coalesce(trim(a.seccion_sugerida), '') in ('', 'Sin sugerir')
       and coalesce(trim(fila->>'seccion_sugerida'), '') not in ('', 'Sin sugerir')
      then fila->>'seccion_sugerida' else a.seccion_sugerida end,
    motivo_afinidad = case
      when a.motivo_afinidad like 'Sin %' and coalesce(fila->>'motivo_afinidad', '') like 'Encaja%'
      then fila->>'motivo_afinidad' else a.motivo_afinidad end
  where a.id = destino;
  return jsonb_build_object('resultado', 'combinada', 'id', destino, 'fuentes', to_jsonb(fuentes));
end;
$_$;


--
-- Name: guardar_alertas_trends_atomicas(jsonb); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.guardar_alertas_trends_atomicas(candidatas jsonb) RETURNS jsonb
    LANGUAGE plpgsql
    SET search_path TO ''
    AS $_$
declare
  instante timestamptz;
  inicio_dia timestamptz;
  fin_dia timestamptz;
  hora numeric;
  inicio numeric;
  fin numeric;
  maximo integer;
  ajustes jsonb;
  total_antes integer;
  fila jsonb;
  nombre text;
  motivo text;
  fusion jsonb;
  creada record;
  valor_x_desde timestamptz;
  datos jsonb;
  creadas jsonb := '[]'::jsonb;
  combinadas jsonb := '[]'::jsonb;
  descartadas jsonb := '[]'::jsonb;
begin
  if candidatas is null or jsonb_typeof(candidatas) <> 'array' then
    raise exception 'Las candidatas deben ser una lista';
  end if;
  if jsonb_array_length(candidatas) > 40 then
    raise exception 'Máximo cuarenta candidatas por ejecución';
  end if;
  -- One transaction covers the lock, fresh checks and the complete batch.
  perform pg_catalog.pg_advisory_xact_lock(734210, 1);
  instante := clock_timestamp();
  inicio_dia := date_trunc('day', instante at time zone 'Europe/Madrid') at time zone 'Europe/Madrid';
  fin_dia := (date_trunc('day', instante at time zone 'Europe/Madrid') + interval '1 day') at time zone 'Europe/Madrid';
  hora := extract(epoch from (instante at time zone 'Europe/Madrid')::time) / 3600;
  select jsonb_object_agg(c.clave, c.valor) into ajustes
  from (select clave, valor from public.config
        where clave in ('max_alertas_dia', 'hora_inicio', 'hora_fin') for share) c;
  if ajustes is null or not (ajustes ?& array['max_alertas_dia','hora_inicio','hora_fin'])
     or coalesce(trim(ajustes->>'max_alertas_dia'), '') = ''
     or coalesce(trim(ajustes->>'hora_inicio'), '') = ''
     or coalesce(trim(ajustes->>'hora_fin'), '') = '' then
    raise exception 'Configuración de horario o máximo diario no válida';
  end if;
  maximo := (ajustes->>'max_alertas_dia')::numeric::integer;
  inicio := (ajustes->>'hora_inicio')::numeric;
  fin := (ajustes->>'hora_fin')::numeric;
  if (ajustes->>'max_alertas_dia')::numeric <> maximo or maximo < 0 or maximo > 100000
     or inicio < 0 or inicio >= 24 or fin <= 0 or fin > 24
     or inicio = 'NaN'::numeric or fin = 'NaN'::numeric then
    raise exception 'Configuración de horario o máximo diario no válida';
  end if;
  select count(*) into total_antes from public.alertas
    where creada_en >= inicio_dia and creada_en < fin_dia;
  for fila in select value from jsonb_array_elements(candidatas) loop
    nombre := trim(regexp_replace(coalesce(fila->>'entidad', ''), '^\[(PRUEBA|SIN DISCOVER)\]\s*', '', 'i'));
    motivo := null;
    if public.clave_entidad(nombre) = '' then
      motivo := 'sin_termino';
    else
      -- Combinar no crea alertas nuevas: se permite aunque sea fuera de horario o se haya llegado al tope.
      fusion := public.fusionar_alerta_reciente(fila, instante);
      if fusion is not null then
        if fusion->>'resultado' = 'combinada' then
          combinadas := combinadas || jsonb_build_array(jsonb_build_object(
            'id', (fusion->>'id')::bigint,
            'entidad', (select a.entidad from public.alertas a where a.id = (fusion->>'id')::bigint),
            'candidata', nombre, 'fuentes', fusion->'fuentes'));
          continue;
        end if;
        motivo := 'ya_avisada';
      else
        datos := public.datos_discover(nombre, instante);
        if (datos->>'vivo')::boolean and (datos->>'medios')::integer >= 6 then
          -- Con Snoop vivo y 6 o más medios ya en Discover llegaríamos tarde: no se crea, solo se registra.
          motivo := 'ya_en_discover';
        elsif not (case when inicio <= fin then hora >= inicio and hora < fin else hora >= inicio or hora < fin end) then
          motivo := 'fuera_de_horario';
        elsif total_antes + jsonb_array_length(creadas) >= maximo then
          motivo := 'tope_diario';
        elsif jsonb_array_length(creadas) >= 3 then
          motivo := 'limite_ejecucion';
        end if;
      end if;
    end if;
    if motivo is not null then
      descartadas := descartadas || jsonb_build_array(jsonb_build_object('termino', nombre, 'motivo', motivo));
      continue;
    end if;
    -- Hora de entrada en X: solo una fecha ISO válida con zona horaria; si falla la conversión, queda vacía.
    valor_x_desde := null;
    if fila->>'x_desde' ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9:.]+(Z|[+-][0-9]{2}:?[0-9]{2})$' then
      begin
        valor_x_desde := (fila->>'x_desde')::timestamptz;
      exception when others then
        valor_x_desde := null;
      end;
    end if;
    insert into public.alertas (creada_en, entidad, contexto, prioridad, trends_activo, trends_crecimiento,
      x_posicion, x_desde, medios_discover, medios_lista, titulares_seo, angulo, seccion_sugerida, motivo_afinidad, estado)
    values (instante, case when (datos->>'vivo')::boolean then regexp_replace(fila->>'entidad', '^\[SIN DISCOVER\]\s*', '', 'i') else fila->>'entidad' end, coalesce(fila->>'contexto', ''), case when (datos->>'vivo')::boolean and fila->>'x_posicion' ~ '^[0-9]{1,3}$' and (datos->>'medios')::integer <= 2 then 'alta' else 'media' end,
      case when fila->>'trends_activo' = 'false' then false else true end,
      fila->>'trends_crecimiento',
      case when fila->>'x_posicion' ~ '^[0-9]{1,3}$' then (fila->>'x_posicion')::int else null end,
      valor_x_desde,
      (datos->>'medios')::integer, array(select jsonb_array_elements_text(datos->'lista')), datos->'titulares', coalesce(fila->>'angulo', ''),
      coalesce(fila->>'seccion_sugerida', ''), coalesce(fila->>'motivo_afinidad', ''), 'pendiente')
    returning id, entidad, contexto into creada;
    creadas := creadas || jsonb_build_array(to_jsonb(creada));
  end loop;
  return jsonb_build_object('creadas', creadas, 'combinadas', combinadas, 'descartadas', descartadas,
    'total_hoy_antes', total_antes, 'total_hoy_despues', total_antes + jsonb_array_length(creadas), 'max_alertas_dia', maximo);
end;
$_$;


--
-- Name: guardar_alertas_wikipedia_atomicas(jsonb); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.guardar_alertas_wikipedia_atomicas(candidatas jsonb) RETURNS jsonb
    LANGUAGE plpgsql
    SET search_path TO ''
    AS $$
declare
  instante timestamptz;
  inicio_dia timestamptz;
  fin_dia timestamptz;
  hora numeric;
  inicio numeric;
  fin numeric;
  maximo integer;
  ajustes jsonb;
  total_antes integer;
  fila jsonb;
  nombre text;
  motivo text;
  fusion jsonb;
  creada record;
  datos jsonb;
  creadas jsonb := '[]'::jsonb;
  combinadas jsonb := '[]'::jsonb;
  descartadas jsonb := '[]'::jsonb;
begin
  if candidatas is null or jsonb_typeof(candidatas) <> 'array' then
    raise exception 'Las candidatas deben ser una lista';
  end if;
  if jsonb_array_length(candidatas) > 40 then
    raise exception 'Máximo cuarenta candidatas por ejecución';
  end if;
  -- Same lock as Trends: both sources share the daily cap and deduplication.
  perform pg_catalog.pg_advisory_xact_lock(734210, 1);
  instante := clock_timestamp();
  inicio_dia := date_trunc('day', instante at time zone 'Europe/Madrid') at time zone 'Europe/Madrid';
  fin_dia := (date_trunc('day', instante at time zone 'Europe/Madrid') + interval '1 day') at time zone 'Europe/Madrid';
  hora := extract(epoch from (instante at time zone 'Europe/Madrid')::time) / 3600;
  select jsonb_object_agg(c.clave, c.valor) into ajustes
  from (select clave, valor from public.config
    where clave in ('max_alertas_dia', 'hora_inicio', 'hora_fin') for share) c;
  if ajustes is null or not (ajustes ?& array['max_alertas_dia','hora_inicio','hora_fin'])
    or coalesce(trim(ajustes->>'max_alertas_dia'), '') = ''
    or coalesce(trim(ajustes->>'hora_inicio'), '') = ''
    or coalesce(trim(ajustes->>'hora_fin'), '') = '' then
    raise exception 'Configuración de horario o máximo diario no válida';
  end if;
  maximo := (ajustes->>'max_alertas_dia')::numeric::integer;
  inicio := (ajustes->>'hora_inicio')::numeric;
  fin := (ajustes->>'hora_fin')::numeric;
  if (ajustes->>'max_alertas_dia')::numeric <> maximo or maximo < 0 or maximo > 100000
    or inicio < 0 or inicio >= 24 or fin <= 0 or fin > 24
    or inicio = 'NaN'::numeric or fin = 'NaN'::numeric then
    raise exception 'Configuración de horario o máximo diario no válida';
  end if;
  select count(*) into total_antes from public.alertas
    where creada_en >= inicio_dia and creada_en < fin_dia;
  for fila in select value from jsonb_array_elements(candidatas) loop
    nombre := trim(regexp_replace(coalesce(fila->>'entidad', ''), '^\[(PRUEBA|SIN DISCOVER)\]\s*', '', 'i'));
    motivo := null;
    if public.clave_entidad(nombre) = '' then
      motivo := 'sin_termino';
    else
      fusion := public.fusionar_alerta_reciente(fila, instante);
      if fusion is not null then
        if fusion->>'resultado' = 'combinada' then
          combinadas := combinadas || jsonb_build_array(jsonb_build_object(
            'id', (fusion->>'id')::bigint,
            'entidad', (select a.entidad from public.alertas a where a.id = (fusion->>'id')::bigint),
            'candidata', nombre, 'fuentes', fusion->'fuentes'));
          continue;
        end if;
        motivo := 'ya_avisada';
      else
        datos := public.datos_discover(nombre, instante);
        if (datos->>'vivo')::boolean and (datos->>'medios')::integer >= 6 then
          -- Con Snoop vivo y 6 o más medios ya en Discover llegaríamos tarde: no se crea, solo se registra.
          motivo := 'ya_en_discover';
        elsif not (case when inicio <= fin then hora >= inicio and hora < fin else hora >= inicio or hora < fin end) then
          motivo := 'fuera_de_horario';
        elsif total_antes + jsonb_array_length(creadas) >= maximo then
          motivo := 'tope_diario';
        elsif jsonb_array_length(creadas) >= 3 then
          motivo := 'limite_ejecucion';
        end if;
      end if;
    end if;
    if motivo is not null then
      descartadas := descartadas || jsonb_build_array(jsonb_build_object('termino', nombre, 'motivo', motivo));
      continue;
    end if;
    insert into public.alertas (creada_en, entidad, contexto, prioridad, trends_activo, trends_crecimiento,
      wikipedia_visitas, wikipedia_ratio,
      x_posicion, x_desde, medios_discover, medios_lista, titulares_seo, angulo, seccion_sugerida, motivo_afinidad, estado)
    values (instante, case when (datos->>'vivo')::boolean then regexp_replace(fila->>'entidad', '^\[SIN DISCOVER\]\s*', '', 'i') else fila->>'entidad' end, coalesce(fila->>'contexto', ''), 'media', false, null,
      (fila->>'wikipedia_visitas')::integer, (fila->>'wikipedia_ratio')::numeric,
      null, null, (datos->>'medios')::integer, array(select jsonb_array_elements_text(datos->'lista')), datos->'titulares', coalesce(fila->>'angulo', ''),
      coalesce(fila->>'seccion_sugerida', ''), coalesce(fila->>'motivo_afinidad', ''), 'pendiente')
    returning id, entidad, contexto into creada;
    creadas := creadas || jsonb_build_array(to_jsonb(creada));
  end loop;
  return jsonb_build_object('creadas', creadas, 'combinadas', combinadas, 'descartadas', descartadas,
    'total_hoy_antes', total_antes, 'total_hoy_despues', total_antes + jsonb_array_length(creadas), 'max_alertas_dia', maximo);
end;
$$;


--
-- Name: liberar_bloqueo_radar(text, uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.liberar_bloqueo_radar(trabajo text, propietario uuid) RETURNS boolean
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
BEGIN
  IF trabajo NOT IN ('x-ingesta', 'trends-a-alertas', 'wikipedia-a-alertas') OR propietario IS NULL THEN RAISE EXCEPTION 'Trabajo no permitido'; END IF;
  DELETE FROM public.config WHERE clave = '__job_lock_' || trabajo
    AND CASE WHEN left(valor, 1) = '{' THEN valor::jsonb->>'propietario' ELSE valor END = propietario::text;
  RETURN FOUND;
END; $$;


--
-- Name: limpiar_piezas_publicadas(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.limpiar_piezas_publicadas() RETURNS void
    LANGUAGE sql SECURITY DEFINER
    SET search_path TO ''
    AS $$
  delete from public.piezas_publicadas where publicada_en < now() - interval '14 days';
$$;


--
-- Name: limpiar_snoop(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.limpiar_snoop() RETURNS void
    LANGUAGE sql SECURITY DEFINER
    SET search_path TO ''
    AS $$
  delete from public.snoop_articulos where recibido_en < now() - interval '30 days';
$$;


--
-- Name: limpiar_trends(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.limpiar_trends() RETURNS void
    LANGUAGE sql SECURITY DEFINER
    SET search_path TO ''
    AS $$
  delete from public.trends where capturado_en < now() - interval '30 days';
$$;


--
-- Name: limpiar_wikipedia_picos(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.limpiar_wikipedia_picos() RETURNS void
    LANGUAGE sql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$ DELETE FROM public.wikipedia_picos WHERE capturado_en < now() - interval '30 days'; $$;


--
-- Name: limpiar_x_tendencias(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.limpiar_x_tendencias() RETURNS void
    LANGUAGE sql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$ DELETE FROM public.x_tendencias WHERE capturado_en < now() - interval '30 days'; $$;


--
-- Name: marcar_descarte(bigint, boolean, text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.marcar_descarte(p_id bigint, p_marcar boolean, p_nota text) RETURNS public.descartes_ia
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
DECLARE fila public.descartes_ia; v_nota text;
BEGIN
  IF public.es_equipo() IS NOT TRUE THEN RAISE EXCEPTION 'Sin permiso'; END IF;
  IF p_marcar THEN
    v_nota := nullif(left(btrim(regexp_replace(coalesce(p_nota, ''), '\s+', ' ', 'g')), 500), '');
    UPDATE public.descartes_ia SET veredicto = 'deberia_pasar', veredicto_por = lower(auth.jwt()->>'email'),
      veredicto_en = now(), nota = v_nota WHERE id = p_id RETURNING * INTO fila;
  ELSE
    UPDATE public.descartes_ia SET veredicto = NULL, veredicto_por = NULL, veredicto_en = NULL, nota = NULL
      WHERE id = p_id RETURNING * INTO fila;
  END IF;
  IF fila.id IS NULL THEN RAISE EXCEPTION 'Descarte no encontrado'; END IF;
  RETURN fila;
END $$;


--
-- Name: parentesis_entidad(text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.parentesis_entidad(texto text) RETURNS text
    LANGUAGE sql IMMUTABLE
    SET search_path TO ''
    AS $$
  select coalesce(string_agg(public.clave_entidad(m[1]), ' ' order by ord), '')
  from regexp_matches(coalesce(texto, ''), '\(([^)]*)\)', 'g') with ordinality as t(m, ord);
$$;


--
-- Name: puntuar_alerta(text, timestamp with time zone, integer, timestamp with time zone, boolean, text, numeric, integer, text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.puntuar_alerta(entidad text, creada_en timestamp with time zone, x_posicion integer, x_desde timestamp with time zone, trends_activo boolean, trends_crecimiento text, wikipedia_ratio numeric, medios_discover integer, motivo_afinidad text, OUT puntos integer, OUT prioridad text) RETURNS record
    LANGUAGE plpgsql STABLE
    SET search_path TO ''
    AS $$
declare
  volumen numeric;
  fuentes integer;
  afin boolean;
  medio boolean;
begin
  puntos := 0;
  if x_posicion is not null then
    puntos := puntos + case when x_posicion <= 5 then 3 when x_posicion <= 15 then 2 else 1 end;
    if x_desde is not null and creada_en is not null and x_desde >= creada_en - interval '90 minutes' then
      puntos := puntos + 1;
    end if;
  end if;
  volumen := case when coalesce(trends_activo, false) then public.volumen_numerico(trends_crecimiento) else 0 end;
  puntos := puntos + case when volumen >= 20000 then 3 when volumen >= 5000 then 2 when volumen >= 1000 then 1 else 0 end;
  puntos := puntos + case when wikipedia_ratio >= 10 then 3 when wikipedia_ratio >= 5 then 2
                          when wikipedia_ratio >= 3 then 1 else 0 end;
  fuentes := (x_posicion is not null)::integer + coalesce(trends_activo, false)::integer
             + (wikipedia_ratio is not null)::integer;
  if fuentes >= 2 then puntos := puntos + fuentes - 1; end if;
  if coalesce(entidad, '') !~* '^\[SIN DISCOVER\]' then
    puntos := puntos + case when coalesce(medios_discover, 0) <= 2 then 1 else -2 end;
  end if;
  afin := coalesce(motivo_afinidad, '') like 'Encaja por reglas%' or coalesce(motivo_afinidad, '') like 'Encaja (IA, alto)%';
  medio := not afin and coalesce(motivo_afinidad, '') like 'Encaja (IA, medio)%';
  if afin then
    puntos := puntos + 3;
  elsif medio then
    puntos := puntos + 1;
  elsif btrim(regexp_replace(coalesce(entidad, ''), '^\[(PRUEBA|SIN DISCOVER)\]\s*', '', 'i')) like '#%' then
    puntos := puntos - 1;
  end if;
  prioridad := case when puntos >= 5 and (afin or fuentes >= 2)
                          and (coalesce(entidad, '') ~* '^\[SIN DISCOVER\]' or coalesce(medios_discover, 0) <= 2)
                    then 'alta' else 'media' end;
end;
$$;


--
-- Name: volumen_numerico(text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.volumen_numerico(valor text) RETURNS numeric
    LANGUAGE sql IMMUTABLE
    SET search_path TO ''
    AS $_$
  select coalesce(case
    when m is null then 0
    when m[2] <> '' and m[1] ~ '^[0-9]+([.,][0-9]+)?$' then
      replace(m[1], ',', '.')::numeric * case upper(m[2]) when 'K' then 1000 when 'M' then 1000000 else 1000000000 end
    when m[2] = '' then nullif(regexp_replace(m[1], '[.,]', '', 'g'), '')::numeric
    else 0 end, 0)
  from (select pg_catalog.regexp_match(coalesce(valor, ''), '^\s*([0-9.,]+)\s*([KMBkmb]?)\s*\+?\s*$') as m) s;
$_$;


--
-- Name: alertas; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.alertas (
    id bigint NOT NULL,
    creada_en timestamp with time zone DEFAULT now() NOT NULL,
    entidad text NOT NULL,
    contexto text DEFAULT ''::text NOT NULL,
    prioridad text NOT NULL,
    x_posicion integer,
    x_desde timestamp with time zone,
    trends_activo boolean DEFAULT false NOT NULL,
    trends_crecimiento text,
    medios_discover integer DEFAULT 0 NOT NULL,
    medios_lista text[] DEFAULT '{}'::text[] NOT NULL,
    titulares_seo jsonb DEFAULT '[]'::jsonb NOT NULL,
    angulo text DEFAULT ''::text NOT NULL,
    seccion_sugerida text DEFAULT ''::text NOT NULL,
    motivo_afinidad text DEFAULT ''::text NOT NULL,
    estado text DEFAULT 'pendiente'::text NOT NULL,
    pieza_url text,
    estado_actualizado_en timestamp with time zone,
    estado_por text,
    wikipedia_visitas integer,
    wikipedia_ratio numeric,
    motivo_ruido text,
    no_cubrimos text,
    no_cubrimos_por text,
    no_cubrimos_en timestamp with time zone,
    CONSTRAINT alertas_estado_check CHECK ((estado = ANY (ARRAY['pendiente'::text, 'util'::text, 'ruido'::text, 'publicada'::text]))),
    CONSTRAINT alertas_motivo_ruido_check CHECK (((motivo_ruido IS NULL) OR (motivo_ruido = ANY (ARRAY['no_es_tema'::text, 'tarde'::text, 'ya_lo_teniamos'::text, 'nombre_confundido'::text])))),
    CONSTRAINT alertas_no_cubrimos_check CHECK (((no_cubrimos IS NULL) OR (length(no_cubrimos) <= 300))),
    CONSTRAINT alertas_prioridad_check CHECK ((prioridad = ANY (ARRAY['alta'::text, 'media'::text])))
);


--
-- Name: alertas_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.alertas ALTER COLUMN id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME public.alertas_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: autoridad_discover; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.autoridad_discover (
    id bigint NOT NULL,
    url text NOT NULL,
    clics integer NOT NULL,
    desde date NOT NULL,
    hasta date NOT NULL,
    cargado_en timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT autoridad_discover_check CHECK ((hasta >= desde)),
    CONSTRAINT autoridad_discover_clics_check CHECK ((clics >= 0)),
    CONSTRAINT autoridad_discover_url_check CHECK (((url ~ '^https://'::text) AND (length(url) <= 2000)))
);


--
-- Name: autoridad_discover_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.autoridad_discover ALTER COLUMN id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME public.autoridad_discover_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: config; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.config (
    clave text NOT NULL,
    valor text,
    actualizado_en timestamp with time zone DEFAULT now()
);


--
-- Name: descartes_ia_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.descartes_ia ALTER COLUMN id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME public.descartes_ia_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: equipo; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.equipo (
    email text NOT NULL,
    recibe_resumen boolean DEFAULT false NOT NULL
);


--
-- Name: equipo_roles; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.equipo_roles (
    email text NOT NULL,
    rol text NOT NULL,
    CONSTRAINT equipo_roles_rol_check CHECK ((rol = 'admin'::text))
);


--
-- Name: exclusiones; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.exclusiones (
    id bigint NOT NULL,
    tipo text,
    valor text NOT NULL,
    motivo text,
    activo boolean DEFAULT true,
    CONSTRAINT exclusiones_tipo_check CHECK ((tipo = ANY (ARRAY['tema'::text, 'categoria'::text])))
);


--
-- Name: exclusiones_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.exclusiones ALTER COLUMN id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME public.exclusiones_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: feedback; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.feedback (
    id bigint NOT NULL,
    alerta_id bigint,
    usuario text,
    valoracion text,
    canal text,
    creado_en timestamp with time zone DEFAULT now(),
    CONSTRAINT feedback_canal_check CHECK ((canal = ANY (ARRAY['telegram'::text, 'panel'::text]))),
    CONSTRAINT feedback_valoracion_check CHECK ((valoracion = ANY (ARRAY['util'::text, 'ruido'::text, 'publicada'::text])))
);


--
-- Name: feedback_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.feedback ALTER COLUMN id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME public.feedback_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: medios_referencia; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.medios_referencia (
    dominio text NOT NULL,
    nombre text,
    top5 boolean DEFAULT false,
    activo boolean DEFAULT true
);


--
-- Name: piezas_publicadas; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.piezas_publicadas (
    id bigint NOT NULL,
    url text NOT NULL,
    titulo text NOT NULL,
    publicada_en timestamp with time zone NOT NULL,
    capturada_en timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: piezas_publicadas_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.piezas_publicadas ALTER COLUMN id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME public.piezas_publicadas_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: resumenes_email; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.resumenes_email (
    id bigint NOT NULL,
    tipo text DEFAULT 'programado'::text NOT NULL,
    franja text,
    enviado_en timestamp with time zone DEFAULT now() NOT NULL,
    desde timestamp with time zone NOT NULL,
    hasta timestamp with time zone NOT NULL,
    num_alertas integer DEFAULT 0 NOT NULL,
    ok boolean,
    error text,
    CONSTRAINT resumenes_email_tipo_check CHECK ((tipo = ANY (ARRAY['programado'::text, 'prueba'::text])))
);


--
-- Name: resumenes_email_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.resumenes_email ALTER COLUMN id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME public.resumenes_email_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: snoop_articulos; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.snoop_articulos (
    id bigint NOT NULL,
    url text NOT NULL,
    medio text NOT NULL,
    titular text,
    entradilla text,
    alerta text,
    recibido_en timestamp with time zone DEFAULT now(),
    CONSTRAINT snoop_articulos_medio_check CHECK (((medio !~ '^www\.'::text) AND (medio !~ '[/ :]'::text)))
);


--
-- Name: snoop_articulos_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.snoop_articulos ALTER COLUMN id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME public.snoop_articulos_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: subscriptions; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.subscriptions (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    stripe_subscription_id text NOT NULL,
    stripe_customer_id text NOT NULL,
    price_id text NOT NULL,
    status text NOT NULL,
    current_period_end timestamp with time zone,
    cancel_at_period_end boolean DEFAULT false NOT NULL,
    environment text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT subscriptions_environment_check CHECK ((environment = ANY (ARRAY['sandbox'::text, 'live'::text])))
);


--
-- Name: TABLE subscriptions; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.subscriptions IS 'DEPRECATED: Premium retirado junto con la integración de Stripe; la aplicación ya no lee ni escribe esta tabla.';


--
-- Name: trends; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.trends (
    id bigint NOT NULL,
    capturado_en timestamp with time zone DEFAULT now(),
    termino text,
    volumen text,
    empezo_en timestamp with time zone,
    noticias jsonb DEFAULT '[]'::jsonb
);


--
-- Name: trends_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.trends ALTER COLUMN id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME public.trends_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: uso_llm; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.uso_llm (
    id bigint NOT NULL,
    creado_en timestamp with time zone DEFAULT now(),
    prompt text,
    modelo text,
    tokens_entrada integer,
    tokens_salida integer,
    CONSTRAINT uso_llm_prompt_check CHECK ((prompt = ANY (ARRAY['entidades'::text, 'afinidad'::text, 'angulo'::text])))
);


--
-- Name: uso_llm_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.uso_llm ALTER COLUMN id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME public.uso_llm_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: wikipedia_picos; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.wikipedia_picos (
    id bigint NOT NULL,
    dia date NOT NULL,
    articulo text NOT NULL,
    visitas integer NOT NULL,
    media_previa numeric NOT NULL,
    ratio numeric NOT NULL,
    capturado_en timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: wikipedia_picos_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.wikipedia_picos ALTER COLUMN id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME public.wikipedia_picos_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: x_tendencias; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.x_tendencias (
    id bigint NOT NULL,
    capturado_en timestamp with time zone DEFAULT now(),
    posicion integer,
    nombre text,
    categoria text,
    publicaciones integer DEFAULT 0
);


--
-- Name: x_tendencias_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.x_tendencias ALTER COLUMN id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME public.x_tendencias_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: alertas alertas_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.alertas
    ADD CONSTRAINT alertas_pkey PRIMARY KEY (id);


--
-- Name: autoridad_discover autoridad_discover_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.autoridad_discover
    ADD CONSTRAINT autoridad_discover_pkey PRIMARY KEY (id);


--
-- Name: autoridad_discover autoridad_discover_url_desde_hasta_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.autoridad_discover
    ADD CONSTRAINT autoridad_discover_url_desde_hasta_key UNIQUE (url, desde, hasta);


--
-- Name: config config_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.config
    ADD CONSTRAINT config_pkey PRIMARY KEY (clave);


--
-- Name: descartes_ia descartes_ia_dia_clave_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.descartes_ia
    ADD CONSTRAINT descartes_ia_dia_clave_key UNIQUE (dia, clave);


--
-- Name: descartes_ia descartes_ia_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.descartes_ia
    ADD CONSTRAINT descartes_ia_pkey PRIMARY KEY (id);


--
-- Name: equipo equipo_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.equipo
    ADD CONSTRAINT equipo_pkey PRIMARY KEY (email);


--
-- Name: equipo_roles equipo_roles_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.equipo_roles
    ADD CONSTRAINT equipo_roles_pkey PRIMARY KEY (email, rol);


--
-- Name: exclusiones exclusiones_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.exclusiones
    ADD CONSTRAINT exclusiones_pkey PRIMARY KEY (id);


--
-- Name: feedback feedback_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.feedback
    ADD CONSTRAINT feedback_pkey PRIMARY KEY (id);


--
-- Name: medios_referencia medios_referencia_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.medios_referencia
    ADD CONSTRAINT medios_referencia_pkey PRIMARY KEY (dominio);


--
-- Name: piezas_publicadas piezas_publicadas_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.piezas_publicadas
    ADD CONSTRAINT piezas_publicadas_pkey PRIMARY KEY (id);


--
-- Name: piezas_publicadas piezas_publicadas_url_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.piezas_publicadas
    ADD CONSTRAINT piezas_publicadas_url_key UNIQUE (url);


--
-- Name: resumenes_email resumenes_email_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.resumenes_email
    ADD CONSTRAINT resumenes_email_pkey PRIMARY KEY (id);


--
-- Name: snoop_articulos snoop_articulos_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.snoop_articulos
    ADD CONSTRAINT snoop_articulos_pkey PRIMARY KEY (id);


--
-- Name: snoop_articulos snoop_articulos_url_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.snoop_articulos
    ADD CONSTRAINT snoop_articulos_url_key UNIQUE (url);


--
-- Name: subscriptions subscriptions_environment_stripe_subscription_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.subscriptions
    ADD CONSTRAINT subscriptions_environment_stripe_subscription_id_key UNIQUE (environment, stripe_subscription_id);


--
-- Name: subscriptions subscriptions_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.subscriptions
    ADD CONSTRAINT subscriptions_pkey PRIMARY KEY (id);


--
-- Name: trends trends_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.trends
    ADD CONSTRAINT trends_pkey PRIMARY KEY (id);


--
-- Name: uso_llm uso_llm_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.uso_llm
    ADD CONSTRAINT uso_llm_pkey PRIMARY KEY (id);


--
-- Name: wikipedia_picos wikipedia_picos_dia_articulo_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.wikipedia_picos
    ADD CONSTRAINT wikipedia_picos_dia_articulo_key UNIQUE (dia, articulo);


--
-- Name: wikipedia_picos wikipedia_picos_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.wikipedia_picos
    ADD CONSTRAINT wikipedia_picos_pkey PRIMARY KEY (id);


--
-- Name: x_tendencias x_tendencias_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.x_tendencias
    ADD CONSTRAINT x_tendencias_pkey PRIMARY KEY (id);


--
-- Name: alertas_creada_en_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX alertas_creada_en_idx ON public.alertas USING btree (creada_en DESC);


--
-- Name: descartes_ia_dia_puntos; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX descartes_ia_dia_puntos ON public.descartes_ia USING btree (dia DESC, puntos DESC);


--
-- Name: piezas_publicadas_fecha_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX piezas_publicadas_fecha_idx ON public.piezas_publicadas USING btree (publicada_en DESC);


--
-- Name: resumenes_email_franja_unica; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX resumenes_email_franja_unica ON public.resumenes_email USING btree (franja) WHERE (tipo = 'programado'::text);


--
-- Name: snoop_recibido_en_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX snoop_recibido_en_idx ON public.snoop_articulos USING btree (recibido_en);


--
-- Name: subscriptions_user_env; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX subscriptions_user_env ON public.subscriptions USING btree (user_id, environment);


--
-- Name: trends_capturado_en_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX trends_capturado_en_idx ON public.trends USING btree (capturado_en);


--
-- Name: x_capturado_en_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX x_capturado_en_idx ON public.x_tendencias USING btree (capturado_en);


--
-- Name: alertas alertas_prioridad_por_puntos; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER alertas_prioridad_por_puntos BEFORE INSERT OR UPDATE OF entidad, creada_en, x_posicion, x_desde, trends_activo, trends_crecimiento, wikipedia_ratio, medios_discover, motivo_afinidad, prioridad ON public.alertas FOR EACH ROW EXECUTE FUNCTION public.alertas_prioridad_por_puntos();


--
-- Name: feedback feedback_alerta_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.feedback
    ADD CONSTRAINT feedback_alerta_id_fkey FOREIGN KEY (alerta_id) REFERENCES public.alertas(id) ON DELETE CASCADE;


--
-- Name: medios_referencia admin borra medios; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "admin borra medios" ON public.medios_referencia FOR DELETE TO authenticated USING (public.es_admin());


--
-- Name: medios_referencia admin crea medios; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "admin crea medios" ON public.medios_referencia FOR INSERT TO authenticated WITH CHECK (public.es_admin());


--
-- Name: config admin edita ajustes; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "admin edita ajustes" ON public.config FOR UPDATE TO authenticated USING (((clave = ANY (ARRAY['perfil_editorial'::text, 'ambito'::text, 'excepciones'::text, 'max_alertas_dia'::text, 'umbral_alta_medios'::text, 'umbral_media_medios'::text])) AND public.es_admin())) WITH CHECK (((clave = ANY (ARRAY['perfil_editorial'::text, 'ambito'::text, 'excepciones'::text, 'max_alertas_dia'::text, 'umbral_alta_medios'::text, 'umbral_media_medios'::text])) AND public.es_admin()));


--
-- Name: medios_referencia admin edita medios; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "admin edita medios" ON public.medios_referencia FOR UPDATE TO authenticated USING (public.es_admin()) WITH CHECK (public.es_admin());


--
-- Name: config admin lee ajustes; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "admin lee ajustes" ON public.config FOR SELECT TO authenticated USING (((clave = ANY (ARRAY['perfil_editorial'::text, 'ambito'::text, 'excepciones'::text, 'max_alertas_dia'::text, 'umbral_alta_medios'::text, 'umbral_media_medios'::text])) AND public.es_admin()));


--
-- Name: medios_referencia admin lee medios; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "admin lee medios" ON public.medios_referencia FOR SELECT TO authenticated USING (public.es_admin());


--
-- Name: alertas; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.alertas ENABLE ROW LEVEL SECURITY;

--
-- Name: autoridad_discover; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.autoridad_discover ENABLE ROW LEVEL SECURITY;

--
-- Name: config; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.config ENABLE ROW LEVEL SECURITY;

--
-- Name: descartes_ia; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.descartes_ia ENABLE ROW LEVEL SECURITY;

--
-- Name: equipo; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.equipo ENABLE ROW LEVEL SECURITY;

--
-- Name: alertas equipo lee alertas; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "equipo lee alertas" ON public.alertas FOR SELECT TO authenticated USING (public.es_equipo());


--
-- Name: autoridad_discover equipo lee autoridad; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "equipo lee autoridad" ON public.autoridad_discover FOR SELECT TO authenticated USING (public.es_equipo());


--
-- Name: descartes_ia equipo lee descartes; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "equipo lee descartes" ON public.descartes_ia FOR SELECT TO authenticated USING (public.es_equipo());


--
-- Name: piezas_publicadas equipo lee piezas publicadas; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "equipo lee piezas publicadas" ON public.piezas_publicadas FOR SELECT TO authenticated USING (public.es_equipo());


--
-- Name: alertas equipo valora alertas; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "equipo valora alertas" ON public.alertas FOR UPDATE TO authenticated USING (public.es_equipo()) WITH CHECK (public.es_equipo());


--
-- Name: equipo_roles; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.equipo_roles ENABLE ROW LEVEL SECURITY;

--
-- Name: exclusiones; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.exclusiones ENABLE ROW LEVEL SECURITY;

--
-- Name: feedback; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.feedback ENABLE ROW LEVEL SECURITY;

--
-- Name: medios_referencia; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.medios_referencia ENABLE ROW LEVEL SECURITY;

--
-- Name: piezas_publicadas; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.piezas_publicadas ENABLE ROW LEVEL SECURITY;

--
-- Name: resumenes_email; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.resumenes_email ENABLE ROW LEVEL SECURITY;

--
-- Name: snoop_articulos; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.snoop_articulos ENABLE ROW LEVEL SECURITY;

--
-- Name: subscriptions; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.subscriptions ENABLE ROW LEVEL SECURITY;

--
-- Name: subscriptions subscriptions_own_read; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY subscriptions_own_read ON public.subscriptions FOR SELECT TO authenticated USING (((user_id = ( SELECT auth.uid() AS uid)) AND public.es_equipo()));


--
-- Name: trends; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.trends ENABLE ROW LEVEL SECURITY;

--
-- Name: uso_llm; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.uso_llm ENABLE ROW LEVEL SECURITY;

--
-- Name: wikipedia_picos; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.wikipedia_picos ENABLE ROW LEVEL SECURITY;

--
-- Name: x_tendencias; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.x_tendencias ENABLE ROW LEVEL SECURITY;

--
-- Name: SCHEMA public; Type: ACL; Schema: -; Owner: -
--

GRANT USAGE ON SCHEMA public TO postgres;
GRANT USAGE ON SCHEMA public TO anon;
GRANT USAGE ON SCHEMA public TO authenticated;
GRANT USAGE ON SCHEMA public TO service_role;


--
-- Name: FUNCTION adquirir_bloqueo_radar(trabajo text, propietario uuid); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.adquirir_bloqueo_radar(trabajo text, propietario uuid) FROM PUBLIC;
GRANT ALL ON FUNCTION public.adquirir_bloqueo_radar(trabajo text, propietario uuid) TO service_role;


--
-- Name: FUNCTION alertas_prioridad_por_puntos(); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.alertas_prioridad_por_puntos() FROM PUBLIC;
GRANT ALL ON FUNCTION public.alertas_prioridad_por_puntos() TO service_role;


--
-- Name: TABLE descartes_ia; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.descartes_ia TO service_role;
GRANT SELECT ON TABLE public.descartes_ia TO authenticated;


--
-- Name: FUNCTION anadir_excepcion_descarte(p_id bigint, p_tipo text, p_linea text); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.anadir_excepcion_descarte(p_id bigint, p_tipo text, p_linea text) FROM PUBLIC;
GRANT ALL ON FUNCTION public.anadir_excepcion_descarte(p_id bigint, p_tipo text, p_linea text) TO authenticated;
GRANT ALL ON FUNCTION public.anadir_excepcion_descarte(p_id bigint, p_tipo text, p_linea text) TO service_role;


--
-- Name: FUNCTION clave_entidad(texto text); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.clave_entidad(texto text) FROM PUBLIC;
GRANT ALL ON FUNCTION public.clave_entidad(texto text) TO service_role;


--
-- Name: FUNCTION cruzar_snoop(instante timestamp with time zone); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.cruzar_snoop(instante timestamp with time zone) FROM PUBLIC;
GRANT ALL ON FUNCTION public.cruzar_snoop(instante timestamp with time zone) TO service_role;


--
-- Name: FUNCTION datos_discover(nombre text, instante timestamp with time zone); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.datos_discover(nombre text, instante timestamp with time zone) FROM PUBLIC;
GRANT ALL ON FUNCTION public.datos_discover(nombre text, instante timestamp with time zone) TO service_role;


--
-- Name: FUNCTION datos_discover_desde(nombre text, desde timestamp with time zone, instante timestamp with time zone); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.datos_discover_desde(nombre text, desde timestamp with time zone, instante timestamp with time zone) FROM PUBLIC;
GRANT ALL ON FUNCTION public.datos_discover_desde(nombre text, desde timestamp with time zone, instante timestamp with time zone) TO service_role;


--
-- Name: FUNCTION entidades_equivalentes(a text, b text); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.entidades_equivalentes(a text, b text) FROM PUBLIC;
GRANT ALL ON FUNCTION public.entidades_equivalentes(a text, b text) TO service_role;


--
-- Name: FUNCTION es_admin(); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.es_admin() FROM PUBLIC;
GRANT ALL ON FUNCTION public.es_admin() TO authenticated;
GRANT ALL ON FUNCTION public.es_admin() TO service_role;


--
-- Name: FUNCTION es_equipo(); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.es_equipo() FROM PUBLIC;
GRANT ALL ON FUNCTION public.es_equipo() TO authenticated;
GRANT ALL ON FUNCTION public.es_equipo() TO service_role;


--
-- Name: FUNCTION fusionar_alerta_reciente(fila jsonb, instante timestamp with time zone); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.fusionar_alerta_reciente(fila jsonb, instante timestamp with time zone) FROM PUBLIC;
GRANT ALL ON FUNCTION public.fusionar_alerta_reciente(fila jsonb, instante timestamp with time zone) TO service_role;


--
-- Name: FUNCTION guardar_alertas_trends_atomicas(candidatas jsonb); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.guardar_alertas_trends_atomicas(candidatas jsonb) FROM PUBLIC;
GRANT ALL ON FUNCTION public.guardar_alertas_trends_atomicas(candidatas jsonb) TO service_role;


--
-- Name: FUNCTION guardar_alertas_wikipedia_atomicas(candidatas jsonb); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.guardar_alertas_wikipedia_atomicas(candidatas jsonb) FROM PUBLIC;
GRANT ALL ON FUNCTION public.guardar_alertas_wikipedia_atomicas(candidatas jsonb) TO service_role;


--
-- Name: FUNCTION liberar_bloqueo_radar(trabajo text, propietario uuid); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.liberar_bloqueo_radar(trabajo text, propietario uuid) FROM PUBLIC;
GRANT ALL ON FUNCTION public.liberar_bloqueo_radar(trabajo text, propietario uuid) TO service_role;


--
-- Name: FUNCTION limpiar_piezas_publicadas(); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.limpiar_piezas_publicadas() FROM PUBLIC;
GRANT ALL ON FUNCTION public.limpiar_piezas_publicadas() TO service_role;


--
-- Name: FUNCTION limpiar_snoop(); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.limpiar_snoop() FROM PUBLIC;
GRANT ALL ON FUNCTION public.limpiar_snoop() TO service_role;


--
-- Name: FUNCTION limpiar_trends(); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.limpiar_trends() FROM PUBLIC;
GRANT ALL ON FUNCTION public.limpiar_trends() TO service_role;


--
-- Name: FUNCTION limpiar_wikipedia_picos(); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.limpiar_wikipedia_picos() FROM PUBLIC;
GRANT ALL ON FUNCTION public.limpiar_wikipedia_picos() TO service_role;


--
-- Name: FUNCTION limpiar_x_tendencias(); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.limpiar_x_tendencias() FROM PUBLIC;
GRANT ALL ON FUNCTION public.limpiar_x_tendencias() TO service_role;


--
-- Name: FUNCTION marcar_descarte(p_id bigint, p_marcar boolean, p_nota text); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.marcar_descarte(p_id bigint, p_marcar boolean, p_nota text) FROM PUBLIC;
GRANT ALL ON FUNCTION public.marcar_descarte(p_id bigint, p_marcar boolean, p_nota text) TO authenticated;
GRANT ALL ON FUNCTION public.marcar_descarte(p_id bigint, p_marcar boolean, p_nota text) TO service_role;


--
-- Name: FUNCTION parentesis_entidad(texto text); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.parentesis_entidad(texto text) FROM PUBLIC;
GRANT ALL ON FUNCTION public.parentesis_entidad(texto text) TO service_role;


--
-- Name: FUNCTION puntuar_alerta(entidad text, creada_en timestamp with time zone, x_posicion integer, x_desde timestamp with time zone, trends_activo boolean, trends_crecimiento text, wikipedia_ratio numeric, medios_discover integer, motivo_afinidad text, OUT puntos integer, OUT prioridad text); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.puntuar_alerta(entidad text, creada_en timestamp with time zone, x_posicion integer, x_desde timestamp with time zone, trends_activo boolean, trends_crecimiento text, wikipedia_ratio numeric, medios_discover integer, motivo_afinidad text, OUT puntos integer, OUT prioridad text) FROM PUBLIC;
GRANT ALL ON FUNCTION public.puntuar_alerta(entidad text, creada_en timestamp with time zone, x_posicion integer, x_desde timestamp with time zone, trends_activo boolean, trends_crecimiento text, wikipedia_ratio numeric, medios_discover integer, motivo_afinidad text, OUT puntos integer, OUT prioridad text) TO authenticated;
GRANT ALL ON FUNCTION public.puntuar_alerta(entidad text, creada_en timestamp with time zone, x_posicion integer, x_desde timestamp with time zone, trends_activo boolean, trends_crecimiento text, wikipedia_ratio numeric, medios_discover integer, motivo_afinidad text, OUT puntos integer, OUT prioridad text) TO service_role;


--
-- Name: FUNCTION volumen_numerico(valor text); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.volumen_numerico(valor text) FROM PUBLIC;
GRANT ALL ON FUNCTION public.volumen_numerico(valor text) TO authenticated;
GRANT ALL ON FUNCTION public.volumen_numerico(valor text) TO service_role;


--
-- Name: TABLE alertas; Type: ACL; Schema: public; Owner: -
--

GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,MAINTAIN ON TABLE public.alertas TO authenticated;
GRANT ALL ON TABLE public.alertas TO service_role;


--
-- Name: COLUMN alertas.estado; Type: ACL; Schema: public; Owner: -
--

GRANT UPDATE(estado) ON TABLE public.alertas TO authenticated;


--
-- Name: COLUMN alertas.pieza_url; Type: ACL; Schema: public; Owner: -
--

GRANT UPDATE(pieza_url) ON TABLE public.alertas TO authenticated;


--
-- Name: COLUMN alertas.estado_actualizado_en; Type: ACL; Schema: public; Owner: -
--

GRANT UPDATE(estado_actualizado_en) ON TABLE public.alertas TO authenticated;


--
-- Name: COLUMN alertas.estado_por; Type: ACL; Schema: public; Owner: -
--

GRANT UPDATE(estado_por) ON TABLE public.alertas TO authenticated;


--
-- Name: COLUMN alertas.motivo_ruido; Type: ACL; Schema: public; Owner: -
--

GRANT UPDATE(motivo_ruido) ON TABLE public.alertas TO authenticated;


--
-- Name: SEQUENCE alertas_id_seq; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON SEQUENCE public.alertas_id_seq TO service_role;


--
-- Name: TABLE autoridad_discover; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.autoridad_discover TO service_role;


--
-- Name: COLUMN autoridad_discover.id; Type: ACL; Schema: public; Owner: -
--

GRANT SELECT(id) ON TABLE public.autoridad_discover TO authenticated;


--
-- Name: COLUMN autoridad_discover.url; Type: ACL; Schema: public; Owner: -
--

GRANT SELECT(url) ON TABLE public.autoridad_discover TO authenticated;


--
-- Name: COLUMN autoridad_discover.clics; Type: ACL; Schema: public; Owner: -
--

GRANT SELECT(clics) ON TABLE public.autoridad_discover TO authenticated;


--
-- Name: COLUMN autoridad_discover.desde; Type: ACL; Schema: public; Owner: -
--

GRANT SELECT(desde) ON TABLE public.autoridad_discover TO authenticated;


--
-- Name: COLUMN autoridad_discover.hasta; Type: ACL; Schema: public; Owner: -
--

GRANT SELECT(hasta) ON TABLE public.autoridad_discover TO authenticated;


--
-- Name: SEQUENCE autoridad_discover_id_seq; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON SEQUENCE public.autoridad_discover_id_seq TO anon;
GRANT ALL ON SEQUENCE public.autoridad_discover_id_seq TO authenticated;
GRANT ALL ON SEQUENCE public.autoridad_discover_id_seq TO service_role;


--
-- Name: TABLE config; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.config TO service_role;
GRANT SELECT ON TABLE public.config TO authenticated;


--
-- Name: COLUMN config.valor; Type: ACL; Schema: public; Owner: -
--

GRANT UPDATE(valor) ON TABLE public.config TO authenticated;


--
-- Name: COLUMN config.actualizado_en; Type: ACL; Schema: public; Owner: -
--

GRANT UPDATE(actualizado_en) ON TABLE public.config TO authenticated;


--
-- Name: SEQUENCE descartes_ia_id_seq; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON SEQUENCE public.descartes_ia_id_seq TO anon;
GRANT ALL ON SEQUENCE public.descartes_ia_id_seq TO authenticated;
GRANT ALL ON SEQUENCE public.descartes_ia_id_seq TO service_role;


--
-- Name: TABLE equipo; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.equipo TO service_role;


--
-- Name: TABLE equipo_roles; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.equipo_roles TO service_role;


--
-- Name: TABLE exclusiones; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.exclusiones TO service_role;


--
-- Name: SEQUENCE exclusiones_id_seq; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON SEQUENCE public.exclusiones_id_seq TO service_role;


--
-- Name: TABLE feedback; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.feedback TO service_role;


--
-- Name: SEQUENCE feedback_id_seq; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON SEQUENCE public.feedback_id_seq TO service_role;


--
-- Name: TABLE medios_referencia; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.medios_referencia TO service_role;
GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE public.medios_referencia TO authenticated;


--
-- Name: TABLE piezas_publicadas; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.piezas_publicadas TO service_role;
GRANT SELECT ON TABLE public.piezas_publicadas TO authenticated;


--
-- Name: SEQUENCE piezas_publicadas_id_seq; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON SEQUENCE public.piezas_publicadas_id_seq TO anon;
GRANT ALL ON SEQUENCE public.piezas_publicadas_id_seq TO authenticated;
GRANT ALL ON SEQUENCE public.piezas_publicadas_id_seq TO service_role;


--
-- Name: TABLE resumenes_email; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.resumenes_email TO service_role;


--
-- Name: SEQUENCE resumenes_email_id_seq; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON SEQUENCE public.resumenes_email_id_seq TO anon;
GRANT ALL ON SEQUENCE public.resumenes_email_id_seq TO authenticated;
GRANT ALL ON SEQUENCE public.resumenes_email_id_seq TO service_role;


--
-- Name: TABLE snoop_articulos; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.snoop_articulos TO service_role;


--
-- Name: SEQUENCE snoop_articulos_id_seq; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON SEQUENCE public.snoop_articulos_id_seq TO service_role;


--
-- Name: TABLE subscriptions; Type: ACL; Schema: public; Owner: -
--

GRANT INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,MAINTAIN,UPDATE ON TABLE public.subscriptions TO anon;
GRANT ALL ON TABLE public.subscriptions TO authenticated;
GRANT ALL ON TABLE public.subscriptions TO service_role;


--
-- Name: TABLE trends; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.trends TO service_role;


--
-- Name: SEQUENCE trends_id_seq; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON SEQUENCE public.trends_id_seq TO service_role;


--
-- Name: TABLE uso_llm; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.uso_llm TO service_role;


--
-- Name: SEQUENCE uso_llm_id_seq; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON SEQUENCE public.uso_llm_id_seq TO service_role;


--
-- Name: TABLE wikipedia_picos; Type: ACL; Schema: public; Owner: -
--

GRANT INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,MAINTAIN,UPDATE ON TABLE public.wikipedia_picos TO anon;
GRANT ALL ON TABLE public.wikipedia_picos TO authenticated;
GRANT ALL ON TABLE public.wikipedia_picos TO service_role;


--
-- Name: SEQUENCE wikipedia_picos_id_seq; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON SEQUENCE public.wikipedia_picos_id_seq TO anon;
GRANT ALL ON SEQUENCE public.wikipedia_picos_id_seq TO authenticated;
GRANT ALL ON SEQUENCE public.wikipedia_picos_id_seq TO service_role;


--
-- Name: TABLE x_tendencias; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.x_tendencias TO service_role;


--
-- Name: SEQUENCE x_tendencias_id_seq; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON SEQUENCE public.x_tendencias_id_seq TO service_role;


--
-- Name: DEFAULT PRIVILEGES FOR SEQUENCES; Type: DEFAULT ACL; Schema: public; Owner: -
--

ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public GRANT ALL ON SEQUENCES TO postgres;
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public GRANT ALL ON SEQUENCES TO anon;
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public GRANT ALL ON SEQUENCES TO authenticated;
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public GRANT ALL ON SEQUENCES TO service_role;


--
-- Name: DEFAULT PRIVILEGES FOR SEQUENCES; Type: DEFAULT ACL; Schema: public; Owner: -
--

ALTER DEFAULT PRIVILEGES FOR ROLE supabase_admin IN SCHEMA public GRANT ALL ON SEQUENCES TO postgres;
ALTER DEFAULT PRIVILEGES FOR ROLE supabase_admin IN SCHEMA public GRANT ALL ON SEQUENCES TO anon;
ALTER DEFAULT PRIVILEGES FOR ROLE supabase_admin IN SCHEMA public GRANT ALL ON SEQUENCES TO authenticated;
ALTER DEFAULT PRIVILEGES FOR ROLE supabase_admin IN SCHEMA public GRANT ALL ON SEQUENCES TO service_role;


--
-- Name: DEFAULT PRIVILEGES FOR FUNCTIONS; Type: DEFAULT ACL; Schema: public; Owner: -
--

ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public GRANT ALL ON FUNCTIONS TO postgres;
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public GRANT ALL ON FUNCTIONS TO anon;
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public GRANT ALL ON FUNCTIONS TO authenticated;
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public GRANT ALL ON FUNCTIONS TO service_role;


--
-- Name: DEFAULT PRIVILEGES FOR FUNCTIONS; Type: DEFAULT ACL; Schema: public; Owner: -
--

ALTER DEFAULT PRIVILEGES FOR ROLE supabase_admin IN SCHEMA public GRANT ALL ON FUNCTIONS TO postgres;
ALTER DEFAULT PRIVILEGES FOR ROLE supabase_admin IN SCHEMA public GRANT ALL ON FUNCTIONS TO anon;
ALTER DEFAULT PRIVILEGES FOR ROLE supabase_admin IN SCHEMA public GRANT ALL ON FUNCTIONS TO authenticated;
ALTER DEFAULT PRIVILEGES FOR ROLE supabase_admin IN SCHEMA public GRANT ALL ON FUNCTIONS TO service_role;


--
-- Name: DEFAULT PRIVILEGES FOR TABLES; Type: DEFAULT ACL; Schema: public; Owner: -
--

ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public GRANT ALL ON TABLES TO postgres;
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public GRANT ALL ON TABLES TO anon;
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public GRANT ALL ON TABLES TO authenticated;
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public GRANT ALL ON TABLES TO service_role;


--
-- Name: DEFAULT PRIVILEGES FOR TABLES; Type: DEFAULT ACL; Schema: public; Owner: -
--

ALTER DEFAULT PRIVILEGES FOR ROLE supabase_admin IN SCHEMA public GRANT ALL ON TABLES TO postgres;
ALTER DEFAULT PRIVILEGES FOR ROLE supabase_admin IN SCHEMA public GRANT ALL ON TABLES TO anon;
ALTER DEFAULT PRIVILEGES FOR ROLE supabase_admin IN SCHEMA public GRANT ALL ON TABLES TO authenticated;
ALTER DEFAULT PRIVILEGES FOR ROLE supabase_admin IN SCHEMA public GRANT ALL ON TABLES TO service_role;


--
-- PostgreSQL database dump complete
--


-- =====================================================================================
-- 3. TAREAS PROGRAMADAS (pg_cron, horarios en UTC)
--
-- Nombre y horario: REALES, leídos del listado de tareas el 14 dic 2026 (las 9 activas).
-- Comando: RECONSTRUIDO, no leído de la base. La lista interna cron.job no es legible
-- desde el acceso con el que se ha hecho este volcado; los comandos salen de los
-- archivos supabase/*-cron.sql y de las migraciones del repositorio. La forma exacta
-- de las llamadas HTTP (nombres de cabeceras, marca de la plataforma) puede diferir.
-- Todo el bloque va comentado para que no se ejecute por error con marcadores.
--
-- Marcadores: <APP_URL> = dirección pública de la aplicación;
--             <CRON_SECRET> = secreto de las tareas, guardado en el almacén seguro.
-- =====================================================================================

-- Tareas que solo ejecutan SQL -------------------------------------------------------

-- radar-limpiar-snoop · todos los días a las 03:00
-- select cron.schedule('radar-limpiar-snoop', '0 3 * * *',
--   'select public.limpiar_snoop(); select public.limpiar_trends(); select public.limpiar_x_tendencias(); select public.limpiar_wikipedia_picos();');

-- radar-cruzar-snoop · cada 15 minutos
-- select cron.schedule('radar-cruzar-snoop', '*/15 * * * *', 'select public.cruzar_snoop();');

-- radar-limpiar-piezas · todos los días a las 03:10
-- select cron.schedule('radar-limpiar-piezas', '10 3 * * *', 'select public.limpiar_piezas_publicadas();');

-- Tareas que llaman a la aplicación por HTTP (pg_net) ----------------------------------
-- Todas siguen esta forma, cambiando la ruta y la espera:
--   select net.http_post(
--     url := '<APP_URL>/api/public/<ruta>',
--     headers := jsonb_build_object('Content-Type', 'application/json', 'Authorization', '<CRON_SECRET>'),
--     body := '{}'::jsonb
--     [, timeout_milliseconds := <espera>]);

-- radar-trends-ingesta · cada hora, minuto 05
-- select cron.schedule('radar-trends-ingesta', '5 * * * *', $cmd$ ...ruta /api/public/trends-ingesta, espera por defecto (5 s)... $cmd$);

-- radar-x-ingesta · cada hora, minuto 00
-- select cron.schedule('radar-x-ingesta', '0 * * * *', $cmd$ ...ruta /api/public/x-ingesta, timeout_milliseconds := 150000... $cmd$);

-- wikipedia-a-alertas · 08:30 y 14:30
-- select cron.schedule('wikipedia-a-alertas', '30 8,14 * * *', $cmd$ ...ruta /api/public/wikipedia-a-alertas, timeout_milliseconds := 150000... $cmd$);

-- radar-trends-a-alertas · cada hora, minuto 15
-- select cron.schedule('radar-trends-a-alertas', '15 * * * *', $cmd$ ...ruta /api/public/trends-a-alertas, timeout_milliseconds := 120000... $cmd$);

-- radar-resumen-email · 06:00, 07:00, 14:00 y 15:00 (la ruta solo envía a las 8 y a las 16, hora peninsular)
-- select cron.schedule('radar-resumen-email', '0 6,7,14,15 * * *', $cmd$ ...ruta /api/public/resumen-email, espera por defecto... $cmd$);

-- radar-sitemap-ingesta · cada 15 minutos
-- select cron.schedule('radar-sitemap-ingesta', '*/15 * * * *', $cmd$ ...ruta /api/public/sitemap-ingesta, espera por defecto... $cmd$);
