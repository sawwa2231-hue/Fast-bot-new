import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  Activity,
  AlertCircle,
  BarChart3,
  Bot,
  Calendar,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Flame,
  Heart,
  History,
  Link2,
  Loader2,
  Megaphone,
  Pause,
  Play,
  Plus,
  Radio,
  RefreshCw,
  Search,
  ShieldCheck,
  Smile,
  Sparkles,
  Square,
  Trash2,
  UserPlus,
  Users,
  X,
  Zap,
} from 'lucide-react';
import {
  ChannelAutoFrequency,
  ChannelBoostActionMode,
  ChannelBoostDashboardState,
  ChannelBoostJob,
  ChannelBotPoolMode,
  ChannelReactStrategy,
  ChannelResolvedInfo,
} from '../../types';
import { withAuthHeaders } from '../../utils/authHeaders';
import { soundFX } from '../../utils/sound';

interface AdminChannelBoostViewProps {
  addToast: (msg: string, type?: 'success' | 'info' | 'error') => void;
}

type BoostSubTab = 'react' | 'auto' | 'stats' | 'history';
type EmojiCategory = 'popular' | 'smileys' | 'gestures' | 'hearts' | 'symbols';

interface EmojiCatalogItem {
  emoji: string;
  keywords: string;
  category: EmojiCategory;
}

const EMOJI_CATALOG: EmojiCatalogItem[] = [
  // Popular
  { emoji: '👍', keywords: 'thumbs up like approve yes good', category: 'popular' },
  { emoji: '❤️', keywords: 'heart love red like', category: 'popular' },
  { emoji: '😂', keywords: 'laugh lol joy funny haha', category: 'popular' },
  { emoji: '😮', keywords: 'wow surprised shocked omg', category: 'popular' },
  { emoji: '😢', keywords: 'sad cry tear', category: 'popular' },
  { emoji: '🙏', keywords: 'pray please thanks namaste', category: 'popular' },
  { emoji: '🔥', keywords: 'fire lit hot flame', category: 'popular' },
  { emoji: '😍', keywords: 'heart eyes love adore', category: 'popular' },
  { emoji: '🥰', keywords: 'love hearts smiling', category: 'popular' },
  { emoji: '😘', keywords: 'kiss love', category: 'popular' },
  { emoji: '🤩', keywords: 'star struck excited wow', category: 'popular' },
  { emoji: '😎', keywords: 'cool sunglasses swag', category: 'popular' },
  { emoji: '🥳', keywords: 'party celebrate birthday', category: 'popular' },
  { emoji: '💯', keywords: '100 hundred perfect score', category: 'popular' },
  { emoji: '👏', keywords: 'clap applause bravo', category: 'popular' },
  { emoji: '🙌', keywords: 'hands celebrate praise', category: 'popular' },
  { emoji: '💪', keywords: 'strong muscle power', category: 'popular' },
  { emoji: '✨', keywords: 'sparkles shine magic', category: 'popular' },
  { emoji: '⭐', keywords: 'star favorite', category: 'popular' },
  { emoji: '🌟', keywords: 'glowing star shine', category: 'popular' },
  { emoji: '💖', keywords: 'sparkling heart pink love', category: 'popular' },
  { emoji: '💕', keywords: 'two hearts love', category: 'popular' },
  { emoji: '💞', keywords: 'revolving hearts love', category: 'popular' },
  { emoji: '❤️‍🔥', keywords: 'heart on fire passion', category: 'popular' },
  { emoji: '😭', keywords: 'sob crying loud', category: 'popular' },
  { emoji: '🤣', keywords: 'rofl laugh floor', category: 'popular' },
  { emoji: '😁', keywords: 'grin happy smile', category: 'popular' },
  { emoji: '😄', keywords: 'smile happy joy', category: 'popular' },
  { emoji: '🤯', keywords: 'mind blown shocked', category: 'popular' },
  { emoji: '😱', keywords: 'scream omg scared', category: 'popular' },
  { emoji: '😡', keywords: 'angry mad', category: 'popular' },
  { emoji: '🤬', keywords: 'cursing angry mad', category: 'popular' },
  { emoji: '💔', keywords: 'broken heart sad', category: 'popular' },
  { emoji: '👀', keywords: 'eyes look watch', category: 'popular' },
  { emoji: '🤝', keywords: 'handshake deal agree', category: 'popular' },
  // Smileys
  { emoji: '😊', keywords: 'blush smile warm', category: 'smileys' },
  { emoji: '😉', keywords: 'wink playful', category: 'smileys' },
  { emoji: '😇', keywords: 'angel innocent', category: 'smileys' },
  { emoji: '🤗', keywords: 'hug warm', category: 'smileys' },
  { emoji: '🤭', keywords: 'giggle shy', category: 'smileys' },
  { emoji: '🤔', keywords: 'think hmm', category: 'smileys' },
  { emoji: '🫡', keywords: 'salute respect', category: 'smileys' },
  { emoji: '🥹', keywords: 'touched emotional', category: 'smileys' },
  // Gestures
  { emoji: '👌', keywords: 'ok perfect', category: 'gestures' },
  { emoji: '✌️', keywords: 'peace victory', category: 'gestures' },
  { emoji: '🤞', keywords: 'fingers crossed luck', category: 'gestures' },
  { emoji: '🤙', keywords: 'call shaka chill', category: 'gestures' },
  { emoji: '🫶', keywords: 'heart hands love', category: 'gestures' },
  { emoji: '👊', keywords: 'fist bump bro', category: 'gestures' },
  // Hearts
  { emoji: '🩵', keywords: 'light blue heart cyan', category: 'hearts' },
  { emoji: '💜', keywords: 'purple heart', category: 'hearts' },
  { emoji: '💙', keywords: 'blue heart', category: 'hearts' },
  { emoji: '💚', keywords: 'green heart', category: 'hearts' },
  { emoji: '💛', keywords: 'yellow heart', category: 'hearts' },
  { emoji: '🤍', keywords: 'white heart', category: 'hearts' },
  { emoji: '🖤', keywords: 'black heart', category: 'hearts' },
  // Symbols
  { emoji: '🚀', keywords: 'rocket launch moon boost', category: 'symbols' },
  { emoji: '🎉', keywords: 'party popper congrats', category: 'symbols' },
  { emoji: '⚡', keywords: 'lightning bolt fast zap', category: 'symbols' },
  { emoji: '👑', keywords: 'crown king queen vip', category: 'symbols' },
  { emoji: '🏆', keywords: 'trophy winner champion', category: 'symbols' },
  { emoji: '💎', keywords: 'diamond gem', category: 'symbols' },
  { emoji: '✅', keywords: 'check verified yes', category: 'symbols' },
  { emoji: '🎯', keywords: 'target bullseye goal', category: 'symbols' },
];

