import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { Platform } from 'react-native';

import type { Database } from './database.types';

export type TrilouSupabaseClient = SupabaseClient<Database>;

const webSafeStorage = {
  getItem: (key: string): Promise<string | null> => {
    if (typeof window === 'undefined') {
      return Promise.resolve(null);
    }
    try {
      return Promise.resolve(window.localStorage.getItem(key));
    } catch {
      return Promise.resolve(null);
    }
  },
  setItem: (key: string, value: string): Promise<void> => {
    if (typeof window === 'undefined') {
      return Promise.resolve();
    }
    try {
      window.localStorage.setItem(key, value);
    } catch {
      // Ignora erro de storage em contextos restritos do navegador
    }
    return Promise.resolve();
  },
  removeItem: (key: string): Promise<void> => {
    if (typeof window === 'undefined') {
      return Promise.resolve();
    }
    try {
      window.localStorage.removeItem(key);
    } catch {
      // Ignora erro de storage em contextos restritos do navegador
    }
    return Promise.resolve();
  },
};

function getSupabaseEnv(): { url: string; anonKey: string } | null {
  const url = process.env.EXPO_PUBLIC_SUPABASE_URL?.trim();
  const anonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY?.trim();
  if (!url || !anonKey) {
    return null;
  }
  return { url, anonKey };
}

export function isSupabaseConfigured(): boolean {
  return getSupabaseEnv() !== null;
}

let cachedClient: TrilouSupabaseClient | null = null;

export function getSupabaseClient(): TrilouSupabaseClient | null {
  if (cachedClient) {
    return cachedClient;
  }

  const env = getSupabaseEnv();
  if (!env) {
    return null;
  }

  const isWeb = Platform.OS === 'web';
  const hasBrowserWindow = typeof window !== 'undefined';

  cachedClient = createClient<Database>(env.url, env.anonKey, {
    auth: {
      storage: isWeb ? webSafeStorage : AsyncStorage,
      flowType: 'pkce',
      autoRefreshToken: !isWeb || hasBrowserWindow,
      persistSession: !isWeb || hasBrowserWindow,
      detectSessionInUrl: isWeb && hasBrowserWindow,
    },
  });

  return cachedClient;
}
