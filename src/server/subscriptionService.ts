import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { adminStore } from './adminStore';
import { AUTHORIZED_ADMIN_EMAILS, isAuthorizedAdminEmail } from './authService';
import { getBotEngine, registerSubscriptionTierResolver } from './botEngine';

export type SubscriptionPlanId = 'mini' | 'pro' | 'business';
export type PaidPackageId = 'pro' | 'business';
export type PackageStatus = 'FREE' | 'ACTIVE' | 'EXPIRED';
export type PaymentRequestStatus = 'PENDING' | 'APPROVED' | 'REJECTED';

export interface BankDetailsConfig {
  bankName: string;
  accountName: string;
  accountNumber: string;
  branchName: string;
  swiftOrCode?: string;
  instructions: string;
}

export interface PackagePricesLkr {
  mini: number;
  pro: number;
  business: number;
}

export interface UserSubscriptionRecord {
  userId: string;
  email: string;
  username: string;
  plan: SubscriptionPlanId;
  status: PackageStatus;
  activatedAt: string | null;
  expiresAt: string | null;
  downgradedAt?: string | null;
  paymentReference: string | null;
  paymentRequestId: string | null;
  remindedMilestones: number[];
  updatedAt: string;
}

export interface ManualPaymentRequest {
  id: string;
  orderRef: string;
  userId: string;
  customerEmail: string;
  customerName: string;
  packageId: PaidPackageId;
  expectedAmountLkr: number;
  transactionReference: string;
  normalizedTransactionRef: string;
  paymentDate: string;
  receiptFileName: string;
  receiptMimeType: string;
  receiptSizeBytes: number;
  receiptSha256: string;
  notes?: string;
  status: PaymentRequestStatus;
  submittedAt: string;
  reviewedAt?: string | null;
  reviewedBy?: string | null;
  rejectionReason?: string | null;
  activatedUntil?: string | null;
}

export interface SubscriptionNotificationItem {
  id: string;
  userId: string;
  email: string;
  title: string;
  message: string;
  type: 'info' | 'success' | 'warning';
  createdAt: string;
  read: boolean;
}

export interface AdminPackageItem {
  id: string;
  tier: SubscriptionPlanId;
  name: string;
  priceLkr: number;
  durationDays: number;
  durationLabel: string;
  slots: number;
  tagline: string;
  enabled: boolean;
  features: string[];
  isSystem: boolean;
}

interface SubscriptionsDbSchema {
  bankDetails: BankDetailsConfig;
  packagePricesLkr: PackagePricesLkr;
  packagesCatalog: AdminPackageItem[];
  subscriptions: Record<string, UserSubscriptionRecord>;
  paymentRequests: ManualPaymentRequest[];
  notifications: SubscriptionNotificationItem[];
  readAdminNotificationIds: string[];
}

const DATA_DIR = path.resolve(process.cwd(), 'data');
const DB_FILE = path.resolve(DATA_DIR, 'subscriptions_db.json');
const RECEIPTS_DIR = path.resolve(DATA_DIR, 'subscription_receipts');

const THIRTY_DAYS_MS = 30 * 24 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

const DEFAULT_BANK_DETAILS: BankDetailsConfig = {
  bankName: 'NSB (National Savings Bank)',
  accountName: 'A.M.Y.N Alahakoon',
  accountNumber: '100156103618',
  branchName: 'eZ Cash: 074 386 5934',
  swiftOrCode: '',
  instructions:
    'NSB (100156103618 - A.M.Y.N Alahakoon) හෝ Dialog eZ Cash (074 386 5934) වෙත නිවැරදි මුදල ගෙවා Payment Reference අංකය සමඟ Receipt (Screenshot / Photo) එක Upload කරන්න.',
};

const DEFAULT_PRICES: PackagePricesLkr = {
  mini: 0,
  pro: 500,
  business: 1000,
};

function buildDefaultPackagesCatalog(prices: PackagePricesLkr): AdminPackageItem[] {
  return [
    {
      id: 'mini',
      tier: 'mini',
      name: 'MINI',
      priceLkr: 0,
      durationDays: 0,
      durationLabel: 'Free Forever',
      slots: 1,
      tagline: 'Starter dashboard & essential WhatsApp bot controls',
      enabled: true,
      features: ['1 WhatsApp Bot Slot', '50 Media & 100 AI Requests / Day', 'Standard Bot Studio'],
      isSystem: true,
    },
    {
      id: 'pro',
      tier: 'pro',
      name: 'PRO',
      priceLkr: prices.pro,
      durationDays: 30,
      durationLabel: '30 Days',
      slots: 5,
      tagline: 'Futuristic neon cyan & purple workspace with full automation',
      enabled: true,
      features: ['5 Bot Slots', '1,000 Media & 5,000 AI / Day', 'Anti-Link & Anti-Spam Guard', 'Call Auto-Reply & Voice'],
      isSystem: true,
    },
    {
      id: 'business',
      tier: 'business',
      name: 'BUSINESS',
      priceLkr: prices.business,
      durationDays: 30,
      durationLabel: '30 Days',
      slots: 25,
      tagline: 'Executive luxury black & gold management hub, Store, Pay APK & Glory Bot',
      enabled: true,
      features: ['25 Bot Slots', 'Unlimited Media & AI Quotas', 'Business Store & YASHI Pay APK', 'FFGlory Auto Orders'],
      isSystem: true,
    },
  ];
}

function createEmptyDb(): SubscriptionsDbSchema {
  return {
    bankDetails: { ...DEFAULT_BANK_DETAILS },
    packagePricesLkr: { ...DEFAULT_PRICES },
    packagesCatalog: buildDefaultPackagesCatalog(DEFAULT_PRICES),
    subscriptions: {},
    paymentRequests: [],
    notifications: [],
    readAdminNotificationIds: [],
  };
}

function normalizeEmail(email?: string): string {
  return String(email || '').trim().toLowerCase();
}

function normalizeUserIdKey(userId?: string, email?: string): string {
  const cleanId = String(userId || '').trim();
  if (cleanId && cleanId !== 'guest' && cleanId !== 'primary' && cleanId !== 'undefined' && cleanId !== 'null') {
    return cleanId;
  }
  const cleanEmail = normalizeEmail(email);
  if (cleanEmail) {
    return `user_${cleanEmail.replace(/[^a-zA-Z0-9_-]/g, '_')}`;
  }
  return 'guest';
}

function normalizeTransactionRef(ref: string): string {
  return String(ref || '')
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '');
}

function detectImageType(buffer: Buffer): { mime: string; ext: string } | null {
  if (buffer.length < 12) return null;
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47
  ) {
    return { mime: 'image/png', ext: 'png' };
  }
  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return { mime: 'image/jpeg', ext: 'jpg' };
  }
  // WEBP: RIFF....WEBP
  if (
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return { mime: 'image/webp', ext: 'webp' };
  }
  return null;
}

class SubscriptionService {
  private db: SubscriptionsDbSchema;

  constructor() {
    this.ensureDirs();
    this.db = this.loadDb();
    registerSubscriptionTierResolver((tenantId) => this.resolveTierForBotTenant(tenantId));
    this.ensureAuthorizedAdminsUnlocked();
    this.runExpiryAndReminderSweep();
  }

  private ensureAdminUnlock(rec: UserSubscriptionRecord): boolean {
    if (!rec.email || !isAuthorizedAdminEmail(rec.email)) {
      return false;
    }
    let changed = false;
    if (rec.plan === 'mini' || rec.status !== 'ACTIVE' || rec.downgradedAt || rec.expiresAt !== null) {
      rec.plan = rec.plan === 'pro' ? 'pro' : 'business';
      rec.status = 'ACTIVE';
      rec.activatedAt = rec.activatedAt || new Date().toISOString();
      rec.expiresAt = null;
      rec.downgradedAt = null;
      rec.remindedMilestones = [];
      rec.updatedAt = new Date().toISOString();
      changed = true;
    }
    try {
      const cust = adminStore.getCustomer(rec.userId) || adminStore.getCustomer(rec.email);
      if (cust && cust.plan !== rec.plan) {
        cust.plan = rec.plan;
        cust.planExpiresAt = undefined;
        adminStore.saveDatabase(adminStore.db);
      }
    } catch {}
    if (changed) {
      this.syncBotTierForUser(rec.userId, rec.plan, rec.email);
    }
    return changed;
  }

  private ensureAuthorizedAdminsUnlocked() {
    let dirty = false;
    const nowIso = new Date().toISOString();
    for (const adminEmail of AUTHORIZED_ADMIN_EMAILS) {
      const cleanEmail = normalizeEmail(adminEmail);
      const existing = this.findRecord(undefined, cleanEmail);
      if (existing) {
        if (this.ensureAdminUnlock(existing)) {
          dirty = true;
        }
      } else {
        const key = normalizeUserIdKey(undefined, cleanEmail);
        this.db.subscriptions[key] = {
          userId: key,
          email: cleanEmail,
          username: cleanEmail.split('@')[0],
          plan: 'business',
          status: 'ACTIVE',
          activatedAt: nowIso,
          expiresAt: null,
          downgradedAt: null,
          paymentReference: 'ADMIN_UNLOCKED',
          paymentRequestId: null,
          remindedMilestones: [],
          updatedAt: nowIso,
        };
        this.ensureAdminUnlock(this.db.subscriptions[key]);
        dirty = true;
      }
    }
    for (const rec of Object.values(this.db.subscriptions)) {
      if (this.ensureAdminUnlock(rec)) {
        dirty = true;
      }
    }
    if (dirty) {
      this.saveDb();
    }
  }

