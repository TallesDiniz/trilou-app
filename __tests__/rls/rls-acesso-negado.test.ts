import {
  RLS_TEST_ACCOUNTS,
  TINY_PNG_BYTES,
  cleanupUserData,
  createAnonClient,
  ensurePerfil,
  signInTestAccount,
  type AuthenticatedTestUser,
  type TypedSupabaseClient,
} from './helpers';

describe('RLS e Storage do Trilou — validação real com anon key', () => {
  let anon: TypedSupabaseClient;
  let dono: AuthenticatedTestUser;
  let naoSeguidor: AuthenticatedTestUser;
  let pendente: AuthenticatedTestUser;
  let aceito: AuthenticatedTestUser;
  let bloqueadoPorDono: AuthenticatedTestUser;
  let bloqueouDono: AuthenticatedTestUser;

  let itemPublicoId: string;
  let itemPrivadoId: string;
  let capaPublicaPath: string;
  let capaPrivadaPath: string;
  let jornadaVisivelId: string;
  let jornadaComentPrivadoId: string;
  let jornadaPrivadaId: string;
  let registroVisivelId: string;
  let registroPrivadoId: string;

  beforeAll(async () => {
    anon = createAnonClient();

    [dono, naoSeguidor, pendente, aceito, bloqueadoPorDono, bloqueouDono] =
      await Promise.all([
        signInTestAccount(RLS_TEST_ACCOUNTS.dono),
        signInTestAccount(RLS_TEST_ACCOUNTS.naoSeguidor),
        signInTestAccount(RLS_TEST_ACCOUNTS.pendente),
        signInTestAccount(RLS_TEST_ACCOUNTS.aceito),
        signInTestAccount(RLS_TEST_ACCOUNTS.bloqueadoPorDono),
        signInTestAccount(RLS_TEST_ACCOUNTS.bloqueouDono),
      ]);

    const allUsers = [
      dono,
      naoSeguidor,
      pendente,
      aceito,
      bloqueadoPorDono,
      bloqueouDono,
    ];

    // Garante perfis criados e limpa restos de execuções anteriores
    await ensurePerfil(dono, { nome: RLS_TEST_ACCOUNTS.dono.nome, publico: false });
    await ensurePerfil(naoSeguidor, {
      nome: RLS_TEST_ACCOUNTS.naoSeguidor.nome,
      publico: false,
    });
    await ensurePerfil(pendente, {
      nome: RLS_TEST_ACCOUNTS.pendente.nome,
      publico: false,
    });
    await ensurePerfil(aceito, { nome: RLS_TEST_ACCOUNTS.aceito.nome, publico: false });
    await ensurePerfil(bloqueadoPorDono, {
      nome: RLS_TEST_ACCOUNTS.bloqueadoPorDono.nome,
      publico: true,
    });
    await ensurePerfil(bloqueouDono, {
      nome: RLS_TEST_ACCOUNTS.bloqueouDono.nome,
      publico: true,
    });

    for (const user of allUsers) {
      await cleanupUserData(user);
    }

    // Dono cria 2 itens (1 com jornada visível + 1 somente com jornada privada)
    const { data: itemPub, error: errItemPub } = await dono.client
      .from('itens')
      .insert({
        criado_por: dono.userId,
        tipo: 'livro',
        titulo: 'Grande Sertão: Veredas',
        total: 600,
        unidade: 'paginas',
      })
      .select('id')
      .single();
    expect(errItemPub).toBeNull();
    if (!itemPub) throw new Error('Falha ao criar itemPublico');
    itemPublicoId = itemPub.id;

    const { data: itemPriv, error: errItemPriv } = await dono.client
      .from('itens')
      .insert({
        criado_por: dono.userId,
        tipo: 'filme',
        titulo: 'Diário Secreto',
        unidade: 'visto',
      })
      .select('id')
      .single();
    expect(errItemPriv).toBeNull();
    if (!itemPriv) throw new Error('Falha ao criar itemPrivado');
    itemPrivadoId = itemPriv.id;

    // Upload de capas reais no bucket privado capas
    capaPublicaPath = `${dono.userId}/${itemPublicoId}.png`;
    capaPrivadaPath = `${dono.userId}/${itemPrivadoId}.png`;

    const { error: errUpPub } = await dono.client.storage
      .from('capas')
      .upload(capaPublicaPath, TINY_PNG_BYTES, { contentType: 'image/png' });
    expect(errUpPub).toBeNull();

    const { error: errUpPriv } = await dono.client.storage
      .from('capas')
      .upload(capaPrivadaPath, TINY_PNG_BYTES, { contentType: 'image/png' });
    expect(errUpPriv).toBeNull();

    const { error: errCapaUpdate } = await dono.client
      .from('itens')
      .update({ capa: capaPublicaPath })
      .eq('id', itemPublicoId);
    expect(errCapaUpdate).toBeNull();

    // Jornada visível com comentário público
    const { data: jVis, error: errJVis } = await dono.client
      .from('jornadas')
      .insert({
        usuario_id: dono.userId,
        item_id: itemPublicoId,
        status: 'em_andamento',
        nota: 4.5,
        privado: false,
        comentario_publico: true,
        inicio: '2026-01-01',
        inicio_precisao: 'mes',
      })
      .select('id')
      .single();
    expect(errJVis).toBeNull();
    if (!jVis) throw new Error('Falha ao criar jornadaVisivel');
    jornadaVisivelId = jVis.id;

    // Jornada visível com comentário privado (releitura do mesmo item)
    const { data: jComPriv, error: errJComPriv } = await dono.client
      .from('jornadas')
      .insert({
        usuario_id: dono.userId,
        item_id: itemPublicoId,
        status: 'concluido',
        nota: 5.0,
        privado: false,
        comentario_publico: false,
        inicio: '2025-01-01',
        inicio_precisao: 'ano',
        fim: '2025-06-15',
        fim_precisao: 'dia',
      })
      .select('id')
      .single();
    expect(errJComPriv).toBeNull();
    if (!jComPriv) throw new Error('Falha ao criar jornadaComentPrivado');
    jornadaComentPrivadoId = jComPriv.id;

    // Jornada privada (itemPrivado só tem esta jornada)
    const { data: jPriv, error: errJPriv } = await dono.client
      .from('jornadas')
      .insert({
        usuario_id: dono.userId,
        item_id: itemPrivadoId,
        status: 'concluido',
        privado: true,
        comentario_publico: true,
      })
      .select('id')
      .single();
    expect(errJPriv).toBeNull();
    if (!jPriv) throw new Error('Falha ao criar jornadaPrivada');
    jornadaPrivadaId = jPriv.id;

    // Comentários em cada jornada
    const { error: errComentarios } = await dono.client.from('comentarios').insert([
      { jornada_id: jornadaVisivelId, texto: 'Comentário público sobre o livro' },
      { jornada_id: jornadaComentPrivadoId, texto: 'Anotação pessoal oculta' },
      { jornada_id: jornadaPrivadaId, texto: 'Comentário de jornada privada' },
    ]);
    expect(errComentarios).toBeNull();

    // Registros de progresso
    const { data: regVis, error: errRegVis } = await dono.client
      .from('registros')
      .insert({
        jornada_id: jornadaVisivelId,
        valor_atual: 120,
        avanco: 40,
      })
      .select('id')
      .single();
    expect(errRegVis).toBeNull();
    if (!regVis) throw new Error('Falha ao criar registroVisivel');
    registroVisivelId = regVis.id;

    const { data: regPriv, error: errRegPriv } = await dono.client
      .from('registros')
      .insert({
        jornada_id: jornadaPrivadaId,
        valor_atual: 1,
      })
      .select('id')
      .single();
    expect(errRegPriv).toBeNull();
    if (!regPriv) throw new Error('Falha ao criar registroPrivado');
    registroPrivadoId = regPriv.id;

    // Relacionamentos sociais:
    // 1. pendente solicita seguir dono (perfil privado -> nasce pendente)
    const { error: errPend } = await pendente.client.from('seguimentos').insert({
      seguidor_id: pendente.userId,
      seguido_id: dono.userId,
      estado: 'pendente',
    });
    expect(errPend).toBeNull();

    // 2. aceito solicita seguir dono e dono aceita
    const { error: errAcReq } = await aceito.client.from('seguimentos').insert({
      seguidor_id: aceito.userId,
      seguido_id: dono.userId,
      estado: 'pendente',
    });
    expect(errAcReq).toBeNull();
    const { error: errAcOk } = await dono.client
      .from('seguimentos')
      .update({ estado: 'aceito' })
      .eq('seguidor_id', aceito.userId)
      .eq('seguido_id', dono.userId);
    expect(errAcOk).toBeNull();

    // 3. bloqueadoPorDono era seguidor aceito, mas dono o bloqueia
    const { error: errB1Req } = await bloqueadoPorDono.client
      .from('seguimentos')
      .insert({
        seguidor_id: bloqueadoPorDono.userId,
        seguido_id: dono.userId,
        estado: 'pendente',
      });
    expect(errB1Req).toBeNull();
    const { error: errB1Ok } = await dono.client
      .from('seguimentos')
      .update({ estado: 'aceito' })
      .eq('seguidor_id', bloqueadoPorDono.userId)
      .eq('seguido_id', dono.userId);
    expect(errB1Ok).toBeNull();
    const { error: errBlock1 } = await dono.client.from('bloqueios').insert({
      bloqueador_id: dono.userId,
      bloqueado_id: bloqueadoPorDono.userId,
    });
    expect(errBlock1).toBeNull();

    // 4. bloqueouDono era seguidor aceito, mas bloqueia o dono (direção inversa)
    const { error: errB2Req } = await bloqueouDono.client.from('seguimentos').insert({
      seguidor_id: bloqueouDono.userId,
      seguido_id: dono.userId,
      estado: 'pendente',
    });
    expect(errB2Req).toBeNull();
    const { error: errB2Ok } = await dono.client
      .from('seguimentos')
      .update({ estado: 'aceito' })
      .eq('seguidor_id', bloqueouDono.userId)
      .eq('seguido_id', dono.userId);
    expect(errB2Ok).toBeNull();
    const { error: errBlock2 } = await bloqueouDono.client.from('bloqueios').insert({
      bloqueador_id: bloqueouDono.userId,
      bloqueado_id: dono.userId,
    });
    expect(errBlock2).toBeNull();
  });

  afterAll(async () => {
    const allUsers = [
      dono,
      naoSeguidor,
      pendente,
      aceito,
      bloqueadoPorDono,
      bloqueouDono,
    ].filter(Boolean);

    for (const user of allUsers) {
      await cleanupUserData(user);
    }
    if (dono) {
      await ensurePerfil(dono, { nome: RLS_TEST_ACCOUNTS.dono.nome, publico: false });
    }
  });

  // ==========================================================================
  // 1. Dono
  // ==========================================================================
  describe('1. Dono', () => {
    it('lê todos os próprios dados, inclusive jornada privada, comentário oculto e bloqueios', async () => {
      const [itens, jornadas, comentarios, registros, bloqueios] = await Promise.all([
        dono.client.from('itens').select('id').eq('criado_por', dono.userId),
        dono.client.from('jornadas').select('id').eq('usuario_id', dono.userId),
        dono.client
          .from('comentarios')
          .select('jornada_id')
          .in('jornada_id', [jornadaVisivelId, jornadaComentPrivadoId, jornadaPrivadaId]),
        dono.client
          .from('registros')
          .select('id')
          .in('id', [registroVisivelId, registroPrivadoId]),
        dono.client.from('bloqueios').select('bloqueado_id').eq('bloqueador_id', dono.userId),
      ]);

      expect(itens.data?.map((r) => r.id).sort()).toEqual(
        [itemPublicoId, itemPrivadoId].sort()
      );
      expect(jornadas.data?.map((r) => r.id).sort()).toEqual(
        [jornadaVisivelId, jornadaComentPrivadoId, jornadaPrivadaId].sort()
      );
      expect(comentarios.data?.map((r) => r.jornada_id).sort()).toEqual(
        [jornadaVisivelId, jornadaComentPrivadoId, jornadaPrivadaId].sort()
      );
      expect(registros.data?.map((r) => r.id).sort()).toEqual(
        [registroVisivelId, registroPrivadoId].sort()
      );
      expect(bloqueios.data?.map((r) => r.bloqueado_id)).toEqual([
        bloqueadoPorDono.userId,
      ]);
    });

    it('faz download e upsert da própria capa e rejeita MIME inválido, > 2 MB e caminho alheio', async () => {
      const dl = await dono.client.storage.from('capas').download(capaPrivadaPath);
      expect(dl.error).toBeNull();
      expect(dl.data?.size).toBeGreaterThan(0);

      const upsertRes = await dono.client.storage
        .from('capas')
        .upload(capaPublicaPath, TINY_PNG_BYTES, {
          contentType: 'image/png',
          upsert: true,
        });
      expect(upsertRes.error).toBeNull();

      // MIME proibido (text/plain)
      const badMime = await dono.client.storage
        .from('capas')
        .upload(`${dono.userId}/${itemPublicoId}.png`, new Uint8Array([65, 66, 67]), {
          contentType: 'text/plain',
          upsert: true,
        });
      expect(badMime.error).not.toBeNull();

      // Limite > 2 MB
      const over2Mb = new Uint8Array(2 * 1024 * 1024 + 1024);
      const tooBig = await dono.client.storage
        .from('capas')
        .upload(`${dono.userId}/${itemPublicoId}.png`, over2Mb, {
          contentType: 'image/png',
          upsert: true,
        });
      expect(tooBig.error).not.toBeNull();

      // Caminho fora da própria pasta
      const wrongFolder = await dono.client.storage
        .from('capas')
        .upload(`${aceito.userId}/${itemPublicoId}.png`, TINY_PNG_BYTES, {
          contentType: 'image/png',
        });
      expect(wrongFolder.error).not.toBeNull();

      // Consegue remover a própria capa mesmo após apagar o item correspondente
      const { data: tempItem, error: errTempItem } = await dono.client
        .from('itens')
        .insert({
          criado_por: dono.userId,
          tipo: 'curso',
          titulo: 'Curso Temporário',
          unidade: 'modulos',
        })
        .select('id')
        .single();
      expect(errTempItem).toBeNull();
      if (!tempItem) throw new Error('Falha ao criar item temporário');

      const tempCapaPath = `${dono.userId}/${tempItem.id}.png`;
      const upTemp = await dono.client.storage
        .from('capas')
        .upload(tempCapaPath, TINY_PNG_BYTES, { contentType: 'image/png' });
      expect(upTemp.error).toBeNull();

      const delTempItem = await dono.client.from('itens').delete().eq('id', tempItem.id);
      expect(delTempItem.error).toBeNull();

      const delTempCapa = await dono.client.storage.from('capas').remove([tempCapaPath]);
      expect(delTempCapa.error).toBeNull();
      expect(delTempCapa.data).toHaveLength(1);
    });
  });

  // ==========================================================================
  // 2. Anônimo (sem sessão)
  // ==========================================================================
  describe('2. Anônimo', () => {
    it('tem acesso negado em todas as 8 tabelas e no bucket capas', async () => {
      const [
        perfis,
        itens,
        jornadas,
        comentarios,
        registros,
        seguimentos,
        bloqueios,
        reacoes,
      ] = await Promise.all([
        anon.from('perfis').select('*'),
        anon.from('itens').select('*'),
        anon.from('jornadas').select('*'),
        anon.from('comentarios').select('*'),
        anon.from('registros').select('*'),
        anon.from('seguimentos').select('*'),
        anon.from('bloqueios').select('*'),
        anon.from('reacoes').select('*'),
      ]);

      expect(perfis.data ?? []).toHaveLength(0);
      expect(itens.data ?? []).toHaveLength(0);
      expect(jornadas.data ?? []).toHaveLength(0);
      expect(comentarios.data ?? []).toHaveLength(0);
      expect(registros.data ?? []).toHaveLength(0);
      expect(seguimentos.data ?? []).toHaveLength(0);
      expect(bloqueios.data ?? []).toHaveLength(0);
      expect(reacoes.data ?? []).toHaveLength(0);

      const anonInsert = await anon.from('itens').insert({
        criado_por: dono.userId,
        tipo: 'livro',
        titulo: 'Invasão anônima',
      });
      expect(anonInsert.error).not.toBeNull();

      const anonDownload = await anon.storage.from('capas').download(capaPublicaPath);
      expect(anonDownload.error).not.toBeNull();

      const anonUpload = await anon.storage
        .from('capas')
        .upload(`${dono.userId}/${itemPublicoId}.png`, TINY_PNG_BYTES, {
          contentType: 'image/png',
        });
      expect(anonUpload.error).not.toBeNull();

      const anonRpcBlocks = await anon.rpc('listar_meus_bloqueios');
      expect(anonRpcBlocks.error).not.toBeNull();
    });
  });

  // ==========================================================================
  // 3. Não seguidor (perfil privado vs. público)
  // ==========================================================================
  describe('3. Não seguidor', () => {
    it('em perfil privado vê apenas perfis (nome/username), sem acesso a conteúdo, capa ou reação', async () => {
      const perfil = await naoSeguidor.client
        .from('perfis')
        .select('id, nome, username, publico')
        .eq('id', dono.userId);
      expect(perfil.error).toBeNull();
      expect(perfil.data).toHaveLength(1);
      expect(perfil.data?.[0]?.username).toBe(dono.username);

      const [itens, jornadas, comentarios, registros] = await Promise.all([
        naoSeguidor.client.from('itens').select('id').eq('criado_por', dono.userId),
        naoSeguidor.client.from('jornadas').select('id').eq('usuario_id', dono.userId),
        naoSeguidor.client
          .from('comentarios')
          .select('jornada_id')
          .in('jornada_id', [jornadaVisivelId, jornadaComentPrivadoId, jornadaPrivadaId]),
        naoSeguidor.client
          .from('registros')
          .select('id')
          .in('id', [registroVisivelId, registroPrivadoId]),
      ]);

      expect(itens.data).toHaveLength(0);
      expect(jornadas.data).toHaveLength(0);
      expect(comentarios.data).toHaveLength(0);
      expect(registros.data).toHaveLength(0);

      const dl = await naoSeguidor.client.storage.from('capas').download(capaPublicaPath);
      expect(dl.error).not.toBeNull();

      // Não pode reagir a registro invisível
      const reactRes = await naoSeguidor.client.from('reacoes').insert({
        usuario_id: naoSeguidor.userId,
        registro_id: registroVisivelId,
        tipo: 'curtir',
      });
      expect(reactRes.error).not.toBeNull();

      // Em perfil privado, não pode inserir seguimento já como 'aceito'
      const cheatFollow = await naoSeguidor.client.from('seguimentos').insert({
        seguidor_id: naoSeguidor.userId,
        seguido_id: dono.userId,
        estado: 'aceito',
      });
      expect(cheatFollow.error).not.toBeNull();

      // Não pode criar jornada vinculada a item do dono
      const hijackJornada = await naoSeguidor.client.from('jornadas').insert({
        usuario_id: naoSeguidor.userId,
        item_id: itemPublicoId,
        status: 'em_andamento',
      });
      expect(hijackJornada.error).not.toBeNull();
    });

    it('quando o perfil fica público vê conteúdo não privado e capa; ao voltar a privado perde acesso enquanto aceito mantém', async () => {
      try {
        const { error: errPub } = await dono.client
          .from('perfis')
          .update({ publico: true })
          .eq('id', dono.userId);
        expect(errPub).toBeNull();

        const [itens, jornadas, comentarios, registros, dlPub, dlPriv] =
          await Promise.all([
            naoSeguidor.client.from('itens').select('id').eq('criado_por', dono.userId),
            naoSeguidor.client.from('jornadas').select('id').eq('usuario_id', dono.userId),
            naoSeguidor.client
              .from('comentarios')
              .select('jornada_id')
              .in('jornada_id', [
                jornadaVisivelId,
                jornadaComentPrivadoId,
                jornadaPrivadaId,
              ]),
            naoSeguidor.client
              .from('registros')
              .select('id')
              .in('id', [registroVisivelId, registroPrivadoId]),
            naoSeguidor.client.storage.from('capas').download(capaPublicaPath),
            naoSeguidor.client.storage.from('capas').download(capaPrivadaPath),
          ]);

        // Vê apenas itemPublico, jornadas não privadas, comentário público e capa pública
        expect(itens.data?.map((r) => r.id)).toEqual([itemPublicoId]);
        expect(jornadas.data?.map((r) => r.id).sort()).toEqual(
          [jornadaVisivelId, jornadaComentPrivadoId].sort()
        );
        expect(comentarios.data?.map((r) => r.jornada_id)).toEqual([jornadaVisivelId]);
        expect(registros.data?.map((r) => r.id)).toEqual([registroVisivelId]);
        expect(dlPub.error).toBeNull();
        expect(dlPriv.error).not.toBeNull();

        // Em perfil público, pode seguir direto como 'aceito' (e remover depois)
        const followPublic = await naoSeguidor.client.from('seguimentos').insert({
          seguidor_id: naoSeguidor.userId,
          seguido_id: dono.userId,
          estado: 'aceito',
        });
        expect(followPublic.error).toBeNull();
        await naoSeguidor.client
          .from('seguimentos')
          .delete()
          .eq('seguidor_id', naoSeguidor.userId)
          .eq('seguido_id', dono.userId);
      } finally {
        await dono.client
          .from('perfis')
          .update({ publico: false })
          .eq('id', dono.userId);
      }

      // Público -> privado: não seguidor perde acesso; seguidor aceito continua vendo
      const naoSegAfter = await naoSeguidor.client
        .from('jornadas')
        .select('id')
        .eq('usuario_id', dono.userId);
      expect(naoSegAfter.data).toHaveLength(0);

      const aceitoAfter = await aceito.client
        .from('jornadas')
        .select('id')
        .eq('usuario_id', dono.userId);
      expect(aceitoAfter.data?.map((r) => r.id).sort()).toEqual(
        [jornadaVisivelId, jornadaComentPrivadoId].sort()
      );
    });

    it('autor consegue ler e remover a própria reação mesmo após perder acesso ao registro (público -> privado)', async () => {
      try {
        const { error: errPub } = await dono.client
          .from('perfis')
          .update({ publico: true })
          .eq('id', dono.userId);
        expect(errPub).toBeNull();

        // Não seguidor reage enquanto o perfil está público
        const reactWhilePublic = await naoSeguidor.client.from('reacoes').insert({
          usuario_id: naoSeguidor.userId,
          registro_id: registroVisivelId,
          tipo: 'curtir',
        });
        expect(reactWhilePublic.error).toBeNull();
      } finally {
        // Dono volta o perfil para privado
        await dono.client
          .from('perfis')
          .update({ publico: false })
          .eq('id', dono.userId);
      }

      // Não seguidor perde visão do registro, mas continua vendo a própria reação (LGPD) e consegue apagá-la
      const registroAposPrivado = await naoSeguidor.client
        .from('registros')
        .select('id')
        .eq('id', registroVisivelId);
      expect(registroAposPrivado.data).toHaveLength(0);

      const ownReaction = await naoSeguidor.client
        .from('reacoes')
        .select('usuario_id, registro_id, tipo')
        .eq('usuario_id', naoSeguidor.userId)
        .eq('registro_id', registroVisivelId);
      expect(ownReaction.error).toBeNull();
      expect(ownReaction.data).toHaveLength(1);

      const deletedOwnReaction = await naoSeguidor.client
        .from('reacoes')
        .delete()
        .eq('usuario_id', naoSeguidor.userId)
        .eq('registro_id', registroVisivelId)
        .select('usuario_id');
      expect(deletedOwnReaction.error).toBeNull();
      expect(deletedOwnReaction.data).toHaveLength(1);
    });
  });

  // ==========================================================================
  // 4. Seguidor pendente
  // ==========================================================================
  describe('4. Seguidor pendente', () => {
    it('não acessa conteúdo privado nem capa e não consegue auto-aceitar o seguimento', async () => {
      const [itens, jornadas, comentarios, registros, dlPub] = await Promise.all([
        pendente.client.from('itens').select('id').eq('criado_por', dono.userId),
        pendente.client.from('jornadas').select('id').eq('usuario_id', dono.userId),
        pendente.client
          .from('comentarios')
          .select('jornada_id')
          .in('jornada_id', [jornadaVisivelId, jornadaComentPrivadoId, jornadaPrivadaId]),
        pendente.client
          .from('registros')
          .select('id')
          .in('id', [registroVisivelId, registroPrivadoId]),
        pendente.client.storage.from('capas').download(capaPublicaPath),
      ]);

      expect(itens.data).toHaveLength(0);
      expect(jornadas.data).toHaveLength(0);
      expect(comentarios.data).toHaveLength(0);
      expect(registros.data).toHaveLength(0);
      expect(dlPub.error).not.toBeNull();

      // Tentativa de auto-aceite deve ser negada pelo banco (0 linhas atualizadas)
      const selfAccept = await pendente.client
        .from('seguimentos')
        .update({ estado: 'aceito' })
        .eq('seguidor_id', pendente.userId)
        .eq('seguido_id', dono.userId)
        .select('estado');
      expect(selfAccept.data ?? []).toHaveLength(0);

      // Confirma que o estado segue 'pendente'
      const checkState = await pendente.client
        .from('seguimentos')
        .select('estado')
        .eq('seguidor_id', pendente.userId)
        .eq('seguido_id', dono.userId)
        .single();
      expect(checkState.data?.estado).toBe('pendente');
    });
  });

  // ==========================================================================
  // 5. Seguidor aceito
  // ==========================================================================
  describe('5. Seguidor aceito', () => {
    it('lê conteúdo visível e capa, reage ao registro visível e é bloqueado em privados e escritas do dono', async () => {
      const [itens, jornadas, comentarios, registros, bloqueios, dlPub, dlPriv] =
        await Promise.all([
          aceito.client.from('itens').select('id').eq('criado_por', dono.userId),
          aceito.client.from('jornadas').select('id').eq('usuario_id', dono.userId),
          aceito.client
            .from('comentarios')
            .select('jornada_id')
            .in('jornada_id', [
              jornadaVisivelId,
              jornadaComentPrivadoId,
              jornadaPrivadaId,
            ]),
          aceito.client
            .from('registros')
            .select('id')
            .in('id', [registroVisivelId, registroPrivadoId]),
          aceito.client
            .from('bloqueios')
            .select('*')
            .eq('bloqueador_id', dono.userId),
          aceito.client.storage.from('capas').download(capaPublicaPath),
          aceito.client.storage.from('capas').download(capaPrivadaPath),
        ]);

      expect(itens.data?.map((r) => r.id)).toEqual([itemPublicoId]);
      expect(jornadas.data?.map((r) => r.id).sort()).toEqual(
        [jornadaVisivelId, jornadaComentPrivadoId].sort()
      );
      expect(comentarios.data?.map((r) => r.jornada_id)).toEqual([jornadaVisivelId]);
      expect(registros.data?.map((r) => r.id)).toEqual([registroVisivelId]);
      expect(bloqueios.data).toHaveLength(0);
      expect(dlPub.error).toBeNull();
      expect(dlPriv.error).not.toBeNull();

      // Reage ao registro visível, atualiza tipo e não pode reagir ao registro privado
      const reactOk = await aceito.client.from('reacoes').insert({
        usuario_id: aceito.userId,
        registro_id: registroVisivelId,
        tipo: 'curtir',
      });
      expect(reactOk.error).toBeNull();

      const reactUpdate = await aceito.client
        .from('reacoes')
        .update({ tipo: 'fogo' })
        .eq('usuario_id', aceito.userId)
        .eq('registro_id', registroVisivelId)
        .select('tipo')
        .single();
      expect(reactUpdate.error).toBeNull();
      expect(reactUpdate.data?.tipo).toBe('fogo');

      const reactPriv = await aceito.client.from('reacoes').insert({
        usuario_id: aceito.userId,
        registro_id: registroPrivadoId,
        tipo: 'aplaudir',
      });
      expect(reactPriv.error).not.toBeNull();

      // Não pode criar reação duplicada no mesmo registro
      const dupReact = await aceito.client.from('reacoes').insert({
        usuario_id: aceito.userId,
        registro_id: registroVisivelId,
        tipo: 'aplaudir',
      });
      expect(dupReact.error).not.toBeNull();

      // Dono vê a reação do seguidor aceito, mas NÃO consegue apagar reação alheia
      const donoDeleteOtherReact = await dono.client
        .from('reacoes')
        .delete()
        .eq('usuario_id', aceito.userId)
        .eq('registro_id', registroVisivelId)
        .select('usuario_id');
      expect(donoDeleteOtherReact.data ?? []).toHaveLength(0);

      // O próprio autor consegue remover sua reação
      const selfDeleteReact = await aceito.client
        .from('reacoes')
        .delete()
        .eq('usuario_id', aceito.userId)
        .eq('registro_id', registroVisivelId)
        .select('usuario_id');
      expect(selfDeleteReact.data).toHaveLength(1);

      // Seguidor aceito NÃO pode editar/apagar item, jornada ou capa do dono, nem criar bloqueio em nome do dono
      const editDonoItem = await aceito.client
        .from('itens')
        .update({ titulo: 'Alterado indevidamente' })
        .eq('id', itemPublicoId)
        .select('id');
      expect(editDonoItem.data ?? []).toHaveLength(0);

      const spoofBlock = await aceito.client.from('bloqueios').insert({
        bloqueador_id: dono.userId,
        bloqueado_id: naoSeguidor.userId,
      });
      expect(spoofBlock.error).not.toBeNull();

      const removeDonoCapa = await aceito.client.storage
        .from('capas')
        .remove([capaPublicaPath]);
      expect(removeDonoCapa.data ?? []).toHaveLength(0);

      const uploadOtherFolder = await aceito.client.storage
        .from('capas')
        .upload(capaPublicaPath, TINY_PNG_BYTES, {
          contentType: 'image/png',
          upsert: true,
        });
      expect(uploadOtherFolder.error).not.toBeNull();
    });
  });

  // ==========================================================================
  // 6. Bloqueado nas duas direções
  // ==========================================================================
  describe('6. Bloqueado (bidirecional)', () => {
    it('dono bloqueou usuário: nenhum vê perfil/conteúdo/capa do outro e bloqueado não acessa bloqueios', async () => {
      const [perfilDono, itens, jornadas, comentarios, registros, bloqueios, dlPub] =
        await Promise.all([
          bloqueadoPorDono.client.from('perfis').select('id').eq('id', dono.userId),
          bloqueadoPorDono.client
            .from('itens')
            .select('id')
            .eq('criado_por', dono.userId),
          bloqueadoPorDono.client
            .from('jornadas')
            .select('id')
            .eq('usuario_id', dono.userId),
          bloqueadoPorDono.client
            .from('comentarios')
            .select('jornada_id')
            .eq('jornada_id', jornadaVisivelId),
          bloqueadoPorDono.client
            .from('registros')
            .select('id')
            .eq('id', registroVisivelId),
          bloqueadoPorDono.client
            .from('bloqueios')
            .select('*')
            .eq('bloqueador_id', dono.userId),
          bloqueadoPorDono.client.storage.from('capas').download(capaPublicaPath),
        ]);

      expect(perfilDono.data).toHaveLength(0);
      expect(itens.data).toHaveLength(0);
      expect(jornadas.data).toHaveLength(0);
      expect(comentarios.data).toHaveLength(0);
      expect(registros.data).toHaveLength(0);
      expect(bloqueios.data).toHaveLength(0);
      expect(dlPub.error).not.toBeNull();

      // Bloqueado não pode remover o bloqueio do bloqueador nem reagir
      const delBlock = await bloqueadoPorDono.client
        .from('bloqueios')
        .delete()
        .eq('bloqueador_id', dono.userId)
        .eq('bloqueado_id', bloqueadoPorDono.userId)
        .select('bloqueador_id');
      expect(delBlock.data ?? []).toHaveLength(0);

      const reactBlocked = await bloqueadoPorDono.client.from('reacoes').insert({
        usuario_id: bloqueadoPorDono.userId,
        registro_id: registroVisivelId,
        tipo: 'curtir',
      });
      expect(reactBlocked.error).not.toBeNull();

      // Bloqueado não pode criar novo seguimento enquanto bloqueado
      const followWhileBlocked = await bloqueadoPorDono.client
        .from('seguimentos')
        .insert({
          seguidor_id: bloqueadoPorDono.userId,
          seguido_id: dono.userId,
          estado: 'pendente',
        });
      expect(followWhileBlocked.error).not.toBeNull();

      // Bidirecional: dono também não vê o perfil do usuário bloqueado via perfis
      const donoSeesBlocked = await dono.client
        .from('perfis')
        .select('id')
        .eq('id', bloqueadoPorDono.userId);
      expect(donoSeesBlocked.data).toHaveLength(0);

      // RPC listar_meus_bloqueios: apenas o bloqueador vê nome/username de quem bloqueou;
      // o usuário bloqueado recebe lista vazia (sem vazar quem o bloqueou)
      const [donoBlocksRpc, blockedUserBlocksRpc] = await Promise.all([
        dono.client.rpc('listar_meus_bloqueios'),
        bloqueadoPorDono.client.rpc('listar_meus_bloqueios'),
      ]);
      expect(donoBlocksRpc.error).toBeNull();
      expect(donoBlocksRpc.data).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            bloqueado_id: bloqueadoPorDono.userId,
            username: bloqueadoPorDono.username,
          }),
        ])
      );
      expect(blockedUserBlocksRpc.error).toBeNull();
      expect(blockedUserBlocksRpc.data ?? []).toHaveLength(0);
    });

    it('bloqueio limpa seguimento existente e desbloquear não restaura acesso ao perfil privado', async () => {
      try {
        // Dono remove o bloqueio sobre bloqueadoPorDono (que era seguidor aceito antes do bloqueio)
        const { error: errUnblock } = await dono.client
          .from('bloqueios')
          .delete()
          .eq('bloqueador_id', dono.userId)
          .eq('bloqueado_id', bloqueadoPorDono.userId);
        expect(errUnblock).toBeNull();

        // Trigger removeu a linha de seguimentos no momento do bloqueio
        const segRestante = await dono.client
          .from('seguimentos')
          .select('seguidor_id, seguido_id, estado')
          .or(
            `and(seguidor_id.eq.${bloqueadoPorDono.userId},seguido_id.eq.${dono.userId}),and(seguidor_id.eq.${dono.userId},seguido_id.eq.${bloqueadoPorDono.userId})`
          );
        expect(segRestante.error).toBeNull();
        expect(segRestante.data).toHaveLength(0);

        // Após desbloquear, bloqueadoPorDono volta a ver perfis, mas NÃO recupera acesso a conteúdo privado ou capas
        const [perfil, itens, jornadas, dlPub] = await Promise.all([
          bloqueadoPorDono.client.from('perfis').select('id').eq('id', dono.userId),
          bloqueadoPorDono.client
            .from('itens')
            .select('id')
            .eq('criado_por', dono.userId),
          bloqueadoPorDono.client
            .from('jornadas')
            .select('id')
            .eq('usuario_id', dono.userId),
          bloqueadoPorDono.client.storage.from('capas').download(capaPublicaPath),
        ]);

        expect(perfil.data).toHaveLength(1);
        expect(itens.data).toHaveLength(0);
        expect(jornadas.data).toHaveLength(0);
        expect(dlPub.error).not.toBeNull();
      } finally {
        // Restaura bloqueio para manter isolamento entre testes
        await dono.client.from('bloqueios').insert({
          bloqueador_id: dono.userId,
          bloqueado_id: bloqueadoPorDono.userId,
        });
      }
    });

    it('usuário bloqueou o dono (direção inversa): bloqueia visibilidade nos dois sentidos, impede novo seguimento e protege bloqueios', async () => {
      const [
        perfilDono,
        itens,
        jornadas,
        registros,
        dlPub,
        donoSeesBlocker,
        donoReadsBlocks,
        donoFollowsBlocker,
      ] = await Promise.all([
        bloqueouDono.client.from('perfis').select('id').eq('id', dono.userId),
        bloqueouDono.client.from('itens').select('id').eq('criado_por', dono.userId),
        bloqueouDono.client
          .from('jornadas')
          .select('id')
          .eq('usuario_id', dono.userId),
        bloqueouDono.client
          .from('registros')
          .select('id')
          .eq('id', registroVisivelId),
        bloqueouDono.client.storage.from('capas').download(capaPublicaPath),
        dono.client.from('perfis').select('id').eq('id', bloqueouDono.userId),
        dono.client
          .from('bloqueios')
          .select('*')
          .eq('bloqueador_id', bloqueouDono.userId),
        dono.client.from('seguimentos').insert({
          seguidor_id: dono.userId,
          seguido_id: bloqueouDono.userId,
          estado: 'pendente',
        }),
      ]);

      expect(perfilDono.data).toHaveLength(0);
      expect(itens.data).toHaveLength(0);
      expect(jornadas.data).toHaveLength(0);
      expect(registros.data).toHaveLength(0);
      expect(dlPub.error).not.toBeNull();
      expect(donoSeesBlocker.data).toHaveLength(0);
      expect(donoReadsBlocks.data).toHaveLength(0);
      expect(donoFollowsBlocker.error).not.toBeNull();
    });
  });

  // ==========================================================================
  // 7. Constraints de integridade do banco
  // ==========================================================================
  describe('7. Restrições de integridade (check e unique)', () => {
    it('rejeita nota fora do passo 0,5, data inconsistente com precisão, unidade incompatível, auto-bloqueio e reação inválida', async () => {
      const badNota = await dono.client.from('jornadas').insert({
        usuario_id: dono.userId,
        item_id: itemPublicoId,
        status: 'concluido',
        nota: 4.3,
      });
      expect(badNota.error).not.toBeNull();

      const badMes = await dono.client.from('jornadas').insert({
        usuario_id: dono.userId,
        item_id: itemPublicoId,
        status: 'concluido',
        inicio: '2026-03-15',
        inicio_precisao: 'mes',
      });
      expect(badMes.error).not.toBeNull();

      const badDesconhecida = await dono.client.from('jornadas').insert({
        usuario_id: dono.userId,
        item_id: itemPublicoId,
        status: 'concluido',
        inicio: '2026-03-01',
        inicio_precisao: 'desconhecida',
      });
      expect(badDesconhecida.error).not.toBeNull();

      const badUnidade = await dono.client.from('itens').insert({
        criado_por: dono.userId,
        tipo: 'filme',
        titulo: 'Unidade errada',
        unidade: 'paginas',
      });
      expect(badUnidade.error).not.toBeNull();

      const selfBlock = await dono.client.from('bloqueios').insert({
        bloqueador_id: dono.userId,
        bloqueado_id: dono.userId,
      });
      expect(selfBlock.error).not.toBeNull();

      const selfFollow = await dono.client.from('seguimentos').insert({
        seguidor_id: dono.userId,
        seguido_id: dono.userId,
        estado: 'pendente',
      });
      expect(selfFollow.error).not.toBeNull();

      const badReaction = await dono.client.from('reacoes').insert({
        usuario_id: dono.userId,
        registro_id: registroVisivelId,
        tipo: 'invalido',
      });
      expect(badReaction.error).not.toBeNull();

      // Username duplicado
      const dupUsername = await naoSeguidor.client
        .from('perfis')
        .update({ username: dono.username })
        .eq('id', naoSeguidor.userId);
      expect(dupUsername.error).not.toBeNull();
    });
  });
});
