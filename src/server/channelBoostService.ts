import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { getAllBotEngines } from './botEngine';
import { adminStore } from './adminStore';
import { isAuthorizedAdminEmail } from './authService';
import { subscriptionService } from './subscriptionService';
import type {
  ChannelAutoFrequency,
  ChannelAutoReactRule,
  ChannelBoostActionMode,
  ChannelBoostBotLog,
  ChannelBoostDashboardState,
  ChannelBoostJob,
  ChannelBoostStats,
  ChannelBotPoolMode,
  ChannelFleetBotItem,
  ChannelReactStrategy,
  ChannelResolvedInfo,
} from '../types';

interface ChannelBoostDb {
  autoRules: ChannelAutoReactRule[];
  history: ChannelBoostJob[];
  stats: {
    totalFollowsSent: number;
    totalReactionsSent: number;
    totalJobsRun: number;
  };
  seenPostKeys: string[];
}

const DATA_DIR = path.resolve(process.cwd(), 'data');
const DB_FILE = path.join(DATA_DIR, 'channel_boost_db.json');

const DEFAULT_DB: ChannelBoostDb = {
  autoRules: [],
  history: [],
  stats: {
    totalFollowsSent: 0,
    totalReactionsSent: 0,
    totalJobsRun: 0,
  },
  seenPostKeys: [],
};

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

const getTodayDateKey = (): string => {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
};

export interface ParsedChannelLink {
  linkType: 'channel' | 'post';
  inviteCode: string | null;
  newsletterJid: string | null;
  serverId: string | null;
  normalizedUrl: string;
}

export function parseWhatsAppChannelLink(rawInput: string): ParsedChannelLink | null {
  const trimmed = String(rawInput || '').trim();
  if (!trimmed) return null;

  // Direct newsletter JID (optionally followed by /serverId)
  const jidMatch = trimmed.match(/^(\d+@newsletter)(?:\/(\d+))?$/i);
  if (jidMatch) {
    return {
      linkType: jidMatch[2] ? 'post' : 'channel',
      inviteCode: null,
      newsletterJid: jidMatch[1],
      serverId: jidMatch[2] || null,
      normalizedUrl: trimmed,
    };
  }

  // Standard WhatsApp Channel or Channel Post URL:
  // https://whatsapp.com/channel/0029Vb927N4GJP8MS1yurM2Z
  // https://whatsapp.com/channel/0029Vb927N4GJP8MS1yurM2Z/1234
  // https://www.whatsapp.com/channel/...
  // https://wa.me/channel/...
  const urlMatch = trimmed.match(
    /(?:whatsapp\.com|wa\.me)\/channel\/([A-Za-z0-9_-]{8,64})(?:\/(\d+))?/i
  );
  if (urlMatch) {
    const inviteCode = urlMatch[1];
    const serverId = urlMatch[2] || null;
    return {
      linkType: serverId ? 'post' : 'channel',
      inviteCode,
      newsletterJid: null,
      serverId,
      normalizedUrl: serverId
        ? `https://whatsapp.com/channel/${inviteCode}/${serverId}`
        : `https://whatsapp.com/channel/${inviteCode}`,
    };
  }

  // Fallback raw invite code (starts with 0029 or alphanumeric 16-36 chars)
  if (/^[A-Za-z0-9_-]{14,48}$/.test(trimmed)) {
    return {
      linkType: 'channel',
      inviteCode: trimmed,
      newsletterJid: null,
      serverId: null,
      normalizedUrl: `https://whatsapp.com/channel/${trimmed}`,
    };
  }

  return null;
}

class ChannelBoostService {
  private db: ChannelBoostDb;
  private activeJob: ChannelBoostJob | null = null;
  private stopRequestedJobIds = new Set<string>();
  private seenPostSet = new Set<string>();
  private processingQueue: Promise<void> = Promise.resolve();

  constructor() {
    this.db = this.loadDb();
    for (const k of this.db.seenPostKeys || []) {
      this.seenPostSet.add(k);
    }
  }