  private ensureDirs() {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    if (!fs.existsSync(RECEIPTS_DIR)) {
      fs.mkdirSync(RECEIPTS_DIR, { recursive: true });
    }
  }

  private loadDb(): SubscriptionsDbSchema {
    try {
      if (fs.existsSync(DB_FILE)) {
        const raw = fs.readFileSync(DB_FILE, 'utf-8');
        const parsed = JSON.parse(raw);
        const parsedBank = parsed.bankDetails || {};
        const isLegacyPlaceholder =
          !parsedBank.accountNumber ||
          parsedBank.accountNumber === '8001234567' ||
          parsedBank.accountNumber === '0000000000' ||
          parsedBank.bankName === 'Commercial Bank of Ceylon' ||
          parsedBank.accountName === 'YASHI HALLS Cloud Holdings';
        const parsedPrices: PackagePricesLkr = {
          mini: 0,
          pro: Number(parsed?.packagePricesLkr?.pro) > 0 ? Number(parsed.packagePricesLkr.pro) : 500,
          business: Number(parsed?.packagePricesLkr?.business) > 0 ? Number(parsed.packagePricesLkr.business) : 1000,
        };
        const defaultCatalog = buildDefaultPackagesCatalog(parsedPrices);
        const existingCatalog = Array.isArray(parsed.packagesCatalog) ? parsed.packagesCatalog : [];
        const mergedCatalog: AdminPackageItem[] =
          existingCatalog.length > 0
            ? existingCatalog.map((item: any) => ({
                id: String(item.id || '').trim() || 'pro',
                tier: item.tier === 'business' || item.tier === 'mini' ? item.tier : item.id === 'business' ? 'business' : item.id === 'mini' ? 'mini' : 'pro',
                name: String(item.name || item.id || 'PRO'),
                priceLkr: item.id === 'mini' ? 0 : Math.max(0, Number(item.priceLkr) || parsedPrices[item.tier === 'business' ? 'business' : 'pro'] || 500),
                durationDays: item.id === 'mini' ? 0 : Math.max(1, Number(item.durationDays) || 30),
                durationLabel: String(item.durationLabel || (item.id === 'mini' ? 'Free Forever' : `${Number(item.durationDays) || 30} Days`)),
                slots: Math.max(1, Number(item.slots) || 1),
                tagline: String(item.tagline || ''),
                enabled: item.enabled !== false,
                features: Array.isArray(item.features) ? item.features.map(String) : [],
                isSystem: Boolean(item.isSystem || item.id === 'mini' || item.id === 'pro' || item.id === 'business'),
              }))
            : defaultCatalog;

        return {
          bankDetails: isLegacyPlaceholder
            ? { ...DEFAULT_BANK_DETAILS }
            : { ...DEFAULT_BANK_DETAILS, ...parsedBank },
          packagePricesLkr: parsedPrices,
          packagesCatalog: mergedCatalog,
          subscriptions: parsed.subscriptions || {},
          paymentRequests: Array.isArray(parsed.paymentRequests) ? parsed.paymentRequests : [],
          notifications: Array.isArray(parsed.notifications) ? parsed.notifications : [],
          readAdminNotificationIds: Array.isArray(parsed.readAdminNotificationIds)
            ? parsed.readAdminNotificationIds.map(String)
            : [],
        };
      }
    } catch (err) {
      console.error('[SubscriptionService] Failed loading DB, initializing fresh:', err);
    }
    const fresh = createEmptyDb();
    this.saveDb(fresh);
    return fresh;
  }

  private saveDb(nextDb?: SubscriptionsDbSchema) {
    const target = nextDb || this.db;
    try {
      this.ensureDirs();
      fs.writeFileSync(DB_FILE, JSON.stringify(target, null, 2), 'utf-8');
    } catch (err) {
      console.error('[SubscriptionService] Failed saving DB:', err);
    }
  }

