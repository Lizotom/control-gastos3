import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Crypto from 'expo-crypto';
import {
  clearCloudSession,
  fetchCloudProfile,
  getActiveCloudSession,
  isCloudConfigured,
  loginCloudUser,
  logoutCloudUser,
  registerCloudUser,
  upsertCloudProfile,
} from '../services/cloud/supabaseRest';

const USERS_KEY = 'CG_USERS_V2';
const SESSION_KEY = 'CG_SESSION_V2';

function safeParse(raw, fallback) {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

function normalizeEmail(email) {
  return String(email || '').trim().toLowerCase();
}

async function sha256(text) {
  return Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, String(text || ''));
}

export async function getUsers() {
  const raw = await AsyncStorage.getItem(USERS_KEY);
  return safeParse(raw, []);
}

export async function saveUsers(users) {
  await AsyncStorage.setItem(USERS_KEY, JSON.stringify(users || []));
}

export async function getUserByEmail(email) {
  const normalized = normalizeEmail(email);
  if (!normalized) return null;
  const users = await getUsers();
  return users.find((u) => u.email === normalized) || null;
}

async function upsertLocalUser(userPatch) {
  const users = await getUsers();
  const normalized = normalizeEmail(userPatch.email);
  const idx = users.findIndex((item) => item.email === normalized);
  const nextUser = {
    id: userPatch.id || Date.now().toString(),
    name: String(userPatch.name || '').trim(),
    email: normalized,
    passwordHash: userPatch.passwordHash || null,
    consentAccepted: Boolean(userPatch.consentAccepted),
    consentAcceptedAt: userPatch.consentAcceptedAt || null,
    createdAt: userPatch.createdAt || new Date().toISOString(),
    cloudUserId: userPatch.cloudUserId || null,
    cloudEnabled: Boolean(userPatch.cloudEnabled),
    cloudPendingConfirmation: Boolean(userPatch.cloudPendingConfirmation),
  };

  if (idx >= 0) {
    users[idx] = {
      ...users[idx],
      ...nextUser,
      id: users[idx].id || nextUser.id,
      createdAt: users[idx].createdAt || nextUser.createdAt,
    };
  } else {
    users.push(nextUser);
  }

  await saveUsers(users);
  return idx >= 0 ? users[idx] : nextUser;
}

async function setLocalSession(session) {
  await AsyncStorage.setItem(SESSION_KEY, JSON.stringify(session));
}

export async function registerUser({ name, email, password }) {
  const normalized = normalizeEmail(email);
  if (!normalized) throw new Error('Correo requerido.');
  if (!String(name || '').trim()) throw new Error('Nombre requerido.');
  if (!String(password || '')) throw new Error('Contraseña requerida.');

  const existingUser = await getUserByEmail(normalized);
  if (existingUser) throw new Error('Este correo ya está registrado.');

  const passwordHash = await sha256(password);
  let cloudUserId = null;
  let cloudEnabled = false;
  let cloudPendingConfirmation = false;

  if (isCloudConfigured()) {
    try {
      const cloudResult = await registerCloudUser({ email: normalized, password, fullName: name.trim() });
      cloudUserId = cloudResult?.user?.id || cloudResult?.session?.user?.id || null;
      cloudEnabled = Boolean(cloudUserId);
      cloudPendingConfirmation = !cloudResult?.session?.accessToken;
    } catch (error) {
      // La app sigue funcional localmente; se podrá sincronizar después cuando la nube esté disponible.
      cloudEnabled = false;
      cloudPendingConfirmation = false;
    }
  }

  return upsertLocalUser({
    id: Date.now().toString(),
    name,
    email: normalized,
    passwordHash,
    consentAccepted: false,
    consentAcceptedAt: null,
    createdAt: new Date().toISOString(),
    cloudUserId,
    cloudEnabled,
    cloudPendingConfirmation,
  });
}

export async function acceptConsent(email) {
  const normalized = normalizeEmail(email);
  if (!normalized) throw new Error('No se encontró el correo del usuario.');

  const current = await getUserByEmail(normalized);
  if (!current) throw new Error('Usuario no encontrado.');

  const updatedUser = await upsertLocalUser({
    ...current,
    consentAccepted: true,
    consentAcceptedAt: new Date().toISOString(),
  });

  const session = await getSession();
  if (session?.cloudAccessToken && session?.cloudUserId && session.email === normalized) {
    try {
      await upsertCloudProfile(
        {
          id: session.cloudUserId,
          email: normalized,
          full_name: updatedUser.name,
          consent_accepted: true,
          consent_accepted_at: updatedUser.consentAcceptedAt,
          updated_at: new Date().toISOString(),
        },
        session.cloudAccessToken
      );
    } catch {
      // no bloqueamos el consentimiento local si la nube falla
    }
  }

  return updatedUser;
}