  private ensureDir() {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
  }

  private loadDb(): ChannelBoostDb {
    try {
      this.ensureDir();
      if (fs.existsSync(DB_FILE)) {
        const raw = fs.readFileSync(DB_FILE, 'utf-8');
        const parsed = JSON.parse(raw);
        return {
          autoRules: Array.isArray(parsed.autoRules) ? parsed.autoRules : [],
          history: Array.isArray(parsed.history) ? parsed.history : [],
          stats: {
            totalFollowsSent: Number(parsed.stats?.totalFollowsSent || 0),
            totalReactionsSent: Number(parsed.stats?.totalReactionsSent || 0),
            totalJobsRun: Number(parsed.stats?.totalJobsRun || 0),
          },
          seenPostKeys: Array.isArray(parsed.seenPostKeys) ? parsed.seenPostKeys : [],
        };
      }
    } catch (err) {
      console.warn('[ChannelBoost] Failed to load DB, using defaults:', err);
    }
    return JSON.parse(JSON.stringify(DEFAULT_DB));
  }

  private saveDb() {
    try {
      this.ensureDir();
      this.db.seenPostKeys = Array.from(this.seenPostSet).slice(-500);
      this.db.history = this.db.history.slice(0, 150);
      fs.writeFileSync(DB_FILE, JSON.stringify(this.db, null, 2), 'utf-8');
    } catch (err) {
      console.warn('[ChannelBoost] Failed to persist DB:', err);
    }
  }

  public collectOnlineFleetBots(): Array<{
    meta: ChannelFleetBotItem;
    engine: ReturnType<typeof getAllBotEngines>[number]['engine'];
  }> {
    const engines = getAllBotEngines();
    const seenPhones = new Set<string>();
    const result: Array<{
      meta: ChannelFleetBotItem;
      engine: ReturnType<typeof getAllBotEngines>[number]['engine'];
    }> = [];

    for (const { sessionId, engine } of engines) {
      const state = engine.getState();
      if (!state?.isOnline || !engine.sock) continue;

      const rawPhone =
        state.pairedNumber ||
        engine.sock?.user?.id?.split(':')[0]?.split('@')[0] ||
        sessionId;
      const cleanPhone = String(rawPhone).replace(/[^0-9]/g, '') || sessionId;

      // Deduplicate by unique paired WhatsApp phone number so each WhatsApp account acts once
      if (seenPhones.has(cleanPhone)) continue;
      seenPhones.add(cleanPhone);

      const baseUserId = sessionId.replace(/__(business|autoreply)$/, '');
      const { customer, subscription } =
        subscriptionService.getSubscriptionSummaryForTenant(baseUserId);

      const customerEmail = customer?.email || subscription?.email || null;
      const isAdminBot =
        baseUserId === 'primary' ||
        baseUserId === 'guest' ||
        baseUserId === 'default' ||
        Boolean(customerEmail && isAuthorizedAdminEmail(customerEmail));

      const botCategory: 'standard' | 'autoreply' | 'business' = sessionId.endsWith('__autoreply')
        ? 'autoreply'
        : sessionId.endsWith('__business')
          ? 'business'
          : 'standard';

      const whatsappName =
        (engine.sock?.user?.name as string | undefined) ||
        ((engine.sock?.user as any)?.notify as string | undefined) ||
        null;

      result.push({
        meta: {
          sessionId,
          pairedNumber: cleanPhone,
          whatsappName,
          botName: state.config?.botName || 'YASHI HALLS',
          botCategory,
          customerEmail,
          isAdminBot,
          isOnline: true,
        },
        engine,
      });
    }

    // Prioritize admin/primary bots first, then customer fleet
    result.sort((a, b) => {
      if (a.meta.isAdminBot !== b.meta.isAdminBot) return a.meta.isAdminBot ? -1 : 1;
      return a.meta.sessionId.localeCompare(b.meta.sessionId);
    });

    return result;
  }

