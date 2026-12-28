import 'jsr:@supabase/functions-js/edge-runtime.d.ts';
import { createClient } from 'npm:@supabase/supabase-js@2';

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers':
    'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

function jsonResponse(body: Record<string, unknown>, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...CORS_HEADERS,
      'Content-Type': 'application/json',
    },
  });
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: CORS_HEADERS });
  }

  if (req.method !== 'POST') {
    return jsonResponse({ error: 'Método não permitido.' }, 405);
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL');
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');

  if (!supabaseUrl || !serviceRoleKey) {
    return jsonResponse(
      { error: 'Configuração interna do servidor incompleta.' },
      500
    );
  }

  const authHeader = req.headers.get('Authorization') ?? '';
  const token = authHeader.replace(/^Bearer\s+/i, '').trim();
  if (!token) {
    return jsonResponse({ error: 'Sessão ausente ou inválida.' }, 401);
  }

  const adminClient = createClient(supabaseUrl, serviceRoleKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });

  // Valida o JWT real do usuário autenticado (nunca aceita user_id do body)
  const {
    data: { user },
    error: userError,
  } = await adminClient.auth.getUser(token);

  if (userError || !user) {
    return jsonResponse({ error: 'Não autenticado.' }, 401);
  }

  // 1. Remove todos os arquivos do usuário nos buckets privados `capas` e `avatares`
  const buckets = ['capas', 'avatares'] as const;
  try {
    for (const bucket of buckets) {
      while (true) {
        const { data: files, error: listError } = await adminClient.storage
          .from(bucket)
          .list(user.id, { limit: 100 });

        if (listError) {
          return jsonResponse(
            {
              error: `Não foi possível listar arquivos da conta no bucket ${bucket}.`,
            },
            500
          );
        }

        if (!files || files.length === 0) {
          break;
        }

        const paths = files
          .filter((file) => Boolean(file.name))
          .map((file) => `${user.id}/${file.name}`);

        if (paths.length === 0) {
          break;
        }

        const { error: removeError } = await adminClient.storage
          .from(bucket)
          .remove(paths);

        if (removeError) {
          return jsonResponse(
            {
              error: `Não foi possível remover arquivos da conta no bucket ${bucket}.`,
            },
            500
          );
        }

        if (files.length < 100) {
          break;
        }
      }
    }
  } catch {
    return jsonResponse(
      { error: 'Falha ao limpar arquivos da conta no Storage.' },
      500
    );
  }

  // 2. Exclui o usuário em auth.users (ON DELETE CASCADE apaga perfis, itens,
  // jornadas, comentarios, registros, seguimentos, bloqueios e reacoes)
  const { error: deleteError } = await adminClient.auth.admin.deleteUser(
    user.id
  );

  if (deleteError) {
    return jsonResponse(
      { error: 'Não foi possível excluir sua conta. Tente novamente.' },
      500
    );
  }

  return jsonResponse({ ok: true }, 200);
});
