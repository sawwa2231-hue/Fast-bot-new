import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  ArrowLeft,
  Check,
  CheckCircle2,
  Copy,
  Link as LinkIcon,
  MessageSquareText,
  Phone,
  Play,
  QrCode,
  Radio,
  RefreshCw,
  RotateCcw,
  Save,
  ShieldCheck,
  Square,
  Terminal,
  Trash2,
  Users,
  Clock,
  ChevronDown,
  ChevronUp,
  AlertTriangle,
  Image as ImageIcon,
  Upload,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { ServerBotState, ServerBotLog } from '../types';
import { withAuthHeaders } from '../utils/authHeaders';
import { normalizeWhatsAppNumber } from '../utils/phone';
import { soundFX } from '../utils/sound';

interface SingleReplyPublicConfig {
  enabled: boolean;
  replyText: string;
  imageUrl: string;
  replyMode: 'once' | 'cooldown';
  cooldownMinutes: number;
  sendToGroups: boolean;
  totalSent: number;
  uniqueCustomersCount: number;
  recentRecipients: Array<{ key: string; display: string; sentAt: number }>;
  updatedAt: string;
}

interface SingleReplyBotViewProps {
  embedded?: boolean;
}

export const SingleReplyBotView: React.FC<SingleReplyBotViewProps> = ({ embedded = false }) => {
  const { authToken, effectiveUserId, setActiveTab, addToast } = useApp();
  const autoReplyBotUserId = `${effectiveUserId || 'primary'}__autoreply`;
  const isAuthReady = Boolean(authToken && effectiveUserId && effectiveUserId !== 'guest');

  const [botState, setBotState] = useState<ServerBotState | null>(null);
  const [logs, setLogs] = useState<ServerBotLog[]>([]);
  const [config, setConfig] = useState<SingleReplyPublicConfig | null>(null);

  // Editable form state
  const [enabled, setEnabled] = useState(true);
  const [replyText, setReplyText] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [replyMode, setReplyMode] = useState<'once' | 'cooldown'>('once');
  const [cooldownMinutes, setCooldownMinutes] = useState(1440);
  const [sendToGroups, setSendToGroups] = useState(false);
  const [isDirty, setIsDirty] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isUploadingImage, setIsUploadingImage] = useState(false);
  const [isResettingSent, setIsResettingSent] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Pairing & controls state
  const [mode, setMode] = useState<'pairCode' | 'qrCode'>('pairCode');
  const [countryCode, setCountryCode] = useState('94');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);
  const [isGeneratingQr, setIsGeneratingQr] = useState(false);
  const [qrError, setQrError] = useState<string | null>(null);
  const [pairError, setPairError] = useState<string | null>(null);
  const [localPairCode, setLocalPairCode] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [secondsRemaining, setSecondsRemaining] = useState(120);
  const [showLogs, setShowLogs] = useState(false);
  const [confirmClearSession, setConfirmClearSession] = useState(false);
  const isQrRequestedRef = useRef(false);
  const autoQrAttemptedRef = useRef(false);

  useEffect(() => {
    setBotState(null);
    setLocalPairCode(null);
    setQrError(null);
    setPairError(null);
    autoQrAttemptedRef.current = false;
  }, [autoReplyBotUserId]);

  const fetchBotStatusAndLogs = useCallback(async () => {
    if (!isAuthReady) return;
    try {
      const headers = withAuthHeaders({ 'x-user-id': autoReplyBotUserId });
      const [statusRes, logsRes] = await Promise.all([
        fetch(`/api/bot/status?userId=${encodeURIComponent(autoReplyBotUserId)}`, { headers }),
        fetch(`/api/bot/logs?userId=${encodeURIComponent(autoReplyBotUserId)}`, { headers }),
      ]);
      if (statusRes.ok) {
        const d = await statusRes.json();
        if (d?.success && d.data) {
          setBotState(d.data);
          if (d.data.isOnline) {
            setLocalPairCode(null);
            setQrError(null);
            setPairError(null);
          }
        }
      }
      if (logsRes.ok) {
        const d = await logsRes.json();
        if (d?.success && Array.isArray(d.data)) {
          setLogs(d.data);
        }
      }
    } catch {}
  }, [autoReplyBotUserId, isAuthReady]);

  const fetchSingleReplyConfig = useCallback(
    async (syncForm = false) => {
      if (!isAuthReady) return;
      try {
        const res = await fetch(
          `/api/single-reply-bot/config?userId=${encodeURIComponent(autoReplyBotUserId)}`,
          {
            headers: withAuthHeaders({ 'x-user-id': autoReplyBotUserId }),
          }
        );
        if (!res.ok) return;
        const d = await res.json();
        if (d?.success && d.data) {
          setConfig(d.data);
          if (syncForm || !isDirty) {
            setEnabled(Boolean(d.data.enabled));
            setReplyText(String(d.data.replyText || ''));
            setImageUrl(String(d.data.imageUrl || ''));
            setReplyMode(d.data.replyMode === 'cooldown' ? 'cooldown' : 'once');
            setCooldownMinutes(Number(d.data.cooldownMinutes || 1440));
            setSendToGroups(Boolean(d.data.sendToGroups));
          }
        }
      } catch {}
    },
    [autoReplyBotUserId, isDirty, isAuthReady]
  );

  useEffect(() => {
    if (!isAuthReady) return;
    void fetchBotStatusAndLogs();
    void fetchSingleReplyConfig(true);
    const interval = setInterval(() => {
      void fetchBotStatusAndLogs();
      void fetchSingleReplyConfig(false);
    }, 3500);
    return () => clearInterval(interval);
  }, [fetchBotStatusAndLogs, fetchSingleReplyConfig, isAuthReady]);

  const rawPairCode = botState?.pairingCode || localPairCode;
  const activePairCode = rawPairCode && rawPairCode !== 'PENDING' ? rawPairCode : null;

  useEffect(() => {
    if (activePairCode) {
      setSecondsRemaining(120);
      const timer = setInterval(() => {
        setSecondsRemaining((prev) => (prev > 0 ? prev - 1 : 0));
      }, 1000);
      return () => clearInterval(timer);
    }
  }, [activePairCode]);

  const handleRequestQr = useCallback(
    async (forceNew = false) => {
      if (!isAuthReady || isQrRequestedRef.current) return;
      isQrRequestedRef.current = true;
      setIsGeneratingQr(true);
      setQrError(null);
      setPairError(null);
      if (forceNew) {
        setLocalPairCode(null);
        setBotState((prev) => (prev ? { ...prev, qrCodeDataUrl: null, pairingCode: null } : prev));
      }
      try {
        const res = await fetch('/api/bot/pair/qr', {
          method: 'POST',
          headers: withAuthHeaders({
            'Content-Type': 'application/json',
            'x-user-id': autoReplyBotUserId,
          }),
          body: JSON.stringify({ userId: autoReplyBotUserId, forceNew }),
        });
        const d = await res.json();
        if (d?.success && d?.alreadyPaired) {
          setQrError(null);
          setPairError(null);
        } else if (d?.success && d?.qr) {
          setBotState((prev) =>
            prev
              ? { ...prev, qrCodeDataUrl: d.qr, connectionStatus: 'qr_ready', pairingCode: null }
              : ({ qrCodeDataUrl: d.qr, connectionStatus: 'qr_ready', isOnline: false } as ServerBotState)
          );
          soundFX.playSuccess();
        } else {
          const msg = d?.message || 'QR code generation failed. Tap Refresh QR Code to try again.';
          setQrError(msg);
          addToast(msg, 'error');
        }
        await fetchBotStatusAndLogs();
      } catch {
        const msg = 'QR code generation request failed. Please try again.';
        setQrError(msg);
        addToast(msg, 'error');
      } finally {
        isQrRequestedRef.current = false;
        setIsGeneratingQr(false);
      }
    },
    [autoReplyBotUserId, addToast, fetchBotStatusAndLogs, isAuthReady]
  );

  useEffect(() => {
    if (mode !== 'qrCode') {
      autoQrAttemptedRef.current = false;
      return;
    }
    const hasPairedOrReconnecting =
      Boolean(botState?.pairedNumber) ||
      botState?.connectionStatus === 'connecting' ||
      botState?.connectionStatus === 'reconnecting';
    if (
      isAuthReady &&
      !botState?.isOnline &&
      !hasPairedOrReconnecting &&
      !botState?.qrCodeDataUrl &&
      !isGeneratingQr &&
      !autoQrAttemptedRef.current
    ) {
      autoQrAttemptedRef.current = true;
      void handleRequestQr(Boolean(botState?.pairingCode || localPairCode));
    }
  }, [
    mode,
    isAuthReady,
    botState?.isOnline,
    botState?.pairedNumber,
    botState?.connectionStatus,
    botState?.qrCodeDataUrl,
    botState?.pairingCode,
    localPairCode,
    isGeneratingQr,
    handleRequestQr,
  ]);

  const handleSaveConfig = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (isSaving) return;
    soundFX.playClick();
    setIsSaving(true);
    try {
      const res = await fetch('/api/single-reply-bot/config', {
        method: 'POST',
        headers: withAuthHeaders({
          'Content-Type': 'application/json',
          'x-user-id': autoReplyBotUserId,
        }),
        body: JSON.stringify({
          userId: autoReplyBotUserId,
          enabled,
          replyText,
          imageUrl: imageUrl.trim(),
          replyMode,
          cooldownMinutes: Math.max(1, Math.round(Number(cooldownMinutes) || 1440)),
          sendToGroups,
        }),
      });
      const d = await res.json();
      if (d?.success && d.data) {
        setConfig(d.data);
        setImageUrl(String(d.data.imageUrl || ''));
        setIsDirty(false);
        soundFX.playSuccess();
        addToast('ඔබේ Single Auto-Reply මැසේජ් & ෆොටෝ සාර්ථකව Save විය!', 'success');
      } else {
        addToast(d?.message || 'Failed to save message settings', 'error');
      }
    } catch {
      addToast('Failed to save auto-reply settings', 'error');
    } finally {
      setIsSaving(false);
    }
  };

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      addToast('කරුණාකර වලංගු PNG, JPG, WEBP හෝ GIF ෆොටෝ එකක් තෝරන්න.', 'error');
      return;
    }
    if (file.size > 8 * 1024 * 1024) {
      addToast('ෆොටෝ එක 8MB ට වඩා අඩු විය යුතුය.', 'error');
      return;
    }

    setIsUploadingImage(true);
    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ''));
        reader.onerror = () => reject(new Error('Failed to read image file'));
        reader.readAsDataURL(file);
      });

      const res = await fetch('/api/single-reply-bot/upload-image', {
        method: 'POST',
        headers: withAuthHeaders({
          'Content-Type': 'application/json',
          'x-user-id': autoReplyBotUserId,
        }),
        body: JSON.stringify({ userId: autoReplyBotUserId, imageBase64: dataUrl }),
      });
      const d = await res.json();
      if (d?.success && d.url) {
        setImageUrl(d.url);
        if (d.data) setConfig(d.data);
        soundFX.playSuccess();
        addToast('ෆොටෝ එක සාර්ථකව ඇඩ් විය!', 'success');
      } else {
        addToast(d?.message || 'ෆොටෝ upload කිරීම අසාර්ථක විය.', 'error');
      }
    } catch {
      addToast('ෆොටෝ upload කිරීමේදී දෝෂයක් ඇති විය.', 'error');
    } finally {
      setIsUploadingImage(false);
    }
  };

  const handleRemovePhoto = () => {
    soundFX.playClick();
    setImageUrl('');
    setIsDirty(true);
  };

  const handleResetSentHistory = async () => {
    if (isResettingSent) return;
    soundFX.playClick();
    setIsResettingSent(true);
    try {
      const res = await fetch('/api/single-reply-bot/reset-sent', {
        method: 'POST',
        headers: withAuthHeaders({
          'Content-Type': 'application/json',
          'x-user-id': autoReplyBotUserId,
        }),
        body: JSON.stringify({ userId: autoReplyBotUserId }),
      });
      const d = await res.json();
      if (d?.success && d.data) {
        setConfig(d.data);
        soundFX.playSuccess();
        addToast('Sent customer history cleared. නව පණිවිඩ වලට නැවත 1 වරක් යවනු ඇත.', 'success');
      } else {
        addToast(d?.message || 'Failed to clear sent history', 'error');
      }
    } catch {
      addToast('Failed to reset sent history', 'error');
    } finally {
      setIsResettingSent(false);
    }
  };

  const handleGeneratePairCode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAuthReady) {
      addToast('කරුණාකර පළමුව ගිණුම Load වන තෙක් මොහොතක් රැඳී සිටින්න.', 'error');
      return;
    }
    const cleanCC = countryCode.replace(/\D/g, '') || '94';
    const rawDigits = phoneNumber.replace(/\D/g, '');
    if (!rawDigits) {
      addToast('කරුණාකර WhatsApp දුරකථන අංකය ඇතුළත් කරන්න', 'error');
      return;
    }
    let combinedPhone = rawDigits;
    if (rawDigits.startsWith('00')) {
      combinedPhone = rawDigits.slice(2);
    } else if (rawDigits.startsWith('0')) {
      combinedPhone = `${cleanCC}${rawDigits.slice(1)}`;
    } else if (rawDigits.length <= 10 && !rawDigits.startsWith(cleanCC)) {
      combinedPhone = `${cleanCC}${rawDigits}`;
    }
    const fullPhone = normalizeWhatsAppNumber(combinedPhone, cleanCC);
    if (!fullPhone || fullPhone.length < 9) {
      addToast('වලංගු දුරකථන අංකයක් ඇතුළත් කරන්න (උදා: 0740712934)', 'error');
      return;
    }
    soundFX.playClick();
    setIsGenerating(true);
    setLocalPairCode(null);
    setPairError(null);
    try {
      const res = await fetch('/api/bot/pair/code', {
        method: 'POST',
        headers: withAuthHeaders({
          'Content-Type': 'application/json',
          'x-user-id': autoReplyBotUserId,
        }),
        body: JSON.stringify({ userId: autoReplyBotUserId, phoneNumber: fullPhone }),
      });
      const d = await res.json();
      if (d?.success && d.code && d.code !== 'PENDING') {
        setLocalPairCode(d.code);
        setBotState((prev) =>
          prev
            ? { ...prev, pairingCode: d.code, qrCodeDataUrl: null, connectionStatus: 'pairing_code_ready' }
            : ({ pairingCode: d.code, connectionStatus: 'pairing_code_ready', isOnline: false } as ServerBotState)
        );
        soundFX.playSuccess();
        addToast(`Pairing Code ready: ${d.code}`, 'success');
        await fetchBotStatusAndLogs();
      } else if (d?.success && d.code === 'PENDING') {
        addToast('WhatsApp gateway වෙත සම්බන්ධ වෙමින් පවතී...', 'info');
        let resolvedCode: string | null = null;
        for (let i = 0; i < 25; i++) {
          await new Promise((r) => setTimeout(r, 800));
          const sRes = await fetch(
            `/api/bot/status?userId=${encodeURIComponent(autoReplyBotUserId)}`,
            { headers: withAuthHeaders({ 'x-user-id': autoReplyBotUserId }) }
          );
          if (sRes.ok) {
            const sJson = await sRes.json();
            if (sJson?.success && sJson.data) {
              setBotState(sJson.data);
              const fetchedCode = sJson.data.pairingCode;
              if (fetchedCode && fetchedCode !== 'PENDING') {
                resolvedCode = fetchedCode;
                setLocalPairCode(fetchedCode);
                soundFX.playSuccess();
                addToast(`Pairing Code ready: ${fetchedCode}`, 'success');
                break;
              }
              if (sJson.data.connectionStatus === 'disconnected' && i > 4) {
                break;
              }
            }
          }
        }
        if (!resolvedCode) {
          const msg = 'කෝඩ් එක ලබාගැනීමට නොහැකි විය. අංකය පරීක්ෂා කර නැවත උත්සාහ කරන්න.';
          setPairError(msg);
          addToast(msg, 'error');
        }
        await fetchBotStatusAndLogs();
      } else {
        const msg = d?.message || 'Pairing code generation failed. Please try again.';
        setPairError(msg);
        addToast(msg, 'error');
        await fetchBotStatusAndLogs();
      }
    } catch {
      const msg = 'Failed to generate pairing code';
      setPairError(msg);
      addToast(msg, 'error');
    } finally {
      setIsGenerating(false);
    }
  };

  const handleCopyCode = () => {
    if (!activePairCode) return;
    const cleanCode = activePairCode.replace(/[^A-Za-z0-9]/g, '');
    soundFX.playClick();
    navigator.clipboard.writeText(cleanCode);
    setCopied(true);
    addToast(`Pairing code (${cleanCode}) copied!`, 'success');
    setTimeout(() => setCopied(false), 2500);
  };

  const handleBotAction = async (endpoint: '/api/bot/start' | '/api/bot/stop' | '/api/bot/restart' | '/api/bot/clear-session') => {
    soundFX.playClick();
    try {
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: withAuthHeaders({
          'Content-Type': 'application/json',
          'x-user-id': autoReplyBotUserId,
        }),
        body: JSON.stringify({ userId: autoReplyBotUserId }),
      });
      const d = await res.json();
      if (d?.success) {
        soundFX.playSuccess();
        addToast(d.message || 'Action completed', 'success');
        setConfirmClearSession(false);
        if (endpoint === '/api/bot/clear-session' || endpoint === '/api/bot/stop') {
          setLocalPairCode(null);
          setQrError(null);
          setPairError(null);
        }
      } else {
        addToast(d?.message || 'Action failed', 'error');
      }
      await fetchBotStatusAndLogs();
    } catch {
      addToast('Bot control request failed', 'error');
    }
  };

  const isOnline = Boolean(botState?.isOnline);
  const isPairedReconnecting =
    !isOnline &&
    Boolean(botState?.pairedNumber) &&
    (botState?.connectionStatus === 'reconnecting' || botState?.connectionStatus === 'connecting');
  const emptyMessageWarning = enabled && !replyText.trim() && !imageUrl.trim();

  return (
    <div className={embedded ? 'max-w-5xl mx-auto space-y-6' : 'max-w-5xl mx-auto px-4 py-6 pb-28 space-y-6'}>
      {!embedded && (
        <div className="flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => {
              soundFX.playClick();
              setActiveTab('dashboard');
            }}
            className="inline-flex items-center gap-2 text-xs font-semibold text-slate-400 hover:text-white transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to Dashboard</span>
          </button>

          <div
            className={`inline-flex items-center gap-2 px-3 py-1 rounded-md text-xs font-mono border ${
              isOnline
                ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                : isPairedReconnecting
                  ? 'bg-amber-500/15 border-amber-500/40 text-amber-300'
                  : 'bg-slate-800/80 border-slate-700 text-slate-300'
            }`}
          >
            <span
              className={`w-2 h-2 rounded-full ${
                isOnline ? 'bg-emerald-400 animate-pulse' : isPairedReconnecting ? 'bg-amber-400 animate-pulse' : 'bg-slate-500'
              }`}
            />
            <span>
              {isOnline ? 'AUTO-REPLY BOT ONLINE' : isPairedReconnecting ? 'RECONNECTING...' : 'STANDBY / OFFLINE'}
            </span>
          </div>
        </div>
      )}

      {/* Header Banner */}
      <div className="rounded-2xl border border-cyan-500/25 bg-[#0A101B] p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1.5">
          <div className="flex items-center gap-2.5 flex-wrap">
            <div className="w-10 h-10 rounded-xl bg-cyan-500/15 border border-cyan-500/35 flex items-center justify-center text-cyan-400 shrink-0">
              <MessageSquareText className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-xl sm:text-2xl font-bold text-white tracking-tight">
                Single Custom Message Auto-Reply Bot
              </h1>
              <p className="text-xs text-slate-400">
                කස්ටමර් කෙනෙක් මැසේජ් කළ විට ඔබ දාන එකම මැසේජ් එක විතරක් යවන වෙනම WhatsApp Bot එක.
              </p>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0 flex-wrap">
          {isOnline ? (
            <button
              type="button"
              onClick={() => handleBotAction('/api/bot/stop')}
              className="px-3.5 py-2 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/40 text-rose-300 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Square className="w-3.5 h-3.5" />
              <span>Stop Bot</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => handleBotAction('/api/bot/start')}
              className="px-3.5 py-2 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/40 text-emerald-300 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Play className="w-3.5 h-3.5" />
              <span>Start Bot</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => handleBotAction('/api/bot/restart')}
            className="px-3.5 py-2 rounded-xl bg-[#141D2D] hover:bg-[#1B273D] border border-slate-700 text-slate-200 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Restart</span>
          </button>
        </div>
      </div>

      {/* Live Metrics Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="rounded-xl border border-slate-800 bg-[#0B111E] p-4 space-y-1">
          <div className="text-[11px] text-slate-400 flex items-center justify-between">
            <span>Connection</span>
            <Radio className={`w-3.5 h-3.5 ${isOnline ? 'text-emerald-400' : isPairedReconnecting ? 'text-amber-400 animate-pulse' : 'text-slate-500'}`} />
          </div>
          <div className={`text-base font-bold font-mono ${isOnline ? 'text-emerald-400' : isPairedReconnecting ? 'text-amber-300' : 'text-amber-400'}`}>
            {isOnline ? 'ONLINE' : isPairedReconnecting ? 'RECONNECTING' : 'OFFLINE'}
          </div>
          <div className="text-[11px] text-slate-400 font-mono truncate">
            {botState?.pairedNumber ? `+${botState.pairedNumber}` : 'Not paired yet'}
          </div>
        </div>

        <div className="rounded-xl border border-slate-800 bg-[#0B111E] p-4 space-y-1">
          <div className="text-[11px] text-slate-400 flex items-center justify-between">
            <span>Auto-Reply Mode</span>
            <ShieldCheck className="w-3.5 h-3.5 text-cyan-400" />
          </div>
          <div className={`text-base font-bold ${enabled ? 'text-cyan-400' : 'text-rose-400'}`}>
            {enabled ? 'ACTIVE' : 'PAUSED'}
          </div>
          <div className="text-[11px] text-slate-400">
            {replyMode === 'once' ? '1 Message / Customer' : `Cooldown ${cooldownMinutes}m`}
          </div>
        </div>

        <div className="rounded-xl border border-slate-800 bg-[#0B111E] p-4 space-y-1">
          <div className="text-[11px] text-slate-400 flex items-center justify-between">
            <span>Messages Sent</span>
            <MessageSquareText className="w-3.5 h-3.5 text-emerald-400" />
          </div>
          <div className="text-xl font-bold font-mono tabular-nums text-white">
            {config?.totalSent ?? 0}
          </div>
          <div className="text-[11px] text-slate-400">Custom replies delivered</div>
        </div>

        <div className="rounded-xl border border-slate-800 bg-[#0B111E] p-4 space-y-1">
          <div className="text-[11px] text-slate-400 flex items-center justify-between">
            <span>Customers Replied</span>
            <Users className="w-3.5 h-3.5 text-amber-400" />
          </div>
          <div className="text-xl font-bold font-mono tabular-nums text-white">
            {config?.uniqueCustomersCount ?? 0}
          </div>
          <div className="text-[11px] text-slate-400">Unique contacts tracked</div>
        </div>
      </div>

      {/* Main 2-Column Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left: Single Custom Message Editor */}
        <form
          onSubmit={handleSaveConfig}
          className="lg:col-span-7 rounded-2xl border border-slate-800 bg-[#0B111E] p-5 sm:p-6 space-y-5"
        >
          <div className="flex items-center justify-between border-b border-slate-800 pb-3.5">
            <div>
              <h2 className="text-base sm:text-lg font-bold text-white">
                Custom Auto-Reply Message (එකම පණිවිඩය)
              </h2>
              <p className="text-xs text-slate-400">
                වෙන කිසිම command, AI, menu හෝ footer එකක් නැතුව මෙතන දාන මැසේජ් එක විතරක් යවයි.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                soundFX.playClick();
                setEnabled((prev) => !prev);
                setIsDirty(true);
              }}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition-colors cursor-pointer shrink-0 ${
                enabled
                  ? 'bg-emerald-500/20 border-emerald-500/50 text-emerald-300'
                  : 'bg-slate-800 border-slate-700 text-slate-400'
              }`}
            >
              {enabled ? 'ON' : 'OFF'}
            </button>
          </div>

          {emptyMessageWarning && (
            <div className="rounded-xl border border-amber-500/40 bg-amber-950/25 px-4 py-3 flex items-start gap-2.5 text-xs text-amber-200">
              <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
              <span>
                තවම මැසේජ් එකක් හෝ ෆොටෝ එකක් ඇතුළත් කර නැත. පහතින් ෆොටෝ හෝ මැසේජ් එක දමා Save කරන්න.
              </span>
            </div>
          )}

          {/* Photo Attachment Section */}
          <div className="rounded-xl border border-slate-800 bg-[#070B14] p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-semibold text-slate-200">
                <ImageIcon className="w-4 h-4 text-cyan-400" />
                <span>Photo Attachment (Optional · ෆොටෝ එකක් එක්ක යවන්න)</span>
              </div>
              {imageUrl.trim() && (
                <button
                  type="button"
                  onClick={handleRemovePhoto}
                  className="text-[11px] text-rose-400 hover:text-rose-300 inline-flex items-center gap-1 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                  <span>Remove Photo</span>
                </button>
              )}
            </div>

            <div className="flex flex-col sm:flex-row items-start sm:items-center gap-3.5">
              <div className="w-20 h-20 rounded-xl border border-slate-700 bg-[#0B111E] flex items-center justify-center overflow-hidden shrink-0">
                {imageUrl.trim() ? (
                  <img
                    src={imageUrl}
                    alt="Auto-Reply Attachment"
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <ImageIcon className="w-6 h-6 text-slate-600" />
                )}
              </div>

              <div className="flex-1 w-full space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/png,image/jpeg,image/webp,image/gif"
                    onChange={handlePhotoUpload}
                    className="hidden"
                  />
                  <button
                    type="button"
                    disabled={isUploadingImage}
                    onClick={() => fileInputRef.current?.click()}
                    className="px-3.5 py-2 rounded-lg bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-500/40 text-cyan-300 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    <span>{isUploadingImage ? 'Uploading...' : 'Upload Photo'}</span>
                  </button>
                  <span className="text-[11px] text-slate-400">
                    PNG, JPG, WEBP (Max 8MB)
                  </span>
                </div>

                <input
                  type="text"
                  value={imageUrl}
                  onChange={(e) => {
                    setImageUrl(e.target.value);
                    setIsDirty(true);
                  }}
                  placeholder="හෝ Photo Link (https://...) මෙතන Paste කරන්න"
                  className="w-full rounded-lg bg-[#0B111E] border border-slate-700 focus:border-cyan-500 focus:outline-none px-3 py-2 text-xs text-white placeholder:text-slate-500"
                />
              </div>
            </div>
          </div>

          {/* Message Input */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs">
              <label htmlFor="single-reply-textarea" className="font-semibold text-slate-200">
                Customer Message / Photo Caption
              </label>
              <span className="text-slate-400 font-mono text-[11px]">
                {replyText.length} / 4000
              </span>
            </div>
            <textarea
              id="single-reply-textarea"
              rows={5}
              maxLength={4000}
              value={replyText}
              onChange={(e) => {
                setReplyText(e.target.value);
                setIsDirty(true);
              }}
              placeholder="උදා: ආයුබෝවන්! ඔබගේ පණිවිඩය ලැබුණා. අපගේ නියෝජිතයෙක් ඉක්මනින් ඔබව සම්බන්ධ කරගනු ඇත..."
              className="w-full rounded-xl bg-[#070B14] border border-slate-700 focus:border-cyan-500 focus:outline-none p-3.5 text-sm text-white placeholder:text-slate-500 leading-relaxed resize-y"
            />
          </div>

          {/* Live WhatsApp Bubble Preview */}
          {(replyText.trim() || imageUrl.trim()) && (
            <div className="rounded-xl border border-slate-800 bg-[#060911] p-4 space-y-2">
              <div className="text-[11px] font-mono uppercase tracking-wider text-slate-400">
                WhatsApp Customer Preview
              </div>
              <div className="inline-block max-w-sm rounded-xl rounded-tl-sm bg-[#0F2C27] border border-emerald-500/25 p-2 space-y-2">
                {imageUrl.trim() && (
                  <img
                    src={imageUrl}
                    alt="WhatsApp Preview"
                    className="w-full max-h-56 object-cover rounded-lg"
                  />
                )}
                {replyText.trim() && (
                  <div className="px-1.5 pb-1 text-xs sm:text-sm text-slate-100 whitespace-pre-wrap break-words">
                    {replyText}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Delivery Rule */}
          <div className="space-y-2.5">
            <div className="text-xs font-semibold text-slate-200">
              කස්ටමර් කෙනෙකුට යැවෙන වාර ගණන (Delivery Rule)
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => {
                  soundFX.playClick();
                  setReplyMode('once');
                  setIsDirty(true);
                }}
                className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                  replyMode === 'once'
                    ? 'border-cyan-500 bg-cyan-500/10 text-white'
                    : 'border-slate-800 bg-[#080D18] text-slate-400 hover:border-slate-700'
                }`}
              >
                <div className="text-xs font-bold flex items-center gap-1.5">
                  <CheckCircle2 className={`w-3.5 h-3.5 ${replyMode === 'once' ? 'text-cyan-400' : 'text-slate-500'}`} />
                  <span>1 Message Per Customer (Strict)</span>
                </div>
                <p className="text-[11px] text-slate-400 mt-1">
                  කස්ටමර් මැසේජ් කීයක් දැම්මත් මුල්ම මැසේජ් එකට විතරක් 1 පාරක් reply යයි.
                </p>
              </button>

              <button
                type="button"
                onClick={() => {
                  soundFX.playClick();
                  setReplyMode('cooldown');
                  setIsDirty(true);
                }}
                className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                  replyMode === 'cooldown'
                    ? 'border-cyan-500 bg-cyan-500/10 text-white'
                    : 'border-slate-800 bg-[#080D18] text-slate-400 hover:border-slate-700'
                }`}
              >
                <div className="text-xs font-bold flex items-center gap-1.5">
                  <Clock className={`w-3.5 h-3.5 ${replyMode === 'cooldown' ? 'text-cyan-400' : 'text-slate-500'}`} />
                  <span>Repeat After Cooldown</span>
                </div>
                <p className="text-[11px] text-slate-400 mt-1">
                  නියමිත විනාඩි ගණනකට පසු නැවත මැසේජ් කළොත් නැවත 1 පාරක් යවයි.
                </p>
              </button>
            </div>

            {replyMode === 'cooldown' && (
              <div className="flex items-center gap-3 pt-1">
                <label htmlFor="cooldown-mins" className="text-xs text-slate-300">
                  Cooldown (Minutes):
                </label>
                <input
                  id="cooldown-mins"
                  type="number"
                  min={1}
                  max={10080}
                  value={cooldownMinutes}
                  onChange={(e) => {
                    setCooldownMinutes(Math.max(1, Number(e.target.value) || 60));
                    setIsDirty(true);
                  }}
                  className="w-28 rounded-lg bg-[#070B14] border border-slate-700 px-3 py-1.5 text-xs font-mono text-white"
                />
              </div>
            )}
          </div>

          {/* DM-only / Group Option */}
          <label className="flex items-center justify-between gap-3 rounded-xl border border-slate-800 bg-[#080D18] px-3.5 py-2.5 cursor-pointer">
            <div>
              <div className="text-xs font-semibold text-slate-200">
                Also reply inside WhatsApp Groups
              </div>
              <div className="text-[11px] text-slate-400">
                Off තබා ඇති විට Inbox (DM) එන කස්ටමර්ලට පමණක් reply යවයි (Recommended).
              </div>
            </div>
            <input
              type="checkbox"
              checked={sendToGroups}
              onChange={(e) => {
                setSendToGroups(e.target.checked);
                setIsDirty(true);
              }}
              className="w-4 h-4 accent-cyan-500"
            />
          </label>

          {/* Action Buttons */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-800">
            <button
              type="button"
              onClick={handleResetSentHistory}
              disabled={isResettingSent || (config?.uniqueCustomersCount ?? 0) === 0}
              className="px-3.5 py-2.5 rounded-xl border border-slate-700 bg-[#121A2B] hover:bg-[#19243B] text-slate-200 text-xs font-semibold inline-flex items-center gap-2 disabled:opacity-45 cursor-pointer"
            >
              <RotateCcw className={`w-3.5 h-3.5 ${isResettingSent ? 'animate-spin' : ''}`} />
              <span>Reset Sent List ({config?.uniqueCustomersCount ?? 0})</span>
            </button>

            <button
              type="submit"
              disabled={isSaving}
              className="px-5 py-2.5 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 text-xs font-extrabold uppercase tracking-wide inline-flex items-center gap-2 shadow-[0_0_18px_rgba(6,182,212,0.25)] disabled:opacity-50 cursor-pointer"
            >
              <Save className="w-4 h-4" />
              <span>{isSaving ? 'Saving...' : isDirty ? 'Save Message' : 'Saved'}</span>
            </button>
          </div>
        </form>

        {/* Right: Dedicated WhatsApp Pairing & Logs */}
        <div className="lg:col-span-5 space-y-5">
          <div className="rounded-2xl border border-slate-800 bg-[#0B111E] p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div>
                <h2 className="text-base font-bold text-white flex items-center gap-2">
                  <LinkIcon className="w-4 h-4 text-cyan-400" />
                  <span>Auto-Reply Bot WhatsApp Link</span>
                </h2>
                <p className="text-[11px] text-slate-400">
                  ඔබේ ප්‍රධාන Bot හා Business Bot වලින් සම්පූර්ණයෙන්ම වෙන් වූ session එකකි.
                </p>
              </div>
            </div>

            {isOnline ? (
              <div className="rounded-xl border border-emerald-500/35 bg-emerald-950/20 p-4 space-y-3">
                <div className="flex items-center gap-2.5">
                  <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
                  <div className="min-w-0">
                    <div className="text-sm font-bold text-emerald-300">
                      WhatsApp Connected
                    </div>
                    <div className="text-xs font-mono text-slate-300 truncate">
                      +{botState?.pairedNumber || 'Connected'}
                    </div>
                  </div>
                </div>
                <p className="text-xs text-slate-300 leading-relaxed">
                  මෙම අංකයට කස්ටමර් කෙනෙක් මැසේජ් කළ විට ඉහත සඳහන් ඔබේ මැසේජ් එක විතරක් 1 වරක් යවනු ලැබේ.
                </p>
              </div>
            ) : isPairedReconnecting ? (
              <div className="rounded-xl border border-amber-500/35 bg-amber-950/20 p-4 space-y-3">
                <div className="flex items-center gap-2.5">
                  <RefreshCw className="w-5 h-5 text-amber-400 animate-spin shrink-0" />
                  <div className="min-w-0">
                    <div className="text-sm font-bold text-amber-300">
                      WhatsApp Connected — Auto-Reconnecting...
                    </div>
                    <div className="text-xs font-mono text-slate-300 truncate">
                      +{botState?.pairedNumber}
                    </div>
                  </div>
                </div>
                <p className="text-xs text-slate-300 leading-relaxed">
                  ඔබගේ අංකය සුරක්ෂිතව සම්බන්ධ වී ඇත. Update/Restart එකෙන් පසු ස්වයංක්‍රීයව නැවත සම්බන්ධ වෙමින් පවතී (නැවත Pair කිරීම අවශ්‍ය නොවේ).
                </p>
              </div>
            ) : (
              <>
                <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-[#070B14] border border-slate-800">
                  <button
                    type="button"
                    onClick={() => {
                      soundFX.playClick();
                      setQrError(null);
                      setMode('pairCode');
                    }}
                    className={`py-2 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer ${
                      mode === 'pairCode'
                        ? 'bg-cyan-500 text-slate-950'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    <Phone className="w-3.5 h-3.5" />
                    <span>Pair Code</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      soundFX.playClick();
                      setPairError(null);
                      setMode('qrCode');
                      if (botState?.pairingCode || localPairCode) {
                        autoQrAttemptedRef.current = true;
                        void handleRequestQr(true);
                      }
                    }}
                    className={`py-2 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer ${
                      mode === 'qrCode'
                        ? 'bg-cyan-500 text-slate-950'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    <QrCode className="w-3.5 h-3.5" />
                    <span>QR Code</span>
                  </button>
                </div>

                {mode === 'pairCode' ? (
                  <form onSubmit={handleGeneratePairCode} className="space-y-3">
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={countryCode}
                        onChange={(e) => setCountryCode(e.target.value.replace(/\D/g, '').slice(0, 4))}
                        className="w-16 rounded-xl bg-[#070B14] border border-slate-700 px-2.5 py-2.5 text-center text-xs font-mono text-white"
                        placeholder="94"
                        aria-label="Country code"
                      />
                      <input
                        type="tel"
                        value={phoneNumber}
                        onChange={(e) => setPhoneNumber(e.target.value)}
                        className="flex-1 min-w-0 rounded-xl bg-[#070B14] border border-slate-700 px-3 py-2.5 text-xs font-mono text-white placeholder:text-slate-500"
                        placeholder="0740712934"
                        aria-label="WhatsApp phone number"
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={isGenerating}
                      className="w-full py-2.5 px-4 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 text-xs font-extrabold uppercase tracking-wider disabled:opacity-50 inline-flex items-center justify-center gap-2 cursor-pointer"
                    >
                      {isGenerating && <RefreshCw className="w-3.5 h-3.5 animate-spin" />}
                      <span>{isGenerating ? 'Generating Code...' : 'Get Pairing Code'}</span>
                    </button>

                    {pairError && (
                      <div className="rounded-xl border border-rose-500/40 bg-rose-950/25 px-3.5 py-2.5 text-xs text-rose-200 flex items-start gap-2">
                        <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                        <span>{pairError}</span>
                      </div>
                    )}

                    {activePairCode && (
                      <div className="rounded-xl border border-cyan-500/40 bg-[#07111F] p-4 text-center space-y-2">
                        <div className="text-[11px] font-mono text-cyan-300">
                          WhatsApp Linked Devices → Link with phone number ({secondsRemaining}s)
                        </div>
                        <div className="text-2xl font-black font-mono tracking-widest text-white select-all">
                          {activePairCode}
                        </div>
                        <button
                          type="button"
                          onClick={handleCopyCode}
                          className="px-3 py-1.5 rounded-lg bg-cyan-500/20 border border-cyan-500/40 text-cyan-300 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                          <span>{copied ? 'Copied' : 'Copy Code'}</span>
                        </button>
                      </div>
                    )}
                  </form>
                ) : (
                  <div className="text-center space-y-3">
                    {isGeneratingQr ? (
                      <div className="py-12 rounded-xl border border-slate-800 bg-[#070B14] flex flex-col items-center justify-center gap-2.5 text-xs text-cyan-300">
                        <RefreshCw className="w-6 h-6 animate-spin text-cyan-400" />
                        <span>Baileys QR Code නිර්මාණය වෙමින් පවතී...</span>
                      </div>
                    ) : botState?.qrCodeDataUrl ? (
                      <div className="space-y-2">
                        <div className="inline-block p-3 rounded-xl bg-white shadow-lg">
                          <img
                            src={botState.qrCodeDataUrl}
                            alt="WhatsApp Auto-Reply Bot QR"
                            className="w-48 h-48 mx-auto"
                          />
                        </div>
                        <div className="text-[11px] text-slate-400">
                          WhatsApp → Linked Devices → Link a Device මගින් Scan කරන්න
                        </div>
                      </div>
                    ) : (
                      <div className="py-10 px-4 rounded-xl border border-slate-800 bg-[#070B14] space-y-2">
                        <div className="text-xs text-rose-300">
                          {qrError || 'QR Code එක සූදානම් නැත. පහත බොත්තම ඔබා QR Code ලබාගන්න.'}
                        </div>
                      </div>
                    )}
                    <button
                      type="button"
                      disabled={isGeneratingQr}
                      onClick={() => {
                        soundFX.playClick();
                        void handleRequestQr(true);
                      }}
                      className="w-full py-2 px-3 rounded-xl border border-slate-700 bg-[#121A2B] hover:bg-[#19243B] text-xs font-semibold text-slate-200 inline-flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer"
                    >
                      <RefreshCw className={`w-3.5 h-3.5 ${isGeneratingQr ? 'animate-spin' : ''}`} />
                      <span>{isGeneratingQr ? 'Generating QR...' : 'Refresh QR Code'}</span>
                    </button>
                  </div>
                )}
              </>
            )}

            {/* Reset Session Control */}
            <div className="pt-2 border-t border-slate-800 flex items-center justify-between gap-2">
              {!confirmClearSession ? (
                <button
                  type="button"
                  onClick={() => setConfirmClearSession(true)}
                  className="text-xs text-rose-400 hover:text-rose-300 inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Unlink / Clear Session</span>
                </button>
              ) : (
                <div className="flex items-center gap-2 text-xs">
                  <button
                    type="button"
                    onClick={() => handleBotAction('/api/bot/clear-session')}
                    className="px-2.5 py-1 rounded-lg bg-rose-600 text-white font-bold cursor-pointer"
                  >
                    Confirm Unlink
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmClearSession(false)}
                    className="px-2.5 py-1 rounded-lg bg-slate-800 text-slate-300 cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>
              )}

              <button
                type="button"
                onClick={() => setShowLogs((prev) => !prev)}
                className="text-xs text-slate-300 hover:text-white inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Terminal className="w-3.5 h-3.5 text-cyan-400" />
                <span>Logs ({logs.length})</span>
                {showLogs ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
              </button>
            </div>
          </div>

          {/* Recent Sent Customers */}
          {config && config.recentRecipients.length > 0 && (
            <div className="rounded-2xl border border-slate-800 bg-[#0B111E] p-4 space-y-2.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-slate-200">Recent Customers Replied</span>
                <span className="text-[11px] font-mono text-slate-400">
                  Last {config.recentRecipients.length}
                </span>
              </div>
              <div className="max-h-44 overflow-y-auto divide-y divide-slate-800/70">
                {config.recentRecipients.map((item) => (
                  <div key={item.key} className="py-1.5 flex items-center justify-between text-xs font-mono">
                    <span className="text-emerald-300 truncate">{item.display}</span>
                    <span className="text-slate-500 text-[11px] shrink-0">
                      {new Date(item.sentAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Collapsible Live Logs */}
          {showLogs && (
            <div className="rounded-2xl border border-slate-800 bg-[#05080F] p-4 space-y-2">
              <div className="text-xs font-mono font-bold text-cyan-400">
                Auto-Reply Bot Runtime Logs
              </div>
              <div className="max-h-56 overflow-y-auto space-y-1 font-mono text-[11px]">
                {logs.length === 0 ? (
                  <div className="text-slate-500">No logs yet.</div>
                ) : (
                  logs.slice(-40).map((log, i) => (
                    <div key={`${log.timestamp}-${i}`} className="text-slate-300 break-words">
                      <span className="text-slate-500">[{log.timestamp}]</span>{' '}
                      <span
                        className={
                          log.level === 'ERROR'
                            ? 'text-rose-400'
                            : log.level === 'SUCCESS'
                              ? 'text-emerald-400'
                              : log.level === 'WARN'
                                ? 'text-amber-400'
                                : 'text-cyan-400'
                        }
                      >
                        {log.level}
                      </span>{' '}
                      <span>{log.message}</span>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