  private selectTargetBots(
    poolMode: ChannelBotPoolMode,
    selectedSessionIds: string[],
    maxBots?: number
  ) {
    const fleet = this.collectOnlineFleetBots();
    let filtered = fleet;

    if (poolMode === 'ADMIN_ONLY') {
      filtered = fleet.filter((b) => b.meta.isAdminBot);
    } else if (poolMode === 'SELECTED') {
      const allowSet = new Set(selectedSessionIds || []);
      filtered = fleet.filter((b) => allowSet.has(b.meta.sessionId));
    }

    const limit =
      typeof maxBots === 'number' && maxBots > 0
        ? Math.min(maxBots, filtered.length)
        : filtered.length;

    return filtered.slice(0, limit);
  }

  public async resolveChannelInfo(
    rawInput: string,
    fetchLatestPost = true
  ): Promise<{ success: boolean; data?: ChannelResolvedInfo; message?: string }> {
    const parsed = parseWhatsAppChannelLink(rawInput);
    if (!parsed) {
      return {
        success: false,
        message: 'Invalid WhatsApp Channel or Post URL. Example: https://whatsapp.com/channel/0029Vb...',
      };
    }

    const fleet = this.collectOnlineFleetBots();
    if (fleet.length === 0) {
      return {
        success: false,
        message: 'No WhatsApp bots are currently online. Connect at least one bot first.',
      };
    }

    let resolvedJid = parsed.newsletterJid;
    let channelName = 'WhatsApp Channel';
    let subscribersCount: number | null = null;
    let latestServerId: string | null = parsed.serverId;

    for (const { engine } of fleet) {
      const sock: any = engine.sock;
      if (!sock) continue;

      try {
        if (!resolvedJid && parsed.inviteCode && typeof sock.newsletterMetadata === 'function') {
          const meta = await sock.newsletterMetadata('INVITE', parsed.inviteCode);
          if (meta?.id) {
            resolvedJid = meta.id;
            channelName =
              meta.thread_metadata?.name?.text ||
              meta.name?.text ||
              meta.name ||
              meta.subject ||
              channelName;
            const rawSubs =
              meta.subscribers ??
              meta.subscribers_count ??
              meta.thread_metadata?.subscribers_count;
            if (rawSubs !== undefined && rawSubs !== null && !Number.isNaN(Number(rawSubs))) {
              subscribersCount = Number(rawSubs);
            }
          }
        } else if (resolvedJid && typeof sock.newsletterMetadata === 'function') {
          const meta = await sock.newsletterMetadata('JID', resolvedJid);
          if (meta) {
            channelName =
              meta.thread_metadata?.name?.text ||
              meta.name?.text ||
              meta.name ||
              meta.subject ||
              channelName;
            const rawSubs =
              meta.subscribers ??
              meta.subscribers_count ??
              meta.thread_metadata?.subscribers_count;
            if (rawSubs !== undefined && rawSubs !== null && !Number.isNaN(Number(rawSubs))) {
              subscribersCount = Number(rawSubs);
            }
          }
        }

        if (resolvedJid && !latestServerId && fetchLatestPost && typeof sock.newsletterFetchMessages === 'function') {
          try {
            const msgs = await sock.newsletterFetchMessages(resolvedJid, 10);
            if (Array.isArray(msgs) && msgs.length > 0) {
              const sortedIds = msgs
                .map((m: any) => String(m?.key?.server_id || m?.key?.id || '').trim())
                .filter((id: string) => /^\d+$/.test(id))
                .sort((a: string, b: string) => Number(b) - Number(a));
              if (sortedIds.length > 0) {
                latestServerId = sortedIds[0];
              }
            }
          } catch {}
        }

        if (resolvedJid) break;
      } catch {}
    }

    if (!resolvedJid) {
      return {
        success: false,
        message: 'Could not resolve channel metadata from WhatsApp. Check the link or ensure an online bot can access channels.',
      };
    }

    return {
      success: true,
      data: {
        inputUrl: parsed.normalizedUrl,
        linkType: parsed.linkType,
        inviteCode: parsed.inviteCode,
        newsletterJid: resolvedJid,
        channelName,
        subscribersCount,
        serverId: parsed.serverId,
        latestServerId,
      },
    };
  }

