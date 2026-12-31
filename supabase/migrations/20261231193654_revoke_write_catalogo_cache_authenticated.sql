-- Defense in depth: remove privilégios de escrita herdados de default privileges para authenticated em catalogo_cache.
-- Escrita é exclusiva da Edge Function buscar-midia (service_role).
revoke insert, update, delete, truncate on table public.catalogo_cache from authenticated;