async function buildCloudSession(localUser, cloudSession) {
  let resolvedName = localUser?.name || cloudSession?.user?.fullName || '';
  let consentAccepted = Boolean(localUser?.consentAccepted);
  let consentAcceptedAt = localUser?.consentAcceptedAt || null;

  if (cloudSession?.accessToken && cloudSession?.user?.id) {
    try {
      const cloudProfile = await fetchCloudProfile(cloudSession.user.id, cloudSession.accessToken);
      if (cloudProfile?.full_name) resolvedName = cloudProfile.full_name;
      if (typeof cloudProfile?.consent_accepted === 'boolean') consentAccepted = cloudProfile.consent_accepted;
      if (cloudProfile?.consent_accepted_at) consentAcceptedAt = cloudProfile.consent_accepted_at;
    } catch {
      // usa la info local si la nube no responde
    }
  }

  const mirrored = await upsertLocalUser({
    ...(localUser || {}),
    name: resolvedName || localUser?.name || cloudSession?.user?.email || 'Usuario',
    email: cloudSession?.user?.email || localUser?.email,
    passwordHash: localUser?.passwordHash || null,
    consentAccepted,
    consentAcceptedAt,
    cloudUserId: cloudSession?.user?.id || localUser?.cloudUserId,
    cloudEnabled: true,
    cloudPendingConfirmation: false,
  });

  if (cloudSession?.accessToken && cloudSession?.user?.id) {
    try {
      await upsertCloudProfile(
        {
          id: cloudSession.user.id,
          email: mirrored.email,
          full_name: mirrored.name,
          consent_accepted: Boolean(mirrored.consentAccepted),
          consent_accepted_at: mirrored.consentAcceptedAt || null,
          updated_at: new Date().toISOString(),
        },
        cloudSession.accessToken
      );
    } catch {
      // no bloquea el login si el perfil remoto no pudo persistirse
    }
  }

  const session = {
    email: mirrored.email,
    loginAt: new Date().toISOString(),
    mode: 'cloud',
    cloudUserId: cloudSession?.user?.id || mirrored.cloudUserId || null,
    cloudAccessToken: cloudSession?.accessToken || null,
    cloudRefreshToken: cloudSession?.refreshToken || null,
    cloudExpiresAt: cloudSession?.expiresAt || null,
  };

  await setLocalSession(session);
  return mirrored;
}

async function buildLocalSession(localUser) {
  const session = {
    email: localUser.email,
    loginAt: new Date().toISOString(),
    mode: 'local',
    cloudUserId: localUser.cloudUserId || null,
    cloudAccessToken: null,
    cloudRefreshToken: null,
    cloudExpiresAt: null,
  };
  await setLocalSession(session);
  return localUser;
}

export async function loginUser({ email, password }) {
  const normalized = normalizeEmail(email);
  const localUser = await getUserByEmail(normalized);

  if (!localUser && !isCloudConfigured()) {
    throw new Error('Correo o contraseña incorrectos.');
  }

  if (isCloudConfigured()) {
    try {
      const cloudSession = await loginCloudUser({ email: normalized, password });
      const user = await buildCloudSession(localUser, cloudSession);
      if (!user.consentAccepted) {
        await AsyncStorage.removeItem(SESSION_KEY);
        await clearCloudSession();
        throw new Error('Falta aceptar el aviso de privacidad y el consentimiento.');
      }
      return user;
    } catch (error) {
      const message = String(error?.message || '');
      const shouldFallbackToLocal = !message.toLowerCase().includes('confirm') && !message.toLowerCase().includes('email not confirmed');
      if (!shouldFallbackToLocal || !localUser) {
        throw error;
      }
    }
  }

  if (!localUser) throw new Error('Correo o contraseña incorrectos.');
  const passwordHash = await sha256(password);
  if (passwordHash !== localUser.passwordHash) throw new Error('Correo o contraseña incorrectos.');
  if (!localUser.consentAccepted) {
    throw new Error('Falta aceptar el aviso de privacidad y el consentimiento.');
  }

  return buildLocalSession(localUser);
}

export async function logout() {
  try {
    await logoutCloudUser();
  } catch {
    // noop
  }
  await AsyncStorage.removeItem(SESSION_KEY);
  await clearCloudSession();
}

export async function getSession() {
  const raw = await AsyncStorage.getItem(SESSION_KEY);
  const session = safeParse(raw, null);
  if (!session?.email) return null;

  if (session.cloudRefreshToken && isCloudConfigured()) {
    const cloudSession = await getActiveCloudSession();
    if (cloudSession?.accessToken) {
      const refreshed = {
        ...session,
        mode: 'cloud',
        cloudUserId: cloudSession.user?.id || session.cloudUserId,
        cloudAccessToken: cloudSession.accessToken,
        cloudRefreshToken: cloudSession.refreshToken,
        cloudExpiresAt: cloudSession.expiresAt,
      };
      await setLocalSession(refreshed);
      return refreshed;
    }

    const downgraded = {
      ...session,
      mode: 'local',
      cloudAccessToken: null,
      cloudRefreshToken: null,
      cloudExpiresAt: null,
    };
    await setLocalSession(downgraded);
    return downgraded;
  }

  return session;
}

export async function getCurrentUser() {
  const session = await getSession();
  if (!session?.email) return null;
  return getUserByEmail(session.email);
}
