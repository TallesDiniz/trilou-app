import { createClient, type SupabaseClient } from '@supabase/supabase-js';

import type { Database } from '@/lib/database.types';

export type TypedSupabaseClient = SupabaseClient<Database>;

export interface AuthenticatedTestUser {
  readonly client: TypedSupabaseClient;
  readonly userId: string;
  readonly email: string;
  readonly username: string;
}

export const RLS_TEST_ACCOUNTS = {
  dono: {
    email: 'rls.dono@trilou.dev',
    nome: 'Dono RLS',
    username: 'rls_dono',
  },
  naoSeguidor: {
    email: 'rls.nao_seguidor@trilou.dev',
    nome: 'Não Seguidor RLS',
    username: 'rls_nao_seguidor',
  },
  pendente: {
    email: 'rls.pendente@trilou.dev',
    nome: 'Pendente RLS',
    username: 'rls_pendente',
  },
  aceito: {
    email: 'rls.aceito@trilou.dev',
    nome: 'Aceito RLS',
    username: 'rls_aceito',
  },
  bloqueadoPorDono: {
    email: 'rls.bloqueado_por_dono@trilou.dev',
    nome: 'Bloqueado pelo Dono RLS',
    username: 'rls_bloqueado_dono',
  },
  bloqueouDono: {
    email: 'rls.bloqueou_dono@trilou.dev',
    nome: 'Bloqueou o Dono RLS',
    username: 'rls_bloqueou_dono',
  },
} as const;

// PNG 1x1 válido (67 bytes) para testes reais de upload/download/upsert no bucket capas
export const TINY_PNG_BYTES = Uint8Array.from([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d, 0x49, 0x48,
  0x44, 0x52, 0x00, 0x00, 0x00, 0x01, 0x00, 0x00, 0x00, 0x01, 0x08, 0x06, 0x00, 0x00,
  0x00, 0x1f, 0x15, 0xc4, 0x89, 0x00, 0x00, 0x00, 0x0a, 0x49, 0x44, 0x41, 0x54, 0x78,
  0x9c, 0x63, 0x00, 0x01, 0x00, 0x00, 0x05, 0x00, 0x01, 0x0d, 0x0a, 0x2d, 0xb4, 0x00,
  0x00, 0x00, 0x00, 0x49, 0x45, 0x4e, 0x44, 0xae, 0x42, 0x60, 0x82,
]);

function getRequiredEnv(name: string): string {
  const value = process.env[name]?.trim();
  if (!value) {
    throw new Error(
      `Variável de ambiente ${name} ausente. Configure .env (fora do git) com o projeto Supabase de desenvolvimento.`
    );
  }
  return value;
}

export function createAnonClient(): TypedSupabaseClient {
  const url = getRequiredEnv('EXPO_PUBLIC_SUPABASE_URL');
  const anonKey = getRequiredEnv('EXPO_PUBLIC_SUPABASE_ANON_KEY');

  return createClient<Database>(url, anonKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  });
}

export async function signInTestAccount(
  account: (typeof RLS_TEST_ACCOUNTS)[keyof typeof RLS_TEST_ACCOUNTS]
): Promise<AuthenticatedTestUser> {
  const password = getRequiredEnv('RLS_TEST_PASSWORD');
  const client = createAnonClient();

  const { data, error } = await client.auth.signInWithPassword({
    email: account.email,
    password,
  });

  if (error || !data.user || !data.session) {
    throw new Error(
      `Falha ao autenticar conta de teste ${account.email}: ${error?.message ?? 'sem sessão'}`
    );
  }

  return {
    client,
    userId: data.user.id,
    email: account.email,
    username: account.username,
  };
}

export async function ensurePerfil(
  user: AuthenticatedTestUser,
  params: { nome: string; publico?: boolean; tema?: 'claro' | 'escuro' | 'sistema' }
): Promise<void> {
  const { error } = await user.client.from('perfis').upsert(
    {
      id: user.userId,
      nome: params.nome,
      username: user.username,
      publico: params.publico ?? false,
      tema: params.tema ?? 'sistema',
    },
    { onConflict: 'id' }
  );

  if (error) {
    throw new Error(`Falha ao preparar perfil de ${user.email}: ${error.message}`);
  }
}

export async function cleanupUserData(user: AuthenticatedTestUser): Promise<void> {
  // Remove capas e avatares próprios nos buckets privados antes de apagar os itens
  for (const bucket of ['capas', 'avatares'] as const) {
    const { data: files } = await user.client.storage.from(bucket).list(user.userId);
    if (files && files.length > 0) {
      const paths = files.map((f) => `${user.userId}/${f.name}`);
      await user.client.storage.from(bucket).remove(paths);
    }
  }

  // Remove reações, bloqueios, seguimentos e itens próprios (cascade limpa jornadas/comentarios/registros)
  await user.client.from('reacoes').delete().eq('usuario_id', user.userId);
  await user.client.from('bloqueios').delete().eq('bloqueador_id', user.userId);
  await user.client
    .from('seguimentos')
    .delete()
    .or(`seguidor_id.eq.${user.userId},seguido_id.eq.${user.userId}`);
  await user.client.from('itens').delete().eq('criado_por', user.userId);
}
