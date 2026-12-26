-- Permite INSERT ... RETURNING em public.itens pelo próprio dono sem depender de
-- releitura da linha recém-inserida dentro de função STABLE (snapshot do comando).

drop policy if exists itens_select_visivel on public.itens;

create policy itens_select_visivel
  on public.itens
  for select
  to authenticated
  using (
    criado_por = (select auth.uid())
    or app_private.pode_ver_item(id)
  );
