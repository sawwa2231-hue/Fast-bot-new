import fs from 'fs';
import path from 'path';

export type SingleReplyMode = 'once' | 'cooldown';

export interface SingleReplyRecipientRecord {
  sentAt: number;
  display: string;
}

export interface SingleReplyBotConfig {
  enabled: boolean;
  replyText: string;
  imageUrl: string;
  replyMode: SingleReplyMode;
  cooldownMinutes: number;
  sendToGroups: boolean;
  totalSent: number;
  sentRecipients: Record<string, SingleReplyRecipientRecord>;
  updatedAt: string;
}

export interface SingleReplyPublicConfig {
  enabled: boolean;
  replyText: string;
  imageUrl: string;
  replyMode: SingleReplyMode;
  cooldownMinutes: number;
  sendToGroups: boolean;
  totalSent: number;
  uniqueCustomersCount: number;
  recentRecipients: Array<{ key: string; display: string; sentAt: number }>;
  updatedAt: string;
}

export interface SingleReplyClaimResult {
  allowed: boolean;
  reason?: string;
  keys: string[];
  display: string;
  replyText: string;
  imageUrl: string;
  sendToGroups: boolean;
  previousEntries: Record<string, SingleReplyRecipientRecord | undefined>;
}

const SESSIONS_ROOT = path.resolve(process.cwd(), 'data', 'sessions');
const ASSET_ROUTE_PREFIX = '/api/single-reply-bot/assets/';
const IN_FLIGHT_CLAIM_TTL_MS = 60_000;

function sanitizeTenantId(tenantId?: string): string {
  const raw = String(tenantId || 'primary__autoreply').trim();
  const clean = raw.replace(/[^a-zA-Z0-9_-]/g, '_');
  return clean || 'primary__autoreply';
}

function getTenantDir(tenantId: string): string {
  const safeId = sanitizeTenantId(tenantId);
  const tenantDir = path.resolve(SESSIONS_ROOT, safeId);
  if (!tenantDir.startsWith(SESSIONS_ROOT + path.sep) && tenantDir !== SESSIONS_ROOT) {
    throw new Error('Invalid tenant directory');
  }
  return tenantDir;
}

function getConfigFilePath(tenantId: string): string {
  return path.join(getTenantDir(tenantId), 'single_reply_config.json');
}