export const AdminChannelBoostView: React.FC<AdminChannelBoostViewProps> = ({ addToast }) => {
  const [subTab, setSubTab] = useState<BoostSubTab>('react');
  const [state, setState] = useState<ChannelBoostDashboardState | null>(null);
  const [loading, setLoading] = useState<boolean>(true);

  // Shared composer state (works for both REACT and AUTO tabs)
  const [linkInput, setLinkInput] = useState('');
  const [resolvedChannel, setResolvedChannel] = useState<ChannelResolvedInfo | null>(null);
  const [resolvingLink, setResolvingLink] = useState(false);

  const [actionMode, setActionMode] = useState<ChannelBoostActionMode>('both');
  const [autoFrequency, setAutoFrequency] = useState<ChannelAutoFrequency>('every_post');
  const [autoFollowOnPost, setAutoFollowOnPost] = useState<boolean>(true);

  // Emoji Picker state
  const [emojiSearch, setEmojiSearch] = useState('');
  const [emojiCategory, setEmojiCategory] = useState<'all' | EmojiCategory>('popular');
  const [selectedEmojis, setSelectedEmojis] = useState<string[]>(['👍', '❤️', '😮', '🔥', '😍']);
  const [customEmojiInput, setCustomEmojiInput] = useState('');
  const [reactMode, setReactMode] = useState<ChannelReactStrategy>('all');

  // Bot Fleet & Queue Safety state
  const [botPoolMode, setBotPoolMode] = useState<ChannelBotPoolMode>('ALL_ONLINE');
  const [selectedSessionIds, setSelectedSessionIds] = useState<string[]>([]);
  const [botSearch, setBotSearch] = useState('');
  const [maxBots, setMaxBots] = useState<number>(25);
  const [delayMs, setDelayMs] = useState<number>(2500);

  // Action pending flags
  const [submittingJob, setSubmittingJob] = useState(false);
  const [stoppingJob, setStoppingJob] = useState(false);
  const [savingRule, setSavingRule] = useState(false);
  const [historyFilter, setHistoryFilter] = useState<'all' | 'manual' | 'auto_rule'>('all');
  const [expandedJobId, setExpandedJobId] = useState<string | null>(null);

  const fetchBoostState = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const res = await fetch('/api/admin/channel-boost/state', {
        headers: withAuthHeaders({ 'Content-Type': 'application/json' }),
      });
      if (res.ok) {
        const d = await res.json();
        if (d.success && d.data) {
          setState(d.data);
        }
      }
    } catch {
      if (!silent) addToast('Failed to load Channel Boost telemetry', 'error');
    } finally {
      if (!silent) setLoading(false);
    }
  }, [addToast]);

  useEffect(() => {
    void fetchBoostState(false);
  }, [fetchBoostState]);

  // Poll every 1.2s while a job is actively running
  useEffect(() => {
    if (!state?.activeJob || state.activeJob.status !== 'running') return;
    const timer = window.setInterval(() => {
      void fetchBoostState(true);
    }, 1200);
    return () => window.clearInterval(timer);
  }, [state?.activeJob, fetchBoostState]);

  const onlineBots = state?.fleetBots || [];

  const eligiblePoolBots = useMemo(() => {
    if (botPoolMode === 'ADMIN_ONLY') return onlineBots.filter((b) => b.isAdminBot);
    if (botPoolMode === 'SELECTED') {
      const allow = new Set(selectedSessionIds);
      return onlineBots.filter((b) => allow.has(b.sessionId));
    }
    return onlineBots;
  }, [onlineBots, botPoolMode, selectedSessionIds]);

  const filteredBotPickerList = useMemo(() => {
    const q = botSearch.trim().toLowerCase();
    if (!q) return onlineBots;
    return onlineBots.filter(
      (b) =>
        b.pairedNumber.toLowerCase().includes(q) ||
        b.botName.toLowerCase().includes(q) ||
        (b.whatsappName || '').toLowerCase().includes(q) ||
        (b.customerEmail || '').toLowerCase().includes(q)
    );
  }, [onlineBots, botSearch]);

  useEffect(() => {
    if (eligiblePoolBots.length > 0 && maxBots > eligiblePoolBots.length) {
      setMaxBots(eligiblePoolBots.length);
    } else if (eligiblePoolBots.length > 0 && maxBots === 0) {
      setMaxBots(eligiblePoolBots.length);
    }
  }, [eligiblePoolBots.length, maxBots]);

  const visibleEmojis = useMemo(() => {
    const q = emojiSearch.trim().toLowerCase();
    return EMOJI_CATALOG.filter((item) => {
      if (!q && emojiCategory !== 'all' && item.category !== emojiCategory) {
        return false;
      }
      if (!q) return true;
      return item.keywords.includes(q) || item.emoji.includes(q);
    });
  }, [emojiSearch, emojiCategory]);

  const toggleEmoji = (emoji: string) => {
    soundFX.playClick();
    setSelectedEmojis((prev) =>
      prev.includes(emoji) ? prev.filter((e) => e !== emoji) : [...prev.slice(0, 19), emoji]
    );
  };

  const handleAddCustomEmoji = () => {
    const raw = customEmojiInput.trim();
    if (!raw) return;
    soundFX.playClick();
    // Split multi-emoji strings cleanly by grapheme when Intl.Segmenter is available
    let tokens: string[] = [];
    if (typeof (Intl as any).Segmenter === 'function') {
      const seg = new (Intl as any).Segmenter('en', { granularity: 'grapheme' });
      tokens = Array.from(seg.segment(raw))
        .map((s: any) => String(s.segment || '').trim())
        .filter(Boolean);
    } else {
      tokens = Array.from(raw).filter((c) => c.trim().length > 0);
    }

    if (tokens.length === 0) return;
    setSelectedEmojis((prev) => {
      const next = [...prev];
      for (const t of tokens) {
        if (!next.includes(t) && next.length < 20) {
          next.push(t);
        }
      }
      return next;
    });
    setCustomEmojiInput('');
  };

  const handleResolveLink = async () => {
    if (!linkInput.trim()) {
      addToast('Paste a WhatsApp Channel or Post link first', 'error');
      return;
    }
    soundFX.playClick();
    setResolvingLink(true);
    setResolvedChannel(null);
    try {
      const res = await fetch('/api/admin/channel-boost/resolve', {
        method: 'POST',
        headers: withAuthHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({ link: linkInput.trim(), fetchLatestPost: true }),
      });
      const d = await res.json();
      if (res.ok && d.success && d.data) {
        setResolvedChannel(d.data);
        soundFX.playSuccess();
        addToast(`Verified: ${d.data.channelName}`, 'success');
      } else {
        addToast(d.message || 'Could not resolve channel link', 'error');
      }
    } catch {
      addToast('Server error resolving channel link', 'error');
    } finally {
      setResolvingLink(false);
    }
  };

  const handleStartInstantBoost = async () => {
    if (!linkInput.trim()) {
      addToast('Enter a WhatsApp Channel or Post link', 'error');
      return;
    }
    if ((actionMode === 'react' || actionMode === 'both') && selectedEmojis.length === 0) {
      addToast('Select at least one reaction emoji', 'error');
      return;
    }
    if (eligiblePoolBots.length === 0) {
      addToast('No online bots available in the selected pool', 'error');
      return;
    }

    soundFX.playClick();
    setSubmittingJob(true);
    try {
      const res = await fetch('/api/admin/channel-boost/jobs/start', {
        method: 'POST',
        headers: withAuthHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({
          link: linkInput.trim(),
          actionMode,
          emojis: selectedEmojis,
          reactMode,
          botPoolMode,
          selectedSessionIds,
          maxBots: Math.min(maxBots, eligiblePoolBots.length),
          delayMs,
        }),
      });
      const d = await res.json();
      if (res.ok && d.success) {
        soundFX.playSuccess();
        addToast('Boost wave started across connected bots', 'success');
        await fetchBoostState(true);
      } else {
        addToast(d.message || 'Failed to start channel boost', 'error');
      }
    } catch {
      addToast('Failed to contact server', 'error');
    } finally {
      setSubmittingJob(false);
    }
  };

  const handleStopActiveJob = async () => {
    if (!state?.activeJob) return;
    soundFX.playClick();
    setStoppingJob(true);
    try {
      const res = await fetch(`/api/admin/channel-boost/jobs/${state.activeJob.id}/stop`, {
        method: 'POST',
        headers: withAuthHeaders({ 'Content-Type': 'application/json' }),
      });
      const d = await res.json();
      if (res.ok && d.success) {
        addToast('Stopping job queue safely', 'info');
        await fetchBoostState(true);
      } else {
        addToast(d.message || 'Failed to stop job', 'error');
      }
    } catch {
      addToast('Error sending stop request', 'error');
    } finally {
      setStoppingJob(false);
    }
  };

  const handleCreateAutoRule = async () => {
    if (!linkInput.trim()) {
      addToast('Paste the target WhatsApp Channel link first', 'error');
      return;
    }
    if (selectedEmojis.length === 0) {
      addToast('Select at least one emoji for auto-reaction', 'error');
      return;
    }

    soundFX.playClick();
    setSavingRule(true);
    try {
      const res = await fetch('/api/admin/channel-boost/auto-rules', {
        method: 'POST',
        headers: withAuthHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({
          channelUrl: linkInput.trim(),
          frequency: autoFrequency,
          emojis: selectedEmojis,
          reactMode,
          botPoolMode,
          selectedSessionIds,
          maxBots: Math.max(1, Math.min(maxBots || eligiblePoolBots.length || 1, Math.max(1, eligiblePoolBots.length))),
          delayMs,
          autoFollowOnPost,
        }),
      });
      const d = await res.json();
      if (res.ok && d.success) {
        soundFX.playSuccess();
        addToast(`Auto-React Monitor enabled for ${d.rule?.channelName || 'Channel'}`, 'success');
        await fetchBoostState(true);
      } else {
        addToast(d.message || 'Could not create auto-react rule', 'error');
      }
    } catch {
      addToast('Server error creating auto-react rule', 'error');
    } finally {
      setSavingRule(false);
    }
  };

  const handleToggleRule = async (ruleId: string) => {
    soundFX.playClick();
    try {
      const res = await fetch(`/api/admin/channel-boost/auto-rules/${ruleId}/toggle`, {
        method: 'POST',
        headers: withAuthHeaders({ 'Content-Type': 'application/json' }),
      });
      const d = await res.json();
      if (res.ok && d.success) {
        addToast(d.rule?.enabled ? 'Auto-React rule resumed' : 'Auto-React rule paused', 'info');
        await fetchBoostState(true);
      }
    } catch {
      addToast('Failed to update rule', 'error');
    }
  };

  const handleDeleteRule = async (ruleId: string) => {
    soundFX.playClick();
    try {
      const res = await fetch(`/api/admin/channel-boost/auto-rules/${ruleId}`, {
        method: 'DELETE',
        headers: withAuthHeaders(),
      });
      if (res.ok) {
        addToast('Auto-React rule deleted', 'info');
        await fetchBoostState(true);
      }
    } catch {
      addToast('Failed to delete rule', 'error');
    }
  };

  const handleDeleteHistory = async (jobId: string) => {
    soundFX.playClick();
    try {
      const res = await fetch(`/api/admin/channel-boost/history/${jobId}`, {
        method: 'DELETE',
        headers: withAuthHeaders(),
      });
      if (res.ok) {
        addToast(jobId === 'CLEAR_ALL' ? 'History cleared' : 'Entry removed', 'info');
        await fetchBoostState(true);
      }
    } catch {
      addToast('Failed to update history', 'error');
    }
  };

  const toggleSelectSession = (sessionId: string) => {
    soundFX.playClick();
    setSelectedSessionIds((prev) =>
      prev.includes(sessionId) ? prev.filter((id) => id !== sessionId) : [...prev, sessionId]
    );
  };

  const stats = state?.stats;
  const activeJob = state?.activeJob;
  const autoRules = state?.autoRules || [];
  const historyList = (state?.history || []).filter((j) =>
    historyFilter === 'all' ? true : j.source === historyFilter
  );

  const renderEmojiPickerSection = () => (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <label className="text-xs font-semibold text-slate-200">Reaction Emojis</label>
        <div className="flex items-center gap-3 text-xs">
          <span className="font-mono text-cyan-300 tabular-nums">
            {selectedEmojis.length} selected
          </span>
          {selectedEmojis.length > 0 && (
            <button
              type="button"
              onClick={() => {
                soundFX.playClick();
                setSelectedEmojis([]);
              }}
              className="px-2.5 py-1 rounded-lg border border-white/10 bg-[#091224] hover:border-rose-400/50 text-slate-300 hover:text-rose-300 font-medium cursor-pointer"
            >
              Clear
            </button>
          )}
        </div>
      </div>

      {/* Search + Category Selector */}
      <div className="flex flex-col sm:flex-row gap-2">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={emojiSearch}
            onChange={(e) => setEmojiSearch(e.target.value)}
            placeholder="Search emoji (e.g. heart, fire, laugh)"
            className="w-full rounded-xl bg-[#091224] border border-white/10 pl-9 pr-3 py-2 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-cyan-400"
          />
        </div>
        <div className="flex items-center gap-1 p-1 rounded-xl bg-[#091224] border border-white/10 overflow-x-auto">
          {(
            [
              { id: 'popular', label: 'Popular', icon: Flame },
              { id: 'smileys', label: 'Smileys', icon: Smile },
              { id: 'gestures', label: 'Hands', icon: Sparkles },
              { id: 'hearts', label: 'Hearts', icon: Heart },
              { id: 'all', label: 'All', icon: Zap },
            ] as Array<{ id: 'all' | EmojiCategory; label: string; icon: React.FC<{ className?: string }> }>
          ).map((cat) => {
            const Icon = cat.icon;
            const active = emojiCategory === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => setEmojiCategory(cat.id)}
                className={`px-2.5 py-1.5 rounded-lg text-[11px] font-medium inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                  active
                    ? 'bg-cyan-500/20 text-[#00F0FF] border border-cyan-400/40'
                    : 'text-slate-400 hover:text-white border border-transparent'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{cat.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Interactive Emoji Grid */}
      <div className="rounded-xl border border-white/10 bg-[#040914] p-3">
        <div className="text-[11px] font-medium text-slate-400 mb-2">
          Click emojis to toggle selection
        </div>
        <div className="grid grid-cols-7 sm:grid-cols-9 md:grid-cols-10 gap-1.5 max-h-52 overflow-y-auto pr-1">
          {visibleEmojis.map((item) => {
            const isSelected = selectedEmojis.includes(item.emoji);
            return (
              <button
                key={item.emoji}
                type="button"
                onClick={() => toggleEmoji(item.emoji)}
                title={item.keywords}
                className={`relative h-11 rounded-xl text-xl flex items-center justify-center transition-all cursor-pointer border ${
                  isSelected
                    ? 'bg-emerald-500/15 border-emerald-400/70 shadow-[0_0_12px_rgba(16,185,129,0.2)]'
                    : 'bg-[#091224] border-white/5 hover:border-cyan-400/40 hover:bg-[#0D1930]'
                }`}
              >
                <span>{item.emoji}</span>
                {isSelected && (
                  <span className="absolute -top-1 -right-1 w-4 h-4 rounded bg-emerald-400 text-slate-950 flex items-center justify-center">
                    <Check className="w-3 h-3 stroke-[3]" />
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Custom Emoji Input + Add Button */}
        <div className="mt-3 pt-3 border-t border-white/10 flex gap-2">
          <input
            type="text"
            value={customEmojiInput}
            onChange={(e) => setCustomEmojiInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                handleAddCustomEmoji();
              }
            }}
            placeholder="Or type / paste any emoji here"
            className="flex-1 rounded-xl bg-[#091224] border border-white/10 px-3 py-2 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-cyan-400"
          />
          <button
            type="button"
            onClick={handleAddCustomEmoji}
            className="px-4 py-2 rounded-xl border border-emerald-500/40 bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 text-xs font-bold whitespace-nowrap cursor-pointer"
          >
            Add
          </button>
        </div>

        {/* Selected Emojis Chips */}
        {selectedEmojis.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-1.5">
            {selectedEmojis.map((em) => (
              <button
                key={`sel-${em}`}
                type="button"
                onClick={() => toggleEmoji(em)}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#091224] border border-white/15 hover:border-rose-400/50 text-sm cursor-pointer group"
                title="Remove emoji"
              >
                <span>{em}</span>
                <X className="w-3 h-3 text-slate-400 group-hover:text-rose-300" />
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Reaction Mode */}
      <div className="space-y-1.5">
        <label className="text-xs font-semibold text-slate-200">React With Strategy</label>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          {(
            [
              {
                id: 'all',
                label: 'All selected',
                hint: 'Distribute all selected emojis across bots',
              },
              {
                id: 'rotate',
                label: 'One by one (rotate)',
                hint: 'Rotate sequentially through each emoji',
              },
              {
                id: 'random',
                label: 'Random one',
                hint: 'Pick a random emoji from selection',
              },
            ] as Array<{ id: ChannelReactStrategy; label: string; hint: string }>
          ).map((mode) => {
            const active = reactMode === mode.id;
            return (
              <button
                key={mode.id}
                type="button"
                onClick={() => {
                  soundFX.playClick();
                  setReactMode(mode.id);
                }}
                className={`p-2.5 rounded-xl border text-left transition-colors cursor-pointer ${
                  active
                    ? 'bg-emerald-500/15 border-emerald-400/60 text-white'
                    : 'bg-[#091224] border-white/10 text-slate-400 hover:text-white'
                }`}
              >
                <div className={`text-xs font-semibold ${active ? 'text-emerald-300' : 'text-slate-200'}`}>
                  {mode.label}
                </div>
                <div className="text-[11px] text-slate-400 mt-0.5 leading-snug">{mode.hint}</div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );

  const renderBotPoolPanel = () => (
    <div className="rounded-2xl border border-white/10 bg-[#060C18] p-4 sm:p-5 space-y-4">
      <div className="flex items-center justify-between gap-2 pb-3 border-b border-white/10">
        <div>
          <h4 className="text-sm font-bold text-white flex items-center gap-2">
            <Bot className="w-4 h-4 text-[#00F0FF]" />
            <span>Connected Bot Fleet Pool</span>
          </h4>
          <p className="text-xs text-slate-400 mt-0.5">
            Real follows and reactions execute from currently online WhatsApp sessions.
          </p>
        </div>
        <span className="font-mono text-xs font-bold text-emerald-300 tabular-nums shrink-0">
          {onlineBots.length} online
        </span>
      </div>

      {/* Pool Mode Selector */}
      <div className="grid grid-cols-3 gap-1.5 p-1 rounded-xl bg-[#091224] border border-white/10">
        {(
          [
            { id: 'ALL_ONLINE', label: 'All Online' },
            { id: 'ADMIN_ONLY', label: 'Admin Bots' },
            { id: 'SELECTED', label: 'Pick Bots' },
          ] as Array<{ id: ChannelBotPoolMode; label: string }>
        ).map((m) => (
          <button
            key={m.id}
            type="button"
            onClick={() => {
              soundFX.playClick();
              setBotPoolMode(m.id);
            }}
            className={`py-2 px-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
              botPoolMode === m.id
                ? 'bg-cyan-500/20 text-[#00F0FF] border border-cyan-400/40'
                : 'text-slate-400 hover:text-white border border-transparent'
            }`}
          >
            {m.label}
          </button>
        ))}
      </div>

      {/* Specific Bot Checklist */}
      {botPoolMode === 'SELECTED' && (
        <div className="space-y-2 rounded-xl border border-white/10 bg-[#040914] p-3">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={botSearch}
              onChange={(e) => setBotSearch(e.target.value)}
              placeholder="Filter online bots by phone or email"
              className="w-full rounded-lg bg-[#091224] border border-white/10 pl-8 pr-3 py-1.5 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-cyan-400"
            />
          </div>
          <div className="max-h-48 overflow-y-auto space-y-1 pr-1">
            {filteredBotPickerList.length === 0 ? (
              <div className="py-4 text-center text-xs text-slate-500">
                No online bots match your filter.
              </div>
            ) : (
              filteredBotPickerList.map((b) => {
                const checked = selectedSessionIds.includes(b.sessionId);
                return (
                  <button
                    key={b.sessionId}
                    type="button"
                    onClick={() => toggleSelectSession(b.sessionId)}
                    className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-lg border text-left text-xs cursor-pointer transition-colors ${
                      checked
                        ? 'bg-cyan-500/15 border-cyan-400/50 text-white'
                        : 'bg-[#091224] border-white/5 text-slate-300 hover:border-white/15'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="font-mono font-semibold text-white truncate">
                        +{b.pairedNumber}
                      </div>
                      <div className="text-[11px] text-slate-400 truncate">
                        {b.whatsappName || b.botName} · {b.isAdminBot ? 'Admin Bot' : b.customerEmail || b.botCategory}
                      </div>
                    </div>
                    <span
                      className={`w-4 h-4 rounded flex items-center justify-center shrink-0 border ${
                        checked
                          ? 'bg-[#00F0FF] border-[#00F0FF] text-slate-950'
                          : 'border-slate-600 bg-transparent'
                      }`}
                    >
                      {checked && <Check className="w-3 h-3 stroke-[3]" />}
                    </span>
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* Bot Quantity & Anti-Ban Speed */}
      <div className="space-y-3 pt-1">
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-xs">
            <span className="text-slate-300 font-medium">Bots to Dispatch</span>
            <span className="font-mono font-bold text-[#00F0FF] tabular-nums">
              {eligiblePoolBots.length > 0 ? Math.min(maxBots, eligiblePoolBots.length) : 0} /{' '}
              {eligiblePoolBots.length} bots
            </span>
          </div>
          <input
            type="range"
            min={eligiblePoolBots.length > 0 ? 1 : 0}
            max={Math.max(1, eligiblePoolBots.length)}
            disabled={eligiblePoolBots.length === 0}
            value={eligiblePoolBots.length > 0 ? Math.min(maxBots, eligiblePoolBots.length) : 0}
            onChange={(e) => setMaxBots(Number(e.target.value))}
            className="w-full accent-[#00F0FF] cursor-pointer"
          />
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-xs">
            <span className="text-slate-300 font-medium">Anti-Ban Staggered Delay</span>
            <span className="font-mono text-purple-300 tabular-nums">
              {(delayMs / 1000).toFixed(1)}s per bot
            </span>
          </div>
          <div className="grid grid-cols-3 gap-1.5">
            {[
              { label: 'Safe (3.5s)', ms: 3500 },
              { label: 'Balanced (2.5s)', ms: 2500 },
              { label: 'Fast (1.2s)', ms: 1200 },
            ].map((preset) => (
              <button
                key={preset.ms}
                type="button"
                onClick={() => {
                  soundFX.playClick();
                  setDelayMs(preset.ms);
                }}
                className={`py-2 px-2 rounded-lg text-[11px] font-mono font-semibold border cursor-pointer whitespace-nowrap ${
                  delayMs === preset.ms
                    ? 'bg-purple-500/20 border-purple-400/50 text-purple-200'
                    : 'bg-[#091224] border-white/10 text-slate-400 hover:text-white'
                }`}
              >
                {preset.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Live Fleet Preview Summary */}
      {onlineBots.length === 0 && (
        <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 flex items-start gap-2.5 text-xs text-amber-200">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-amber-400" />
          <span>
            No WhatsApp bots are currently online. Connect at least one WhatsApp account under Bot Management to send real channel follows or reactions.
          </span>
        </div>
      )}
    </div>
  );

  const renderLiveJobPanel = () => {
    if (!activeJob) return null;
    const pct =
      activeJob.targetBotsCount > 0
        ? Math.min(100, Math.round((activeJob.completedBots / activeJob.targetBotsCount) * 100))
        : 0;

    return (
      <div className="rounded-2xl border border-cyan-500/40 bg-[#060C18] p-4 sm:p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="text-xs font-mono text-[#00F0FF] uppercase tracking-wider">
              Active Boost Queue Running
            </div>
            <h4 className="text-sm font-bold text-white mt-0.5">
              {activeJob.channelName}
              {activeJob.postServerId ? ` · Post #${activeJob.postServerId}` : ''}
            </h4>
          </div>
          <button
            type="button"
            disabled={stoppingJob}
            onClick={handleStopActiveJob}
            className="px-3.5 py-2 rounded-xl bg-rose-500/20 border border-rose-500/50 hover:bg-rose-500/30 text-rose-200 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <Square className="w-3.5 h-3.5 fill-current" />
            <span>{stoppingJob ? 'Stopping...' : 'Stop Queue'}</span>
          </button>
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-xs font-mono tabular-nums">
            <span className="text-slate-300">
              Progress: {activeJob.completedBots} / {activeJob.targetBotsCount} bots
            </span>
            <span className="text-[#00F0FF] font-bold">{pct}%</span>
          </div>
          <div className="h-2.5 w-full rounded-full bg-[#091224] overflow-hidden border border-white/10">
            <div
              className="h-full bg-gradient-to-r from-[#00F0FF] to-purple-500 transition-all duration-300"
              style={{ width: `${pct}%` }}
            />
          </div>
        </div>

        <div className="grid grid-cols-3 gap-2 text-center font-mono text-xs">
          <div className="rounded-xl bg-[#091224] border border-white/10 py-2">
            <div className="text-emerald-300 font-bold tabular-nums">
              {activeJob.followSuccessCount}
            </div>
            <div className="text-[11px] text-slate-400">Follows Sent</div>
          </div>
          <div className="rounded-xl bg-[#091224] border border-white/10 py-2">
            <div className="text-[#00F0FF] font-bold tabular-nums">
              {activeJob.reactSuccessCount}
            </div>
            <div className="text-[11px] text-slate-400">Reacts Sent</div>
          </div>
          <div className="rounded-xl bg-[#091224] border border-white/10 py-2">
            <div className="text-rose-300 font-bold tabular-nums">
              {activeJob.followFailedCount + activeJob.reactFailedCount}
            </div>
            <div className="text-[11px] text-slate-400">Failed</div>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-5">
      {/* Header Banner */}
      <div className="rounded-2xl border border-white/10 bg-[#060C18] p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-xs font-mono text-[#00F0FF]">
            <Megaphone className="w-4 h-4" />
            <span>Admin Only · Channel Automation</span>
          </div>
          <h2 className="text-lg sm:text-xl font-bold text-white">
            Channel Auto-React &amp; Auto-Follow Hub
          </h2>
          <p className="text-xs text-slate-400">
            Paste any WhatsApp Channel or Post link to dispatch staggered follows, reactions, or recurring post monitors across your online bot fleet.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            soundFX.playClick();
            void fetchBoostState(false);
          }}
          disabled={loading}
          className="px-3.5 py-2.5 rounded-xl border border-cyan-500/35 bg-cyan-500/10 hover:bg-cyan-500/20 text-cyan-300 text-xs font-mono font-semibold inline-flex items-center gap-1.5 self-start sm:self-center whitespace-nowrap cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>Sync Fleet</span>
        </button>
      </div>

      {/* 4-Tab Bar Matching User Screenshot */}
      <div className="grid grid-cols-4 gap-1.5 p-1.5 rounded-2xl border border-white/10 bg-[#060C18]">
        {(
          [
            { id: 'react', label: 'REACT', icon: Zap },
            { id: 'auto', label: 'AUTO', icon: Bot },
            { id: 'stats', label: 'STATS', icon: BarChart3 },
            { id: 'history', label: 'HISTORY', icon: History },
          ] as Array<{ id: BoostSubTab; label: string; icon: React.FC<{ className?: string }> }>
        ).map((tab) => {
          const Icon = tab.icon;
          const active = subTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                soundFX.playClick();
                setSubTab(tab.id);
              }}
              className={`py-2.5 px-2 rounded-xl flex flex-col sm:flex-row items-center justify-center gap-1.5 text-xs font-mono font-bold transition-colors cursor-pointer whitespace-nowrap ${
                active
                  ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-400/50'
                  : 'text-slate-400 hover:text-white border border-transparent'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* Live Queue Banner (visible across tabs while active) */}
      {renderLiveJobPanel()}

      {/* TAB 1: REACT / INSTANT BOOST */}
      {subTab === 'react' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <div className="lg:col-span-7 rounded-2xl border border-white/10 bg-[#060C18] p-4 sm:p-5 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-white/10">
              <h3 className="text-sm font-bold text-white flex items-center gap-2">
                <Zap className="w-4 h-4 text-emerald-400" />
                <span>Instant Channel Follow &amp; React</span>
              </h3>
              <span className="text-xs text-slate-400">
                Single post blast or channel follower push
              </span>
            </div>

            {/* Action Mode Selector */}
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-200">Action Mode</label>
              <div className="grid grid-cols-3 gap-2">
                {(
                  [
                    { id: 'both', label: 'Follow + React', icon: Sparkles },
                    { id: 'react', label: 'React Only', icon: Heart },
                    { id: 'follow', label: 'Follow Only', icon: UserPlus },
                  ] as Array<{ id: ChannelBoostActionMode; label: string; icon: React.FC<{ className?: string }> }>
                ).map((mode) => {
                  const Icon = mode.icon;
                  const active = actionMode === mode.id;
                  return (
                    <button
                      key={mode.id}
                      type="button"
                      onClick={() => {
                        soundFX.playClick();
                        setActionMode(mode.id);
                      }}
                      className={`py-2.5 px-3 rounded-xl border text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors ${
                        active
                          ? 'bg-cyan-500/20 border-cyan-400/60 text-[#00F0FF]'
                          : 'bg-[#091224] border-white/10 text-slate-400 hover:text-white'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5 shrink-0" />
                      <span>{mode.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Channel / Post Link Input */}
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-200">
                Channel or Post Link
              </label>
              <div className="flex flex-col sm:flex-row gap-2">
                <div className="relative flex-1">
                  <Link2 className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={linkInput}
                    onChange={(e) => setLinkInput(e.target.value)}
                    placeholder="https://whatsapp.com/channel/0029Vb... or .../123"
                    className="w-full rounded-xl bg-[#091224] border border-white/10 pl-10 pr-3.5 py-2.5 font-mono text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-cyan-400"
                  />
                </div>
                <button
                  type="button"
                  disabled={resolvingLink}
                  onClick={handleResolveLink}
                  className="px-4 py-2.5 rounded-xl border border-white/15 bg-[#091224] hover:border-cyan-400/50 text-xs font-semibold text-cyan-300 whitespace-nowrap cursor-pointer inline-flex items-center justify-center gap-1.5"
                >
                  {resolvingLink ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Search className="w-3.5 h-3.5" />
                  )}
                  <span>Verify Link</span>
                </button>
              </div>
              <p className="text-[11px] text-slate-400">
                Paste a Channel Link (automatically detects latest post when reacting) or a direct Channel Post link ending with a post number.
              </p>

              {resolvedChannel && (
                <div className="mt-2 rounded-xl border border-emerald-500/35 bg-emerald-500/10 p-3 text-xs space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-emerald-300 flex items-center gap-1.5">
                      <CheckCircle2 className="w-4 h-4" />
                      <span>{resolvedChannel.channelName}</span>
                    </span>
                    {resolvedChannel.subscribersCount !== null && (
                      <span className="font-mono text-slate-200 tabular-nums">
                        {resolvedChannel.subscribersCount.toLocaleString()} followers
                      </span>
                    )}
                  </div>
                  <div className="font-mono text-[11px] text-slate-300 flex flex-wrap gap-2">
                    <span>{resolvedChannel.newsletterJid}</span>
                    <span aria-hidden="true">·</span>
                    <span>
                      Target Post:{' '}
                      {resolvedChannel.serverId
                        ? `#${resolvedChannel.serverId}`
                        : resolvedChannel.latestServerId
                          ? `Latest (#${resolvedChannel.latestServerId})`
                          : 'Follow Only'}
                    </span>
                  </div>
                </div>
              )}
            </div>

            {/* Direct Follower / Bot Quantity Input */}
            <div className="rounded-xl border border-white/10 bg-[#040914] p-3.5 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="text-xs font-semibold text-slate-200">
                  {actionMode === 'react'
                    ? 'Reactions Count (Bots to Dispatch)'
                    : 'Followers Count to Add'}
                </label>
                <span className="text-[11px] font-mono text-cyan-300 tabular-nums">
                  {eligiblePoolBots.length} online bots ready
                </span>
              </div>

              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                <input
                  type="number"
                  min={eligiblePoolBots.length > 0 ? 1 : 0}
                  max={Math.max(1, eligiblePoolBots.length)}
                  value={eligiblePoolBots.length > 0 ? Math.min(maxBots, eligiblePoolBots.length) : 0}
                  onChange={(e) => {
                    const parsed = parseInt(e.target.value, 10);
                    if (Number.isNaN(parsed)) {
                      setMaxBots(1);
                    } else {
                      setMaxBots(
                        Math.max(1, Math.min(Math.max(1, eligiblePoolBots.length), parsed))
                      );
                    }
                  }}
                  placeholder="Enter followers count"
                  className="w-full sm:w-36 rounded-xl bg-[#091224] border border-white/15 px-3.5 py-2 font-mono text-sm font-bold text-white tabular-nums focus:outline-none focus:border-[#00F0FF]"
                />

                <div className="flex flex-wrap items-center gap-1.5 flex-1">
                  {[1, 5, 10, 25].map((preset) => {
                    const disabled = eligiblePoolBots.length === 0;
                    const clamped = Math.min(preset, eligiblePoolBots.length);
                    const isActive = eligiblePoolBots.length > 0 && Math.min(maxBots, eligiblePoolBots.length) === clamped && preset <= eligiblePoolBots.length;
                    return (
                      <button
                        key={preset}
                        type="button"
                        disabled={disabled}
                        onClick={() => {
                          soundFX.playClick();
                          setMaxBots(Math.max(1, clamped));
                        }}
                        className={`px-3 py-2 rounded-xl border text-xs font-mono font-semibold cursor-pointer disabled:opacity-40 whitespace-nowrap ${
                          isActive
                            ? 'bg-cyan-500/20 border-cyan-400/60 text-[#00F0FF]'
                            : 'bg-[#091224] border-white/10 text-slate-300 hover:border-cyan-400/40'
                        }`}
                      >
                        {preset}
                      </button>
                    );
                  })}
                  <button
                    type="button"
                    disabled={eligiblePoolBots.length === 0}
                    onClick={() => {
                      soundFX.playClick();
                      setMaxBots(Math.max(1, eligiblePoolBots.length));
                    }}
                    className={`px-3 py-2 rounded-xl border text-xs font-mono font-semibold cursor-pointer disabled:opacity-40 whitespace-nowrap ${
                      eligiblePoolBots.length > 0 && Math.min(maxBots, eligiblePoolBots.length) === eligiblePoolBots.length
                        ? 'bg-emerald-500/20 border-emerald-400/60 text-emerald-300'
                        : 'bg-[#091224] border-white/10 text-slate-300 hover:border-emerald-400/40'
                    }`}
                  >
                    Max ({eligiblePoolBots.length})
                  </button>
                </div>
              </div>
              <p className="text-[11px] text-slate-400">
                Each unique connected WhatsApp account sends 1 real channel follow (up to {eligiblePoolBots.length} currently online).
              </p>
            </div>

            {/* Emoji Picker (hidden if follow-only) */}
            {actionMode !== 'follow' && renderEmojiPickerSection()}

            {/* Launch Button */}
            <button
              type="button"
              disabled={submittingJob || Boolean(activeJob && activeJob.status === 'running') || eligiblePoolBots.length === 0}
              onClick={handleStartInstantBoost}
              className="w-full py-3 px-4 rounded-xl bg-gradient-to-r from-[#00F0FF] to-emerald-400 hover:brightness-110 disabled:opacity-50 text-slate-950 font-bold text-xs uppercase tracking-wide flex items-center justify-center gap-2 cursor-pointer"
            >
              {submittingJob ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : actionMode === 'follow' ? (
                <UserPlus className="w-4 h-4" />
              ) : (
                <Zap className="w-4 h-4" />
              )}
              <span>
                {submittingJob
                  ? 'Dispatching Queue...'
                  : actionMode === 'follow'
                    ? `Send ${Math.min(maxBots, eligiblePoolBots.length)} Followers to Channel`
                    : actionMode === 'both'
                      ? `Send ${Math.min(maxBots, eligiblePoolBots.length)} Followers + Reactions`
                      : `Send ${Math.min(maxBots, eligiblePoolBots.length)} Reactions`}
              </span>
            </button>
          </div>

          {/* Right Column: Fleet Picker */}
          <div className="lg:col-span-5 space-y-5">{renderBotPoolPanel()}</div>
        </div>
      )}

      {/* TAB 2: AUTO MONITOR (MATCHING SCREENSHOT) */}
      {subTab === 'auto' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <div className="lg:col-span-7 rounded-2xl border border-white/10 bg-[#060C18] p-4 sm:p-5 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-white/10">
              <h3 className="text-sm font-bold text-emerald-300 flex items-center gap-2">
                <Bot className="w-4 h-4" />
                <span>New Auto React Monitor</span>
              </h3>
              <span className="text-xs text-slate-400">
                Reacts automatically to new posts
              </span>
            </div>

            {/* Frequency Toggle matching screenshot ("Every new post" / "One post daily") */}
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  soundFX.playClick();
                  setAutoFrequency('every_post');
                }}
                className={`py-2.5 px-3 rounded-xl border text-xs font-semibold flex items-center justify-center gap-2 cursor-pointer ${
                  autoFrequency === 'every_post'
                    ? 'bg-emerald-500/15 border-emerald-400 text-emerald-300'
                    : 'bg-[#091224] border-white/10 text-slate-400 hover:text-white'
                }`}
              >
                <Radio className="w-4 h-4" />
                <span>Every new post</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  soundFX.playClick();
                  setAutoFrequency('one_daily');
                }}
                className={`py-2.5 px-3 rounded-xl border text-xs font-semibold flex items-center justify-center gap-2 cursor-pointer ${
                  autoFrequency === 'one_daily'
                    ? 'bg-emerald-500/15 border-emerald-400 text-emerald-300'
                    : 'bg-[#091224] border-white/10 text-slate-400 hover:text-white'
                }`}
              >
                <Calendar className="w-4 h-4" />
                <span>One post daily</span>
              </button>
            </div>

            <p className="text-xs text-slate-400 leading-relaxed">
              Paste your channel link below. Every new post published in this channel gets reacted automatically across your selected bot pool.
            </p>

            {/* Channel Link */}
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-200">
                Channel / Post Link
              </label>
              <input
                type="text"
                value={linkInput}
                onChange={(e) => setLinkInput(e.target.value)}
                placeholder="https://whatsapp.com/channel/0029Vb..."
                className="w-full rounded-xl bg-[#091224] border border-white/10 px-3.5 py-2.5 font-mono text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-emerald-400"
              />
            </div>

            {/* Auto Follow Toggle */}
            <label className="flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-[#091224] px-3.5 py-2.5 cursor-pointer">
              <div className="text-xs">
                <div className="font-semibold text-white">
                  Auto-follow channel with selected bots
                </div>
                <div className="text-[11px] text-slate-400">
                  Required so connected bots can see and react to newly published posts.
                </div>
              </div>
              <input
                type="checkbox"
                checked={autoFollowOnPost}
                onChange={(e) => setAutoFollowOnPost(e.target.checked)}
                className="w-4 h-4 accent-emerald-400 cursor-pointer"
              />
            </label>

            {renderEmojiPickerSection()}

            <button
              type="button"
              disabled={savingRule}
              onClick={handleCreateAutoRule}
              className="w-full py-3 px-4 rounded-xl bg-emerald-400 hover:bg-emerald-300 disabled:opacity-50 text-slate-950 font-bold text-xs uppercase tracking-wide flex items-center justify-center gap-2 cursor-pointer"
            >
              {savingRule ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Plus className="w-4 h-4" />
              )}
              <span>
                {savingRule ? 'Saving Monitor Rule...' : 'Save & Activate Auto-React Rule'}
              </span>
            </button>
          </div>

          {/* Right Column: Active Auto Rules + Bot Fleet */}
          <div className="lg:col-span-5 space-y-5">
            {renderBotPoolPanel()}

            <div className="rounded-2xl border border-white/10 bg-[#060C18] p-4 sm:p-5 space-y-3">
              <div className="flex items-center justify-between pb-2 border-b border-white/10">
                <h4 className="text-sm font-bold text-white">
                  Configured Auto-React Rules
                </h4>
                <span className="font-mono text-xs text-emerald-300 tabular-nums">
                  {autoRules.filter((r) => r.enabled).length} active
                </span>
              </div>

              {autoRules.length === 0 ? (
                <div className="py-6 text-center text-xs text-slate-500">
                  No auto-react monitors configured yet.
                </div>
              ) : (
                <div className="space-y-2.5 max-h-[420px] overflow-y-auto pr-1">
                  {autoRules.map((rule) => (
                    <div
                      key={rule.id}
                      className="rounded-xl border border-white/10 bg-[#091224] p-3 space-y-2"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-white truncate">
                            {rule.channelName}
                          </div>
                          <div className="text-[11px] font-mono text-slate-400 truncate">
                            {rule.frequency === 'every_post' ? 'Every new post' : 'One post daily'} ·{' '}
                            {rule.reactMode} · {rule.maxBots} bots
                          </div>
                        </div>
                        <span
                          className={`text-[11px] font-mono font-bold shrink-0 ${
                            rule.enabled ? 'text-emerald-300' : 'text-amber-300'
                          }`}
                        >
                          {rule.enabled ? 'ACTIVE' : 'PAUSED'}
                        </span>
                      </div>

                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="truncate">{rule.emojis.join(' ')}</span>
                        <span className="font-mono text-[11px] text-slate-400 tabular-nums shrink-0">
                          {rule.totalPostsReacted} posts · {rule.totalReactionsSent} reacts
                        </span>
                      </div>

                      <div className="flex items-center gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => handleToggleRule(rule.id)}
                          className="flex-1 py-1.5 px-2.5 rounded-lg border border-white/10 bg-[#060C18] hover:border-cyan-400/40 text-xs font-medium text-slate-200 inline-flex items-center justify-center gap-1.5 cursor-pointer"
                        >
                          {rule.enabled ? (
                            <>
                              <Pause className="w-3.5 h-3.5 text-amber-300" />
                              <span>Pause</span>
                            </>
                          ) : (
                            <>
                              <Play className="w-3.5 h-3.5 text-emerald-300" />
                              <span>Resume</span>
                            </>
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteRule(rule.id)}
                          className="py-1.5 px-2.5 rounded-lg border border-rose-500/30 bg-rose-500/10 hover:bg-rose-500/20 text-rose-300 text-xs font-medium inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>Delete</span>
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: STATS */}
      {subTab === 'stats' && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {[
              {
                label: 'Online Booster Fleet',
                value: String(stats?.onlineFleetCount ?? onlineBots.length),
                sub: 'Unique WhatsApp accounts connected',
                icon: Users,
                accent: 'text-emerald-400',
              },
              {
                label: 'Total Auto-Follows Sent',
                value: (stats?.totalFollowsSent ?? 0).toLocaleString(),
                sub: 'Verified channel follow dispatches',
                icon: UserPlus,
                accent: 'text-[#00F0FF]',
              },
              {
                label: 'Total Reactions Sent',
                value: (stats?.totalReactionsSent ?? 0).toLocaleString(),
                sub: 'Emoji reactions delivered to posts',
                icon: Heart,
                accent: 'text-purple-400',
              },
              {
                label: 'Active Auto-React Monitors',
                value: String(stats?.activeAutoRulesCount ?? 0),
                sub: `${stats?.totalAutoRulesCount ?? 0} total rules saved`,
                icon: Radio,
                accent: 'text-emerald-300',
              },
              {
                label: 'Total Boost Jobs Executed',
                value: (stats?.totalJobsRun ?? 0).toLocaleString(),
                sub: `${stats?.completedJobs ?? 0} completed successfully`,
                icon: Activity,
                accent: 'text-cyan-300',
              },
              {
                label: 'Delivery Success Rate',
                value: `${stats?.successRatePercent ?? 100}%`,
                sub: 'Follow + reaction completion ratio',
                icon: ShieldCheck,
                accent: 'text-amber-300',
              },
            ].map((card) => {
              const Icon = card.icon;
              return (
                <div
                  key={card.label}
                  className="rounded-2xl border border-white/10 bg-[#060C18] p-5 space-y-2"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-medium text-slate-400">{card.label}</span>
                    <Icon className={`w-4 h-4 ${card.accent}`} />
                  </div>
                  <div className="text-2xl font-bold font-mono tabular-nums text-white">
                    {card.value}
                  </div>
                  <div className="text-xs text-slate-400">{card.sub}</div>
                </div>
              );
            })}
          </div>

          <div className="rounded-2xl border border-white/10 bg-[#060C18] p-5 space-y-3">
            <h4 className="text-sm font-bold text-white">Currently Online Fleet Accounts</h4>
            {onlineBots.length === 0 ? (
              <div className="py-6 text-center text-xs text-slate-500">
                No WhatsApp accounts currently connected.
              </div>
            ) : (
              <div className="divide-y divide-white/5">
                {onlineBots.map((bot) => (
                  <div
                    key={bot.sessionId}
                    className="py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs"
                  >
                    <div className="min-w-0">
                      <div className="font-mono font-semibold text-white">
                        +{bot.pairedNumber}
                      </div>
                      <div className="text-[11px] text-slate-400 truncate">
                        {bot.whatsappName || bot.botName} ·{' '}
                        {bot.isAdminBot ? 'Admin Session' : bot.customerEmail || bot.botCategory}
                      </div>
                    </div>
                    <span className="font-mono text-[11px] text-emerald-300">ONLINE</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 4: HISTORY */}
      {subTab === 'history' && (
        <div className="rounded-2xl border border-white/10 bg-[#060C18] p-4 sm:p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-white/10">
            <div className="flex items-center gap-1 p-1 rounded-xl bg-[#091224] border border-white/10">
              {(
                [
                  { id: 'all', label: 'All Runs' },
                  { id: 'manual', label: 'Manual Blasts' },
                  { id: 'auto_rule', label: 'Auto Triggers' },
                ] as const
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setHistoryFilter(f.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                    historyFilter === f.id
                      ? 'bg-cyan-500/20 text-[#00F0FF]'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>

            {historyList.length > 0 && (
              <button
                type="button"
                onClick={() => handleDeleteHistory('CLEAR_ALL')}
                className="px-3 py-1.5 rounded-xl border border-rose-500/35 bg-rose-500/10 hover:bg-rose-500/20 text-rose-300 text-xs font-semibold cursor-pointer"
              >
                Clear All History
              </button>
            )}
          </div>

          {historyList.length === 0 ? (
            <div className="py-12 text-center text-xs text-slate-500">
              No channel boost runs recorded yet.
            </div>
          ) : (
            <div className="space-y-2.5">
              {historyList.map((job: ChannelBoostJob) => {
                const isExpanded = expandedJobId === job.id;
                return (
                  <div
                    key={job.id}
                    className="rounded-xl border border-white/10 bg-[#091224] p-3.5 space-y-2"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0 space-y-0.5">
                        <div className="text-xs font-bold text-white flex flex-wrap items-center gap-2">
                          <span>{job.channelName}</span>
                          {job.postServerId && (
                            <span className="font-mono text-cyan-300">
                              Post #{job.postServerId}
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] font-mono text-slate-400 flex flex-wrap items-center gap-2">
                          <span>{job.source === 'auto_rule' ? 'Auto Monitor' : 'Manual Blast'}</span>
                          <span aria-hidden="true">·</span>
                          <span>{job.actionMode.toUpperCase()}</span>
                          <span aria-hidden="true">·</span>
                          <span>{new Date(job.createdAt).toLocaleString()}</span>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <span
                          className={`text-[11px] font-mono font-bold ${
                            job.status === 'completed'
                              ? 'text-emerald-300'
                              : job.status === 'stopped'
                                ? 'text-amber-300'
                                : 'text-rose-300'
                          }`}
                        >
                          {job.status.toUpperCase()}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedJobId((prev) => (prev === job.id ? null : job.id))
                          }
                          className="p-1.5 rounded-lg border border-white/10 text-slate-300 hover:text-white cursor-pointer"
                          title="Inspect per-bot logs"
                        >
                          {isExpanded ? (
                            <ChevronUp className="w-3.5 h-3.5" />
                          ) : (
                            <ChevronDown className="w-3.5 h-3.5" />
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteHistory(job.id)}
                          className="p-1.5 rounded-lg border border-white/10 text-slate-400 hover:text-rose-300 cursor-pointer"
                          title="Delete entry"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-4 text-xs font-mono tabular-nums text-slate-300">
                      <span>Follows: {job.followSuccessCount}</span>
                      <span>Reacts: {job.reactSuccessCount}</span>
                      <span>
                        Failed: {job.followFailedCount + job.reactFailedCount}
                      </span>
                      {job.emojis.length > 0 && <span>Emojis: {job.emojis.join(' ')}</span>}
                    </div>

                    {isExpanded && (
                      <div className="mt-2 pt-2 border-t border-white/10 space-y-1 max-h-48 overflow-y-auto">
                        {job.botLogs.length === 0 ? (
                          <div className="text-[11px] text-slate-500">
                            No bot execution logs recorded.
                          </div>
                        ) : (
                          job.botLogs.map((bl, idx) => (
                            <div
                              key={`${job.id}-${bl.sessionId}-${idx}`}
                              className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono py-1 border-b border-white/5 last:border-b-0"
                            >
                              <span className="text-slate-200">
                                +{bl.phone} · {bl.botName}
                              </span>
                              <span className="text-slate-400">
                                Follow: {bl.followStatus} · React: {bl.reactStatus}{' '}
                                {bl.emojiUsed || ''} {bl.error ? `(${bl.error})` : ''}
                              </span>
                            </div>
                          ))
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
