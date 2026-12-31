import {
  catalogDetailResponseSchema,
  catalogSearchQuerySchema,
  catalogSearchResponseSchema,
  type CatalogFonte,
  type CatalogItem,
  type CatalogMediaType,
} from './catalog-schemas';
import { getSupabaseClient } from './supabase';

export type CatalogSearchResult =
  | {
      readonly ok: true;
      readonly results: CatalogItem[];
      readonly sourceStatus: 'ok' | 'missing_key';
      readonly message?: string;
    }
  | {
      readonly ok: false;
      readonly error: string;
      readonly code?: 'rate_limited' | 'upstream_error' | 'missing_key';
    };

export type CatalogDetailResult =
  | {
      readonly ok: true;
      readonly item: CatalogItem;
      readonly cached?: boolean;
    }
  | {
      readonly ok: false;
      readonly error: string;
      readonly code?: 'rate_limited' | 'upstream_error' | 'missing_key';
    };

export async function searchCatalog(
  tipo: CatalogMediaType,
  rawQuery: string
): Promise<CatalogSearchResult> {
  const parsedQuery = catalogSearchQuerySchema.safeParse(rawQuery);
  if (!parsedQuery.success) {
    return {
      ok: false,
      error:
        parsedQuery.error.issues[0]?.message ??
        'Digite pelo menos 2 caracteres para buscar.',
    };
  }

  const supabase = getSupabaseClient();
  if (!supabase) {
    return {
      ok: false,
      error:
        'Ambiente Supabase não configurado. Você pode preencher os dados manualmente.',
    };
  }

  try {
    const { data, error } = await supabase.functions.invoke('buscar-midia', {
      method: 'POST',
      body: {
        action: 'search',
        tipo,
        query: parsedQuery.data,
      },
    });

    if (error) {
      return {
        ok: false,
        code: 'upstream_error',
        error:
          'Não foi possível consultar o catálogo agora. Você pode preencher manualmente.',
      };
    }

    const parsed = catalogSearchResponseSchema.safeParse(data);
    if (!parsed.success) {
      return {
        ok: false,
        code: 'upstream_error',
        error:
          'Resposta inesperada do catálogo. Você pode preencher os dados manualmente.',
      };
    }

    if (!parsed.data.ok) {
      return {
        ok: false,
        code: parsed.data.code,
        error: parsed.data.error,
      };
    }

    return {
      ok: true,
      results: parsed.data.results,
      sourceStatus: parsed.data.sourceStatus,
      message: parsed.data.message,
    };
  } catch {
    return {
      ok: false,
      code: 'upstream_error',
      error:
        'Não foi possível conectar ao catálogo agora. Verifique sua conexão ou preencha manualmente.',
    };
  }
}

export async function fetchCatalogDetail(params: {
  readonly fonte: CatalogFonte;
  readonly externalId: string;
  readonly tipo: CatalogMediaType;
}): Promise<CatalogDetailResult> {
  const supabase = getSupabaseClient();
  if (!supabase) {
    return {
      ok: false,
      error: 'Ambiente Supabase não configurado.',
    };
  }

  try {
    const { data, error } = await supabase.functions.invoke('buscar-midia', {
      method: 'POST',
      body: {
        action: 'detail',
        fonte: params.fonte,
        externalId: params.externalId,
        tipo: params.tipo,
      },
    });

    if (error) {
      return {
        ok: false,
        code: 'upstream_error',
        error:
          'Não foi possível carregar detalhes extras do catálogo. Os dados básicos foram mantidos.',
      };
    }

    const parsed = catalogDetailResponseSchema.safeParse(data);
    if (!parsed.success) {
      return {
        ok: false,
        code: 'upstream_error',
        error:
          'Resposta inesperada ao carregar detalhes do catálogo. Os dados básicos foram mantidos.',
      };
    }

    if (!parsed.data.ok) {
      return {
        ok: false,
        code: parsed.data.code,
        error: parsed.data.error,
      };
    }

    return {
      ok: true,
      item: parsed.data.item,
      cached: parsed.data.cached,
    };
  } catch {
    return {
      ok: false,
      code: 'upstream_error',
      error:
        'Não foi possível conectar ao catálogo agora. Os dados básicos foram mantidos.',
    };
  }
}
