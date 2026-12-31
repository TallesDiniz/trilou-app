import { extractZodFieldErrors } from '@/lib/auth-schemas';
import {
  COVER_MAX_BYTES,
  DEFAULT_LIBRARY_FILTERS,
  createItemFormSchema,
  filterLibraryEntries,
  hasActiveLibraryFilters,
  matchesLibraryPeriod,
  parsePrecisionDate,
  validateCoverCandidate,
  type CreateItemField,
  type LibraryEntry,
} from '@/lib/library-schemas';

describe('Validação Zod — Adicionar item (createItemFormSchema)', () => {
  it('aceita cadastro mínimo exigindo apenas tipo, titulo e status', () => {
    const parsed = createItemFormSchema.safeParse({
      tipo: 'livro',
      titulo: '  Torto Arado  ',
      status: 'em_andamento',
    });

    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data).toEqual({
        tipo: 'livro',
        titulo: 'Torto Arado',
        status: 'em_andamento',
        total: null,
        unidade: null,
        inicio: null,
        inicioPrecisao: 'desconhecida',
        nota: null,
        privado: false,
        fonteExterna: null,
        externalId: null,
        capaExternaUrl: null,
        criadorTexto: null,
        duracaoMinutos: null,
      });
    }
  });

  it('rejeita título vazio ou só com espaços', () => {
    const parsed = createItemFormSchema.safeParse({
      tipo: 'filme',
      titulo: '   ',
      status: 'quero_consumir',
    });

    expect(parsed.success).toBe(false);
    if (!parsed.success) {
      const errors = extractZodFieldErrors<CreateItemField>(parsed.error);
      expect(errors.titulo).toContain('Informe o título');
    }
  });

  it('valida total numérico positivo (aceitando vírgula) e unidade compatível com o tipo', () => {
    const ok = createItemFormSchema.safeParse({
      tipo: 'jogo',
      titulo: 'Hollow Knight',
      status: 'concluido',
      totalText: '42,5',
      unidade: 'horas',
      nota: 4.5,
      privado: true,
    });
    expect(ok.success).toBe(true);
    if (ok.success) {
      expect(ok.data.total).toBe(42.5);
      expect(ok.data.unidade).toBe('horas');
      expect(ok.data.nota).toBe(4.5);
      expect(ok.data.privado).toBe(true);
    }

    const incompatible = createItemFormSchema.safeParse({
      tipo: 'livro',
      titulo: 'Duna',
      status: 'em_andamento',
      totalText: '0',
      unidade: 'episodios',
      nota: 3.3,
    });
    expect(incompatible.success).toBe(false);
    if (!incompatible.success) {
      const errors = extractZodFieldErrors<CreateItemField>(incompatible.error);
      expect(errors.totalText).toContain('maior que zero');
      expect(errors.unidade).toContain('compatível');
      expect(errors.nota).toContain('0,5');
    }
  });

  it('normaliza datas de início por precisão (dia, mes, ano, desconhecida) e rejeita datas impossíveis', () => {
    expect(parsePrecisionDate({ precisao: 'desconhecida' })).toEqual({
      ok: true,
      date: null,
    });
    expect(parsePrecisionDate({ precisao: 'ano', ano: '2026' })).toEqual({
      ok: true,
      date: '2026-01-01',
    });
    expect(
      parsePrecisionDate({ precisao: 'mes', mes: '3', ano: '2026' })
    ).toEqual({
      ok: true,
      date: '2026-03-01',
    });
    expect(
      parsePrecisionDate({ precisao: 'dia', dia: '9', mes: '4', ano: '2026' })
    ).toEqual({
      ok: true,
      date: '2026-04-09',
    });

    const invalidFeb = parsePrecisionDate({
      precisao: 'dia',
      dia: '31',
      mes: '2',
      ano: '2026',
    });
    expect(invalidFeb.ok).toBe(false);
  });
});

