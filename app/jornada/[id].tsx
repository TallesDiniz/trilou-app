import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  AlertCircle,
  ArrowLeft,
  Calendar,
  Check,
  Clock,
  Globe,
  Lock,
  Plus,
  RotateCcw,
  Trash2,
} from 'lucide-react-native';

import { CoverImage } from '@/components/CoverImage';
import { DeleteItemModal } from '@/components/DeleteItemModal';
import { FriendJourneyReadView } from '@/components/FriendJourneyReadView';
import { MediaTypeIcon } from '@/components/MediaTypeIcon';
import {
  AnimatedProgressBar,
  SkeletonShimmer,
} from '@/components/MotionPrimitives';
import { RatingSelector } from '@/components/RatingSelector';
import { StatusBadge } from '@/components/StatusBadge';
import { StatusIcon } from '@/components/StatusIcon';
import { ThemeToggleButton } from '@/components/ThemeToggleButton';
import { useOptionalAuth } from '@/lib/auth';
import { extractZodFieldErrors, type FieldErrors } from '@/lib/auth-schemas';
import {
  addProgressRecord,
  deleteJourneyOrItem,
  deleteProgressRecord,
  fetchJourneyDetail,
  saveJourneyReviewAndVisibility,
  startReconsumeJourney,
  updateItemMetadata,
  updateJourneyStatusAndEndDate,
  updateJourneyVisibility,
  type DeleteJourneyScope,
} from '@/lib/journey';
import {
  formatDurationMinutesPtBr,
  getCreatorFieldMeta,
  supportsDurationField,
} from '@/lib/catalog-schemas';
import {
  buildItemMetadataSchema,
  buildProgressRecordSchema,
  computeJourneyProgress,
  formatCycleChipLabel,
  formatNumberPtBr,
  formatPrecisionDatePtBr,
  formatRecordDeltaLabel,
  formatRecordPrimaryLabel,
  formatTimestampToPtBrDate,
  formatTodayIsoDate,
  formatTodayPtBr,
  getCycleDisplayNumbers,
  getProgressFieldLabel,
  getReconsumeActionLabel,
  journeyEndDateSchema,
  journeyReviewSchema,
  splitIsoDateForInputs,
  type ItemMetadataField,
  type JourneyDetail,
  type JourneyReviewField,
  type ProgressRecordField,
} from '@/lib/journey-schemas';
import {
  DATA_PRECISAO_OPTIONS,
  ITEM_TIPO_MAP,
  type DataPrecisao,
} from '@/lib/library-schemas';
import { useTheme } from '@/lib/theme';
import { STATUS_LIST, STATUS_TOKENS, type StatusKey } from '@/lib/theme-tokens';

interface JourneyFormDrafts {
  readonly entityKey: string | null;
  readonly valorAtualText: string;
  readonly temporadaText: string;
  readonly episodioText: string;
  readonly dataRegistroText: string;
  readonly progressErrors: FieldErrors<ProgressRecordField>;
  readonly notaDraft: number | null | undefined;
  readonly comentarioDraft: string | null;
  readonly privadoDraft: boolean | null;
  readonly comentarioPublicoDraft: boolean | null;
  readonly fimPrecisaoDraft: DataPrecisao | null;
  readonly fimDiaDraft: string | null;
  readonly fimMesDraft: string | null;
  readonly fimAnoDraft: string | null;
  readonly reviewErrors: FieldErrors<JourneyReviewField>;
  readonly actionError: string | null;
  readonly actionSuccess: string | null;
  readonly confirmDeleteRecordId: string | null;
  readonly criadorDraft: string | null;
  readonly duracaoDraft: string | null;
  readonly metadataErrors: FieldErrors<ItemMetadataField>;
  readonly deleteModalOpen: boolean;
  readonly deleteItemError: string | null;
}

function createEmptyDrafts(entityKey: string | null): JourneyFormDrafts {
  return {
    entityKey,
    valorAtualText: '',
    temporadaText: '',
    episodioText: '',
    dataRegistroText: formatTodayPtBr(),
    progressErrors: {},
    notaDraft: undefined,
    comentarioDraft: null,
    privadoDraft: null,
    comentarioPublicoDraft: null,
    fimPrecisaoDraft: null,
    fimDiaDraft: null,
    fimMesDraft: null,
    fimAnoDraft: null,
    reviewErrors: {},
    actionError: null,
    actionSuccess: null,
    confirmDeleteRecordId: null,
    criadorDraft: null,
    duracaoDraft: null,
    metadataErrors: {},
    deleteModalOpen: false,
    deleteItemError: null,
  };
}

