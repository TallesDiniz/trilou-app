import { z } from 'zod';

export const USERNAME_REGEX = /^[a-z0-9_]{3,30}$/;

export function normalizeUsernameInput(raw: string): string {
  return raw
    .trim()
    .replace(/^@+/, '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9_]+/g, '_')
    .replace(/_+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 30);
}

const usernameSchema = z
  .string()
  .trim()
  .transform((value) => value.replace(/^@+/, '').toLowerCase())
  .pipe(
    z
      .string()
      .min(3, 'Use pelo menos 3 caracteres no nome de usuário.')
      .max(30, 'O nome de usuário pode ter no máximo 30 caracteres.')
      .regex(/^[a-z0-9_]+$/, 'Use apenas letras minúsculas, números e _.')
  );

const nomeSchema = z
  .string()
  .trim()
  .min(2, 'Informe seu nome (mínimo de 2 caracteres).')
  .max(80, 'O nome pode ter no máximo 80 caracteres.');

const emailSchema = z
  .string()
  .trim()
  .min(1, 'Informe seu e-mail.')
  .email('Informe um e-mail válido.');

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, 'Informe sua senha.'),
});

export type LoginInput = z.infer<typeof loginSchema>;

export const signupSchema = z.object({
  nome: nomeSchema,
  username: usernameSchema,
  email: emailSchema,
  password: z
    .string()
    .min(8, 'A senha deve ter pelo menos 8 caracteres.')
    .max(72, 'A senha pode ter no máximo 72 caracteres.'),
  publico: z.boolean().default(false),
});

export type SignupInput = z.infer<typeof signupSchema>;

export const completeProfileSchema = z.object({
  nome: nomeSchema,
  username: usernameSchema,
  publico: z.boolean().default(false),
});

export type CompleteProfileInput = z.infer<typeof completeProfileSchema>;

export type FieldErrors<T extends string> = Partial<Record<T, string>>;

export function extractZodFieldErrors<T extends string>(
  error: z.ZodError
): FieldErrors<T> {
  const result: FieldErrors<T> = {};
  for (const issue of error.issues) {
    const field = issue.path[0];
    if (typeof field === 'string' && !result[field as T]) {
      result[field as T] = issue.message;
    }
  }
  return result;
}

export function isUsernameUniqueViolation(
  error: { code?: string; message?: string } | null | undefined
): boolean {
  if (!error) return false;
  const message = (error.message ?? '').toLowerCase();
  return (
    error.code === '23505' &&
    (message.includes('username') || message.includes('perfis_username_key'))
  );
}

export function mapAuthErrorMessage(
  error: { message?: string; code?: string } | null | undefined
): string {
  if (!error) {
    return 'Não foi possível concluir a operação. Tente novamente.';
  }

  if (isUsernameUniqueViolation(error)) {
    return 'Este nome de usuário já está em uso. Tente outro.';
  }

  const code = (error.code ?? '').toLowerCase();
  const message = (error.message ?? '').toLowerCase();

  if (
    code === 'invalid_credentials' ||
    message.includes('invalid login credentials')
  ) {
    return 'E-mail ou senha incorretos. Confira seus dados e tente novamente.';
  }

  if (
    code === 'email_not_confirmed' ||
    message.includes('email not confirmed')
  ) {
    return 'Confirme seu e-mail antes de entrar. Verifique sua caixa de entrada.';
  }

  if (
    code === 'user_already_exists' ||
    message.includes('user already registered')
  ) {
    return 'Este e-mail já está cadastrado. Tente entrar na sua conta.';
  }

  if (
    code === 'weak_password' ||
    message.includes('password should be at least')
  ) {
    return 'A senha deve ter pelo menos 8 caracteres.';
  }

  if (
    code === 'email_address_invalid' ||
    message.includes('is invalid')
  ) {
    return 'Informe um endereço de e-mail válido.';
  }

  if (
    code === 'over_email_send_rate_limit' ||
    code === 'over_request_rate_limit' ||
    message.includes('rate limit')
  ) {
    return 'Muitas tentativas em sequência. Aguarde alguns instantes e tente novamente.';
  }

  if (
    message.includes('provider is not enabled') ||
    message.includes('unsupported provider')
  ) {
    return 'O login com Google ainda não está habilitado neste ambiente.';
  }

  if (
    message.includes('network') ||
    message.includes('failed to fetch') ||
    message.includes('fetch')
  ) {
    return 'Não foi possível conectar ao servidor. Verifique sua conexão e tente novamente.';
  }

  return 'Não foi possível concluir a operação. Tente novamente.';
}

export type AuthStatus = 'loading' | 'unauthenticated' | 'authenticated';

export interface AuthRedirectParams {
  readonly status: AuthStatus;
  readonly needsProfileCompletion: boolean;
  readonly inAuthGroup: boolean;
  readonly isCallbackRoute: boolean;
  readonly isCompleteProfileRoute: boolean;
}

export function resolveAuthRedirect(
  params: AuthRedirectParams
): '/(auth)/entrar' | '/(auth)/completar-perfil' | '/(tabs)' | null {
  if (params.status === 'loading' || params.isCallbackRoute) {
    return null;
  }

  if (params.status === 'unauthenticated') {
    if (!params.inAuthGroup || params.isCompleteProfileRoute) {
      return '/(auth)/entrar';
    }
    return null;
  }

  // status === 'authenticated'
  if (params.needsProfileCompletion) {
    return params.isCompleteProfileRoute ? null : '/(auth)/completar-perfil';
  }

  if (params.inAuthGroup) {
    return '/(tabs)';
  }

  return null;
}