describe('Validação de capa opcional (MIME e limite 2 MB)', () => {
  it('aceita JPG, PNG e WebP até 2 MB e rejeita outros formatos ou arquivos maiores', () => {
    expect(
      validateCoverCandidate({
        uri: 'file:///capa.jpg',
        mimeType: 'image/jpg',
        fileSize: 512_000,
      })
    ).toEqual({ ok: true, mimeType: 'image/jpeg', extension: 'jpg' });

    expect(
      validateCoverCandidate({
        uri: 'file:///capa.webp',
        mimeType: 'image/webp',
        fileSize: COVER_MAX_BYTES,
      })
    ).toEqual({ ok: true, mimeType: 'image/webp', extension: 'webp' });

    const badMime = validateCoverCandidate({
      uri: 'file:///anim.gif',
      mimeType: 'image/gif',
      fileSize: 100_000,
    });
    expect(badMime.ok).toBe(false);
    if (!badMime.ok) {
      expect(badMime.error).toContain('JPG, PNG ou WebP');
    }

    const tooLarge = validateCoverCandidate({
      uri: 'file:///grande.png',
      mimeType: 'image/png',
      fileSize: COVER_MAX_BYTES + 1,
    });
    expect(tooLarge.ok).toBe(false);
    if (!tooLarge.ok) {
      expect(tooLarge.error).toContain('2 MB');
    }

    // Rejeita arquivo sem MIME e sem extensão válida (não pode fabricar .jpg)
    const unknownFile = validateCoverCandidate({
      uri: 'file:///tmp/sem-extensao',
      mimeType: null,
      fileName: null,
      fileSize: 50_000,
    });
    expect(unknownFile.ok).toBe(false);

    // Rejeita MIME explícito inválido mesmo se o nome terminar em .jpg
    const spoofedExt = validateCoverCandidate({
      uri: 'file:///tmp/falso.jpg',
      mimeType: 'image/gif',
      fileName: 'falso.jpg',
      fileSize: 50_000,
    });
    expect(spoofedExt.ok).toBe(false);
  });
});

