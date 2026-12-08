import React, { useState } from 'react';
import {
  Check,
  Coins,
  Edit3,
  Plus,
  Power,
  Tag,
  X,
} from 'lucide-react';
import { BillingPackageOption } from '../../types';
import { withAuthHeaders } from '../../utils/authHeaders';
import { soundFX } from '../../utils/sound';

interface AdminPackagesViewProps {
  packages: BillingPackageOption[];
  proCoinPrice: number;
  businessCoinPrice: number;
  onChangeProCoinPrice: (val: number) => void;
  onChangeBusinessCoinPrice: (val: number) => void;
  onSaveCoinPricing: (e: React.FormEvent) => Promise<void>;
  onRefreshAll: () => Promise<void>;
  addToast: (msg: string, type?: 'success' | 'info' | 'error') => void;
}

export const AdminPackagesView: React.FC<AdminPackagesViewProps> = ({
  packages,
  proCoinPrice,
  businessCoinPrice,
  onChangeProCoinPrice,
  onChangeBusinessCoinPrice,
  onSaveCoinPricing,
  onRefreshAll,
  addToast,
}) => {
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [pkgName, setPkgName] = useState('');
  const [pkgTier, setPkgTier] = useState<'mini' | 'pro' | 'business'>('pro');
  const [pkgPriceLkr, setPkgPriceLkr] = useState<number>(500);
  const [pkgDurationDays, setPkgDurationDays] = useState<number>(30);
  const [pkgSlots, setPkgSlots] = useState<number>(5);
  const [pkgTagline, setPkgTagline] = useState('');
  const [pkgFeaturesText, setPkgFeaturesText] = useState('');
  const [pkgEnabled, setPkgEnabled] = useState(true);
  const [saving, setSaving] = useState(false);
  const [togglingId, setTogglingId] = useState<string | null>(null);

  const openCreateModal = () => {
    soundFX.playClick();
    setEditingId(null);
    setPkgName('');
    setPkgTier('pro');
    setPkgPriceLkr(1500);
    setPkgDurationDays(30);
    setPkgSlots(10);
    setPkgTagline('Custom promotional automation package');
    setPkgFeaturesText('Priority Cloud Engine\nAnti-Link & Anti-Spam\nVoice Auto-Reply Studio');
    setPkgEnabled(true);
    setModalOpen(true);
  };

  const openEditModal = (pkg: BillingPackageOption) => {
    soundFX.playClick();
    setEditingId(pkg.id);
    setPkgName(pkg.name);
    setPkgTier(
      pkg.tier === 'business' || pkg.id === 'business'
        ? 'business'
        : pkg.tier === 'mini' || pkg.id === 'mini'
        ? 'mini'
        : 'pro'
    );
    setPkgPriceLkr(pkg.priceLkr);
    setPkgDurationDays(pkg.durationDays || (pkg.id === 'mini' ? 0 : 30));
    setPkgSlots(pkg.slots || 1);
    setPkgTagline(pkg.tagline || '');
    setPkgFeaturesText((pkg.features || []).join('\n'));
    setPkgEnabled(pkg.enabled !== false);
    setModalOpen(true);
  };

  const handleSavePackage = async (e: React.FormEvent) => {
    e.preventDefault();
    soundFX.playClick();
    setSaving(true);
    try {
      const features = pkgFeaturesText
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean);
      const res = await fetch('/api/subscriptions/admin/packages', {
        method: 'POST',
        headers: withAuthHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({
          id: editingId || undefined,
          tier: pkgTier,
          name: pkgName.trim(),
          priceLkr: Number(pkgPriceLkr),
          durationDays: Number(pkgDurationDays),
          slots: Number(pkgSlots),
          tagline: pkgTagline.trim(),
          enabled: pkgEnabled,
          features,
        }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        soundFX.playSuccess();
        addToast(data.message || 'Package saved', 'success');
        setModalOpen(false);
        await onRefreshAll();
      } else {
        addToast(data.message || 'Failed to save package', 'error');
      }
    } catch {
      addToast('Server error saving package', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleEnabled = async (pkg: BillingPackageOption) => {
    soundFX.playClick();
    setTogglingId(pkg.id);
    try {
      const res = await fetch(`/api/subscriptions/admin/packages/${encodeURIComponent(pkg.id)}/toggle`, {
        method: 'POST',
        headers: withAuthHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({ enabled: !pkg.enabled }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        soundFX.playSuccess();
        addToast(data.message || 'Package status updated', 'success');
        await onRefreshAll();
      } else {
        addToast(data.message || 'Failed to update package status', 'error');
      }
    } catch {
      addToast('Server error toggling package', 'error');
    } finally {
      setTogglingId(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header Toolbar */}
      <div className="rounded-2xl border border-cyan-500/25 bg-[#060C18] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h3 className="text-base font-bold text-white flex items-center gap-2">
            <Tag className="w-5 h-5 text-[#00F0FF]" />
            <span>Subscription Plans &amp; Packages</span>
          </h3>
          <p className="text-xs text-slate-400 mt-0.5">
            Create packages, adjust LKR pricing, configure duration days, or enable/disable availability.
          </p>
        </div>
        <button
          type="button"
          onClick={openCreateModal}
          className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-[#00F0FF] to-[#A855F7] text-slate-950 font-bold text-xs inline-flex items-center gap-1.5 whitespace-nowrap self-start sm:self-auto cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>Add New Package</span>
        </button>
      </div>

      {/* Packages Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {packages.map((pkg) => {
          const isBiz = pkg.tier === 'business' || pkg.id === 'business';
          const isPro = pkg.tier === 'pro' || pkg.id === 'pro';
          const isEnabled = pkg.enabled !== false;

          return (
            <div
              key={pkg.id}
              className={`rounded-2xl border bg-[#060C18] p-5 flex flex-col justify-between space-y-4 ${
                !isEnabled
                  ? 'border-white/10 opacity-65'
                  : isBiz
                  ? 'border-purple-500/35'
                  : isPro
                  ? 'border-cyan-500/35'
                  : 'border-white/15'
              }`}
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-[11px] font-mono text-slate-400 uppercase">
                      Tier: {pkg.tier || pkg.id} · {pkg.slots} Bot Slots
                    </div>
                    <h4 className="text-lg font-bold text-white mt-0.5">{pkg.name}</h4>
                  </div>
                  <span
                    className={`text-xs font-mono font-bold ${
                      isEnabled ? 'text-emerald-400' : 'text-rose-400'
                    }`}
                  >
                    {isEnabled ? 'ENABLED' : 'DISABLED'}
                  </span>
                </div>

                <div className="flex items-baseline gap-2">
                  <span
                    className={`text-2xl font-bold font-mono tabular-nums ${
                      isBiz ? 'text-purple-300' : isPro ? 'text-[#00F0FF]' : 'text-emerald-400'
                    }`}
                  >
                    LKR {pkg.priceLkr.toLocaleString()}
                  </span>
                  <span className="text-xs font-mono text-slate-400">/ {pkg.durationLabel}</span>
                </div>

                <p className="text-xs text-slate-300 leading-relaxed">{pkg.tagline}</p>

                {Array.isArray(pkg.features) && pkg.features.length > 0 && (
                  <ul className="space-y-1.5 pt-2 border-t border-white/10 text-xs text-slate-300">
                    {pkg.features.map((feat, i) => (
                      <li key={i} className="flex items-center gap-2">
                        <Check className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                        <span>{feat}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <div className="flex items-center gap-2 pt-2 border-t border-white/10">
                <button
                  type="button"
                  onClick={() => openEditModal(pkg)}
                  className="flex-1 py-2 px-3 rounded-xl border border-cyan-500/35 bg-cyan-500/10 hover:bg-cyan-500/20 text-cyan-300 text-xs font-mono font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  <span>Edit Price &amp; Duration</span>
                </button>
                {pkg.id !== 'mini' && (
                  <button
                    type="button"
                    disabled={togglingId === pkg.id}
                    onClick={() => void handleToggleEnabled(pkg)}
                    className={`py-2 px-3 rounded-xl border text-xs font-mono font-semibold inline-flex items-center gap-1 cursor-pointer ${
                      isEnabled
                        ? 'border-rose-500/35 bg-rose-500/10 hover:bg-rose-500/20 text-rose-300'
                        : 'border-emerald-500/35 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-300'
                    }`}
                  >
                    <Power className="w-3.5 h-3.5" />
                    <span>{isEnabled ? 'Disable' : 'Enable'}</span>
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Legacy Coin Upgrade Pricing Configuration */}
      <form
        onSubmit={onSaveCoinPricing}
        className="rounded-2xl border border-white/10 bg-[#060C18] p-5 space-y-4"
      >
        <div>
          <h3 className="text-sm font-bold text-white flex items-center gap-2">
            <Coins className="w-4 h-4 text-amber-400" />
            <span>Coin Wallet Upgrade Costs (Legacy Wallet Hub)</span>
          </h3>
          <p className="text-xs text-slate-400 mt-0.5">
            Optional coin-equivalent upgrade pricing synced with Settings.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="rounded-xl bg-[#091224] border border-white/10 p-3.5">
            <label className="text-[11px] font-mono text-slate-400 block mb-1">MINI PLAN</label>
            <input
              type="text"
              disabled
              value="0 Coins (Free)"
              className="w-full bg-[#060C18] border border-white/10 rounded-lg px-3 py-2 text-xs font-mono text-slate-400"
            />
          </div>
          <div className="rounded-xl bg-[#091224] border border-white/10 p-3.5">
            <label className="text-[11px] font-mono text-cyan-300 block mb-1">PRO PLAN (Coins)</label>
            <input
              type="number"
              min="1"
              value={proCoinPrice}
              onChange={(e) => onChangeProCoinPrice(Number(e.target.value))}
              className="w-full bg-[#060C18] border border-cyan-500/40 rounded-lg px-3 py-2 text-xs font-mono text-white focus:outline-none"
            />
          </div>
          <div className="rounded-xl bg-[#091224] border border-white/10 p-3.5">
            <label className="text-[11px] font-mono text-purple-300 block mb-1">
              BUSINESS PLAN (Coins)
            </label>
            <input
              type="number"
              min="1"
              value={businessCoinPrice}
              onChange={(e) => onChangeBusinessCoinPrice(Number(e.target.value))}
              className="w-full bg-[#060C18] border border-purple-500/40 rounded-lg px-3 py-2 text-xs font-mono text-white focus:outline-none"
            />
          </div>
        </div>

        <button
          type="submit"
          className="px-4 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-xs cursor-pointer"
        >
          Save Coin Pricing
        </button>
      </form>

      {/* Add / Edit Package Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-sm">
          <form
            onSubmit={handleSavePackage}
            className="w-full max-w-lg rounded-2xl border border-cyan-500/35 bg-[#060C18] p-5 sm:p-6 space-y-4 max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <h4 className="text-sm font-bold text-white">
                {editingId ? `Edit Package (${editingId.toUpperCase()})` : 'Create New Package'}
              </h4>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1 text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="space-y-1">
                <label className="font-semibold text-slate-300">Package Name</label>
                <input
                  type="text"
                  required
                  value={pkgName}
                  onChange={(e) => setPkgName(e.target.value)}
                  placeholder="e.g. PRO QUARTERLY"
                  className="w-full rounded-xl bg-[#091224] border border-white/10 px-3 py-2 text-white focus:outline-none focus:border-cyan-400"
                />
              </div>

              <div className="space-y-1">
                <label className="font-semibold text-slate-300">Access Tier</label>
                <select
                  value={pkgTier}
                  disabled={editingId === 'mini' || editingId === 'pro' || editingId === 'business'}
                  onChange={(e) => setPkgTier(e.target.value as 'mini' | 'pro' | 'business')}
                  className="w-full rounded-xl bg-[#091224] border border-white/10 px-3 py-2 text-white focus:outline-none disabled:opacity-60"
                >
                  <option value="pro">PRO Tier Features</option>
                  <option value="business">BUSINESS Tier Features</option>
                  {editingId === 'mini' && <option value="mini">MINI Tier</option>}
                </select>
              </div>

              <div className="space-y-1">
                <label className="font-semibold text-slate-300">Price (LKR)</label>
                <input
                  type="number"
                  min={editingId === 'mini' ? 0 : 1}
                  disabled={editingId === 'mini'}
                  required
                  value={pkgPriceLkr}
                  onChange={(e) => setPkgPriceLkr(Number(e.target.value))}
                  className="w-full rounded-xl bg-[#091224] border border-white/10 px-3 py-2 font-mono text-white focus:outline-none focus:border-cyan-400 disabled:opacity-60"
                />
              </div>

              <div className="space-y-1">
                <label className="font-semibold text-slate-300">Duration (Days)</label>
                <input
                  type="number"
                  min={editingId === 'mini' ? 0 : 1}
                  max={3650}
                  disabled={editingId === 'mini'}
                  required
                  value={pkgDurationDays}
                  onChange={(e) => setPkgDurationDays(Number(e.target.value))}
                  className="w-full rounded-xl bg-[#091224] border border-white/10 px-3 py-2 font-mono text-white focus:outline-none focus:border-cyan-400 disabled:opacity-60"
                />
              </div>

              <div className="space-y-1">
                <label className="font-semibold text-slate-300">Bot Slots</label>
                <input
                  type="number"
                  min={1}
                  max={500}
                  required
                  value={pkgSlots}
                  onChange={(e) => setPkgSlots(Number(e.target.value))}
                  className="w-full rounded-xl bg-[#091224] border border-white/10 px-3 py-2 font-mono text-white focus:outline-none"
                />
              </div>

              <div className="space-y-1 flex items-end pb-1.5">
                <label className="inline-flex items-center gap-2 cursor-pointer text-slate-200 font-semibold">
                  <input
                    type="checkbox"
                    checked={pkgEnabled}
                    disabled={editingId === 'mini'}
                    onChange={(e) => setPkgEnabled(e.target.checked)}
                    className="rounded border-white/20 bg-[#091224]"
                  />
                  <span>Package Enabled for Customers</span>
                </label>
              </div>
            </div>

            <div className="space-y-1 text-xs">
              <label className="font-semibold text-slate-300">Tagline / Summary</label>
              <input
                type="text"
                value={pkgTagline}
                onChange={(e) => setPkgTagline(e.target.value)}
                className="w-full rounded-xl bg-[#091224] border border-white/10 px-3 py-2 text-white focus:outline-none"
              />
            </div>

            <div className="space-y-1 text-xs">
              <label className="font-semibold text-slate-300">Package Features (One per line)</label>
              <textarea
                rows={4}
                value={pkgFeaturesText}
                onChange={(e) => setPkgFeaturesText(e.target.value)}
                className="w-full rounded-xl bg-[#091224] border border-white/10 px-3 py-2 font-mono text-white focus:outline-none"
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="px-4 py-2 rounded-xl bg-white/10 text-slate-300 text-xs font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-5 py-2 rounded-xl bg-gradient-to-r from-[#00F0FF] to-[#A855F7] text-slate-950 font-bold text-xs cursor-pointer"
              >
                {saving ? 'Saving...' : 'Save Package'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