  private pushNotification(item: Omit<SubscriptionNotificationItem, 'id' | 'createdAt' | 'read'>) {
    const notif: SubscriptionNotificationItem = {
      ...item,
      id: `subnotif-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
      createdAt: new Date().toISOString(),
      read: false,
    };
    this.db.notifications.unshift(notif);
    if (this.db.notifications.length > 500) {
      this.db.notifications = this.db.notifications.slice(0, 500);
    }
  }

  private findRecord(userId?: string, email?: string): UserSubscriptionRecord | null {
    const cleanEmail = normalizeEmail(email);
    const rawId = String(userId || '').trim();
    const key = normalizeUserIdKey(userId, cleanEmail);
    if (this.db.subscriptions[key]) {
      return this.db.subscriptions[key];
    }
    if (rawId && this.db.subscriptions[rawId]) {
      return this.db.subscriptions[rawId];
    }

    const candidateEmails = new Set<string>();
    const candidateIds = new Set<string>();
    if (cleanEmail) candidateEmails.add(cleanEmail);
    if (rawId) candidateIds.add(rawId);
    if (key) candidateIds.add(key);

    try {
      const cust =
        (rawId ? adminStore.getCustomer(rawId) : undefined) ||
        (cleanEmail ? adminStore.getCustomer(cleanEmail) : undefined);
      if (cust) {
        if (cust.email) candidateEmails.add(normalizeEmail(cust.email));
        if (cust.id) candidateIds.add(String(cust.id).trim());
        if (Array.isArray(cust.aliases)) {
          for (const a of cust.aliases) {
            if (typeof a === 'string' && a.trim()) candidateIds.add(a.trim());
          }
        }
      }
    } catch {}

    for (const cid of candidateIds) {
      if (this.db.subscriptions[cid]) {
        return this.db.subscriptions[cid];
      }
    }
    for (const rec of Object.values(this.db.subscriptions)) {
      const recEmail = normalizeEmail(rec.email);
      if (recEmail && candidateEmails.has(recEmail)) {
        return rec;
      }
      if (rec.userId && candidateIds.has(rec.userId)) {
        return rec;
      }
    }
    return null;
  }

  private getAllTenantIdsForRecord(rec: { userId?: string; email?: string }): string[] {
    const ids = new Set<string>();
    const add = (val?: string) => {
      const clean = String(val || '').trim();
      if (
        clean &&
        clean !== 'guest' &&
        clean !== 'default' &&
        clean !== 'primary' &&
        clean !== 'undefined' &&
        clean !== 'null'
      ) {
        ids.add(clean);
      }
    };

    const cleanEmail = normalizeEmail(rec.email);
    add(rec.userId);
    if (cleanEmail) {
      add(`user_${cleanEmail.replace(/[^a-zA-Z0-9_-]/g, '_')}`);
    }
    try {
      const cust =
        (rec.userId ? adminStore.getCustomer(rec.userId) : undefined) ||
        (cleanEmail ? adminStore.getCustomer(cleanEmail) : undefined);
      if (cust) {
        add(cust.id);
        if (Array.isArray(cust.aliases)) {
          for (const a of cust.aliases) {
            add(a);
          }
        }
      }
    } catch {}

    return Array.from(ids);
  }

  private resolveTierForBotTenant(tenantId: string): SubscriptionPlanId | null {
    const rawTenant = String(tenantId || '').trim();
    if (!rawTenant) return null;
    const baseId = rawTenant.replace(/__(business|autoreply)$/, '');
    if (!baseId || baseId === 'primary' || baseId === 'default' || baseId === 'guest') {
      return null;
    }

    let resolvedEmail = '';
    try {
      const cust = adminStore.getCustomer(baseId);
      if (cust?.email) {
        resolvedEmail = normalizeEmail(cust.email);
      }
    } catch {}

    const rec = this.findRecord(baseId, resolvedEmail || undefined);
    const effectiveEmail = resolvedEmail || normalizeEmail(rec?.email);
    const isAdmin = Boolean(effectiveEmail && isAuthorizedAdminEmail(effectiveEmail));
    return this.getEffectiveTier(baseId, effectiveEmail || undefined, isAdmin);
  }

  private ensureRecord(userId: string, email: string, username?: string): UserSubscriptionRecord {
    const existing = this.findRecord(userId, email);
    const cleanEmail = normalizeEmail(email);
    const key = normalizeUserIdKey(userId, cleanEmail);
    const isAdminEmail = Boolean(cleanEmail && isAuthorizedAdminEmail(cleanEmail));
    if (existing) {
      let changed = false;
      if (cleanEmail && existing.email !== cleanEmail) {
        existing.email = cleanEmail;
        changed = true;
      }
      if (username && username.trim() && existing.username !== username.trim()) {
        existing.username = username.trim();
        changed = true;
      }
      if (this.ensureAdminUnlock(existing)) {
        changed = true;
      }
      if (changed) {
        existing.updatedAt = new Date().toISOString();
        this.saveDb();
      }
      return existing;
    }

    const nowIso = new Date().toISOString();
    const record: UserSubscriptionRecord = {
      userId: key,
      email: cleanEmail,
      username: username?.trim() || (cleanEmail ? cleanEmail.split('@')[0] : 'Customer'),
      plan: isAdminEmail ? 'business' : 'mini',
      status: isAdminEmail ? 'ACTIVE' : 'FREE',
      activatedAt: isAdminEmail ? nowIso : null,
      expiresAt: null,
      downgradedAt: null,
      paymentReference: isAdminEmail ? 'ADMIN_UNLOCKED' : null,
      paymentRequestId: null,
      remindedMilestones: [],
      updatedAt: nowIso,
    };
    this.db.subscriptions[key] = record;
    if (isAdminEmail) {
      this.ensureAdminUnlock(record);
    }
    this.saveDb();
    return record;
  }

  private syncBotTierForUser(userId: string, plan: SubscriptionPlanId, email?: string) {
    try {
      const tenantIds = this.getAllTenantIdsForRecord({ userId, email });
      if (tenantIds.length === 0) {
        tenantIds.push(normalizeUserIdKey(userId, email));
      }
      for (const safeId of tenantIds) {
        const engine = getBotEngine(safeId);
        if (engine && engine.state?.config?.plan !== plan) {
          engine.setPlan(plan);
          engine.saveConfigToFile();
        }
        const bizId = `${safeId}__business`;
        const bizDir = path.resolve(process.cwd(), 'data', 'sessions', bizId);
        if (plan === 'business') {
          const bizEngine = getBotEngine(bizId);
          if (bizEngine && bizEngine.state?.config?.plan !== 'business') {
            bizEngine.setPlan('business');
            bizEngine.saveConfigToFile();
          }
        } else if (fs.existsSync(bizDir)) {
          const bizEngine = getBotEngine(bizId);
          if (bizEngine && bizEngine.state?.config?.plan === 'business') {
            bizEngine.setPlan('mini');
            bizEngine.saveConfigToFile();
          }
        }
      }
    } catch (err) {
      console.warn('[SubscriptionService] syncBotTier warning:', err);
    }
  }

  private evaluateSingleRecord(rec: UserSubscriptionRecord): boolean {
    let dirty = false;
    const nowMs = Date.now();
    const isAdminRec = Boolean(rec.email && isAuthorizedAdminEmail(rec.email));
    if (isAdminRec) {
      return this.ensureAdminUnlock(rec);
    }

    if (rec.plan !== 'mini') {
      const expMs = rec.expiresAt ? Date.parse(rec.expiresAt) : NaN;
      const missingOrExpired =
        rec.status !== 'ACTIVE' || Number.isNaN(expMs) || expMs <= nowMs;

      if (missingOrExpired) {
        const oldPlan = rec.plan;
        rec.plan = 'mini';
        rec.status = 'EXPIRED';
        rec.downgradedAt = new Date(nowMs).toISOString();
        rec.updatedAt = new Date(nowMs).toISOString();
        dirty = true;

        this.pushNotification({
          userId: rec.userId,
          email: rec.email,
          title: `${oldPlan.toUpperCase()} Subscription Expired`,
          message: `Your 30-day ${oldPlan.toUpperCase()} subscription has expired. Your account was automatically downgraded to MINI (Free). Renew anytime to restore access.`,
          type: 'warning',
        });

        try {
          const cust = adminStore.getCustomer(rec.userId) || adminStore.getCustomer(rec.email);
          if (cust) {
            cust.plan = 'mini';
            cust.planExpiresAt = rec.expiresAt || new Date(nowMs).toISOString();
            adminStore.saveDatabase(adminStore.db);
          }
          adminStore.addAuditLog(
            'system',
            'SUBSCRIPTION_EXPIRED_DOWNGRADE',
            `Auto-downgraded ${rec.email} from ${oldPlan.toUpperCase()} to MINI after expiry (${rec.expiresAt || 'no-expiry'})`,
            rec.userId
          );
        } catch {}

        this.syncBotTierForUser(rec.userId, 'mini', rec.email);
      } else if (!Number.isNaN(expMs) && expMs > nowMs) {
        const daysRemaining = Math.ceil((expMs - nowMs) / DAY_MS);
        const milestones = [7, 3, 1];
        for (const m of milestones) {
          if (daysRemaining <= m && !rec.remindedMilestones.includes(m)) {
            rec.remindedMilestones.push(m);
            rec.updatedAt = new Date(nowMs).toISOString();
            dirty = true;
            this.pushNotification({
              userId: rec.userId,
              email: rec.email,
              title: `Renewal Reminder: ${daysRemaining} ${daysRemaining === 1 ? 'Day' : 'Days'} Left`,
              message: `Your YASHI HALLS ${rec.plan.toUpperCase()} subscription expires on ${new Date(expMs).toLocaleDateString()}. Submit a renewal payment before expiry to avoid automatic downgrade to MINI.`,
              type: 'warning',
            });
          }
        }
      }
    }

    return dirty;
  }

  public runExpiryAndReminderSweep(): { checked: number; updated: number } {
    let updated = 0;
    const records = Object.values(this.db.subscriptions);
    for (const rec of records) {
      if (this.evaluateSingleRecord(rec)) {
        updated++;
      }
    }
    if (updated > 0) {
      this.saveDb();
    }
    return { checked: records.length, updated };
  }

  public formatSubscriptionSummary(rec: UserSubscriptionRecord) {
    if (rec.email && isAuthorizedAdminEmail(rec.email)) {
      const activePlan: SubscriptionPlanId = rec.plan === 'pro' ? 'pro' : 'business';
      return {
        userId: rec.userId,
        email: rec.email,
        username: rec.username,
        plan: activePlan,
        status: 'ACTIVE' as PackageStatus,
        activatedAt: rec.activatedAt || rec.updatedAt,
        expiresAt: null,
        downgradedAt: null,
        paymentReference: rec.paymentReference || 'ADMIN_UNLOCKED',
        paymentRequestId: rec.paymentRequestId,
        daysRemaining: 9999,
        hoursRemaining: 9999 * 24,
        isExpiringSoon: false,
        renewalReminderMessage: null,
      };
    }

    const nowMs = Date.now();
    const expMs = rec.expiresAt ? Date.parse(rec.expiresAt) : NaN;
    const hasValidPaid =
      rec.plan !== 'mini' &&
      rec.status === 'ACTIVE' &&
      !Number.isNaN(expMs) &&
      expMs > nowMs;

    const remainingMs = hasValidPaid ? Math.max(0, expMs - nowMs) : 0;
    const daysRemaining = hasValidPaid ? Math.ceil(remainingMs / DAY_MS) : 0;
    const hoursRemaining = hasValidPaid ? Math.ceil(remainingMs / (60 * 60 * 1000)) : 0;

    return {
      userId: rec.userId,
      email: rec.email,
      username: rec.username,
      plan: hasValidPaid ? rec.plan : 'mini',
      status: hasValidPaid ? 'ACTIVE' : rec.status === 'EXPIRED' ? 'EXPIRED' : 'FREE',
      activatedAt: rec.activatedAt,
      expiresAt: rec.expiresAt,
      downgradedAt: rec.downgradedAt || null,
      paymentReference: rec.paymentReference,
      paymentRequestId: rec.paymentRequestId,
      daysRemaining,
      hoursRemaining,
      isExpiringSoon: hasValidPaid && daysRemaining <= 5,
      renewalReminderMessage:
        hasValidPaid && daysRemaining <= 7
          ? `Your ${rec.plan.toUpperCase()} plan expires in ${daysRemaining} ${daysRemaining === 1 ? 'day' : 'days'}. Renew now to keep uninterrupted access.`
          : null,
    };
  }

  public getPublicBillingConfig(includeBankDetails = true) {
    return {
      bankDetails: includeBankDetails ? { ...this.db.bankDetails } : null,
      packagePricesLkr: { ...this.db.packagePricesLkr },
      packages: (this.db.packagesCatalog || buildDefaultPackagesCatalog(this.db.packagePricesLkr)).map((p) => ({
        ...p,
      })),
    };
  }

  public getPackagesCatalog(): AdminPackageItem[] {
    return (this.db.packagesCatalog || buildDefaultPackagesCatalog(this.db.packagePricesLkr)).map((p) => ({
      ...p,
    }));
  }

  public upsertPackage(
    input: {
      id?: string;
      tier?: SubscriptionPlanId;
      name: string;
      priceLkr: number;
      durationDays: number;
      slots?: number;
      tagline?: string;
      enabled?: boolean;
      features?: string[];
    },
    adminEmail: string
  ): { success: boolean; message: string; package?: AdminPackageItem; packages?: AdminPackageItem[] } {
    const cleanName = String(input.name || '').trim().slice(0, 60);
    if (!cleanName) {
      return { success: false, message: 'Package name is required.' };
    }

    const existingId = String(input.id || '').trim().toLowerCase();
    const isSystemPkg = existingId === 'mini' || existingId === 'pro' || existingId === 'business';
    const rawTier =
      existingId === 'mini'
        ? 'mini'
        : existingId === 'business'
        ? 'business'
        : existingId === 'pro'
        ? 'pro'
        : input.tier === 'business'
        ? 'business'
        : input.tier === 'mini'
        ? 'mini'
        : 'pro';

    const priceLkr = rawTier === 'mini' && existingId === 'mini' ? 0 : Math.max(0, Math.round(Number(input.priceLkr) || 0));
    if (rawTier !== 'mini' && priceLkr <= 0) {
      return { success: false, message: 'Paid package price (LKR) must be greater than 0.' };
    }

    const durationDays =
      existingId === 'mini'
        ? 0
        : Math.max(1, Math.min(3650, Math.round(Number(input.durationDays) || 30)));
    const slots = Math.max(1, Math.min(500, Math.round(Number(input.slots) || (rawTier === 'business' ? 25 : rawTier === 'pro' ? 5 : 1))));
    const tagline = String(input.tagline || '').trim().slice(0, 200) || `${cleanName} automated workspace`;
    const features = Array.isArray(input.features)
      ? input.features.map((f) => String(f || '').trim()).filter(Boolean).slice(0, 12)
      : [];

    const pkgId = existingId || `pkg_${cleanName.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 24)}_${crypto.randomBytes(2).toString('hex')}`;
    const durationLabel = durationDays === 0 ? 'Free Forever' : `${durationDays} ${durationDays === 1 ? 'Day' : 'Days'}`;

    const item: AdminPackageItem = {
      id: pkgId,
      tier: rawTier,
      name: cleanName,
      priceLkr,
      durationDays,
      durationLabel,
      slots,
      tagline,
      enabled: input.enabled !== false,
      features,
      isSystem: isSystemPkg,
    };

    const idx = this.db.packagesCatalog.findIndex((p) => p.id === pkgId);
    if (idx >= 0) {
      this.db.packagesCatalog[idx] = {
        ...this.db.packagesCatalog[idx],
        ...item,
        features: features.length > 0 ? features : this.db.packagesCatalog[idx].features,
      };
    } else {
      this.db.packagesCatalog.push(item);
    }

    if (pkgId === 'pro') {
      this.db.packagePricesLkr.pro = priceLkr;
    } else if (pkgId === 'business') {
      this.db.packagePricesLkr.business = priceLkr;
    }

    try {
      adminStore.addAuditLog(
        adminEmail,
        idx >= 0 ? 'ADMIN_UPDATE_PACKAGE' : 'ADMIN_CREATE_PACKAGE',
        `${idx >= 0 ? 'Updated' : 'Created'} package "${cleanName}" (${pkgId}) — LKR ${priceLkr} / ${durationDays}d (${item.enabled ? 'ENABLED' : 'DISABLED'})`,
        pkgId
      );
    } catch {}

    this.saveDb();
    return {
      success: true,
      message: `Package "${cleanName}" saved successfully.`,
      package: this.db.packagesCatalog.find((p) => p.id === pkgId),
      packages: this.getPackagesCatalog(),
    };
  }

  public togglePackageEnabled(
    packageId: string,
    enabled: boolean,
    adminEmail: string
  ): { success: boolean; message: string; package?: AdminPackageItem; packages?: AdminPackageItem[] } {
    const cleanId = String(packageId || '').trim().toLowerCase();
    const target = this.db.packagesCatalog.find((p) => p.id.toLowerCase() === cleanId);
    if (!target) {
      return { success: false, message: 'Package not found.' };
    }
    if (target.id === 'mini' && !enabled) {
      return { success: false, message: 'Default free MINI package cannot be disabled.' };
    }
    target.enabled = Boolean(enabled);
    try {
      adminStore.addAuditLog(
        adminEmail,
        'ADMIN_TOGGLE_PACKAGE',
        `${enabled ? 'Enabled' : 'Disabled'} package "${target.name}" (${target.id})`,
        target.id
      );
    } catch {}
    this.saveDb();
    return {
      success: true,
      message: `${target.name} ${enabled ? 'enabled' : 'disabled'}.`,
      package: { ...target },
      packages: this.getPackagesCatalog(),
    };
  }

  public getUserSubscriptionView(userId: string, email: string, username?: string) {
    const rec = this.ensureRecord(userId, email, username);
    if (this.evaluateSingleRecord(rec)) {
      this.saveDb();
    }
    const cleanEmail = normalizeEmail(email);
    const userRequests = this.db.paymentRequests
      .filter(
        (r) =>
          r.userId === rec.userId ||
          (cleanEmail && normalizeEmail(r.customerEmail) === cleanEmail)
      )
      .map((r) => ({
        ...r,
        receiptUrl: `/api/subscriptions/receipts/${encodeURIComponent(r.receiptFileName)}`,
      }));

    const userNotifications = this.db.notifications
      .filter(
        (n) =>
          n.userId === rec.userId ||
          (cleanEmail && normalizeEmail(n.email) === cleanEmail)
      )
      .slice(0, 20);

    return {
      subscription: this.formatSubscriptionSummary(rec),
      requests: userRequests,
      notifications: userNotifications,
      billingConfig: this.getPublicBillingConfig(),
    };
  }

  public getEffectiveTier(userId: string, email?: string, isAdmin = false): SubscriptionPlanId {
    if (isAdmin || (email && isAuthorizedAdminEmail(email))) {
      return 'business';
    }
    const rec = this.findRecord(userId, email);
    if (!rec) return 'mini';
    if (this.evaluateSingleRecord(rec)) {
      this.saveDb();
    }
    return this.formatSubscriptionSummary(rec).plan;
  }

  public setAdminActivePlanPreference(
    userId: string,
    email: string,
    username: string | undefined,
    plan: PaidPackageId
  ) {
    if (!isAuthorizedAdminEmail(email)) return null;
    const rec = this.ensureRecord(userId, email, username);
    rec.plan = plan;
    rec.status = 'ACTIVE';
    rec.expiresAt = null;
    rec.downgradedAt = null;
    rec.updatedAt = new Date().toISOString();
    this.syncBotTierForUser(rec.userId, plan, rec.email);
    this.saveDb();
    return this.formatSubscriptionSummary(rec);
  }

  public markNotificationRead(userId: string, email: string, notifId: string) {
    const cleanEmail = normalizeEmail(email);
    const target = this.db.notifications.find(
      (n) =>
        n.id === notifId &&
        (n.userId === userId || (cleanEmail && normalizeEmail(n.email) === cleanEmail))
    );
    if (target) {
      target.read = true;
      this.saveDb();
    }
    return Boolean(target);
  }

  public submitManualPayment(params: {
    userId: string;
    email: string;
    username: string;
    packageId: string;
    transactionReference: string;
    paymentDate: string;
    receiptBase64: string;
    notes?: string;
  }): { statusCode: number; success: boolean; message: string; request?: any } {
    const rawPkg = String(params.packageId || '').trim().toLowerCase();
    const catalogPkg = this.db.packagesCatalog.find((p) => p.id.toLowerCase() === rawPkg);
    const resolvedTier: PaidPackageId | null =
      rawPkg === 'pro' || catalogPkg?.tier === 'pro'
        ? 'pro'
        : rawPkg === 'business' || catalogPkg?.tier === 'business'
        ? 'business'
        : null;

    if (!resolvedTier) {
      return {
        statusCode: 400,
        success: false,
        message: 'Invalid package selected. Choose an active PRO or BUSINESS package.',
      };
    }
    if (catalogPkg && catalogPkg.enabled === false) {
      return {
        statusCode: 400,
        success: false,
        message: `${catalogPkg.name} package is currently disabled by administrator.`,
      };
    }
    const pkg = resolvedTier;

    const cleanEmail = normalizeEmail(params.email);
    if (!cleanEmail) {
      return { statusCode: 400, success: false, message: 'Authenticated account email is required.' };
    }

    const txRef = String(params.transactionReference || '').trim();
    const normTxRef = normalizeTransactionRef(txRef);
    if (txRef.length < 4 || txRef.length > 80 || normTxRef.length < 4) {
      return {
        statusCode: 400,
        success: false,
        message: 'Enter a valid bank transaction reference (4–80 characters).',
      };
    }

    const cleanDate = String(params.paymentDate || '').trim();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(cleanDate)) {
      return {
        statusCode: 400,
        success: false,
        message: 'Select a valid payment date (YYYY-MM-DD).',
      };
    }

    const rawBase64 = String(params.receiptBase64 || '').trim();
    if (!rawBase64) {
      return {
        statusCode: 400,
        success: false,
        message: 'Payment receipt screenshot image is required.',
      };
    }

    const cleanBase64 = rawBase64.replace(/^data:image\/[a-zA-Z0-9.+-]+;base64,/, '');
    const buffer = Buffer.from(cleanBase64, 'base64');
    if (buffer.length < 512) {
      return {
        statusCode: 400,
        success: false,
        message: 'Uploaded receipt image appears corrupted or too small.',
      };
    }
    if (buffer.length > 5 * 1024 * 1024) {
      return {
        statusCode: 400,
        success: false,
        message: 'Receipt screenshot must be 5 MB or smaller.',
      };
    }

    const imgType = detectImageType(buffer);
    if (!imgType) {
      return {
        statusCode: 400,
        success: false,
        message: 'Invalid image format. Upload a PNG, JPG, or WEBP screenshot.',
      };
    }

    const sha256 = crypto.createHash('sha256').update(buffer).digest('hex');

    // Anti-duplicate guard: reject identical receipt image OR identical transaction reference
    const dupHash = this.db.paymentRequests.find(
      (r) => r.receiptSha256 === sha256 && (r.status === 'PENDING' || r.status === 'APPROVED')
    );
    if (dupHash) {
      return {
        statusCode: 409,
        success: false,
        message: `Duplicate payment receipt blocked (${dupHash.orderRef}). This receipt screenshot has already been submitted.`,
      };
    }

    const dupRef = this.db.paymentRequests.find(
      (r) => r.normalizedTransactionRef === normTxRef && (r.status === 'PENDING' || r.status === 'APPROVED')
    );
    if (dupRef) {
      return {
        statusCode: 409,
        success: false,
        message: `Duplicate transaction reference blocked (${dupRef.orderRef}). Transaction reference "${txRef}" was already used.`,
      };
    }

    const rec = this.ensureRecord(params.userId, cleanEmail, params.username);
    const pendingCountForUser = this.db.paymentRequests.filter(
      (r) =>
        r.status === 'PENDING' &&
        (r.userId === rec.userId || normalizeEmail(r.customerEmail) === cleanEmail)
    ).length;
    if (pendingCountForUser >= 3) {
      return {
        statusCode: 429,
        success: false,
        message: 'You already have 3 pending payment requests awaiting review. Please wait for admin approval.',
      };
    }

    // Store receipt securely with server-generated safe filename
    this.ensureDirs();
    const safeFileName = `rcp_${Date.now()}_${crypto.randomBytes(6).toString('hex')}.${imgType.ext}`;
    const destPath = path.resolve(RECEIPTS_DIR, safeFileName);
    if (!destPath.startsWith(RECEIPTS_DIR + path.sep)) {
      return { statusCode: 400, success: false, message: 'Invalid storage path.' };
    }
    fs.writeFileSync(destPath, buffer);

    // Server-authoritative LKR amount & duration calculation
    const expectedAmountLkr =
      catalogPkg && catalogPkg.priceLkr > 0
        ? Number(catalogPkg.priceLkr)
        : Number(this.db.packagePricesLkr[pkg]);
    const packageDurationDays =
      catalogPkg && catalogPkg.durationDays > 0 ? Number(catalogPkg.durationDays) : 30;
    const reqId = `subreq-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`;
    const orderRef = `YH-SUB-${Date.now().toString().slice(-6)}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;

    const requestRecord: ManualPaymentRequest & { packageName?: string; durationDays?: number } = {
      id: reqId,
      orderRef,
      userId: rec.userId,
      customerEmail: cleanEmail,
      customerName: rec.username,
      packageId: pkg,
      packageName: catalogPkg?.name || pkg.toUpperCase(),
      durationDays: packageDurationDays,
      expectedAmountLkr,
      transactionReference: txRef,
      normalizedTransactionRef: normTxRef,
      paymentDate: cleanDate,
      receiptFileName: safeFileName,
      receiptMimeType: imgType.mime,
      receiptSizeBytes: buffer.length,
      receiptSha256: sha256,
      notes: String(params.notes || '').trim().slice(0, 300),
      status: 'PENDING',
      submittedAt: new Date().toISOString(),
      reviewedAt: null,
      reviewedBy: null,
      rejectionReason: null,
      activatedUntil: null,
    };

    this.db.paymentRequests.unshift(requestRecord);
    this.pushNotification({
      userId: rec.userId,
      email: cleanEmail,
      title: `Payment Submitted (${orderRef})`,
      message: `Your LKR ${expectedAmountLkr.toLocaleString()} manual bank transfer receipt for YASHI HALLS ${pkg.toUpperCase()} is now PENDING admin verification.`,
      type: 'info',
    });

    try {
      adminStore.syncCustomer(rec.userId, cleanEmail, rec.username);
      adminStore.addAuditLog(
        cleanEmail,
        'SUBSCRIPTION_PAYMENT_SUBMITTED',
        `Submitted ${pkg.toUpperCase()} payment request ${orderRef} (LKR ${expectedAmountLkr}, TxRef: ${txRef})`,
        reqId
      );
    } catch {}

    this.saveDb();

    return {
      statusCode: 201,
      success: true,
      message: 'Payment receipt submitted successfully. Your subscription will activate for 30 days once approved by an admin.',
      request: {
        ...requestRecord,
        receiptUrl: `/api/subscriptions/receipts/${encodeURIComponent(requestRecord.receiptFileName)}`,
      },
    };
  }

