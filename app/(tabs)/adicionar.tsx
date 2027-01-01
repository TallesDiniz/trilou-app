import React, { useRef, useState, type ComponentRef } from 'react';
import {
  ActivityIndicator,
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from 'react-native';
import { router } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  AlertCircle,
  ChevronDown,
  ImagePlus,
  Info,
  Lock,
  Trash2,
  Upload,
  X,
} from 'lucide-react-native';

import { CatalogSearchPanel } from '@/components/CatalogSearchPanel';
import { MediaTypeIcon } from '@/components/MediaTypeIcon';
import { RatingSelector } from '@/components/RatingSelector';
import { StatusIcon } from '@/components/StatusIcon';
import { ThemeToggleButton } from '@/components/ThemeToggleButton';
import { useOptionalAuth } from '@/lib/auth';
import { extractZodFieldErrors, type FieldErrors } from '@/lib/auth-schemas';
import {
  ITEM_DURATION_MAX_MINUTES,
  formatDurationMinutesPtBr,
  getCreatorFieldMeta,
  isCatalogMediaType,
  supportsDurationField,
  type CatalogItem,
} from '@/lib/catalog-schemas';
import {
  createItemWithJourney,
  type SelectedCoverAsset,
} from '@/lib/library';
import {
  DATA_PRECISAO_OPTIONS,
  ITEM_TIPOS,
  ITEM_TIPO_MAP,
  UNIDADE_LABELS,
  createItemFormSchema,
  formatFileSizePtBr,
  getAllowedUnitsForTipo,
  isUnitCompatibleWithTipo,
  validateCoverCandidate,
  type CreateItemField,
  type DataPrecisao,
  type ItemTipo,
  type ItemUnidade,
} from '@/lib/library-schemas';
import {
  DESKTOP_MAX_WIDTH_CLASS,
  useResponsiveLayout,
} from '@/lib/responsive';
import { useTheme } from '@/lib/theme';
import { showAppToast } from '@/lib/toast';
import { STATUS_LIST, type StatusKey } from '@/lib/theme-tokens';

type SaveStage = 'idle' | 'uploading' | 'saving';

