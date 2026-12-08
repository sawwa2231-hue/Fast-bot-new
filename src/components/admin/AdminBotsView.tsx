import React, { useRef, useState } from 'react';
import {
  Bot,
  Calendar,
  Cloud,
  Download,
  ExternalLink,
  Eye,
  Mail,
  Phone,
  RefreshCw,
  RotateCcw,
  Search,
  ShieldCheck,
  Trash2,
  Upload,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import { PairedBotAccount, PairedBotsSummary } from '../../types';
import { withAuthHeaders } from '../../utils/authHeaders';
import { soundFX } from '../../utils/sound';
import {
  AdminVaultBundle,
  forcePushAdminVaultNow,
  getLocalVaultMeta,
  restoreAdminVaultFromStorageOrBundle,
} from '../../utils/cloudSessionSync';

interface AdminBotsViewProps {
  pairedBots: PairedBotAccount[];
  pairedBotsSummary: PairedBotsSummary | null;
  lastPairedSyncAt: string | null;
  onRefresh: () => Promise<void>;
  onRefreshAll: () => Promise<void>;
  addToast: (msg: string, type?: 'success' | 'info' | 'error') => void;
}

const formatUptimeLabel = (secs: number) => {
  if (!secs || secs <= 0) return '0m';
  const d = Math.floor(secs / 86400);
  const h = Math.floor((secs % 86400) / 3600);
  const m = Math.floor((secs % 3600) / 60);
  if (d > 0) return `${d}d ${h}h`;
  if (h > 0) return `${h}h ${m}m`;
  return `${Math.max(1, m)}m`;
};

const formatPhoneDisplay = (raw: string) => {
  const digits = String(raw || '').replace(/[^0-9]/g, '');
  if (!digits) return raw || 'Unknown';
  return `+${digits}`;
};

export const AdminBotsView: React.FC<AdminBotsViewProps> = ({
  pairedBots,
  pairedBotsSummary,
  lastPairedSyncAt,
  onRefresh,
  onRefreshAll,
  addToast,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'ONLINE' | 'OFFLINE'>('ALL');
  const [typeFilter, setTypeFilter] = useState<'ALL' | 'mini' | 'pro' | 'business' | 'autoreply'>('ALL');
  const [selectedBot, setSelectedBot] = useState<PairedBotAccount | null>(null);
  const [reconnectingId, setReconnectingId] = useState<string | null>(null);
  const [confirmUnlinkId, setConfirmUnlinkId] = useState<string | null>(null);
  const [unlinkingId, setUnlinkingId] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  // Cloud & GitHub Push Persistence Vault state
  const [vaultBusy, setVaultBusy] = useState<'sync' | 'restore' | 'download' | 'import' | null>(null);
  const [vaultMeta, setVaultMeta] = useState(() => getLocalVaultMeta());
  const importInputRef = useRef<HTMLInputElement | null>(null);

  const onlineCount = pairedBotsSummary?.onlineCount ?? pairedBots.filter((b) => b.isOnline).length;
  const totalCount = pairedBotsSummary?.totalCount ?? pairedBots.length;
  const disconnectedCount = Math.max(0, totalCount - onlineCount);
  const pairedAccountCount = pairedBotsSummary?.registeredCount ?? pairedBots.filter((b) => b.isRegistered).length;

  const q = searchQuery.trim().toLowerCase();
  const filteredBots = pairedBots.filter((b) => {
    if (statusFilter === 'ONLINE' && !b.isOnline) return false;
    if (statusFilter === 'OFFLINE' && b.isOnline) return false;
    if (typeFilter === 'autoreply' && b.botCategory !== 'autoreply') return false;
    if ((typeFilter === 'mini' || typeFilter === 'pro' || typeFilter === 'business') && b.plan !== typeFilter) {
      return false;
    }
    if (!q) return true;
    return (
      b.pairedNumber.toLowerCase().includes(q) ||
      (b.whatsappName || '').toLowerCase().includes(q) ||
      (b.customerName || '').toLowerCase().includes(q) ||
      (b.customerEmail || '').toLowerCase().includes(q) ||
      b.botName.toLowerCase().includes(q) ||
      b.sessionId.toLowerCase().includes(q)
    );
  });

  const handleManualSync = async () => {
    soundFX.playClick();
    setRefreshing(true);
    await onRefresh();
    setRefreshing(false);
    addToast('Bot fleet telemetry refreshed', 'info');
  };

  const handleSyncVaultNow = async () => {
    soundFX.playClick();
    setVaultBusy('sync');
    try {
      const res = await forcePushAdminVaultNow();
      setVaultMeta(getLocalVaultMeta());
      if (res.success) {
        addToast(
          `Vault synced: ${res.sessionCount} bot session(s) & ${res.autoRulesCount} auto-rule(s) saved safely.`,
          'success'
        );
      } else {
        addToast('Failed to read live bot sessions from server.', 'error');
      }
    } catch {
      addToast('Vault sync error.', 'error');
    } finally {
      setVaultBusy(null);
    }
  };

  const handleRestoreFromVault = async () => {
    soundFX.playClick();
    setVaultBusy('restore');
    try {
      const res = await restoreAdminVaultFromStorageOrBundle(null, false);
      setVaultMeta(getLocalVaultMeta());
      if (res.success) {
        addToast(
          `Restored ${res.restoredCount} bot session(s) and ${res.importedRulesCount} auto-rule(s). Reconnecting fleet...`,
          'success'
        );
        setTimeout(() => void onRefreshAll(), 1800);
      } else {
        addToast(res.message || 'No missing sessions found in Vault.', 'info');
      }
    } catch {
      addToast('Failed to restore sessions from Vault.', 'error');
    } finally {
      setVaultBusy(null);
    }
  };

  const handleDownloadVaultFile = async () => {
    soundFX.playClick();
    setVaultBusy('download');
    try {
      const res = await forcePushAdminVaultNow();
      setVaultMeta(getLocalVaultMeta());
      if (!res.success || !res.bundle) {
        addToast('Could not export Vault bundle.', 'error');
        return;
      }
      const blob = new Blob([JSON.stringify(res.bundle, null, 2)], {
        type: 'application/json',
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `yashi-bot-vault-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      addToast(
        `Downloaded Vault backup (${res.sessionCount} bots, ${res.autoRulesCount} auto-rules).`,
        'success'
      );
    } catch {
      addToast('Failed to download Vault backup.', 'error');
    } finally {
      setVaultBusy(null);
    }
  };

  const handleImportVaultFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setVaultBusy('import');
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as AdminVaultBundle;
      if (!parsed || !Array.isArray(parsed.sessions)) {
        addToast('Invalid Vault JSON file format.', 'error');
        return;
      }
      const res = await restoreAdminVaultFromStorageOrBundle(parsed, false);
      setVaultMeta(getLocalVaultMeta());
      if (res.success) {
        addToast(
          `Imported & restored ${res.restoredCount} bot session(s) and ${res.importedRulesCount} auto-rule(s).`,
          'success'
        );
        setTimeout(() => void onRefreshAll(), 1800);
      } else {
        addToast(res.message || 'Import completed with 0 new sessions.', 'info');
      }
    } catch {
      addToast('Failed to parse Vault JSON file.', 'error');
    } finally {
      setVaultBusy(null);
    }
  };

  const handleReconnect = async (bot: PairedBotAccount) => {
    soundFX.playClick();
    setReconnectingId(bot.sessionId);
    try {
      const res = await fetch('/api/admin/paired-bots/reconnect', {
        method: 'POST',
        headers: withAuthHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({ sessionId: bot.sessionId }),
      });
      const d = await res.json();
      if (d.success) {
        addToast(`Reconnect triggered for ${formatPhoneDisplay(bot.pairedNumber)}`, 'success');
        setTimeout(() => void onRefresh(), 1500);
      } else {
        addToast(d.message || 'Reconnect failed', 'error');
      }
    } catch {
      addToast('Failed to contact server', 'error');
    } finally {
      setReconnectingId(null);
    }
  };

  const handleUnlink = async (bot: PairedBotAccount) => {
    soundFX.playClick();
    setUnlinkingId(bot.sessionId);
    try {
      const res = await fetch('/api/admin/paired-bots/unlink', {
        method: 'POST',
        headers: withAuthHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({ sessionId: bot.sessionId }),
      });
      const d = await res.json();
      if (d.success) {
        addToast(`Disconnected & unlinked session ${bot.sessionId}`, 'success');
        setConfirmUnlinkId(null);
        if (selectedBot?.sessionId === bot.sessionId) setSelectedBot(null);
        await onRefreshAll();
      } else {
        addToast(d.message || 'Failed to unlink bot session', 'error');
      }
    } catch {
      addToast('Failed to contact server', 'error');
    } finally {
      setUnlinkingId(null);
    }
  };

  return (
    <div className="space-y-5">
      {/* KPI Header */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="rounded-2xl border border-emerald-500/30 bg-[#060C18] p-4">
          <div className="text-xs text-slate-400">Connected Bots (Online)</div>
          <div className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-emerald-400 flex items-center gap-2">
            {onlineCount > 0 && <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />}
            <span>{onlineCount}</span>
          </div>
        </div>
        <div className="rounded-2xl border border-white/10 bg-[#060C18] p-4">
          <div className="text-xs text-slate-400">Disconnected Bots</div>
          <div className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-amber-300">
            {disconnectedCount}
          </div>
        </div>
        <div className="rounded-2xl border border-purple-500/25 bg-[#060C18] p-4">
          <div className="text-xs text-slate-400">Paired WhatsApp Accounts</div>
          <div className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-purple-300">
            {pairedAccountCount}
          </div>
        </div>
        <div className="rounded-2xl border border-cyan-500/25 bg-[#060C18] p-4">
          <div className="text-xs text-slate-400">Unique Connected Owners</div>
          <div className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-[#00F0FF]">
            {pairedBotsSummary?.uniqueCustomersConnected ?? 0}
          </div>
        </div>
      </div>

      {/* GitHub & Cloud Session Vault Persistence Bar */}
      <div className="rounded-2xl border border-cyan-500/30 bg-[#060C18] p-4 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
        <div className="space-y-1 min-w-0">
          <div className="flex items-center gap-2 text-xs font-mono font-bold text-[#00F0FF]">
            <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>GITHUB &amp; CLOUD SESSION VAULT</span>
            <span className="text-[11px] font-normal text-slate-400 tabular-nums">
              · {Math.max(vaultMeta.adminCount, pairedAccountCount)} protected session(s)
            </span>
          </div>
          <p className="text-xs text-slate-400 leading-relaxed">
            Auto-saves WhatsApp sessions &amp; Channel Boost rules across GitHub pushes and server redeploys.
            {vaultMeta.lastSyncedAt && (
              <span className="font-mono text-slate-500 ml-1.5">
                Last Vault sync: {new Date(vaultMeta.lastSyncedAt).toLocaleTimeString()}
              </span>
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            disabled={vaultBusy !== null}
            onClick={handleSyncVaultNow}
            className="px-3 py-2 rounded-xl border border-cyan-500/40 bg-cyan-500/15 hover:bg-cyan-500/25 text-[#00F0FF] text-xs font-mono font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <Cloud className={`w-3.5 h-3.5 ${vaultBusy === 'sync' ? 'animate-pulse' : ''}`} />
            <span>{vaultBusy === 'sync' ? 'Syncing...' : 'Sync Vault Now'}</span>
          </button>

          <button
            type="button"
            disabled={vaultBusy !== null}
            onClick={handleRestoreFromVault}
            className="px-3 py-2 rounded-xl border border-emerald-500/40 bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 text-xs font-mono font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <RotateCcw className={`w-3.5 h-3.5 ${vaultBusy === 'restore' ? 'animate-spin' : ''}`} />
            <span>{vaultBusy === 'restore' ? 'Restoring...' : 'Restore from Vault'}</span>
          </button>

          <button
            type="button"
            disabled={vaultBusy !== null}
            onClick={handleDownloadVaultFile}
            className="px-3 py-2 rounded-xl border border-purple-500/35 bg-purple-500/15 hover:bg-purple-500/25 text-purple-200 text-xs font-mono font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <Download className="w-3.5 h-3.5" />
            <span>{vaultBusy === 'download' ? 'Exporting...' : 'Download (.json)'}</span>
          </button>

          <button
            type="button"
            disabled={vaultBusy !== null}
            onClick={() => importInputRef.current?.click()}
            className="px-3 py-2 rounded-xl border border-white/15 bg-[#091224] hover:border-cyan-400/40 text-slate-200 text-xs font-mono font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <Upload className="w-3.5 h-3.5" />
            <span>{vaultBusy === 'import' ? 'Importing...' : 'Import (.json)'}</span>
          </button>
          <input
            ref={importInputRef}
            type="file"
            accept="application/json,.json"
            onChange={handleImportVaultFile}
            className="hidden"
          />
        </div>
      </div>

      {/* Filter Toolbar */}
      <div className="rounded-2xl border border-white/10 bg-[#060C18] p-4 space-y-3">
        <div className="flex flex-col lg:flex-row lg:items-center gap-3">
          <div className="flex-1 flex items-center gap-2.5 bg-[#091224] border border-white/10 rounded-xl px-3.5 py-2.5 text-xs">
            <Search className="w-4 h-4 text-cyan-400 shrink-0" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by owner email, phone number, bot name, or session ID..."
              className="bg-transparent flex-1 text-white placeholder-slate-500 focus:outline-none font-mono"
            />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {(['ALL', 'ONLINE', 'OFFLINE'] as const).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`px-3 py-2 rounded-xl text-xs font-mono font-semibold whitespace-nowrap cursor-pointer ${
                  statusFilter === st
                    ? 'bg-[#00F0FF] text-slate-950'
                    : 'bg-[#091224] text-slate-300 border border-white/10 hover:border-cyan-400/40'
                }`}
              >
                {st}
              </button>
            ))}
            <button
              type="button"
              onClick={handleManualSync}
              disabled={refreshing}
              className="px-3 py-2 rounded-xl border border-purple-500/35 bg-purple-500/15 hover:bg-purple-500/25 text-purple-200 text-xs font-mono font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
              <span>Sync{lastPairedSyncAt ? ` · ${lastPairedSyncAt}` : ''}</span>
            </button>
          </div>
        </div>

        <div className="flex items-center gap-2 overflow-x-auto pb-0.5 text-xs font-mono">
          {(['ALL', 'mini', 'pro', 'business', 'autoreply'] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTypeFilter(t)}
              className={`px-3 py-1 rounded-lg uppercase whitespace-nowrap cursor-pointer ${
                typeFilter === t
                  ? 'bg-purple-500/25 text-purple-200 border border-purple-400/50'
                  : 'bg-[#091224] text-slate-400 border border-white/5 hover:text-white'
              }`}
            >
              {t === 'autoreply' ? 'Auto-Reply' : t}
            </button>
          ))}
        </div>
      </div>

      {/* Bots Grid */}
      {filteredBots.length === 0 ? (
        <div className="rounded-2xl border border-white/10 bg-[#060C18] p-10 text-center space-y-2">
          <Bot className="w-8 h-8 text-slate-500 mx-auto" />
          <p className="text-sm font-semibold text-white">No matching WhatsApp bots found</p>
          <p className="text-xs text-slate-400 font-mono">
            Adjust search or connection filters to view paired sessions.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
          {filteredBots.map((bot) => {
            const waDigits = String(bot.pairedNumber || '').replace(/[^0-9]/g, '');
            const displayPhone = formatPhoneDisplay(bot.pairedNumber);
            const isOnline = bot.isOnline;

            return (
              <div
                key={bot.sessionId}
                className={`rounded-2xl border bg-[#060C18] p-4 sm:p-5 space-y-4 transition-colors ${
                  isOnline ? 'border-emerald-500/35' : 'border-white/10 hover:border-cyan-500/30'
                }`}
              >
                {/* Header */}
                <div className="flex items-start justify-between gap-3 pb-3 border-b border-white/10">
                  <div className="min-w-0 space-y-1">
                    <div className="flex items-center gap-2">
                      {isOnline ? (
                        <Wifi className="w-4 h-4 text-emerald-400 shrink-0" />
                      ) : (
                        <WifiOff className="w-4 h-4 text-slate-500 shrink-0" />
                      )}
                      <span className="text-sm font-bold font-mono text-white truncate">
                        {displayPhone}
                      </span>
                      <span className="text-xs text-slate-400 truncate">
                        · {bot.whatsappName || bot.botName}
                      </span>
                    </div>
                    <div className="text-xs font-mono text-slate-400 flex items-center gap-1.5 truncate">
                      <Mail className="w-3 h-3 text-slate-500 shrink-0" />
                      <span className="truncate">
                        {bot.customerEmail || `Tenant: ${bot.baseUserId}`}
                      </span>
                    </div>
                  </div>

                  <div className="text-right shrink-0 space-y-1">
                    <div
                      className={`text-xs font-mono font-bold ${
                        isOnline ? 'text-emerald-400' : 'text-amber-300'
                      }`}
                    >
                      {isOnline ? 'CONNECTED' : bot.connectionStatus.toUpperCase()}
                    </div>
                    <div className="text-[11px] font-mono text-slate-400">
                      {bot.isRegistered ? 'Paired ✓' : 'Unpaired'}
                    </div>
                  </div>
                </div>

                {/* Metrics Strip */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs font-mono">
                  <div className="rounded-xl bg-[#091224] border border-white/5 p-2.5">
                    <div className="text-[10px] text-slate-500">PLAN</div>
                    <div className="font-bold text-cyan-300 uppercase mt-0.5">{bot.plan}</div>
                  </div>
                  <div className="rounded-xl bg-[#091224] border border-white/5 p-2.5">
                    <div className="text-[10px] text-slate-500">CATEGORY</div>
                    <div className="font-bold text-purple-300 uppercase mt-0.5">{bot.botCategory}</div>
                  </div>
                  <div className="rounded-xl bg-[#091224] border border-white/5 p-2.5">
                    <div className="text-[10px] text-slate-500">
                      {isOnline ? 'UPTIME' : 'LAST ACTIVE'}
                    </div>
                    <div className="font-bold text-white mt-0.5 truncate">
                      {isOnline
                        ? formatUptimeLabel(bot.uptimeSeconds)
                        : bot.lastActive
                        ? new Date(bot.lastActive).toLocaleDateString()
                        : '—'}
                    </div>
                  </div>
                  <div className="rounded-xl bg-[#091224] border border-white/5 p-2.5">
                    <div className="text-[10px] text-slate-500">MSGS / CMDS</div>
                    <div className="font-bold text-slate-200 tabular-nums mt-0.5">
                      {bot.totalMessagesReceived} / {bot.totalCommandsExecuted}
                    </div>
                  </div>
                </div>

                {/* Actions */}
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setSelectedBot(bot)}
                    className="px-3 py-2 rounded-xl border border-cyan-500/35 bg-cyan-500/10 hover:bg-cyan-500/20 text-cyan-300 text-xs font-mono font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    <span>Bot Details</span>
                  </button>

                  {waDigits && (
                    <a
                      href={`https://wa.me/${waDigits}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-3 py-2 rounded-xl border border-emerald-500/35 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-300 text-xs font-mono font-semibold inline-flex items-center gap-1.5"
                    >
                      <span>WhatsApp</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  )}

                  {!isOnline && bot.isRegistered && (
                    <button
                      type="button"
                      disabled={reconnectingId === bot.sessionId}
                      onClick={() => handleReconnect(bot)}
                      className="px-3 py-2 rounded-xl border border-purple-500/35 bg-purple-500/15 hover:bg-purple-500/25 text-purple-200 text-xs font-mono font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                    >
                      <RefreshCw
                        className={`w-3.5 h-3.5 ${
                          reconnectingId === bot.sessionId ? 'animate-spin' : ''
                        }`}
                      />
                      <span>{reconnectingId === bot.sessionId ? 'Connecting...' : 'Reconnect'}</span>
                    </button>
                  )}

                  {confirmUnlinkId === bot.sessionId ? (
                    <div className="flex items-center gap-1.5 ml-auto">
                      <button
                        type="button"
                        disabled={unlinkingId === bot.sessionId}
                        onClick={() => handleUnlink(bot)}
                        className="px-3 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-mono font-bold cursor-pointer disabled:opacity-50"
                      >
                        {unlinkingId === bot.sessionId ? 'Unlinking...' : 'Confirm Disconnect'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmUnlinkId(null)}
                        className="px-2.5 py-2 rounded-xl bg-white/10 text-slate-300 text-xs font-mono cursor-pointer"
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmUnlinkId(bot.sessionId)}
                      className="ml-auto px-3 py-2 rounded-xl border border-rose-500/35 bg-rose-500/10 hover:bg-rose-500/20 text-rose-300 text-xs font-mono font-semibold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Disconnect</span>
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Individual Bot Details Modal */}
      {selectedBot && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-sm">
          <div className="w-full max-w-2xl rounded-2xl border border-cyan-500/35 bg-[#060C18] p-5 sm:p-6 space-y-5 max-h-[90vh] overflow-y-auto">
            <div className="flex items-start justify-between gap-3 border-b border-white/10 pb-3">
              <div>
                <h3 className="text-base font-bold text-white flex items-center gap-2">
                  <Bot className="w-5 h-5 text-[#00F0FF]" />
                  <span>{selectedBot.whatsappName || selectedBot.botName}</span>
                </h3>
                <p className="text-xs font-mono text-slate-400 mt-0.5">
                  Session ID: {selectedBot.sessionId}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedBot(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs font-mono">
              <div className="rounded-xl bg-[#091224] border border-white/10 p-3 space-y-1">
                <div className="text-slate-400">Owner Email</div>
                <div className="text-white font-semibold break-all">
                  {selectedBot.customerEmail || 'Master / Local Tenant'}
                </div>
                <div className="text-slate-400 pt-1">Owner Name: {selectedBot.customerName || '—'}</div>
              </div>
              <div className="rounded-xl bg-[#091224] border border-white/10 p-3 space-y-1">
                <div className="text-slate-400 flex items-center gap-1.5">
                  <Phone className="w-3.5 h-3.5 text-emerald-400" />
                  <span>Paired WhatsApp Number</span>
                </div>
                <div className="text-emerald-300 font-bold text-sm">
                  {formatPhoneDisplay(selectedBot.pairedNumber)}
                </div>
                <div className="text-slate-400">
                  Pairing Status: {selectedBot.isRegistered ? 'Registered & Paired' : 'Unpaired'}
                </div>
              </div>
              <div className="rounded-xl bg-[#091224] border border-white/10 p-3 space-y-1">
                <div className="text-slate-400">Connection State</div>
                <div className={selectedBot.isOnline ? 'text-emerald-400 font-bold' : 'text-amber-300 font-bold'}>
                  {selectedBot.isOnline ? 'ONLINE (CONNECTED)' : selectedBot.connectionStatus.toUpperCase()}
                </div>
                <div className="text-slate-400">
                  Uptime: {formatUptimeLabel(selectedBot.uptimeSeconds)} · Prefix: {selectedBot.prefix}
                </div>
              </div>
              <div className="rounded-xl bg-[#091224] border border-white/10 p-3 space-y-1">
                <div className="text-slate-400 flex items-center gap-1.5">
                  <Calendar className="w-3.5 h-3.5 text-cyan-400" />
                  <span>Subscription &amp; Quotas</span>
                </div>
                <div className="text-cyan-300 font-bold uppercase">
                  {selectedBot.subscriptionPlan || selectedBot.plan} · {selectedBot.subscriptionStatus || 'FREE'}
                </div>
                <div className="text-slate-400">
                  {selectedBot.subscriptionExpiresAt
                    ? `Expires: ${new Date(selectedBot.subscriptionExpiresAt).toLocaleDateString()}`
                    : 'No expiration date'}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs font-mono">
              <div className="rounded-xl bg-[#091224] border border-white/10 p-3">
                <div className="text-[10px] text-slate-400">MESSAGES IN</div>
                <div className="text-base font-bold text-white tabular-nums mt-0.5">
                  {selectedBot.totalMessagesReceived}
                </div>
              </div>
              <div className="rounded-xl bg-[#091224] border border-white/10 p-3">
                <div className="text-[10px] text-slate-400">COMMANDS RUN</div>
                <div className="text-base font-bold text-cyan-300 tabular-nums mt-0.5">
                  {selectedBot.totalCommandsExecuted}
                </div>
              </div>
              <div className="rounded-xl bg-[#091224] border border-white/10 p-3">
                <div className="text-[10px] text-slate-400">AI QUERIES</div>
                <div className="text-base font-bold text-purple-300 tabular-nums mt-0.5">
                  {selectedBot.totalAiQueries || 0}
                </div>
              </div>
              <div className="rounded-xl bg-[#091224] border border-white/10 p-3">
                <div className="text-[10px] text-slate-400">ACTIVE GROUPS</div>
                <div className="text-base font-bold text-emerald-300 tabular-nums mt-0.5">
                  {selectedBot.activeGroupCount || 0}
                </div>
              </div>
            </div>

            <div className="text-xs font-mono text-slate-400 flex items-center justify-between border-t border-white/10 pt-3">
              <span>Last Active: {new Date(selectedBot.lastActive).toLocaleString()}</span>
              <span>Owner Number: {selectedBot.ownerNumber}</span>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2">
              {!selectedBot.isOnline && selectedBot.isRegistered && (
                <button
                  type="button"
                  disabled={reconnectingId === selectedBot.sessionId}
                  onClick={() => handleReconnect(selectedBot)}
                  className="px-4 py-2 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold text-xs cursor-pointer"
                >
                  {reconnectingId === selectedBot.sessionId ? 'Reconnecting...' : 'Reconnect Bot'}
                </button>
              )}
              <button
                type="button"
                disabled={unlinkingId === selectedBot.sessionId}
                onClick={() => handleUnlink(selectedBot)}
                className="px-4 py-2 rounded-xl bg-rose-500/20 hover:bg-rose-500/30 border border-rose-500/40 text-rose-300 font-bold text-xs cursor-pointer"
              >
                {unlinkingId === selectedBot.sessionId ? 'Unlinking...' : 'Disconnect & Unlink Session'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
