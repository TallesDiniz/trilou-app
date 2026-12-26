-- Corrige truncamento precoce de username (24 -> 30 caracteres) na normalização
-- sem colisão e evita sublinhado duplo ao aplicar sufixo único em caso de colisão.

create or replace function app_private.normalizar_base_username(p_texto text)
returns text
language plpgsql
immutable
set search_path = ''
as $$
declare
  v_limpo text;
begin
  v_limpo := lower(coalesce(trim(p_texto), ''));
  v_limpo := translate(
    v_limpo,
    'áàâãäéèêëíìîïóòôõöúùûüçñ',
    'aaaaaeeeeiiiiooooouuuucn'
  );
  v_limpo := regexp_replace(v_limpo, '[^a-z0-9_]+', '_', 'g');
  v_limpo := regexp_replace(v_limpo, '_+', '_', 'g');
  v_limpo := trim(both '_' from left(v_limpo, 30));

  if length(v_limpo) < 3 then
    v_limpo := case
      when length(v_limpo) = 0 then 'trilou'
      else 'trilou_' || v_limpo
    end;
  end if;

  return left(v_limpo, 30);
end;
$$;

create or replace function app_private.gerar_username_unico(p_preferido text, p_user_id uuid)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_base text;
  v_prefixo text;
  v_candidato text;
  v_sufixo text;
  v_sufixo_tentativa text;
  v_tentativa integer := 0;
begin
  v_base := app_private.normalizar_base_username(p_preferido);
  v_candidato := v_base;

  if not exists (select 1 from public.perfis p where p.username = v_candidato) then
    return v_candidato;
  end if;

  v_sufixo := substr(replace(coalesce(p_user_id::text, gen_random_uuid()::text), '-', ''), 1, 4);
  v_prefixo := coalesce(nullif(trim(trailing '_' from left(v_base, 25)), ''), 'trilou');
  v_candidato := v_prefixo || '_' || v_sufixo;

  while exists (select 1 from public.perfis p where p.username = v_candidato) loop
    v_tentativa := v_tentativa + 1;
    v_sufixo_tentativa := v_sufixo || v_tentativa::text;
    v_prefixo := coalesce(
      nullif(
        trim(trailing '_' from left(v_base, greatest(3, 29 - length(v_sufixo_tentativa)))),
        ''
      ),
      'trilou'
    );
    v_candidato := v_prefixo || '_' || v_sufixo_tentativa;
  end loop;

  return v_candidato;
end;
$$;

revoke all on function app_private.normalizar_base_username(text) from public, anon, authenticated;
revoke all on function app_private.gerar_username_unico(text, uuid) from public, anon, authenticated;
