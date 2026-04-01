import AsyncStorage from '@react-native-async-storage/async-storage';
import { fetchCloudDocuments, isCloudConfigured, upsertCloudDocument } from '../services/cloud/supabaseRest';
import { getSession } from './userStore';

const COLLECTIONS = {
  categories: 'categories',
  transactions: 'transactions',
  budgets: 'budgets',
  goals: 'goals',
  recurring: 'recurring',
};

const LOCAL_PREFIX = 'cg_doc_v2';
const META_PREFIX = 'cg_doc_meta_v2';
const SYNC_PREFIX = 'cg_sync_meta_v2';
const hydratedOwners = new Set();

const uid = () => `${Date.now()}_${Math.random().toString(16).slice(2)}`;

function safeParse(raw, fallback) {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

function normalizeEmail(email) {
  return String(email || 'anonymous').trim().toLowerCase();
}

function dataKey(ownerEmail, collection) {
  return `${LOCAL_PREFIX}:${collection}:${normalizeEmail(ownerEmail)}`;
}

function metaKey(ownerEmail, collection) {
  return `${META_PREFIX}:${collection}:${normalizeEmail(ownerEmail)}`;
}

function syncKey(ownerEmail) {
  return `${SYNC_PREFIX}:${normalizeEmail(ownerEmail)}`;
}

async function getOwnerContext() {
  const session = await getSession();
  return {
    ownerEmail: normalizeEmail(session?.email),
    session,
  };
}

async function readCollectionByOwner(ownerEmail, collection, fallback) {
  const raw = await AsyncStorage.getItem(dataKey(ownerEmail, collection));
  return safeParse(raw, fallback);
}

async function writeCollectionByOwner(ownerEmail, collection, value, updatedAt) {
  const iso = updatedAt || new Date().toISOString();
  await AsyncStorage.setItem(dataKey(ownerEmail, collection), JSON.stringify(value));
  await AsyncStorage.setItem(metaKey(ownerEmail, collection), JSON.stringify({ updatedAt: iso }));
  return iso;
}

async function getCollectionMeta(ownerEmail, collection) {
  const raw = await AsyncStorage.getItem(metaKey(ownerEmail, collection));
  return safeParse(raw, { updatedAt: null });
}

async function updateSyncStatus(ownerEmail, patch) {
  const currentRaw = await AsyncStorage.getItem(syncKey(ownerEmail));
  const current = safeParse(currentRaw, {});
  const next = {
    ...current,
    cloudConfigured: isCloudConfigured(),
    ...patch,
  };
  await AsyncStorage.setItem(syncKey(ownerEmail), JSON.stringify(next));
  return next;
}

async function syncCollectionToCloud(ownerEmail, session, collection, value, updatedAt) {
  if (!session?.cloudAccessToken || !session?.cloudUserId || !isCloudConfigured()) return;
  try {
    const syncAt = updatedAt || new Date().toISOString();
    await upsertCloudDocument(
      {
        ownerId: session.cloudUserId,
        docType: collection,
        payload: value,
        updatedAt: syncAt,
      },
      session.cloudAccessToken
    );
    await updateSyncStatus(ownerEmail, {
      connected: true,
      lastSyncAt: syncAt,
      lastDirection: 'push',
      lastError: null,
    });
  } catch (error) {
    await updateSyncStatus(ownerEmail, {
      connected: false,
      lastError: error?.message || 'No se pudo sincronizar con la nube.',
    });
  }
}

async function hydrateFromCloud(ownerEmail, session, force = false) {
  if (hydratedOwners.has(ownerEmail) && !force) return;
  hydratedOwners.add(ownerEmail);

  if (!session?.cloudAccessToken || !session?.cloudUserId || !isCloudConfigured()) {
    await updateSyncStatus(ownerEmail, {
      connected: false,
      lastError: null,
    });
    return;
  }

  try {
    const remoteDocs = await fetchCloudDocuments(session.cloudUserId, session.cloudAccessToken);
    const docMap = new Map(remoteDocs.map((item) => [item.doc_type, item]));

    for (const collection of Object.values(COLLECTIONS)) {
      const localValue = await readCollectionByOwner(ownerEmail, collection, null);
      const localMeta = await getCollectionMeta(ownerEmail, collection);
      const remoteDoc = docMap.get(collection);

      if (remoteDoc?.payload !== undefined) {
        const remoteTime = remoteDoc.updated_at || null;
        const localTime = localMeta.updatedAt || null;

        if (!localTime || (remoteTime && new Date(remoteTime) > new Date(localTime))) {
          await writeCollectionByOwner(ownerEmail, collection, remoteDoc.payload, remoteTime);
          continue;
        }
      }

      if (localValue !== null) {
        await syncCollectionToCloud(ownerEmail, session, collection, localValue, localMeta.updatedAt || new Date().toISOString());
      }
    }

    await updateSyncStatus(ownerEmail, {
      connected: true,
      lastSyncAt: new Date().toISOString(),
      lastDirection: 'pull',
      lastError: null,
    });
  } catch (error) {
    await updateSyncStatus(ownerEmail, {
      connected: false,
      lastError: error?.message || 'No se pudo leer la nube.',
    });
  }
}

const defaultCategories = () => [
  { id: uid(), name: 'Alimentación' },
  { id: uid(), name: 'Transporte' },
  { id: uid(), name: 'Hogar' },
  { id: uid(), name: 'Servicios' },
  { id: uid(), name: 'Entretenimiento' },
  { id: uid(), name: 'Salud' },
  { id: uid(), name: 'Ingresos' },
];

async function ensureLocalSeed(ownerEmail) {
  const categories = await readCollectionByOwner(ownerEmail, COLLECTIONS.categories, null);
  if (!categories) await writeCollectionByOwner(ownerEmail, COLLECTIONS.categories, defaultCategories());

  for (const collection of [COLLECTIONS.transactions, COLLECTIONS.budgets, COLLECTIONS.goals, COLLECTIONS.recurring]) {
    const current = await readCollectionByOwner(ownerEmail, collection, null);
    if (!current) await writeCollectionByOwner(ownerEmail, collection, []);
  }
}

export async function ensureSeed() {
  const { ownerEmail, session } = await getOwnerContext();
  await ensureLocalSeed(ownerEmail);
  await hydrateFromCloud(ownerEmail, session);
}

async function readCollection(collection, fallback) {
  const { ownerEmail } = await getOwnerContext();
  await ensureSeed();
  return readCollectionByOwner(ownerEmail, collection, fallback);
}

async function saveCollection(collection, value, { sync = true } = {}) {
  const { ownerEmail, session } = await getOwnerContext();
  const updatedAt = await writeCollectionByOwner(ownerEmail, collection, value);
  if (sync) {
    await syncCollectionToCloud(ownerEmail, session, collection, value, updatedAt);
  }
  return value;
}

export async function getSyncStatus() {
  const { ownerEmail, session } = await getOwnerContext();
  const raw = await AsyncStorage.getItem(syncKey(ownerEmail));
  const current = safeParse(raw, {});
  return {
    cloudConfigured: isCloudConfigured(),
    connected: Boolean(session?.cloudAccessToken && session?.cloudUserId),
    lastSyncAt: current.lastSyncAt || null,
    lastDirection: current.lastDirection || null,
    lastError: current.lastError || null,
    mode: session?.mode || 'local',
  };
}

export async function syncNow() {
  const { ownerEmail, session } = await getOwnerContext();
  await ensureLocalSeed(ownerEmail);
  if (!session?.cloudAccessToken || !session?.cloudUserId || !isCloudConfigured()) {
    await updateSyncStatus(ownerEmail, {
      connected: false,
      lastError: isCloudConfigured() ? 'Inicia sesión con la nube para sincronizar.' : 'Configura la nube para habilitar sincronización remota.',
    });
    return getSyncStatus();
  }

  const collections = {};
  for (const collection of Object.values(COLLECTIONS)) {
    collections[collection] = await readCollectionByOwner(ownerEmail, collection, collection === COLLECTIONS.categories ? defaultCategories() : []);
  }

  for (const [collection, value] of Object.entries(collections)) {
    const meta = await getCollectionMeta(ownerEmail, collection);
    await syncCollectionToCloud(ownerEmail, session, collection, value, meta.updatedAt || new Date().toISOString());
  }

  await hydrateFromCloud(ownerEmail, session, true);
  return getSyncStatus();
}

export async function getCategories() {
  return readCollection(COLLECTIONS.categories, []);
}

export async function addCategory(name) {
  const list = await getCategories();
  const clean = String(name || '').trim();
  if (!clean) throw new Error('Nombre requerido.');
  const exists = list.some((item) => item.name.toLowerCase() === clean.toLowerCase());
  if (exists) throw new Error('Esa categoría ya existe.');
  const next = [{ id: uid(), name: clean }, ...list];
  await saveCollection(COLLECTIONS.categories, next);
  return next;
}

export async function updateCategory(id, name) {
  const list = await getCategories();
  const clean = String(name || '').trim();
  if (!clean) throw new Error('Nombre requerido.');
  const exists = list.some((item) => item.id !== id && item.name.toLowerCase() === clean.toLowerCase());
  if (exists) throw new Error('Esa categoría ya existe.');
  const next = list.map((item) => (item.id === id ? { ...item, name: clean } : item));
  await saveCollection(COLLECTIONS.categories, next);
  return next;
}

export async function deleteCategory(id) {
  const categories = await getCategories();
  const transactions = await getTransactions();
  const nextCategories = categories.filter((item) => item.id !== id);
  const nextTransactions = transactions.map((item) => (item.categoryId === id ? { ...item, categoryId: null } : item));

  await saveCollection(COLLECTIONS.categories, nextCategories, { sync: false });
  await saveCollection(COLLECTIONS.transactions, nextTransactions, { sync: false });
  await syncNow();
  return nextCategories;
}

export async function getTransactions() {
  return readCollection(COLLECTIONS.transactions, []);
}

export async function addTransaction(transaction) {
  const list = await getTransactions();
  const next = [{ ...transaction, id: uid() }, ...list];
  await saveCollection(COLLECTIONS.transactions, next);
  return next;
}

export async function updateTransaction(id, patch) {
  const list = await getTransactions();
  const next = list.map((item) => (item.id === id ? { ...item, ...patch } : item));
  await saveCollection(COLLECTIONS.transactions, next);
  return next;
}

export async function deleteTransaction(id) {
  const list = await getTransactions();
  const next = list.filter((item) => item.id !== id);
  await saveCollection(COLLECTIONS.transactions, next);
  return next;
}

export async function getBudgets() {
  return readCollection(COLLECTIONS.budgets, []);
}

export async function upsertBudget(budget) {
  const list = await getBudgets();
  const exists = list.find((item) => item.year === budget.year && item.month === budget.month && item.categoryId === budget.categoryId);
  let next;
  if (exists) {
    next = list.map((item) => (item.id === exists.id ? { ...item, limit: budget.limit } : item));
  } else {
    next = [{ ...budget, id: uid() }, ...list];
  }
  await saveCollection(COLLECTIONS.budgets, next);
  return next;
}

export async function deleteBudget(id) {
  const list = await getBudgets();
  const next = list.filter((item) => item.id !== id);
  await saveCollection(COLLECTIONS.budgets, next);
  return next;
}

export async function getGoals() {
  return readCollection(COLLECTIONS.goals, []);
}

export async function addGoal(name, target) {
  const list = await getGoals();
  const clean = String(name || '').trim();
  if (!clean) throw new Error('Nombre requerido.');
  const next = [{ id: uid(), name: clean, target, current: 0 }, ...list];
  await saveCollection(COLLECTIONS.goals, next);
  return next;
}

export async function updateGoal(id, patch) {
  const list = await getGoals();
  const next = list.map((goal) => (goal.id === id ? { ...goal, ...patch } : goal));
  await saveCollection(COLLECTIONS.goals, next);
  return next;
}

export async function deleteGoal(id) {
  const list = await getGoals();
  const next = list.filter((goal) => goal.id !== id);
  await saveCollection(COLLECTIONS.goals, next);
  return next;
}

export async function getRecurring() {
  return readCollection(COLLECTIONS.recurring, []);
}

export async function addRecurring(rule) {
  const list = await getRecurring();
  const next = [{ ...rule, id: uid() }, ...list];
  await saveCollection(COLLECTIONS.recurring, next);
  return next;
}

export async function updateRecurring(id, patch) {
  const list = await getRecurring();
  const next = list.map((rule) => (rule.id === id ? { ...rule, ...patch } : rule));
  await saveCollection(COLLECTIONS.recurring, next);
  return next;
}

export async function deleteRecurring(id) {
  const list = await getRecurring();
  const next = list.filter((rule) => rule.id !== id);
  await saveCollection(COLLECTIONS.recurring, next);
  return next;
}

export async function generateRecurringForMonth(year, month) {
  const rules = await getRecurring();
  const transactions = await getTransactions();
  const monthPrefix = `${year}-${String(month).padStart(2, '0')}-`;
  const already = new Set(transactions.filter((item) => item.date.startsWith(monthPrefix)).map((item) => `${item._recId || ''}_${item.date}`));

  const created = [];
  for (const rule of rules) {
    if (rule.frequency !== 'monthly') continue;
    const day = Math.min(Math.max(Number(rule.day || 1), 1), 28);
    const date = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    const marker = `${rule.id}_${date}`;
    if (already.has(marker)) continue;
    created.push({
      id: uid(),
      type: rule.type,
      amount: Number(rule.amount || 0),
      concept: rule.concept,
      date,
      categoryId: rule.categoryId || null,
      _recId: rule.id,
    });
  }

  if (created.length) {
    await saveCollection(COLLECTIONS.transactions, [...created, ...transactions]);
  }

  return created.length;
}
