import {
  completeProfileSchema,
  detectUsernameCollision,
  extractZodFieldErrors,
  isUsernameUniqueViolation,
  loginSchema,
  mapAuthErrorMessage,
  mapOAuthCallbackErrorMessage,
  normalizeUsernameInput,
  parseOAuthCallbackParams,
  resolveAuthRedirect,
  signupSchema,
} from '@/lib/auth-schemas';

describe('Schemas de autenticação (Zod) e normalização de username', () => {
  it('normaliza usernames removendo @, acentos, maiúsculas e caracteres inválidos', () => {
    expect(normalizeUsernameInput('  @João Silva!!  ')).toBe('joao_silva');
    expect(normalizeUsernameInput('___Ana__Clara___')).toBe('ana_clara');
    expect(normalizeUsernameInput('a'.repeat(45))).toHaveLength(30);
  });

  it('valida loginSchema com e-mail válido e senha preenchida', () => {
    const ok = loginSchema.safeParse({
      email: ' leitor@trilou.app ',
      password: 'MinhaSenha123',
    });
    expect(ok.success).toBe(true);
    if (ok.success) {
      expect(ok.data.email).toBe('leitor@trilou.app');
    }

    const bad = loginSchema.safeParse({
      email: 'nao-e-email',
      password: '',
    });
    expect(bad.success).toBe(false);
    if (!bad.success) {
      const errors = extractZodFieldErrors<'email' | 'password'>(bad.error);
      expect(errors.email).toContain('e-mail válido');
      expect(errors.password).toContain('Informe sua senha');
    }
  });

  it('define perfil privado (publico: false) por padrão no cadastro e valida regras de username e senha', () => {
    const parsed = signupSchema.safeParse({
      nome: 'Marina Costa',
      username: '@Marina_99',
      email: 'marina@trilou.app',
      password: 'SenhaForte123',
    });

    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.publico).toBe(false);
      expect(parsed.data.username).toBe('marina_99');
    }

    const invalid = signupSchema.safeParse({
      nome: 'A',
      username: 'a!',
      email: 'invalido',
      password: '123',
      publico: true,
    });

    expect(invalid.success).toBe(false);
    if (!invalid.success) {
      const errors = extractZodFieldErrors<
        'nome' | 'username' | 'email' | 'password'
      >(invalid.error);
      expect(errors.nome).toBeTruthy();
      expect(errors.username).toBeTruthy();
      expect(errors.email).toBeTruthy();
      expect(errors.password).toContain('8 caracteres');
    }
  });

  it('valida completeProfileSchema mantendo privacidade padrão como privado', () => {
    const parsed = completeProfileSchema.safeParse({
      nome: 'Lucas Pereira',
      username: 'lucas_p',
    });
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.publico).toBe(false);
    }
  });
});

describe('Mapeamento de erros de autenticação em pt-BR', () => {
  it('identifica violação de unicidade de username (23505)', () => {
    const err = {
      code: '23505',
      message:
        'duplicate key value violates unique constraint "perfis_username_key"',
    };
    expect(isUsernameUniqueViolation(err)).toBe(true);
    expect(mapAuthErrorMessage(err)).toContain('já está em uso');
  });

  it('traduz erros comuns do Supabase Auth para mensagens amigáveis em português', () => {
    expect(
      mapAuthErrorMessage({ code: 'invalid_credentials' })
    ).toContain('E-mail ou senha incorretos');
    expect(
      mapAuthErrorMessage({ message: 'Email not confirmed' })
    ).toContain('Confirme seu e-mail');
    expect(
      mapAuthErrorMessage({ code: 'user_already_exists' })
    ).toContain('já está cadastrado');
    expect(
      mapAuthErrorMessage({ message: 'Unsupported provider: provider is not enabled' })
    ).toContain('login com Google');
    expect(
      mapAuthErrorMessage({ message: 'Failed to fetch' })
    ).toContain('conectar ao servidor');
  });
});