export default function AdicionarScreen() {
  const insets = useSafeAreaInsets();
  const { isDark, colors, brand } = useTheme();
  const { isDesktop, isWideDesktop } = useResponsiveLayout();
  const auth = useOptionalAuth();
  const containerMaxWidth = isDesktop
    ? DESKTOP_MAX_WIDTH_CLASS.grid
    : DESKTOP_MAX_WIDTH_CLASS.reading;

  const titleInputRef = useRef<ComponentRef<typeof TextInput>>(null);

  const [tipo, setTipo] = useState<ItemTipo>('livro');
  const [titulo, setTitulo] = useState('');
  const [status, setStatus] = useState<StatusKey>('em_andamento');
  const [cover, setCover] = useState<SelectedCoverAsset | null>(null);
  const [selectedCatalogItem, setSelectedCatalogItem] =
    useState<CatalogItem | null>(null);
  const [externalCoverRemoved, setExternalCoverRemoved] = useState(false);
  const [failedPreviewUri, setFailedPreviewUri] = useState<string | null>(null);

  const [detailsOpen, setDetailsOpen] = useState(false);
  const [totalText, setTotalText] = useState('');
  const [selectedUnidade, setSelectedUnidade] = useState<ItemUnidade | null>(
    null
  );
  const [criadorTexto, setCriadorTexto] = useState('');
  const [duracaoMinutosText, setDuracaoMinutosText] = useState('');
  const [inicioPrecisao, setInicioPrecisao] =
    useState<DataPrecisao>('desconhecida');
  const [inicioDia, setInicioDia] = useState('');
  const [inicioMes, setInicioMes] = useState('');
  const [inicioAno, setInicioAno] = useState('');
  const [nota, setNota] = useState<number | null>(null);
  const [privado, setPrivado] = useState(false);

  const [fieldErrors, setFieldErrors] = useState<FieldErrors<CreateItemField>>(
    {}
  );
  const [formError, setFormError] = useState<string | null>(null);
  const [saveStage, setSaveStage] = useState<SaveStage>('idle');

  const isBusy = saveStage !== 'idle';
  const creatorMeta = getCreatorFieldMeta(tipo);
  const showDurationField = supportsDurationField(tipo);
  const allowedUnits = getAllowedUnitsForTipo(tipo);
  const displayedUnit: ItemUnidade =
    selectedUnidade && isUnitCompatibleWithTipo(tipo, selectedUnidade)
      ? selectedUnidade
      : ITEM_TIPO_MAP[tipo].defaultUnit;

  const activeChipClass = isDark
    ? 'bg-brand-amber border-brand-amber'
    : 'bg-brand-navy border-brand-navy';
  const activeChipTextClass = isDark
    ? 'text-brand-navy'
    : 'text-status-on-dark';

  const resetForm = () => {
    setTipo('livro');
    setTitulo('');
    setStatus('em_andamento');
    setCover(null);
    setSelectedCatalogItem(null);
    setExternalCoverRemoved(false);
    setFailedPreviewUri(null);
    setDetailsOpen(false);
    setTotalText('');
    setSelectedUnidade(null);
    setCriadorTexto('');
    setDuracaoMinutosText('');
    setInicioPrecisao('desconhecida');
    setInicioDia('');
    setInicioMes('');
    setInicioAno('');
    setNota(null);
    setPrivado(false);
    setFieldErrors({});
    setFormError(null);
  };

  const handleSelectTipo = (nextTipo: ItemTipo) => {
    setTipo(nextTipo);
    setSelectedUnidade(null);
    setSelectedCatalogItem(null);
    setExternalCoverRemoved(false);
    setFailedPreviewUri(null);
    setCriadorTexto('');
    setDuracaoMinutosText('');
    if (nextTipo === 'filme') {
      setTotalText('');
    }
    if (
      fieldErrors.unidade ||
      fieldErrors.totalText ||
      fieldErrors.criadorTexto ||
      fieldErrors.duracaoMinutosText
    ) {
      setFieldErrors((prev) => ({
        ...prev,
        unidade: undefined,
        totalText: undefined,
        criadorTexto: undefined,
        duracaoMinutosText: undefined,
      }));
    }
  };

  const handleSelectCatalogItem = (item: CatalogItem) => {
    setSelectedCatalogItem(item);
    setExternalCoverRemoved(false);
    setFailedPreviewUri(null);
    setTitulo(item.titulo);
    if (fieldErrors.titulo) {
      setFieldErrors((prev) => ({ ...prev, titulo: undefined }));
    }
    if (item.tipo !== 'filme' && item.totalSugerido) {
      setTotalText(String(item.totalSugerido));
      setSelectedUnidade(item.unidadeSugerida);
      setDetailsOpen(true);
    }
    const nextCreator = item.criadorTexto ?? '';
    setCriadorTexto(nextCreator);
    const nextDuration =
      supportsDurationField(item.tipo) && item.duracaoMinutos
        ? String(item.duracaoMinutos)
        : '';
    setDuracaoMinutosText(nextDuration);
    if (nextCreator || nextDuration) {
      setDetailsOpen(true);
    }
  };

  const handleClearCatalogSelection = () => {
    setSelectedCatalogItem(null);
    setExternalCoverRemoved(false);
  };

  const activeExternalCoverUrl =
    selectedCatalogItem && !externalCoverRemoved
      ? selectedCatalogItem.capaUrl
      : null;
  const rawPreviewCoverUri = cover?.uri ?? activeExternalCoverUrl;
  const previewCoverUri =
    rawPreviewCoverUri && failedPreviewUri !== rawPreviewCoverUri
      ? rawPreviewCoverUri
      : null;

  const handlePickCover = async () => {
    setFormError(null);
    setFieldErrors((prev) => ({ ...prev, capa: undefined }));

    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: [2, 3],
        quality: 0.9,
      });

      if (result.canceled || !result.assets || result.assets.length === 0) {
        return;
      }

      const asset = result.assets[0];
      if (!asset?.uri) {
        return;
      }

      const webFile =
        typeof File !== 'undefined' &&
        'file' in asset &&
        asset.file instanceof File
          ? asset.file
          : null;
      const candidateSize = webFile?.size ?? asset.fileSize ?? null;
      const candidateMime = webFile?.type || asset.mimeType || null;
      const candidateName = webFile?.name ?? asset.fileName ?? null;

      const validation = validateCoverCandidate({
        uri: asset.uri,
        mimeType: candidateMime,
        fileName: candidateName,
        fileSize: candidateSize,
      });

      if (!validation.ok) {
        setFieldErrors((prev) => ({ ...prev, capa: validation.error }));
        return;
      }

      const displayFileName =
        candidateName || `capa-${Date.now()}.${validation.extension}`;

      setCover({
        uri: asset.uri,
        mimeType: validation.mimeType,
        extension: validation.extension,
        fileName: displayFileName,
        fileSize: candidateSize,
        webFile,
      });
    } catch {
      setFieldErrors((prev) => ({
        ...prev,
        capa: 'Não foi possível abrir o seletor de imagem. Tente novamente.',
      }));
    }
  };

  const handleSubmit = async () => {
    setFormError(null);

    const explicitUnit =
      selectedUnidade && isUnitCompatibleWithTipo(tipo, selectedUnidade)
        ? selectedUnidade
        : null;

    const hasCatalogLink =
      selectedCatalogItem !== null &&
      isCatalogMediaType(tipo) &&
      selectedCatalogItem.tipo === tipo;

    const parsed = createItemFormSchema.safeParse({
      tipo,
      titulo,
      status,
      totalText: tipo === 'filme' ? '' : totalText,
      unidade: tipo === 'filme' ? null : explicitUnit,
      inicioPrecisao,
      inicioDia,
      inicioMes,
      inicioAno,
      nota,
      privado,
      fonteExterna: hasCatalogLink ? selectedCatalogItem.fonte : null,
      externalId: hasCatalogLink ? selectedCatalogItem.externalId : null,
      capaExternaUrl: hasCatalogLink ? activeExternalCoverUrl : null,
      criadorTexto,
      duracaoMinutosText: showDurationField ? duracaoMinutosText : '',
    });

    if (!parsed.success) {
      const errors = extractZodFieldErrors<CreateItemField>(parsed.error);
      setFieldErrors(errors);
      if (
        errors.totalText ||
        errors.unidade ||
        errors.inicioData ||
        errors.nota ||
        errors.criadorTexto ||
        errors.duracaoMinutosText
      ) {
        setDetailsOpen(true);
      }
      if (errors.titulo) {
        titleInputRef.current?.focus();
      }
      return;
    }

    const userId = auth?.user?.id;
    if (!userId) {
      setFormError('Sua sessão expirou. Entre novamente para salvar itens.');
      return;
    }

    setFieldErrors({});
    setSaveStage(cover ? 'uploading' : 'saving');
    try {
      const result = await createItemWithJourney({
        userId,
        payload: parsed.data,
        cover,
        onUploadProgress: (stage) => setSaveStage(stage),
      });

      if (!result.ok) {
        setFormError(
          result.error ??
            'Não foi possível salvar o item. Verifique sua conexão e tente novamente.'
        );
        return;
      }

      resetForm();
      showAppToast('Obra adicionada à biblioteca.');
      if (result.jornadaId) {
        router.push({
          pathname: '/jornada/[id]',
          params: { id: result.jornadaId },
        });
      } else {
        router.navigate('/(tabs)/biblioteca');
      }
    } finally {
      setSaveStage('idle');
    }
  };

  const coverBlock = (
    <View className="gap-2">
      <View
        className={
          isWideDesktop
            ? 'gap-4 rounded-card border border-border bg-surface p-4'
            : 'flex-row items-center gap-4 rounded-card border border-border bg-surface p-4'
        }
      >
        <View
          className={
            isWideDesktop
              ? 'relative aspect-[2/3] w-full items-center justify-center overflow-hidden rounded-cover border border-dashed border-border bg-surface-elevated'
              : 'relative aspect-[2/3] w-20 items-center justify-center overflow-hidden rounded-cover border border-dashed border-border bg-surface-elevated'
          }
        >
          {saveStage === 'uploading' ? (
            <ActivityIndicator size="small" color={colors.tabActive} />
          ) : previewCoverUri ? (
            <Image
              source={{ uri: previewCoverUri }}
              accessibilityLabel="Pré-visualização da capa"
              resizeMode="cover"
              onError={() => setFailedPreviewUri(previewCoverUri)}
              style={{ width: '100%', height: '100%' }}
              className="absolute inset-0 h-full w-full"
            />
          ) : (
            <View className="items-center gap-1">
              <ImagePlus
                size={isWideDesktop ? 28 : 22}
                color={colors.textSecondary}
                strokeWidth={1.75}
              />
              <Text className="font-body text-label-sm text-text-secondary">
                2:3
              </Text>
            </View>
          )}
        </View>

        <View className={isWideDesktop ? 'gap-2' : 'flex-1 gap-2'}>
          <Text className="font-body-medium text-label-md text-text-primary">
            {saveStage === 'uploading' ? 'Enviando capa...' : 'Capa (opcional)'}
          </Text>

          {saveStage === 'uploading' && cover ? (
            <View className="gap-2">
              <View className="h-2 w-full overflow-hidden rounded-pill bg-surface-elevated">
                <View className="h-full w-2/3 rounded-pill bg-tab-active" />
              </View>
              <Text
                numberOfLines={1}
                className="font-body text-label-sm text-text-secondary"
              >
                {cover.fileName}
                {cover.fileSize
                  ? ` · ${formatFileSizePtBr(cover.fileSize)}`
                  : ''}
              </Text>
            </View>
          ) : (
            <>
              <View className="flex-row flex-wrap items-center gap-2">
                <Pressable
                  onPress={() => void handlePickCover()}
                  disabled={isBusy}
                  accessibilityRole="button"
                  accessibilityLabel={
                    previewCoverUri ? 'Trocar imagem de capa' : 'Adicionar capa'
                  }
                  testID="add-cover-button"
                  className="min-h-[44px] flex-row items-center gap-2 rounded-pill border border-border bg-surface-elevated px-4 py-2 hover:border-tab-active/50 active:opacity-80"
                >
                  <Upload
                    size={16}
                    color={colors.textPrimary}
                    strokeWidth={2}
                  />
                  <Text className="font-body-medium text-label-md text-text-primary">
                    {previewCoverUri ? 'Trocar capa' : 'Adicionar capa'}
                  </Text>
                </Pressable>

                {previewCoverUri ? (
                  <Pressable
                    onPress={() => {
                      if (cover) {
                        setCover(null);
                      } else {
                        setExternalCoverRemoved(true);
                      }
                      setFieldErrors((prev) => ({
                        ...prev,
                        capa: undefined,
                      }));
                    }}
                    disabled={isBusy}
                    accessibilityRole="button"
                    accessibilityLabel="Remover capa selecionada"
                    testID="remove-cover-button"
                    className="min-h-[44px] min-w-[44px] items-center justify-center rounded-pill border border-border bg-surface hover:border-error/60"
                  >
                    <Trash2 size={16} color={colors.error} strokeWidth={2} />
                  </Pressable>
                ) : null}
              </View>

              <Text className="font-body text-label-sm text-text-secondary">
                {cover
                  ? `${cover.fileName}${
                      cover.fileSize
                        ? ` · ${formatFileSizePtBr(cover.fileSize)}`
                        : ''
                    }`
                  : activeExternalCoverUrl
                    ? 'Capa do catálogo · toque em Trocar capa para enviar a sua'
                    : 'JPG, PNG ou WebP · até 2 MB'}
              </Text>
            </>
          )}
        </View>
      </View>

      {fieldErrors.capa ? (
        <View testID="add-cover-error" className="flex-row items-center gap-2">
          <AlertCircle size={16} color={colors.error} strokeWidth={2} />
          <Text className="flex-1 font-body-medium text-label-sm text-error">
            {fieldErrors.capa}
          </Text>
        </View>
      ) : null}
    </View>
  );

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      className="flex-1 bg-background"
    >
      {/* Cabeçalho fixo */}
      <View
        className="border-b border-border bg-surface"
        style={{ paddingTop: insets.top }}
      >
        <View
          className={`mx-auto w-full ${containerMaxWidth} flex-row items-center justify-between gap-3 px-4 py-3`}
        >
          <Pressable
            onPress={() => router.navigate('/(tabs)/biblioteca')}
            disabled={isBusy}
            accessibilityRole="button"
            accessibilityLabel="Fechar e voltar para Biblioteca"
            testID="add-close-button"
            className="min-h-[44px] min-w-[44px] items-center justify-center rounded-pill hover:bg-surface-elevated active:bg-surface-elevated"
          >
            <X size={20} color={colors.textPrimary} strokeWidth={2} />
          </Pressable>

          <Text
            accessibilityRole="header"
            className="font-headline text-headline-md text-text-primary"
          >
            Adicionar item
          </Text>

          <ThemeToggleButton compact />
        </View>
      </View>

      <ScrollView
        className="flex-1 bg-background"
        keyboardShouldPersistTaps="handled"
        contentContainerClassName={`mx-auto w-full ${containerMaxWidth} gap-5 px-4 py-4 pb-8`}
      >
        {/* Banner de erro no topo (anúncio acessível fica exclusivamente no rodapé fixo) */}
        {formError ? (
          <View
            testID="add-error-banner"
            className="flex-row items-start gap-3 rounded-card border border-error bg-error/10 px-4 py-3"
          >
            <AlertCircle size={20} color={colors.error} strokeWidth={2} />
            <Text className="flex-1 font-body-medium text-body-sm text-error">
              {formError}
            </Text>
          </View>
        ) : null}

        <View
          className={
            isWideDesktop ? 'flex-row items-start gap-6' : 'gap-5'
          }
        >
          {isWideDesktop ? (
            <View
              testID="add-desktop-cover-column"
              className="w-[260px] shrink-0 gap-3"
            >
              {coverBlock}
            </View>
          ) : null}

          <View className={isWideDesktop ? 'min-w-0 flex-1 gap-5' : 'gap-5'}>
            {/* Indicação de campos obrigatórios */}
            <View className="flex-row items-center gap-3 rounded-card border border-border bg-surface-elevated px-4 py-3">
              <Info size={16} color={colors.textSecondary} strokeWidth={2} />
              <Text className="flex-1 font-body text-body-sm text-text-secondary">
                Apenas{' '}
                <Text className="font-body-medium text-text-primary">Tipo</Text>,{' '}
                <Text className="font-body-medium text-text-primary">
                  Título
                </Text>{' '}
                e{' '}
                <Text className="font-body-medium text-text-primary">
                  Status
                </Text>{' '}
                são obrigatórios.
              </Text>
            </View>

            {!isWideDesktop ? coverBlock : null}

        {/* Seletor obrigatório de Tipo */}
        <View className="gap-2">
          <Text className="font-body-medium text-label-md text-text-primary">
            Tipo <Text className="text-error">*</Text>
          </Text>

          <View
            accessibilityRole="radiogroup"
            accessibilityLabel="Tipo do item"
            className="flex-row flex-wrap gap-2"
          >
            {ITEM_TIPOS.map((item) => {
              const selected = tipo === item.key;
              return (
                <Pressable
                  key={item.key}
                  onPress={() => handleSelectTipo(item.key)}
                  disabled={isBusy}
                  accessibilityRole="radio"
                  accessibilityLabel={item.label}
                  accessibilityState={{
                    checked: selected,
                    selected,
                    disabled: isBusy,
                  }}
                  aria-checked={selected}
                  testID={`add-tipo-${item.key}`}
                  className={`min-h-[44px] flex-row items-center gap-2 rounded-pill border px-4 py-2 ${
                    selected
                      ? `${activeChipClass} hover:opacity-90`
                      : 'border-border bg-surface hover:border-tab-active/50'
                  }`}
                >
                  <MediaTypeIcon
                    tipo={item.key}
                    size={16}
                    color={
                      selected
                        ? isDark
                          ? brand.navy
                          : colors.surface
                        : colors.textSecondary
                    }
                  />
                  <Text
                    className={`font-body-medium text-label-md ${
                      selected ? activeChipTextClass : 'text-text-primary'
                    }`}
                  >
                    {item.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        {/* Busca no catálogo automático (fallback manual sempre disponível) */}
        <CatalogSearchPanel
          tipo={tipo}
          selectedItem={selectedCatalogItem}
          disabled={isBusy}
          onSelectItem={handleSelectCatalogItem}
          onClearSelection={handleClearCatalogSelection}
        />

        {/* Campo obrigatório Título */}
        <View className="gap-2">
          <Text className="font-body-medium text-label-md text-text-primary">
            Título <Text className="text-error">*</Text>
          </Text>
          <TextInput
            ref={titleInputRef}
            value={titulo}
            onChangeText={(text) => {
              setTitulo(text);
              if (fieldErrors.titulo) {
                setFieldErrors((prev) => ({ ...prev, titulo: undefined }));
              }
            }}
            placeholder="Ex.: Duna, Ruptura, Hollow Knight..."
            placeholderTextColor={colors.textSecondary}
            editable={!isBusy}
            onSubmitEditing={() => void handleSubmit()}
            accessibilityLabel="Título"
            aria-invalid={Boolean(fieldErrors.titulo)}
            testID="add-titulo-input"
            className={`min-h-[44px] w-full rounded-card bg-surface px-4 py-3 font-body text-body-md text-text-primary ${
              fieldErrors.titulo
                ? 'border-2 border-error'
                : 'border border-border'
            }`}
          />
          {fieldErrors.titulo ? (
            <View
              testID="add-titulo-error"
              className="flex-row items-center gap-2"
            >
              <AlertCircle size={16} color={colors.error} strokeWidth={2} />
              <Text className="flex-1 font-body-medium text-body-sm text-error">
                {fieldErrors.titulo}
              </Text>
            </View>
          ) : null}
        </View>

        {/* Seletor obrigatório de Status (sempre ícone + nome) */}
        <View className="gap-2">
          <Text className="font-body-medium text-label-md text-text-primary">
            Status <Text className="text-error">*</Text>
          </Text>

          <View
            accessibilityRole="radiogroup"
            accessibilityLabel="Status da jornada"
            className="flex-row flex-wrap gap-2"
          >
            {STATUS_LIST.map((st) => {
              const selected = status === st.key;
              return (
                <Pressable
                  key={st.key}
                  onPress={() => setStatus(st.key)}
                  disabled={isBusy}
                  accessibilityRole="radio"
                  accessibilityLabel={st.label}
                  accessibilityState={{
                    checked: selected,
                    selected,
                    disabled: isBusy,
                  }}
                  aria-checked={selected}
                  testID={`add-status-${st.key}`}
                  className={`min-h-[44px] flex-row items-center gap-2 rounded-pill px-4 py-2 ${
                    st.bgClassName
                  } ${selected ? 'border-2 border-text-primary' : 'opacity-85'}`}
                >
                  <StatusIcon name={st.iconName} size={16} color={st.textColor} />
                  <Text
                    className={`font-body-medium text-label-md ${st.textClassName}`}
                  >
                    {st.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        {/* Cartão recolhível Mais detalhes (opcional) */}
        <View className="overflow-hidden rounded-card border border-border bg-surface">
          <Pressable
            onPress={() => setDetailsOpen((prev) => !prev)}
            disabled={isBusy}
            accessibilityRole="button"
            accessibilityLabel="Mais detalhes opcionais"
            accessibilityState={{ expanded: detailsOpen, disabled: isBusy }}
            aria-expanded={detailsOpen}
            testID="add-details-toggle"
            className="min-h-[44px] flex-row items-center justify-between gap-3 px-4 py-3 active:bg-surface-elevated"
          >
            <View className="flex-1 gap-1">
              <Text className="font-headline-semibold text-title-md text-text-primary">
                Mais detalhes (opcional)
              </Text>
              <Text className="font-body text-label-sm text-text-secondary">
                Total e unidade, data de início, nota (0,5 a 5) e privacidade
              </Text>
            </View>
            <View
              style={{
                transform: [{ rotate: detailsOpen ? '180deg' : '0deg' }],
              }}
            >
              <ChevronDown
                size={20}
                color={colors.textSecondary}
                strokeWidth={2}
              />
            </View>
          </Pressable>

          {detailsOpen ? (
            <View
              testID="add-details-panel"
              className="gap-4 border-t border-border px-4 pb-4 pt-4"
            >
              {/* Total e Unidade compatível com Tipo */}
              {tipo === 'filme' ? (
                <View className="rounded-card border border-border bg-background px-4 py-3">
                  <Text className="font-body text-body-sm text-text-secondary">
                    Filmes usam marcação simples (visto) e não precisam de total
                    numérico.
                  </Text>
                </View>
              ) : (
                <View className="gap-3">
                  <View className="flex-row gap-3">
                    <View className="flex-1 gap-2">
                      <Text className="font-body-medium text-label-sm text-text-secondary">
                        Total
                      </Text>
                      <TextInput
                        value={totalText}
                        onChangeText={(text) => {
                          setTotalText(text);
                          if (fieldErrors.totalText) {
                            setFieldErrors((prev) => ({
                              ...prev,
                              totalText: undefined,
                            }));
                          }
                        }}
                        placeholder={UNIDADE_LABELS[displayedUnit].placeholder}
                        placeholderTextColor={colors.textSecondary}
                        keyboardType="numeric"
                        editable={!isBusy}
                        accessibilityLabel="Total"
                        aria-invalid={Boolean(fieldErrors.totalText)}
                        testID="add-total-input"
                        className={`min-h-[44px] w-full rounded-card bg-background px-3 py-2 font-body text-body-md text-text-primary ${
                          fieldErrors.totalText
                            ? 'border-2 border-error'
                            : 'border border-border'
                        }`}
                      />
                    </View>

                    <View className="flex-1 gap-2">
                      <Text className="font-body-medium text-label-sm text-text-secondary">
                        Unidade
                      </Text>
                      <View className="flex-row flex-wrap gap-2">
                        {allowedUnits.map((u) => {
                          const selected = displayedUnit === u;
                          return (
                            <Pressable
                              key={u}
                              onPress={() => setSelectedUnidade(u)}
                              disabled={isBusy}
                              accessibilityRole="button"
                              accessibilityState={{ selected, disabled: isBusy }}
                              aria-pressed={selected}
                              testID={`add-unidade-${u}`}
                              className={`min-h-[44px] flex-1 items-center justify-center rounded-pill border px-3 py-2 ${
                                selected
                                  ? activeChipClass
                                  : 'border-border bg-background'
                              }`}
                            >
                              <Text
                                className={`font-body-medium text-label-sm ${
                                  selected
                                    ? activeChipTextClass
                                    : 'text-text-primary'
                                }`}
                              >
                                {UNIDADE_LABELS[u].label}
                              </Text>
                            </Pressable>
                          );
                        })}
                      </View>
                    </View>
                  </View>

                  {fieldErrors.totalText ? (
                    <Text
                      testID="add-total-error"
                      className="font-body-medium text-label-sm text-error"
                    >
                      {fieldErrors.totalText}
                    </Text>
                  ) : null}
                </View>
              )}

              {/* Metadados ricos (autor / diretor / produtor e duração) */}
              {creatorMeta || showDurationField ? (
                <View className="gap-3">
                  {creatorMeta ? (
                    <View className="gap-2">
                      <Text className="font-body-medium text-label-sm text-text-secondary">
                        {creatorMeta.label}
                      </Text>
                      <TextInput
                        value={criadorTexto}
                        onChangeText={(text) => {
                          setCriadorTexto(text);
                          if (fieldErrors.criadorTexto) {
                            setFieldErrors((prev) => ({
                              ...prev,
                              criadorTexto: undefined,
                            }));
                          }
                        }}
                        placeholder={creatorMeta.placeholder}
                        placeholderTextColor={colors.textSecondary}
                        editable={!isBusy}
                        maxLength={160}
                        accessibilityLabel={creatorMeta.label}
                        aria-invalid={Boolean(fieldErrors.criadorTexto)}
                        testID="add-criador-input"
                        className={`min-h-[44px] w-full rounded-card bg-background px-3 py-2 font-body text-body-md text-text-primary ${
                          fieldErrors.criadorTexto
                            ? 'border-2 border-error'
                            : 'border border-border'
                        }`}
                      />
                      {fieldErrors.criadorTexto ? (
                        <Text
                          testID="add-criador-error"
                          className="font-body-medium text-label-sm text-error"
                        >
                          {fieldErrors.criadorTexto}
                        </Text>
                      ) : null}
                    </View>
                  ) : null}

                  {showDurationField ? (
                    <View className="gap-2">
                      <Text className="font-body-medium text-label-sm text-text-secondary">
                        {tipo === 'serie'
                          ? 'Duração média por episódio (min)'
                          : 'Duração (minutos)'}
                      </Text>
                      <TextInput
                        value={duracaoMinutosText}
                        onChangeText={(text) => {
                          setDuracaoMinutosText(text.replace(/[^0-9]/g, ''));
                          if (fieldErrors.duracaoMinutosText) {
                            setFieldErrors((prev) => ({
                              ...prev,
                              duracaoMinutosText: undefined,
                            }));
                          }
                        }}
                        placeholder={tipo === 'serie' ? 'Ex.: 50' : 'Ex.: 155'}
                        placeholderTextColor={colors.textSecondary}
                        keyboardType="number-pad"
                        maxLength={5}
                        editable={!isBusy}
                        accessibilityLabel={
                          tipo === 'serie'
                            ? 'Duração média por episódio em minutos'
                            : 'Duração em minutos'
                        }
                        aria-invalid={Boolean(fieldErrors.duracaoMinutosText)}
                        testID="add-duracao-input"
                        className={`min-h-[44px] w-full rounded-card bg-background px-3 py-2 font-body text-body-md text-text-primary ${
                          fieldErrors.duracaoMinutosText
                            ? 'border-2 border-error'
                            : 'border border-border'
                        }`}
                      />
                      {duracaoMinutosText.trim().length > 0 &&
                      /^\d+$/.test(duracaoMinutosText.trim()) &&
                      Number(duracaoMinutosText.trim()) > 0 &&
                      Number(duracaoMinutosText.trim()) <= ITEM_DURATION_MAX_MINUTES ? (
                        <Text className="font-body text-label-sm text-text-secondary">
                          Exibição:{' '}
                          {formatDurationMinutesPtBr(
                            Number(duracaoMinutosText.trim()),
                            tipo
                          )}
                        </Text>
                      ) : null}
                      {fieldErrors.duracaoMinutosText ? (
                        <Text
                          testID="add-duracao-error"
                          className="font-body-medium text-label-sm text-error"
                        >
                          {fieldErrors.duracaoMinutosText}
                        </Text>
                      ) : null}
                    </View>
                  ) : null}
                </View>
              ) : null}

              {/* Data de início com precisão */}
              <View className="gap-2">
                <Text className="font-body-medium text-label-sm text-text-secondary">
                  Data de início (precisão)
                </Text>

                <View
                  accessibilityRole="radiogroup"
                  accessibilityLabel="Precisão da data de início"
                  className="flex-row gap-1 rounded-pill border border-border bg-surface-elevated p-1"
                >
                  {DATA_PRECISAO_OPTIONS.map((opt) => {
                    const selected = inicioPrecisao === opt.key;
                    return (
                      <Pressable
                        key={opt.key}
                        onPress={() => {
                          setInicioPrecisao(opt.key);
                          if (fieldErrors.inicioData) {
                            setFieldErrors((prev) => ({
                              ...prev,
                              inicioData: undefined,
                            }));
                          }
                        }}
                        disabled={isBusy}
                        accessibilityRole="radio"
                        accessibilityLabel={opt.label}
                        accessibilityState={{
                          checked: selected,
                          selected,
                          disabled: isBusy,
                        }}
                        aria-checked={selected}
                        testID={`add-precisao-${opt.key}`}
                        className={`min-h-[44px] flex-1 items-center justify-center rounded-pill px-2 ${
                          selected
                            ? 'border border-border bg-surface'
                            : ''
                        }`}
                      >
                        <Text
                          className={`font-body-medium text-label-sm ${
                            selected
                              ? 'text-text-primary'
                              : 'text-text-secondary'
                          }`}
                        >
                          {opt.label}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>

                {inicioPrecisao !== 'desconhecida' ? (
                  <View className="flex-row gap-2">
                    {inicioPrecisao === 'dia' ? (
                      <View className="flex-1 gap-1">
                        <Text className="font-body text-label-sm text-text-secondary">
                          Dia
                        </Text>
                        <TextInput
                          value={inicioDia}
                          onChangeText={(text) => {
                            setInicioDia(text.replace(/[^0-9]/g, '').slice(0, 2));
                            if (fieldErrors.inicioData) {
                              setFieldErrors((prev) => ({
                                ...prev,
                                inicioData: undefined,
                              }));
                            }
                          }}
                          placeholder="DD"
                          placeholderTextColor={colors.textSecondary}
                          keyboardType="number-pad"
                          editable={!isBusy}
                          accessibilityLabel="Dia de início"
                          testID="add-inicio-dia-input"
                          className="min-h-[44px] rounded-card border border-border bg-background px-3 py-2 font-body text-body-md text-text-primary"
                        />
                      </View>
                    ) : null}

                    {inicioPrecisao === 'dia' || inicioPrecisao === 'mes' ? (
                      <View className="flex-1 gap-1">
                        <Text className="font-body text-label-sm text-text-secondary">
                          Mês
                        </Text>
                        <TextInput
                          value={inicioMes}
                          onChangeText={(text) => {
                            setInicioMes(text.replace(/[^0-9]/g, '').slice(0, 2));
                            if (fieldErrors.inicioData) {
                              setFieldErrors((prev) => ({
                                ...prev,
                                inicioData: undefined,
                              }));
                            }
                          }}
                          placeholder="MM"
                          placeholderTextColor={colors.textSecondary}
                          keyboardType="number-pad"
                          editable={!isBusy}
                          accessibilityLabel="Mês de início"
                          testID="add-inicio-mes-input"
                          className="min-h-[44px] rounded-card border border-border bg-background px-3 py-2 font-body text-body-md text-text-primary"
                        />
                      </View>
                    ) : null}

                    <View className="flex-1 gap-1">
                      <Text className="font-body text-label-sm text-text-secondary">
                        Ano
                      </Text>
                      <TextInput
                        value={inicioAno}
                        onChangeText={(text) => {
                          setInicioAno(text.replace(/[^0-9]/g, '').slice(0, 4));
                          if (fieldErrors.inicioData) {
                            setFieldErrors((prev) => ({
                              ...prev,
                              inicioData: undefined,
                            }));
                          }
                        }}
                        placeholder="AAAA"
                        placeholderTextColor={colors.textSecondary}
                        keyboardType="number-pad"
                        editable={!isBusy}
                        accessibilityLabel="Ano de início"
                        testID="add-inicio-ano-input"
                        className="min-h-[44px] rounded-card border border-border bg-background px-3 py-2 font-body text-body-md text-text-primary"
                      />
                    </View>
                  </View>
                ) : null}

                {fieldErrors.inicioData ? (
                  <Text
                    testID="add-inicio-data-error"
                    className="font-body-medium text-label-sm text-error"
                  >
                    {fieldErrors.inicioData}
                  </Text>
                ) : null}
              </View>

              {/* Nota opcional 0,5 a 5 */}
              <RatingSelector
                value={nota}
                onChange={setNota}
                disabled={isBusy}
              />

              {/* Switch Privacidade da jornada */}
              <View className="flex-row items-center justify-between gap-3 border-t border-border pt-3">
                <View className="flex-1 flex-row items-center gap-2">
                  <Lock size={16} color={colors.textSecondary} strokeWidth={2} />
                  <Text className="flex-1 font-body text-label-md text-text-primary">
                    Manter jornada privada
                  </Text>
                </View>

                <Pressable
                  onPress={() => setPrivado((prev) => !prev)}
                  disabled={isBusy}
                  accessibilityRole="switch"
                  accessibilityLabel="Manter jornada privada"
                  accessibilityState={{ checked: privado, disabled: isBusy }}
                  aria-checked={privado}
                  testID="add-privado-switch"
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
                            : 'bg-surface'
                          : 'bg-text-secondary'
                      }`}
                    />
                  </View>
                </Pressable>
              </View>
            </View>
          ) : null}
            </View>
          </View>
        </View>
      </ScrollView>

      {/* Rodapé fixo com botão Salvar item */}
      <View className="border-t border-border bg-surface px-4 py-3">
        <View className={`mx-auto w-full ${containerMaxWidth} gap-2`}>
          {formError ? (
            <Text
              accessibilityRole="alert"
              testID="add-footer-error"
              className="text-center font-body-medium text-label-sm text-error"
            >
              {formError}
            </Text>
          ) : Object.values(fieldErrors).some(Boolean) ? (
            <Text
              accessibilityRole="alert"
              testID="add-footer-error"
              className="text-center font-body-medium text-label-sm text-error"
            >
              Revise os campos destacados acima.
            </Text>
          ) : null}
          <Pressable
            onPress={() => void handleSubmit()}
            disabled={isBusy}
            accessibilityRole="button"
            accessibilityLabel={
              saveStage === 'uploading'
                ? 'Enviando capa'
                : saveStage === 'saving'
                  ? 'Salvando item'
                  : 'Salvar item'
            }
            accessibilityState={{ disabled: isBusy, busy: isBusy }}
            aria-busy={isBusy}
            testID="add-submit-button"
            className={`min-h-[44px] w-full flex-row items-center justify-center gap-2 rounded-pill bg-brand-amber px-6 py-3 ${
              isBusy ? 'opacity-75' : 'hover:opacity-90 active:opacity-85'
            }`}
          >
            {isBusy ? (
              <ActivityIndicator size="small" color={brand.navy} />
            ) : null}
            <Text className="font-headline-semibold text-title-md text-brand-navy">
              {saveStage === 'uploading'
                ? 'Enviando capa...'
                : saveStage === 'saving'
                  ? 'Salvando...'
                  : 'Salvar item'}
            </Text>
          </Pressable>
        </View>
      </View>
    </KeyboardAvoidingView>
  );
}
