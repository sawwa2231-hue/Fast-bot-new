import React, { useState } from 'react';
import {
  BarChart3,
  Building2,
  Calendar,
  CheckCircle2,
  Crown,
  Eye,
  TrendingUp,
} from 'lucide-react';
import {
  AdminSubscriptionOverview,
  ManualPaymentRequestItem,
  RevenueTimeBucket,
} from '../../types';

interface AdminRevenueAnalyticsViewProps {
  subOverview: AdminSubscriptionOverview | null;
  onViewReceipt: (req: ManualPaymentRequestItem) => void;
}

export const AdminRevenueAnalyticsView: React.FC<AdminRevenueAnalyticsViewProps> = ({
  subOverview,
  onViewReceipt,
}) => {
  const [timeframe, setTimeframe] = useState<'daily' | 'weekly' | 'monthly'>('daily');
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const [historyFilter, setHistoryFilter] = useState<'ALL' | 'pro' | 'business'>('ALL');

  const analytics = subOverview?.analytics;
  const revenue = subOverview?.revenue;

  const totalApprovedLkr = analytics?.totalApprovedLkr ?? revenue?.totalRevenueLkr ?? 0;
  const dailyTodayLkr = analytics?.dailyTodayLkr ?? 0;
  const weeklyTotalLkr = analytics?.weeklyTotalLkr ?? 0;
  const monthlyTotalLkr = analytics?.monthlyTotalLkr ?? 0;
  const proRevenueLkr = analytics?.proRevenueLkr ?? revenue?.proRevenueLkr ?? 0;
  const businessRevenueLkr = analytics?.businessRevenueLkr ?? revenue?.businessRevenueLkr ?? 0;

  const series: RevenueTimeBucket[] =
    timeframe === 'daily'
      ? analytics?.dailySeries || []
      : timeframe === 'weekly'
      ? analytics?.weeklySeries || []
      : analytics?.monthlySeries || [];

  const maxBucketLkr = Math.max(500, ...series.map((b) => b.totalLkr));
  const proSharePct =
    totalApprovedLkr > 0 ? Math.round((proRevenueLkr / totalApprovedLkr) * 100) : 0;
  const bizSharePct =
    totalApprovedLkr > 0 ? Math.max(0, 100 - proSharePct) : 0;

  // Strictly APPROVED requests only (never pending or rejected)
  const approvedPayments = (subOverview?.requests || []).filter(
    (r) =>
      r.status === 'APPROVED' &&
      (historyFilter === 'ALL' || r.packageId === historyFilter)
  );

  const activeHover = hoveredIdx !== null ? series[hoveredIdx] : null;

  return (
    <div className="space-y-6">
      {/* KPI Metrics Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
        <div className="rounded-2xl border border-cyan-500/30 bg-[#060C18] p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Total Approved Revenue</span>
            <TrendingUp className="w-4 h-4 text-[#00F0FF]" />
          </div>
          <div className="mt-2 text-2xl font-bold font-mono tabular-nums text-[#00F0FF]">
            LKR {totalApprovedLkr.toLocaleString()}
          </div>
          <div className="mt-1 text-[11px] text-slate-400 font-mono">
            {revenue?.approvedCount ?? 0} verified receipts · Pending/Rejected excluded
          </div>
        </div>

        <div className="rounded-2xl border border-white/10 bg-[#060C18] p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Daily Revenue (Today)</span>
            <Calendar className="w-4 h-4 text-emerald-400" />
          </div>
          <div className="mt-2 text-2xl font-bold font-mono tabular-nums text-emerald-400">
            LKR {dailyTodayLkr.toLocaleString()}
          </div>
          <div className="mt-1 text-[11px] text-slate-400 font-mono">
            Approved today ({new Date().toISOString().slice(0, 10)})
          </div>
        </div>

        <div className="rounded-2xl border border-white/10 bg-[#060C18] p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Weekly Revenue (7 Days)</span>
            <BarChart3 className="w-4 h-4 text-cyan-300" />
          </div>
          <div className="mt-2 text-2xl font-bold font-mono tabular-nums text-white">
            LKR {weeklyTotalLkr.toLocaleString()}
          </div>
          <div className="mt-1 text-[11px] text-slate-400 font-mono">Rolling 7-day approved sum</div>
        </div>

        <div className="rounded-2xl border border-purple-500/25 bg-[#060C18] p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Monthly Revenue</span>
            <Calendar className="w-4 h-4 text-purple-400" />
          </div>
          <div className="mt-2 text-2xl font-bold font-mono tabular-nums text-purple-300">
            LKR {monthlyTotalLkr.toLocaleString()}
          </div>
          <div className="mt-1 text-[11px] text-slate-400 font-mono">
            Current month ({new Date().toISOString().slice(0, 7)})
          </div>
        </div>

        <div className="rounded-2xl border border-cyan-500/20 bg-[#060C18] p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>PRO Tier Revenue</span>
            <Crown className="w-4 h-4 text-[#00F0FF]" />
          </div>
          <div className="mt-2 text-2xl font-bold font-mono tabular-nums text-cyan-300">
            LKR {proRevenueLkr.toLocaleString()}
          </div>
          <div className="mt-1 text-[11px] text-slate-400 font-mono">
            {proSharePct}% of approved total
          </div>
        </div>

        <div className="rounded-2xl border border-purple-500/25 bg-[#060C18] p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>BUSINESS Tier Revenue</span>
            <Building2 className="w-4 h-4 text-purple-400" />
          </div>
          <div className="mt-2 text-2xl font-bold font-mono tabular-nums text-purple-300">
            LKR {businessRevenueLkr.toLocaleString()}
          </div>
          <div className="mt-1 text-[11px] text-slate-400 font-mono">
            {bizSharePct}% of approved total
          </div>
        </div>
      </div>

      {/* Interactive Chart + Tier Split */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
        <div className="xl:col-span-8 rounded-2xl border border-cyan-500/20 bg-[#060C18] p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-semibold text-white">Approved Revenue Timeline</h3>
              <p className="text-xs text-slate-400">
                {activeHover
                  ? `${activeHover.label} (${activeHover.dateKey}): LKR ${activeHover.totalLkr.toLocaleString()} — PRO LKR ${activeHover.proLkr.toLocaleString()} / BUSINESS LKR ${activeHover.businessLkr.toLocaleString()} (${activeHover.count} tx)`
                  : 'Hover or tap any bar to inspect PRO vs BUSINESS approved totals'}
              </p>
            </div>
            <div className="inline-flex rounded-xl border border-white/10 bg-[#091224] p-1 gap-1 self-start">
              {(
                [
                  { id: 'daily', label: 'Daily (14D)' },
                  { id: 'weekly', label: 'Weekly (8W)' },
                  { id: 'monthly', label: 'Monthly (12M)' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    setTimeframe(tab.id);
                    setHoveredIdx(null);
                  }}
                  className={`px-3 py-1.5 rounded-lg text-xs font-mono font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                    timeframe === tab.id
                      ? 'bg-[#00F0FF] text-slate-950'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          <div className="h-60 pt-4 border-t border-white/5 flex items-end gap-2">
            {series.length === 0 ? (
              <div className="w-full h-full flex items-center justify-center text-xs text-slate-500 font-mono">
                No chart buckets available
              </div>
            ) : (
              series.map((bucket, idx) => {
                const totalHeightPct =
                  bucket.totalLkr > 0
                    ? Math.max(8, Math.round((bucket.totalLkr / maxBucketLkr) * 100))
                    : 3;
                const proPct =
                  bucket.totalLkr > 0
                    ? Math.round((bucket.proLkr / bucket.totalLkr) * 100)
                    : 0;
                const isActive = hoveredIdx === idx;

                return (
                  <button
                    key={`${timeframe}-${bucket.dateKey}`}
                    type="button"
                    onMouseEnter={() => setHoveredIdx(idx)}
                    onFocus={() => setHoveredIdx(idx)}
                    onClick={() => setHoveredIdx(idx)}
                    onMouseLeave={() => setHoveredIdx(null)}
                    className="flex-1 h-full flex flex-col items-center justify-end gap-2 group cursor-pointer focus:outline-none"
                  >
                    <div className="w-full flex-1 flex items-end justify-center">
                      <div
                        className={`w-full max-w-[34px] rounded-t-lg overflow-hidden relative transition-all ${
                          isActive
                            ? 'ring-2 ring-[#00F0FF] bg-purple-500'
                            : 'bg-purple-500/75 group-hover:bg-purple-400'
                        }`}
                        style={{
                          height: `${totalHeightPct}%`,
                          opacity: bucket.totalLkr > 0 ? 1 : 0.25,
                        }}
                      >
                        {bucket.totalLkr > 0 && (
                          <div
                            className="absolute bottom-0 left-0 right-0 bg-[#00F0FF]"
                            style={{ height: `${proPct}%` }}
                          />
                        )}
                      </div>
                    </div>
                    <span
                      className={`text-[10px] font-mono truncate max-w-full ${
                        isActive ? 'text-[#00F0FF] font-bold' : 'text-slate-400'
                      }`}
                    >
                      {bucket.label}
                    </span>
                  </button>
                );
              })
            )}
          </div>

          <div className="flex items-center justify-between text-[11px] font-mono text-slate-400 pt-2 border-t border-white/5">
            <div className="flex items-center gap-4">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-sm bg-[#00F0FF]" />
                <span>PRO Approved</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-sm bg-purple-500" />
                <span>BUSINESS Approved</span>
              </span>
            </div>
            <span>Scale max: LKR {maxBucketLkr.toLocaleString()}</span>
          </div>
        </div>

        {/* Revenue Split Ring SVG */}
        <div className="xl:col-span-4 rounded-2xl border border-purple-500/20 bg-[#060C18] p-5 flex flex-col justify-between space-y-4">
          <div>
            <h3 className="text-sm font-semibold text-white">Tier Revenue Split</h3>
            <p className="text-xs text-slate-400">Verified PRO vs BUSINESS contribution</p>
          </div>

          <div className="flex items-center justify-center py-2">
            <svg viewBox="0 0 140 140" className="w-40 h-40">
              <circle
                cx="70"
                cy="70"
                r="52"
                fill="none"
                stroke="rgba(255,255,255,0.08)"
                strokeWidth="16"
              />
              {totalApprovedLkr > 0 && (
                <>
                  <circle
                    cx="70"
                    cy="70"
                    r="52"
                    fill="none"
                    stroke="#A855F7"
                    strokeWidth="16"
                    strokeDasharray={`${(bizSharePct / 100) * 326.7} 326.7`}
                    transform="rotate(-90 70 70)"
                  />
                  <circle
                    cx="70"
                    cy="70"
                    r="52"
                    fill="none"
                    stroke="#00F0FF"
                    strokeWidth="16"
                    strokeDasharray={`${(proSharePct / 100) * 326.7} 326.7`}
                    strokeDashoffset={`${-((bizSharePct / 100) * 326.7)}`}
                    transform="rotate(-90 70 70)"
                  />
                </>
              )}
              <text
                x="70"
                y="66"
                textAnchor="middle"
                className="fill-slate-400 text-[10px] font-mono"
              >
                APPROVED
              </text>
              <text
                x="70"
                y="84"
                textAnchor="middle"
                className="fill-white text-[13px] font-bold font-mono"
              >
                {revenue?.approvedCount ?? 0} TX
              </text>
            </svg>
          </div>

          <div className="space-y-2 text-xs font-mono">
            <div className="flex items-center justify-between rounded-xl bg-[#091224] border border-cyan-500/20 px-3 py-2">
              <span className="text-cyan-300">PRO ({proSharePct}%)</span>
              <span className="text-white font-bold tabular-nums">
                LKR {proRevenueLkr.toLocaleString()}
              </span>
            </div>
            <div className="flex items-center justify-between rounded-xl bg-[#091224] border border-purple-500/20 px-3 py-2">
              <span className="text-purple-300">BUSINESS ({bizSharePct}%)</span>
              <span className="text-white font-bold tabular-nums">
                LKR {businessRevenueLkr.toLocaleString()}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Verified Approved Payment History Ledger */}
      <div className="rounded-2xl border border-white/10 bg-[#060C18] overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold text-white flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-400" />
              <span>Approved Payment Revenue Ledger</span>
            </h3>
            <p className="text-xs text-slate-400">
              Only admin-verified APPROVED payments are counted in revenue metrics
            </p>
          </div>
          <div className="flex items-center gap-1.5">
            {(['ALL', 'pro', 'business'] as const).map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => setHistoryFilter(f)}
                className={`px-3 py-1.5 rounded-lg text-xs font-mono font-semibold uppercase cursor-pointer ${
                  historyFilter === f
                    ? 'bg-cyan-500 text-slate-950'
                    : 'bg-[#0A1324] text-slate-400 border border-white/10'
                }`}
              >
                {f}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#091224] text-slate-400 font-mono border-b border-white/10">
              <tr>
                <th className="p-3.5">Order Ref</th>
                <th className="p-3.5">Customer</th>
                <th className="p-3.5">Package</th>
                <th className="p-3.5">Tx Reference</th>
                <th className="p-3.5">Amount</th>
                <th className="p-3.5">Approved By</th>
                <th className="p-3.5 text-right">Receipt</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5 text-slate-300">
              {approvedPayments.length === 0 ? (
                <tr>
                  <td colSpan={7} className="p-8 text-center text-slate-500 font-mono">
                    No approved subscription payments found for this filter.
                  </td>
                </tr>
              ) : (
                approvedPayments.map((r) => (
                  <tr key={r.id} className="hover:bg-[#0A1428] transition-colors">
                    <td className="p-3.5 font-mono font-semibold text-white whitespace-nowrap">
                      {r.orderRef}
                    </td>
                    <td className="p-3.5">
                      <div className="text-white font-medium">{r.customerName}</div>
                      <div className="text-[11px] font-mono text-slate-400">{r.customerEmail}</div>
                    </td>
                    <td className="p-3.5 font-mono uppercase">
                      <span
                        className={
                          r.packageId === 'business' ? 'text-purple-300 font-bold' : 'text-cyan-300 font-bold'
                        }
                      >
                        {r.packageName || r.packageId.toUpperCase()}
                      </span>
                    </td>
                    <td className="p-3.5 font-mono text-slate-300">{r.transactionReference}</td>
                    <td className="p-3.5 font-mono font-bold text-emerald-400 tabular-nums whitespace-nowrap">
                      LKR {r.expectedAmountLkr.toLocaleString()}
                    </td>
                    <td className="p-3.5 font-mono text-[11px] text-slate-400">
                      <div>{r.reviewedBy || 'Admin'}</div>
                      <div>{r.reviewedAt ? new Date(r.reviewedAt).toLocaleString() : '—'}</div>
                    </td>
                    <td className="p-3.5 text-right">
                      <button
                        type="button"
                        onClick={() => onViewReceipt(r)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-cyan-500/35 bg-cyan-500/10 hover:bg-cyan-500/20 text-cyan-300 font-mono text-[11px] cursor-pointer"
                      >
                        <Eye className="w-3 h-3" />
                        <span>View</span>
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
