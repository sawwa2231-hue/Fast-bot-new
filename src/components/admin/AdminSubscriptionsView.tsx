import React, { useState } from 'react';
import {
  Building2,
  Calendar,
  Clock,
  Crown,
  Plus,
  Search,
  ShieldCheck,
  UserX,
} from 'lucide-react';
import { ManualPaymentRequestItem, SubscriptionSummary } from '../../types';
import { withAuthHeaders } from '../../utils/authHeaders';
import { soundFX } from '../../utils/sound';

interface AdminSubscriptionsViewProps {
  tier: 'pro' | 'business';
  subscriptions: SubscriptionSummary[];
  requests: ManualPaymentRequestItem[];
  onRefreshAll: () => Promise<void>;
  addToast: (msg: string, type?: 'success' | 'info' | 'error') => void;
}

export const AdminSubscriptionsView: React.FC<AdminSubscriptionsViewProps> = ({
  tier,
  subscriptions,
  requests,
  onRefreshAll,
  addToast,
}) => {
  const [filterStatus, setFilterStatus] = useState<'ALL' | 'ACTIVE' | 'EXPIRED' | 'EXPIRING'>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [busyUser, setBusyUser] = useState<string | null>(null);
  const [confirmDowngrade, setConfirmDowngrade] = useState<string | null>(null);

  // Identify users who are currently on this tier OR had an approved/expired history for this tier
  const tierRequestEmails = new Set(
    requests.filter((r) => r.packageId === tier).map((r) => r.customerEmail.toLowerCase())
  );

  const tierSubs = subscriptions.filter((s) => {
    if (s.plan === tier) return true;
    if (s.status === 'EXPIRED' && tierRequestEmails.has(s.email.toLowerCase())) return true;
    return false;
  });

  const activeList = tierSubs.filter((s) => s.plan === tier && s.status === 'ACTIVE');
  const expiringSoonList = activeList.filter((s) => s.isExpiringSoon);
  const expiredList = tierSubs.filter((s) => s.status === 'EXPIRED');

  const q = searchQuery.trim().toLowerCase();
  const filteredSubs = tierSubs.filter((s) => {
    if (filterStatus === 'ACTIVE' && !(s.plan === tier && s.status === 'ACTIVE')) return false;
    if (filterStatus === 'EXPIRED' && s.status !== 'EXPIRED') return false;
    if (filterStatus === 'EXPIRING' && !(s.plan === tier && s.isExpiringSoon)) return false;
    if (!q) return true;
    return (
      s.email.toLowerCase().includes(q) ||
      s.username.toLowerCase().includes(q) ||
      (s.paymentReference || '').toLowerCase().includes(q)
    );
  });

  const tierRevenueLkr = requests
    .filter((r) => r.status === 'APPROVED' && r.packageId === tier)
    .reduce((acc, r) => acc + (Number(r.expectedAmountLkr) || 0), 0);

  const handleManageSubscription = async (
    userIdOrEmail: string,
    action: 'ACTIVATE' | 'EXTEND' | 'DOWNGRADE',
    days = 30
  ) => {
    soundFX.playClick();
    setBusyUser(userIdOrEmail);
    try {
      const res = await fetch('/api/subscriptions/admin/manage', {
        method: 'POST',
        headers: withAuthHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({ userIdOrEmail, action, plan: tier, days }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        soundFX.playSuccess();
        addToast(data.message || 'Subscription updated', 'success');
        setConfirmDowngrade(null);
        await onRefreshAll();
      } else {
        addToast(data.message || 'Failed to update subscription', 'error');
      }
    } catch {
      addToast('Server error managing subscription', 'error');
    } finally {
      setBusyUser(null);
    }
  };

  const isBiz = tier === 'business';

  return (
    <div className="space-y-5">
      {/* KPI Header */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div
          className={`rounded-2xl border bg-[#060C18] p-4 ${
            isBiz ? 'border-purple-500/30' : 'border-cyan-500/30'
          }`}
        >
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Active {tier.toUpperCase()} Accounts</span>
            {isBiz ? (
              <Building2 className="w-4 h-4 text-purple-400" />
            ) : (
              <Crown className="w-4 h-4 text-[#00F0FF]" />
            )}
          </div>
          <div
            className={`mt-1.5 text-2xl font-bold font-mono tabular-nums ${
              isBiz ? 'text-purple-300' : 'text-[#00F0FF]'
            }`}
          >
            {activeList.length}
          </div>
        </div>

        <div className="rounded-2xl border border-white/10 bg-[#060C18] p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Expiring Soon (&le; 5d)</span>
            <Clock className="w-4 h-4 text-amber-400" />
          </div>
          <div className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-amber-300">
            {expiringSoonList.length}
          </div>
        </div>

        <div className="rounded-2xl border border-white/10 bg-[#060C18] p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Expired {tier.toUpperCase()} History</span>
            <UserX className="w-4 h-4 text-rose-400" />
          </div>
          <div className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-rose-400">
            {expiredList.length}
          </div>
        </div>

        <div className="rounded-2xl border border-white/10 bg-[#060C18] p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Approved {tier.toUpperCase()} Revenue</span>
            <ShieldCheck className="w-4 h-4 text-emerald-400" />
          </div>
          <div className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-emerald-400">
            LKR {tierRevenueLkr.toLocaleString()}
          </div>
        </div>
      </div>

      {/* Filter Toolbar */}
      <div className="rounded-2xl border border-white/10 bg-[#060C18] p-4 flex flex-col lg:flex-row lg:items-center gap-3">
        <div className="flex-1 flex items-center gap-2 bg-[#091224] border border-white/10 rounded-xl px-3.5 py-2 text-xs">
          <Search className="w-4 h-4 text-cyan-400 shrink-0" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={`Search ${tier.toUpperCase()} subscribers by email, name, or payment ref...`}
            className="bg-transparent flex-1 text-white placeholder-slate-500 focus:outline-none font-mono"
          />
        </div>
        <div className="flex flex-wrap items-center gap-2 text-xs font-mono">
          {(
            [
              { id: 'ALL', label: `All (${tierSubs.length})` },
              { id: 'ACTIVE', label: `Active (${activeList.length})` },
              { id: 'EXPIRING', label: `Expiring (${expiringSoonList.length})` },
              { id: 'EXPIRED', label: `Expired (${expiredList.length})` },
            ] as const
          ).map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setFilterStatus(f.id)}
              className={`px-3 py-1.5 rounded-xl whitespace-nowrap cursor-pointer ${
                filterStatus === f.id
                  ? isBiz
                    ? 'bg-purple-500 text-white font-bold'
                    : 'bg-[#00F0FF] text-slate-950 font-bold'
                  : 'bg-[#091224] text-slate-400 border border-white/10 hover:text-white'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {/* Directory Table */}
      <div className="rounded-2xl border border-white/10 bg-[#060C18] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#091224] text-slate-400 font-mono border-b border-white/10">
              <tr>
                <th className="p-3.5">Subscriber</th>
                <th className="p-3.5">Status</th>
                <th className="p-3.5">Activated</th>
                <th className="p-3.5">Expiry Date</th>
                <th className="p-3.5">Remaining</th>
                <th className="p-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5 text-slate-300">
              {filteredSubs.length === 0 ? (
                <tr>
                  <td colSpan={6} className="p-10 text-center text-slate-500 font-mono">
                    No {tier.toUpperCase()} subscription accounts found for this filter.
                  </td>
                </tr>
              ) : (
                filteredSubs.map((s) => {
                  const isAdminUnlimited = s.daysRemaining >= 9000;
                  return (
                    <tr key={s.userId} className="hover:bg-[#0A1428] transition-colors">
                      <td className="p-3.5">
                        <div className="font-semibold text-white">{s.username}</div>
                        <div className="text-[11px] font-mono text-slate-400">{s.email}</div>
                        {s.paymentReference && (
                          <div className="text-[10px] font-mono text-slate-500 mt-0.5">
                            Ref: {s.paymentReference}
                          </div>
                        )}
                      </td>
                      <td className="p-3.5 font-mono">
                        <span
                          className={`font-bold ${
                            s.status === 'ACTIVE'
                              ? 'text-emerald-400'
                              : s.status === 'EXPIRED'
                              ? 'text-rose-400'
                              : 'text-slate-400'
                          }`}
                        >
                          {s.status}
                        </span>
                      </td>
                      <td className="p-3.5 font-mono text-[11px] text-slate-400 whitespace-nowrap">
                        {s.activatedAt ? new Date(s.activatedAt).toLocaleDateString() : '—'}
                      </td>
                      <td className="p-3.5 font-mono text-[11px] text-white whitespace-nowrap">
                        {isAdminUnlimited ? (
                          <span className="text-emerald-300">Admin Unlimited</span>
                        ) : s.expiresAt ? (
                          <span className="inline-flex items-center gap-1">
                            <Calendar className="w-3 h-3 text-cyan-400" />
                            {new Date(s.expiresAt).toLocaleDateString()}
                          </span>
                        ) : (
                          '—'
                        )}
                      </td>
                      <td className="p-3.5 font-mono tabular-nums whitespace-nowrap">
                        {isAdminUnlimited ? (
                          <span className="text-emerald-400 font-semibold">∞</span>
                        ) : s.status === 'ACTIVE' ? (
                          <span
                            className={
                              s.isExpiringSoon
                                ? 'text-amber-300 font-bold'
                                : 'text-cyan-300 font-bold'
                            }
                          >
                            {s.daysRemaining}d ({s.hoursRemaining}h)
                          </span>
                        ) : (
                          <span className="text-rose-400">0d</span>
                        )}
                      </td>
                      <td className="p-3.5 text-right space-x-1.5 whitespace-nowrap">
                        {!isAdminUnlimited && (
                          <>
                            <button
                              type="button"
                              disabled={busyUser === s.email}
                              onClick={() =>
                                void handleManageSubscription(
                                  s.email,
                                  s.status === 'ACTIVE' ? 'EXTEND' : 'ACTIVATE',
                                  30
                                )
                              }
                              className="px-2.5 py-1.5 rounded-lg border border-cyan-500/35 bg-cyan-500/10 hover:bg-cyan-500/20 text-cyan-300 font-mono text-[11px] inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                            >
                              <Plus className="w-3 h-3" />
                              <span>{s.status === 'ACTIVE' ? 'Extend 30d' : 'Activate 30d'}</span>
                            </button>

                            {s.status === 'ACTIVE' &&
                              (confirmDowngrade === s.email ? (
                                <button
                                  type="button"
                                  disabled={busyUser === s.email}
                                  onClick={() => void handleManageSubscription(s.email, 'DOWNGRADE')}
                                  className="px-2.5 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white font-mono text-[11px] font-bold cursor-pointer"
                                >
                                  Confirm Lock
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => setConfirmDowngrade(s.email)}
                                  className="px-2.5 py-1.5 rounded-lg border border-rose-500/35 bg-rose-500/10 hover:bg-rose-500/20 text-rose-300 font-mono text-[11px] cursor-pointer"
                                >
                                  Downgrade
                                </button>
                              ))}
                          </>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
