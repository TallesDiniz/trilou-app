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

  // ==========================================================================
  // 8. Onda 1.1 — bio, avatares, metadados externos e numero_ciclo
  // ==========================================================================
  describe('8. Onda 1.1 — perfis (bio/avatar), itens externos, numero_ciclo e bucket avatares', () => {
    it('valida constraints de perfis.bio, avatar_preset e avatar_url e respeita RLS', async () => {
      const bio160 = 'a'.repeat(160);
      const bio161 = 'a'.repeat(161);
      const avatarPath = `${dono.userId}/avatar.webp`;

      try {
        // Dono atualiza campos válidos
        const validUpdate = await dono.client
          .from('perfis')
          .update({
            bio: bio160,
            avatar_preset: 'coruja_01',
            avatar_url: avatarPath,
          })
          .eq('id', dono.userId)
          .select('bio, avatar_preset, avatar_url')
          .single();
        expect(validUpdate.error).toBeNull();
        expect(validUpdate.data).toEqual({
          bio: bio160,
          avatar_preset: 'coruja_01',
          avatar_url: avatarPath,
        });

        // Autenticado não bloqueado lê os novos campos do perfil
        const naoSegRead = await naoSeguidor.client
          .from('perfis')
          .select('bio, avatar_preset, avatar_url')
          .eq('id', dono.userId)
          .single();
        expect(naoSegRead.error).toBeNull();
        expect(naoSegRead.data).toEqual({
          bio: bio160,
          avatar_preset: 'coruja_01',
          avatar_url: avatarPath,
        });

        // Anônimo e bloqueados (ambas direções) não leem perfil
        const [anonRead, blockedRead, blockerRead] = await Promise.all([
          anon.from('perfis').select('bio, avatar_preset, avatar_url').eq('id', dono.userId),
          bloqueadoPorDono.client
            .from('perfis')
            .select('bio, avatar_preset, avatar_url')
            .eq('id', dono.userId),
          bloqueouDono.client
            .from('perfis')
            .select('bio, avatar_preset, avatar_url')
            .eq('id', dono.userId),
        ]);
        expect(anonRead.data ?? []).toHaveLength(0);
        expect(blockedRead.data ?? []).toHaveLength(0);
        expect(blockerRead.data ?? []).toHaveLength(0);

        // Outro usuário não pode alterar bio/avatar do dono
        const otherEdit = await aceito.client
          .from('perfis')
          .update({ bio: 'Invadido' })
          .eq('id', dono.userId)
          .select('id');
        expect(otherEdit.data ?? []).toHaveLength(0);

        // Constraints inválidas
        const badBio = await dono.client
          .from('perfis')
          .update({ bio: bio161 })
          .eq('id', dono.userId);
        expect(badBio.error).not.toBeNull();

        const badPresetChars = await dono.client
          .from('perfis')
          .update({ avatar_preset: 'Coruja!' })
          .eq('id', dono.userId);
        expect(badPresetChars.error).not.toBeNull();

        const badPresetShort = await dono.client
          .from('perfis')
          .update({ avatar_preset: 'a' })
          .eq('id', dono.userId);
        expect(badPresetShort.error).not.toBeNull();

        const badAvatarOtherUser = await dono.client
          .from('perfis')
          .update({ avatar_url: `${aceito.userId}/avatar.webp` })
          .eq('id', dono.userId);
        expect(badAvatarOtherUser.error).not.toBeNull();

        const badAvatarExt = await dono.client
          .from('perfis')
          .update({ avatar_url: `${dono.userId}/avatar.gif` })
          .eq('id', dono.userId);
        expect(badAvatarExt.error).not.toBeNull();
      } finally {
        await dono.client
          .from('perfis')
          .update({ bio: null, avatar_preset: null, avatar_url: null })
          .eq('id', dono.userId);
      }
    });

    it('valida par consistente de itens.fonte_externa e external_id', async () => {
      const { data: validItem, error: validErr } = await dono.client
        .from('itens')
        .insert({
          criado_por: dono.userId,
          tipo: 'filme',
          titulo: 'Clube da Luta',
          unidade: 'visto',
          fonte_externa: 'tmdb',
          external_id: '550',
        })
        .select('id, fonte_externa, external_id')
        .single();
      expect(validErr).toBeNull();
      expect(validItem?.fonte_externa).toBe('tmdb');
      expect(validItem?.external_id).toBe('550');

      if (validItem) {
        await dono.client.from('itens').delete().eq('id', validItem.id);
      }

      const badFonte = await dono.client.from('itens').insert({
        criado_por: dono.userId,
        tipo: 'filme',
        titulo: 'Fonte inválida',
        fonte_externa: 'imdb',
        external_id: 'tt0137523',
      });
      expect(badFonte.error).not.toBeNull();

      const onlyFonte = await dono.client.from('itens').insert({
        criado_por: dono.userId,
        tipo: 'filme',
        titulo: 'Sem external_id',
        fonte_externa: 'tmdb',
      });
      expect(onlyFonte.error).not.toBeNull();

      const onlyExternalId = await dono.client.from('itens').insert({
        criado_por: dono.userId,
        tipo: 'jogo',
        titulo: 'Sem fonte_externa',
        external_id: '3498',
      });
      expect(onlyExternalId.error).not.toBeNull();

      const blankExternalId = await dono.client.from('itens').insert({
        criado_por: dono.userId,
        tipo: 'livro',
        titulo: 'ID em branco',
        fonte_externa: 'google_books',
        external_id: '   ',
      });
      expect(blankExternalId.error).not.toBeNull();
    });

    it('valida jornadas.numero_ciclo (padrão 1, aceita >= 1 e rejeita 0)', async () => {
      const { data: cicloDefault, error: errDefault } = await dono.client
        .from('jornadas')
        .insert({
          usuario_id: dono.userId,
          item_id: itemPublicoId,
          status: 'quero_consumir',
        })
        .select('id, numero_ciclo')
        .single();
      expect(errDefault).toBeNull();
      expect(cicloDefault?.numero_ciclo).toBe(1);

      const { data: ciclo2, error: errCiclo2 } = await dono.client
        .from('jornadas')
        .insert({
          usuario_id: dono.userId,
          item_id: itemPublicoId,
          status: 'em_andamento',
          numero_ciclo: 2,
        })
        .select('id, numero_ciclo')
        .single();
      expect(errCiclo2).toBeNull();
      expect(ciclo2?.numero_ciclo).toBe(2);

      const badCiclo0 = await dono.client.from('jornadas').insert({
        usuario_id: dono.userId,
        item_id: itemPublicoId,
        status: 'concluido',
        numero_ciclo: 0,
      });
      expect(badCiclo0.error).not.toBeNull();

      const idsToDelete = [cicloDefault?.id, ciclo2?.id].filter(
        (id): id is string => Boolean(id)
      );
      if (idsToDelete.length > 0) {
        await dono.client.from('jornadas').delete().in('id', idsToDelete);
      }
    });

    it('bucket avatares: escrita só do dono, limites/caminho estritos e leitura negada a anônimo e bloqueado (bidirecional)', async () => {
      const donoAvatarPath = `${dono.userId}/avatar.webp`;
      const blockedAvatarPath = `${bloqueadoPorDono.userId}/avatar.webp`;

      try {
        // Upload inicial pelo dono (300 KB máx, jpeg/png/webp)
        const upOk = await dono.client.storage
          .from('avatares')
          .upload(donoAvatarPath, TINY_PNG_BYTES, { contentType: 'image/webp' });
        expect(upOk.error).toBeNull();

        // Update/upsert pelo dono
        const upsertOk = await dono.client.storage
          .from('avatares')
          .upload(donoAvatarPath, TINY_PNG_BYTES, {
            contentType: 'image/webp',
            upsert: true,
          });
        expect(upsertOk.error).toBeNull();

        // Rejeita MIME inválido, > 300 KB, nome fora de avatar.{ext} e pasta alheia
        const badMime = await dono.client.storage
          .from('avatares')
          .upload(donoAvatarPath, new Uint8Array([65, 66, 67]), {
            contentType: 'text/plain',
            upsert: true,
          });
        expect(badMime.error).not.toBeNull();

        const over300Kb = new Uint8Array(307200 + 1024);
        const tooBig = await dono.client.storage
          .from('avatares')
          .upload(donoAvatarPath, over300Kb, {
            contentType: 'image/webp',
            upsert: true,
          });
        expect(tooBig.error).not.toBeNull();

        const badFilename = await dono.client.storage
          .from('avatares')
          .upload(`${dono.userId}/outro.webp`, TINY_PNG_BYTES, {
            contentType: 'image/webp',
          });
        expect(badFilename.error).not.toBeNull();

        const wrongFolder = await dono.client.storage
          .from('avatares')
          .upload(`${aceito.userId}/avatar.webp`, TINY_PNG_BYTES, {
            contentType: 'image/webp',
          });
        expect(wrongFolder.error).not.toBeNull();

        // Dono e usuários autenticados não bloqueados conseguem baixar/assinar
        const [donoDl, naoSegDl, aceitoSigned] = await Promise.all([
          dono.client.storage.from('avatares').download(donoAvatarPath),
          naoSeguidor.client.storage.from('avatares').download(donoAvatarPath),
          aceito.client.storage.from('avatares').createSignedUrl(donoAvatarPath, 60),
        ]);
        expect(donoDl.error).toBeNull();
        expect(naoSegDl.error).toBeNull();
        expect(aceitoSigned.error).toBeNull();
        expect(aceitoSigned.data?.signedUrl).toBeTruthy();

        // Outro usuário NÃO consegue sobrescrever ou apagar avatar do dono
        const otherOverwrite = await aceito.client.storage
          .from('avatares')
          .upload(donoAvatarPath, TINY_PNG_BYTES, {
            contentType: 'image/webp',
            upsert: true,
          });
        expect(otherOverwrite.error).not.toBeNull();

        const otherRemove = await aceito.client.storage
          .from('avatares')
          .remove([donoAvatarPath]);
        expect(otherRemove.data ?? []).toHaveLength(0);

        // Anônimo tem leitura e upload negados
        const [anonDl, anonUp] = await Promise.all([
          anon.storage.from('avatares').download(donoAvatarPath),
          anon.storage.from('avatares').upload(donoAvatarPath, TINY_PNG_BYTES, {
            contentType: 'image/webp',
            upsert: true,
          }),
        ]);
        expect(anonDl.error).not.toBeNull();
        expect(anonUp.error).not.toBeNull();

        // Bloqueado nas duas direções tem leitura negada
        const upBlockedAvatar = await bloqueadoPorDono.client.storage
          .from('avatares')
          .upload(blockedAvatarPath, TINY_PNG_BYTES, {
            contentType: 'image/webp',
            upsert: true,
          });
        expect(upBlockedAvatar.error).toBeNull();

        const [blockedReadsDono, blockerReadsDono, donoReadsBlocked] = await Promise.all([
          bloqueadoPorDono.client.storage.from('avatares').download(donoAvatarPath),
          bloqueouDono.client.storage.from('avatares').download(donoAvatarPath),
          dono.client.storage.from('avatares').download(blockedAvatarPath),
        ]);
        expect(blockedReadsDono.error).not.toBeNull();
        expect(blockerReadsDono.error).not.toBeNull();
        expect(donoReadsBlocked.error).not.toBeNull();

        // Dono consegue excluir o próprio avatar
        const delOk = await dono.client.storage
          .from('avatares')
          .remove([donoAvatarPath]);
        expect(delOk.error).toBeNull();
        expect(delOk.data).toHaveLength(1);
      } finally {
        await dono.client.storage.from('avatares').remove([donoAvatarPath]);
        await bloqueadoPorDono.client.storage
          .from('avatares')
          .remove([blockedAvatarPath]);
      }
    });
  });

  // ==========================================================================
  // 9. Onda 2.3 — catalogo_cache e itens.capa_externa_url
  // ==========================================================================
  describe('9. Onda 2.3 — catalogo_cache e itens.capa_externa_url', () => {
    it('bloqueia SELECT para anon e escrita (INSERT/UPDATE/DELETE) para authenticated em catalogo_cache', async () => {
      const anonSelect = await anon.from('catalogo_cache').select('*').limit(5);
      expect(anonSelect.error).not.toBeNull();

      const authSelect = await dono.client
        .from('catalogo_cache')
        .select('fonte, external_id, tipo')
        .limit(5);
      expect(authSelect.error).toBeNull();

      const authInsert = await dono.client.from('catalogo_cache').insert({
        fonte: 'tmdb',
        external_id: '999999999',
        tipo: 'filme',
        payload_json: { titulo: 'Teste Negado' },
      });
      expect(authInsert.error).not.toBeNull();

      const authUpdate = await dono.client
        .from('catalogo_cache')
        .update({ payload_json: { titulo: 'Update Negado' } })
        .eq('fonte', 'tmdb')
        .eq('external_id', '999999999')
        .eq('tipo', 'filme')
        .select('external_id');
      expect(authUpdate.error).not.toBeNull();

      const authDelete = await dono.client
        .from('catalogo_cache')
        .delete()
        .eq('fonte', 'tmdb')
        .eq('external_id', '999999999')
        .eq('tipo', 'filme')
        .select('external_id');
      expect(authDelete.error).not.toBeNull();
    });

    it('rejeita URL não-HTTPS e capa sem fonte em itens.capa_externa_url e aceita HTTPS pareado', async () => {
      const badHttp = await dono.client.from('itens').insert({
        criado_por: dono.userId,
        tipo: 'filme',
        titulo: 'HTTP Negado',
        fonte_externa: 'tmdb',
        external_id: '438631',
        capa_externa_url: 'http://image.tmdb.org/t/p/w500/inseguro.jpg',
      });
      expect(badHttp.error).not.toBeNull();

      const orphanCover = await dono.client.from('itens').insert({
        criado_por: dono.userId,
        tipo: 'filme',
        titulo: 'Capa Sem Fonte',
        capa_externa_url: 'https://image.tmdb.org/t/p/w500/sem-fonte.jpg',
      });
      expect(orphanCover.error).not.toBeNull();

      const validItem = await dono.client
        .from('itens')
        .insert({
          criado_por: dono.userId,
          tipo: 'filme',
          titulo: 'Duna Catálogo RLS',
          fonte_externa: 'tmdb',
          external_id: '438631',
          capa_externa_url: 'https://image.tmdb.org/t/p/w500/duna.jpg',
        })
        .select('id, fonte_externa, external_id, capa_externa_url')
        .single();

      expect(validItem.error).toBeNull();
      expect(validItem.data?.capa_externa_url).toBe(
        'https://image.tmdb.org/t/p/w500/duna.jpg'
      );

      if (validItem.data?.id) {
        await dono.client.from('itens').delete().eq('id', validItem.data.id);
      }
    });
  });

  // ==========================================================================
  // 10. Onda 3.1 — criador_texto, duracao_minutos e exclusão segura
  // ==========================================================================
  describe('10. Onda 3.1 — criador_texto, duracao_minutos e exclusão segura', () => {
    it('valida constraints de criador_texto e duracao_minutos e restringe exclusão ao dono', async () => {
      const blankCreator = await dono.client.from('itens').insert({
        criado_por: dono.userId,
        tipo: 'livro',
        titulo: 'Autor Vazio',
        criador_texto: '   ',
      });
      expect(blankCreator.error).not.toBeNull();

      const longCreator = await dono.client.from('itens').insert({
        criado_por: dono.userId,
        tipo: 'livro',
        titulo: 'Autor Longo',
        criador_texto: 'a'.repeat(161),
      });
      expect(longCreator.error).not.toBeNull();

      const zeroDuration = await dono.client.from('itens').insert({
        criado_por: dono.userId,
        tipo: 'filme',
        titulo: 'Duração Zero',
        duracao_minutos: 0,
      });
      expect(zeroDuration.error).not.toBeNull();

      const overDuration = await dono.client.from('itens').insert({
        criado_por: dono.userId,
        tipo: 'serie',
        titulo: 'Duração Alta',
        duracao_minutos: 10001,
      });
      expect(overDuration.error).not.toBeNull();

      const created = await dono.client
        .from('itens')
        .insert({
          criado_por: dono.userId,
          tipo: 'filme',
          titulo: 'Duna Onda 3.1 RLS',
          criador_texto: 'Denis Villeneuve',
          duracao_minutos: 155,
        })
        .select('id, criador_texto, duracao_minutos')
        .single();

      expect(created.error).toBeNull();
      expect(created.data?.criador_texto).toBe('Denis Villeneuve');
      expect(created.data?.duracao_minutos).toBe(155);

      const itemId = created.data!.id;
      const coverPath = `${dono.userId}/${itemId}.png`;
      try {
        const up = await dono.client.storage
          .from('capas')
          .upload(coverPath, TINY_PNG_BYTES, {
            contentType: 'image/png',
            upsert: true,
          });
        expect(up.error).toBeNull();

        await dono.client
          .from('itens')
          .update({ capa: coverPath })
          .eq('id', itemId);

        // Outro usuário não consegue editar metadados, apagar o item nem a capa
        const otherUpdItem = await aceito.client
          .from('itens')
          .update({ criador_texto: 'Invasor', duracao_minutos: 99 })
          .eq('id', itemId)
          .select('id');
        expect(otherUpdItem.data ?? []).toHaveLength(0);

        const otherDelItem = await aceito.client
          .from('itens')
          .delete()
          .eq('id', itemId)
          .select('id');
        expect(otherDelItem.data ?? []).toHaveLength(0);

        const otherDelCover = await aceito.client.storage
          .from('capas')
          .remove([coverPath]);
        expect(otherDelCover.data ?? []).toHaveLength(0);

        // Dono exclui o item e em seguida remove a capa própria com sucesso
        const donoDelItem = await dono.client
          .from('itens')
          .delete()
          .eq('id', itemId)
          .select('id');
        expect(donoDelItem.error).toBeNull();
        expect(donoDelItem.data).toHaveLength(1);

        const donoDelCover = await dono.client.storage
          .from('capas')
          .remove([coverPath]);
        expect(donoDelCover.error).toBeNull();
        expect(donoDelCover.data).toHaveLength(1);
      } finally {
        await dono.client.from('itens').delete().eq('id', itemId);
        await dono.client.storage.from('capas').remove([coverPath]);
      }
    });
  });

  // ==========================================================================
  // 11. Onda 3.2c — RPC obter_contadores_perfil respeitando bloqueios e anon
  // ==========================================================================
  describe('11. Onda 3.2c — RPC obter_contadores_perfil', () => {
    it('retorna contadores para usuários autenticados não bloqueados, bloqueia anon e zera sob bloqueio bidirecional', async () => {
      // Anônimo não tem permissão EXECUTE
      const anonRes = await anon.rpc('obter_contadores_perfil', {
        p_perfil_id: dono.userId,
      });
      expect(anonRes.error).not.toBeNull();

      // Usuário autenticado não bloqueado (aceito) recebe contadores (seguidores >= 1 pelo seguidor aceito)
      const aceitoRes = await aceito.client.rpc('obter_contadores_perfil', {
        p_perfil_id: dono.userId,
      });
      expect(aceitoRes.error).toBeNull();
      expect(aceitoRes.data).toHaveLength(1);
      expect(aceitoRes.data?.[0]?.seguidores).toBeGreaterThanOrEqual(1);
      expect(typeof aceitoRes.data?.[0]?.seguindo).toBe('number');

      // Bloqueio nas duas direções retorna 0 linhas sem vazar contadores
      const bloqueadoPorDonoRes = await bloqueadoPorDono.client.rpc(
        'obter_contadores_perfil',
        { p_perfil_id: dono.userId }
      );
      expect(bloqueadoPorDonoRes.error).toBeNull();
      expect(bloqueadoPorDonoRes.data).toEqual([]);

      const bloqueouDonoRes = await bloqueouDono.client.rpc(
        'obter_contadores_perfil',
        { p_perfil_id: dono.userId }
      );
      expect(bloqueouDonoRes.error).toBeNull();
      expect(bloqueouDonoRes.data).toEqual([]);

      const donoParaBloqueadoRes = await dono.client.rpc(
        'obter_contadores_perfil',
        { p_perfil_id: bloqueadoPorDono.userId }
      );
      expect(donoParaBloqueadoRes.error).toBeNull();
      expect(donoParaBloqueadoRes.data).toEqual([]);
    });
  });
});
