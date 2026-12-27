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
  Trash2,
} from 'lucide-react-native';

import { CoverImage } from '@/components/CoverImage';
import { MediaTypeIcon } from '@/components/MediaTypeIcon';
import { RatingSelector } from '@/components/RatingSelector';
import { StatusBadge } from '@/components/StatusBadge';
import { StatusIcon } from '@/components/StatusIcon';
import { ThemeToggleButton } from '@/components/ThemeToggleButton';
import { useOptionalAuth } from '@/lib/auth';
import { extractZodFieldErrors, type FieldErrors } from '@/lib/auth-schemas';
import {
  addProgressRecord,
  deleteProgressRecord,
  fetchJourneyDetail,
  saveJourneyReviewAndVisibility,
  updateJourneyStatusAndEndDate,
  updateJourneyVisibility,
} from '@/lib/journey';
import {
  buildProgressRecordSchema,
  computeJourneyProgress,
  formatNumberPtBr,
  formatPrecisionDatePtBr,
  formatRecordDeltaLabel,
  formatRecordPrimaryLabel,
  formatTimestampToPtBrDate,
  formatTodayIsoDate,
  formatTodayPtBr,
  getProgressFieldLabel,
  journeyEndDateSchema,
  journeyReviewSchema,
  splitIsoDateForInputs,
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

  const [detailState, setDetailState] = useState<{
    readonly key: string | null;
    readonly detail: JourneyDetail | null;
    readonly error: string | null;
    readonly notFound: boolean;
  }>({
    key: null,
    detail: null,
    error: null,
    notFound: false,
  });
  const [reloadNonce, setReloadNonce] = useState(0);

  // Formulário de progresso
  const [valorAtualText, setValorAtualText] = useState('');
  const [temporadaText, setTemporadaText] = useState('');
  const [episodioText, setEpisodioText] = useState('');
  const [dataRegistroText, setDataRegistroText] = useState(() =>
    formatTodayPtBr()
  );
  const [progressErrors, setProgressErrors] = useState<
    FieldErrors<ProgressRecordField>
  >({});
  const [savingProgress, setSavingProgress] = useState(false);
  const [deletingRecordId, setDeletingRecordId] = useState<string | null>(null);

  // Rascunhos opcionais de avaliação, visibilidade e data de fim (null = usa valor carregado)
  const [notaDraft, setNotaDraft] = useState<number | null | undefined>(
    undefined
  );
  const [comentarioDraft, setComentarioDraft] = useState<string | null>(null);
  const [privadoDraft, setPrivadoDraft] = useState<boolean | null>(null);
  const [comentarioPublicoDraft, setComentarioPublicoDraft] = useState<
    boolean | null
  >(null);
  const [fimPrecisaoDraft, setFimPrecisaoDraft] =
    useState<DataPrecisao | null>(null);
  const [fimDiaDraft, setFimDiaDraft] = useState<string | null>(null);
  const [fimMesDraft, setFimMesDraft] = useState<string | null>(null);
  const [fimAnoDraft, setFimAnoDraft] = useState<string | null>(null);

  const [reviewErrors, setReviewErrors] = useState<
    FieldErrors<JourneyReviewField>
  >({});
  const [savingStatus, setSavingStatus] = useState(false);
  const [savingEndDate, setSavingEndDate] = useState(false);
  const [savingReview, setSavingReview] = useState(false);
  const [savingVisibility, setSavingVisibility] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);

  const requestIdRef = useRef(0);
  const loadKey =
    userId && jornadaId ? `${userId}:${jornadaId}:${reloadNonce}` : null;
  const isLoading = Boolean(loadKey && detailState.key !== loadKey);

  useEffect(() => {
    const requestId = ++requestIdRef.current;

    if (!userId || !jornadaId || !loadKey) {
      return;
    }

    void fetchJourneyDetail(userId, jornadaId)
      .then((result) => {
        if (requestId !== requestIdRef.current) return;
        if (!result.ok || !result.detail) {
          setDetailState({
            key: loadKey,
            detail: null,
            error:
              result.error ??
              'Não foi possível carregar os detalhes desta jornada.',
            notFound: Boolean(result.notFound),
          });
          return;
        }
        setDetailState({
          key: loadKey,
          detail: result.detail,
          error: null,
          notFound: false,
        });
      })
      .catch(() => {
        if (requestId !== requestIdRef.current) return;
        setDetailState({
          key: loadKey,
          detail: null,
          error:
            'Não foi possível carregar os detalhes desta jornada. Verifique sua conexão e tente novamente.',
          notFound: false,
        });
      });
  }, [userId, jornadaId, loadKey]);

  const detail = detailState.key === loadKey ? detailState.detail : null;
  const loadError = detailState.key === loadKey ? detailState.error : null;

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
    setActionError(null);
    setActionSuccess(null);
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
        setActionError(
          res.error ?? 'Não foi possível atualizar o status da jornada.'
        );
        return;
      }

      setFimPrecisaoDraft(null);
      setFimDiaDraft(null);
      setFimMesDraft(null);
      setFimAnoDraft(null);
      setActionSuccess(
        `Status atualizado para ${STATUS_TOKENS[nextStatus].label}.`
      );
      triggerReload();
    } finally {
      setSavingStatus(false);
    }
  };

  const handleSaveEndDate = async () => {
    if (!detail || savingEndDate) return;
    setActionError(null);
    setActionSuccess(null);
    setReviewErrors((prev) => ({ ...prev, fimData: undefined }));

    const parsed = journeyEndDateSchema.safeParse({
      fimPrecisao,
      fimDia,
      fimMes,
      fimAno,
    });

    if (!parsed.success) {
      setReviewErrors((prev) => ({
        ...prev,
        ...extractZodFieldErrors<JourneyReviewField>(parsed.error),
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
        setActionError(
          res.error ?? 'Não foi possível salvar a data de encerramento.'
        );
        return;
      }

      setFimPrecisaoDraft(null);
      setFimDiaDraft(null);
      setFimMesDraft(null);
      setFimAnoDraft(null);
      setActionSuccess('Data de encerramento salva.');
      triggerReload();
    } finally {
      setSavingEndDate(false);
    }
  };

  const handleAddProgress = async () => {
    if (!detail || savingProgress) return;
    setActionError(null);
    setActionSuccess(null);

    const schema = buildProgressRecordSchema({
      tipo: detail.tipo,
      unidade: detail.unidade,
      previousValorAtual:
        latestRecord?.valorAtual ?? latestRecord?.episodio ?? null,
    });

    const parsed = schema.safeParse({
      valorAtualText,
      temporadaText,
      episodioText,
      dataText: dataRegistroText,
    });

    if (!parsed.success) {
      setProgressErrors(
        extractZodFieldErrors<ProgressRecordField>(parsed.error)
      );
      return;
    }

    setProgressErrors({});
    setSavingProgress(true);
    try {
      const res = await addProgressRecord({
        detail,
        record: parsed.data,
      });

      if (!res.ok) {
        setActionError(
          res.error ?? 'Não foi possível registrar seu progresso.'
        );
        return;
      }

      setValorAtualText('');
      setTemporadaText('');
      setEpisodioText('');
      setDataRegistroText(formatTodayPtBr());
      setActionSuccess('Progresso registrado com sucesso.');
      triggerReload();
    } finally {
      setSavingProgress(false);
    }
  };

  const handleDeleteRecord = async (recordId: string) => {
    if (deletingRecordId) return;
    setActionError(null);
    setActionSuccess(null);
    setDeletingRecordId(recordId);

    try {
      const res = await deleteProgressRecord(recordId);
      if (!res.ok) {
        setActionError(res.error ?? 'Não foi possível remover o registro.');
        return;
      }
      setActionSuccess('Registro removido do histórico.');
      triggerReload();
    } finally {
      setDeletingRecordId(null);
    }
  };

  const handleSaveReview = async () => {
    if (!detail || savingReview) return;
    setActionError(null);
    setActionSuccess(null);

    const parsed = journeyReviewSchema.safeParse({
      nota,
      comentarioTexto,
      privado,
      comentarioPublico,
    });

    if (!parsed.success) {
      setReviewErrors(extractZodFieldErrors<JourneyReviewField>(parsed.error));
      return;
    }

    setReviewErrors({});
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
        setActionError(
          res.error ?? 'Não foi possível salvar avaliação e comentário.'
        );
        return;
      }

      setNotaDraft(undefined);
      setComentarioDraft(null);
      setPrivadoDraft(null);
      setComentarioPublicoDraft(null);
      setActionSuccess('Avaliação e comentário salvos.');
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
    setActionError(null);
    setActionSuccess(null);
    setPrivadoDraft(nextPrivado);
    setComentarioPublicoDraft(nextComentarioPublico);
    setSavingVisibility(true);

    try {
      const res = await updateJourneyVisibility({
        jornadaId: detail.jornadaId,
        privado: nextPrivado,
        comentarioPublico: nextComentarioPublico,
      });

      if (!res.ok) {
        setPrivadoDraft(null);
        setComentarioPublicoDraft(null);
        setActionError(
          res.error ?? 'Não foi possível atualizar a visibilidade.'
        );
        return;
      }

      setActionSuccess('Visibilidade atualizada.');
      triggerReload();
    } finally {
      setSavingVisibility(false);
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

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      className="flex-1 bg-background"
      style={{ paddingTop: insets.top }}
    >
      {/* Cabeçalho empilhado com Voltar */}
      <View className="border-b border-border bg-background">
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
              <View className="aspect-[2/3] w-24 rounded-cover bg-surface-elevated" />
              <View className="flex-1 gap-3 pt-1">
                <View className="h-6 w-3/4 rounded-pill bg-surface-elevated" />
                <View className="h-4 w-2/3 rounded-pill bg-surface-elevated" />
                <View className="h-7 w-28 rounded-pill bg-surface-elevated" />
              </View>
            </View>
            <View className="h-32 w-full rounded-card border border-border bg-surface" />
            <View className="h-44 w-full rounded-card border border-border bg-surface" />
            <View className="h-48 w-full rounded-card border border-border bg-surface" />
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
                  {detailState.notFound
                    ? 'Jornada não encontrada'
                    : 'Não foi possível carregar os detalhes'}
                </Text>
                <Text className="text-center font-body text-body-sm text-text-secondary">
                  {loadError ??
                    'Esta jornada pode ter sido removida ou não está disponível.'}
                </Text>
              </View>
              <View className="w-full max-w-xs gap-3">
                {!detailState.notFound ? (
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

                <View className="self-start pt-1">
                  <StatusBadge status={detail.status} />
                </View>
              </View>
            </View>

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
                        color={selected ? st.textColor : st.backgroundColor}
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
                          onPress={() => {
                            setFimPrecisaoDraft(opt.key);
                            setReviewErrors((prev) => ({
                              ...prev,
                              fimData: undefined,
                            }));
                          }}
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
                        <View className="flex-1 gap-1">
                          <Text className="font-body text-label-sm text-text-secondary">
                            Dia
                          </Text>
                          <TextInput
                            value={fimDia}
                            onChangeText={(t) =>
                              setFimDiaDraft(t.replace(/[^0-9]/g, '').slice(0, 2))
                            }
                            placeholder="DD"
                            placeholderTextColor={colors.textSecondary}
                            keyboardType="number-pad"
                            editable={!savingEndDate}
                            accessibilityLabel="Dia de encerramento"
                            testID="detail-fim-dia-input"
                            className="min-h-[44px] rounded-card border border-border bg-background px-3 py-2 font-body text-body-md text-text-primary"
                          />
                        </View>
                      ) : null}

                      {fimPrecisao === 'dia' || fimPrecisao === 'mes' ? (
                        <View className="flex-1 gap-1">
                          <Text className="font-body text-label-sm text-text-secondary">
                            Mês
                          </Text>
                          <TextInput
                            value={fimMes}
                            onChangeText={(t) =>
                              setFimMesDraft(t.replace(/[^0-9]/g, '').slice(0, 2))
                            }
                            placeholder="MM"
                            placeholderTextColor={colors.textSecondary}
                            keyboardType="number-pad"
                            editable={!savingEndDate}
                            accessibilityLabel="Mês de encerramento"
                            testID="detail-fim-mes-input"
                            className="min-h-[44px] rounded-card border border-border bg-background px-3 py-2 font-body text-body-md text-text-primary"
                          />
                        </View>
                      ) : null}

                      <View className="flex-1 gap-1">
                        <Text className="font-body text-label-sm text-text-secondary">
                          Ano
                        </Text>
                        <TextInput
                          value={fimAno}
                          onChangeText={(t) =>
                            setFimAnoDraft(t.replace(/[^0-9]/g, '').slice(0, 4))
                          }
                          placeholder="AAAA"
                          placeholderTextColor={colors.textSecondary}
                          keyboardType="number-pad"
                          editable={!savingEndDate}
                          accessibilityLabel="Ano de encerramento"
                          testID="detail-fim-ano-input"
                          className="min-h-[44px] rounded-card border border-border bg-background px-3 py-2 font-body text-body-md text-text-primary"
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
                    <View
                      accessibilityLabel={`Progresso ${progress.percent}%`}
                      className="h-2 w-full overflow-hidden rounded-pill bg-surface-elevated"
                    >
                      <View
                        className={`h-full rounded-pill ${
                          detail.status === 'concluido' || progress.percent >= 100
                            ? 'bg-status-done'
                            : 'bg-brand-amber'
                        }`}
                        style={{ width: `${progress.percent}%` }}
                      />
                    </View>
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
                    <View className="flex-1 gap-2">
                      <Text className="font-body-medium text-label-sm text-text-primary">
                        Temporada
                      </Text>
                      <TextInput
                        value={temporadaText}
                        onChangeText={(t) => {
                          setTemporadaText(t.replace(/[^0-9]/g, ''));
                          if (progressErrors.temporadaText) {
                            setProgressErrors((p) => ({
                              ...p,
                              temporadaText: undefined,
                            }));
                          }
                        }}
                        placeholder="Ex.: 2"
                        placeholderTextColor={colors.textSecondary}
                        keyboardType="number-pad"
                        editable={!savingProgress}
                        accessibilityLabel="Temporada"
                        testID="detail-temporada-input"
                        className={`min-h-[44px] rounded-card bg-background px-3 py-2 font-body text-body-md text-text-primary ${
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

                    <View className="flex-1 gap-2">
                      <Text className="font-body-medium text-label-sm text-text-primary">
                        Episódio
                      </Text>
                      <TextInput
                        value={episodioText}
                        onChangeText={(t) => {
                          setEpisodioText(t.replace(/[^0-9]/g, ''));
                          if (progressErrors.episodioText) {
                            setProgressErrors((p) => ({
                              ...p,
                              episodioText: undefined,
                            }));
                          }
                        }}
                        placeholder="Ex.: 5"
                        placeholderTextColor={colors.textSecondary}
                        keyboardType="number-pad"
                        editable={!savingProgress}
                        accessibilityLabel="Episódio"
                        testID="detail-episodio-input"
                        className={`min-h-[44px] rounded-card bg-background px-3 py-2 font-body text-body-md text-text-primary ${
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
                    <View className="flex-row items-center rounded-card border border-border bg-background px-3">
                      <TextInput
                        value={dataRegistroText}
                        onChangeText={(t) => {
                          setDataRegistroText(t);
                          if (progressErrors.dataText) {
                            setProgressErrors((p) => ({
                              ...p,
                              dataText: undefined,
                            }));
                          }
                        }}
                        placeholder="DD/MM/AAAA"
                        placeholderTextColor={colors.textSecondary}
                        editable={!savingProgress}
                        accessibilityLabel="Data do registro"
                        testID="detail-record-date-input"
                        className="min-h-[44px] flex-1 py-2 font-body text-body-sm text-text-primary"
                      />
                      <Calendar
                        size={16}
                        color={colors.textSecondary}
                        strokeWidth={2}
                      />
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
                  <View className="flex-row items-center rounded-card border border-border bg-background px-3">
                    <TextInput
                      value={dataRegistroText}
                      onChangeText={(t) => {
                        setDataRegistroText(t);
                        if (progressErrors.dataText) {
                          setProgressErrors((p) => ({
                            ...p,
                            dataText: undefined,
                          }));
                        }
                      }}
                      placeholder="DD/MM/AAAA"
                      placeholderTextColor={colors.textSecondary}
                      editable={!savingProgress}
                      accessibilityLabel="Data do registro"
                      testID="detail-record-date-input"
                      className="min-h-[44px] flex-1 py-2 font-body text-body-sm text-text-primary"
                    />
                    <Calendar
                      size={16}
                      color={colors.textSecondary}
                      strokeWidth={2}
                    />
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
                    <View className="flex-1 gap-2">
                      <Text className="font-body-medium text-label-sm text-text-primary">
                        {fieldMeta?.label ?? 'Progresso atual'}
                      </Text>
                      <TextInput
                        value={valorAtualText}
                        onChangeText={(t) => {
                          setValorAtualText(t);
                          if (progressErrors.valorAtualText) {
                            setProgressErrors((p) => ({
                              ...p,
                              valorAtualText: undefined,
                            }));
                          }
                        }}
                        placeholder={fieldMeta?.placeholder ?? 'Ex.: 50'}
                        placeholderTextColor={colors.textSecondary}
                        keyboardType="numeric"
                        editable={!savingProgress}
                        accessibilityLabel={
                          fieldMeta?.label ?? 'Progresso atual'
                        }
                        aria-invalid={Boolean(progressErrors.valorAtualText)}
                        testID="detail-progress-input"
                        className={`min-h-[44px] rounded-card bg-background px-3 py-2 font-body text-body-md text-text-primary ${
                          progressErrors.valorAtualText
                            ? 'border-2 border-error'
                            : 'border border-border'
                        }`}
                      />
                    </View>

                    <View className="flex-1 gap-2">
                      <Text className="font-body-medium text-label-sm text-text-primary">
                        Data
                      </Text>
                      <View
                        className={`flex-row items-center rounded-card bg-background px-3 ${
                          progressErrors.dataText
                            ? 'border-2 border-error'
                            : 'border border-border'
                        }`}
                      >
                        <TextInput
                          value={dataRegistroText}
                          onChangeText={(t) => {
                            setDataRegistroText(t);
                            if (progressErrors.dataText) {
                              setProgressErrors((p) => ({
                                ...p,
                                dataText: undefined,
                              }));
                            }
                          }}
                          placeholder="DD/MM/AAAA"
                          placeholderTextColor={colors.textSecondary}
                          editable={!savingProgress}
                          accessibilityLabel="Data do registro"
                          testID="detail-record-date-input"
                          className="min-h-[44px] flex-1 py-2 font-body text-body-sm text-text-primary"
                        />
                        <Calendar
                          size={16}
                          color={colors.textSecondary}
                          strokeWidth={2}
                        />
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

            {/* Cartão 3: Nota, comentário e visibilidade */}
            <View className="gap-4 rounded-card border border-border bg-surface p-4">
              <Text className="font-headline-semibold text-title-md text-text-primary">
                Nota, comentário e visibilidade
              </Text>

              <RatingSelector
                value={nota}
                onChange={setNotaDraft}
                disabled={savingReview}
              />

              <View className="gap-2">
                <Text className="font-body-medium text-label-md text-text-primary">
                  Comentário / Resumo
                </Text>
                <TextInput
                  value={comentarioTexto}
                  onChangeText={setComentarioDraft}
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

              {/* Controles de visibilidade */}
              <View className="gap-3 border-t border-border pt-3">
                <Text className="font-body-medium text-label-md text-text-primary">
                  Visibilidade
                </Text>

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

            {/* Cartão 4: Histórico de registros */}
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

                    return (
                      <View
                        key={rec.id}
                        testID={`detail-record-${rec.id}`}
                        className={`flex-row items-center justify-between gap-3 py-2 ${
                          index > 0 ? 'border-t border-border' : ''
                        }`}
                      >
                        <View className="flex-1 gap-1">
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
                            onPress={() => void handleDeleteRecord(rec.id)}
                            disabled={Boolean(deletingRecordId)}
                            accessibilityRole="button"
                            accessibilityLabel={`Remover registro ${primary}`}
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
                                color={colors.textSecondary}
                                strokeWidth={2}
                              />
                            )}
                          </Pressable>
                        </View>
                      </View>
                    );
                  })}
                </View>
              )}
            </View>
          </>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