  public reviewPaymentRequest(params: {
    requestId: string;
    action: 'APPROVE' | 'REJECT';
    adminEmail: string;
    rejectionReason?: string;
  }): { statusCode: number; success: boolean; message: string; request?: any; subscription?: any } {
    const req = this.db.paymentRequests.find(
      (r) => r.id === params.requestId || r.orderRef === params.requestId
    );
    if (!req) {
      return { statusCode: 404, success: false, message: 'Payment request not found.' };
    }
    if (req.status !== 'PENDING') {
      return {
        statusCode: 400,
        success: false,
        message: `This payment request is already ${req.status} and cannot be processed twice.`,
      };
    }

    const nowIso = new Date().toISOString();

    if (params.action === 'REJECT') {
      req.status = 'REJECTED';
      req.reviewedAt = nowIso;
      req.reviewedBy = params.adminEmail;
      req.rejectionReason =
        String(params.rejectionReason || '').trim().slice(0, 300) ||
        'Payment could not be verified. Please contact support or resubmit a valid receipt.';

      this.pushNotification({
        userId: req.userId,
        email: req.customerEmail,
        title: `Payment Rejected (${req.orderRef})`,
        message: `Your ${req.packageId.toUpperCase()} payment request was rejected: ${req.rejectionReason}`,
        type: 'warning',
      });

      try {
        adminStore.addAuditLog(
          params.adminEmail,
          'SUBSCRIPTION_PAYMENT_REJECTED',
          `Rejected ${req.orderRef} (${req.customerEmail}) — Reason: ${req.rejectionReason}`,
          req.id
        );
      } catch {}

      this.saveDb();
      return {
        statusCode: 200,
        success: true,
        message: `Payment request ${req.orderRef} rejected.`,
        request: {
          ...req,
          receiptUrl: `/api/subscriptions/receipts/${encodeURIComponent(req.receiptFileName)}`,
        },
      };
    }

    // APPROVE path — Double-check duplicate hash/ref hasn't been approved via another record
    const alreadyApproved = this.db.paymentRequests.find(
      (r) =>
        r.id !== req.id &&
        r.status === 'APPROVED' &&
        (r.receiptSha256 === req.receiptSha256 ||
          r.normalizedTransactionRef === req.normalizedTransactionRef)
    );
    if (alreadyApproved) {
      return {
        statusCode: 409,
        success: false,
        message: `Duplicate conflict: receipt or transaction reference was already approved under ${alreadyApproved.orderRef}.`,
      };
    }

    const rec = this.ensureRecord(req.userId, req.customerEmail, req.customerName);
    const nowMs = Date.now();
    const currentExpMs = rec.expiresAt ? Date.parse(rec.expiresAt) : 0;
    const isExtendingSameTier =
      rec.plan === req.packageId &&
      rec.status === 'ACTIVE' &&
      !Number.isNaN(currentExpMs) &&
      currentExpMs > nowMs;

    const baseStartMs = isExtendingSameTier ? currentExpMs : nowMs;
    const pkgCatalog = this.db.packagesCatalog.find((p) => p.id === req.packageId);
    const reqDurationDays = Math.max(
      1,
      Number((req as any).durationDays || pkgCatalog?.durationDays || 30)
    );
    const expiresAtIso = new Date(baseStartMs + reqDurationDays * DAY_MS).toISOString();

    req.status = 'APPROVED';
    req.reviewedAt = nowIso;
    req.reviewedBy = params.adminEmail;
    req.activatedUntil = expiresAtIso;

    rec.plan = req.packageId;
    rec.status = 'ACTIVE';
    rec.activatedAt = isExtendingSameTier && rec.activatedAt ? rec.activatedAt : nowIso;
    rec.expiresAt = expiresAtIso;
    rec.downgradedAt = null;
    rec.paymentReference = req.transactionReference;
    rec.paymentRequestId = req.id;
    rec.remindedMilestones = [];
    rec.updatedAt = nowIso;

    this.pushNotification({
      userId: rec.userId,
      email: rec.email,
      title: `${req.packageId.toUpperCase()} Package Activated (${reqDurationDays} Days)`,
      message: `Admin verified payment ${req.orderRef} (Ref: ${req.transactionReference}). Your YASHI HALLS ${req.packageId.toUpperCase()} dashboard & features are active until ${new Date(expiresAtIso).toLocaleDateString()}.`,
      type: 'success',
    });

    try {
      const cust = adminStore.syncCustomer(rec.userId, rec.email, rec.username, req.packageId);
      cust.plan = req.packageId;
      cust.planActivatedAt = rec.activatedAt;
      cust.planExpiresAt = rec.expiresAt;
      adminStore.saveDatabase(adminStore.db);
      adminStore.addAuditLog(
        params.adminEmail,
        'SUBSCRIPTION_PAYMENT_APPROVED',
        `Approved ${req.orderRef} for ${rec.email} -> Activated ${req.packageId.toUpperCase()} (${reqDurationDays}d) until ${expiresAtIso} (LKR ${req.expectedAmountLkr})`,
        req.id
      );
    } catch {}

    this.syncBotTierForUser(rec.userId, req.packageId, rec.email);
    this.saveDb();

    return {
      statusCode: 200,
      success: true,
      message: `Approved ${req.orderRef}. ${req.customerEmail} activated on ${req.packageId.toUpperCase()} for ${reqDurationDays} days.`,
      request: {
        ...req,
        receiptUrl: `/api/subscriptions/receipts/${encodeURIComponent(req.receiptFileName)}`,
      },
      subscription: this.formatSubscriptionSummary(rec),
    };
  }

