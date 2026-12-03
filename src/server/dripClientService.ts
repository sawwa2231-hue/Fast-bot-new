import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import {
  BusinessPlatform,
  BusinessPricePackage,
  BusinessProduct,
  BusinessStoreData,
  DEFAULT_CATEGORIES,
  deriveDisplayPrice,
  getBusinessStore,
  normalizeProductsWithCommands,
  saveBusinessStore,
} from './businessStore';
import {
  isAuthorizedAdminTenant,
  MASTER_GLORY_BUSINESS_TENANT,
} from './autoOrderService';
import { resolveDefaultPanelLogo } from '../shared/panelLogoCatalog';

/**
 * DripClient Official Panel Reseller API Service (Server-Side Only)
 * Base URL locked strictly to: https://dripclientofficial.shop/api/v1
 *
 * Security guarantees:
 * - Strictly locked base URL (prevents SSRF)
 * - API keys are encrypted at rest via AES-256-GCM inside data/sessions/<tenantId>/dripclient_vault.json
 * - API keys are never logged, exposed to client bundles, or included in error strings
 */

const DRIPCLIENT_BASE_URL = 'https://dripclientofficial.shop/api/v1';
const REQUEST_TIMEOUT_MS = 18000;
const BROWSER_USER_AGENT =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36';

interface EncryptedSecretBlob {
  iv: string;
  tag: string;
  ciphertext: string;
}

interface DripClientVaultData {
  encryptedApiKey?: EncryptedSecretBlob;
  lastSyncedAt?: string;
  lastBalanceCheckedAt?: string;
  lastAccountEmail?: string;
  lastAccountName?: string;
  lastBalance?: string;
  lastCurrency?: string;
  lastProductCount?: number;
  lastVariantCount?: number;
}

export interface DripClientBalanceResponse {
  success: boolean;
  email?: string;
  name?: string;
  balance?: string;
  currency?: string;
}

export interface DripClientVariantItem {
  variant_id: number;
  product_id: number;
  product_name: string;
  variant_name: string;
  platform: string;
  validity: number;
  validity_unit: string;
  validity_days: number;
  price: number | string;
  currency: string;
  in_stock: boolean;
  local_stock?: number;
  stock_source?: string;
  unlimited?: boolean;
  is_balamod?: boolean;
  api_version_mode?: string;
  api_version?: string;
  supports_v1?: boolean;
  supports_v2?: boolean;
  requires_android_id?: boolean;
  type?: string;
  squad?: string;
}

export interface DripClientSyncResult {
  store: BusinessStoreData;
  totalProducts: number;
  totalVariants: number;
  inStockProducts: number;
  outOfStockProducts: number;
  account?: DripClientBalanceResponse;
  syncedAt: string;
}

const DEFAULT_PLACEHOLDER_IDS = new Set([
  'prod-phanthom',
  'prod-xreg',
  'prod-balamod',
  'prod-hgcheats',
  'prod-rapidcore',
  'prod-zrex',
  'prod-gbox',
  'prod-velora',
  'prod-guild-glory',
  'prod-drip-apkmod',
  'prod-drip-wire',
  'prod-brmods',
  'prod-pato-orange',
]);

function sanitizeTenantId(tenantId: string): string {
  const clean = String(tenantId || 'primary__business').replace(/[^a-zA-Z0-9_-]/g, '_');
  return clean || 'primary__business';
}

function getVaultFilePath(tenantId: string): string {
  const baseDir = path.resolve(process.cwd(), 'data', 'sessions');
  const safeId = sanitizeTenantId(tenantId);
  const resolved = path.resolve(baseDir, safeId, 'dripclient_vault.json');
  if (!resolved.startsWith(baseDir + path.sep)) {
    throw new Error('Invalid tenant vault path');
  }
  return resolved;
}

function getVaultKey(): Buffer {
  const envSecret = process.env.AUTO_ORDER_VAULT_SECRET || process.env.SESSION_SECRET || '';
  if (envSecret.trim().length >= 16) {
    return crypto.createHash('sha256').update(envSecret.trim()).digest();
  }
  const keyFile = path.resolve(process.cwd(), 'data', 'sessions', '.auto_order_vault.key');
  try {
    if (fs.existsSync(keyFile)) {
      const hex = fs.readFileSync(keyFile, 'utf8').trim();
      if (/^[a-f0-9]{64}$/i.test(hex)) {
        return Buffer.from(hex, 'hex');
      }
    }
    fs.mkdirSync(path.dirname(keyFile), { recursive: true });
    const fresh = crypto.randomBytes(32);
    fs.writeFileSync(keyFile, fresh.toString('hex'), { mode: 0o600 });
    return fresh;
  } catch {
    return crypto.createHash('sha256').update(process.cwd() + ':yashi-auto-order-vault').digest();
  }
}

