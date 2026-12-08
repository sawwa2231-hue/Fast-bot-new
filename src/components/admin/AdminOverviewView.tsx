import React from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowUpRight,
  Bot,
  CheckCircle2,
  Clock,
  Crown,
  Building2,
  CreditCard,
  ShieldCheck,
  Users,
  Wifi,
  WifiOff,
  XCircle,
  Bell,
} from 'lucide-react';
import {
  AdminOverviewStats,
  AdminSubscriptionOverview,
  AdminSystemNotification,
  PairedBotAccount,
  PairedBotsSummary,
} from '../../types';

interface AdminOverviewViewProps {
  stats: AdminOverviewStats | null;
  subOverview: AdminSubscriptionOverview | null;
  pairedBots: PairedBotAccount[];
  pairedBotsSummary: PairedBotsSummary | null;
  notifications: AdminSystemNotification[];
  totalCustomersCount: number;
  onNavigate: (tab: string) => void;
}

export const AdminOverviewView: React.FC<AdminOverviewViewProps> = ({
  stats,
  subOverview,
  pairedBots,
  pairedBotsSummary,
  notifications,
  totalCustomersCount,
  onNavigate,
}) => {
  const totalUsers = Math.max(totalCustomersCount, stats?.totalCustomers || 0);
  const onlineBots = pairedBotsSummary?.onlineCount ?? stats?.connectedBotsOnline ?? stats?.activeBots ?? 0;
  const totalPaired = pairedBotsSummary?.totalCount ?? stats?.totalPairedBots ?? pairedBots.length;
  const disconnectedBots = stats?.disconnectedBots ?? Math.max(0, totalPaired - onlineBots);
  const pairedAccounts = pairedBotsSummary?.registeredCount ?? stats?.pairedWhatsAppAccounts ?? stats?.registeredBotsCount ?? 0;

  const totalApprovedRevenueLkr =
    subOverview?.revenue?.totalRevenueLkr ?? stats?.totalApprovedRevenueLkr ?? 0;
  const pendingPayments =
    (subOverview?.revenue?.pendingCount ?? stats?.pendingSubscriptionPayments ?? 0) +
    (stats?.pendingPurchases ?? 0);
  const activeProCount =
    subOverview?.revenue?.proActiveCount ?? stats?.activeProSubscriptions ?? 0;
  const activeBusinessCount =
    subOverview?.revenue?.businessActiveCount ?? stats?.activeBusinessSubscriptions ?? 0;
  const expiredSubsCount =
    subOverview?.revenue?.expiredCount ?? stats?.expiredSubscriptions ?? 0;

  const dailySeries = subOverview?.analytics?.dailySeries || [];
  const maxDaily = Math.max(100, ...dailySeries.map((d) => d.totalLkr));

  const recentPendingReqs = (subOverview?.requests || []).filter((r) => r.status === 'PENDING').slice(0, 4);
  const unreadAlerts = notifications.filter((n) => !n.read).slice(0, 4);

  const kpiCards = [
    {
      label: 'Total Registered Users',
      value: totalUsers.toLocaleString(),
      sub: `${stats?.activeCustomers ?? totalUsers} active accounts`,
      icon: Users,
      accent: 'text-[#00F0FF]',
      border: 'border-cyan-500/25 hover:border-cyan-400/50',
      tab: 'users',
    },
    {
      label: 'Currently Connected Bots',
      value: onlineBots.toLocaleString(),
      sub: `${pairedBotsSummary?.uniqueCustomersConnected ?? 0} live owners online`,
      icon: Wifi,
      accent: 'text-emerald-400',
      border: 'border-emerald-500/25 hover:border-emerald-400/50',
      tab: 'bots',
      liveDot: true,
    },
    {
      label: 'Disconnected Bots',
      value: disconnectedBots.toLocaleString(),
      sub: `${totalPaired} total tracked sessions`,
      icon: WifiOff,
      accent: disconnectedBots > 0 ? 'text-amber-300' : 'text-slate-400',
      border: 'border-white/10 hover:border-amber-400/40',
      tab: 'bots',
    },
    {
      label: 'Paired WhatsApp Accounts',
      value: pairedAccounts.toLocaleString(),
      sub: `Registered Baileys credentials`,
      icon: Bot,
      accent: 'text-purple-400',
      border: 'border-purple-500/25 hover:border-purple-400/50',
      tab: 'bots',
    },
    {
      label: 'Total Approved Revenue',
      value: `LKR ${totalApprovedRevenueLkr.toLocaleString()}`,
      sub: `${subOverview?.revenue?.approvedCount ?? 0} verified payments`,
      icon: CreditCard,
      accent: 'text-[#00F0FF]',
      border: 'border-cyan-500/30 hover:border-cyan-400/60',
      tab: 'analytics',
    },
    {
      label: 'Pending Payments',
      value: pendingPayments.toLocaleString(),
      sub: pendingPayments > 0 ? 'Requires admin review' : 'All receipts verified',
      icon: Clock,
      accent: pendingPayments > 0 ? 'text-amber-300' : 'text-slate-400',
      border: pendingPayments > 0 ? 'border-amber-400/45' : 'border-white/10',
      tab: 'payments',
    },
    {
      label: 'Active PRO Subscriptions',
      value: activeProCount.toLocaleString(),
      sub: `LKR ${(subOverview?.revenue?.proRevenueLkr ?? 0).toLocaleString()} revenue`,
      icon: Crown,
      accent: 'text-cyan-300',
      border: 'border-cyan-500/25 hover:border-cyan-400/50',
      tab: 'pro-subs',
    },
    {
      label: 'Active BUSINESS Subscriptions',
      value: activeBusinessCount.toLocaleString(),
      sub: `LKR ${(subOverview?.revenue?.businessRevenueLkr ?? 0).toLocaleString()} revenue`,
      icon: Building2,
      accent: 'text-purple-300',
      border: 'border-purple-500/25 hover:border-purple-400/50',
      tab: 'business-subs',
    },
    {
      label: 'Expired Subscriptions',
      value: expiredSubsCount.toLocaleString(),
      sub: 'Auto-downgraded to MINI',
      icon: XCircle,
      accent: expiredSubsCount > 0 ? 'text-rose-400' : 'text-slate-400',
      border: 'border-white/10 hover:border-rose-400/40',
      tab: 'pro-subs',
    },
  ];

  return (
    <div className="space-y-6">
      {/* 9 Real-Time Database KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
        {kpiCards.map((card) => {
          const Icon = card.icon;
          return (
            <button
              key={card.label}
              type="button"
              onClick={() => onNavigate(card.tab)}
              className={`group text-left rounded-2xl border bg-[#060C18] p-4 transition-all cursor-pointer ${card.border}`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-slate-400">{card.label}</span>
                <div className="flex items-center gap-1.5">
                  {card.liveDot && onlineBots > 0 && (
                    <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                  )}
                  <Icon className={`w-4 h-4 ${card.accent}`} />
                </div>
              </div>
              <div className={`mt-2.5 text-2xl font-bold font-mono tabular-nums tracking-tight ${card.accent}`}>
                {card.value}
              </div>
              <div className="mt-1.5 flex items-center justify-between text-[11px] text-slate-400">
                <span className="truncate">{card.sub}</span>
                <ArrowUpRight className="w-3.5 h-3.5 text-slate-500 group-hover:text-cyan-300 transition-colors shrink-0" />
              </div>
            </button>
          );
        })}
      </div>

      {/* Middle Row: 14-Day Approved Revenue Chart & Plan / Bot Summary */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
        {/* 14-Day Revenue Pulse */}
        <div className="xl:col-span-7 rounded-2xl border border-cyan-500/20 bg-[#060C18] p-5 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-semibold text-white">14-Day Approved Revenue (LKR)</h3>
              <p className="text-xs text-slate-400">
                Verified subscription payments only · Monthly: LKR{' '}
                {(subOverview?.analytics?.monthlyTotalLkr ?? 0).toLocaleString()}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('analytics')}
              className="text-xs font-semibold text-cyan-300 hover:text-cyan-200 inline-flex items-center gap-1 whitespace-nowrap cursor-pointer"
            >
              <span>Full Analytics</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="h-44 flex items-end gap-1.5 pt-4 border-t border-white/5">
            {dailySeries.length === 0 ? (
              <div className="w-full h-full flex items-center justify-center text-xs text-slate-500 font-mono">
                No daily series data loaded yet
              </div>
            ) : (
              dailySeries.map((day) => {
                const pct = Math.max(4, Math.round((day.totalLkr / maxDaily) * 100));
                const proPct = day.totalLkr > 0 ? Math.round((day.proLkr / day.totalLkr) * 100) : 0;
                return (
                  <div
                    key={day.dateKey}
                    className="flex-1 h-full flex flex-col items-center justify-end gap-1.5 group relative"
                    title={`${day.label}: LKR ${day.totalLkr.toLocaleString()} (${day.count} tx)`}
                  >
                    <div className="w-full flex-1 flex items-end">
                      <div
                        className="w-full rounded-t-md bg-gradient-to-t from-cyan-500/75 to-purple-500/80 group-hover:from-[#00F0FF] group-hover:to-[#A855F7] transition-all relative overflow-hidden"
                        style={{ height: `${day.totalLkr > 0 ? pct : 3}%`, opacity: day.totalLkr > 0 ? 1 : 0.25 }}
                      >
                        {day.totalLkr > 0 && proPct > 0 && proPct < 100 && (
                          <div
                            className="w-full bg-cyan-400/90 absolute bottom-0 left-0 right-0"
                            style={{ height: `${proPct}%` }}
                          />
                        )}
                      </div>
                    </div>
                    <span className="text-[10px] font-mono text-slate-500 group-hover:text-slate-200 truncate max-w-full">
                      {day.label.split(' ')[1] || day.label}
                    </span>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Fleet & Subscription Split */}
        <div className="xl:col-span-5 rounded-2xl border border-purple-500/20 bg-[#060C18] p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-white">Platform Distribution</h3>
            <span className="text-xs font-mono text-emerald-400 flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>{stats?.systemHealth || 'OPTIMAL'}</span>
            </span>
          </div>

          <div className="space-y-3 text-xs">
            {[
              {
                label: 'MINI (Free Tier)',
                count: stats?.planDistribution?.mini ?? Math.max(0, totalUsers - activeProCount - activeBusinessCount),
                color: 'bg-slate-400',
              },
              {
                label: 'PRO Active',
                count: activeProCount,
                color: 'bg-[#00F0FF]',
              },
              {
                label: 'BUSINESS Active',
                count: activeBusinessCount,
                color: 'bg-[#A855F7]',
              },
            ].map((row) => {
              const denom = Math.max(1, totalUsers);
              const pct = Math.min(100, Math.round((row.count / denom) * 100));
              return (
                <div key={row.label} className="space-y-1.5">
                  <div className="flex items-center justify-between font-mono">
                    <span className="text-slate-300">{row.label}</span>
                    <span className="text-white font-semibold tabular-nums">
                      {row.count} ({pct}%)
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-white/5 overflow-hidden">
                    <div className={`h-full rounded-full ${row.color}`} style={{ width: `${pct}%` }} />
                  </div>
                </div>
              );
            })}
          </div>

          <div className="pt-3 border-t border-white/10 grid grid-cols-3 gap-2 text-center font-mono">
            <div className="rounded-xl bg-[#0A1324] border border-white/5 p-2.5">
              <div className="text-[10px] text-slate-400">Standard</div>
              <div className="text-sm font-bold text-white tabular-nums mt-0.5">
                {pairedBotsSummary?.byCategory?.standard ?? 0}
              </div>
            </div>
            <div className="rounded-xl bg-[#0A1324] border border-white/5 p-2.5">
              <div className="text-[10px] text-slate-400">Business</div>
              <div className="text-sm font-bold text-purple-300 tabular-nums mt-0.5">
                {pairedBotsSummary?.byCategory?.business ?? 0}
              </div>
            </div>
            <div className="rounded-xl bg-[#0A1324] border border-white/5 p-2.5">
              <div className="text-[10px] text-slate-400">Auto-Reply</div>
              <div className="text-sm font-bold text-cyan-300 tabular-nums mt-0.5">
                {pairedBotsSummary?.byCategory?.autoreply ?? 0}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Row: Pending Approvals Queue & Live Admin Alerts */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        {/* Pending Verification Queue */}
        <div className="rounded-2xl border border-white/10 bg-[#060C18] p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-white flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-400" />
              <span>Pending Payment Approvals</span>
            </h3>
            <button
              type="button"
              onClick={() => onNavigate('payments')}
              className="text-xs font-semibold text-cyan-300 hover:text-cyan-200 cursor-pointer"
            >
              Open Center
            </button>
          </div>

          {recentPendingReqs.length === 0 ? (
            <div className="rounded-xl border border-white/5 bg-[#091223] p-6 text-center text-xs text-slate-400 flex flex-col items-center gap-2">
              <CheckCircle2 className="w-5 h-5 text-emerald-400" />
              <span>No pending bank transfer receipts awaiting verification.</span>
            </div>
          ) : (
            <div className="divide-y divide-white/5">
              {recentPendingReqs.map((r) => (
                <div key={r.id} className="py-2.5 flex items-center justify-between gap-3 text-xs">
                  <div className="min-w-0">
                    <div className="font-semibold text-white truncate">{r.customerEmail}</div>
                    <div className="text-[11px] font-mono text-slate-400 truncate">
                      {r.orderRef} · {r.packageId.toUpperCase()} · Ref {r.transactionReference}
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="font-mono font-bold text-amber-300 tabular-nums">
                      LKR {r.expectedAmountLkr.toLocaleString()}
                    </div>
                    <button
                      type="button"
                      onClick={() => onNavigate('payments')}
                      className="text-[11px] text-cyan-300 hover:underline cursor-pointer"
                    >
                      Verify
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Admin Notification Highlights */}
        <div className="rounded-2xl border border-white/10 bg-[#060C18] p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-white flex items-center gap-2">
              <Bell className="w-4 h-4 text-purple-400" />
              <span>System &amp; Operations Alerts</span>
            </h3>
            <button
              type="button"
              onClick={() => onNavigate('notifications')}
              className="text-xs font-semibold text-purple-300 hover:text-purple-200 cursor-pointer"
            >
              View All ({notifications.filter((n) => !n.read).length})
            </button>
          </div>

          {unreadAlerts.length === 0 ? (
            <div className="rounded-xl border border-white/5 bg-[#091223] p-6 text-center text-xs text-slate-400 flex flex-col items-center gap-2">
              <Activity className="w-5 h-5 text-cyan-400" />
              <span>All system notifications are up to date.</span>
            </div>
          ) : (
            <div className="divide-y divide-white/5">
              {unreadAlerts.map((n) => (
                <div key={n.id} className="py-2.5 flex items-start justify-between gap-3 text-xs">
                  <div className="min-w-0">
                    <div className="font-semibold text-white truncate">{n.title}</div>
                    <div className="text-[11px] text-slate-400 line-clamp-1">{n.message}</div>
                  </div>
                  <span className="text-[10px] font-mono text-slate-500 shrink-0">
                    {new Date(n.timestamp).toLocaleDateString()}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