  public getStats(): ChannelBoostStats {
    const fleetCount = this.collectOnlineFleetBots().length;
    const totalAttemptedActions = this.db.history.reduce(
      (acc, job) =>
        acc +
        job.followSuccessCount +
        job.followFailedCount +
        job.reactSuccessCount +
        job.reactFailedCount,
      0
    );
    const totalSucceededActions = this.db.history.reduce(
      (acc, job) => acc + job.followSuccessCount + job.reactSuccessCount,
      0
    );

    const successRatePercent =
      totalAttemptedActions > 0
        ? Math.round((totalSucceededActions / totalAttemptedActions) * 100)
        : 100;

    return {
      totalFollowsSent: this.db.stats.totalFollowsSent,
      totalReactionsSent: this.db.stats.totalReactionsSent,
      totalJobsRun: this.db.stats.totalJobsRun,
      completedJobs: this.db.history.filter((j) => j.status === 'completed').length,
      activeAutoRulesCount: this.db.autoRules.filter((r) => r.enabled).length,
      totalAutoRulesCount: this.db.autoRules.length,
      onlineFleetCount: fleetCount,
      successRatePercent,
    };
  }

  public getDashboardState(): ChannelBoostDashboardState {
    return {
      fleetBots: this.collectOnlineFleetBots().map((b) => b.meta),
      stats: this.getStats(),
      autoRules: [...this.db.autoRules].sort(
        (a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt)
      ),
      history: [...this.db.history].sort(
        (a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt)
      ),
      activeJob: this.activeJob ? { ...this.activeJob } : null,
    };
  }

  private pickEmojiForBot(
    emojis: string[],
    reactMode: ChannelReactStrategy,
    botIndex: number,
    rotateCursor: number
  ): string {
    const list = emojis.length > 0 ? emojis : ['❤️'];
    if (reactMode === 'random') {
      return list[Math.floor(Math.random() * list.length)];
    }
    if (reactMode === 'rotate') {
      return list[(rotateCursor + botIndex) % list.length];
    }
    // 'all': distribute all selected emojis evenly across the bot fleet
    return list[botIndex % list.length];
  }