describe('Redirecionamento autenticado e desautenticado (resolveAuthRedirect)', () => {
  it('não redireciona enquanto carrega ou durante callback OAuth', () => {
    expect(
      resolveAuthRedirect({
        status: 'loading',
        needsProfileCompletion: false,
        inAuthGroup: false,
        isCallbackRoute: false,
        isCompleteProfileRoute: false,
      })
    ).toBeNull();

    expect(
      resolveAuthRedirect({
        status: 'unauthenticated',
        needsProfileCompletion: false,
        inAuthGroup: false,
        isCallbackRoute: true,
        isCompleteProfileRoute: false,
      })
    ).toBeNull();
  });

  it('redireciona usuário desautenticado fora do grupo (auth) ou em completar-perfil para /(auth)/entrar', () => {
    expect(
      resolveAuthRedirect({
        status: 'unauthenticated',
        needsProfileCompletion: false,
        inAuthGroup: false,
        isCallbackRoute: false,
        isCompleteProfileRoute: false,
      })
    ).toBe('/(auth)/entrar');

    expect(
      resolveAuthRedirect({
        status: 'unauthenticated',
        needsProfileCompletion: false,
        inAuthGroup: true,
        isCallbackRoute: false,
        isCompleteProfileRoute: true,
      })
    ).toBe('/(auth)/entrar');

    expect(
      resolveAuthRedirect({
        status: 'unauthenticated',
        needsProfileCompletion: false,
        inAuthGroup: true,
        isCallbackRoute: false,
        isCompleteProfileRoute: false,
      })
    ).toBeNull();
  });

  it('direciona usuário autenticado sem perfil concluído para /(auth)/completar-perfil e completo para /(tabs)', () => {
    expect(
      resolveAuthRedirect({
        status: 'authenticated',
        needsProfileCompletion: true,
        inAuthGroup: false,
        isCallbackRoute: false,
        isCompleteProfileRoute: false,
      })
    ).toBe('/(auth)/completar-perfil');

    expect(
      resolveAuthRedirect({
        status: 'authenticated',
        needsProfileCompletion: true,
        inAuthGroup: true,
        isCallbackRoute: false,
        isCompleteProfileRoute: true,
      })
    ).toBeNull();

    expect(
      resolveAuthRedirect({
        status: 'authenticated',
        needsProfileCompletion: false,
        inAuthGroup: true,
        isCallbackRoute: false,
        isCompleteProfileRoute: false,
      })
    ).toBe('/(tabs)');

    expect(
      resolveAuthRedirect({
        status: 'authenticated',
        needsProfileCompletion: false,
        inAuthGroup: false,
        isCallbackRoute: false,
        isCompleteProfileRoute: false,
      })
    ).toBeNull();
  });
});

describe('Callback OAuth (?search e #hash) e detecção de colisão de username', () => {
  it('extrai code e erros tanto da query string quanto do fragmento #hash', () => {
    expect(parseOAuthCallbackParams({ search: '?code=pkce-123' })).toEqual({
      code: 'pkce-123',
      type: null,
      error: null,
      errorDescription: null,
    });

    expect(
      parseOAuthCallbackParams({
        hash: '#error=access_denied&error_description=User+denied',
      })
    ).toEqual({
      code: null,
      type: null,
      error: 'access_denied',
      errorDescription: 'User denied',
    });

    expect(
      parseOAuthCallbackParams({
        hash: '#error_code=otp_expired&error_description=Link+expired',
      })
    ).toEqual({
      code: null,
      type: null,
      error: 'otp_expired',
      errorDescription: 'Link expired',
    });

    expect(mapOAuthCallbackErrorMessage('access_denied', 'User denied')).toContain(
      'cancelado ou não autorizado'
    );
    expect(mapOAuthCallbackErrorMessage('otp_expired', 'Link expired')).toContain(
      'expirou'
    );
  });

  it('detecta colisão apenas quando o username atribuído difere do solicitado', () => {
    expect(detectUsernameCollision(undefined, 'rls_dono')).toBeNull();
    expect(detectUsernameCollision('rls_dono', 'rls_dono')).toBeNull();
    expect(detectUsernameCollision('@RLS_Dono', 'rls_dono_e7d2')).toEqual({
      requested: 'rls_dono',
      assigned: 'rls_dono_e7d2',
    });
  });
});