  public adminUpdateConfig(
    params: {
      bankDetails?: Partial<BankDetailsConfig>;
      packagePricesLkr?: { pro?: number; business?: number };
    },
    adminEmail: string
  ) {
    if (params.bankDetails) {
      const b = params.bankDetails;
      this.db.bankDetails = {
        bankName: String(b.bankName ?? this.db.bankDetails.bankName).trim().slice(0, 120),
        accountName: String(b.accountName ?? this.db.bankDetails.accountName).trim().slice(0, 120),
        accountNumber: String(b.accountNumber ?? this.db.bankDetails.accountNumber).trim().slice(0, 60),
        branchName: String(b.branchName ?? this.db.bankDetails.branchName).trim().slice(0, 120),
        swiftOrCode: String(b.swiftOrCode ?? this.db.bankDetails.swiftOrCode ?? '').trim().slice(0, 40),
        instructions: String(b.instructions ?? this.db.bankDetails.instructions).trim().slice(0, 600),
      };
    }

    if (params.packagePricesLkr) {
      const proVal = Number(params.packagePricesLkr.pro);
      const bizVal = Number(params.packagePricesLkr.business);
      if (!Number.isNaN(proVal) && proVal >= 1 && proVal <= 1000000) {
        this.db.packagePricesLkr.pro = Math.round(proVal);
        const proPkg = this.db.packagesCatalog.find((p) => p.id === 'pro');
        if (proPkg) proPkg.priceLkr = Math.round(proVal);
      }
      if (!Number.isNaN(bizVal) && bizVal >= 1 && bizVal <= 1000000) {
        this.db.packagePricesLkr.business = Math.round(bizVal);
        const bizPkg = this.db.packagesCatalog.find((p) => p.id === 'business');
        if (bizPkg) bizPkg.priceLkr = Math.round(bizVal);
      }
      this.db.packagePricesLkr.mini = 0;
    }

    try {
      adminStore.addAuditLog(
        adminEmail,
        'UPDATE_SUBSCRIPTION_BILLING_CONFIG',
        `Updated bank details & monthly prices (PRO: LKR ${this.db.packagePricesLkr.pro}, BUSINESS: LKR ${this.db.packagePricesLkr.business})`
      );
    } catch {}

    this.saveDb();
    return this.getPublicBillingConfig();
  }