export default function JornadaDetailScreen() {
  const insets = useSafeAreaInsets();
  const { isDark, colors, brand } = useTheme();
  const auth = useOptionalAuth();
  const params = useLocalSearchParams<{ id?: string | string[] }>();

  const jornadaId =
    typeof params.id === 'string'
      ? params.id
      : Array.isArray(params.id)
        ? (params.id[0] ?? '')
        : '';
  const userId = auth?.user?.id ?? null;
  const entityKey = userId && jornadaId ? `${userId}:${jornadaId}` : null;

  const [detailState, setDetailState] = useState<{
    readonly entityKey: string | null;
    readonly loadKey: string | null;
    readonly detail: JourneyDetail | null;
    readonly error: string | null;
    readonly notFound: boolean;
  }>({
    entityKey: null,
    loadKey: null,
    detail: null,
    error: null,
    notFound: false,
  });
  const [reloadNonce, setReloadNonce] = useState(0);

  // Rascunhos e feedbacks escopados por entityKey (zera automaticamente ao trocar de jornadaId)
  const [rawDrafts, setRawDrafts] = useState<JourneyFormDrafts>(() =>
    createEmptyDrafts(entityKey)
  );
  const drafts =
    rawDrafts.entityKey === entityKey ? rawDrafts : createEmptyDrafts(entityKey);

  const updateDrafts = useCallback(
    (updater: (current: JourneyFormDrafts) => JourneyFormDrafts) => {
      setRawDrafts((prev) => {
        const base =
          prev.entityKey === entityKey ? prev : createEmptyDrafts(entityKey);
        return updater(base);
      });
    },
    [entityKey]
  );

  const [savingProgress, setSavingProgress] = useState(false);
  const [deletingRecordId, setDeletingRecordId] = useState<string | null>(null);
  const [savingStatus, setSavingStatus] = useState(false);
  const [savingEndDate, setSavingEndDate] = useState(false);
  const [savingReview, setSavingReview] = useState(false);
  const [savingVisibility, setSavingVisibility] = useState(false);
  const [creatingCycle, setCreatingCycle] = useState(false);
  const [savingMetadata, setSavingMetadata] = useState(false);
  const [deletingItemScope, setDeletingItemScope] =
    useState<DeleteJourneyScope | null>(null);

  const requestIdRef = useRef(0);
  const creatingCycleRef = useRef(false);
  const deletingItemRef = useRef(false);
  const activeEntityKeyRef = useRef<string | null>(entityKey);

  useEffect(() => {
    activeEntityKeyRef.current = entityKey;
  }, [entityKey]);
  const loadKey = entityKey ? `${entityKey}:${reloadNonce}` : null;
  const hasSameEntityDetail = Boolean(
    entityKey && detailState.entityKey === entityKey && detailState.detail
  );
  // Mantém o conteúdo montado em recarregamentos do mesmo item (zero flash de skeleton)
  const isLoading = Boolean(
    loadKey && detailState.loadKey !== loadKey && !hasSameEntityDetail
  );

  useEffect(() => {
    const requestId = ++requestIdRef.current;

    if (!userId || !jornadaId || !entityKey || !loadKey) {
      return;
    }

    void fetchJourneyDetail(userId, jornadaId)
      .then((result) => {
        if (requestId !== requestIdRef.current) return;
        if (!result.ok || !result.detail) {
          setDetailState((prev) => {
            // Se já estamos exibindo a mesma jornada e ocorreu erro transitório, preserva a tela
            if (
              prev.entityKey === entityKey &&
              prev.detail &&
              !result.notFound
            ) {
              return {
                ...prev,
                loadKey,
              };
            }
            return {
              entityKey,
              loadKey,
              detail: null,
              error:
                result.error ??
                'Não foi possível carregar os detalhes desta jornada.',
              notFound: Boolean(result.notFound),
            };
          });
          return;
        }
        setDetailState({
          entityKey,
          loadKey,
          detail: result.detail,
          error: null,
          notFound: false,
        });
      })
      .catch(() => {
        if (requestId !== requestIdRef.current) return;
        setDetailState((prev) => {
          if (prev.entityKey === entityKey && prev.detail) {
            return { ...prev, loadKey };
          }
          return {
            entityKey,
            loadKey,
            detail: null,
            error:
              'Não foi possível carregar os detalhes desta jornada. Verifique sua conexão e tente novamente.',
            notFound: false,
          };
        });
      });
  }, [userId, jornadaId, entityKey, loadKey]);

  const detail =
    entityKey && detailState.entityKey === entityKey ? detailState.detail : null;
  const loadError =
    entityKey && detailState.entityKey === entityKey && !detail
      ? detailState.error
      : null;
  const isNotFound = Boolean(
    entityKey && detailState.entityKey === entityKey && detailState.notFound
  );

  const {
    valorAtualText,
    temporadaText,
    episodioText,
    dataRegistroText,
    progressErrors,
    notaDraft,
    comentarioDraft,
    privadoDraft,
    comentarioPublicoDraft,
    fimPrecisaoDraft,
    fimDiaDraft,
    fimMesDraft,
    fimAnoDraft,
    reviewErrors,
    actionError,
    actionSuccess,
    confirmDeleteRecordId,
    criadorDraft,
    duracaoDraft,
    metadataErrors,
    deleteModalOpen,
    deleteItemError,
  } = drafts;

  const latestRecord = detail?.registros[0] ?? null;
  const progress = useMemo(() => {
    if (!detail) return null;
    return computeJourneyProgress({
      tipo: detail.tipo,
      total: detail.total,
      unidade: detail.unidade,
      status: detail.status,
      latest: latestRecord
        ? {
            valorAtual: latestRecord.valorAtual,
            temporada: latestRecord.temporada,
            episodio: latestRecord.episodio,
            data: latestRecord.data,
          }
        : null,
    });
  }, [detail, latestRecord]);

  const nota = notaDraft !== undefined ? notaDraft : (detail?.nota ?? null);
  const comentarioTexto = comentarioDraft ?? detail?.comentarioTexto ?? '';
  const privado = privadoDraft ?? detail?.privado ?? false;
  const comentarioPublico =
    comentarioPublicoDraft ?? detail?.comentarioPublico ?? true;

  const fimParts = useMemo(
    () => splitIsoDateForInputs(detail?.fim ?? null),
    [detail?.fim]
  );
  const fimPrecisao = fimPrecisaoDraft ?? detail?.fimPrecisao ?? 'desconhecida';
  const fimDia = fimDiaDraft ?? fimParts.dia;
  const fimMes = fimMesDraft ?? fimParts.mes;
  const fimAno = fimAnoDraft ?? fimParts.ano;

  const triggerReload = useCallback(() => {
    setReloadNonce((prev) => prev + 1);
  }, []);

  const handleBack = () => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/(tabs)/biblioteca');
    }
  };

  const handleSelectStatus = async (nextStatus: StatusKey) => {
    if (!detail || savingStatus || detail.status === nextStatus) return;
    updateDrafts((d) => ({ ...d, actionError: null, actionSuccess: null }));
    setSavingStatus(true);

    try {
      const isClosingStatus =
        nextStatus === 'concluido' || nextStatus === 'desistido';
      const shouldSetDefaultEndDate = isClosingStatus && !detail.fim;
      const todayIso = formatTodayIsoDate();

      const res = await updateJourneyStatusAndEndDate({
        jornadaId: detail.jornadaId,
        status: nextStatus,
        ...(shouldSetDefaultEndDate
          ? { fim: todayIso, fimPrecisao: 'dia' as const }
          : {}),
      });

      if (!res.ok) {
        updateDrafts((d) => ({
          ...d,
          actionError:
            res.error ?? 'Não foi possível atualizar o status da jornada.',
        }));
        return;
      }

      setDetailState((prev) =>
        prev.entityKey === entityKey && prev.detail
          ? {
              ...prev,
              detail: {
                ...prev.detail,
                status: nextStatus,
                ...(shouldSetDefaultEndDate
                  ? { fim: todayIso, fimPrecisao: 'dia' as const }
                  : {}),
              },
            }
          : prev
      );
      updateDrafts((d) => ({
        ...d,
        fimPrecisaoDraft: null,
        fimDiaDraft: null,
        fimMesDraft: null,
        fimAnoDraft: null,
        actionSuccess: `Status atualizado para ${STATUS_TOKENS[nextStatus].label}.`,
      }));
      triggerReload();
    } finally {
      setSavingStatus(false);
    }
  };

  const handleSaveEndDate = async () => {
    if (!detail || savingEndDate) return;
    updateDrafts((d) => ({
      ...d,
      actionError: null,
      actionSuccess: null,
      reviewErrors: { ...d.reviewErrors, fimData: undefined },
    }));

    const parsed = journeyEndDateSchema.safeParse({
      fimPrecisao,
      fimDia,
      fimMes,
      fimAno,
    });

    if (!parsed.success) {
      updateDrafts((d) => ({
        ...d,
        reviewErrors: {
          ...d.reviewErrors,
          ...extractZodFieldErrors<JourneyReviewField>(parsed.error),
        },
      }));
      return;
    }

    setSavingEndDate(true);
    try {
      const res = await updateJourneyStatusAndEndDate({
        jornadaId: detail.jornadaId,
        status: detail.status,
        fim: parsed.data.fim,
        fimPrecisao: parsed.data.fimPrecisao,
      });

      if (!res.ok) {
        updateDrafts((d) => ({
          ...d,
          actionError:
            res.error ?? 'Não foi possível salvar a data de encerramento.',
        }));
        return;
      }

      setDetailState((prev) =>
        prev.entityKey === entityKey && prev.detail
          ? {
              ...prev,
              detail: {
                ...prev.detail,
                fim: parsed.data.fim,
                fimPrecisao: parsed.data.fimPrecisao,
              },
            }
          : prev
      );
      updateDrafts((d) => ({
        ...d,
        fimPrecisaoDraft: null,
        fimDiaDraft: null,
        fimMesDraft: null,
        fimAnoDraft: null,
        actionSuccess: 'Data de encerramento salva.',
      }));
      triggerReload();
    } finally {
      setSavingEndDate(false);
    }
  };

  const handleAddProgress = async () => {
    if (!detail || savingProgress) return;
    updateDrafts((d) => ({ ...d, actionError: null, actionSuccess: null }));

    const schema = buildProgressRecordSchema({
      tipo: detail.tipo,
      unidade: detail.unidade,
      previousValorAtual:
        latestRecord?.valorAtual ?? latestRecord?.episodio ?? null,
      previousTemporada: latestRecord?.temporada ?? null,
      previousEpisodio: latestRecord?.episodio ?? null,
    });

    const parsed = schema.safeParse({
      valorAtualText,
      temporadaText,
      episodioText,
      dataText: dataRegistroText,
    });

    if (!parsed.success) {
      updateDrafts((d) => ({
        ...d,
        progressErrors: extractZodFieldErrors<ProgressRecordField>(
          parsed.error
        ),
      }));
      return;
    }

    updateDrafts((d) => ({ ...d, progressErrors: {} }));
    setSavingProgress(true);
    try {
      const res = await addProgressRecord({
        detail,
        record: parsed.data,
      });

      if (!res.ok) {
        updateDrafts((d) => ({
          ...d,
          actionError:
            res.error ?? 'Não foi possível registrar seu progresso.',
        }));
        triggerReload();
        return;
      }

      updateDrafts((d) => ({
        ...d,
        valorAtualText: '',
        temporadaText: '',
        episodioText: '',
        dataRegistroText: formatTodayPtBr(),
        actionSuccess: 'Progresso registrado com sucesso.',
      }));
      triggerReload();
    } finally {
      setSavingProgress(false);
    }
  };

  const handleDeleteRecord = async (recordId: string) => {
    if (deletingRecordId) return;
    updateDrafts((d) => ({
      ...d,
      actionError: null,
      actionSuccess: null,
      confirmDeleteRecordId: null,
    }));
    setDeletingRecordId(recordId);

    try {
      const res = await deleteProgressRecord(recordId);
      if (!res.ok) {
        updateDrafts((d) => ({
          ...d,
          actionError: res.error ?? 'Não foi possível remover o registro.',
        }));
        return;
      }
      updateDrafts((d) => ({
        ...d,
        actionSuccess: 'Registro removido do histórico.',
      }));
      triggerReload();
    } finally {
      setDeletingRecordId(null);
    }
  };

  const handleSaveReview = async () => {
    if (!detail || savingReview) return;
    updateDrafts((d) => ({ ...d, actionError: null, actionSuccess: null }));

    const parsed = journeyReviewSchema.safeParse({
      nota,
      comentarioTexto,
      privado,
      comentarioPublico,
    });

    if (!parsed.success) {
      updateDrafts((d) => ({
        ...d,
        reviewErrors: extractZodFieldErrors<JourneyReviewField>(parsed.error),
      }));
      return;
    }

    updateDrafts((d) => ({ ...d, reviewErrors: {} }));
    setSavingReview(true);
    try {
      const res = await saveJourneyReviewAndVisibility({
        jornadaId: detail.jornadaId,
        nota: parsed.data.nota,
        privado: parsed.data.privado,
        comentarioPublico: parsed.data.comentarioPublico,
        comentarioTexto: parsed.data.comentarioTexto,
      });

      if (!res.ok) {
        updateDrafts((d) => ({
          ...d,
          actionError:
            res.error ?? 'Não foi possível salvar avaliação e comentário.',
        }));
        return;
      }

      setDetailState((prev) =>
        prev.entityKey === entityKey && prev.detail
          ? {
              ...prev,
              detail: {
                ...prev.detail,
                nota: parsed.data.nota,
                privado: parsed.data.privado,
                comentarioPublico: parsed.data.comentarioPublico,
                comentarioTexto: parsed.data.comentarioTexto,
              },
            }
          : prev
      );
      updateDrafts((d) => ({
        ...d,
        notaDraft: undefined,
        comentarioDraft: null,
        privadoDraft: null,
        comentarioPublicoDraft: null,
        actionSuccess: 'Avaliação e comentário salvos.',
      }));
      triggerReload();
    } finally {
      setSavingReview(false);
    }
  };

  const handleToggleVisibility = async (
    nextPrivado: boolean,
    nextComentarioPublico: boolean
  ) => {
    if (!detail || savingVisibility) return;
    updateDrafts((d) => ({
      ...d,
      actionError: null,
      actionSuccess: null,
      privadoDraft: nextPrivado,
      comentarioPublicoDraft: nextComentarioPublico,
    }));
    setSavingVisibility(true);

    try {
      const res = await updateJourneyVisibility({
        jornadaId: detail.jornadaId,
        privado: nextPrivado,
        comentarioPublico: nextComentarioPublico,
      });

      if (!res.ok) {
        updateDrafts((d) => ({
          ...d,
          privadoDraft: null,
          comentarioPublicoDraft: null,
          actionError:
            res.error ?? 'Não foi possível atualizar a visibilidade.',
        }));
        return;
      }

      setDetailState((prev) =>
        prev.entityKey === entityKey && prev.detail
          ? {
              ...prev,
              detail: {
                ...prev.detail,
                privado: nextPrivado,
                comentarioPublico: nextComentarioPublico,
              },
            }
          : prev
      );
      updateDrafts((d) => ({
        ...d,
        privadoDraft: null,
        comentarioPublicoDraft: null,
        actionSuccess: 'Visibilidade atualizada.',
      }));
      triggerReload();
    } finally {
      setSavingVisibility(false);
    }
  };

  const handleStartReconsume = async () => {
    if (!detail || !userId || creatingCycleRef.current) return;
    const currentKey = entityKey;
    creatingCycleRef.current = true;
    updateDrafts((d) => ({ ...d, actionError: null, actionSuccess: null }));
    setCreatingCycle(true);

    try {
      const res = await startReconsumeJourney({ userId, detail });
      if (activeEntityKeyRef.current !== currentKey) {
        return;
      }
      if (!res.ok || !res.jornadaId) {
        updateDrafts((d) => ({
          ...d,
          actionError:
            res.error ??
            'Não foi possível iniciar um novo ciclo agora. Tente novamente.',
        }));
        return;
      }

      router.replace({
        pathname: '/jornada/[id]',
        params: { id: res.jornadaId },
      });
    } finally {
      creatingCycleRef.current = false;
      setCreatingCycle(false);
    }
  };

  const fieldMeta = detail
    ? getProgressFieldLabel(detail.tipo, detail.unidade)
    : null;
  const inicioFmt = detail
    ? formatPrecisionDatePtBr(detail.inicio, detail.inicioPrecisao)
    : null;
  const fimFmt = detail
    ? formatPrecisionDatePtBr(detail.fim, detail.fimPrecisao)
    : null;
  const showEndDateEditor =
    detail?.status === 'concluido' ||
    detail?.status === 'desistido' ||
    Boolean(detail?.fim);
  const cycleDisplayNumbers = useMemo(
    () => (detail ? getCycleDisplayNumbers(detail.ciclos) : []),
    [detail]
  );
  const currentCycleIndex = detail
    ? detail.ciclos.findIndex((c) => c.jornadaId === detail.jornadaId)
    : -1;
  const currentCycleDisplayNumber =
    currentCycleIndex >= 0
      ? (cycleDisplayNumbers[currentCycleIndex] ?? detail?.numeroCiclo ?? 1)
      : (detail?.numeroCiclo ?? 1);

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      className="flex-1 bg-background"
    >
      {/* Cabeçalho empilhado com Voltar */}
      <View
        className="border-b border-border bg-surface"
        style={{ paddingTop: insets.top }}
      >
        <View className="mx-auto w-full max-w-2xl flex-row items-center justify-between gap-2 px-4 py-3">
          <Pressable
            onPress={handleBack}
            accessibilityRole="button"
            accessibilityLabel="Voltar"
            testID="detail-back-button"
            className="min-h-[44px] min-w-[44px] items-center justify-center rounded-pill active:bg-surface-elevated"
          >
            <ArrowLeft size={20} color={colors.textPrimary} strokeWidth={2} />
          </Pressable>

          <Text
            accessibilityRole="header"
            className="font-headline-semibold text-title-md text-text-primary"
          >
            Detalhes
          </Text>

          <ThemeToggleButton compact />
        </View>
      </View>

      <ScrollView
        className="flex-1 bg-background"
        keyboardShouldPersistTaps="handled"
        contentContainerClassName="mx-auto w-full max-w-2xl flex-grow gap-4 px-4 py-4 pb-8"
      >
        {isLoading ? (
          /* Estado carregando */
          <View
            testID="detail-loading-state"
            aria-busy
            accessibilityLabel="Carregando detalhes da jornada"
            className="gap-4"
          >
            <View className="flex-row gap-4">
              <SkeletonShimmer className="aspect-[2/3] w-24 rounded-cover bg-surface-elevated" />
              <View className="flex-1 gap-3 pt-1">
                <SkeletonShimmer className="h-6 w-3/4 rounded-pill bg-surface-elevated" />
                <SkeletonShimmer className="h-4 w-2/3 rounded-pill bg-surface-elevated" />
                <SkeletonShimmer className="h-7 w-28 rounded-pill bg-surface-elevated" />
              </View>
            </View>
            <SkeletonShimmer className="h-32 w-full rounded-card border border-border bg-surface" />
            <SkeletonShimmer className="h-44 w-full rounded-card border border-border bg-surface" />
            <SkeletonShimmer className="h-48 w-full rounded-card border border-border bg-surface" />
          </View>
        ) : loadError || !detail ? (
          /* Estado erro / não encontrado */
          <View className="flex-1 items-center justify-center py-8">
            <View
              accessibilityRole="alert"
              testID="detail-error-state"
              className="w-full items-center gap-4 rounded-card border border-border bg-surface p-6"
            >
              <View className="h-14 w-14 items-center justify-center rounded-pill bg-error/10">
                <AlertCircle size={28} color={colors.error} strokeWidth={2} />
              </View>
              <View className="items-center gap-2">
                <Text className="text-center font-headline-semibold text-headline-md text-text-primary">
                  {isNotFound
                    ? 'Jornada não encontrada'
                    : 'Não foi possível carregar os detalhes'}
                </Text>
                <Text className="text-center font-body text-body-sm text-text-secondary">
                  {isNotFound
                    ? 'Este item pode ter sido removido ou você não tem permissão para acessá-lo.'
                    : (loadError ??
                      'Esta jornada pode ter sido removida ou não está disponível.')}
                </Text>
              </View>
              <View className="w-full max-w-xs gap-3">
                {!isNotFound ? (
                  <Pressable
                    onPress={triggerReload}
                    accessibilityRole="button"
                    accessibilityLabel="Tentar novamente"
                    testID="detail-retry-button"
                    className="min-h-[44px] w-full items-center justify-center rounded-pill bg-brand-amber px-6 py-3"
                  >
                    <Text className="font-headline-semibold text-title-md text-brand-navy">
                      Tentar novamente
                    </Text>
                  </Pressable>
                ) : null}
                <Pressable
                  onPress={() => router.replace('/(tabs)/biblioteca')}
                  accessibilityRole="button"
                  accessibilityLabel="Voltar para Biblioteca"
                  className="min-h-[44px] w-full items-center justify-center rounded-pill border border-border bg-surface-elevated px-6 py-3"
                >
                  <Text className="font-body-medium text-label-md text-text-primary">
                    Voltar para Biblioteca
                  </Text>
                </Pressable>
              </View>
            </View>
          </View>
        ) : detail.isOwner === false ? (
          <FriendJourneyReadView
            detail={detail}
            userId={userId}
            onOpenAuthor={(username) =>
              router.push({
                pathname: '/u/[username]',
                params: { username },
              })
            }
          />
        ) : (
          <>
            {/* Feedbacks globais de ação */}
            {actionError ? (
              <View
                accessibilityRole="alert"
                testID="detail-action-error"
                className="flex-row items-start gap-3 rounded-card border border-error bg-error/10 px-4 py-3"
              >
                <AlertCircle size={18} color={colors.error} strokeWidth={2} />
                <Text className="flex-1 font-body-medium text-body-sm text-error">
                  {actionError}
                </Text>
              </View>
            ) : null}

            {actionSuccess ? (
              <View
                accessibilityRole="alert"
                testID="detail-action-success"
                className="flex-row items-center gap-3 rounded-card border border-status-done bg-surface px-4 py-3"
              >
                <Check size={18} color={colors.tabActive} strokeWidth={2.2} />
                <Text className="flex-1 font-body-medium text-body-sm text-text-primary">
                  {actionSuccess}
                </Text>
              </View>
            ) : null}

            {/* Hero do item */}
            <View className="flex-row items-start gap-4">
              <View className="w-24">
                <CoverImage
                  uri={detail.coverUrl}
                  tipo={detail.tipo}
                  titulo={detail.titulo}
                  testID="detail-cover"
                />
              </View>

              <View className="flex-1 gap-2 pt-1">
                <Text
                  testID="detail-title"
                  className="font-headline text-headline-md text-text-primary"
                >
                  {detail.titulo}
                </Text>

                <View className="flex-row flex-wrap items-center gap-2">
                  <View className="flex-row items-center gap-1">
                    <MediaTypeIcon
                      tipo={detail.tipo}
                      size={14}
                      color={colors.textPrimary}
                    />
                    <Text className="font-body-medium text-body-sm text-text-primary">
                      {ITEM_TIPO_MAP[detail.tipo].label}
                    </Text>
                  </View>

                  {detail.total !== null && fieldMeta ? (
                    <Text className="font-body text-body-sm text-text-secondary">
                      · {formatNumberPtBr(detail.total)} {fieldMeta.unitPlural}
                    </Text>
                  ) : null}

                  {inicioFmt ? (
                    <Text className="font-body text-body-sm text-text-secondary">
                      · Início: {inicioFmt}
                    </Text>
                  ) : null}

                  {fimFmt ? (
                    <Text className="font-body text-body-sm text-text-secondary">
                      · Fim: {fimFmt}
                    </Text>
                  ) : null}
                </View>

                {(() => {
                  const meta = getCreatorFieldMeta(detail.tipo);
                  const durLabel = supportsDurationField(detail.tipo)
                    ? formatDurationMinutesPtBr(detail.duracaoMinutos, detail.tipo)
                    : null;
                  const creatorLine =
                    meta && detail.criadorTexto
                      ? `${meta.label}: ${detail.criadorTexto}`
                      : null;
                  if (!creatorLine && !durLabel) return null;
                  return (
                    <Text
                      testID="detail-rich-metadata"
                      className="font-body text-body-sm text-text-secondary"
                    >
                      {[creatorLine, durLabel].filter(Boolean).join(' · ')}
                    </Text>
                  );
                })()}

                <View className="flex-row flex-wrap items-center gap-2 pt-1">
                  <StatusBadge status={detail.status} />
                  {detail.numeroCiclo > 1 || detail.ciclos.length > 1 ? (
                    <View
                      testID="detail-cycle-badge"
                      className="flex-row items-center gap-1 rounded-pill border border-border bg-surface-elevated px-3 py-1"
                    >
                      <RotateCcw
                        size={12}
                        color={colors.textPrimary}
                        strokeWidth={2}
                      />
                      <Text
                        testID="detail-cycle-badge-text"
                        className="font-body-medium text-label-sm text-text-primary"
                      >
                        {`${currentCycleDisplayNumber}ª vez`}
                      </Text>
                    </View>
                  ) : null}
                </View>
              </View>
            </View>

            {/* Cartão: Ciclos e Reconsumo (Reler / Reassistir / Rejogar) */}
            {detail.ciclos.length > 1 ||
            detail.status === 'concluido' ||
            detail.status === 'desistido' ? (
              <View
                testID="detail-cycles-card"
                className="gap-3 rounded-card border border-border bg-surface p-4"
              >
                <Text className="font-headline-semibold text-title-md text-text-primary">
                  Ciclos de consumo
                </Text>

                {detail.ciclos.length > 1 ? (
                  <View className="flex-row flex-wrap gap-2">
                    {detail.ciclos.map((ciclo, idx) => {
                      const isCurrent = ciclo.jornadaId === detail.jornadaId;
                      const chipLabel = formatCycleChipLabel(
                        ciclo,
                        cycleDisplayNumbers[idx]
                      );
                      return (
                        <Pressable
                          key={ciclo.jornadaId}
                          disabled={creatingCycle}
                          onPress={() => {
                            if (isCurrent || creatingCycleRef.current) return;
                            router.replace({
                              pathname: '/jornada/[id]',
                              params: { id: ciclo.jornadaId },
                            });
                          }}
                          accessibilityRole="button"
                          accessibilityLabel={
                            isCurrent
                              ? `Ciclo atual: ${chipLabel}`
                              : `Abrir ciclo ${chipLabel}`
                          }
                          accessibilityState={{
                            selected: isCurrent,
                            disabled: creatingCycle,
                          }}
                          aria-pressed={isCurrent}
                          testID={`detail-cycle-chip-${ciclo.jornadaId}`}
                          className={`min-h-[44px] flex-row items-center gap-1.5 rounded-pill border px-4 py-2 ${
                            creatingCycle ? 'opacity-60' : ''
                          } ${
                            isCurrent
                              ? isDark
                                ? 'border-brand-amber bg-brand-amber'
                                : 'border-brand-navy bg-brand-navy'
                              : 'border-border bg-surface-elevated'
                          }`}
                        >
                          <Text
                            className={`font-body-medium text-label-sm ${
                              isCurrent
                                ? isDark
                                  ? 'text-brand-navy'
                                  : 'text-status-on-dark'
                                : 'text-text-primary'
                            }`}
                          >
                            {chipLabel}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                ) : null}

                {detail.status === 'concluido' ||
                detail.status === 'desistido' ? (
                  <Pressable
                    onPress={() => void handleStartReconsume()}
                    disabled={creatingCycle}
                    accessibilityRole="button"
                    accessibilityLabel={`${getReconsumeActionLabel(detail.tipo)} ${detail.titulo}`}
                    accessibilityState={{
                      disabled: creatingCycle,
                      busy: creatingCycle,
                    }}
                    aria-busy={creatingCycle}
                    testID="detail-reconsume-button"
                    className={`min-h-[44px] w-full flex-row items-center justify-center gap-2 rounded-pill border border-border bg-surface-elevated px-4 py-3 active:bg-border ${
                      creatingCycle ? 'opacity-60' : ''
                    }`}
                  >
                    {creatingCycle ? (
                      <ActivityIndicator
                        size="small"
                        color={colors.textPrimary}
                      />
                    ) : (
                      <RotateCcw
                        size={16}
                        color={colors.textPrimary}
                        strokeWidth={2}
                      />
                    )}
                    <Text
                      testID="detail-reconsume-button-text"
                      className="font-body-medium text-label-md text-text-primary"
                    >
                      {creatingCycle
                        ? 'Iniciando novo ciclo...'
                        : getReconsumeActionLabel(detail.tipo)}
                    </Text>
                  </Pressable>
                ) : null}
              </View>
            ) : null}

            {/* Cartão 1: Status e encerramento */}
            <View className="gap-3 rounded-card border border-border bg-surface p-4">
              <Text className="font-headline-semibold text-title-md text-text-primary">
                Status e encerramento
              </Text>

              <View className="flex-row flex-wrap gap-2">
                {STATUS_LIST.map((st) => {
                  const selected = detail.status === st.key;
                  return (
                    <Pressable
                      key={st.key}
                      onPress={() => void handleSelectStatus(st.key)}
                      disabled={savingStatus}
                      accessibilityRole="button"
                      accessibilityLabel={`Alterar status para ${st.label}`}
                      accessibilityState={{ selected, disabled: savingStatus }}
                      aria-pressed={selected}
                      testID={`detail-status-${st.key}`}
                      className={`min-h-[44px] flex-row items-center gap-2 rounded-pill border px-4 py-2 ${
                        selected
                          ? `${st.bgClassName} border-text-primary`
                          : 'border-border bg-surface-elevated'
                      }`}
                    >
                      <StatusIcon
                        name={st.iconName}
                        size={16}
                        color={selected ? st.textColor : colors.textSecondary}
                      />
                      <Text
                        className={`font-body-medium text-label-md ${
                          selected ? st.textClassName : 'text-text-primary'
                        }`}
                      >
                        {st.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              {showEndDateEditor ? (
                <View
                  testID="detail-end-date-section"
                  className="gap-3 border-t border-border pt-3"
                >
                  <Text className="font-body-medium text-label-sm text-text-primary">
                    Data de fim (precisão)
                  </Text>

                  <View
                    accessibilityRole="radiogroup"
                    accessibilityLabel="Precisão da data de fim"
                    className="flex-row gap-1 rounded-pill border border-border bg-surface-elevated p-1"
                  >
                    {DATA_PRECISAO_OPTIONS.map((opt) => {
                      const selected = fimPrecisao === opt.key;
                      return (
                        <Pressable
                          key={opt.key}
                          onPress={() =>
                            updateDrafts((d) => ({
                              ...d,
                              fimPrecisaoDraft: opt.key,
                              reviewErrors: {
                                ...d.reviewErrors,
                                fimData: undefined,
                              },
                            }))
                          }
                          disabled={savingEndDate}
                          accessibilityRole="radio"
                          accessibilityState={{
                            checked: selected,
                            selected,
                            disabled: savingEndDate,
                          }}
                          aria-checked={selected}
                          testID={`detail-fim-precisao-${opt.key}`}
                          className={`min-h-[44px] flex-1 items-center justify-center rounded-pill px-2 ${
                            selected
                              ? isDark
                                ? 'bg-brand-amber'
                                : 'border border-border bg-surface'
                              : ''
                          }`}
                        >
                          <Text
                            className={`font-body-medium text-label-sm ${
                              selected
                                ? isDark
                                  ? 'text-brand-navy'
                                  : 'text-text-primary'
                                : 'text-text-secondary'
                            }`}
                          >
                            {opt.label}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>

                  {fimPrecisao !== 'desconhecida' ? (
                    <View className="flex-row gap-2">
                      {fimPrecisao === 'dia' ? (
                        <View className="min-w-0 flex-1 gap-1">
                          <Text className="font-body text-label-sm text-text-secondary">
                            Dia
                          </Text>
                          <TextInput
                            value={fimDia}
                            onChangeText={(t) =>
                              updateDrafts((d) => ({
                                ...d,
                                fimDiaDraft: t
                                  .replace(/[^0-9]/g, '')
                                  .slice(0, 2),
                              }))
                            }
                            placeholder="DD"
                            placeholderTextColor={colors.textSecondary}
                            keyboardType="number-pad"
                            editable={!savingEndDate}
                            accessibilityLabel="Dia de encerramento"
                            testID="detail-fim-dia-input"
                            className="min-h-[44px] min-w-0 rounded-card border border-border bg-background px-3 py-2 font-body text-body-md text-text-primary"
                          />
                        </View>
                      ) : null}

                      {fimPrecisao === 'dia' || fimPrecisao === 'mes' ? (
                        <View className="min-w-0 flex-1 gap-1">
                          <Text className="font-body text-label-sm text-text-secondary">
                            Mês
                          </Text>
                          <TextInput
                            value={fimMes}
                            onChangeText={(t) =>
                              updateDrafts((d) => ({
                                ...d,
                                fimMesDraft: t
                                  .replace(/[^0-9]/g, '')
                                  .slice(0, 2),
                              }))
                            }
                            placeholder="MM"
                            placeholderTextColor={colors.textSecondary}
                            keyboardType="number-pad"
                            editable={!savingEndDate}
                            accessibilityLabel="Mês de encerramento"
                            testID="detail-fim-mes-input"
                            className="min-h-[44px] min-w-0 rounded-card border border-border bg-background px-3 py-2 font-body text-body-md text-text-primary"
                          />
                        </View>
                      ) : null}

                      <View className="min-w-0 flex-1 gap-1">
                        <Text className="font-body text-label-sm text-text-secondary">
                          Ano
                        </Text>
                        <TextInput
                          value={fimAno}
                          onChangeText={(t) =>
                            updateDrafts((d) => ({
                              ...d,
                              fimAnoDraft: t
                                .replace(/[^0-9]/g, '')
                                .slice(0, 4),
                            }))
                          }
                          placeholder="AAAA"
                          placeholderTextColor={colors.textSecondary}
                          keyboardType="number-pad"
                          editable={!savingEndDate}
                          accessibilityLabel="Ano de encerramento"
                          testID="detail-fim-ano-input"
                          className="min-h-[44px] min-w-0 rounded-card border border-border bg-background px-3 py-2 font-body text-body-md text-text-primary"
                        />
                      </View>
                    </View>
                  ) : null}

                  {reviewErrors.fimData ? (
                    <Text
                      testID="detail-fim-data-error"
                      className="font-body-medium text-label-sm text-error"
                    >
                      {reviewErrors.fimData}
                    </Text>
                  ) : null}

                  <Pressable
                    onPress={() => void handleSaveEndDate()}
                    disabled={savingEndDate}
                    accessibilityRole="button"
                    accessibilityLabel="Salvar data de encerramento"
                    accessibilityState={{
                      disabled: savingEndDate,
                      busy: savingEndDate,
                    }}
                    aria-busy={savingEndDate}
                    testID="detail-save-end-date-button"
                    className="min-h-[44px] w-full flex-row items-center justify-center gap-2 rounded-pill border border-border bg-surface-elevated px-4 py-2"
                  >
                    {savingEndDate ? (
                      <ActivityIndicator size="small" color={colors.textPrimary} />
                    ) : null}
                    <Text className="font-body-medium text-label-md text-text-primary">
                      {savingEndDate ? 'Salvando data...' : 'Salvar data de fim'}
                    </Text>
                  </Pressable>
                </View>
              ) : null}
            </View>

            {/* Cartão 2: Progresso */}
            <View className="gap-4 rounded-card border border-border bg-surface p-4">
              <View className="flex-row items-center justify-between gap-2">
                <Text className="font-headline-semibold text-title-md text-text-primary">
                  Progresso
                </Text>
                {progress?.percent !== null && progress?.percent !== undefined ? (
                  <Text
                    testID="detail-progress-percent"
                    className="font-body-medium text-label-md text-tab-active"
                  >
                    {progress.percent}%
                  </Text>
                ) : null}
              </View>

              {progress ? (
                <View className="gap-2">
                  {progress.percent !== null ? (
                    <AnimatedProgressBar
                      percent={progress.percent}
                      fillClassName={
                        detail.status === 'concluido' || progress.percent >= 100
                          ? 'bg-status-done'
                          : 'bg-brand-amber'
                      }
                    />
                  ) : null}
                  <Text
                    testID="detail-progress-label"
                    className="font-body text-body-sm text-text-secondary"
                  >
                    {progress.label}
                  </Text>
                </View>
              ) : null}

              {/* Campos adaptados por tipo */}
              {detail.tipo === 'serie' ? (
                <View className="gap-3">
                  <View className="flex-row gap-3">
                    <View className="min-w-0 flex-1 gap-2">
                      <Text className="font-body-medium text-label-sm text-text-primary">
                        Temporada
                      </Text>
                      <TextInput
                        value={temporadaText}
                        onChangeText={(t) =>
                          updateDrafts((d) => ({
                            ...d,
                            temporadaText: t.replace(/[^0-9]/g, ''),
                            progressErrors: d.progressErrors.temporadaText
                              ? { ...d.progressErrors, temporadaText: undefined }
                              : d.progressErrors,
                          }))
                        }
                        placeholder="Ex.: 2"
                        placeholderTextColor={colors.textSecondary}
                        keyboardType="number-pad"
                        editable={!savingProgress}
                        accessibilityLabel="Temporada"
                        testID="detail-temporada-input"
                        className={`min-h-[44px] min-w-0 rounded-card bg-background px-3 py-2 font-body text-body-md text-text-primary ${
                          progressErrors.temporadaText
                            ? 'border-2 border-error'
                            : 'border border-border'
                        }`}
                      />
                      {progressErrors.temporadaText ? (
                        <Text className="font-body-medium text-label-sm text-error">
                          {progressErrors.temporadaText}
                        </Text>
                      ) : null}
                    </View>

                    <View className="min-w-0 flex-1 gap-2">
                      <Text className="font-body-medium text-label-sm text-text-primary">
                        Episódio
                      </Text>
                      <TextInput
                        value={episodioText}
                        onChangeText={(t) =>
                          updateDrafts((d) => ({
                            ...d,
                            episodioText: t.replace(/[^0-9]/g, ''),
                            progressErrors: d.progressErrors.episodioText
                              ? { ...d.progressErrors, episodioText: undefined }
                              : d.progressErrors,
                          }))
                        }
                        placeholder="Ex.: 5"
                        placeholderTextColor={colors.textSecondary}
                        keyboardType="number-pad"
                        editable={!savingProgress}
                        accessibilityLabel="Episódio"
                        testID="detail-episodio-input"
                        className={`min-h-[44px] min-w-0 rounded-card bg-background px-3 py-2 font-body text-body-md text-text-primary ${
                          progressErrors.episodioText
                            ? 'border-2 border-error'
                            : 'border border-border'
                        }`}
                      />
                      {progressErrors.episodioText ? (
                        <Text
                          testID="detail-episodio-error"
                          className="font-body-medium text-label-sm text-error"
                        >
                          {progressErrors.episodioText}
                        </Text>
                      ) : null}
                    </View>
                  </View>

                  <View className="gap-2">
                    <Text className="font-body-medium text-label-sm text-text-primary">
                      Data
                    </Text>
                    <View
                      testID="detail-record-date-group"
                      className={`trilou-input-group flex-row items-center gap-2 overflow-hidden rounded-card bg-background px-3 ${
                        progressErrors.dataText
                          ? 'border-2 border-error'
                          : 'border border-border hover:border-tab-active/50'
                      }`}
                    >
                      <TextInput
                        value={dataRegistroText}
                        onChangeText={(t) =>
                          updateDrafts((d) => ({
                            ...d,
                            dataRegistroText: t,
                            progressErrors: d.progressErrors.dataText
                              ? { ...d.progressErrors, dataText: undefined }
                              : d.progressErrors,
                          }))
                        }
                        placeholder="DD/MM/AAAA"
                        placeholderTextColor={colors.textSecondary}
                        editable={!savingProgress}
                        accessibilityLabel="Data do registro"
                        testID="detail-record-date-input"
                        className="min-h-[44px] min-w-0 flex-1 py-2 font-body text-body-sm text-text-primary"
                      />
                      <View className="shrink-0">
                        <Calendar
                          size={16}
                          color={colors.textSecondary}
                          strokeWidth={2}
                        />
                      </View>
                    </View>
                    {progressErrors.dataText ? (
                      <Text
                        testID="detail-record-date-error"
                        className="font-body-medium text-label-sm text-error"
                      >
                        {progressErrors.dataText}
                      </Text>
                    ) : null}
                  </View>
                </View>
              ) : detail.tipo === 'filme' ? (
                <View className="gap-2">
                  <Text className="font-body-medium text-label-sm text-text-primary">
                    Data em que assistiu
                  </Text>
                  <View
                    testID="detail-record-date-group"
                    className={`trilou-input-group flex-row items-center gap-2 overflow-hidden rounded-card bg-background px-3 ${
                      progressErrors.dataText
                        ? 'border-2 border-error'
                        : 'border border-border hover:border-tab-active/50'
                    }`}
                  >
                    <TextInput
                      value={dataRegistroText}
                      onChangeText={(t) =>
                        updateDrafts((d) => ({
                          ...d,
                          dataRegistroText: t,
                          progressErrors: d.progressErrors.dataText
                            ? { ...d.progressErrors, dataText: undefined }
                            : d.progressErrors,
                        }))
                      }
                      placeholder="DD/MM/AAAA"
                      placeholderTextColor={colors.textSecondary}
                      editable={!savingProgress}
                      accessibilityLabel="Data do registro"
                      testID="detail-record-date-input"
                      className="min-h-[44px] min-w-0 flex-1 py-2 font-body text-body-sm text-text-primary"
                    />
                    <View className="shrink-0">
                      <Calendar
                        size={16}
                        color={colors.textSecondary}
                        strokeWidth={2}
                      />
                    </View>
                  </View>
                  {progressErrors.dataText ? (
                    <Text
                      testID="detail-record-date-error"
                      className="font-body-medium text-label-sm text-error"
                    >
                      {progressErrors.dataText}
                    </Text>
                  ) : null}
                </View>
              ) : (
                <View className="gap-2">
                  <View className="flex-row gap-3">
                    <View className="min-w-0 flex-1 gap-2">
                      <Text className="font-body-medium text-label-sm text-text-primary">
                        {fieldMeta?.label ?? 'Progresso atual'}
                      </Text>
                      <TextInput
                        value={valorAtualText}
                        onChangeText={(t) =>
                          updateDrafts((d) => ({
                            ...d,
                            valorAtualText: t,
                            progressErrors: d.progressErrors.valorAtualText
                              ? {
                                  ...d.progressErrors,
                                  valorAtualText: undefined,
                                }
                              : d.progressErrors,
                          }))
                        }
                        placeholder={fieldMeta?.placeholder ?? 'Ex.: 50'}
                        placeholderTextColor={colors.textSecondary}
                        keyboardType="numeric"
                        editable={!savingProgress}
                        accessibilityLabel={
                          fieldMeta?.label ?? 'Progresso atual'
                        }
                        aria-invalid={Boolean(progressErrors.valorAtualText)}
                        testID="detail-progress-input"
                        className={`min-h-[44px] min-w-0 rounded-card bg-background px-3 py-2 font-body text-body-md text-text-primary ${
                          progressErrors.valorAtualText
                            ? 'border-2 border-error'
                            : 'border border-border'
                        }`}
                      />
                    </View>

                    <View className="min-w-0 flex-1 gap-2">
                      <Text className="font-body-medium text-label-sm text-text-primary">
                        Data
                      </Text>
                      <View
                        testID="detail-record-date-group"
                        className={`trilou-input-group flex-row items-center gap-2 overflow-hidden rounded-card bg-background px-3 ${
                          progressErrors.dataText
                            ? 'border-2 border-error'
                            : 'border border-border hover:border-tab-active/50'
                        }`}
                      >
                        <TextInput
                          value={dataRegistroText}
                          onChangeText={(t) =>
                            updateDrafts((d) => ({
                              ...d,
                              dataRegistroText: t,
                              progressErrors: d.progressErrors.dataText
                                ? { ...d.progressErrors, dataText: undefined }
                                : d.progressErrors,
                            }))
                          }
                          placeholder="DD/MM/AAAA"
                          placeholderTextColor={colors.textSecondary}
                          editable={!savingProgress}
                          accessibilityLabel="Data do registro"
                          testID="detail-record-date-input"
                          className="min-h-[44px] min-w-0 flex-1 py-2 font-body text-body-sm text-text-primary"
                        />
                        <View className="shrink-0">
                          <Calendar
                            size={16}
                            color={colors.textSecondary}
                            strokeWidth={2}
                          />
                        </View>
                      </View>
                    </View>
                  </View>

                  {progressErrors.valorAtualText ? (
                    <Text
                      testID="detail-progress-error"
                      className="font-body-medium text-label-sm text-error"
                    >
                      {progressErrors.valorAtualText}
                    </Text>
                  ) : null}

                  {progressErrors.dataText ? (
                    <Text
                      testID="detail-record-date-error"
                      className="font-body-medium text-label-sm text-error"
                    >
                      {progressErrors.dataText}
                    </Text>
                  ) : null}
                </View>
              )}

              <Pressable
                onPress={() => void handleAddProgress()}
                disabled={savingProgress}
                accessibilityRole="button"
                accessibilityLabel={
                  detail.tipo === 'filme'
                    ? 'Marcar como visto'
                    : 'Registrar progresso'
                }
                accessibilityState={{
                  disabled: savingProgress,
                  busy: savingProgress,
                }}
                aria-busy={savingProgress}
                testID="detail-add-progress-button"
                className={`min-h-[44px] w-full flex-row items-center justify-center gap-2 rounded-pill bg-brand-amber px-6 py-3 ${
                  savingProgress ? 'opacity-75' : ''
                }`}
              >
                {savingProgress ? (
                  <ActivityIndicator size="small" color={brand.navy} />
                ) : (
                  <Plus size={18} color={brand.navy} strokeWidth={2.2} />
                )}
                <Text className="font-headline-semibold text-title-md text-brand-navy">
                  {savingProgress
                    ? 'Registrando...'
                    : detail.tipo === 'filme'
                      ? 'Marcar como visto'
                      : 'Registrar progresso'}
                </Text>
              </Pressable>
            </View>

            {/* Cartão 3: Nota e comentário */}
            <View className="gap-4 rounded-card border border-border bg-surface p-4">
              <Text className="font-headline-semibold text-title-md text-text-primary">
                Nota e comentário
              </Text>

              <RatingSelector
                value={nota}
                onChange={(nextNota) =>
                  updateDrafts((d) => ({ ...d, notaDraft: nextNota }))
                }
                disabled={savingReview}
              />

              <View className="gap-2">
                <Text className="font-body-medium text-label-md text-text-primary">
                  Comentário / Resumo
                </Text>
                <TextInput
                  value={comentarioTexto}
                  onChangeText={(nextText) =>
                    updateDrafts((d) => ({ ...d, comentarioDraft: nextText }))
                  }
                  placeholder="Escreva suas impressões ou um resumo pessoal..."
                  placeholderTextColor={colors.textSecondary}
                  multiline
                  numberOfLines={4}
                  textAlignVertical="top"
                  editable={!savingReview}
                  accessibilityLabel="Comentário ou resumo"
                  testID="detail-comment-input"
                  className="min-h-[96px] w-full rounded-card border border-border bg-background p-3 font-body text-body-sm text-text-primary"
                />
                {reviewErrors.comentarioTexto ? (
                  <Text className="font-body-medium text-label-sm text-error">
                    {reviewErrors.comentarioTexto}
                  </Text>
                ) : null}

                <Pressable
                  onPress={() => void handleSaveReview()}
                  disabled={savingReview}
                  accessibilityRole="button"
                  accessibilityLabel="Salvar avaliação e comentário"
                  accessibilityState={{
                    disabled: savingReview,
                    busy: savingReview,
                  }}
                  aria-busy={savingReview}
                  testID="detail-save-review-button"
                  className="min-h-[44px] w-full flex-row items-center justify-center gap-2 rounded-pill border border-border bg-surface-elevated px-4 py-3"
                >
                  {savingReview ? (
                    <ActivityIndicator size="small" color={colors.textPrimary} />
                  ) : null}
                  <Text className="font-body-medium text-label-md text-text-primary">
                    {savingReview ? 'Salvando avaliação...' : 'Salvar avaliação'}
                  </Text>
                </Pressable>
              </View>
            </View>

            {/* Cartão 4: Visibilidade (salva imediatamente ao alternar) */}
            <View
              testID="detail-visibility-card"
              className="gap-3 rounded-card border border-border bg-surface p-4"
            >
              <View className="flex-row flex-wrap items-center justify-between gap-2">
                <Text className="font-headline-semibold text-title-md text-text-primary">
                  Visibilidade
                </Text>
                <View className="rounded-pill border border-border bg-surface-elevated px-2.5 py-1">
                  <Text className="font-body text-label-sm text-text-secondary">
                    Salvo automaticamente
                  </Text>
                </View>
              </View>

              <View className="gap-3">

                <View className="min-h-[44px] flex-row items-center justify-between gap-3">
                  <View className="flex-1 flex-row items-start gap-3">
                    <Lock
                      size={16}
                      color={colors.textSecondary}
                      strokeWidth={2}
                    />
                    <View className="flex-1 gap-1">
                      <Text className="font-body-medium text-label-md text-text-primary">
                        Manter jornada privada
                      </Text>
                      <Text className="font-body text-label-sm text-text-secondary">
                        Só você vê esta jornada e seus registros.
                      </Text>
                    </View>
                  </View>

                  <Pressable
                    onPress={() =>
                      void handleToggleVisibility(!privado, comentarioPublico)
                    }
                    disabled={savingVisibility}
                    accessibilityRole="switch"
                    accessibilityLabel="Manter jornada privada"
                    accessibilityState={{
                      checked: privado,
                      disabled: savingVisibility,
                    }}
                    aria-checked={privado}
                    testID="detail-privado-switch"
                    className="min-h-[44px] min-w-[48px] items-end justify-center"
                  >
                    <View
                      className={`h-7 w-12 flex-row items-center rounded-pill border p-1 ${
                        privado
                          ? isDark
                            ? 'justify-end border-brand-amber bg-brand-amber'
                            : 'justify-end border-brand-navy bg-brand-navy'
                          : 'justify-start border-border bg-surface-elevated'
                      }`}
                    >
                      <View
                        className={`h-5 w-5 rounded-pill ${
                          privado
                            ? isDark
                              ? 'bg-brand-navy'
                              : 'bg-brand-amber'
                            : 'bg-text-secondary'
                        }`}
                      />
                    </View>
                  </Pressable>
                </View>

                <View className="min-h-[44px] flex-row items-center justify-between gap-3">
                  <View className="flex-1 flex-row items-start gap-3">
                    <Globe
                      size={16}
                      color={colors.textSecondary}
                      strokeWidth={2}
                    />
                    <View className="flex-1 gap-1">
                      <Text className="font-body-medium text-label-md text-text-primary">
                        Comentário público
                      </Text>
                      <Text className="font-body text-label-sm text-text-secondary">
                        Visível para quem pode ver esta jornada.
                      </Text>
                    </View>
                  </View>

                  <Pressable
                    onPress={() =>
                      void handleToggleVisibility(privado, !comentarioPublico)
                    }
                    disabled={savingVisibility}
                    accessibilityRole="switch"
                    accessibilityLabel="Comentário público"
                    accessibilityState={{
                      checked: comentarioPublico,
                      disabled: savingVisibility,
                    }}
                    aria-checked={comentarioPublico}
                    testID="detail-comentario-publico-switch"
                    className="min-h-[44px] min-w-[48px] items-end justify-center"
                  >
                    <View
                      className={`h-7 w-12 flex-row items-center rounded-pill border p-1 ${
                        comentarioPublico
                          ? isDark
                            ? 'justify-end border-brand-amber bg-brand-amber'
                            : 'justify-end border-brand-navy bg-brand-navy'
                          : 'justify-start border-border bg-surface-elevated'
                      }`}
                    >
                      <View
                        className={`h-5 w-5 rounded-pill ${
                          comentarioPublico
                            ? isDark
                              ? 'bg-brand-navy'
                              : 'bg-brand-amber'
                            : 'bg-text-secondary'
                        }`}
                      />
                    </View>
                  </Pressable>
                </View>
              </View>
            </View>

            {/* Cartão 5: Histórico de registros */}
            <View className="gap-3 rounded-card border border-border bg-surface p-4">
              <View className="flex-row items-center justify-between gap-2">
                <Text className="font-headline-semibold text-title-md text-text-primary">
                  Histórico de registros
                </Text>
                <Text
                  testID="detail-history-count"
                  className="font-body text-label-sm text-text-secondary"
                >
                  {detail.registros.length === 1
                    ? '1 registro'
                    : `${detail.registros.length} registros`}
                </Text>
              </View>

              {detail.registros.length === 0 ? (
                <View
                  testID="detail-history-empty"
                  className="items-center gap-2 rounded-card border border-border bg-background px-4 py-6"
                >
                  <Clock size={22} color={colors.textSecondary} strokeWidth={1.8} />
                  <Text className="text-center font-body text-body-sm text-text-secondary">
                    Nenhum registro de progresso ainda. Registre seu primeiro
                    avanço acima.
                  </Text>
                </View>
              ) : (
                <View testID="detail-history-list" className="gap-2">
                  {detail.registros.map((rec, index) => {
                    const primary = formatRecordPrimaryLabel(
                      rec,
                      detail.tipo,
                      detail.unidade
                    );
                    const delta = formatRecordDeltaLabel(
                      rec,
                      detail.tipo,
                      detail.unidade
                    );
                    const dateFmt = formatTimestampToPtBrDate(rec.data);
                    const isDeleting = deletingRecordId === rec.id;
                    const isConfirmingDelete =
                      confirmDeleteRecordId === rec.id;

                    return (
                      <View
                        key={rec.id}
                        testID={`detail-record-${rec.id}`}
                        className={`gap-2 py-2 ${
                          index > 0 ? 'border-t border-border' : ''
                        }`}
                      >
                        <View className="flex-row items-center justify-between gap-3">
                          <View className="min-w-0 flex-1 gap-1">
                            <Text className="font-body-medium text-label-md text-text-primary">
                              {primary}
                            </Text>
                            <Text className="font-body text-label-sm text-text-secondary">
                              {dateFmt}
                            </Text>
                          </View>

                          <View className="flex-row items-center gap-2">
                            {delta ? (
                              <View className="rounded-pill border border-border bg-surface-elevated px-3 py-1">
                                <Text className="font-body-medium text-label-sm text-text-primary">
                                  {delta}
                                </Text>
                              </View>
                            ) : null}

                            <Pressable
                              onPress={() =>
                                updateDrafts((d) => ({
                                  ...d,
                                  confirmDeleteRecordId:
                                    d.confirmDeleteRecordId === rec.id
                                      ? null
                                      : rec.id,
                                }))
                              }
                              disabled={Boolean(deletingRecordId)}
                              accessibilityRole="button"
                              accessibilityLabel={`Remover registro ${primary}`}
                              accessibilityState={{
                                expanded: isConfirmingDelete,
                                disabled: Boolean(deletingRecordId),
                              }}
                              testID={`detail-delete-record-${rec.id}`}
                              className="min-h-[44px] min-w-[44px] items-center justify-center rounded-pill active:bg-surface-elevated"
                            >
                              {isDeleting ? (
                                <ActivityIndicator
                                  size="small"
                                  color={colors.error}
                                />
                              ) : (
                                <Trash2
                                  size={16}
                                  color={
                                    isConfirmingDelete
                                      ? colors.error
                                      : colors.textSecondary
                                  }
                                  strokeWidth={2}
                                />
                              )}
                            </Pressable>
                          </View>
                        </View>

                        {isConfirmingDelete ? (
                          <View
                            testID={`detail-delete-confirm-bar-${rec.id}`}
                            className="flex-row items-center justify-between gap-2 rounded-card border border-error bg-error/10 px-3 py-2"
                          >
                            <Text className="flex-1 font-body-medium text-label-sm text-text-primary">
                              Remover este registro?
                            </Text>
                            <View className="flex-row items-center gap-2">
                              <Pressable
                                onPress={() =>
                                  updateDrafts((d) => ({
                                    ...d,
                                    confirmDeleteRecordId: null,
                                  }))
                                }
                                disabled={Boolean(deletingRecordId)}
                                accessibilityRole="button"
                                accessibilityLabel="Cancelar remoção do registro"
                                testID={`detail-cancel-delete-record-${rec.id}`}
                                className="min-h-[44px] items-center justify-center rounded-pill border border-border bg-surface px-3 py-2"
                              >
                                <Text className="font-body-medium text-label-sm text-text-primary">
                                  Cancelar
                                </Text>
                              </Pressable>
                              <Pressable
                                onPress={() => void handleDeleteRecord(rec.id)}
                                disabled={Boolean(deletingRecordId)}
                                accessibilityRole="button"
                                accessibilityLabel={`Confirmar remoção de ${primary}`}
                                testID={`detail-confirm-delete-record-${rec.id}`}
                                className="min-h-[44px] items-center justify-center rounded-pill bg-error px-3 py-2"
                              >
                                <Text
                                  className={`font-body-medium text-label-sm ${
                                    isDark
                                      ? 'text-brand-navy'
                                      : 'text-status-on-dark'
                                  }`}
                                >
                                  Confirmar
                                </Text>
                              </Pressable>
                            </View>
                          </View>
                        ) : null}
                      </View>
                    );
                  })}
                </View>
              )}
            </View>

            {/* Cartão: Detalhes da obra (autor / diretor / produtor e duração) */}
            {(() => {
              const creatorMeta = getCreatorFieldMeta(detail.tipo);
              const showDuration = supportsDurationField(detail.tipo);
              if (!creatorMeta && !showDuration) return null;

              const currentCriador = criadorDraft ?? detail.criadorTexto ?? '';
              const currentDuracao =
                duracaoDraft ??
                (detail.duracaoMinutos !== null
                  ? String(detail.duracaoMinutos)
                  : '');

              const handleSaveMetadata = async () => {
                if (!userId || savingMetadata || !entityKey) return;
                const currentKey = entityKey;
                const schema = buildItemMetadataSchema(detail.tipo);
                const parsed = schema.safeParse({
                  criadorTexto: currentCriador,
                  duracaoMinutosText: showDuration ? currentDuracao : '',
                });
                if (!parsed.success) {
                  const errs = extractZodFieldErrors<ItemMetadataField>(
                    parsed.error
                  );
                  updateDrafts((d) => ({ ...d, metadataErrors: errs }));
                  return;
                }

                setSavingMetadata(true);
                updateDrafts((d) => ({
                  ...d,
                  metadataErrors: {},
                  actionError: null,
                  actionSuccess: null,
                }));

                const res = await updateItemMetadata({
                  userId,
                  itemId: detail.itemId,
                  criadorTexto: parsed.data.criadorTexto,
                  duracaoMinutos: parsed.data.duracaoMinutos,
                });

                if (activeEntityKeyRef.current !== currentKey) {
                  setSavingMetadata(false);
                  return;
                }

                setSavingMetadata(false);
                if (!res.ok) {
                  updateDrafts((d) => ({
                    ...d,
                    actionError:
                      res.error ??
                      'Não foi possível salvar os detalhes da obra.',
                  }));
                  return;
                }

                // Atualiza otimisticamente o detalhe atual para evitar flash de valor antigo
                setDetailState((prev) =>
                  prev.entityKey === currentKey && prev.detail
                    ? {
                        ...prev,
                        detail: {
                          ...prev.detail,
                          criadorTexto: parsed.data.criadorTexto,
                          duracaoMinutos: parsed.data.duracaoMinutos,
                        },
                      }
                    : prev
                );
                updateDrafts((d) => ({
                  ...d,
                  criadorDraft: null,
                  duracaoDraft: null,
                  metadataErrors: {},
                  actionSuccess: 'Detalhes da obra atualizados.',
                }));
                setReloadNonce((n) => n + 1);
              };

              return (
                <View
                  testID="detail-metadata-card"
                  className="gap-3 rounded-card border border-border bg-surface p-4"
                >
                  <Text className="font-headline-semibold text-title-md text-text-primary">
                    Detalhes da obra
                  </Text>

                  {detail.ciclos.length > 1 ? (
                    <Text className="font-body text-label-sm text-text-secondary">
                      Alterações aqui valem para todos os {detail.ciclos.length}{' '}
                      ciclos desta obra.
                    </Text>
                  ) : null}

                  {creatorMeta ? (
                    <View className="gap-2">
                      <Text className="font-body-medium text-label-sm text-text-secondary">
                        {creatorMeta.label}
                      </Text>
                      <TextInput
                        value={currentCriador}
                        onChangeText={(text) =>
                          updateDrafts((d) => ({
                            ...d,
                            criadorDraft: text,
                            metadataErrors: {
                              ...d.metadataErrors,
                              criadorTexto: undefined,
                            },
                          }))
                        }
                        placeholder={creatorMeta.placeholder}
                        placeholderTextColor={colors.textSecondary}
                        maxLength={160}
                        editable={!savingMetadata}
                        accessibilityLabel={creatorMeta.label}
                        aria-invalid={Boolean(metadataErrors.criadorTexto)}
                        testID="detail-criador-input"
                        className={`min-h-[44px] w-full rounded-card bg-background px-3 py-2 font-body text-body-md text-text-primary ${
                          metadataErrors.criadorTexto
                            ? 'border-2 border-error'
                            : 'border border-border'
                        }`}
                      />
                      {metadataErrors.criadorTexto ? (
                        <Text
                          testID="detail-criador-error"
                          className="font-body-medium text-label-sm text-error"
                        >
                          {metadataErrors.criadorTexto}
                        </Text>
                      ) : null}
                    </View>
                  ) : null}

                  {showDuration ? (
                    <View className="gap-2">
                      <Text className="font-body-medium text-label-sm text-text-secondary">
                        {detail.tipo === 'serie'
                          ? 'Duração média por episódio (min)'
                          : 'Duração (minutos)'}
                      </Text>
                      <TextInput
                        value={currentDuracao}
                        onChangeText={(text) =>
                          updateDrafts((d) => ({
                            ...d,
                            duracaoDraft: text.replace(/[^0-9]/g, ''),
                            metadataErrors: {
                              ...d.metadataErrors,
                              duracaoMinutosText: undefined,
                            },
                          }))
                        }
                        placeholder={
                          detail.tipo === 'serie' ? 'Ex.: 50' : 'Ex.: 155'
                        }
                        placeholderTextColor={colors.textSecondary}
                        keyboardType="number-pad"
                        maxLength={5}
                        editable={!savingMetadata}
                        accessibilityLabel={
                          detail.tipo === 'serie'
                            ? 'Duração média por episódio em minutos'
                            : 'Duração em minutos'
                        }
                        aria-invalid={Boolean(metadataErrors.duracaoMinutosText)}
                        testID="detail-duracao-input"
                        className={`min-h-[44px] w-full rounded-card bg-background px-3 py-2 font-body text-body-md text-text-primary ${
                          metadataErrors.duracaoMinutosText
                            ? 'border-2 border-error'
                            : 'border border-border'
                        }`}
                      />
                      {metadataErrors.duracaoMinutosText ? (
                        <Text
                          testID="detail-duracao-error"
                          className="font-body-medium text-label-sm text-error"
                        >
                          {metadataErrors.duracaoMinutosText}
                        </Text>
                      ) : null}
                    </View>
                  ) : null}

                  <Pressable
                    onPress={() => void handleSaveMetadata()}
                    disabled={savingMetadata}
                    accessibilityRole="button"
                    accessibilityLabel="Salvar detalhes da obra"
                    testID="detail-save-metadata-button"
                    className={`min-h-[44px] flex-row items-center justify-center gap-2 rounded-pill border px-5 py-2.5 ${
                      isDark
                        ? 'border-brand-amber bg-brand-amber'
                        : 'border-brand-navy bg-brand-navy'
                    } ${savingMetadata ? 'opacity-70' : 'hover:opacity-90'}`}
                  >
                    {savingMetadata ? (
                      <ActivityIndicator
                        size="small"
                        color={isDark ? brand.navy : colors.surface}
                      />
                    ) : null}
                    <Text
                      className={`font-body-medium text-label-md ${
                        isDark ? 'text-brand-navy' : 'text-status-on-dark'
                      }`}
                    >
                      {savingMetadata ? 'Salvando...' : 'Salvar detalhes'}
                    </Text>
                  </Pressable>
                </View>
              );
            })()}

            {/* Seção discreta: Excluir da biblioteca */}
            <View className="gap-2 rounded-card border border-border bg-surface p-4">
              <Text className="font-body text-body-sm text-text-secondary">
                {detail.ciclos.length > 1
                  ? 'Remover apenas este ciclo ou apagar a obra inteira da biblioteca.'
                  : 'Remover esta obra permanentemente da sua biblioteca.'}
              </Text>
              <Pressable
                onPress={() => {
                  updateDrafts((d) => ({
                    ...d,
                    deleteItemError: null,
                    deleteModalOpen: true,
                  }));
                }}
                disabled={Boolean(deletingItemScope)}
                accessibilityRole="button"
                accessibilityLabel="Excluir item da biblioteca"
                testID="detail-delete-button"
                className="min-h-[44px] flex-row items-center justify-center gap-2 rounded-pill border border-error bg-surface px-5 py-2.5 hover:bg-error/10"
              >
                <Trash2 size={16} color={colors.error} strokeWidth={2} />
                <Text className="font-body-medium text-label-md text-error">
                  Excluir da biblioteca
                </Text>
              </Pressable>
            </View>

            <DeleteItemModal
              visible={deleteModalOpen}
              titulo={detail.titulo}
              cyclesCount={detail.ciclos.length}
              deletingScope={deletingItemScope}
              errorMessage={deleteItemError}
              onCancel={() => {
                if (deletingItemRef.current || deletingItemScope) return;
                updateDrafts((d) => ({
                  ...d,
                  deleteModalOpen: false,
                  deleteItemError: null,
                }));
              }}
              onConfirm={(scope) => {
                if (!userId || !entityKey || deletingItemRef.current) return;
                const currentKey = entityKey;
                deletingItemRef.current = true;
                void (async () => {
                  setDeletingItemScope(scope);
                  updateDrafts((d) => ({ ...d, deleteItemError: null }));
                  try {
                    const res = await deleteJourneyOrItem({
                      userId,
                      detail,
                      scope,
                    });
                    if (activeEntityKeyRef.current !== currentKey) {
                      return;
                    }
                    if (!res.ok) {
                      updateDrafts((d) => ({
                        ...d,
                        deleteItemError:
                          res.error ??
                          'Não foi possível concluir a exclusão. Tente novamente.',
                      }));
                      return;
                    }
                    updateDrafts((d) => ({
                      ...d,
                      deleteModalOpen: false,
                      deleteItemError: null,
                    }));
                    if (res.deletedScope === 'cycle' && res.nextJornadaId) {
                      router.replace({
                        pathname: '/jornada/[id]',
                        params: { id: res.nextJornadaId },
                      });
                    } else {
                      router.replace('/(tabs)/biblioteca');
                    }
                  } finally {
                    deletingItemRef.current = false;
                    setDeletingItemScope(null);
                  }
                })();
              }}
            />
          </>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