describe('Filtros da Biblioteca — tipo, status, período e busca', () => {
  // Referência: quarta-feira, 15 de julho de 2026 (semana seg 13/07 a dom 19/07)
  const refDate = new Date(2026, 6, 15, 12, 0, 0);

  const sampleEntries: LibraryEntry[] = [
    {
      jornadaId: 'j1',
      itemId: 'i1',
      tipo: 'livro',
      titulo: 'Grande Sertão: Veredas',
      capaPath: null,
      coverUrl: null,
      total: 608,
      unidade: 'paginas',
      status: 'em_andamento',
      nota: null,
      privado: false,
      inicio: '2026-07-14',
      inicioPrecisao: 'dia',
      fim: null,
      fimPrecisao: 'desconhecida',
      createdAt: '2026-07-14T10:00:00Z',
      updatedAt: '2026-07-14T10:00:00Z',
    },
    {
      jornadaId: 'j2',
      itemId: 'i2',
      tipo: 'filme',
      titulo: 'Cidade de Deus',
      capaPath: null,
      coverUrl: null,
      total: null,
      unidade: 'visto',
      status: 'concluido',
      nota: 4.5,
      privado: false,
      inicio: '2026-07-01',
      inicioPrecisao: 'mes',
      fim: null,
      fimPrecisao: 'desconhecida',
      createdAt: '2026-07-02T10:00:00Z',
      updatedAt: '2026-07-02T10:00:00Z',
    },
    {
      jornadaId: 'j3',
      itemId: 'i3',
      tipo: 'serie',
      titulo: 'Ruptura',
      capaPath: null,
      coverUrl: null,
      total: 10,
      unidade: 'episodios',
      status: 'pausado',
      nota: null,
      privado: true,
      inicio: '2026-01-01',
      inicioPrecisao: 'ano',
      fim: null,
      fimPrecisao: 'desconhecida',
      createdAt: '2026-02-01T10:00:00Z',
      updatedAt: '2026-02-01T10:00:00Z',
    },
    {
      jornadaId: 'j4',
      itemId: 'i4',
      tipo: 'livro',
      titulo: 'Duna',
      capaPath: null,
      coverUrl: null,
      total: 680,
      unidade: 'paginas',
      status: 'concluido',
      nota: 5.0,
      privado: false,
      inicio: '2025-05-10',
      inicioPrecisao: 'dia',
      fim: '2025-06-20',
      fimPrecisao: 'dia',
      createdAt: '2025-05-10T10:00:00Z',
      updatedAt: '2025-06-20T10:00:00Z',
    },
  ];

  it('filtra por tipo, status e busca ignorando acentos e maiúsculas', () => {
    expect(
      filterLibraryEntries(
        sampleEntries,
        { ...DEFAULT_LIBRARY_FILTERS, tipo: 'livro' },
        refDate
      ).map((e) => e.jornadaId)
    ).toEqual(['j1', 'j4']);

    expect(
      filterLibraryEntries(
        sampleEntries,
        { ...DEFAULT_LIBRARY_FILTERS, status: 'concluido' },
        refDate
      ).map((e) => e.jornadaId)
    ).toEqual(['j2', 'j4']);

    expect(
      filterLibraryEntries(
        sampleEntries,
        { ...DEFAULT_LIBRARY_FILTERS, busca: 'sertao' },
        refDate
      ).map((e) => e.jornadaId)
    ).toEqual(['j1']);
  });

  it('respeita semana (segunda a domingo), mês, ano e ano passado conforme precisão da data', () => {
    expect(
      filterLibraryEntries(
        sampleEntries,
        { ...DEFAULT_LIBRARY_FILTERS, periodo: 'semana' },
        refDate
      ).map((e) => e.jornadaId)
    ).toEqual(['j1']);

    // Mês inclui precisão dia (j1) e mês (j2), mas não precisão apenas ano (j3)
    expect(
      filterLibraryEntries(
        sampleEntries,
        { ...DEFAULT_LIBRARY_FILTERS, periodo: 'mes' },
        refDate
      ).map((e) => e.jornadaId)
    ).toEqual(['j1', 'j2']);

    expect(
      filterLibraryEntries(
        sampleEntries,
        { ...DEFAULT_LIBRARY_FILTERS, periodo: 'ano' },
        refDate
      ).map((e) => e.jornadaId)
    ).toEqual(['j1', 'j2', 'j3']);

    expect(
      filterLibraryEntries(
        sampleEntries,
        { ...DEFAULT_LIBRARY_FILTERS, periodo: 'ano_passado' },
        refDate
      ).map((e) => e.jornadaId)
    ).toEqual(['j4']);

    // Verifica fronteira de segunda-feira (13/07) vs domingo anterior (12/07)
    const sundayBefore: LibraryEntry = {
      ...sampleEntries[0]!,
      inicio: '2026-07-12',
    };
    expect(matchesLibraryPeriod(sundayBefore, 'semana', refDate)).toBe(false);
  });

  it('interpreta createdAt (timestamptz) no fuso local em vez de fatiar a data UTC', () => {
    // 31/12/2026 às 22h30 locais (em UTC-3 vira 2027-01-01T01:30:00.000Z em UTC)
    const localNewYearsEve = new Date(2026, 11, 31, 22, 30, 0);
    const refNewYearsEve = new Date(2026, 11, 31, 12, 0, 0);
    const entrySemDataAno: LibraryEntry = {
      ...sampleEntries[0]!,
      inicio: null,
      inicioPrecisao: 'desconhecida',
      fim: null,
      fimPrecisao: 'desconhecida',
      createdAt: localNewYearsEve.toISOString(),
    };
    expect(matchesLibraryPeriod(entrySemDataAno, 'ano', refNewYearsEve)).toBe(
      true
    );
    expect(matchesLibraryPeriod(entrySemDataAno, 'mes', refNewYearsEve)).toBe(
      true
    );
    expect(
      matchesLibraryPeriod(entrySemDataAno, 'semana', refNewYearsEve)
    ).toBe(true);

    // Domingo 19/07/2026 às 22h30 locais (em UTC-3 vira segunda 20/07 em UTC)
    const localSundayNight = new Date(2026, 6, 19, 22, 30, 0);
    const entryDomingoNoite: LibraryEntry = {
      ...entrySemDataAno,
      createdAt: localSundayNight.toISOString(),
    };
    expect(matchesLibraryPeriod(entryDomingoNoite, 'semana', refDate)).toBe(
      true
    );
  });

  it('detecta corretamente quando há filtros ativos', () => {
    expect(hasActiveLibraryFilters(DEFAULT_LIBRARY_FILTERS)).toBe(false);
    expect(
      hasActiveLibraryFilters({ ...DEFAULT_LIBRARY_FILTERS, periodo: 'ano' })
    ).toBe(true);
    expect(
      hasActiveLibraryFilters({ ...DEFAULT_LIBRARY_FILTERS, busca: 'duna' })
    ).toBe(true);
  });
});