  public computeRevenueAnalytics() {
    const approved = this.db.paymentRequests.filter((r) => r.status === 'APPROVED');
    const now = new Date();
    const todayKey = now.toISOString().slice(0, 10);
    const currentMonthKey = now.toISOString().slice(0, 7);
    const weekAgoMs = Date.now() - 7 * DAY_MS;

    const getEventIso = (r: ManualPaymentRequest) => r.reviewedAt || r.submittedAt;
    const getEventMs = (r: ManualPaymentRequest) => {
      const ts = Date.parse(getEventIso(r));
      return Number.isNaN(ts) ? Date.now() : ts;
    };

    let proRevenueLkr = 0;
    let businessRevenueLkr = 0;
    let dailyTodayLkr = 0;
    let weeklyTotalLkr = 0;
    let monthlyTotalLkr = 0;

    for (const r of approved) {
      const amt = Number(r.expectedAmountLkr) || 0;
      if (r.packageId === 'business') {
        businessRevenueLkr += amt;
      } else {
        proRevenueLkr += amt;
      }
      const evIso = getEventIso(r);
      const evMs = getEventMs(r);
      if (evIso.slice(0, 10) === todayKey) {
        dailyTodayLkr += amt;
      }
      if (evMs >= weekAgoMs) {
        weeklyTotalLkr += amt;
      }
      if (evIso.slice(0, 7) === currentMonthKey) {
        monthlyTotalLkr += amt;
      }
    }

    // Last 14 days daily buckets
    const dailyMap = new Map<string, { totalLkr: number; proLkr: number; businessLkr: number; count: number; label: string }>();
    for (let i = 13; i >= 0; i--) {
      const d = new Date(Date.now() - i * DAY_MS);
      const key = d.toISOString().slice(0, 10);
      const label = d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
      dailyMap.set(key, { totalLkr: 0, proLkr: 0, businessLkr: 0, count: 0, label });
    }
    for (const r of approved) {
      const key = getEventIso(r).slice(0, 10);
      const bucket = dailyMap.get(key);
      if (bucket) {
        const amt = Number(r.expectedAmountLkr) || 0;
        bucket.totalLkr += amt;
        if (r.packageId === 'business') bucket.businessLkr += amt;
        else bucket.proLkr += amt;
        bucket.count += 1;
      }
    }
    const dailySeries = Array.from(dailyMap.entries()).map(([dateKey, b]) => ({
      dateKey,
      ...b,
    }));

    // Last 8 weeks weekly buckets
    const weeklySeries: Array<{ label: string; dateKey: string; totalLkr: number; proLkr: number; businessLkr: number; count: number }> = [];
    for (let w = 7; w >= 0; w--) {
      const endMs = Date.now() - w * 7 * DAY_MS;
      const startMs = endMs - 7 * DAY_MS;
      const startDate = new Date(startMs);
      const label = `${startDate.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}`;
      const dateKey = startDate.toISOString().slice(0, 10);
      let totalLkr = 0;
      let proLkr = 0;
      let businessLkr = 0;
      let count = 0;
      for (const r of approved) {
        const ms = getEventMs(r);
        if (ms > startMs && ms <= endMs) {
          const amt = Number(r.expectedAmountLkr) || 0;
          totalLkr += amt;
          if (r.packageId === 'business') businessLkr += amt;
          else proLkr += amt;
          count += 1;
        }
      }
      weeklySeries.push({ label, dateKey, totalLkr, proLkr, businessLkr, count });
    }

    // Last 12 months monthly buckets
    const monthlyMap = new Map<string, { totalLkr: number; proLkr: number; businessLkr: number; count: number; label: string }>();
    for (let m = 11; m >= 0; m--) {
      const d = new Date(now.getFullYear(), now.getMonth() - m, 1);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      const label = d.toLocaleDateString('en-US', { month: 'short', year: '2-digit' });
      monthlyMap.set(key, { totalLkr: 0, proLkr: 0, businessLkr: 0, count: 0, label });
    }
    for (const r of approved) {
      const key = getEventIso(r).slice(0, 7);
      const bucket = monthlyMap.get(key);
      if (bucket) {
        const amt = Number(r.expectedAmountLkr) || 0;
        bucket.totalLkr += amt;
        if (r.packageId === 'business') bucket.businessLkr += amt;
        else bucket.proLkr += amt;
        bucket.count += 1;
      }
    }
    const monthlySeries = Array.from(monthlyMap.entries()).map(([dateKey, b]) => ({
      dateKey,
      ...b,
    }));

    return {
      totalApprovedLkr: proRevenueLkr + businessRevenueLkr,
      dailyTodayLkr,
      weeklyTotalLkr,
      monthlyTotalLkr,
      proRevenueLkr,
      businessRevenueLkr,
      dailySeries,
      weeklySeries,
      monthlySeries,
    };
  }