function sanitizeImageUrl(rawUrl?: string): string {
  if (typeof rawUrl !== 'string') return '';
  const trimmed = rawUrl.trim().slice(0, 1500);
  if (!trimmed) return '';
  if (trimmed.startsWith(ASSET_ROUTE_PREFIX)) {
    const rel = trimmed.slice(ASSET_ROUTE_PREFIX.length);
    const parts = rel.split('/').filter(Boolean);
    if (
      parts.length === 2 &&
      /^[a-zA-Z0-9_-]+$/.test(parts[0]) &&
      /^[a-zA-Z0-9_.-]+\.(png|jpg|webp|gif)$/i.test(parts[1])
    ) {
      return `${ASSET_ROUTE_PREFIX}${parts[0]}/${parts[1]}`;
    }
    return '';
  }
  if (/^https?:\/\/[^\s"'<>]+$/i.test(trimmed)) {
    return trimmed;
  }
  throw new Error('Image URL must be a valid http:// or https:// image link.');
}

function defaultConfig(): SingleReplyBotConfig {
  return {
    enabled: true,
    replyText: '',
    imageUrl: '',
    replyMode: 'once',
    cooldownMinutes: 1440,
    sendToGroups: false,
    totalSent: 0,
    sentRecipients: {},
    updatedAt: new Date().toISOString(),
  };
}

const configCache = new Map<string, { mtimeMs: number; size: number; cfg: SingleReplyBotConfig }>();
const inFlightClaims = new Map<string, number>();

function makeInFlightKey(safeTenantId: string, recipientKey: string): string {
  return `${safeTenantId}::${recipientKey}`;
}

function pruneExpiredInFlight(now: number) {
  for (const [k, expiresAt] of inFlightClaims.entries()) {
    if (expiresAt <= now) {
      inFlightClaims.delete(k);
    }
  }
}

function loadConfigFromDisk(tenantId: string): SingleReplyBotConfig {
  const safeId = sanitizeTenantId(tenantId);
  const filePath = getConfigFilePath(safeId);
  const cached = configCache.get(safeId);

  try {
    if (fs.existsSync(filePath)) {
      const stat = fs.statSync(filePath);
      if (cached && cached.mtimeMs === stat.mtimeMs && cached.size === stat.size) {
        return cached.cfg;
      }
      const raw = fs.readFileSync(filePath, 'utf-8');
      const parsed = JSON.parse(raw);
      const merged: SingleReplyBotConfig = {
        enabled: typeof parsed?.enabled === 'boolean' ? parsed.enabled : true,
        replyText: typeof parsed?.replyText === 'string' ? parsed.replyText.slice(0, 4000) : '',
        imageUrl:
          typeof parsed?.imageUrl === 'string'
            ? (() => {
                try {
                  return sanitizeImageUrl(parsed.imageUrl);
                } catch {
                  return '';
                }
              })()
            : '',
        replyMode: parsed?.replyMode === 'cooldown' ? 'cooldown' : 'once',
        cooldownMinutes:
          Number.isFinite(Number(parsed?.cooldownMinutes)) && Number(parsed.cooldownMinutes) >= 1
            ? Math.min(10080, Math.round(Number(parsed.cooldownMinutes)))
            : 1440,
        sendToGroups: typeof parsed?.sendToGroups === 'boolean' ? parsed.sendToGroups : false,
        totalSent:
          Number.isFinite(Number(parsed?.totalSent)) && Number(parsed.totalSent) >= 0
            ? Math.round(Number(parsed.totalSent))
            : 0,
        sentRecipients:
          parsed?.sentRecipients && typeof parsed.sentRecipients === 'object' && !Array.isArray(parsed.sentRecipients)
            ? parsed.sentRecipients
            : {},
        updatedAt: typeof parsed?.updatedAt === 'string' ? parsed.updatedAt : new Date().toISOString(),
      };
      configCache.set(safeId, { mtimeMs: stat.mtimeMs, size: stat.size, cfg: merged });
      return merged;
    }
  } catch (err) {
    console.warn(`[SingleReplyBot] Failed to load config for ${safeId}:`, err);
  }

  if (cached && cached.mtimeMs === 0) {
    return cached.cfg;
  }
  const base = defaultConfig();
  configCache.set(safeId, { mtimeMs: 0, size: 0, cfg: base });
  return base;
}

function saveConfigToDisk(tenantId: string, cfg: SingleReplyBotConfig): void {
  const safeId = sanitizeTenantId(tenantId);
  const filePath = getConfigFilePath(safeId);
  const tmpPath = `${filePath}.tmp`;
  const dir = path.dirname(filePath);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  cfg.updatedAt = new Date().toISOString();
  fs.writeFileSync(tmpPath, JSON.stringify(cfg, null, 2), 'utf-8');
  fs.renameSync(tmpPath, filePath);
  const stat = fs.statSync(filePath);
  configCache.set(safeId, { mtimeMs: stat.mtimeMs, size: stat.size, cfg });
}

export function normalizeRecipientKeys(
  jidOrList: string | string[],
  altJid?: string
): { keys: string[]; display: string } {
  const keys = new Set<string>();
  const rawList = Array.isArray(jidOrList) ? [...jidOrList, altJid] : [jidOrList, altJid];

  const addJid = (raw?: string) => {
    if (!raw || typeof raw !== 'string') return;
    const trimmed = raw.trim().toLowerCase();
    if (!trimmed) return;
    const userPart = trimmed.split('@')[0].split(':')[0].trim();
    const digits = userPart.replace(/\D/g, '');
    if (trimmed.endsWith('@g.us')) {
      if (userPart) keys.add(`group:${userPart}`);
      return;
    }
    if (trimmed.endsWith('@lid')) {
      if (userPart) keys.add(`lid:${userPart}`);
      return;
    }
    if (digits.length >= 6) {
      keys.add(`num:${digits}`);
      if (digits.startsWith('0') && digits.length === 10) {
        keys.add(`num:94${digits.slice(1)}`);
      }
    } else if (userPart) {
      keys.add(`id:${userPart}`);
    }
  };

  for (const candidate of rawList) {
    addJid(candidate);
  }

  let display = '';
  for (const k of keys) {
    if (k.startsWith('num:')) {
      display = `+${k.slice(4)}`;
      break;
    }
  }
  if (!display) {
    for (const k of keys) {
      if (k.startsWith('group:')) {
        display = `Group ${k.slice(6)}`;
        break;
      }
    }
  }
  if (!display) {
    const first = Array.from(keys)[0] || (typeof jidOrList === 'string' ? jidOrList : rawList.find(Boolean) || '');
    display = first.replace(/^(lid:|id:|group:)/, '');
  }

  return { keys: Array.from(keys), display };
}

function getUniqueCustomerCount(sentRecipients: Record<string, SingleReplyRecipientRecord>): number {
  const seenBuckets = new Set<string>();
  for (const [k, rec] of Object.entries(sentRecipients || {})) {
    const label = rec?.display ? rec.display : k;
    seenBuckets.add(label);
  }
  return seenBuckets.size;
}

export function getSingleReplyPublicConfig(tenantId: string): SingleReplyPublicConfig {
  const cfg = loadConfigFromDisk(tenantId);
  const byDisplay = new Map<string, { key: string; display: string; sentAt: number }>();
  for (const [key, rec] of Object.entries(cfg.sentRecipients || {})) {
    if (!rec || typeof rec.sentAt !== 'number') continue;
    const disp = rec.display || key;
    const existing = byDisplay.get(disp);
    if (!existing || rec.sentAt > existing.sentAt) {
      byDisplay.set(disp, { key, display: disp, sentAt: rec.sentAt });
    }
  }
  const recentRecipients = Array.from(byDisplay.values())
    .sort((a, b) => b.sentAt - a.sentAt)
    .slice(0, 25);

  return {
    enabled: cfg.enabled,
    replyText: cfg.replyText,
    imageUrl: cfg.imageUrl || '',
    replyMode: cfg.replyMode,
    cooldownMinutes: cfg.cooldownMinutes,
    sendToGroups: cfg.sendToGroups,
    totalSent: cfg.totalSent,
    uniqueCustomersCount: getUniqueCustomerCount(cfg.sentRecipients),
    recentRecipients,
    updatedAt: cfg.updatedAt,
  };
}

export function updateSingleReplyConfig(
  tenantId: string,
  updates: Partial<{
    enabled: boolean;
    replyText: string;
    imageUrl: string;
    replyMode: SingleReplyMode;
    cooldownMinutes: number;
    sendToGroups: boolean;
  }>
): SingleReplyPublicConfig {
  const cfg = loadConfigFromDisk(tenantId);

  if (typeof updates.enabled === 'boolean') {
    cfg.enabled = updates.enabled;
  }
  if (typeof updates.replyText === 'string') {
    cfg.replyText = updates.replyText.slice(0, 4000);
  }
  if (updates.imageUrl !== undefined) {
    cfg.imageUrl = sanitizeImageUrl(updates.imageUrl);
  }
  if (updates.replyMode === 'once' || updates.replyMode === 'cooldown') {
    cfg.replyMode = updates.replyMode;
  }
  if (updates.cooldownMinutes !== undefined) {
    const num = Number(updates.cooldownMinutes);
    if (Number.isFinite(num) && num >= 1) {
      cfg.cooldownMinutes = Math.min(10080, Math.round(num));
    }
  }
  if (typeof updates.sendToGroups === 'boolean') {
    cfg.sendToGroups = updates.sendToGroups;
  }

  saveConfigToDisk(tenantId, cfg);
  return getSingleReplyPublicConfig(tenantId);
}

export function saveSingleReplyImageFromBase64(
  tenantId: string,
  base64DataUrl: string
): { url: string; config: SingleReplyPublicConfig } {
  if (typeof base64DataUrl !== 'string') {
    throw new Error('Invalid image payload.');
  }
  const match = base64DataUrl.trim().match(/^data:image\/(png|jpeg|jpg|webp|gif);base64,([A-Za-z0-9+/=]+)$/i);
  if (!match) {
    throw new Error('Unsupported image format. Please upload a PNG, JPG, WEBP, or GIF image.');
  }
  let ext = match[1].toLowerCase();
  if (ext === 'jpeg') ext = 'jpg';

  const buffer = Buffer.from(match[2], 'base64');
  if (!buffer.length || buffer.length > 8 * 1024 * 1024) {
    throw new Error('Image size must be under 8 MB.');
  }

  const safeId = sanitizeTenantId(tenantId);
  const assetsDir = path.resolve(getTenantDir(safeId), 'autoreply_assets');
  fs.mkdirSync(assetsDir, { recursive: true });

  // Clean up previous uploaded photo files so disk stays tidy
  try {
    for (const entry of fs.readdirSync(assetsDir)) {
      if (entry.startsWith('photo_')) {
        fs.unlinkSync(path.join(assetsDir, entry));
      }
    }
  } catch {}

  const fileName = `photo_${Date.now()}.${ext}`;
  const targetPath = path.resolve(assetsDir, fileName);
  if (!targetPath.startsWith(assetsDir + path.sep)) {
    throw new Error('Invalid asset path.');
  }
  fs.writeFileSync(targetPath, buffer);

  const url = `${ASSET_ROUTE_PREFIX}${safeId}/${fileName}`;
  const config = updateSingleReplyConfig(safeId, { imageUrl: url });
  return { url, config };
}

export function resolveSingleReplyLocalImagePath(imageUrl: string): string | null {
  if (!imageUrl || typeof imageUrl !== 'string') return null;
  if (!imageUrl.startsWith(ASSET_ROUTE_PREFIX)) return null;
  const rel = imageUrl.slice(ASSET_ROUTE_PREFIX.length);
  const parts = rel.split('/').filter(Boolean);
  if (parts.length !== 2) return null;

  const safeTenant = sanitizeTenantId(parts[0]);
  const safeFile = path.basename(parts[1]);
  if (!/^[a-zA-Z0-9_.-]+\.(png|jpg|webp|gif)$/i.test(safeFile)) return null;

  const assetsDir = path.resolve(SESSIONS_ROOT, safeTenant, 'autoreply_assets');
  const fullPath = path.resolve(assetsDir, safeFile);
  if (!fullPath.startsWith(assetsDir + path.sep)) return null;
  return fs.existsSync(fullPath) ? fullPath : null;
}

export function shouldSendSingleAutoReply(
  tenantId: string,
  jidOrList: string | string[],
  altJid?: string
): {
  allowed: boolean;
  reason?: string;
  keys: string[];
  display: string;
  replyText: string;
  imageUrl: string;
  sendToGroups: boolean;
} {
  const safeId = sanitizeTenantId(tenantId);
  const cfg = loadConfigFromDisk(safeId);
  const { keys, display } = normalizeRecipientKeys(jidOrList, altJid);
  const trimmedText = (cfg.replyText || '').trim();
  const trimmedImage = (cfg.imageUrl || '').trim();

  if (!cfg.enabled) {
    return {
      allowed: false,
      reason: 'disabled',
      keys,
      display,
      replyText: trimmedText,
      imageUrl: trimmedImage,
      sendToGroups: cfg.sendToGroups,
    };
  }

  if (!trimmedText && !trimmedImage) {
    return {
      allowed: false,
      reason: 'empty_message',
      keys,
      display,
      replyText: '',
      imageUrl: '',
      sendToGroups: cfg.sendToGroups,
    };
  }

  const now = Date.now();
  pruneExpiredInFlight(now);
  const cooldownMs = Math.max(1, cfg.cooldownMinutes) * 60 * 1000;

  for (const key of keys) {
    if (inFlightClaims.has(makeInFlightKey(safeId, key))) {
      return {
        allowed: false,
        reason: cfg.replyMode === 'once' ? 'already_sent_once' : 'cooldown_active',
        keys,
        display,
        replyText: cfg.replyText,
        imageUrl: trimmedImage,
        sendToGroups: cfg.sendToGroups,
      };
    }

    const existing = cfg.sentRecipients[key];
    if (!existing) continue;
    if (cfg.replyMode === 'once') {
      return {
        allowed: false,
        reason: 'already_sent_once',
        keys,
        display,
        replyText: cfg.replyText,
        imageUrl: trimmedImage,
        sendToGroups: cfg.sendToGroups,
      };
    }
    if (cfg.replyMode === 'cooldown' && now - existing.sentAt < cooldownMs) {
      return {
        allowed: false,
        reason: 'cooldown_active',
        keys,
        display,
        replyText: cfg.replyText,
        imageUrl: trimmedImage,
        sendToGroups: cfg.sendToGroups,
      };
    }
  }

  return {
    allowed: true,
    keys,
    display,
    replyText: cfg.replyText,
    imageUrl: trimmedImage,
    sendToGroups: cfg.sendToGroups,
  };
}

/**
 * Atomically checks and reserves ALL recipient keys synchronously BEFORE awaiting WhatsApp sendMessage().
 * Prevents burst / concurrent / rapid customer messages from ever sending duplicate replies.
 */
export function claimSingleAutoReply(
  tenantId: string,
  candidateJids: string | string[],
  isGroup = false
): SingleReplyClaimResult {
  const safeId = sanitizeTenantId(tenantId);
  const cfg = loadConfigFromDisk(safeId);
  const { keys, display } = normalizeRecipientKeys(candidateJids);
  const trimmedText = (cfg.replyText || '').trim();
  const trimmedImage = (cfg.imageUrl || '').trim();

  if (isGroup && !cfg.sendToGroups) {
    return {
      allowed: false,
      reason: 'groups_disabled',
      keys,
      display,
      replyText: cfg.replyText,
      imageUrl: trimmedImage,
      sendToGroups: cfg.sendToGroups,
      previousEntries: {},
    };
  }

  if (!cfg.enabled) {
    return {
      allowed: false,
      reason: 'disabled',
      keys,
      display,
      replyText: cfg.replyText,
      imageUrl: trimmedImage,
      sendToGroups: cfg.sendToGroups,
      previousEntries: {},
    };
  }

  if (!trimmedText && !trimmedImage) {
    return {
      allowed: false,
      reason: 'empty_message',
      keys,
      display,
      replyText: '',
      imageUrl: '',
      sendToGroups: cfg.sendToGroups,
      previousEntries: {},
    };
  }

  if (keys.length === 0) {
    return {
      allowed: false,
      reason: 'unknown_recipient',
      keys,
      display,
      replyText: cfg.replyText,
      imageUrl: trimmedImage,
      sendToGroups: cfg.sendToGroups,
      previousEntries: {},
    };
  }

  const now = Date.now();
  pruneExpiredInFlight(now);
  const cooldownMs = Math.max(1, cfg.cooldownMinutes) * 60 * 1000;

  for (const key of keys) {
    if (inFlightClaims.has(makeInFlightKey(safeId, key))) {
      return {
        allowed: false,
        reason: cfg.replyMode === 'once' ? 'already_sent_once' : 'cooldown_active',
        keys,
        display,
        replyText: cfg.replyText,
        imageUrl: trimmedImage,
        sendToGroups: cfg.sendToGroups,
        previousEntries: {},
      };
    }

    const existing = cfg.sentRecipients[key];
    if (!existing) continue;
    if (cfg.replyMode === 'once') {
      return {
        allowed: false,
        reason: 'already_sent_once',
        keys,
        display,
        replyText: cfg.replyText,
        imageUrl: trimmedImage,
        sendToGroups: cfg.sendToGroups,
        previousEntries: {},
      };
    }
    if (cfg.replyMode === 'cooldown' && now - existing.sentAt < cooldownMs) {
      return {
        allowed: false,
        reason: 'cooldown_active',
        keys,
        display,
        replyText: cfg.replyText,
        imageUrl: trimmedImage,
        sendToGroups: cfg.sendToGroups,
        previousEntries: {},
      };
    }
  }

  // Reserve all keys synchronously in both inFlightClaims and disk-backed sentRecipients
  const previousEntries: Record<string, SingleReplyRecipientRecord | undefined> = {};
  for (const k of keys) {
    previousEntries[k] = cfg.sentRecipients[k] ? { ...cfg.sentRecipients[k] } : undefined;
    inFlightClaims.set(makeInFlightKey(safeId, k), now + IN_FLIGHT_CLAIM_TTL_MS);
    cfg.sentRecipients[k] = { sentAt: now, display };
  }

  // Prune unbounded growth
  const allEntries = Object.entries(cfg.sentRecipients);
  if (allEntries.length > 10000) {
    allEntries.sort((a, b) => (a[1]?.sentAt || 0) - (b[1]?.sentAt || 0));
    const pruned = allEntries.slice(allEntries.length - 8000);
    cfg.sentRecipients = Object.fromEntries(pruned);
  }

  saveConfigToDisk(safeId, cfg);

  return {
    allowed: true,
    keys,
    display,
    replyText: cfg.replyText,
    imageUrl: trimmedImage,
    sendToGroups: cfg.sendToGroups,
    previousEntries,
  };
}

export function confirmSingleAutoReplySent(
  tenantId: string,
  keys: string[],
  display: string
): SingleReplyPublicConfig {
  const safeId = sanitizeTenantId(tenantId);
  const cfg = loadConfigFromDisk(safeId);
  const sentAt = Date.now();

  for (const k of keys) {
    if (!k) continue;
    inFlightClaims.delete(makeInFlightKey(safeId, k));
    cfg.sentRecipients[k] = { sentAt, display };
  }
  cfg.totalSent = (cfg.totalSent || 0) + 1;
  saveConfigToDisk(safeId, cfg);
  return getSingleReplyPublicConfig(safeId);
}

export function rollbackSingleAutoReplyClaim(
  tenantId: string,
  keys: string[],
  previousEntries: Record<string, SingleReplyRecipientRecord | undefined>
): void {
  const safeId = sanitizeTenantId(tenantId);
  const cfg = loadConfigFromDisk(safeId);

  for (const k of keys) {
    if (!k) continue;
    inFlightClaims.delete(makeInFlightKey(safeId, k));
    const prev = previousEntries?.[k];
    if (prev) {
      cfg.sentRecipients[k] = prev;
    } else {
      delete cfg.sentRecipients[k];
    }
  }
  saveConfigToDisk(safeId, cfg);
}

export function markSingleAutoReplySent(
  tenantId: string,
  keys: string[],
  display: string
): SingleReplyPublicConfig {
  return confirmSingleAutoReplySent(tenantId, keys, display);
}

export function resetSingleReplySentRecipients(tenantId: string): SingleReplyPublicConfig {
  const safeId = sanitizeTenantId(tenantId);
  const cfg = loadConfigFromDisk(safeId);
  cfg.sentRecipients = {};
  for (const key of inFlightClaims.keys()) {
    if (key.startsWith(`${safeId}::`)) {
      inFlightClaims.delete(key);
    }
  }
  saveConfigToDisk(safeId, cfg);
  return getSingleReplyPublicConfig(safeId);
}
