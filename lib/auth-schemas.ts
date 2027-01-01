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

export const forgotPasswordSchema = z.object({
  email: emailSchema,
});

export type ForgotPasswordInput = z.infer<typeof forgotPasswordSchema>;

export const resetPasswordSchema = z
  .object({
    password: z
      .string()
      .min(8, 'A nova senha deve ter pelo menos 8 caracteres.')
      .max(72, 'A nova senha pode ter no máximo 72 caracteres.'),
    confirmPassword: z.string().min(1, 'Confirme sua nova senha.'),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'As senhas não conferem.',
    path: ['confirmPassword'],
  });

export type ResetPasswordInput = z.infer<typeof resetPasswordSchema>;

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
  readonly isResetPasswordRoute?: boolean;
  readonly isPublicLegalRoute?: boolean;
}

export function resolveAuthRedirect(
  params: AuthRedirectParams
): '/(auth)/entrar' | '/(auth)/completar-perfil' | '/(tabs)' | null {
  if (
    params.status === 'loading' ||
    params.isCallbackRoute ||
    params.isPublicLegalRoute
  ) {
    return null;
  }

  if (params.status === 'unauthenticated') {
    if (
      !params.inAuthGroup ||
      params.isCompleteProfileRoute ||
      params.isResetPasswordRoute
    ) {
      return '/(auth)/entrar';
    }
    return null;
  }

  // status === 'authenticated'
  if (params.isResetPasswordRoute) {
    return null;
  }

  if (params.needsProfileCompletion) {
    return params.isCompleteProfileRoute ? null : '/(auth)/completar-perfil';
  }

  if (params.inAuthGroup) {
    return '/(tabs)';
  }

  return null;
}

export interface OAuthCallbackParsed {
  readonly code: string | null;
  readonly type: string | null;
  readonly error: string | null;
  readonly errorDescription: string | null;
}

export function parseOAuthCallbackParams(input: {
  readonly paramCode?: string | string[];
  readonly paramType?: string | string[];
  readonly paramError?: string | string[];
  readonly paramErrorDescription?: string | string[];
  readonly search?: string;
  readonly hash?: string;
}): OAuthCallbackParsed {
  const firstNonEmpty = (value?: string | string[]): string | null => {
    if (typeof value === 'string' && value.trim()) return value.trim();
    if (Array.isArray(value) && typeof value[0] === 'string' && value[0].trim()) {
      return value[0].trim();
    }
    return null;
  };

  const searchParams = new URLSearchParams(
    (input.search ?? '').replace(/^\?/, '')
  );
  const hashParams = new URLSearchParams((input.hash ?? '').replace(/^#/, ''));

  const code =
    firstNonEmpty(input.paramCode) ??
    searchParams.get('code') ??
    hashParams.get('code');

  const type =
    firstNonEmpty(input.paramType) ??
    searchParams.get('type') ??
    hashParams.get('type');

  const error =
    firstNonEmpty(input.paramError) ??
    searchParams.get('error') ??
    hashParams.get('error') ??
    searchParams.get('error_code') ??
    hashParams.get('error_code');

  const errorDescription =
    firstNonEmpty(input.paramErrorDescription) ??
    searchParams.get('error_description') ??
    hashParams.get('error_description');

  return {
    code: code?.trim() || null,
    type: type?.trim().toLowerCase() || null,
    error: error?.trim() || null,
    errorDescription: errorDescription?.trim() || null,
  };
}

export function mapOAuthCallbackErrorMessage(
  error?: string | null,
  errorDescription?: string | null
): string {
  const normalizedError = (error ?? '').toLowerCase();
  const normalizedDesc = (errorDescription ?? '').toLowerCase();

  if (
    normalizedError === 'access_denied' ||
    normalizedDesc.includes('denied') ||
    normalizedDesc.includes('cancel')
  ) {
    return 'Login com Google cancelado ou não autorizado. Tente novamente.';
  }

  if (
    normalizedError === 'otp_expired' ||
    normalizedDesc.includes('expired') ||
    normalizedDesc.includes('invalid')
  ) {
    return 'Este link expirou ou já foi usado. Entre novamente ou solicite um novo acesso.';
  }

  return 'Não foi possível concluir o login com Google. Tente novamente.';
}

export interface UsernameCollisionNotice {
  readonly requested: string;
  readonly assigned: string;
}

export function detectUsernameCollision(
  requestedRaw: unknown,
  assignedUsername?: string | null
): UsernameCollisionNotice | null {
  if (typeof requestedRaw !== 'string' || !requestedRaw.trim()) {
    return null;
  }
  if (!assignedUsername) {
    return null;
  }
  const requested = normalizeUsernameInput(requestedRaw);
  if (!requested || requested === assignedUsername) {
    return null;
  }
  return {
    requested,
    assigned: assignedUsername,
  };
}