  public adminManageSubscription(
    params: {
      userIdOrEmail: string;
      action: 'ACTIVATE' | 'EXTEND' | 'DOWNGRADE';
      plan?: PaidPackageId;
      days?: number;
    },
    adminEmail: string
  ) {
    if (params.action === 'DOWNGRADE') {
      return this.adminForceExpireOrDowngrade(params.userIdOrEmail, adminEmail);
    }

    let rec = this.findRecord(params.userIdOrEmail, params.userIdOrEmail);
    if (!rec) {
      const cust = adminStore.getCustomer(params.userIdOrEmail);
      if (cust) {
        rec = this.ensureRecord(cust.id, cust.email, cust.username);
      } else if (params.userIdOrEmail.includes('@')) {
        rec = this.ensureRecord(params.userIdOrEmail, params.userIdOrEmail);
      }
    }
    if (!rec) return null;

    if (rec.email && isAuthorizedAdminEmail(rec.email)) {
      return this.formatSubscriptionSummary(rec);
    }

    const targetPlan: PaidPackageId =
      params.plan === 'business'
        ? 'business'
        : params.plan === 'pro'
        ? 'pro'
        : rec.plan === 'business'
        ? 'business'
        : 'pro';
    const addDays = Math.max(1, Math.min(3650, Math.round(Number(params.days) || 30)));
    const nowMs = Date.now();
    const nowIso = new Date(nowMs).toISOString();
    const currentExpMs = rec.expiresAt ? Date.parse(rec.expiresAt) : 0;
    const canExtendFromExisting =
      params.action === 'EXTEND' &&
      rec.plan === targetPlan &&
      rec.status === 'ACTIVE' &&
      !Number.isNaN(currentExpMs) &&
      currentExpMs > nowMs;

    const baseStartMs = canExtendFromExisting ? currentExpMs : nowMs;
    const nextExpIso = new Date(baseStartMs + addDays * DAY_MS).toISOString();

    rec.plan = targetPlan;
    rec.status = 'ACTIVE';
    rec.activatedAt = canExtendFromExisting && rec.activatedAt ? rec.activatedAt : nowIso;
    rec.expiresAt = nextExpIso;
    rec.downgradedAt = null;
    rec.paymentReference = rec.paymentReference || `ADMIN_${params.action}`;
    rec.remindedMilestones = [];
    rec.updatedAt = nowIso;

    this.pushNotification({
      userId: rec.userId,
      email: rec.email,
      title: `${targetPlan.toUpperCase()} Subscription ${params.action === 'EXTEND' ? 'Extended' : 'Activated'}`,
      message: `An administrator granted ${addDays} days of ${targetPlan.toUpperCase()} access (valid until ${new Date(nextExpIso).toLocaleDateString()}).`,
      type: 'success',
    });

    try {
      const cust = adminStore.syncCustomer(rec.userId, rec.email, rec.username, targetPlan);
      cust.plan = targetPlan;
      cust.planActivatedAt = rec.activatedAt;
      cust.planExpiresAt = nextExpIso;
      adminStore.saveDatabase(adminStore.db);
      adminStore.addAuditLog(
        adminEmail,
        `ADMIN_${params.action}_SUBSCRIPTION`,
        `${params.action} ${targetPlan.toUpperCase()} (+${addDays}d) for ${rec.email} -> expires ${nextExpIso}`,
        rec.userId
      );
    } catch {}

    this.syncBotTierForUser(rec.userId, targetPlan, rec.email);
    this.saveDb();
    return this.formatSubscriptionSummary(rec);
  }

  public getAdminNotifications(botSnapshot?: {
    disconnectedBots?: Array<{ id: string; botName: string; ownerEmail?: string | null; lastActive?: string }>;
  }) {
    this.runExpiryAndReminderSweep();
    const readSet = new Set(this.db.readAdminNotificationIds || []);
    const items: Array<{
      id: string;
      category: 'payment' | 'user' | 'expiry' | 'bot' | 'security';
      severity: 'info' | 'warning' | 'critical' | 'success';
      title: string;
      message: string;
      timestamp: string;
      read: boolean;
      actionTab: string;
      meta?: Record<string, any>;
    }> = [];

    // 1. Pending manual subscription payment requests
    for (const req of this.db.paymentRequests) {
      if (req.status === 'PENDING') {
        const id = `notif-subpay-${req.id}`;
        items.push({
          id,
          category: 'payment',
          severity: 'warning',
          title: `New ${req.packageId.toUpperCase()} Payment Request (${req.orderRef})`,
          message: `${req.customerEmail} submitted LKR ${req.expectedAmountLkr.toLocaleString()} (Ref: ${req.transactionReference}) awaiting approval.`,
          timestamp: req.submittedAt,
          read: readSet.has(id),
          actionTab: 'payments',
          meta: { requestId: req.id, amountLkr: req.expectedAmountLkr, email: req.customerEmail },
        });
      }
    }

    // 2. Pending legacy purchase requests
    try {
      const pendingPurchases = (adminStore.getPurchaseRequests('PENDING') || []) as any[];
      for (const p of pendingPurchases) {
        const id = `notif-purch-${p.id}`;
        items.push({
          id,
          category: 'payment',
          severity: 'warning',
          title: `Pending Order: ${p.itemName}`,
          message: `${p.customerEmail} requested ${p.itemName} (${p.priceFormatted || `LKR ${p.priceLkr}`}).`,
          timestamp: p.createdAt,
          read: readSet.has(id),
          actionTab: 'payments',
          meta: { purchaseId: p.id, email: p.customerEmail },
        });
      }
    } catch {}

    // 3. New user registrations (last 7 days)
    try {
      const customers = (adminStore.getCustomers() || []) as any[];
      const sevenDaysAgo = Date.now() - 7 * DAY_MS;
      for (const c of customers) {
        const ts = Date.parse(c.createdAt || '');
        if (!Number.isNaN(ts) && ts >= sevenDaysAgo) {
          const id = `notif-user-${c.id}`;
          items.push({
            id,
            category: 'user',
            severity: 'info',
            title: `New User Registered: ${c.username || c.email}`,
            message: `${c.email} joined on ${String(c.plan || 'mini').toUpperCase()} plan.`,
            timestamp: c.createdAt,
            read: readSet.has(id),
            actionTab: 'users',
            meta: { userId: c.id, email: c.email },
          });
        }
      }
    } catch {}

    // 4. Subscription expirations & expiring-soon alerts
    for (const rec of Object.values(this.db.subscriptions)) {
      if (isAuthorizedAdminEmail(rec.email)) continue;
      const summary = this.formatSubscriptionSummary(rec);
      if (summary.status === 'EXPIRED') {
        const id = `notif-exp-${rec.userId}-${rec.expiresAt || rec.updatedAt}`;
        items.push({
          id,
          category: 'expiry',
          severity: 'critical',
          title: `Subscription Expired: ${rec.email}`,
          message: `Account automatically downgraded to MINI after expiry (${rec.expiresAt ? new Date(rec.expiresAt).toLocaleDateString() : 'recently'}).`,
          timestamp: rec.downgradedAt || rec.expiresAt || rec.updatedAt,
          read: readSet.has(id),
          actionTab: 'pro-subs',
          meta: { email: rec.email, userId: rec.userId },
        });
      } else if (summary.status === 'ACTIVE' && summary.isExpiringSoon) {
        const id = `notif-expsoon-${rec.userId}-${summary.daysRemaining}`;
        items.push({
          id,
          category: 'expiry',
          severity: 'warning',
          title: `Expiring in ${summary.daysRemaining}d: ${rec.email}`,
          message: `${summary.plan.toUpperCase()} subscription expires on ${summary.expiresAt ? new Date(summary.expiresAt).toLocaleDateString() : 'soon'}.`,
          timestamp: rec.updatedAt,
          read: readSet.has(id),
          actionTab: summary.plan === 'business' ? 'business-subs' : 'pro-subs',
          meta: { email: rec.email, plan: summary.plan },
        });
      }
    }

    // 5. Disconnected paired bots & critical audit alerts
    if (botSnapshot?.disconnectedBots) {
      for (const bot of botSnapshot.disconnectedBots.slice(0, 15)) {
        const id = `notif-botdisc-${bot.id}`;
        items.push({
          id,
          category: 'bot',
          severity: 'warning',
          title: `Bot Disconnected: ${bot.botName || bot.id}`,
          message: `${bot.ownerEmail ? `Owner: ${bot.ownerEmail} · ` : ''}Session ${bot.id} is offline.`,
          timestamp: bot.lastActive || new Date().toISOString(),
          read: readSet.has(id),
          actionTab: 'bots',
          meta: { sessionId: bot.id },
        });
      }
    }

    try {
      const recentLogs = (adminStore.getAuditLogs() || []).slice(0, 15) as any[];
      for (const log of recentLogs) {
        if (
          log.action === 'ADMIN_FORCE_DOWNGRADE_MINI' ||
          log.action === 'SUBSCRIPTION_EXPIRED_DOWNGRADE' ||
          log.action === 'ADMIN_UNLINK_BOT' ||
          log.action === 'SUSPEND_CUSTOMER'
        ) {
          const id = `notif-sec-${log.id}`;
          items.push({
            id,
            category: 'security',
            severity: 'info',
            title: log.action.replace(/_/g, ' '),
            message: log.details,
            timestamp: log.timestamp,
            read: readSet.has(id),
            actionTab: 'audit',
          });
        }
      }
    } catch {}

    items.sort((a, b) => Date.parse(b.timestamp || '') - Date.parse(a.timestamp || ''));
    return items.slice(0, 120);
  }

