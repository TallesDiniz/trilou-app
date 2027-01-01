import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';
import { z } from 'zod';

export const ANNUAL_GOAL_MIN = 1;
export const ANNUAL_GOAL_MAX = 365;

export const annualGoalSchema = z
  .string()
  .trim()
  .min(1, 'Informe quantas obras deseja concluir no ano.')
  .refine((val) => /^\d+$/.test(val), 'Informe apenas números inteiros.')
  .transform((val) => Number(val))
  .pipe(
    z
      .number()
      .int()
      .min(ANNUAL_GOAL_MIN, `A meta anual deve ser de pelo menos ${ANNUAL_GOAL_MIN} obra.`)
      .max(ANNUAL_GOAL_MAX, `A meta anual pode ir até ${ANNUAL_GOAL_MAX} obras.`)
  );

function buildGoalKey(userId: string, year: number): string {
  return `trilou:annual-goal:${userId}:${year}`;
}

function buildOnboardingKey(userId: string): string {
  return `trilou:onboarding-dismissed:${userId}`;
}

async function readStorageValue(key: string): Promise<string | null> {
  try {
    if (Platform.OS === 'web') {
      if (typeof window === 'undefined' || !window.localStorage) return null;
      return window.localStorage.getItem(key);
    }
    return await AsyncStorage.getItem(key);
  } catch {
    return null;
  }
}

async function writeStorageValue(key: string, value: string): Promise<void> {
  try {
    if (Platform.OS === 'web') {
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.setItem(key, value);
      }
      return;
    }
    await AsyncStorage.setItem(key, value);
  } catch {
    // Falha silenciosa em armazenamento local indisponível
  }
}

async function removeStorageValue(key: string): Promise<void> {
  try {
    if (Platform.OS === 'web') {
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.removeItem(key);
      }
      return;
    }
    await AsyncStorage.removeItem(key);
  } catch {
    // Falha silenciosa em armazenamento local indisponível
  }
}

export async function loadAnnualGoal(
  userId: string,
  year: number
): Promise<number | null> {
  const raw = await readStorageValue(buildGoalKey(userId, year));
  if (!raw) return null;
  const parsed = annualGoalSchema.safeParse(raw);
  return parsed.success ? parsed.data : null;
}

export async function saveAnnualGoal(
  userId: string,
  year: number,
  target: number
): Promise<void> {
  await writeStorageValue(buildGoalKey(userId, year), String(target));
}

export async function clearAnnualGoal(
  userId: string,
  year: number
): Promise<void> {
  await removeStorageValue(buildGoalKey(userId, year));
}

export async function loadOnboardingDismissed(
  userId: string
): Promise<boolean> {
  const raw = await readStorageValue(buildOnboardingKey(userId));
  return raw === '1';
}

export async function dismissOnboarding(userId: string): Promise<void> {
  await writeStorageValue(buildOnboardingKey(userId), '1');
}
