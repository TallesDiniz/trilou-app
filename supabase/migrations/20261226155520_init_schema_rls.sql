-- Migração inicial do Trilou: tabelas, constraints, índices, funções de visibilidade, RLS e bucket privado capas.
-- Referências: docs/dados.md, docs/produto.md e .agents/skills/supabase-rls/SKILL.md.

create schema if not exists app_private;

revoke all on schema app_private from public, anon, authenticated;
grant usage on schema app_private to authenticated;

-- ============================================================================
-- Funções auxiliares de trigger
-- ============================================================================

create or replace function app_private.atualizar_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create or replace function app_private.proteger_chaves_seguimento()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.seguidor_id <> old.seguidor_id or new.seguido_id <> old.seguido_id then
    raise exception 'Não é permitido alterar seguidor_id ou seguido_id de um seguimento.';
  end if;
  return new;
end;
$$;

create or replace function app_private.parse_uuid_seguro(p_valor text)
returns uuid
language plpgsql
immutable
set search_path = ''
as $$
begin
  if p_valor is null
     or p_valor !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
    return null;
  end if;
  return p_valor::uuid;
end;
$$;

-- ============================================================================
-- Tabelas (todas com RLS habilitado imediatamente)
-- ============================================================================

create table public.perfis (
  id uuid primary key references auth.users(id) on delete cascade,
  nome text not null constraint perfis_nome_nao_vazio check (length(trim(nome)) > 0),
  username text not null constraint perfis_username_formato check (username ~ '^[a-z0-9_]{3,30}$'),
  publico boolean not null default false,
  tema text not null default 'sistema' constraint perfis_tema_check check (tema in ('claro', 'escuro', 'sistema')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint perfis_username_key unique (username)
);

alter table public.perfis enable row level security;

create trigger perfis_updated_at_trg
  before update on public.perfis
  for each row
  execute function app_private.atualizar_updated_at();

create table public.itens (
  id uuid primary key default gen_random_uuid(),
  criado_por uuid not null references public.perfis(id) on delete cascade,
  tipo text not null constraint itens_tipo_check check (tipo in ('livro', 'filme', 'serie', 'jogo', 'curso')),
  titulo text not null constraint itens_titulo_nao_vazio check (length(trim(titulo)) > 0),
  capa text constraint itens_capa_formato_check check (
    capa is null
    or (
      array_length(string_to_array(capa, '/'), 1) = 2
      and split_part(capa, '/', 1) = criado_por::text
      and array_length(string_to_array(split_part(capa, '/', 2), '.'), 1) = 2
      and split_part(split_part(capa, '/', 2), '.', 1) = id::text
      and lower(split_part(split_part(capa, '/', 2), '.', 2)) in ('jpg', 'jpeg', 'png', 'webp')
    )
  ),
  total numeric(10, 2) constraint itens_total_positivo check (total is null or total > 0),
  unidade text constraint itens_unidade_check check (
    unidade is null
    or unidade in ('paginas', 'porcentagem', 'episodios', 'visto', 'horas', 'modulos')
  ),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint itens_id_criado_por_key unique (id, criado_por),
  constraint itens_tipo_unidade_check check (
    unidade is null
    or (tipo = 'livro' and unidade in ('paginas', 'porcentagem'))
    or (tipo = 'serie' and unidade = 'episodios')
    or (tipo = 'filme' and unidade = 'visto')
    or (tipo = 'jogo' and unidade = 'horas')
    or (tipo = 'curso' and unidade = 'modulos')
  )
);

alter table public.itens enable row level security;

create index itens_criado_por_idx on public.itens (criado_por);

create trigger itens_updated_at_trg
  before update on public.itens
  for each row
  execute function app_private.atualizar_updated_at();

create table public.jornadas (
  id uuid primary key default gen_random_uuid(),
  usuario_id uuid not null references public.perfis(id) on delete cascade,
  item_id uuid not null,
  status text not null constraint jornadas_status_check check (
    status in ('quero_consumir', 'em_andamento', 'pausado', 'concluido', 'desistido')
  ),
  nota numeric(2, 1) constraint jornadas_nota_check check (
    nota is null
    or (nota >= 0.5 and nota <= 5.0 and mod((nota * 10)::integer, 5) = 0)
  ),
  privado boolean not null default false,
  comentario_publico boolean not null default true,
  inicio date,
  inicio_precisao text not null default 'desconhecida' constraint jornadas_inicio_precisao_check check (
    inicio_precisao in ('dia', 'mes', 'ano', 'desconhecida')
  ),
  fim date,
  fim_precisao text not null default 'desconhecida' constraint jornadas_fim_precisao_check check (
    fim_precisao in ('dia', 'mes', 'ano', 'desconhecida')
  ),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint jornadas_item_dono_fkey foreign key (item_id, usuario_id)
    references public.itens(id, criado_por) on delete cascade,
  constraint jornadas_inicio_data_precisao_check check (
    (inicio_precisao = 'desconhecida' and inicio is null)
    or (inicio_precisao = 'dia' and inicio is not null)
    or (inicio_precisao = 'mes' and inicio is not null and extract(day from inicio) = 1)
    or (
      inicio_precisao = 'ano'
      and inicio is not null
      and extract(month from inicio) = 1
      and extract(day from inicio) = 1
    )
  ),
  constraint jornadas_fim_data_precisao_check check (
    (fim_precisao = 'desconhecida' and fim is null)
    or (fim_precisao = 'dia' and fim is not null)
    or (fim_precisao = 'mes' and fim is not null and extract(day from fim) = 1)
    or (
      fim_precisao = 'ano'
      and fim is not null
      and extract(month from fim) = 1
      and extract(day from fim) = 1
    )
  )
);

alter table public.jornadas enable row level security;

create index jornadas_usuario_id_status_idx on public.jornadas (usuario_id, status);
create index jornadas_item_id_idx on public.jornadas (item_id);
create index jornadas_item_id_usuario_id_idx on public.jornadas (item_id, usuario_id);

create trigger jornadas_updated_at_trg
  before update on public.jornadas
  for each row
  execute function app_private.atualizar_updated_at();

create table public.comentarios (
  jornada_id uuid primary key references public.jornadas(id) on delete cascade,
  texto text not null constraint comentarios_texto_nao_vazio check (length(trim(texto)) > 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.comentarios enable row level security;

create trigger comentarios_updated_at_trg
  before update on public.comentarios
  for each row
  execute function app_private.atualizar_updated_at();

create table public.registros (
  id uuid primary key default gen_random_uuid(),
  jornada_id uuid not null references public.jornadas(id) on delete cascade,
  data timestamptz not null default now(),
  valor_atual numeric(10, 2) constraint registros_valor_atual_nao_negativo check (
    valor_atual is null or valor_atual >= 0
  ),
  avanco numeric(10, 2) constraint registros_avanco_nao_negativo check (
    avanco is null or avanco >= 0
  ),
  temporada integer constraint registros_temporada_positiva check (
    temporada is null or temporada >= 1
  ),
  episodio integer constraint registros_episodio_positivo check (
    episodio is null or episodio >= 1
  ),
  created_at timestamptz not null default now()
);

alter table public.registros enable row level security;

create index registros_jornada_id_data_idx on public.registros (jornada_id, data desc);

create table public.seguimentos (
  seguidor_id uuid not null references public.perfis(id) on delete cascade,
  seguido_id uuid not null references public.perfis(id) on delete cascade,
  estado text not null constraint seguimentos_estado_check check (estado in ('pendente', 'aceito')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (seguidor_id, seguido_id),
  constraint seguimentos_sem_auto_seguimento check (seguidor_id <> seguido_id)
);

alter table public.seguimentos enable row level security;

create index seguimentos_seguido_id_estado_idx on public.seguimentos (seguido_id, estado);
create index seguimentos_seguidor_id_estado_idx on public.seguimentos (seguidor_id, estado);

create trigger seguimentos_proteger_chaves_trg
  before update on public.seguimentos
  for each row
  execute function app_private.proteger_chaves_seguimento();

create trigger seguimentos_updated_at_trg
  before update on public.seguimentos
  for each row
  execute function app_private.atualizar_updated_at();

create table public.bloqueios (
  bloqueador_id uuid not null references public.perfis(id) on delete cascade,
  bloqueado_id uuid not null references public.perfis(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (bloqueador_id, bloqueado_id),
  constraint bloqueios_sem_auto_bloqueio check (bloqueador_id <> bloqueado_id)
);

alter table public.bloqueios enable row level security;

create index bloqueios_bloqueado_id_bloqueador_id_idx on public.bloqueios (bloqueado_id, bloqueador_id);

create table public.reacoes (
  usuario_id uuid not null references public.perfis(id) on delete cascade,
  registro_id uuid not null references public.registros(id) on delete cascade,
  tipo text not null constraint reacoes_tipo_check check (tipo in ('curtir', 'aplaudir', 'surpresa', 'fogo')),
  created_at timestamptz not null default now(),
  primary key (usuario_id, registro_id)
);

alter table public.reacoes enable row level security;

create index reacoes_registro_id_idx on public.reacoes (registro_id);

-- ============================================================================
-- Funções SQL reutilizáveis de visibilidade (schema privado, sem recursão)
-- ============================================================================

create or replace function app_private.ha_bloqueio(p_alvo_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select case
    when (select auth.uid()) is null or p_alvo_id is null then true
    when (select auth.uid()) = p_alvo_id then false
    else exists (
      select 1
      from public.bloqueios b
      where (b.bloqueador_id = (select auth.uid()) and b.bloqueado_id = p_alvo_id)
         or (b.bloqueador_id = p_alvo_id and b.bloqueado_id = (select auth.uid()))
    )
  end;
$$;

create or replace function app_private.perfil_e_publico(p_alvo_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(
    (
      select p.publico
      from public.perfis p
      where p.id = p_alvo_id
    ),
    false
  );
$$;

create or replace function app_private.pode_ver_perfil(p_alvo_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select case
    when (select auth.uid()) is null or p_alvo_id is null then false
    when (select auth.uid()) = p_alvo_id then true
    else not app_private.ha_bloqueio(p_alvo_id)
  end;
$$;

create or replace function app_private.pode_ver_conteudo_usuario(p_dono_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select case
    when (select auth.uid()) is null or p_dono_id is null then false
    when (select auth.uid()) = p_dono_id then true
    when app_private.ha_bloqueio(p_dono_id) then false
    when app_private.perfil_e_publico(p_dono_id) then true
    else exists (
      select 1
      from public.seguimentos s
      where s.seguidor_id = (select auth.uid())
        and s.seguido_id = p_dono_id
        and s.estado = 'aceito'
    )
  end;
$$;

create or replace function app_private.e_dono_jornada(p_jornada_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select case
    when (select auth.uid()) is null or p_jornada_id is null then false
    else exists (
      select 1
      from public.jornadas j
      where j.id = p_jornada_id
        and j.usuario_id = (select auth.uid())
    )
  end;
$$;

create or replace function app_private.pode_ver_jornada(p_jornada_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select case
    when (select auth.uid()) is null or p_jornada_id is null then false
    else exists (
      select 1
      from public.jornadas j
      where j.id = p_jornada_id
        and (
          j.usuario_id = (select auth.uid())
          or (
            not j.privado
            and app_private.pode_ver_conteudo_usuario(j.usuario_id)
          )
        )
    )
  end;
$$;

create or replace function app_private.pode_ver_comentario(p_jornada_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select case
    when (select auth.uid()) is null or p_jornada_id is null then false
    else exists (
      select 1
      from public.jornadas j
      where j.id = p_jornada_id
        and (
          j.usuario_id = (select auth.uid())
          or (
            not j.privado
            and j.comentario_publico
            and app_private.pode_ver_conteudo_usuario(j.usuario_id)
          )
        )
    )
  end;
$$;

create or replace function app_private.pode_ver_item(p_item_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select case
    when (select auth.uid()) is null or p_item_id is null then false
    else exists (
      select 1
      from public.itens i
      where i.id = p_item_id
        and (
          i.criado_por = (select auth.uid())
          or exists (
            select 1
            from public.jornadas j
            where j.item_id = i.id
              and not j.privado
              and app_private.pode_ver_conteudo_usuario(j.usuario_id)
          )
        )
    )
  end;
$$;

create or replace function app_private.pode_ver_registro(p_registro_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select case
    when (select auth.uid()) is null or p_registro_id is null then false
    else exists (
      select 1
      from public.registros r
      where r.id = p_registro_id
        and app_private.pode_ver_jornada(r.jornada_id)
    )
  end;
$$;

create or replace function app_private.caminho_capa_valido_para_dono(
  p_object_name text,
  p_exigir_item boolean default true
)
returns boolean
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_partes text[];
  v_arquivo text[];
  v_owner_id uuid;
  v_item_id uuid;
  v_ext text;
begin
  if v_uid is null or p_object_name is null then
    return false;
  end if;

  v_partes := string_to_array(p_object_name, '/');
  if array_length(v_partes, 1) <> 2 then
    return false;
  end if;

  v_owner_id := app_private.parse_uuid_seguro(v_partes[1]);
  if v_owner_id is null or v_owner_id <> v_uid then
    return false;
  end if;

  v_arquivo := string_to_array(v_partes[2], '.');
  if array_length(v_arquivo, 1) <> 2 then
    return false;
  end if;

  v_item_id := app_private.parse_uuid_seguro(v_arquivo[1]);
  v_ext := lower(v_arquivo[2]);
  if v_item_id is null or v_ext not in ('jpg', 'jpeg', 'png', 'webp') then
    return false;
  end if;

  if not p_exigir_item then
    return true;
  end if;

  return exists (
    select 1
    from public.itens i
    where i.id = v_item_id
      and i.criado_por = v_uid
  );
end;
$$;

create or replace function app_private.pode_ver_capa(p_object_name text)
returns boolean
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_partes text[];
  v_arquivo text[];
  v_owner_id uuid;
  v_item_id uuid;
  v_ext text;
begin
  if v_uid is null or p_object_name is null then
    return false;
  end if;

  v_partes := string_to_array(p_object_name, '/');
  if array_length(v_partes, 1) <> 2 then
    return false;
  end if;

  v_owner_id := app_private.parse_uuid_seguro(v_partes[1]);
  v_arquivo := string_to_array(v_partes[2], '.');
  if v_owner_id is null or array_length(v_arquivo, 1) <> 2 then
    return false;
  end if;

  v_item_id := app_private.parse_uuid_seguro(v_arquivo[1]);
  v_ext := lower(v_arquivo[2]);
  if v_item_id is null or v_ext not in ('jpg', 'jpeg', 'png', 'webp') then
    return false;
  end if;

  if v_owner_id = v_uid then
    return true;
  end if;

  return app_private.pode_ver_item(v_item_id);
end;
$$;

revoke all on all functions in schema app_private from public, anon;
grant execute on all functions in schema app_private to authenticated;

-- ============================================================================
-- Políticas RLS separadas por operação (select, insert, update, delete)
-- ============================================================================

-- perfis
create policy perfis_select_autenticado
  on public.perfis
  for select
  to authenticated
  using (app_private.pode_ver_perfil(id));

create policy perfis_insert_dono
  on public.perfis
  for insert
  to authenticated
  with check (id = (select auth.uid()));

create policy perfis_update_dono
  on public.perfis
  for update
  to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

create policy perfis_delete_dono
  on public.perfis
  for delete
  to authenticated
  using (id = (select auth.uid()));

-- itens
create policy itens_select_visivel
  on public.itens
  for select
  to authenticated
  using (app_private.pode_ver_item(id));

create policy itens_insert_dono
  on public.itens
  for insert
  to authenticated
  with check (criado_por = (select auth.uid()));

create policy itens_update_dono
  on public.itens
  for update
  to authenticated
  using (criado_por = (select auth.uid()))
  with check (criado_por = (select auth.uid()));

create policy itens_delete_dono
  on public.itens
  for delete
  to authenticated
  using (criado_por = (select auth.uid()));

-- jornadas
create policy jornadas_select_visivel
  on public.jornadas
  for select
  to authenticated
  using (
    usuario_id = (select auth.uid())
    or (
      not privado
      and app_private.pode_ver_conteudo_usuario(usuario_id)
    )
  );

create policy jornadas_insert_dono
  on public.jornadas
  for insert
  to authenticated
  with check (usuario_id = (select auth.uid()));

create policy jornadas_update_dono
  on public.jornadas
  for update
  to authenticated
  using (usuario_id = (select auth.uid()))
  with check (usuario_id = (select auth.uid()));

create policy jornadas_delete_dono
  on public.jornadas
  for delete
  to authenticated
  using (usuario_id = (select auth.uid()));

-- comentarios
create policy comentarios_select_visivel
  on public.comentarios
  for select
  to authenticated
  using (app_private.pode_ver_comentario(jornada_id));

create policy comentarios_insert_dono
  on public.comentarios
  for insert
  to authenticated
  with check (app_private.e_dono_jornada(jornada_id));

create policy comentarios_update_dono
  on public.comentarios
  for update
  to authenticated
  using (app_private.e_dono_jornada(jornada_id))
  with check (app_private.e_dono_jornada(jornada_id));

create policy comentarios_delete_dono
  on public.comentarios
  for delete
  to authenticated
  using (app_private.e_dono_jornada(jornada_id));

-- registros
create policy registros_select_visivel
  on public.registros
  for select
  to authenticated
  using (app_private.pode_ver_jornada(jornada_id));

create policy registros_insert_dono
  on public.registros
  for insert
  to authenticated
  with check (app_private.e_dono_jornada(jornada_id));

create policy registros_update_dono
  on public.registros
  for update
  to authenticated
  using (app_private.e_dono_jornada(jornada_id))
  with check (app_private.e_dono_jornada(jornada_id));

create policy registros_delete_dono
  on public.registros
  for delete
  to authenticated
  using (app_private.e_dono_jornada(jornada_id));

-- seguimentos
create policy seguimentos_select_participantes
  on public.seguimentos
  for select
  to authenticated
  using (
    ((select auth.uid()) = seguidor_id or (select auth.uid()) = seguido_id)
    and not app_private.ha_bloqueio(
      case
        when (select auth.uid()) = seguidor_id then seguido_id
        else seguidor_id
      end
    )
  );

create policy seguimentos_insert_seguidor
  on public.seguimentos
  for insert
  to authenticated
  with check (
    seguidor_id = (select auth.uid())
    and not app_private.ha_bloqueio(seguido_id)
    and (
      estado = 'pendente'
      or (estado = 'aceito' and app_private.perfil_e_publico(seguido_id))
    )
  );

create policy seguimentos_update_aceitar_seguido
  on public.seguimentos
  for update
  to authenticated
  using (
    seguido_id = (select auth.uid())
    and estado = 'pendente'
    and not app_private.ha_bloqueio(seguidor_id)
  )
  with check (
    seguido_id = (select auth.uid())
    and estado = 'aceito'
    and not app_private.ha_bloqueio(seguidor_id)
  );

create policy seguimentos_delete_participantes
  on public.seguimentos
  for delete
  to authenticated
  using (
    seguidor_id = (select auth.uid())
    or seguido_id = (select auth.uid())
  );

-- bloqueios
create policy bloqueios_select_bloqueador
  on public.bloqueios
  for select
  to authenticated
  using (bloqueador_id = (select auth.uid()));

create policy bloqueios_insert_bloqueador
  on public.bloqueios
  for insert
  to authenticated
  with check (bloqueador_id = (select auth.uid()));

create policy bloqueios_delete_bloqueador
  on public.bloqueios
  for delete
  to authenticated
  using (bloqueador_id = (select auth.uid()));

-- reacoes
create policy reacoes_select_visivel
  on public.reacoes
  for select
  to authenticated
  using (
    app_private.pode_ver_registro(registro_id)
    and not app_private.ha_bloqueio(usuario_id)
  );

create policy reacoes_insert_autor
  on public.reacoes
  for insert
  to authenticated
  with check (
    usuario_id = (select auth.uid())
    and app_private.pode_ver_registro(registro_id)
  );

create policy reacoes_update_autor
  on public.reacoes
  for update
  to authenticated
  using (
    usuario_id = (select auth.uid())
    and app_private.pode_ver_registro(registro_id)
  )
  with check (
    usuario_id = (select auth.uid())
    and app_private.pode_ver_registro(registro_id)
  );

create policy reacoes_delete_autor
  on public.reacoes
  for delete
  to authenticated
  using (usuario_id = (select auth.uid()));

-- ============================================================================
-- Storage: bucket privado capas e políticas separadas em storage.objects
-- ============================================================================

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'capas',
  'capas',
  false,
  2097152,
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do update
set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

create policy capas_select_visivel
  on storage.objects
  for select
  to authenticated
  using (
    bucket_id = 'capas'
    and app_private.pode_ver_capa(name)
  );

create policy capas_insert_dono
  on storage.objects
  for insert
  to authenticated
  with check (
    bucket_id = 'capas'
    and app_private.caminho_capa_valido_para_dono(name, true)
  );

create policy capas_update_dono
  on storage.objects
  for update
  to authenticated
  using (
    bucket_id = 'capas'
    and app_private.caminho_capa_valido_para_dono(name, true)
  )
  with check (
    bucket_id = 'capas'
    and app_private.caminho_capa_valido_para_dono(name, true)
  );

create policy capas_delete_dono
  on storage.objects
  for delete
  to authenticated
  using (
    bucket_id = 'capas'
    and app_private.caminho_capa_valido_para_dono(name, false)
  );