function encryptSecret(plaintext: string): EncryptedSecretBlob | undefined {
  const clean = String(plaintext || '').trim();
  if (!clean) return undefined;
  const key = getVaultKey();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const enc = Buffer.concat([cipher.update(clean, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return {
    iv: iv.toString('base64'),
    tag: tag.toString('base64'),
    ciphertext: enc.toString('base64'),
  };
}

function decryptSecret(blob?: EncryptedSecretBlob): string {
  if (!blob || !blob.iv || !blob.tag || !blob.ciphertext) return '';
  try {
    const key = getVaultKey();
    const decipher = crypto.createDecipheriv('aes-256-gcm', key, Buffer.from(blob.iv, 'base64'));
    decipher.setAuthTag(Buffer.from(blob.tag, 'base64'));
    const dec = Buffer.concat([
      decipher.update(Buffer.from(blob.ciphertext, 'base64')),
      decipher.final(),
    ]);
    return dec.toString('utf8').trim();
  } catch {
    return '';
  }
}

function readVault(tenantId: string): DripClientVaultData {
  try {
    const filePath = getVaultFilePath(tenantId);
    if (fs.existsSync(filePath)) {
      const raw = fs.readFileSync(filePath, 'utf8');
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') {
        return parsed;
      }
    }
  } catch {}
  return {};
}

function writeVault(tenantId: string, data: DripClientVaultData): void {
  const filePath = getVaultFilePath(tenantId);
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, JSON.stringify(data, null, 2), { mode: 0o600 });
}

export function redactDripClientSecrets(text: string, apiKey?: string): string {
  let out = String(text || '');
  if (apiKey && apiKey.length >= 8) {
    out = out.split(apiKey).join('[REDACTED_KEY]');
  }
  out = out.replace(/Bearer\s+[a-zA-Z0-9._-]+/gi, 'Bearer [REDACTED]');
  return out;
}

export function maskDripClientKey(key: string): string {
  const clean = String(key || '').trim();
  if (!clean) return '';
  if (clean.length <= 10) return '••••••';
  return `${clean.slice(0, 6)}••••••${clean.slice(-4)}`;
}

function findFallbackAdminDripVault(excludeSafeId?: string): DripClientVaultData | null {
  if (excludeSafeId !== MASTER_GLORY_BUSINESS_TENANT) {
    const masterVault = readVault(MASTER_GLORY_BUSINESS_TENANT);
    if (decryptSecret(masterVault.encryptedApiKey)) {
      return masterVault;
    }
  }
  try {
    const sessionsRoot = path.resolve(process.cwd(), 'data', 'sessions');
    if (!fs.existsSync(sessionsRoot)) return null;
    const entries = fs.readdirSync(sessionsRoot, { withFileTypes: true });
    for (const entry of entries) {
      if (!entry.isDirectory() || entry.name === excludeSafeId || !entry.name.endsWith('__business')) continue;
      if (!isAuthorizedAdminTenant(entry.name)) continue;
      const vault = readVault(entry.name);
      if (decryptSecret(vault.encryptedApiKey)) {
        return vault;
      }
    }
  } catch {
    // ignore scan errors
  }
  return null;
}

export function resolveDripClientApiKey(
  tenantId: string,
  options?: { forceAdmin?: boolean }
): {
  apiKey: string;
  source: 'vault' | 'env' | 'none';
  vault: DripClientVaultData;
} {
  if (!options?.forceAdmin && !isAuthorizedAdminTenant(tenantId)) {
    return { apiKey: '', source: 'none', vault: {} };
  }

  let vault = readVault(tenantId);
  let vaultKey = decryptSecret(vault.encryptedApiKey);
  const safeId = sanitizeTenantId(tenantId);

  if (!vaultKey || !vault.lastBalance || !vault.lastProductCount || !vault.lastSyncedAt) {
    const fallbackVault = findFallbackAdminDripVault(safeId);
    if (fallbackVault) {
      const fallbackKey = decryptSecret(fallbackVault.encryptedApiKey);
      if (!vaultKey && fallbackKey) {
        vaultKey = fallbackKey;
      }
      vault = {
        ...fallbackVault,
        ...vault,
        encryptedApiKey: vault.encryptedApiKey || fallbackVault.encryptedApiKey,
        lastSyncedAt: vault.lastSyncedAt || fallbackVault.lastSyncedAt,
        lastBalanceCheckedAt: vault.lastBalanceCheckedAt || fallbackVault.lastBalanceCheckedAt,
        lastAccountEmail: vault.lastAccountEmail || fallbackVault.lastAccountEmail,
        lastAccountName: vault.lastAccountName || fallbackVault.lastAccountName,
        lastBalance: vault.lastBalance || fallbackVault.lastBalance,
        lastCurrency: vault.lastCurrency || fallbackVault.lastCurrency,
        lastProductCount: vault.lastProductCount ?? fallbackVault.lastProductCount,
        lastVariantCount: vault.lastVariantCount ?? fallbackVault.lastVariantCount,
      };
    }
  }

  if (vaultKey) {
    return { apiKey: vaultKey, source: 'vault', vault };
  }
  const envKey = String(process.env.DRIPCLIENT_API_KEY || '').trim();
  if (envKey) {
    return { apiKey: envKey, source: 'env', vault };
  }
  return { apiKey: '', source: 'none', vault };
}

export function saveDripClientApiKey(
  tenantId: string,
  apiKey: string,
  options?: { forceAdmin?: boolean }
): void {
  if (!options?.forceAdmin && !isAuthorizedAdminTenant(tenantId)) {
    throw new Error('DripClient API settings are strictly restricted to authorized Admin accounts.');
  }
  const clean = String(apiKey || '').trim();
  const vault = readVault(tenantId);
  if (!clean) {
    delete vault.encryptedApiKey;
  } else {
    vault.encryptedApiKey = encryptSecret(clean);
  }
  writeVault(tenantId, vault);
}

export function getDripClientStatus(tenantId: string, forceAdmin = false) {
  if (!forceAdmin && !isAuthorizedAdminTenant(tenantId)) {
    return {
      dripAdminAuthorized: false,
      configured: false,
      source: 'none' as const,
      maskedKey: '',
      lastSyncedAt: null,
      lastBalanceCheckedAt: null,
      lastAccountEmail: null,
      lastAccountName: null,
      lastBalance: null,
      lastCurrency: 'USD',
      lastProductCount: null,
      lastVariantCount: null,
    };
  }
  const { apiKey, source, vault } = resolveDripClientApiKey(tenantId, { forceAdmin });
  let storeProductCount = vault.lastProductCount ?? null;
  let storeVariantCount = vault.lastVariantCount ?? null;
  try {
    const store = getBusinessStore(tenantId, { isAdmin: true });
    const dripProducts = store.products.filter(
      (p) => p.source === 'dripclient' || p.id.startsWith('dc-prod-')
    );
    if (dripProducts.length > 0) {
      storeProductCount = Math.max(storeProductCount ?? 0, dripProducts.length);
      const pkgCount = dripProducts.reduce(
        (sum, p) => sum + (Array.isArray(p.packages) ? p.packages.length : 0),
        0
      );
      storeVariantCount = Math.max(storeVariantCount ?? 0, pkgCount);
    }
  } catch {
    // fallback to cached vault metrics
  }
  return {
    dripAdminAuthorized: true,
    configured: Boolean(apiKey),
    source,
    maskedKey: maskDripClientKey(apiKey),
    lastSyncedAt: vault.lastSyncedAt || null,
    lastBalanceCheckedAt: vault.lastBalanceCheckedAt || vault.lastSyncedAt || null,
    lastAccountEmail: vault.lastAccountEmail || null,
    lastAccountName: vault.lastAccountName || null,
    lastBalance: vault.lastBalance || null,
    lastCurrency: vault.lastCurrency || 'USD',
    lastProductCount: storeProductCount,
    lastVariantCount: storeVariantCount,
  };
}

async function dripClientGet<T = any>(endpoint: 'balance.php' | 'products.php', apiKey: string): Promise<T> {
  const cleanKey = String(apiKey || '').trim();
  if (!cleanKey) {
    throw new Error('DripClient API key is not configured.');
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    const res = await fetch(`${DRIPCLIENT_BASE_URL}/${endpoint}`, {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${cleanKey}`,
        Accept: 'application/json',
        'User-Agent': BROWSER_USER_AGENT,
      },
      signal: controller.signal,
    });

    const rawText = await res.text();
    let json: any = null;
    try {
      json = JSON.parse(rawText);
    } catch {
      json = null;
    }

    if (!res.ok) {
      const msg = json?.message || json?.error || `DripClient API HTTP ${res.status}`;
      throw new Error(redactDripClientSecrets(msg, cleanKey));
    }

    if (!json || json.success === false) {
      const msg = json?.message || json?.error || 'DripClient API returned an unsuccessful response.';
      throw new Error(redactDripClientSecrets(msg, cleanKey));
    }

    return json as T;
  } catch (err: any) {
    if (err?.name === 'AbortError') {
      throw new Error('DripClient API request timed out.');
    }
    throw new Error(redactDripClientSecrets(err?.message || 'Failed to contact DripClient API', cleanKey));
  } finally {
    clearTimeout(timer);
  }
}

export async function fetchDripClientBalance(apiKey: string): Promise<DripClientBalanceResponse> {
  return dripClientGet<DripClientBalanceResponse>('balance.php', apiKey);
}

export async function refreshLiveDripClientBalance(
  tenantId: string,
  options?: { forceAdmin?: boolean }
) {
  const forceAdmin = Boolean(options?.forceAdmin);
  if (!forceAdmin && !isAuthorizedAdminTenant(tenantId)) {
    throw new Error('DripClient API access is strictly restricted to authorized Admin accounts.');
  }
  const { apiKey, vault: resolvedVault } = resolveDripClientApiKey(tenantId, { forceAdmin });
  if (!apiKey) {
    return { live: false, status: getDripClientStatus(tenantId, forceAdmin) };
  }
  const accountInfo = await fetchDripClientBalance(apiKey);
  const existingVault = readVault(tenantId);
  const checkedAt = new Date().toISOString();
  const nextVault: DripClientVaultData = {
    ...resolvedVault,
    ...existingVault,
    ...(resolvedVault.encryptedApiKey && !existingVault.encryptedApiKey
      ? { encryptedApiKey: resolvedVault.encryptedApiKey }
      : {}),
    lastBalanceCheckedAt: checkedAt,
    ...(accountInfo.email ? { lastAccountEmail: accountInfo.email } : {}),
    ...(accountInfo.name ? { lastAccountName: accountInfo.name } : {}),
    ...(accountInfo.balance !== undefined ? { lastBalance: String(accountInfo.balance) } : {}),
    ...(accountInfo.currency ? { lastCurrency: accountInfo.currency } : {}),
  };
  writeVault(tenantId, nextVault);
  return {
    live: true,
    account: accountInfo,
    status: getDripClientStatus(tenantId, forceAdmin),
  };
}

export async function fetchDripClientProducts(apiKey: string): Promise<DripClientVariantItem[]> {
  const data = await dripClientGet<{ success: boolean; count?: number; products?: DripClientVariantItem[] }>(
    'products.php',
    apiKey
  );
  return Array.isArray(data.products) ? data.products : [];
}

function formatUsdPrice(rawPrice: number | string): string {
  const n = Number(rawPrice);
  if (!Number.isFinite(n)) {
    const txt = String(rawPrice || '').trim();
    return txt.startsWith('$') ? txt : `$${txt || '0.00'}`;
  }
  return `$${n.toFixed(2)}`;
}

function normalizeVariantDaysLabel(v: DripClientVariantItem): string {
  const raw = String(v.variant_name || '').trim();
  if (raw) return raw;
  const val = Number(v.validity || v.validity_days || 1);
  const unit = String(v.validity_unit || 'Days').trim();
  return `${val} ${unit}`.trim();
}

function estimateSortMinutes(v: DripClientVariantItem): number {
  const name = String(v.variant_name || '').toLowerCase();
  const unit = String(v.validity_unit || '').toLowerCase();
  const val = Number(v.validity || 0);
  const days = Number(v.validity_days || 0);

  if (name.includes('hour') || name.includes('houre') || unit.includes('hour')) {
    const hMatch = name.match(/(\d+(?:\.\d+)?)\s*h/);
    const hours = hMatch ? Number(hMatch[1]) : val || days * 24 || 1;
    return hours * 60;
  }
  if (name.includes('yers') || name.includes('year') || unit.includes('year')) {
    const yMatch = name.match(/(\d+(?:\.\d+)?)/);
    return (yMatch ? Number(yMatch[1]) : 1) * 365 * 24 * 60;
  }
  if (name.includes('month') && !name.includes('0 month')) {
    const mMatch = name.match(/(\d+(?:\.\d+)?)/);
    return (mMatch ? Number(mMatch[1]) : 1) * 30 * 24 * 60;
  }
  if (days > 0) {
    return days * 24 * 60;
  }
  const dMatch = name.match(/(\d+(?:\.\d+)?)\s*d/);
  if (dMatch) {
    return Number(dMatch[1]) * 24 * 60;
  }
  return Number(v.price || 0) * 10000;
}

/**
 * Classifies every DripClient product cleanly into Business Bot Panel Platform + Category.
 * All products are placed into the Panel catalog (never routed to the standalone Guild Glory Bot flow).
 */
export function classifyDripClientProduct(
  productName: string,
  rawPlatforms: string[]
): { platform: BusinessPlatform; category: string; subtitle: string } {
  const upperName = String(productName || '').toUpperCase().trim();
  const platJoined = rawPlatforms.join(' ').toUpperCase();

  const hasAndroidIos =
    upperName.includes('ANDROID+ IOS') ||
    upperName.includes('ANDROID + IOS') ||
    platJoined.includes('ANDROID+ IOS') ||
    platJoined.includes('ANDROID+IOS');
  const isPc =
    upperName.includes(' PC') ||
    upperName.endsWith('PC') ||
    upperName.includes('SILENTAIM') ||
    upperName.includes('AIMKILL') ||
    platJoined.includes('PC');
  const isIos =
    !hasAndroidIos &&
    (upperName.includes(' IOS') ||
      upperName.includes('IPA') ||
      upperName.includes('ESGIN') ||
      upperName.includes('ESIGN') ||
      upperName.includes('CERT') ||
      upperName.includes('MIGUL') ||
      upperName.includes('FLUORITE') ||
      platJoined.includes('IOS'));
  const isRoot =
    upperName.includes('ROOT') &&
    !upperName.includes('NON ROOT') &&
    !upperName.includes('NON-ROOT');
  const isProxy = upperName.includes('PROXY');
  const isOtherGame =
    upperName.includes('PUBG') ||
    upperName.includes('CODM') ||
    upperName.includes('8BP') ||
    upperName.includes('MLBB') ||
    upperName.includes('GUILD GLORY');

  let platform: BusinessPlatform = 'android';
  if (hasAndroidIos) {
    platform = 'android_ios';
  } else if (isPc) {
    platform = 'pc';
  } else if (isIos) {
    platform = 'ios';
  } else if (upperName.includes('GUILD GLORY')) {
    platform = 'android_ios';
  } else {
    platform = 'android';
  }

  let category = 'OTHER';
  if (upperName.includes('GUILD GLORY')) {
    category = 'OTHER';
  } else if (isProxy) {
    category = 'FF PROXY';
  } else if (hasAndroidIos) {
    category = 'ANDROID+ IOS WEBMODE';
  } else if (isPc) {
    category = 'PC PANELS';
  } else if (isRoot) {
    category = 'FF MOBILE ROOT';
  } else if (upperName.includes('8BP') || upperName.includes('MLBB') || upperName.includes('CODM') || upperName.includes('PUBG')) {
    category = upperName.includes('IOS') || upperName.includes('FLUORITE') ? 'IOS HACK' : 'OTHER';
  } else if (isIos) {
    category = 'IOS HACK';
  } else {
    category = 'FF APK MOD NON ROOT';
  }

  const platformLabel =
    platform === 'android_ios'
      ? 'Android + iOS'
      : platform === 'ios'
      ? 'iOS'
      : platform === 'pc'
      ? 'PC / Emulator'
      : isRoot
      ? 'Android Root'
      : 'Android Non-Root';

  const subtitle = isProxy
    ? `${platformLabel} Proxy`
    : isRoot
    ? 'Android Root Panel'
    : upperName.includes('GUILD GLORY')
    ? 'Panel Key • 1 BASIC'
    : `${platformLabel} Panel`;

  return { platform, category, subtitle };
}

function normalizeMatchKey(name: string): string {
  return String(name || '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
}

export function buildProductsFromDripClientVariants(
  variants: DripClientVariantItem[],
  existingProducts: BusinessProduct[] = []
): BusinessProduct[] {
  const grouped = new Map<number, DripClientVariantItem[]>();
  for (const item of variants) {
    const pid = Number(item.product_id);
    if (!Number.isFinite(pid) || pid <= 0) continue;
    const list = grouped.get(pid) || [];
    list.push(item);
    grouped.set(pid, list);
  }

  const existingByExtId = new Map<number, BusinessProduct>();
  const existingByNormName = new Map<string, BusinessProduct>();
  for (const p of existingProducts) {
    if (typeof p.externalProductId === 'number') {
      existingByExtId.set(p.externalProductId, p);
    }
    const nk = normalizeMatchKey(p.name);
    if (nk) existingByNormName.set(nk, p);
  }

  const now = new Date().toISOString();
  const syncedProducts: BusinessProduct[] = [];
  const matchedExistingIds = new Set<string>();

  for (const [productId, rawVars] of grouped.entries()) {
    const sortedVars = [...rawVars].sort((a, b) => {
      const diff = estimateSortMinutes(a) - estimateSortMinutes(b);
      if (diff !== 0) return diff;
      return Number(a.price || 0) - Number(b.price || 0);
    });

    const first = sortedVars[0];
    const name = String(first.product_name || `Panel #${productId}`).trim();
    const rawPlats = Array.from(
      new Set(sortedVars.map((v) => String(v.platform || '').trim()).filter(Boolean))
    );

    const existing =
      existingByExtId.get(productId) || existingByNormName.get(normalizeMatchKey(name));
    if (existing) {
      matchedExistingIds.add(existing.id);
    }

    const classified = classifyDripClientProduct(name, rawPlats);

    const packages: BusinessPricePackage[] = sortedVars.map((v) => ({
      id: `dc-var-${v.variant_id}`,
      days: normalizeVariantDaysLabel(v),
      price: formatUsdPrice(v.price),
      inStock: Boolean(v.in_stock),
    }));

    const anyInStock = packages.some((pk) => pk.inStock !== false);
    const displayPrice = deriveDisplayPrice('$0.00', packages);
    const daysSummary = packages.map((pk) => `${pk.days} (${pk.price})`).join(', ');

    syncedProducts.push({
      id: existing?.id || `dc-prod-${productId}`,
      name,
      category: classified.category,
      platform: classified.platform,
      price: displayPrice,
      command: existing?.command,
      packages,
      subtitle: `${classified.subtitle} • ${packages.length} Plan${packages.length > 1 ? 's' : ''}`,
      description:
        existing?.description && !DEFAULT_PLACEHOLDER_IDS.has(existing.id) && existing.source !== 'dripclient'
          ? existing.description
          : `${name} (${classified.subtitle}) — Available plans: ${daysSummary}`,
      logoUrl:
        existing?.logoUrl ||
        resolveDefaultPanelLogo(name, classified.category, classified.platform),
      inStock: anyInStock,
      verified: existing ? existing.verified : true,
      source: 'dripclient',
      externalProductId: productId,
      createdAt: existing?.createdAt || now,
      updatedAt: now,
    });
  }

  // Preserve all existing synced DripClient panels and user-created custom panels
  // (only drop legacy placeholder items when live DripClient products are present)
  const preservedExisting = existingProducts.filter(
    (p) => !matchedExistingIds.has(p.id) && !DEFAULT_PLACEHOLDER_IDS.has(p.id)
  );

  return normalizeProductsWithCommands([...syncedProducts, ...preservedExisting]);
}

export async function syncDripClientProductsToStore(
  tenantId: string,
  options?: { apiKey?: string; forceAdmin?: boolean }
): Promise<DripClientSyncResult> {
  const forceAdmin = Boolean(options?.forceAdmin);
  if (!forceAdmin && !isAuthorizedAdminTenant(tenantId)) {
    throw new Error('DripClient API sync is strictly restricted to authorized Admin accounts.');
  }

  const cleanOverrideKey = String(options?.apiKey || '').trim();
  if (cleanOverrideKey) {
    saveDripClientApiKey(tenantId, cleanOverrideKey, { forceAdmin });
  }

  const { apiKey, vault: resolvedVault } = resolveDripClientApiKey(tenantId, { forceAdmin });
  if (!apiKey) {
    throw new Error('DripClient API key is missing. Provide a valid API key first.');
  }

  const [variants, accountInfo] = await Promise.all([
    fetchDripClientProducts(apiKey),
    fetchDripClientBalance(apiKey).catch(() => undefined),
  ]);

  if (!variants.length) {
    throw new Error('DripClient API returned 0 products.');
  }

  const store = getBusinessStore(tenantId, { isAdmin: true });
  const nextProducts = buildProductsFromDripClientVariants(variants, store.products);

  const nextCategories = Array.from(
    new Set([
      ...DEFAULT_CATEGORIES,
      ...store.categories,
      ...nextProducts.map((p) => p.category),
    ])
  );

  const updatedStore = saveBusinessStore(tenantId, {
    ...store,
    categories: nextCategories,
    products: nextProducts,
  });

  const syncedAt = new Date().toISOString();
  const totalStoreVariants = nextProducts.reduce(
    (sum, p) => sum + (Array.isArray(p.packages) ? p.packages.length : 0),
    0
  );
  const resolvedVariantCount = Math.max(variants.length, totalStoreVariants);
  const existingVault = readVault(tenantId);
  const vault: DripClientVaultData = {
    ...resolvedVault,
    ...existingVault,
    ...(resolvedVault.encryptedApiKey && !existingVault.encryptedApiKey
      ? { encryptedApiKey: resolvedVault.encryptedApiKey }
      : {}),
    lastSyncedAt: syncedAt,
    lastBalanceCheckedAt: syncedAt,
    lastProductCount: nextProducts.length,
    lastVariantCount: resolvedVariantCount,
    ...(accountInfo
      ? {
          lastAccountEmail: accountInfo.email,
          lastAccountName: accountInfo.name,
          lastBalance: accountInfo.balance,
          lastCurrency: accountInfo.currency || 'USD',
        }
      : {}),
  };
  writeVault(tenantId, vault);

  const inStockProducts = nextProducts.filter((p) => p.inStock).length;
  return {
    store: updatedStore,
    totalProducts: nextProducts.length,
    totalVariants: resolvedVariantCount,
    inStockProducts,
    outOfStockProducts: nextProducts.length - inStockProducts,
    account: accountInfo,
    syncedAt,
  };
}

export interface DripClientGenerateKeyResult {
  success: boolean;
  keys: string[];
  primaryKey: string;
  orderId?: string;
  variantId: number;
  productName?: string;
  variantName?: string;
  expiresAt?: string;
  balance?: string;
  currency?: string;
  rawResponse?: any;
}

export interface DripClientApiError extends Error {
  statusCode?: number;
  code?: string;
  retryable?: boolean;
  rawResponse?: any;
}

function extractKeysFromDripResponse(json: any): string[] {
  const collected: string[] = [];
  const pushKey = (val: unknown) => {
    if (typeof val === 'string' && val.trim()) {
      const k = val.trim();
      if (!collected.includes(k)) collected.push(k);
    } else if (val && typeof val === 'object') {
      const obj = val as Record<string, any>;
      const candidate = obj.key || obj.license_key || obj.code || obj.serial || obj.value;
      if (typeof candidate === 'string' && candidate.trim()) {
        const k = candidate.trim();
        if (!collected.includes(k)) collected.push(k);
      }
    }
  };

  if (!json || typeof json !== 'object') return collected;

  if (Array.isArray(json.keys)) json.keys.forEach(pushKey);
  if (Array.isArray(json.data?.keys)) json.data.keys.forEach(pushKey);
  if (Array.isArray(json.order?.keys)) json.order.keys.forEach(pushKey);
  if (Array.isArray(json.result?.keys)) json.result.keys.forEach(pushKey);

  pushKey(json.key);
  pushKey(json.license_key);
  pushKey(json.code);
  pushKey(json.serial);
  pushKey(json.data?.key);
  pushKey(json.data?.license_key);
  pushKey(json.order?.key);
  pushKey(json.order?.license_key);
  pushKey(json.result?.key);

  return collected;
}

/**
 * Generates/purchases a panel license key via DripClient API (POST /api/v1/generate_key.php).
 * Uses client_order_id for strict server-side idempotency so retries never double-charge.
 */
export async function generateDripClientKey(
  tenantId: string,
  options: {
    variantId: number;
    clientOrderId?: string;
    quantity?: number;
    apiVersion?: string;
    forceAdmin?: boolean;
  }
): Promise<DripClientGenerateKeyResult> {
  const forceAdmin = Boolean(options?.forceAdmin);
  if (!forceAdmin && !isAuthorizedAdminTenant(tenantId)) {
    const err = new Error('DripClient API key generation is restricted to authorized Admin accounts.') as DripClientApiError;
    err.statusCode = 403;
    throw err;
  }

  const { apiKey } = resolveDripClientApiKey(tenantId, { forceAdmin });
  if (!apiKey) {
    const err = new Error('DripClient API key is not configured for this store.') as DripClientApiError;
    err.statusCode = 401;
    throw err;
  }

  const variantId = Number(options.variantId);
  if (!Number.isFinite(variantId) || variantId <= 0) {
    const err = new Error('Valid DripClient variant_id is required to generate a key.') as DripClientApiError;
    err.statusCode = 400;
    throw err;
  }

  const bodyParams = new URLSearchParams();
  bodyParams.set('variant_id', String(Math.floor(variantId)));
  bodyParams.set('quantity', String(Math.max(1, Math.floor(Number(options.quantity) || 1))));
  if (options.clientOrderId && String(options.clientOrderId).trim()) {
    bodyParams.set('client_order_id', String(options.clientOrderId).trim().slice(0, 80));
  }
  if (options.apiVersion && String(options.apiVersion).trim()) {
    bodyParams.set('api_version', String(options.apiVersion).trim());
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 25000);

  try {
    const res = await fetch(`${DRIPCLIENT_BASE_URL}/generate_key.php`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/x-www-form-urlencoded',
        Accept: 'application/json',
        'User-Agent': BROWSER_USER_AGENT,
      },
      body: bodyParams.toString(),
      signal: controller.signal,
    });

    const rawText = await res.text();
    let json: any = null;
    try {
      json = JSON.parse(rawText);
    } catch {
      json = null;
    }

    if (!res.ok || !json || json.success === false) {
      const rawMsg =
        json?.error ||
        json?.message ||
        (rawText && rawText.length < 250 ? rawText : '') ||
        `DripClient API HTTP ${res.status}`;
      const err = new Error(redactDripClientSecrets(String(rawMsg), apiKey)) as DripClientApiError;
      err.statusCode = res.status || 500;
      err.code = json?.code ? String(json.code) : undefined;
      err.retryable = typeof json?.retryable === 'boolean' ? json.retryable : undefined;
      err.rawResponse = json || undefined;
      throw err;
    }

    const keys = extractKeysFromDripResponse(json);
    if (keys.length === 0) {
      const err = new Error('DripClient API succeeded without returning a license key.') as DripClientApiError;
      err.statusCode = 502;
      err.rawResponse = json;
      throw err;
    }

    const updatedBalance =
      json.balance ?? json.remaining_balance ?? json.new_balance ?? json.data?.balance;
    if (updatedBalance !== undefined && updatedBalance !== null) {
      try {
        const existingVault = readVault(tenantId);
        writeVault(tenantId, {
          ...existingVault,
          lastBalance: String(updatedBalance),
          lastBalanceCheckedAt: new Date().toISOString(),
        });
      } catch {
        // non-fatal balance cache update
      }
    }

    return {
      success: true,
      keys,
      primaryKey: keys[0],
      orderId:
        json.order_id !== undefined
          ? String(json.order_id)
          : json.id !== undefined
            ? String(json.id)
            : json.data?.order_id !== undefined
              ? String(json.data.order_id)
              : undefined,
      variantId: Math.floor(variantId),
      productName: json.product_name || json.data?.product_name,
      variantName: json.variant_name || json.data?.variant_name,
      expiresAt: json.expires_at || json.expiry || json.data?.expires_at,
      balance: updatedBalance !== undefined && updatedBalance !== null ? String(updatedBalance) : undefined,
      currency: json.currency || json.data?.currency || 'USD',
      rawResponse: json,
    };
  } catch (err: any) {
    if (err?.name === 'AbortError') {
      const timeoutErr = new Error('DripClient key generation request timed out.') as DripClientApiError;
      timeoutErr.statusCode = 504;
      timeoutErr.retryable = true;
      throw timeoutErr;
    }
    if (err && typeof err === 'object' && 'statusCode' in err) {
      throw err;
    }
    const wrapped = new Error(
      redactDripClientSecrets(err?.message || 'Failed to contact DripClient API', apiKey)
    ) as DripClientApiError;
    wrapped.statusCode = 500;
    throw wrapped;
  } finally {
    clearTimeout(timer);
  }
}

export interface ResolvedDripClientVariant {
  variantId: number;
  productId?: number;
  productName?: string;
  variantName?: string;
  apiVersion?: string;
  inStock?: boolean;
}

function normalizeDurationKey(label?: string): string {
  return String(label || '')
    .toLowerCase()
    .replace(/\bhoure?s?\b/g, 'hour')
    .replace(/\bdays?\b/g, 'day')
    .replace(/\bmonths?\b/g, 'month')
    .replace(/\byears?|yers\b/g, 'year')
    .replace(/[^a-z0-9]/g, '');
}

export function resolveDripClientVariantFromStoreSync(
  tenantId: string,
  input: {
    productId?: string;
    productName?: string;
    packageId?: string;
    packageDays?: string;
  }
): ResolvedDripClientVariant | null {
  const pid = String(input.productId || '').trim();
  if (pid === 'guild-service') return null;

  const pkgId = String(input.packageId || '').trim();
  const directVarMatch = pkgId.match(/^dc-var-(\d+)$/i);
  const store = getBusinessStore(tenantId, { isAdmin: true });
  const matchedProd =
    store.products.find((p) => pid && p.id === pid) ||
    store.products.find(
      (p) =>
        input.productName &&
        normalizeMatchKey(p.name) === normalizeMatchKey(input.productName)
    );

  if (directVarMatch) {
    return {
      variantId: Number(directVarMatch[1]),
      productId: matchedProd?.externalProductId,
      productName: matchedProd?.name || input.productName,
      variantName: input.packageDays,
    };
  }

  if (matchedProd && Array.isArray(matchedProd.packages)) {
    const normDays = normalizeDurationKey(input.packageDays);
    const matchedPkg =
      matchedProd.packages.find((pk) => pkgId && pk.id === pkgId) ||
      (normDays
        ? matchedProd.packages.find((pk) => normalizeDurationKey(pk.days) === normDays)
        : undefined);
    if (matchedPkg) {
      const m = String(matchedPkg.id || '').match(/^dc-var-(\d+)$/i);
      if (m) {
        return {
          variantId: Number(m[1]),
          productId: matchedProd.externalProductId,
          productName: matchedProd.name,
          variantName: matchedPkg.days,
          inStock: matchedPkg.inStock !== false,
        };
      }
    }
  }

  return null;
}

export async function resolveDripClientVariantForOrder(
  tenantId: string,
  input: {
    productId?: string;
    productName?: string;
    packageId?: string;
    packageDays?: string;
    fetchLiveIfMissing?: boolean;
  }
): Promise<ResolvedDripClientVariant | null> {
  if (String(input.productId || '').trim() === 'guild-service') return null;

  const { apiKey } = resolveDripClientApiKey(tenantId, { forceAdmin: true });
  if (!apiKey) return null;

  const syncMatch = resolveDripClientVariantFromStoreSync(tenantId, input);
  if (syncMatch && !input.fetchLiveIfMissing) {
    return syncMatch;
  }

  // When fetchLiveIfMissing is enabled (e.g. during order delivery), inspect live DripClient variants
  // so we also pick up is_balamod api_version OR resolve legacy placeholder orders (e.g. prod-phanthom / pkg-ph-3h).
  try {
    const variants = await fetchDripClientProducts(apiKey);
    if (syncMatch?.variantId) {
      const exactVar = variants.find((v) => Number(v.variant_id) === syncMatch.variantId);
      if (exactVar) {
        return {
          variantId: Number(exactVar.variant_id),
          productId: Number(exactVar.product_id),
          productName: exactVar.product_name,
          variantName: exactVar.variant_name,
          apiVersion: exactVar.is_balamod ? exactVar.api_version || (exactVar.supports_v2 ? 'v2' : 'v1') : undefined,
          inStock: Boolean(exactVar.in_stock),
        };
      }
      return syncMatch;
    }

    const store = getBusinessStore(tenantId, { isAdmin: true });
    const storeProd =
      store.products.find((p) => input.productId && p.id === input.productId) ||
      store.products.find(
        (p) => input.productName && normalizeMatchKey(p.name) === normalizeMatchKey(input.productName)
      );

    const extProdId = storeProd?.externalProductId;
    const normProdName = normalizeMatchKey(input.productName || storeProd?.name || '');
    const normDays = normalizeDurationKey(input.packageDays);

    let productVariants = extProdId
      ? variants.filter((v) => Number(v.product_id) === extProdId)
      : [];

    if (productVariants.length === 0 && normProdName) {
      productVariants = variants.filter((v) => {
        const vn = normalizeMatchKey(v.product_name);
        return vn === normProdName || (normProdName.length >= 6 && (vn.includes(normProdName) || normProdName.includes(vn)));
      });
    }

    if (productVariants.length > 0) {
      const varMatch = normDays
        ? productVariants.find((v) => normalizeDurationKey(v.variant_name) === normDays)
        : productVariants[0];
      if (varMatch) {
        return {
          variantId: Number(varMatch.variant_id),
          productId: Number(varMatch.product_id),
          productName: varMatch.product_name,
          variantName: varMatch.variant_name,
          apiVersion: varMatch.is_balamod ? varMatch.api_version || (varMatch.supports_v2 ? 'v2' : 'v1') : undefined,
          inStock: Boolean(varMatch.in_stock),
        };
      }
    }
  } catch {
    if (syncMatch) return syncMatch;
  }

  return syncMatch;
}