  public markAdminNotificationsRead(notifIds: string[] | 'ALL') {
    const readSet = new Set(this.db.readAdminNotificationIds || []);
    if (notifIds === 'ALL') {
      const current = this.getAdminNotifications();
      for (const n of current) {
        readSet.add(n.id);
      }
    } else if (Array.isArray(notifIds)) {
      for (const id of notifIds) {
        if (typeof id === 'string' && id.trim()) readSet.add(id.trim());
      }
    }
    this.db.readAdminNotificationIds = Array.from(readSet).slice(-500);
    this.saveDb();
    return { success: true, readCount: this.db.readAdminNotificationIds.length };
  }

  public getAdminOverview() {
    this.runExpiryAndReminderSweep();

    // Sync any customers known in adminStore who don't have a subscription record yet
    try {
      const customers = adminStore.getCustomers() as any[];
      let added = false;
      for (const c of customers) {
        if (!c?.email) continue;
        const existing = this.findRecord(c.id, c.email);
        if (!existing) {
          const key = normalizeUserIdKey(c.id, c.email);
          this.db.subscriptions[key] = {
            userId: key,
            email: normalizeEmail(c.email),
            username: c.username || c.email.split('@')[0],
            plan: 'mini',
            status: 'FREE',
            activatedAt: null,
            expiresAt: null,
            downgradedAt: null,
            paymentReference: null,
            paymentRequestId: null,
            remindedMilestones: [],
            updatedAt: new Date().toISOString(),
          };
          added = true;
        }
      }
      if (added) this.saveDb();
    } catch {}

    const allSubs = Object.values(this.db.subscriptions).map((r) =>
      this.formatSubscriptionSummary(r)
    );
    const activeSubscriptions = allSubs.filter(
      (s) => s.plan !== 'mini' && s.status === 'ACTIVE'
    );
    const expiredSubscriptions = allSubs.filter((s) => s.status === 'EXPIRED');

    const requests = this.db.paymentRequests.map((r) => ({
      ...r,
      receiptUrl: `/api/subscriptions/receipts/${encodeURIComponent(r.receiptFileName)}`,
    }));

    const approved = requests.filter((r) => r.status === 'APPROVED');
    const pending = requests.filter((r) => r.status === 'PENDING');
    const rejected = requests.filter((r) => r.status === 'REJECTED');

    const proRevenueLkr = approved
      .filter((r) => r.packageId === 'pro')
      .reduce((acc, r) => acc + (Number(r.expectedAmountLkr) || 0), 0);
    const businessRevenueLkr = approved
      .filter((r) => r.packageId === 'business')
      .reduce((acc, r) => acc + (Number(r.expectedAmountLkr) || 0), 0);

    const analytics = this.computeRevenueAnalytics();

    return {
      config: this.getPublicBillingConfig(true),
      packages: this.getPackagesCatalog(),
      requests,
      subscriptions: allSubs,
      activeSubscriptions,
      expiredSubscriptions,
      revenue: {
        totalRevenueLkr: analytics.totalApprovedLkr,
        proRevenueLkr: analytics.proRevenueLkr,
        businessRevenueLkr: analytics.businessRevenueLkr,
        approvedCount: approved.length,
        pendingCount: pending.length,
        rejectedCount: rejected.length,
        proActiveCount: activeSubscriptions.filter((s) => s.plan === 'pro').length,
        businessActiveCount: activeSubscriptions.filter((s) => s.plan === 'business').length,
        expiredCount: expiredSubscriptions.length,
      },
      analytics,
    };
  }

  public resolveReceiptFileForRequest(
    fileName: string,
    principal: { uid: string; email: string; isAdmin: boolean }
  ): { allowed: boolean; filePath?: string; mimeType?: string } {
    const safeName = path.basename(String(fileName || '').trim());
    if (!safeName) return { allowed: false };
    const reqRecord = this.db.paymentRequests.find((r) => r.receiptFileName === safeName);
    if (!reqRecord) return { allowed: false };

    const isOwner =
      reqRecord.userId === principal.uid ||
      normalizeEmail(reqRecord.customerEmail) === normalizeEmail(principal.email);
    if (!principal.isAdmin && !isOwner) {
      return { allowed: false };
    }

    const resolved = path.resolve(RECEIPTS_DIR, safeName);
    if (!resolved.startsWith(RECEIPTS_DIR + path.sep) || !fs.existsSync(resolved)) {
      return { allowed: false };
    }
    return {
      allowed: true,
      filePath: resolved,
      mimeType: reqRecord.receiptMimeType || 'image/png',
    };
  }

  public adminForceExpireOrDowngrade(userIdOrEmail: string, adminEmail: string) {
    const rec = this.findRecord(userIdOrEmail, userIdOrEmail);
    if (!rec) return null;
    if (rec.email && isAuthorizedAdminEmail(rec.email)) {
      return this.formatSubscriptionSummary(rec);
    }
    rec.plan = 'mini';
    rec.status = 'EXPIRED';
    rec.expiresAt = new Date().toISOString();
    rec.downgradedAt = new Date().toISOString();
    rec.updatedAt = new Date().toISOString();
    this.syncBotTierForUser(rec.userId, 'mini', rec.email);
    try {
      const cust = adminStore.getCustomer(rec.userId) || adminStore.getCustomer(rec.email);
      if (cust) {
        cust.plan = 'mini';
        cust.planExpiresAt = rec.expiresAt;
        adminStore.saveDatabase(adminStore.db);
      }
      adminStore.addAuditLog(
        adminEmail,
        'ADMIN_FORCE_DOWNGRADE_MINI',
        `Downgraded ${rec.email} to MINI`,
        rec.userId
      );
    } catch {}
    this.saveDb();
    return this.formatSubscriptionSummary(rec);
  }

  public activateLegacyPlanWith30Days(
    userId: string,
    email: string,
    username: string,
    packageId: PaidPackageId,
    adminEmail: string,
    refId: string
  ) {
    const rec = this.ensureRecord(userId, email, username);
    const nowMs = Date.now();
    const nowIso = new Date(nowMs).toISOString();
    const currentExpMs = rec.expiresAt ? Date.parse(rec.expiresAt) : 0;
    const isExtendingSameTier =
      rec.plan === packageId &&
      rec.status === 'ACTIVE' &&
      !Number.isNaN(currentExpMs) &&
      currentExpMs > nowMs;
    const baseStartMs = isExtendingSameTier ? currentExpMs : nowMs;
    const expiresAtIso = new Date(baseStartMs + THIRTY_DAYS_MS).toISOString();

    rec.plan = packageId;
    rec.status = 'ACTIVE';
    rec.activatedAt = isExtendingSameTier && rec.activatedAt ? rec.activatedAt : nowIso;
    rec.expiresAt = expiresAtIso;
    rec.downgradedAt = null;
    rec.paymentReference = refId;
    rec.remindedMilestones = [];
    rec.updatedAt = nowIso;

    this.pushNotification({
      userId: rec.userId,
      email: rec.email,
      title: `${packageId.toUpperCase()} Package Activated (30 Days)`,
      message: `Approved ${refId}. Your ${packageId.toUpperCase()} plan is active until ${new Date(expiresAtIso).toLocaleDateString()} and will auto-lock after 30 days.`,
      type: 'success',
    });

    try {
      const cust = adminStore.syncCustomer(rec.userId, rec.email, rec.username, packageId);
      cust.plan = packageId;
      cust.planActivatedAt = rec.activatedAt;
      cust.planExpiresAt = expiresAtIso;
      adminStore.saveDatabase(adminStore.db);
      adminStore.addAuditLog(
        adminEmail,
        'LEGACY_PLAN_ACTIVATED_30D',
        `Activated ${packageId.toUpperCase()} for ${rec.email} for 30 days until ${expiresAtIso} (${refId})`,
        rec.userId
      );
    } catch {}

    this.syncBotTierForUser(rec.userId, packageId, rec.email);
    this.saveDb();
    return this.formatSubscriptionSummary(rec);
  }

  public getSubscriptionSummaryForTenant(tenantId: string): {
    customer: any | null;
    subscription: ReturnType<SubscriptionService['formatSubscriptionSummary']> | null;
  } {
    const raw = String(tenantId || '').trim();
    const baseId = raw.replace(/__(business|autoreply)$/, '');
    if (!baseId || baseId === 'guest' || baseId === 'default') {
      return { customer: null, subscription: null };
    }

    let customer: any = null;
    try {
      customer = adminStore.getCustomer(baseId) || null;
      if (!customer && baseId.startsWith('user_')) {
        const allCustomers = (adminStore.getCustomers() || []) as any[];
        customer =
          allCustomers.find((c) => {
            const cleanEmail = normalizeEmail(c?.email);
            if (!cleanEmail) return false;
            return `user_${cleanEmail.replace(/[^a-zA-Z0-9_-]/g, '_')}` === baseId;
          }) || null;
      }
    } catch {}

    const rec = this.findRecord(
      customer?.id || baseId,
      customer?.email || undefined
    );

    if (!rec) {
      return { customer, subscription: null };
    }

    if (this.evaluateSingleRecord(rec)) {
      this.saveDb();
    }

    return {
      customer,
      subscription: this.formatSubscriptionSummary(rec),
    };
  }
}

export const subscriptionService = new SubscriptionService();