  public async startInstantBoostJob(params: {
    link: string;
    actionMode: ChannelBoostActionMode;
    emojis: string[];
    reactMode: ChannelReactStrategy;
    botPoolMode: ChannelBotPoolMode;
    selectedSessionIds?: string[];
    maxBots?: number;
    delayMs?: number;
    adminEmail: string;
  }): Promise<{ success: boolean; job?: ChannelBoostJob; message?: string }> {
    if (this.activeJob && this.activeJob.status === 'running') {
      return {
        success: false,
        message: 'A channel boost job is already running. Wait for it to finish or stop it first.',
      };
    }

    const cleanEmojis = (Array.isArray(params.emojis) ? params.emojis : [])
      .map((e) => String(e || '').trim())
      .filter(Boolean)
      .slice(0, 20);

    if ((params.actionMode === 'react' || params.actionMode === 'both') && cleanEmojis.length === 0) {
      return {
        success: false,
        message: 'Select at least one reaction emoji.',
      };
    }

    const targets = this.selectTargetBots(
      params.botPoolMode || 'ALL_ONLINE',
      params.selectedSessionIds || [],
      params.maxBots
    );

    if (targets.length === 0) {
      return {
        success: false,
        message: 'No matching online bots available in the selected bot pool.',
      };
    }

    const resolved = await this.resolveChannelInfo(
      params.link,
      params.actionMode === 'react' || params.actionMode === 'both'
    );
    if (!resolved.success || !resolved.data) {
      return { success: false, message: resolved.message || 'Unable to resolve channel link.' };
    }

    const targetServerId = resolved.data.serverId || resolved.data.latestServerId;
    if ((params.actionMode === 'react' || params.actionMode === 'both') && !targetServerId) {
      return {
        success: false,
        message:
          'No post found for reaction. Paste a specific Channel Post link (e.g. https://whatsapp.com/channel/CODE/123) or use Auto-Follow Only.',
      };
    }

    const safeDelay = Math.max(800, Math.min(15000, Number(params.delayMs) || 2500));

    const job: ChannelBoostJob = {
      id: `cboost_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
      source: 'manual',
      channelUrl: resolved.data.inputUrl,
      newsletterJid: resolved.data.newsletterJid,
      channelName: resolved.data.channelName,
      postServerId: targetServerId || null,
      actionMode: params.actionMode,
      emojis: cleanEmojis,
      reactMode: params.reactMode || 'all',
      botPoolMode: params.botPoolMode || 'ALL_ONLINE',
      delayMs: safeDelay,
      targetBotsCount: targets.length,
      completedBots: 0,
      followSuccessCount: 0,
      followFailedCount: 0,
      reactSuccessCount: 0,
      reactFailedCount: 0,
      status: 'running',
      createdBy: params.adminEmail,
      createdAt: new Date().toISOString(),
      finishedAt: null,
      botLogs: [],
    };

    this.activeJob = job;
    this.db.stats.totalJobsRun += 1;
    this.saveDb();

    adminStore.addAuditLog(
      params.adminEmail,
      'CHANNEL_BOOST_STARTED',
      `Started ${params.actionMode.toUpperCase()} boost for "${resolved.data.channelName}" (${resolved.data.newsletterJid}) across ${targets.length} online bots.`,
      job.id
    );

    // Run staggered execution asynchronously
    void this.executeBoostJob(job, targets, 0);

    return { success: true, job };
  }

  private async executeBoostJob(
    job: ChannelBoostJob,
    targets: ReturnType<ChannelBoostService['selectTargetBots']>,
    rotateCursor: number
  ) {
    try {
      for (let i = 0; i < targets.length; i++) {
        if (this.stopRequestedJobIds.has(job.id)) {
          job.status = 'stopped';
          break;
        }

        const { meta, engine } = targets[i];
        const sock: any = engine.sock;
        const botLog: ChannelBoostBotLog = {
          sessionId: meta.sessionId,
          phone: meta.pairedNumber,
          botName: meta.botName,
          followStatus: 'skipped',
          reactStatus: 'skipped',
          timestamp: new Date().toISOString(),
        };

        if (!sock || !engine.state.isOnline) {
          if (job.actionMode === 'follow' || job.actionMode === 'both') {
            botLog.followStatus = 'failed';
            job.followFailedCount += 1;
          }
          if (job.actionMode === 'react' || job.actionMode === 'both') {
            botLog.reactStatus = 'failed';
            job.reactFailedCount += 1;
          }
          botLog.error = 'Bot went offline before execution';
        } else {
          // 1. Auto-Follow
          if (job.actionMode === 'follow' || job.actionMode === 'both') {
            try {
              if (typeof sock.newsletterFollow === 'function') {
                await sock.newsletterFollow(job.newsletterJid);
                botLog.followStatus = 'success';
                job.followSuccessCount += 1;
                this.db.stats.totalFollowsSent += 1;
                engine.addLog(
                  'SUCCESS',
                  `📢 [ADMIN CHANNEL BOOST] Followed "${job.channelName}" (${job.newsletterJid})`
                );
              } else {
                botLog.followStatus = 'failed';
                botLog.error = 'newsletterFollow not supported on socket';
                job.followFailedCount += 1;
              }
            } catch (err: any) {
              botLog.followStatus = 'failed';
              botLog.error = err?.message || 'Follow failed';
              job.followFailedCount += 1;
            }
          }

          // Small spacing between follow and react for natural timing
          if (job.actionMode === 'both' && botLog.followStatus === 'success') {
            await sleep(450);
          }

          // 2. Auto-React
          if ((job.actionMode === 'react' || job.actionMode === 'both') && job.postServerId) {
            const chosenEmoji = this.pickEmojiForBot(
              job.emojis,
              job.reactMode,
              i,
              rotateCursor
            );
            botLog.emojiUsed = chosenEmoji;

            try {
              if (typeof sock.newsletterReactMessage === 'function') {
                await sock.newsletterReactMessage(
                  job.newsletterJid,
                  String(job.postServerId),
                  chosenEmoji
                );
                botLog.reactStatus = 'success';
                job.reactSuccessCount += 1;
                this.db.stats.totalReactionsSent += 1;
                engine.addLog(
                  'INFO',
                  `⚡ [ADMIN CHANNEL BOOST] Reacted ${chosenEmoji} to "${job.channelName}" post #${job.postServerId}`
                );
              } else {
                botLog.reactStatus = 'failed';
                botLog.error = 'newsletterReactMessage not supported on socket';
                job.reactFailedCount += 1;
              }
            } catch (err: any) {
              botLog.reactStatus = 'failed';
              botLog.error = [botLog.error, err?.message || 'Reaction failed']
                .filter(Boolean)
                .join(' | ');
              job.reactFailedCount += 1;
            }
          }
        }

        job.completedBots = i + 1;
        job.botLogs.push(botLog);

        if (i < targets.length - 1 && !this.stopRequestedJobIds.has(job.id)) {
          const jitter = Math.round(job.delayMs * (0.8 + Math.random() * 0.4));
          await sleep(jitter);
        }
      }

      if (job.status === 'running') {
        job.status = this.stopRequestedJobIds.has(job.id) ? 'stopped' : 'completed';
      }
    } catch (err: any) {
      job.status = 'failed';
      job.errorMessage = err?.message || 'Unexpected job execution error';
    } finally {
      job.finishedAt = new Date().toISOString();
      this.stopRequestedJobIds.delete(job.id);
      this.db.history.unshift(job);
      if (this.activeJob?.id === job.id) {
        this.activeJob = null;
      }
      this.saveDb();
    }
  }

  public stopJob(jobId: string, adminEmail: string): { success: boolean; message: string } {
    if (!this.activeJob || this.activeJob.id !== jobId) {
      return { success: false, message: 'No active running job matches that ID.' };
    }
    this.stopRequestedJobIds.add(jobId);
    adminStore.addAuditLog(
      adminEmail,
      'CHANNEL_BOOST_STOPPED',
      `Admin requested stop for Channel Boost job ${jobId} (${this.activeJob.channelName}).`,
      jobId
    );
    return { success: true, message: 'Stop signal sent. Halting remaining queue safely.' };
  }

  public async createAutoRule(params: {
    channelUrl: string;
    frequency: ChannelAutoFrequency;
    emojis: string[];
    reactMode: ChannelReactStrategy;
    botPoolMode: ChannelBotPoolMode;
    selectedSessionIds?: string[];
    maxBots?: number;
    delayMs?: number;
    autoFollowOnPost?: boolean;
    adminEmail: string;
  }): Promise<{ success: boolean; rule?: ChannelAutoReactRule; message?: string }> {
    const cleanEmojis = (Array.isArray(params.emojis) ? params.emojis : [])
      .map((e) => String(e || '').trim())
      .filter(Boolean)
      .slice(0, 20);

    if (cleanEmojis.length === 0) {
      return { success: false, message: 'Select at least one emoji for auto-reaction.' };
    }

    const resolved = await this.resolveChannelInfo(params.channelUrl, false);
    if (!resolved.success || !resolved.data) {
      return { success: false, message: resolved.message || 'Invalid channel URL.' };
    }

    const targets = this.selectTargetBots(
      params.botPoolMode || 'ALL_ONLINE',
      params.selectedSessionIds || [],
      params.maxBots
    );

    const rule: ChannelAutoReactRule = {
      id: `arule_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
      channelUrl: resolved.data.inputUrl,
      inviteCode: resolved.data.inviteCode,
      newsletterJid: resolved.data.newsletterJid,
      channelName: resolved.data.channelName,
      frequency: params.frequency === 'one_daily' ? 'one_daily' : 'every_post',
      emojis: cleanEmojis,
      reactMode: params.reactMode || 'all',
      botPoolMode: params.botPoolMode || 'ALL_ONLINE',
      selectedSessionIds: Array.isArray(params.selectedSessionIds) ? params.selectedSessionIds : [],
      maxBots: Math.max(1, Number(params.maxBots) || Math.max(1, targets.length)),
      delayMs: Math.max(800, Math.min(15000, Number(params.delayMs) || 2500)),
      autoFollowOnPost: params.autoFollowOnPost !== false,
      enabled: true,
      rotateCursor: 0,
      lastTriggeredDateKey: null,
      lastPostServerId: null,
      totalPostsReacted: 0,
      totalReactionsSent: 0,
      createdBy: params.adminEmail,
      createdAt: new Date().toISOString(),
      lastTriggeredAt: null,
    };

    // Ensure selected online bots follow the channel so they receive incoming post events
    if (rule.autoFollowOnPost && targets.length > 0) {
      void (async () => {
        for (const { engine } of targets) {
          try {
            const sock: any = engine.sock;
            if (sock && typeof sock.newsletterFollow === 'function') {
              await sock.newsletterFollow(rule.newsletterJid);
            }
            if (sock && typeof sock.subscribeNewsletterUpdates === 'function') {
              await sock.subscribeNewsletterUpdates(rule.newsletterJid);
            }
          } catch {}
          await sleep(1000);
        }
      })();
    }

    this.db.autoRules.unshift(rule);
    this.saveDb();

    adminStore.addAuditLog(
      params.adminEmail,
      'CHANNEL_AUTO_RULE_CREATED',
      `Created ${rule.frequency} auto-react rule for "${rule.channelName}" (${rule.newsletterJid}) with ${rule.emojis.join(' ')}.`,
      rule.id
    );

    return { success: true, rule };
  }

  public toggleAutoRule(
    ruleId: string,
    adminEmail: string
  ): { success: boolean; rule?: ChannelAutoReactRule; message?: string } {
    const rule = this.db.autoRules.find((r) => r.id === ruleId);
    if (!rule) return { success: false, message: 'Auto-react rule not found.' };
    rule.enabled = !rule.enabled;
    this.saveDb();
    adminStore.addAuditLog(
      adminEmail,
      'CHANNEL_AUTO_RULE_TOGGLED',
      `${rule.enabled ? 'Enabled' : 'Paused'} auto-react rule for "${rule.channelName}".`,
      rule.id
    );
    return { success: true, rule };
  }

  public deleteAutoRule(ruleId: string, adminEmail: string): { success: boolean; message: string } {
    const idx = this.db.autoRules.findIndex((r) => r.id === ruleId);
    if (idx === -1) return { success: false, message: 'Rule not found.' };
    const [removed] = this.db.autoRules.splice(idx, 1);
    this.saveDb();
    adminStore.addAuditLog(
      adminEmail,
      'CHANNEL_AUTO_RULE_DELETED',
      `Deleted auto-react rule for "${removed.channelName}".`,
      ruleId
    );
    return { success: true, message: 'Auto-react rule deleted.' };
  }

  public deleteHistoryJob(jobId: string): { success: boolean; message: string } {
    if (jobId === 'CLEAR_ALL') {
      this.db.history = [];
      this.saveDb();
      return { success: true, message: 'Boost history cleared.' };
    }
    const idx = this.db.history.findIndex((j) => j.id === jobId);
    if (idx === -1) return { success: false, message: 'History item not found.' };
    this.db.history.splice(idx, 1);
    this.saveDb();
    return { success: true, message: 'History item removed.' };
  }

  public exportAutoRules(): ChannelAutoReactRule[] {
    return Array.isArray(this.db.autoRules)
      ? this.db.autoRules.map((r) => ({ ...r }))
      : [];
  }

  public importAutoRules(rules: ChannelAutoReactRule[]): number {
    if (!Array.isArray(rules) || rules.length === 0) return 0;
    const existingIds = new Set(this.db.autoRules.map((r) => r.id));
    let imported = 0;
    for (const rule of rules) {
      if (!rule || typeof rule !== 'object' || !rule.id || !rule.newsletterJid) continue;
      if (existingIds.has(rule.id)) continue;
      this.db.autoRules.push({
        ...rule,
        emojis: Array.isArray(rule.emojis) ? rule.emojis : ['❤️'],
        selectedSessionIds: Array.isArray(rule.selectedSessionIds) ? rule.selectedSessionIds : [],
      });
      existingIds.add(rule.id);
      imported++;
    }
    if (imported > 0) {
      this.saveDb();
    }
    return imported;
  }

  /**
   * Invoked by BotEngine whenever any connected socket receives a new @newsletter post.
   * Deduplicates across all fleet bots so each new post triggers exactly ONE staggered wave.
   */
  public handleIncomingChannelPost(newsletterJid: string, serverId: string) {
    if (!newsletterJid || !serverId) return;
    const dedupKey = `${newsletterJid}:${serverId}`;
    if (this.seenPostSet.has(dedupKey)) return;

    const matchingRules = this.db.autoRules.filter(
      (r) => r.enabled && r.newsletterJid === newsletterJid
    );
    if (matchingRules.length === 0) return;

    this.seenPostSet.add(dedupKey);
    if (this.seenPostSet.size > 1000) {
      const oldest = this.seenPostSet.values().next().value;
      if (oldest) this.seenPostSet.delete(oldest);
    }

    const todayKey = getTodayDateKey();

    for (const rule of matchingRules) {
      if (rule.lastPostServerId === serverId) continue;
      if (rule.frequency === 'one_daily' && rule.lastTriggeredDateKey === todayKey) {
        continue;
      }

      const targets = this.selectTargetBots(
        rule.botPoolMode,
        rule.selectedSessionIds,
        rule.maxBots
      );
      if (targets.length === 0) continue;

      const cursorSnapshot = rule.rotateCursor;
      rule.lastPostServerId = serverId;
      rule.lastTriggeredDateKey = todayKey;
      rule.lastTriggeredAt = new Date().toISOString();
      rule.rotateCursor = (rule.rotateCursor + 1) % Math.max(1, rule.emojis.length);

      const job: ChannelBoostJob = {
        id: `cauto_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
        source: 'auto_rule',
        ruleId: rule.id,
        channelUrl: rule.channelUrl,
        newsletterJid: rule.newsletterJid,
        channelName: rule.channelName,
        postServerId: serverId,
        actionMode: 'react',
        emojis: [...rule.emojis],
        reactMode: rule.reactMode,
        botPoolMode: rule.botPoolMode,
        delayMs: rule.delayMs,
        targetBotsCount: targets.length,
        completedBots: 0,
        followSuccessCount: 0,
        followFailedCount: 0,
        reactSuccessCount: 0,
        reactFailedCount: 0,
        status: 'running',
        createdBy: rule.createdBy,
        createdAt: new Date().toISOString(),
        finishedAt: null,
        botLogs: [],
      };

      this.db.stats.totalJobsRun += 1;
      rule.totalPostsReacted += 1;
      this.saveDb();

      // Queue sequentially to avoid overlapping WhatsApp newsletter bursts
      this.processingQueue = this.processingQueue
        .then(async () => {
          await this.executeBoostJob(job, targets, cursorSnapshot);
          const refreshedRule = this.db.autoRules.find((r) => r.id === rule.id);
          if (refreshedRule) {
            refreshedRule.totalReactionsSent += job.reactSuccessCount;
            this.saveDb();
          }
        })
        .catch(() => {});
    }
  }
}

export const channelBoostService = new ChannelBoostService();
