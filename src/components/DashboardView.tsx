import React from 'react';
import { 
  Bot,
  ShieldCheck,
  Activity,
  Copy,
  Check, 
  Terminal, 
  RefreshCw, 
  Clock, 
  Coins, 
  Sparkles, 
  Play, 
  Square,
  Link as LinkIcon,
  ArrowRight,
  MessageSquare,
  Crown,
  Sliders,
  PhoneCall,
  Rocket,
  LayoutGrid,
  Music,
  Brain,
  Gauge,
  ChevronRight,
  Zap,
  Lock,
  Store,
  Smartphone,
  KeyRound,
  Send,
  MessageSquareText,
  Building2,
  AlertTriangle
} from 'lucide-react';
import { motion } from 'motion/react';
import { useApp } from '../context/AppContext';
import { APP_CONFIG } from '../data/initialData';
import { soundFX } from '../utils/sound';
import { getPlanTheme } from '../utils/planTheme';
import { withAuthHeaders } from '../utils/authHeaders';
import { sendPayApkToWhatsApp } from '../utils/apkDownload';
import { CyberBotHologram } from './CyberBotHologram';
import { WhatsAppMenuInteractivePreview } from './WhatsAppMenuInteractivePreview';

export const DashboardView: React.FC = () => {
  const {
    user,
    effectiveUserId,
    coins,
    bots,
    serverBotState,
    restartBot,
    toggleBotState,
    stopBot,
    setOpenTerminalBot,
    setActiveTab,
    updateBotConfig,
    setOpenDeployModal,
    setOpenCoinModal,
    syncBotProfilePic,
    setOpenEditBotModal,
    subscriptionSummary,
    billingConfig,
    navigateToSubscription,
    isAdmin,
    changePlan,
    addToast,
  } = useApp();

  const [sendingPayApk, setSendingPayApk] = React.useState(false);
  const [sendingPayKey, setSendingPayKey] = React.useState(false);

  const isOnline = serverBotState?.isOnline ?? false;
  const currentPlan = user.plan;
  const pt = getPlanTheme(currentPlan);
  const isBusiness = currentPlan === 'business';
  const isPro = currentPlan === 'pro';
  const isProOrBusiness = isPro || isBusiness;
  const isProUnlocked = isAdmin || isProOrBusiness;
  const isBusinessUnlocked = isAdmin || isBusiness;
  const isMasterGloryAdmin = Boolean(
    user?.email && user.email.trim().toLowerCase() === 'sawrikasuraj759@gmail.com'
  );
  const businessBotUserId = `${effectiveUserId || 'primary'}__business`;
  const isMini = !isProOrBusiness;
  const daysRemaining = subscriptionSummary?.daysRemaining ?? 30;
  const proPriceLkr = billingConfig?.packagePricesLkr?.pro ?? 500;
  const bizPriceLkr = billingConfig?.packagePricesLkr?.business ?? 1000;

  const openBusinessSection = (section: 'store' | 'connect' | 'pay' | 'auto-orders') => {
    soundFX.playClick();
    try {
      sessionStorage.setItem('yashi_biz_initial_tab', section);
    } catch {}
    setActiveTab('business-bot');
  };

  const handleQuickSendPayApk = async () => {
    if (sendingPayApk) return;
    soundFX.playClick();
    setSendingPayApk(true);
    try {
      const res = await sendPayApkToWhatsApp(businessBotUserId);
      addToast(res.message, res.success ? 'success' : 'error');
    } finally {
      setSendingPayApk(false);
    }
  };

  const handleQuickSendPayKey = async () => {
    if (sendingPayKey) return;
    soundFX.playClick();
    setSendingPayKey(true);
    try {
      const res = await fetch('/api/business/pay/send-key-whatsapp', {
        method: 'POST',
        headers: withAuthHeaders({
          'Content-Type': 'application/json',
          'x-user-id': businessBotUserId,
        }),
        body: JSON.stringify({ userId: businessBotUserId }),
      });
      const data = await res.json();
      addToast(data.message || 'Pay key processed', data.success ? 'success' : 'error');
    } catch {
      addToast('Failed to send Pay Key to WhatsApp', 'error');
    } finally {
      setSendingPayKey(false);
    }
  };
  const runningCount = isOnline ? 1 : 0;
  const maxSlots = isBusiness ? 25 : isPro ? 5 : 1;
  const latencyDisplay = isOnline ? `${serverBotState?.lastPingMs ?? 0} ms` : '—';
  const uptimeMinutes = Math.floor((serverBotState?.uptimeSeconds || 0) / 60);
  const uptimeSeconds = (serverBotState?.uptimeSeconds || 0) % 60;
  const uptimeDisplay = isOnline ? `${uptimeMinutes}m ${uptimeSeconds}s` : 'Offline';

  const mediaUsed = serverBotState?.quotas?.mediaRequestsUsed || 0;
  const mediaMax = serverBotState?.quotas?.mediaQuotaMax || (isBusiness ? 999999 : isPro ? 1000 : 50);
  const aiUsed = serverBotState?.quotas?.aiRequestsUsed || 0;
  const aiMax = serverBotState?.quotas?.aiQuotaMax || (isBusiness ? 999999 : isPro ? 5000 : 100);

  const mediaPercent = Math.min(100, Math.round((mediaUsed / mediaMax) * 100));
  const aiPercent = Math.min(100, Math.round((aiUsed / aiMax) * 100));

  const handleToggleAntiLink = () => {
    soundFX.playClick();
    if (!isProUnlocked) {
      navigateToSubscription('pro');
      return;
    }
    updateBotConfig({ antiLink: !serverBotState?.config.antiLink });
  };

  const handleToggleAntiSpam = () => {
    soundFX.playClick();
    if (!isProUnlocked) {
      navigateToSubscription('pro');
      return;
    }
    updateBotConfig({ antiSpam: !serverBotState?.config.antiSpam });
  };

  const handleToggleMode = () => {
    soundFX.playClick();
    const newMode = serverBotState?.config.mode === 'public' ? 'private' : 'public';
    updateBotConfig({ mode: newMode });
  };

  const handleToggleAutoStatus = () => {
    soundFX.playClick();
    updateBotConfig({ autoReadStatus: !serverBotState?.config.autoReadStatus });
  };

  const handleToggleCallDetector = () => {
    soundFX.playClick();
    const currentVal = serverBotState?.config?.callDetectorEnabled ?? true;
    updateBotConfig({ callDetectorEnabled: !currentVal });
  };

  return (
    <motion.div 
      initial={{ opacity: 0, y: 15 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, ease: 'easeOut' }}
      className="w-full max-w-5xl lg:max-w-6xl mx-auto px-2.5 sm:px-4 py-3 sm:py-5 space-y-4 sm:space-y-5 pb-28 relative"
    >
      {/* 1. HERO COMMAND CENTER PANEL (Unified Design + Dynamic Plan Color Theme) */}
      <div className={`relative rounded-3xl p-[1.5px] ${pt.heroBorderGradient} ${pt.heroShadow} transition-all duration-300`}>
        <div className={`rounded-[23px] ${pt.heroInnerBg} p-4 sm:p-6 lg:p-7 relative overflow-hidden flex flex-col sm:flex-row sm:items-center justify-between gap-4`}>
          {/* Subtle Ambient Radial Highlight */}
          <div className={`absolute -top-16 -left-16 w-48 h-48 ${pt.heroOrbTop} rounded-full blur-3xl pointer-events-none transition-colors duration-300`} />
          <div className={`absolute -bottom-16 -right-16 w-56 h-56 ${pt.heroOrbBottom} rounded-full blur-3xl pointer-events-none transition-colors duration-300`} />

          {/* Left Content */}
          <div className="space-y-2 z-10 max-w-lg">
            {/* Plan Badge */}
            <div className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full border text-[10px] font-mono font-bold uppercase tracking-wider ${pt.heroBadgeCls}`}>
              <Crown className={`w-3 h-3 ${pt.heroBadgeIcon}`} />
              <span>
                {isAdmin
                  ? isBusiness
                    ? 'BUSINESS SUITE · ADMIN UNLIMITED'
                    : isPro
                    ? 'PRO PLAN · ADMIN UNLIMITED'
                    : 'MINI · ADMIN UNLOCKED'
                  : isBusiness
                  ? `BUSINESS SUITE · ${daysRemaining}D LEFT`
                  : isPro
                  ? `PRO PLAN · ${daysRemaining}D LEFT`
                  : 'MINI PLAN (FREE)'}
              </span>
            </div>

            {/* Main Headline */}
            <h1 className="text-xl sm:text-2xl lg:text-3xl font-black text-white tracking-tight leading-tight">
              Your <span className={pt.heroAccentWord}>{isBusiness ? 'Business' : isPro ? 'PRO' : 'Bot'}</span>{' '}
              <span className={`bg-gradient-to-r ${pt.heroGradientWord} bg-clip-text text-transparent`}>
                Command Center
              </span>
            </h1>

            {/* Subtitles */}
            <div className="space-y-0.5 pt-0.5">
              <p className="text-xs sm:text-sm font-semibold text-white/95">
                {isBusiness
                  ? 'Full Business Bot, Storefront, YASHI Pay & Fleet Suite Active'
                  : isPro
                  ? '5 Multi-Session Containers, Anti-Link & Expanded Quotas Unlocked'
                  : 'Ready to connect your WhatsApp?'}
              </p>
              <p className="text-[11px] sm:text-xs text-slate-400 leading-relaxed">
                {isBusiness
                  ? 'Manage your WhatsApp Store, automated customer payments, dedicated Business bot pairing, and 25 bot containers in one place.'
                  : isPro
                  ? 'Pair up to 5 devices with Anti-Link, Anti-Spam protection, 1,000 Media & 5,000 AI daily capacity.'
                  : 'Pair your WhatsApp number and start using your bot with powerful features and tools.'}
              </p>
            </div>

            {/* Big Call-to-Action Pair Button */}
            <div className="pt-2 flex flex-wrap items-center gap-2.5">
              <motion.button
                whileHover={{ scale: 1.04 }}
                whileTap={{ scale: 0.96 }}
                onClick={() => {
                  soundFX.playSuccess();
                  setActiveTab('deployments');
                }}
                className={`w-full sm:w-auto px-6 py-2.5 rounded-full ${pt.primaryCtaBtn} font-black text-xs uppercase tracking-wider flex items-center justify-center gap-2 transition-all cursor-pointer select-none whitespace-nowrap`}
              >
                <MessageSquare className="w-4 h-4 fill-slate-950 stroke-none" />
                <span>PAIR WHATSAPP</span>
                <ArrowRight className="w-4 h-4 stroke-[3]" />
              </motion.button>

              {isBusiness && (
                <motion.button
                  whileHover={{ scale: 1.03 }}
                  whileTap={{ scale: 0.97 }}
                  onClick={() => openBusinessSection('store')}
                  className={`w-full sm:w-auto px-5 py-2.5 rounded-full border ${pt.accentOutlineBtn} font-bold text-xs uppercase tracking-wider flex items-center justify-center gap-1.5 transition-all cursor-pointer select-none whitespace-nowrap`}
                >
                  <Store className="w-4 h-4" />
                  <span>Open Business Store</span>
                </motion.button>
              )}
            </div>
          </div>

          {/* Right Robot Hologram Illustration */}
          <div className="flex items-center justify-center sm:justify-end shrink-0 z-10 self-center sm:self-auto py-1 sm:py-0">
            <CyberBotHologram size="md" isOnline={isOnline} plan={currentPlan} />
          </div>
        </div>
      </div>

      {/* Expiring Soon Reminder */}
      {!isAdmin && subscriptionSummary?.isExpiringSoon && subscriptionSummary?.renewalReminderMessage && (
        <div className="p-4 rounded-2xl bg-amber-950/30 border border-amber-500/40 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2 text-amber-200">
            <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
            <span>{subscriptionSummary.renewalReminderMessage}</span>
          </div>
          <button
            type="button"
            onClick={() => navigateToSubscription(isBusiness ? 'business' : 'pro')}
            className="px-4 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold whitespace-nowrap shrink-0 cursor-pointer"
          >
            Renew {currentPlan.toUpperCase()}
          </button>
        </div>
      )}

      {/* Expired Subscription Notice */}
      {!isAdmin && subscriptionSummary?.status === 'EXPIRED' && (
        <div className="p-4 rounded-2xl bg-amber-950/30 border border-amber-500/40 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
          <div className="text-amber-200">
            <strong className="text-amber-300">Subscription Expired:</strong> Your account was downgraded to MINI (Free Forever). Renew PRO or BUSINESS via bank transfer to restore premium tools.
          </div>
          <button
            type="button"
            onClick={() => navigateToSubscription('pro')}
            className="px-4 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold whitespace-nowrap shrink-0 cursor-pointer"
          >
            Renew Subscription
          </button>
        </div>
      )}

      {/* 2. UNIFIED PLAN SWITCHER BAR */}
      <div className={`p-1 rounded-2xl ${pt.surfaceCardBg} border ${pt.surfaceCardBorder} grid grid-cols-3 gap-1 transition-colors duration-300`}>
        <button
          type="button"
          onClick={() => (isAdmin ? void changePlan('mini') : navigateToSubscription('pro'))}
          className={`py-2.5 px-2 sm:px-3 rounded-xl font-bold text-xs uppercase tracking-wider flex items-center justify-center gap-1 sm:gap-1.5 whitespace-nowrap cursor-pointer transition-all ${
            isMini
              ? 'bg-gradient-to-r from-[#00F0FF] to-[#00D2FF] text-slate-950 font-black shadow-[0_0_18px_rgba(0,240,255,0.4)]'
              : 'text-cyan-300 hover:text-white hover:bg-white/5'
          }`}
        >
          <Crown className={`w-3.5 h-3.5 shrink-0 ${isMini ? 'text-slate-950' : 'text-cyan-400'}`} />
          <span>MINI</span>
          <span className="text-[10px] font-mono opacity-80">(FREE)</span>
        </button>

        <button
          type="button"
          onClick={() => {
            soundFX.playClick();
            if (isProUnlocked) {
              void changePlan('pro');
            } else {
              navigateToSubscription('pro');
            }
          }}
          className={`py-2.5 px-2 sm:px-3 rounded-xl font-bold text-xs uppercase tracking-wider flex items-center justify-center gap-1 sm:gap-1.5 whitespace-nowrap cursor-pointer transition-all ${
            isPro
              ? 'bg-gradient-to-r from-fuchsia-400 to-purple-500 text-slate-950 font-black shadow-[0_0_18px_rgba(217,70,239,0.45)]'
              : 'text-fuchsia-300 hover:text-white hover:bg-white/5'
          }`}
        >
          {isProUnlocked ? (
            <Zap className={`w-3.5 h-3.5 shrink-0 ${isPro ? 'text-slate-950' : 'text-fuchsia-400'}`} />
          ) : (
            <Lock className="w-3 h-3 text-fuchsia-400/80 shrink-0" />
          )}
          <span>PRO</span>
          <span className={`text-[10px] font-mono tabular-nums ${isPro ? 'text-slate-950/80' : 'text-fuchsia-300'}`}>
            {isAdmin
              ? isPro
                ? 'ACTIVE'
                : 'UNLOCKED'
              : isPro
              ? `${daysRemaining}d`
              : isBusiness
              ? 'INCLUDED'
              : `LKR ${proPriceLkr.toLocaleString()}`}
          </span>
        </button>

        <button
          type="button"
          onClick={() => {
            soundFX.playClick();
            if (isBusinessUnlocked) {
              void changePlan('business');
            } else {
              navigateToSubscription('business');
            }
          }}
          className={`py-2.5 px-2 sm:px-3 rounded-xl font-bold text-xs uppercase tracking-wider flex items-center justify-center gap-1 sm:gap-1.5 whitespace-nowrap cursor-pointer transition-all ${
            isBusiness
              ? 'bg-gradient-to-r from-amber-400 to-yellow-500 text-slate-950 font-black shadow-[0_0_18px_rgba(251,191,36,0.45)]'
              : 'text-amber-300 hover:text-amber-200 hover:bg-white/5'
          }`}
        >
          {isBusinessUnlocked ? (
            <Crown className={`w-3.5 h-3.5 shrink-0 ${isBusiness ? 'text-slate-950' : 'text-amber-400'}`} />
          ) : (
            <Lock className="w-3 h-3 text-amber-400/80 shrink-0" />
          )}
          <span className="hidden sm:inline">BUSINESS</span>
          <span className="sm:hidden">BIZ</span>
          <span className={`text-[10px] font-mono tabular-nums ${isBusiness ? 'text-slate-950/80' : 'text-amber-300'}`}>
            {isAdmin
              ? isBusiness
                ? 'ACTIVE'
                : 'UNLOCKED'
              : isBusiness
              ? `${daysRemaining}d`
              : `LKR ${bizPriceLkr.toLocaleString()}`}
          </span>
        </button>
      </div>

      {/* 3. BOT STATUS CARD */}
      <div className={`p-4 sm:p-5 rounded-3xl ${pt.statusCardBg} border ${pt.statusCardBorder} shadow-[0_10px_30px_rgba(0,0,0,0.5)] flex items-center justify-between gap-3 relative overflow-hidden transition-colors duration-300`}>
        {/* Left Status Info */}
        <div className="space-y-1 z-10">
          <div className="flex items-center gap-2">
            <span className="flex h-3 w-3 relative">
              <span className={`animate-ping absolute inline-flex h-full w-full rounded-full ${isOnline ? 'bg-emerald-400' : 'bg-emerald-500'} opacity-75`} />
              <span className={`relative inline-flex rounded-full h-3 w-3 ${isOnline ? 'bg-emerald-400 shadow-[0_0_10px_#34d399]' : 'bg-emerald-500 shadow-[0_0_10px_#10b981]'}`} />
            </span>
            <span className="font-black text-sm sm:text-base tracking-wider text-emerald-400 drop-shadow-[0_0_10px_rgba(52,211,153,0.6)]">
              {isOnline ? 'BOT ONLINE' : 'BOT OFFLINE'}
            </span>
          </div>

          <p className="text-xs text-slate-300">
            {isOnline 
              ? `${serverBotState?.config.botName} · Connected to +${serverBotState?.pairedNumber}`
              : 'Connect a device to go live'}
          </p>

          {/* Quick Action Button for Status */}
          <div className="pt-2 flex items-center gap-2">
            {!serverBotState || serverBotState.connectionStatus === 'disconnected' ? (
              <button
                onClick={() => {
                  soundFX.playClick();
                  setActiveTab('deployments');
                }}
                className={`text-xs ${pt.accentText} ${pt.accentTextHover} font-bold flex items-center gap-1 hover:underline cursor-pointer`}
              >
                <span>Pair device now</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            ) : (
              <div className="flex items-center gap-2 flex-wrap">
                <button
                  onClick={() => {
                    soundFX.playClick();
                    setOpenEditBotModal(true);
                  }}
                  className={`px-3 py-1 rounded-lg border text-[11px] font-bold flex items-center gap-1.5 transition-all cursor-pointer ${pt.accentOutlineBtn}`}
                  title="Customize Bot Logo, Prefix & Automations"
                >
                  <Sliders className={`w-3.5 h-3.5 ${pt.iconAccentText}`} />
                  <span>Edit Bot &amp; Logo</span>
                </button>
                <button
                  onClick={() => {
                    soundFX.playClick();
                    restartBot();
                  }}
                  className={`px-2.5 py-1 rounded-lg bg-white/5 border border-white/10 text-[11px] ${pt.accentText} font-mono hover:bg-white/10 cursor-pointer`}
                >
                  Restart
                </button>
                <button
                  onClick={() => {
                    soundFX.playClick();
                    stopBot();
                  }}
                  className="px-2.5 py-1 rounded-lg bg-rose-500/15 border border-rose-500/30 text-[11px] text-rose-300 font-mono hover:bg-rose-500/25 font-bold cursor-pointer"
                >
                  Stop
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Right Mini Robot Hologram Graphic */}
        <div className="shrink-0 z-10 pr-1">
          <CyberBotHologram size="sm" isOnline={isOnline} plan={currentPlan} />
        </div>
      </div>

      {/* 4. STATISTICS CARDS (2x2 Grid) */}
      <div className="grid grid-cols-2 gap-3 sm:gap-4">
        {/* 1. Active Bots */}
        <div className={`p-4 rounded-2xl ${pt.surfaceCardBg} border ${pt.surfaceCardBorder} ${pt.surfaceCardHoverBorder} transition-all space-y-2`}>
          <div className={`w-9 h-9 rounded-xl ${pt.iconBoxBg} border ${pt.iconBoxBorder} ${pt.iconAccentText} flex items-center justify-center`}>
            <Bot className="w-5 h-5" />
          </div>
          <div>
            <div className="text-[11px] text-slate-400">Active Bots</div>
            <div className="text-xl sm:text-2xl font-black text-white font-mono mt-0.5 tabular-nums">
              {runningCount} <span className="text-xs font-normal text-slate-400">/ {maxSlots}</span>
            </div>
            <div className="text-[11px] text-slate-400 mt-0.5">
              {isOnline ? 'Online (24/7)' : 'Offline / Standby'}
            </div>
          </div>
        </div>

        {/* 2. Wallet Balance */}
        <div 
          onClick={() => {
            soundFX.playCoin();
            setActiveTab('wallet');
          }}
          className={`p-4 rounded-2xl ${pt.surfaceCardBg} border ${pt.surfaceCardBorder} ${pt.surfaceCardHoverBorder} transition-all space-y-2 cursor-pointer group`}
        >
          <div className={`w-9 h-9 rounded-xl ${pt.iconBoxBg} border ${pt.iconBoxBorder} ${pt.iconAccentText} flex items-center justify-center group-hover:scale-105 transition-transform`}>
            <Coins className="w-5 h-5" />
          </div>
          <div>
            <div className="text-[11px] text-slate-400">Wallet</div>
            <div className="text-xl sm:text-2xl font-black text-white font-mono mt-0.5 tabular-nums">
              <span className={pt.accentText}>{coins}</span>{' '}
              <span className="text-xs font-normal text-slate-300">coins</span>
            </div>
            <div className="text-[11px] text-slate-400 mt-0.5">
              Free credit included
            </div>
          </div>
        </div>

        {/* 3. Uptime */}
        <div className={`p-4 rounded-2xl ${pt.surfaceCardBg} border ${pt.surfaceCardBorder} ${pt.surfaceCardHoverBorder} transition-all space-y-2`}>
          <div className={`w-9 h-9 rounded-xl ${pt.iconBoxBg} border ${pt.iconBoxBorder} ${pt.iconAccentText} flex items-center justify-center`}>
            <Clock className="w-5 h-5" />
          </div>
          <div>
            <div className="text-[11px] text-slate-400">Uptime</div>
            <div className="text-xl sm:text-2xl font-black text-white font-mono mt-0.5 tabular-nums">
              {uptimeDisplay}
            </div>
            <div className="text-[11px] text-slate-400 mt-0.5">
              {isOnline ? 'Live Worker Active' : 'Not running'}
            </div>
          </div>
        </div>

        {/* 4. Socket Latency */}
        <div className={`p-4 rounded-2xl ${pt.surfaceCardBg} border ${pt.surfaceCardBorder} ${pt.surfaceCardHoverBorder} transition-all space-y-2`}>
          <div className={`w-9 h-9 rounded-xl ${pt.iconBoxBg} border ${pt.iconBoxBorder} ${pt.iconAccentText} flex items-center justify-center`}>
            <Gauge className="w-5 h-5" />
          </div>
          <div>
            <div className="text-[11px] text-slate-400">Latency</div>
            <div className="text-xl sm:text-2xl font-black text-white font-mono mt-0.5 tabular-nums">
              {latencyDisplay}
            </div>
            <div className="text-[11px] text-slate-400 mt-0.5">
              {isOnline ? 'Colombo / Asia cluster' : 'Not available'}
            </div>
          </div>
        </div>
      </div>

      {/* 5. USAGE PROGRESS BARS */}
      <div className="space-y-3">
        {/* Media Downloads Bar */}
        <div className={`p-4 rounded-2xl ${pt.surfaceCardBg} border ${pt.surfaceCardBorder} ${pt.surfaceCardHoverBorder} space-y-3 transition-colors`}>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className={`w-9 h-9 rounded-xl ${pt.iconBoxBg} border ${pt.iconBoxBorder} ${pt.iconAccentText} flex items-center justify-center shrink-0`}>
                <Music className="w-4 h-4" />
              </div>
              <div>
                <div className="text-xs sm:text-sm font-bold text-white">Media Downloads</div>
                <div className="text-[11px] text-slate-400">
                  {isBusiness ? 'Unlimited Business Quota' : isPro ? 'PRO Daily Quota (1,000)' : "Today's usage"}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <div className="text-right">
                <div className="text-xs sm:text-sm font-bold text-white font-mono tabular-nums">
                  {mediaUsed} / {isBusiness ? '∞' : mediaMax}
                </div>
                <div className="text-[10px] text-slate-400">Today</div>
              </div>
              <ChevronRight className="w-4 h-4 text-slate-400" />
            </div>
          </div>

          {/* Progress Bar */}
          <div className="w-full h-1.5 rounded-full bg-white/10 overflow-hidden">
            <div 
              className={`h-full ${pt.mediaBarGradient} rounded-full transition-all duration-500`}
              style={{ width: `${isBusiness ? Math.max(12, mediaPercent) : mediaPercent}%` }}
            />
          </div>
        </div>

        {/* AI Chat Bar */}
        <div className={`p-4 rounded-2xl ${pt.surfaceCardBg} border ${pt.surfaceCardBorder} ${pt.surfaceCardHoverBorder} space-y-3 transition-colors`}>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className={`w-9 h-9 rounded-xl ${pt.iconBoxBg} border ${pt.iconBoxBorder} ${pt.iconAccentText} flex items-center justify-center shrink-0`}>
                <Brain className="w-4 h-4" />
              </div>
              <div>
                <div className="text-xs sm:text-sm font-bold text-white">AI Chat</div>
                <div className="text-[11px] text-slate-400">
                  {isBusiness ? 'Unlimited Business AI' : isPro ? 'PRO Daily Quota (5,000)' : "Today's usage"}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <div className="text-right">
                <div className="text-xs sm:text-sm font-bold text-white font-mono tabular-nums">
                  {aiUsed} / {isBusiness ? '∞' : aiMax}
                </div>
                <div className="text-[10px] text-slate-400">Today</div>
              </div>
              <ChevronRight className="w-4 h-4 text-slate-400" />
            </div>
          </div>

          {/* Progress Bar */}
          <div className="w-full h-1.5 rounded-full bg-white/10 overflow-hidden">
            <div 
              className={`h-full ${pt.aiBarGradient} rounded-full transition-all duration-500`}
              style={{ width: `${isBusiness ? Math.max(12, aiPercent) : aiPercent}%` }}
            />
          </div>
        </div>
      </div>

      {/* 6. QUICK ACTIONS (Unified Layout + Plan-Adapted Options) */}
      <div className="space-y-2.5">
        <h3 className="text-xs sm:text-sm font-bold text-white flex items-center gap-1.5 tracking-wide">
          <Zap className={`w-4 h-4 ${pt.iconAccentText}`} />
          <span>Quick Actions</span>
        </h3>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          {/* Action 0: Edit Bot (Only appears when connected!) */}
          {isOnline && (
            <motion.button
              whileHover={{ y: -2 }}
              whileTap={{ scale: 0.97 }}
              onClick={() => {
                soundFX.playClick();
                setOpenEditBotModal(true);
              }}
              className={`p-3.5 rounded-2xl ${pt.statusCardBg} border ${pt.statusCardBorder} text-left transition-all group cursor-pointer`}
            >
              <div className="flex items-center justify-between mb-2">
                <div className={`w-8 h-8 rounded-full ${pt.iconBoxBg} border ${pt.iconBoxBorder} ${pt.iconAccentText} flex items-center justify-center group-hover:scale-110 transition-transform`}>
                  <Sliders className="w-4 h-4" />
                </div>
                <span className={`px-1.5 py-0.5 rounded text-[8px] font-black uppercase font-mono tracking-wider ${pt.accentSolidBtn}`}>
                  ONLINE
                </span>
              </div>
              <div className="text-xs font-black text-white flex items-center gap-1">
                <span>Edit Bot &amp; Logo</span>
                <Sparkles className={`w-3 h-3 ${pt.iconAccentText}`} />
              </div>
              <div className="text-[10px] text-slate-400 mt-0.5">Customize your bot</div>
            </motion.button>
          )}

          {/* Action 1: Pair Device */}
          <motion.button
            whileHover={{ y: -2 }}
            whileTap={{ scale: 0.97 }}
            onClick={() => {
              soundFX.playClick();
              setActiveTab('deployments');
            }}
            className={`p-3.5 rounded-2xl ${pt.surfaceCardBg} border ${pt.surfaceCardBorder} ${pt.surfaceCardHoverBorder} text-left transition-all group cursor-pointer`}
          >
            <div className="flex items-center justify-between mb-2">
              <div className={`w-8 h-8 rounded-full ${pt.iconBoxBg} border ${pt.iconBoxBorder} ${pt.iconAccentText} flex items-center justify-center group-hover:scale-110 transition-transform`}>
                <LinkIcon className="w-4 h-4" />
              </div>
              <ChevronRight className={`w-3.5 h-3.5 text-slate-400 transition-colors`} />
            </div>
            <div className="text-xs font-bold text-white">Pair Device</div>
            <div className="text-[10px] text-slate-400 mt-0.5">Connect WhatsApp</div>
          </motion.button>

          {/* Action 2: Deploy Bot */}
          <motion.button
            whileHover={{ y: -2 }}
            whileTap={{ scale: 0.97 }}
            onClick={() => {
              soundFX.playClick();
              setOpenDeployModal(true);
            }}
            className={`p-3.5 rounded-2xl ${pt.surfaceCardBg} border ${pt.surfaceCardBorder} ${pt.surfaceCardHoverBorder} text-left transition-all group cursor-pointer`}
          >
            <div className="flex items-center justify-between mb-2">
              <div className={`w-8 h-8 rounded-full ${pt.iconBoxBg} border ${pt.iconBoxBorder} ${pt.iconAccentText} flex items-center justify-center group-hover:scale-110 transition-transform`}>
                <Rocket className="w-4 h-4" />
              </div>
              <ChevronRight className="w-3.5 h-3.5 text-slate-400 transition-colors" />
            </div>
            <div className="text-xs font-bold text-white">Deploy Bot</div>
            <div className="text-[10px] text-slate-400 mt-0.5">Start your bot</div>
          </motion.button>

          {/* Action 3: Explore Templates */}
          <motion.button
            whileHover={{ y: -2 }}
            whileTap={{ scale: 0.97 }}
            onClick={() => {
              soundFX.playClick();
              setActiveTab('templates');
            }}
            className={`p-3.5 rounded-2xl ${pt.surfaceCardBg} border ${pt.surfaceCardBorder} ${pt.surfaceCardHoverBorder} text-left transition-all group cursor-pointer`}
          >
            <div className="flex items-center justify-between mb-2">
              <div className={`w-8 h-8 rounded-full ${pt.iconBoxBg} border ${pt.iconBoxBorder} ${pt.iconAccentText} flex items-center justify-center group-hover:scale-110 transition-transform`}>
                <LayoutGrid className="w-4 h-4" />
              </div>
              <ChevronRight className="w-3.5 h-3.5 text-slate-400 transition-colors" />
            </div>
            <div className="text-xs font-bold text-white">
              {isProOrBusiness ? 'PRO Templates' : 'Explore Templates'}
            </div>
            <div className="text-[10px] text-slate-400 mt-0.5">Use ready-made</div>
          </motion.button>

          {/* Action 4: Add Coins */}
          <motion.button
            whileHover={{ y: -2 }}
            whileTap={{ scale: 0.97 }}
            onClick={() => {
              soundFX.playCoin();
              setOpenCoinModal(true);
            }}
            className={`p-3.5 rounded-2xl ${pt.surfaceCardBg} border ${pt.surfaceCardBorder} ${pt.surfaceCardHoverBorder} text-left transition-all group cursor-pointer`}
          >
            <div className="flex items-center justify-between mb-2">
              <div className={`w-8 h-8 rounded-full ${pt.iconBoxBg} border ${pt.iconBoxBorder} ${pt.iconAccentText} flex items-center justify-center group-hover:scale-110 transition-transform`}>
                <Coins className="w-4 h-4" />
              </div>
              <ChevronRight className="w-3.5 h-3.5 text-slate-400 transition-colors" />
            </div>
            <div className="text-xs font-bold text-white">Add Coins</div>
            <div className="text-[10px] text-slate-400 mt-0.5">Top up wallet</div>
          </motion.button>

          {/* PRO & BUSINESS Extra Action: Voice & Settings */}
          {isProOrBusiness && (
            <motion.button
              whileHover={{ y: -2 }}
              whileTap={{ scale: 0.97 }}
              onClick={() => {
                soundFX.playClick();
                setActiveTab('settings');
              }}
              className={`p-3.5 rounded-2xl ${pt.surfaceCardBg} border ${pt.surfaceCardBorder} ${pt.surfaceCardHoverBorder} text-left transition-all group cursor-pointer`}
            >
              <div className="flex items-center justify-between mb-2">
                <div className={`w-8 h-8 rounded-full ${pt.iconBoxBg} border ${pt.iconBoxBorder} ${pt.iconAccentText} flex items-center justify-center group-hover:scale-110 transition-transform`}>
                  <Sliders className="w-4 h-4" />
                </div>
                <ChevronRight className="w-3.5 h-3.5 text-slate-400 transition-colors" />
              </div>
              <div className="text-xs font-bold text-white">Voice &amp; Prefix</div>
              <div className="text-[10px] text-slate-400 mt-0.5">Advanced settings</div>
            </motion.button>
          )}
        </div>
      </div>

      {/* 6.5 BUSINESS SUITE OPTIONS (Adapts cleanly inside Mini layout when BUSINESS plan is active) */}
      {isBusiness && (
        <div className={`p-4 sm:p-5 rounded-3xl ${pt.statusCardBg} border ${pt.statusCardBorder} space-y-4 shadow-[0_10px_35px_rgba(0,0,0,0.45)]`}>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <div className={`w-9 h-9 rounded-xl ${pt.iconBoxBg} border ${pt.iconBoxBorder} ${pt.iconAccentText} flex items-center justify-center shrink-0`}>
                <Building2 className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-sm sm:text-base font-black text-white tracking-tight">
                  Business Suite Options
                </h3>
                <p className="text-[11px] text-slate-400">
                  Manage your Business Store, YASHI Pay APK/Key, Business Bot &amp; Auto-Reply automation.
                </p>
              </div>
            </div>
            <span className={`self-start sm:self-auto px-2.5 py-1 rounded-full text-[10px] font-mono font-bold uppercase ${pt.featuredBadge}`}>
              BUSINESS UNLOCKED
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <button
              type="button"
              onClick={() => openBusinessSection('store')}
              className={`p-3.5 rounded-2xl ${pt.surfaceCardBg} border ${pt.surfaceCardBorder} ${pt.surfaceCardHoverBorder} text-left transition-all group cursor-pointer`}
            >
              <div className="flex items-center justify-between mb-2">
                <div className={`w-8 h-8 rounded-full ${pt.iconBoxBg} border ${pt.iconBoxBorder} ${pt.iconAccentText} flex items-center justify-center group-hover:scale-110 transition-transform`}>
                  <Store className="w-4 h-4" />
                </div>
                <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
              </div>
              <div className="text-xs font-bold text-white">Manage Bot Store</div>
              <div className="text-[10px] text-slate-400 mt-0.5">Products &amp; Stock</div>
            </button>

            <button
              type="button"
              onClick={() => openBusinessSection('pay')}
              className={`p-3.5 rounded-2xl ${pt.surfaceCardBg} border ${pt.surfaceCardBorder} ${pt.surfaceCardHoverBorder} text-left transition-all group cursor-pointer`}
            >
              <div className="flex items-center justify-between mb-2">
                <div className={`w-8 h-8 rounded-full ${pt.iconBoxBg} border ${pt.iconBoxBorder} ${pt.iconAccentText} flex items-center justify-center group-hover:scale-110 transition-transform`}>
                  <Smartphone className="w-4 h-4" />
                </div>
                <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
              </div>
              <div className="text-xs font-bold text-white">YASHI Pay APK</div>
              <div className="text-[10px] text-slate-400 mt-0.5">Bank Sync &amp; Keys</div>
            </button>

            <button
              type="button"
              onClick={() => openBusinessSection('connect')}
              className={`p-3.5 rounded-2xl ${pt.surfaceCardBg} border ${pt.surfaceCardBorder} ${pt.surfaceCardHoverBorder} text-left transition-all group cursor-pointer`}
            >
              <div className="flex items-center justify-between mb-2">
                <div className={`w-8 h-8 rounded-full ${pt.iconBoxBg} border ${pt.iconBoxBorder} ${pt.iconAccentText} flex items-center justify-center group-hover:scale-110 transition-transform`}>
                  <LinkIcon className="w-4 h-4" />
                </div>
                <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
              </div>
              <div className="text-xs font-bold text-white">Business Bot</div>
              <div className="text-[10px] text-slate-400 mt-0.5">Dedicated Pairing</div>
            </button>

            <button
              type="button"
              onClick={() => {
                soundFX.playClick();
                setActiveTab('autoreply-bot');
              }}
              className={`p-3.5 rounded-2xl ${pt.surfaceCardBg} border ${pt.surfaceCardBorder} ${pt.surfaceCardHoverBorder} text-left transition-all group cursor-pointer`}
            >
              <div className="flex items-center justify-between mb-2">
                <div className={`w-8 h-8 rounded-full ${pt.iconBoxBg} border ${pt.iconBoxBorder} ${pt.iconAccentText} flex items-center justify-center group-hover:scale-110 transition-transform`}>
                  <MessageSquareText className="w-4 h-4" />
                </div>
                <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
              </div>
              <div className="text-xs font-bold text-white">Auto-Reply Bot</div>
              <div className="text-[10px] text-slate-400 mt-0.5">Smart Reply Rules</div>
            </button>

            {isMasterGloryAdmin && (
              <button
                type="button"
                onClick={() => openBusinessSection('auto-orders')}
                className={`p-3.5 rounded-2xl ${pt.surfaceCardBg} border ${pt.surfaceCardBorder} ${pt.surfaceCardHoverBorder} text-left transition-all group cursor-pointer sm:col-span-2`}
              >
                <div className="flex items-center justify-between mb-2">
                  <div className={`w-8 h-8 rounded-full ${pt.iconBoxBg} border ${pt.iconBoxBorder} ${pt.iconAccentText} flex items-center justify-center group-hover:scale-110 transition-transform`}>
                    <Crown className="w-4 h-4" />
                  </div>
                  <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
                </div>
                <div className="text-xs font-bold text-white">Glory Bot Auto-Orders</div>
                <div className="text-[10px] text-slate-400 mt-0.5">Automated Guild &amp; Order Management</div>
              </button>
            )}
          </div>

          {/* Quick WhatsApp Pay Dispatch */}
          <div className="pt-2 border-t border-white/10 flex flex-wrap items-center justify-between gap-2.5">
            <div className="text-[11px] text-slate-300 font-mono">
              Quick WhatsApp Dispatch: <span className={pt.accentText}>.payapk</span> &amp; <span className={pt.accentText}>.paykey</span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={sendingPayApk}
                onClick={handleQuickSendPayApk}
                className={`px-3.5 py-2 rounded-xl border ${pt.accentOutlineBtn} text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer disabled:opacity-50`}
              >
                <Send className="w-3.5 h-3.5" />
                <span>{sendingPayApk ? 'Sending APK...' : 'Send Pay APK (.payapk)'}</span>
              </button>
              <button
                type="button"
                disabled={sendingPayKey}
                onClick={handleQuickSendPayKey}
                className={`px-3.5 py-2 rounded-xl ${pt.accentSolidBtn} text-xs font-black inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer disabled:opacity-50`}
              >
                <KeyRound className="w-3.5 h-3.5" />
                <span>{sendingPayKey ? 'Sending Key...' : 'Send Pay Key (.paykey)'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 7. CALL DETECTOR & AUTO-REPLY MONITOR SECTION */}
      <div className={`p-5 rounded-3xl ${pt.statusCardBg} border ${pt.featuredCardBorder} shadow-[0_10px_35px_rgba(0,0,0,0.5)] space-y-4`}>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className={`w-10 h-10 rounded-2xl ${pt.iconBoxBg} border ${pt.iconBoxBorder} ${pt.iconAccentText} flex items-center justify-center shrink-0`}>
              <PhoneCall className="w-5 h-5 animate-pulse" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-bold text-sm sm:text-base text-white">
                  Call Detector &amp; Auto-Reply
                </h3>
                <span className="px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-400 text-[10px] font-mono font-bold uppercase">
                  ACTIVE
                </span>
              </div>
              <p className="text-[11px] text-slate-400 mt-0.5">
                Rejects incoming WhatsApp calls &amp; sends official .menu reply automatically.
              </p>
            </div>
          </div>

          <button
            onClick={handleToggleCallDetector}
            className={`px-4 py-2 rounded-xl font-bold text-xs uppercase tracking-wider transition-all flex items-center gap-1.5 self-start sm:self-auto cursor-pointer ${
              serverBotState?.config?.callDetectorEnabled ?? true
                ? 'bg-gradient-to-r from-emerald-500 to-teal-400 text-slate-950 shadow-[0_0_15px_rgba(16,185,129,0.4)]'
                : 'bg-white/5 text-slate-400 hover:text-white border border-white/10'
            }`}
          >
            <span className={`w-2 h-2 rounded-full ${serverBotState?.config?.callDetectorEnabled ?? true ? 'bg-slate-950 animate-ping' : 'bg-slate-500'}`} />
            <span>{serverBotState?.config?.callDetectorEnabled ?? true ? 'Detector ON' : 'Detector OFF'}</span>
          </button>
        </div>

        {/* Stats Grid */}
        <div className="grid grid-cols-3 gap-2.5 pt-1">
          <div className={`p-3 rounded-2xl ${pt.surfaceCardBg} border ${pt.surfaceCardBorder}`}>
            <div className="text-[10px] text-slate-400 uppercase tracking-wider">Incoming</div>
            <div className="text-lg sm:text-xl font-black text-white font-mono mt-0.5 tabular-nums">
              {serverBotState?.incomingCallsCount ?? 0}
            </div>
            <div className={`text-[10px] ${pt.accentText}`}>Events</div>
          </div>

          <div className={`p-3 rounded-2xl ${pt.surfaceCardBg} border ${pt.surfaceCardBorder}`}>
            <div className="text-[10px] text-slate-400 uppercase tracking-wider">Rejected</div>
            <div className="text-lg sm:text-xl font-black text-emerald-400 font-mono mt-0.5 tabular-nums">
              {serverBotState?.callsRejectedCount ?? 0}
            </div>
            <div className="text-[10px] text-emerald-400/80">Confirmed</div>
          </div>

          <div className={`p-3 rounded-2xl ${pt.surfaceCardBg} border ${pt.surfaceCardBorder}`}>
            <div className="text-[10px] text-slate-400 uppercase tracking-wider">Auto-Replied</div>
            <div className={`text-lg sm:text-xl font-black ${pt.accentText} font-mono mt-0.5 tabular-nums`}>
              {serverBotState?.autoRepliesSentCount ?? (serverBotState?.incomingCallsCount ?? 0)}
            </div>
            <div className={`text-[10px] ${pt.accentText} opacity-80`}>Sent</div>
          </div>
        </div>

        {/* Call Logs */}
        {serverBotState?.recentCalls && serverBotState.recentCalls.length > 0 && (
          <div className="space-y-1.5 pt-1">
            <div className="text-[11px] font-bold text-slate-300">Recent Call Events:</div>
            <div className="space-y-1 max-h-36 overflow-y-auto pr-1">
              {serverBotState.recentCalls.map((call, idx) => (
                <div key={call.id || idx} className={`flex items-center justify-between p-2.5 rounded-xl ${pt.surfaceCardBg} border ${pt.surfaceCardBorder} text-[11px] font-mono`}>
                  <div className="flex items-center gap-2">
                    <span className={`w-1.5 h-1.5 rounded-full ${pt.bottomNavActiveBar}`} />
                    <span className="text-white font-bold">+{call.from.split('@')[0]}</span>
                    <span className="text-slate-400 text-[10px]">{call.timestamp}</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    {call.rejected && (
                      <span className="px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300 text-[9px]">
                        Rejected
                      </span>
                    )}
                    {call.replied && (
                      <span className={`px-1.5 py-0.5 rounded text-[9px] ${pt.featuredBadge}`}>
                        Replied
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* 7.5. INTERACTIVE MENU & 2-COLUMN BUTTONS SHOWCASE */}
      <WhatsAppMenuInteractivePreview />

      {/* 8. ACTIVE BOT CONTROLS & ENGINE SETTINGS */}
      <div className={`p-4 sm:p-5 rounded-2xl ${pt.surfaceCardBg} border ${pt.surfaceCardBorder} space-y-3`}>
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-300 flex items-center gap-2">
            <Sliders className={`w-3.5 h-3.5 ${pt.iconAccentText}`} />
            <span>Active Engine Controls</span>
          </h3>
          <span className="text-[11px] text-slate-400 font-mono">
            Prefix: '{serverBotState?.config.prefix || '.'}'
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          {/* Operating Mode */}
          <button
            onClick={handleToggleMode}
            className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
              serverBotState?.config.mode === 'public'
                ? pt.accentOutlineBtn
                : 'bg-white/5 border-white/10 text-slate-300'
            }`}
          >
            <div className="text-[10px] text-slate-400">Operating Mode</div>
            <div className="text-xs font-bold mt-0.5 flex items-center gap-1.5 text-white">
              <span className={`w-2 h-2 rounded-full ${serverBotState?.config.mode === 'public' ? pt.bottomNavActiveBar : 'bg-amber-400'}`} />
              <span className="capitalize">{serverBotState?.config.mode || 'Public'}</span>
            </div>
          </button>

          {/* Anti-Link */}
          <button
            onClick={handleToggleAntiLink}
            className={`p-3 rounded-xl border text-left transition-all relative cursor-pointer ${
              serverBotState?.config.antiLink && isProUnlocked
                ? 'bg-emerald-500/10 border-emerald-500/30 text-white'
                : 'bg-white/5 border-white/10 text-slate-300'
            }`}
          >
            {!isProUnlocked && (
              <span className="absolute top-1.5 right-1.5 px-1.5 py-0.5 rounded bg-fuchsia-500/20 text-[9px] font-mono text-fuchsia-300 inline-flex items-center gap-0.5">
                <Lock className="w-2.5 h-2.5" />
                <span>PRO</span>
              </span>
            )}
            <div className="text-[10px] text-slate-400">Anti-Link Defense</div>
            <div className="text-xs font-bold mt-0.5 flex items-center gap-1.5">
              <span className={`w-2 h-2 rounded-full ${serverBotState?.config.antiLink && isProUnlocked ? 'bg-emerald-400' : 'bg-slate-500'}`} />
              <span>{!isProUnlocked ? 'Locked (PRO)' : serverBotState?.config.antiLink ? 'Enabled' : 'Disabled'}</span>
            </div>
          </button>

          {/* Anti-Spam */}
          <button
            onClick={handleToggleAntiSpam}
            className={`p-3 rounded-xl border text-left transition-all relative cursor-pointer ${
              serverBotState?.config.antiSpam && isProUnlocked
                ? 'bg-emerald-500/10 border-emerald-500/30 text-white'
                : 'bg-white/5 border-white/10 text-slate-300'
            }`}
          >
            {!isProUnlocked && (
              <span className="absolute top-1.5 right-1.5 px-1.5 py-0.5 rounded bg-fuchsia-500/20 text-[9px] font-mono text-fuchsia-300 inline-flex items-center gap-0.5">
                <Lock className="w-2.5 h-2.5" />
                <span>PRO</span>
              </span>
            )}
            <div className="text-[10px] text-slate-400">Anti-Spam Rate</div>
            <div className="text-xs font-bold mt-0.5 flex items-center gap-1.5">
              <span className={`w-2 h-2 rounded-full ${serverBotState?.config.antiSpam && isProUnlocked ? 'bg-emerald-400' : 'bg-slate-500'}`} />
              <span>{!isProUnlocked ? 'Locked (PRO)' : serverBotState?.config.antiSpam ? 'Enabled' : 'Disabled'}</span>
            </div>
          </button>

          {/* Auto Read Status */}
          <button
            onClick={handleToggleAutoStatus}
            className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
              serverBotState?.config.autoReadStatus
                ? pt.accentOutlineBtn
                : 'bg-white/5 border-white/10 text-slate-300'
            }`}
          >
            <div className="text-[10px] text-slate-400">Auto Story Viewer</div>
            <div className="text-xs font-bold mt-0.5 flex items-center gap-1.5 text-white">
              <span className={`w-2 h-2 rounded-full ${serverBotState?.config.autoReadStatus ? pt.bottomNavActiveBar : 'bg-slate-500'}`} />
              <span>{serverBotState?.config.autoReadStatus ? 'Active' : 'Off'}</span>
            </div>
          </button>
        </div>
      </div>

      {/* 9. BOT INSTANCES LIST (CONTAINERS) */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-sm sm:text-base font-bold text-white tracking-tight flex items-center gap-2">
              <span>Your Bot Containers</span>
              {isOnline && <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping" />}
            </h2>
            <p className="text-[11px] text-slate-400">
              Active instances running under your account ({runningCount}/{maxSlots} slots used)
            </p>
          </div>
          <button
            onClick={() => {
              soundFX.playClick();
              setActiveTab('deployments');
            }}
            className={`text-xs ${pt.accentText} ${pt.accentTextHover} font-semibold hover:underline cursor-pointer`}
          >
            Manage details
          </button>
        </div>

        {bots.length === 0 ? (
          <div className={`p-6 text-center rounded-3xl ${pt.surfaceCardBg} border ${pt.surfaceCardBorder} space-y-3`}>
            <div className={`w-12 h-12 rounded-2xl ${pt.iconBoxBg} border ${pt.iconBoxBorder} ${pt.iconAccentText} flex items-center justify-center mx-auto`}>
              <Bot className="w-6 h-6" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-white">No Running Bots Yet</h3>
              <p className="text-xs text-slate-400 mt-1 max-w-sm mx-auto">
                Connect your WhatsApp number with an 8-digit pairing code to launch{' '}
                <span className={`${pt.accentText} font-bold`}>
                  {isPro ? 'YASHI HALLS PRO' : isBusiness ? 'YASHI HALLS BUSINESS' : 'YASHI HALLS MINI'}
                </span>{' '}
                24/7!
              </p>
            </div>
            <button
              onClick={() => {
                soundFX.playClick();
                setActiveTab('deployments');
              }}
              className={`px-5 py-2 rounded-xl ${pt.accentSolidBtn} font-black text-xs uppercase tracking-wider cursor-pointer`}
            >
              Pair WhatsApp Device
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3">
            {bots.map((bot) => (
              <div
                key={bot.id}
                className={`p-4 rounded-3xl ${pt.surfaceCardBg} border ${pt.surfaceCardBorder} ${pt.surfaceCardHoverBorder} transition-all space-y-3`}
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className={`w-10 h-10 rounded-2xl ${pt.iconBoxBg} border ${pt.iconBoxBorder} flex items-center justify-center ${pt.iconAccentText} shrink-0`}>
                      <Bot className="w-5 h-5" />
                    </div>
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <h3 className="font-bold text-sm text-white font-mono">{bot.name}</h3>
                        <span className={`px-2 py-0.5 rounded-full text-[9px] font-mono font-bold uppercase ${
                          bot.status === 'running' ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30' : 'bg-amber-500/15 text-amber-400'
                        }`}>
                          {bot.status}
                        </span>
                        <span className={`px-2 py-0.5 rounded text-[9px] font-mono font-bold ${pt.featuredBadge}`}>
                          {isBusiness ? 'BUSINESS' : isPro ? 'PRO TIER' : 'MINI TIER'}
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-400 mt-0.5">
                        {bot.templateName} · <span className="font-mono text-slate-300">Prefix: '{serverBotState?.config.prefix || '.'}'</span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => {
                        soundFX.playClick();
                        setOpenTerminalBot(bot);
                      }}
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-slate-200 text-xs font-mono cursor-pointer"
                    >
                      <Terminal className={`w-3.5 h-3.5 ${pt.iconAccentText}`} />
                      <span>Logs</span>
                    </button>
                    <button
                      onClick={() => {
                        soundFX.playClick();
                        restartBot();
                      }}
                      className="p-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-slate-300 hover:text-white cursor-pointer"
                      title="Restart"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => {
                        soundFX.playClick();
                        toggleBotState();
                      }}
                      className={`p-2 rounded-xl border cursor-pointer ${
                        bot.status === 'running'
                          ? 'bg-rose-500/10 border-rose-500/30 text-rose-400'
                          : 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400'
                      }`}
                      title={bot.status === 'running' ? 'Stop' : 'Start'}
                    >
                      {bot.status === 'running' ? <Square className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2 pt-2 border-t border-white/10 text-xs">
                  <div>
                    <span className="text-[10px] text-slate-400 block">RAM</span>
                    <span className="font-mono text-white text-[11px]">{bot.ramUsedMb} / {bot.ramMaxMb} MB</span>
                  </div>
                  <div>
                    <span className="text-[10px] text-slate-400 block">Tier Features</span>
                    <span className={`font-mono ${pt.accentText} text-[11px]`}>{isBusiness ? 'All Fleet Access' : isPro ? 'All 20+ PRO Commands' : 'Basic Suite (MINI)'}</span>
                  </div>
                  <div>
                    <span className="text-[10px] text-slate-400 block">Uptime</span>
                    <span className="font-mono text-emerald-400 text-[11px]">{bot.uptime}</span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* 10. OFFICIAL SHOWCASE CARD (Branded YASHI HALLS) */}
      <div className={`rounded-3xl ${pt.surfaceCardBg} border ${pt.featuredCardBorder} p-5 space-y-3.5 shadow-xl relative overflow-hidden`}>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Sparkles className={`w-4 h-4 ${pt.iconAccentText} animate-spin`} />
            <h3 className="font-bold text-sm text-white">
              Official YASHI HALLS Platform
            </h3>
          </div>
          <span className={`px-2 py-0.5 rounded-full text-[9px] font-mono font-bold uppercase ${pt.featuredBadge}`}>
            FEATURED
          </span>
        </div>

        <p className="text-xs text-slate-300 leading-relaxed">
          High-performance multi-device userbot architecture with high uptime, lightning fast command dispatch, and smart YASHI AI across MINI, PRO, and BUSINESS plans.
        </p>

        <div className={`w-full h-48 sm:h-64 rounded-2xl overflow-hidden border ${pt.surfaceCardBorder} relative bg-black/40`}>
          <img
            src={APP_CONFIG.showcaseImageUrl}
            alt="YASHI HALLS Bot Showcase"
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover"
            onError={(e) => {
              (e.target as HTMLElement).style.display = 'none';
            }}
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/25 to-transparent flex flex-col justify-end p-4">
            <div className="text-xs font-mono font-bold text-emerald-400 uppercase">
              {isOnline ? '24/7 Engine Active' : 'Ready to Connect'}
            </div>
            <h4 className="text-base font-black text-white mt-0.5">
              YASHI HALLS WhatsApp Cloud
            </h4>
            <p className="text-[11px] text-slate-300 mt-0.5">
              Channel: <a href="https://whatsapp.com/channel/0029Vb927N4GJP8MS1yurM2Z" target="_blank" rel="noopener noreferrer" className="text-emerald-400 underline font-semibold">Join Official Channel</a> · Support: 0740712934.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2.5 pt-1">
          <div className="text-[11px] font-mono text-slate-400">
            Powered by <span className={`${pt.accentText} font-bold`}>YASHI HALLS</span>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => syncBotProfilePic()}
              className={`px-3 py-1.5 rounded-xl border text-xs font-bold transition-all cursor-pointer ${pt.accentOutlineBtn}`}
            >
              Sync Bot Logo
            </button>
            <a
              href="https://whatsapp.com/channel/0029Vb927N4GJP8MS1yurM2Z"
              target="_blank"
              rel="noopener noreferrer"
              className="px-3 py-1.5 rounded-xl bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/30 text-emerald-400 text-xs font-bold transition-all"
            >
              WhatsApp Channel
            </a>
            <button
              onClick={() => {
                soundFX.playClick();
                setActiveTab('deployments');
              }}
              className={`px-3.5 py-1.5 rounded-xl ${pt.accentSolidBtn} font-black text-xs uppercase tracking-wider cursor-pointer`}
            >
              Pairing
            </button>
          </div>
        </div>
      </div>
    </motion.div>
  );
};
