import React, { useEffect } from 'react';
import { Platform, Pressable, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, {
  Easing,
  cancelAnimation,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react-native';

import { useAppReducedMotion } from '@/lib/motion';
import { useResponsiveLayout } from '@/lib/responsive';
import { useTheme } from '@/lib/theme';
import { BRAND_COLORS } from '@/lib/theme-tokens';
import { useToast, type ToastItem } from '@/lib/toast';

const TOAST_EASE_OUT = Easing.bezier(0.23, 1, 0.32, 1);

interface ToastPillProps {
  readonly toast: ToastItem;
  readonly onDismiss: () => void;
}

function ToastPill({ toast, onDismiss }: ToastPillProps) {
  const { isDark } = useTheme();
  const reducedMotion = useAppReducedMotion();
  const opacity = useSharedValue(reducedMotion ? 1 : 0);
  const translateY = useSharedValue(reducedMotion ? 0 : 18);
  const scale = useSharedValue(reducedMotion ? 1 : 0.96);

  useEffect(() => {
    if (reducedMotion) {
      cancelAnimation(opacity);
      cancelAnimation(translateY);
      cancelAnimation(scale);
      opacity.set(1);
      translateY.set(0);
      scale.set(1);
      return;
    }

    opacity.set(0);
    translateY.set(18);
    scale.set(0.96);

    opacity.set(
      withTiming(1, { duration: 220, easing: TOAST_EASE_OUT })
    );
    translateY.set(
      withTiming(0, { duration: 240, easing: TOAST_EASE_OUT })
    );
    scale.set(
      withTiming(1, { duration: 240, easing: TOAST_EASE_OUT })
    );

    return () => {
      cancelAnimation(opacity);
      cancelAnimation(translateY);
      cancelAnimation(scale);
    };
  }, [opacity, reducedMotion, scale, toast.id, translateY]);

  const animatedStyle = useAnimatedStyle(() => ({
    opacity: opacity.get(),
    transform: [{ translateY: translateY.get() }, { scale: scale.get() }],
  }));

  const iconColor =
    toast.variant === 'error'
      ? '#F97066'
      : toast.variant === 'info'
        ? BRAND_COLORS.amber
        : '#5CE0A8';

  const accentBorderClass =
    toast.variant === 'error'
      ? 'border-error/60'
      : toast.variant === 'info'
        ? 'border-brand-amber/50'
        : isDark
          ? 'border-status-done/60'
          : 'border-brand-amber/35';

  return (
    <Animated.View style={[animatedStyle, { width: '100%' }]}>
      <View
        testID="app-toast"
        className={`flex-row items-center gap-3 rounded-card border px-4 py-3 ${accentBorderClass} ${
          isDark ? 'bg-surface-elevated' : 'bg-brand-navy'
        }`}
        style={
          Platform.OS === 'web'
            ? ({
                boxShadow:
                  '0 14px 34px rgba(12, 19, 36, 0.32), 0 2px 8px rgba(12, 19, 36, 0.18)',
              } as never)
            : {
                shadowColor: '#0C1324',
                shadowOpacity: 0.28,
                shadowRadius: 14,
                shadowOffset: { width: 0, height: 8 },
                elevation: 8,
              }
        }
      >
        <View
          className="h-7 w-7 shrink-0 items-center justify-center rounded-pill"
          style={{
            backgroundColor:
              toast.variant === 'error'
                ? 'rgba(249, 112, 102, 0.16)'
                : toast.variant === 'info'
                  ? 'rgba(242, 181, 58, 0.18)'
                  : 'rgba(47, 125, 91, 0.28)',
          }}
        >
          {toast.variant === 'error' ? (
            <AlertCircle size={17} color={iconColor} strokeWidth={2.2} />
          ) : toast.variant === 'info' ? (
            <Info size={17} color={iconColor} strokeWidth={2.2} />
          ) : (
            <CheckCircle2 size={17} color={iconColor} strokeWidth={2.2} />
          )}
        </View>

        <Text
          testID="app-toast-message"
          className="min-w-0 flex-1 font-body-medium text-body-sm text-status-on-dark"
        >
          {toast.message}
        </Text>

        <Pressable
          onPress={onDismiss}
          accessibilityRole="button"
          accessibilityLabel="Fechar aviso"
          testID="app-toast-dismiss"
          className="min-h-[44px] min-w-[44px] items-center justify-center rounded-pill hover:bg-white/10 active:bg-white/15"
        >
          <X size={16} color="#F7F5F0" strokeWidth={2.2} />
        </Pressable>
      </View>
    </Animated.View>
  );
}

/**
 * Viewport global de toasts flutuantes (bottom-center acima da tab bar no mobile;
 * bottom-right no desktop). Mantém a live region sempre montada no DOM conforme
 * a skill `live-region-controller`.
 */
export function ToastViewport() {
  const { activeToast, liveAnnouncement, dismissToast } = useToast();
  const { isDesktop } = useResponsiveLayout();
  const insets = useSafeAreaInsets();

  const bottomOffset = isDesktop
    ? 24 + insets.bottom
    : 84 + insets.bottom;

  return (
    <View
      pointerEvents="box-none"
      className={
        isDesktop
          ? 'absolute bottom-0 right-6 z-50 w-full max-w-sm'
          : 'absolute inset-x-4 bottom-0 z-50 items-center'
      }
      style={{ paddingBottom: bottomOffset }}
    >
      {/* Live region sempre presente no DOM para leitores de tela */}
      <View
        accessible={false}
        accessibilityLiveRegion="polite"
        aria-live="polite"
        aria-atomic="true"
        testID="app-toast-live-region"
        style={{
          position: 'absolute',
          width: 1,
          height: 1,
          overflow: 'hidden',
          opacity: 0,
        }}
      >
        <Text>{liveAnnouncement}</Text>
      </View>

      {activeToast ? (
        <View
          pointerEvents="box-none"
          className={isDesktop ? 'w-full' : 'w-full max-w-md'}
        >
          <ToastPill
            key={activeToast.id}
            toast={activeToast}
            onDismiss={dismissToast}
          />
        </View>
      ) : null}
    </View>
  );
}
