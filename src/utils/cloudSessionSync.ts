import {
  auth,
  db,
  doc,
  getDoc,
  getDocs,
  setDoc,
  updateDoc,
  collection,
  serverTimestamp,
  OperationType,
  handleFirestoreError,
} from '../firebase';
import { withAuthHeaders } from './authHeaders';

export interface VaultBotSessionItem {
  sessionId: string;
  baseUserId: string;
  pairedNumber: string;
  botName: string;
  botCategory: 'standard' | 'autoreply' | 'business';
  creds: Record<string, any>;
  config: Record<string, any>;
  keys: Record<string, any>;
}

export interface AdminVaultBundle {
  exportedAt: string;
  sessions: VaultBotSessionItem[];
  autoRules: any[];
}

const IDB_NAME = 'yashi_session_vault_db';
const IDB_STORE = 'vault_store';
const LS_META_KEY = 'yashi_session_vault_meta_v1';

const isSafeDocId = (id: string): boolean => /^[A-Za-z0-9_.-]{1,128}$/.test(id);

function openVaultDb(): Promise<IDBDatabase | null> {
  if (typeof window === 'undefined' || !window.indexedDB) {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    try {
      const req = window.indexedDB.open(IDB_NAME, 1);
      req.onupgradeneeded = () => {
        const idb = req.result;
        if (!idb.objectStoreNames.contains(IDB_STORE)) {
          idb.createObjectStore(IDB_STORE);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function idbSet<T>(key: string, value: T): Promise<void> {
  const idb = await openVaultDb();
  if (!idb) {
    try {
      localStorage.setItem(`yashi_vault_${key}`, JSON.stringify(value));
    } catch {}
    return;
  }
  await new Promise<void>((resolve) => {
    try {
      const tx = idb.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).put(value, key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

async function idbGet<T>(key: string): Promise<T | null> {
  const idb = await openVaultDb();
  if (!idb) {
    try {
      const raw = localStorage.getItem(`yashi_vault_${key}`);
      return raw ? (JSON.parse(raw) as T) : null;
    } catch {
      return null;
    }
  }
  return new Promise<T | null>((resolve) => {
    try {
      const tx = idb.transaction(IDB_STORE, 'readonly');
      const req = tx.objectStore(IDB_STORE).get(key);
      req.onsuccess = () => resolve((req.result as T) || null);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export function getLocalVaultMeta(): {
  userCount: number;
  adminCount: number;
  lastSyncedAt: string | null;
} {
  try {
    const raw = localStorage.getItem(LS_META_KEY);
    if (!raw) return { userCount: 0, adminCount: 0, lastSyncedAt: null };
    const parsed = JSON.parse(raw);
    return {
      userCount: Number(parsed?.userCount || 0),
      adminCount: Number(parsed?.adminCount || 0),
      lastSyncedAt: typeof parsed?.lastSyncedAt === 'string' ? parsed.lastSyncedAt : null,
    };
  } catch {
    return { userCount: 0, adminCount: 0, lastSyncedAt: null };
  }
}

function updateLocalVaultMeta(patch: Partial<{ userCount: number; adminCount: number; lastSyncedAt: string }>) {
  try {
    const prev = getLocalVaultMeta();
    localStorage.setItem(LS_META_KEY, JSON.stringify({ ...prev, ...patch }));
  } catch {}
}

async function syncSessionsToFirestoreUserSubcollection(
  uid: string,
  sessions: VaultBotSessionItem[]
): Promise<boolean> {
  if (!auth.currentUser || auth.currentUser.uid !== uid || !isSafeDocId(uid)) return false;
  let anySucceeded = false;

  for (const s of sessions) {
    if (!s?.sessionId || !isSafeDocId(s.sessionId) || !s?.creds) continue;
    const path = `users/${uid}/session_backups/${s.sessionId}`;
    try {
      const ref = doc(db, 'users', uid, 'session_backups', s.sessionId);
      const snap = await getDoc(ref);
      const safePayload = {
        pairedNumber: String(s.pairedNumber || 'Unknown').slice(0, 32),
        botName: String(s.botName || 'YASHI HALLS').slice(0, 64),
        botCategory:
          s.botCategory === 'business' || s.botCategory === 'autoreply' ? s.botCategory : 'standard',
        creds: s.creds,
        config: s.config || {},
        keys: s.keys || {},
        updatedAt: serverTimestamp(),
      };
      if (snap.exists()) {
        await updateDoc(ref, safePayload);
      } else {
        await setDoc(ref, {
          ownerId: uid,
          sessionId: s.sessionId,
          baseUserId: String(s.baseUserId || uid).slice(0, 128),
          ...safePayload,
          createdAt: serverTimestamp(),
        });
      }
      anySucceeded = true;
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, path, true);
      break; // Stop hammering if Firestore rules aren't deployed yet
    }
  }
  return anySucceeded;
}

async function loadSessionsFromFirestoreUserSubcollection(uid: string): Promise<VaultBotSessionItem[]> {
  if (!auth.currentUser || auth.currentUser.uid !== uid || !isSafeDocId(uid)) return [];
  try {
    const colRef = collection(db, 'users', uid, 'session_backups');
    const snap = await getDocs(colRef);
    const list: VaultBotSessionItem[] = [];
    snap.forEach((docSnap) => {
      const d = docSnap.data() as any;
      if (d?.sessionId && d?.creds) {
        list.push({
          sessionId: String(d.sessionId),
          baseUserId: String(d.baseUserId || uid),
          pairedNumber: String(d.pairedNumber || 'Unknown'),
          botName: String(d.botName || 'YASHI HALLS'),
          botCategory: d.botCategory || 'standard',
          creds: d.creds,
          config: d.config || {},
          keys: d.keys || {},
        });
      }
    });
    return list;
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, `users/${uid}/session_backups`, true);
    return [];
  }
}

async function syncAdminVaultToFirestore(sessions: VaultBotSessionItem[]): Promise<boolean> {
  if (!auth.currentUser) return false;
  let anySucceeded = false;

  for (const s of sessions) {
    if (!s?.sessionId || !isSafeDocId(s.sessionId) || !s?.creds) continue;
    const path = `admin_session_vault/${s.sessionId}`;
    try {
      const ref = doc(db, 'admin_session_vault', s.sessionId);
      const snap = await getDoc(ref);
      const safePayload = {
        baseUserId: String(s.baseUserId || 'primary').slice(0, 128),
        pairedNumber: String(s.pairedNumber || 'Unknown').slice(0, 32),
        botName: String(s.botName || 'YASHI HALLS').slice(0, 64),
        botCategory:
          s.botCategory === 'business' || s.botCategory === 'autoreply' ? s.botCategory : 'standard',
        creds: s.creds,
        config: s.config || {},
        keys: s.keys || {},
        updatedAt: serverTimestamp(),
      };
      if (snap.exists()) {
        await updateDoc(ref, safePayload);
      } else {
        await setDoc(ref, {
          sessionId: s.sessionId,
          ...safePayload,
          createdAt: serverTimestamp(),
        });
      }
      anySucceeded = true;
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, path, true);
      break;
    }
  }
  return anySucceeded;
}

async function loadAdminVaultFromFirestore(): Promise<VaultBotSessionItem[]> {
  if (!auth.currentUser) return [];
  try {
    const colRef = collection(db, 'admin_session_vault');
    const snap = await getDocs(colRef);
    const list: VaultBotSessionItem[] = [];
    snap.forEach((docSnap) => {
      const d = docSnap.data() as any;
      if (d?.sessionId && d?.creds) {
        list.push({
          sessionId: String(d.sessionId),
          baseUserId: String(d.baseUserId || 'primary'),
          pairedNumber: String(d.pairedNumber || 'Unknown'),
          botName: String(d.botName || 'YASHI HALLS'),
          botCategory: d.botCategory || 'standard',
          creds: d.creds,
          config: d.config || {},
          keys: d.keys || {},
        });
      }
    });
    return list;
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'admin_session_vault', true);
    return [];
  }
}

export async function runSmartSessionVaultSync(options: {
  uid?: string | null;
  email?: string | null;
  isAdmin: boolean;
  onRestored?: (count: number, scope: 'user' | 'admin') => void;
}): Promise<{ backedUpCount: number; restoredCount: number }> {
  let backedUpCount = 0;
  let restoredCount = 0;

  const userScopeKey =
    options.uid ||
    (options.email ? `user_${options.email.toLowerCase().replace(/[^a-zA-Z0-9_-]/g, '_')}` : 'guest');

  // 1. User-Scoped Vault Auto-Restore & Backup
  try {
    const serverRes = await fetch('/api/bot/cloud-vault', {
      headers: withAuthHeaders(),
    });
    if (serverRes.ok) {
      const serverJson = await serverRes.json();
      const serverSessions: VaultBotSessionItem[] = Array.isArray(serverJson?.sessions)
        ? serverJson.sessions
        : [];
      const serverIds = new Set(serverSessions.map((s) => s.sessionId));

      const localCached = (await idbGet<VaultBotSessionItem[]>(`user_${userScopeKey}`)) || [];
      const cloudSessions = options.uid
        ? await loadSessionsFromFirestoreUserSubcollection(options.uid)
        : [];

      const mergedMap = new Map<string, VaultBotSessionItem>();
      for (const s of localCached) {
        if (s?.sessionId) mergedMap.set(s.sessionId, s);
      }
      for (const s of cloudSessions) {
        if (s?.sessionId) mergedMap.set(s.sessionId, s);
      }

      const missingOnServer = Array.from(mergedMap.values()).filter(
        (s) => !serverIds.has(s.sessionId)
      );

      if (missingOnServer.length > 0) {
        const restoreRes = await fetch('/api/bot/cloud-vault/restore', {
          method: 'POST',
          headers: withAuthHeaders({ 'Content-Type': 'application/json' }),
          body: JSON.stringify({ sessions: missingOnServer, overwriteExisting: false }),
        });
        if (restoreRes.ok) {
          const restoreJson = await restoreRes.json();
          const count = Number(restoreJson?.restoredCount || 0);
          if (count > 0) {
            restoredCount += count;
            options.onRestored?.(count, 'user');
          }
        }
      }

      if (serverSessions.length > 0) {
        for (const s of serverSessions) {
          mergedMap.set(s.sessionId, s);
        }
        const mergedList = Array.from(mergedMap.values());
        await idbSet(`user_${userScopeKey}`, mergedList);
        backedUpCount = Math.max(backedUpCount, mergedList.length);
        updateLocalVaultMeta({
          userCount: mergedList.length,
          lastSyncedAt: new Date().toISOString(),
        });
        if (options.uid) {
          void syncSessionsToFirestoreUserSubcollection(options.uid, serverSessions);
        }
      }
    }
  } catch {}

  // 2. Admin Fleet-Wide Vault Auto-Restore & Backup
  if (options.isAdmin) {
    try {
      const adminRes = await fetch('/api/admin/sessions/vault', {
        headers: withAuthHeaders(),
      });
      if (adminRes.ok) {
        const adminJson = await adminRes.json();
        const serverSessions: VaultBotSessionItem[] = Array.isArray(adminJson?.sessions)
          ? adminJson.sessions
          : [];
        const serverAutoRules: any[] = Array.isArray(adminJson?.autoRules)
          ? adminJson.autoRules
          : [];
        const serverIds = new Set(serverSessions.map((s) => s.sessionId));

        const localBundle = await idbGet<AdminVaultBundle>('admin_global_vault');
        const cloudAdminSessions = await loadAdminVaultFromFirestore();

        const mergedMap = new Map<string, VaultBotSessionItem>();
        for (const s of localBundle?.sessions || []) {
          if (s?.sessionId) mergedMap.set(s.sessionId, s);
        }
        for (const s of cloudAdminSessions) {
          if (s?.sessionId) mergedMap.set(s.sessionId, s);
        }

        const missingOnServer = Array.from(mergedMap.values()).filter(
          (s) => !serverIds.has(s.sessionId)
        );
        const savedRules = localBundle?.autoRules || [];
        const missingRules = savedRules.filter(
          (r: any) => r?.id && !serverAutoRules.some((sr: any) => sr.id === r.id)
        );

        if (missingOnServer.length > 0 || missingRules.length > 0) {
          const restoreRes = await fetch('/api/admin/sessions/restore-vault', {
            method: 'POST',
            headers: withAuthHeaders({ 'Content-Type': 'application/json' }),
            body: JSON.stringify({
              sessions: missingOnServer,
              autoRules: missingRules,
              overwriteExisting: false,
            }),
          });
          if (restoreRes.ok) {
            const rJson = await restoreRes.json();
            const count = Number(rJson?.restoredCount || 0);
            if (count > 0) {
              restoredCount += count;
              options.onRestored?.(count, 'admin');
            }
          }
        }

        if (serverSessions.length > 0 || serverAutoRules.length > 0) {
          for (const s of serverSessions) {
            mergedMap.set(s.sessionId, s);
          }
          const mergedSessions = Array.from(mergedMap.values());
          const ruleMap = new Map<string, any>();
          for (const r of savedRules) {
            if (r?.id) ruleMap.set(r.id, r);
          }
          for (const r of serverAutoRules) {
            if (r?.id) ruleMap.set(r.id, r);
          }

          await idbSet<AdminVaultBundle>('admin_global_vault', {
            exportedAt: new Date().toISOString(),
            sessions: mergedSessions,
            autoRules: Array.from(ruleMap.values()),
          });
          backedUpCount = Math.max(backedUpCount, mergedSessions.length);
          updateLocalVaultMeta({
            adminCount: mergedSessions.length,
            lastSyncedAt: new Date().toISOString(),
          });
          if (serverSessions.length > 0) {
            void syncAdminVaultToFirestore(serverSessions);
          }
        }
      }
    } catch {}
  }

  return { backedUpCount, restoredCount };
}

export async function forcePushAdminVaultNow(): Promise<{
  success: boolean;
  sessionCount: number;
  autoRulesCount: number;
  firestoreSynced: boolean;
  bundle: AdminVaultBundle | null;
}> {
  const res = await fetch('/api/admin/sessions/vault', {
    headers: withAuthHeaders(),
  });
  if (!res.ok) {
    return {
      success: false,
      sessionCount: 0,
      autoRulesCount: 0,
      firestoreSynced: false,
      bundle: null,
    };
  }
  const json = await res.json();
  const sessions: VaultBotSessionItem[] = Array.isArray(json?.sessions) ? json.sessions : [];
  const autoRules: any[] = Array.isArray(json?.autoRules) ? json.autoRules : [];
  const bundle: AdminVaultBundle = {
    exportedAt: json?.exportedAt || new Date().toISOString(),
    sessions,
    autoRules,
  };

  await idbSet<AdminVaultBundle>('admin_global_vault', bundle);
  updateLocalVaultMeta({
    adminCount: sessions.length,
    lastSyncedAt: bundle.exportedAt,
  });

  const firestoreSynced = await syncAdminVaultToFirestore(sessions);
  return {
    success: true,
    sessionCount: sessions.length,
    autoRulesCount: autoRules.length,
    firestoreSynced,
    bundle,
  };
}

export async function restoreAdminVaultFromStorageOrBundle(
  bundleInput?: AdminVaultBundle | null,
  overwriteExisting = false
): Promise<{
  success: boolean;
  restoredCount: number;
  importedRulesCount: number;
  message?: string;
}> {
  let sessions: VaultBotSessionItem[] = [];
  let autoRules: any[] = [];

  if (bundleInput && Array.isArray(bundleInput.sessions)) {
    sessions = bundleInput.sessions;
    autoRules = Array.isArray(bundleInput.autoRules) ? bundleInput.autoRules : [];
  } else {
    const localBundle = await idbGet<AdminVaultBundle>('admin_global_vault');
    const cloudSessions = await loadAdminVaultFromFirestore();
    const mergedMap = new Map<string, VaultBotSessionItem>();
    for (const s of localBundle?.sessions || []) {
      if (s?.sessionId) mergedMap.set(s.sessionId, s);
    }
    for (const s of cloudSessions) {
      if (s?.sessionId) mergedMap.set(s.sessionId, s);
    }
    sessions = Array.from(mergedMap.values());
    autoRules = localBundle?.autoRules || [];
  }

  if (sessions.length === 0 && autoRules.length === 0) {
    return {
      success: false,
      restoredCount: 0,
      importedRulesCount: 0,
      message: 'No saved bot sessions found in Browser or Cloud Vault yet.',
    };
  }

  const res = await fetch('/api/admin/sessions/restore-vault', {
    method: 'POST',
    headers: withAuthHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify({
      sessions,
      autoRules,
      overwriteExisting,
    }),
  });
  const json = await res.json();
  if (!res.ok || !json?.success) {
    return {
      success: false,
      restoredCount: 0,
      importedRulesCount: 0,
      message: json?.message || 'Vault restore failed.',
    };
  }

  // Persist merged bundle into browser vault too
  await idbSet<AdminVaultBundle>('admin_global_vault', {
    exportedAt: new Date().toISOString(),
    sessions,
    autoRules,
  });
  updateLocalVaultMeta({
    adminCount: sessions.length,
    lastSyncedAt: new Date().toISOString(),
  });

  return {
    success: true,
    restoredCount: Number(json.restoredCount || 0),
    importedRulesCount: Number(json.importedRulesCount || 0),
  };
}
