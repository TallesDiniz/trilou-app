-- Remove função SECURITY DEFINER exposta em public para eliminar alertas 0028/0029
-- do Security Advisor e evitar enumeração anônima de usernames.
-- A unicidade continua garantida pela constraint perfis_username_key e pelo trigger
-- app_private.criar_perfil_novo_usuario().

drop function if exists public.username_disponivel(text);
