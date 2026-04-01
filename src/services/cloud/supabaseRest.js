import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from 'expo-constants';

const CLOUD_SESSION_KEY = 'CG_SUPABASE_SESSION_V2';
const DOC_TYPES = ['categories', 'transactions', 'budgets', 'goals', 'recurring'];

function cleanUrl(value) {
  return String(value || '').trim().replace(/\/+$/, '');
}

function getExpoExtra() {
  return Constants?.expoConfig?.extra || Constants?.manifest2?.extra || Constants?.manifest?.extra || {};
}

export function getCloudConfig() {
  const extra = getExpoExtra();
  const url = cleanUrl(
    process.env.EXPO_PUBLIC_SUPABASE_URL || extra.supabaseUrl || extra.EXPO_PUBLIC_SUPABASE_URL
  );
  const anonKey = String(
    process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ||
      process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
      extra.supabaseAnonKey ||
      extra.supabasePublishableKey ||
      extra.EXPO_PUBLIC_SUPABASE_ANON_KEY ||
      extra.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
      ''
  ).trim();

  return { url, anonKey };
}

export function isCloudConfigured() {
  const { url, anonKey } = getCloudConfig();
  return Boolean(url && anonKey);
}

async function cloudRequest(path, { method = 'GET', body, accessToken, headers = {} } = {}) {
  const { url, anonKey } = getCloudConfig();
  if (!url || !anonKey) {
    throw new Error('La nube no está configurada. Agrega EXPO_PUBLIC_SUPABASE_URL y EXPO_PUBLIC_SUPABASE_ANON_KEY.');
  }

  const finalHeaders = {
    apikey: anonKey,
    Authorization: `Bearer ${accessToken || anonKey}`,
    ...headers,
  };

  const hasBody = body !== undefined;
  if (hasBody && !finalHeaders['Content-Type']) {
    finalHeaders['Content-Type'] = 'application/json';
  }

  const response = await fetch(`${url}${path}`, {
    method,
    headers: finalHeaders,
    body: hasBody ? JSON.stringify(body) : undefined,
  });

  const raw = await response.text();
  let data = null;
  try {
    data = raw ? JSON.parse(raw) : null;
  } catch {
    data = raw || null;
  }

  if (!response.ok) {
    const message = data?.msg || data?.message || data?.error_description || data?.error || 'Error de sincronización en nube.';
    throw new Error(message);
  }

  return data;
}

function mapSessionPayload(payload) {
  if (!payload) return null;
  const expiresAt = payload.expires_at || (payload.expires_in ? Math.floor(Date.now() / 1000) + Number(payload.expires_in) : null);
  return {
    accessToken: payload.access_token || payload.accessToken || null,
    refreshToken: payload.refresh_token || payload.refreshToken || null,
    expiresAt,
    user: payload.user
      ? {
          id: payload.user.id,
          email: payload.user.email,
          fullName: payload.user.user_metadata?.full_name || payload.user.user_metadata?.name || '',
        }
      : payload.user || null,
  };
}

export async function persistCloudSession(session) {
  await AsyncStorage.setItem(CLOUD_SESSION_KEY, JSON.stringify(session || null));
}

export async function clearCloudSession() {
  await AsyncStorage.removeItem(CLOUD_SESSION_KEY);
}

export async function getPersistedCloudSession() {
  const raw = await AsyncStorage.getItem(CLOUD_SESSION_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

export async function registerCloudUser({ email, password, fullName }) {
  const payload = await cloudRequest('/auth/v1/signup', {
    method: 'POST',
    body: {
      email,
      password,
      data: {
        full_name: fullName,
      },
    },
  });

  const session = mapSessionPayload(payload.session || payload);
  if (session?.accessToken) {
    await persistCloudSession(session);
  }

  return {
    session,
    user: payload.user || session?.user || null,
  };
}

export async function loginCloudUser({ email, password }) {
  const payload = await cloudRequest('/auth/v1/token?grant_type=password', {
    method: 'POST',
    body: { email, password },
  });

  const session = mapSessionPayload(payload);
  if (session?.accessToken) {
    await persistCloudSession(session);
  }

  return session;
}

export async function refreshCloudSession(refreshToken) {
  if (!refreshToken) return null;
  const payload = await cloudRequest('/auth/v1/token?grant_type=refresh_token', {
    method: 'POST',
    body: { refresh_token: refreshToken },
  });
  const session = mapSessionPayload(payload);
  if (session?.accessToken) {
    await persistCloudSession(session);
  }
  return session;
}

export async function getActiveCloudSession() {
  const saved = await getPersistedCloudSession();
  if (!saved?.accessToken) return null;

  if (saved.expiresAt && Number(saved.expiresAt) - 30 <= Math.floor(Date.now() / 1000)) {
    try {
      return await refreshCloudSession(saved.refreshToken);
    } catch {
      await clearCloudSession();
      return null;
    }
  }

  return saved;
}

export async function logoutCloudUser() {
  const session = await getPersistedCloudSession();
  try {
    if (session?.accessToken) {
      await cloudRequest('/auth/v1/logout', { method: 'POST', accessToken: session.accessToken });
    }
  } catch {
    // ignora si el logout remoto falla; limpiamos la sesión local de todos modos
  }
  await clearCloudSession();
}

export async function upsertCloudProfile(profile, accessToken) {
  return cloudRequest('/rest/v1/profiles?on_conflict=id', {
    method: 'POST',
    accessToken,
    headers: {
      Prefer: 'resolution=merge-duplicates,return=representation',
      'Content-Type': 'application/json',
    },
    body: [profile],
  });
}

export async function fetchCloudProfile(userId, accessToken) {
  const result = await cloudRequest(`/rest/v1/profiles?select=*&id=eq.${encodeURIComponent(userId)}&limit=1`, {
    accessToken,
  });
  return Array.isArray(result) ? result[0] || null : null;
}

export async function upsertCloudDocument({ ownerId, docType, payload, updatedAt }, accessToken) {
  return cloudRequest('/rest/v1/app_documents?on_conflict=owner_id,doc_type', {
    method: 'POST',
    accessToken,
    headers: {
      Prefer: 'resolution=merge-duplicates,return=representation',
      'Content-Type': 'application/json',
    },
    body: [
      {
        owner_id: ownerId,
        doc_type: docType,
        payload,
        updated_at: updatedAt,
      },
    ],
  });
}

export async function fetchCloudDocuments(ownerId, accessToken) {
  const result = await cloudRequest(`/rest/v1/app_documents?select=doc_type,payload,updated_at&owner_id=eq.${encodeURIComponent(ownerId)}`, {
    accessToken,
  });

  if (!Array.isArray(result)) return [];
  return result.filter((item) => DOC_TYPES.includes(item.doc_type));
}

export async function pushCollectionsToCloud({ ownerId, accessToken, collections }) {
  const now = new Date().toISOString();
  for (const [docType, payload] of Object.entries(collections || {})) {
    if (!DOC_TYPES.includes(docType)) continue;
    await upsertCloudDocument({ ownerId, docType, payload, updatedAt: now }, accessToken);
  }
  return now;
}
