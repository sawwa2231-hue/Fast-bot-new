import React, { useState } from 'react';
import {
  Check,
  CreditCard,
  ExternalLink,
  Eye,
  FileCheck2,
  RefreshCw,
  Search,
  ShoppingBag,
  X,
} from 'lucide-react';
import { ManualPaymentRequestItem, PurchaseRequest } from '../../types';

interface AdminPaymentsViewProps {
  requests: ManualPaymentRequestItem[];
  legacyPurchases: PurchaseRequest[];
  reviewingSubId: string | null;
  fulfillingId: string | null;
  onApprovePayment: (req: ManualPaymentRequestItem) => Promise<void>;
  onRejectPayment: (req: ManualPaymentRequestItem, reason: string) => Promise<void>;
  onViewReceipt: (req: ManualPaymentRequestItem) => void;
  onFulfillLegacy: (req: PurchaseRequest, action: 'APPROVE' | 'REJECT') => Promise<void>;
}

export const AdminPaymentsView: React.FC<AdminPaymentsViewProps> = ({
  requests,
  legacyPurchases,
  reviewingSubId,
  fulfillingId,
  onApprovePayment,
  onRejectPayment,
  onViewReceipt,
  onFulfillLegacy,
}) => {
  const [section, setSection] = useState<'subscriptions' | 'legacy'>('subscriptions');
  const [category, setCategory] = useState<'ALL' | 'PENDING' | 'APPROVED' | 'REJECTED'>('PENDING');
  const [legacyStatusFilter, setLegacyStatusFilter] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [rejectModalReq, setRejectModalReq] = useState<ManualPaymentRequestItem | null>(null);
  const [rejectReason, setRejectReason] = useState('');

  const allCount = requests.length;
  const pendingCount = requests.filter((r) => r.status === 'PENDING').length;
  const approvedCount = requests.filter((r) => r.status === 'APPROVED').length;
  const rejectedCount = requests.filter((r) => r.status === 'REJECTED').length;

  const q = searchQuery.trim().toLowerCase();
  const filteredSubRequests = requests.filter((r) => {
    if (category !== 'ALL' && r.status !== category) return false;
    if (!q) return true;
    return (
      r.customerEmail.toLowerCase().includes(q) ||
      r.customerName.toLowerCase().includes(q) ||
      r.orderRef.toLowerCase().includes(q) ||
      r.transactionReference.toLowerCase().includes(q) ||
      r.packageId.toLowerCase().includes(q)
    );
  });

  const filteredLegacy = legacyPurchases.filter((p) => {
    if (legacyStatusFilter !== 'ALL' && p.status !== legacyStatusFilter) return false;
    if (!q) return true;
    return (
      (p.customerEmail || '').toLowerCase().includes(q) ||
      (p.customerName || '').toLowerCase().includes(q) ||
      (p.referenceId || '').toLowerCase().includes(q) ||
      (p.itemName || '').toLowerCase().includes(q)
    );
  });

  const handleConfirmReject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rejectModalReq) return;
    await onRejectPayment(
      rejectModalReq,
      rejectReason.trim() || 'Receipt could not be verified. Check bank transfer reference and resubmit.'
    );
    setRejectModalReq(null);
    setRejectReason('');
  };

  return (
    <div className="space-y-5">
      {/* Header Switch: Bank Transfer Payments vs Legacy Coin/Order Queue */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="inline-flex rounded-xl border border-white/10 bg-[#060C18] p-1 gap-1 self-start">
          <button
            type="button"
            onClick={() => setSection('subscriptions')}
            className={`px-3.5 py-2 rounded-lg text-xs font-semibold inline-flex items-center gap-2 cursor-pointer ${
              section === 'subscriptions'
                ? 'bg-gradient-to-r from-[#00F0FF] to-[#A855F7] text-slate-950 font-bold'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <CreditCard className="w-3.5 h-3.5" />
            <span>Subscription Bank Transfers ({pendingCount} Pending)</span>
          </button>
          <button
            type="button"
            onClick={() => setSection('legacy')}
            className={`px-3.5 py-2 rounded-lg text-xs font-semibold inline-flex items-center gap-2 cursor-pointer ${
              section === 'legacy'
                ? 'bg-[#00F0FF] text-slate-950 font-bold'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <ShoppingBag className="w-3.5 h-3.5" />
            <span>
              Coin &amp; Store Orders ({legacyPurchases.filter((p) => p.status === 'PENDING').length})
            </span>
          </button>
        </div>

        <div className="flex items-center gap-2 bg-[#060C18] border border-white/10 rounded-xl px-3.5 py-2 text-xs min-w-[240px]">
          <Search className="w-4 h-4 text-cyan-400 shrink-0" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search email, order ref, Tx ID..."
            className="bg-transparent flex-1 text-white placeholder-slate-500 focus:outline-none font-mono"
          />
        </div>
      </div>

      {section === 'subscriptions' && (
        <>
          {/* Category Tabs */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            {(
              [
                { id: 'ALL', label: 'All Payments', count: allCount, color: 'text-white' },
                { id: 'PENDING', label: 'Pending Payments', count: pendingCount, color: 'text-amber-300' },
                { id: 'APPROVED', label: 'Approved Payments', count: approvedCount, color: 'text-emerald-400' },
                { id: 'REJECTED', label: 'Rejected Payments', count: rejectedCount, color: 'text-rose-400' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setCategory(tab.id)}
                className={`rounded-2xl border p-3.5 text-left transition-all cursor-pointer ${
                  category === tab.id
                    ? 'border-[#00F0FF] bg-[#081529]'
                    : 'border-white/10 bg-[#060C18] hover:border-white/25'
                }`}
              >
                <div className="text-xs text-slate-400">{tab.label}</div>
                <div className={`mt-1 text-xl font-bold font-mono tabular-nums ${tab.color}`}>
                  {tab.count}
                </div>
              </button>
            ))}
          </div>

          {/* Requests List */}
          {filteredSubRequests.length === 0 ? (
            <div className="rounded-2xl border border-white/10 bg-[#060C18] p-12 text-center space-y-2">
              <FileCheck2 className="w-8 h-8 text-slate-500 mx-auto" />
              <p className="text-sm font-semibold text-white">No payment requests in {category}</p>
              <p className="text-xs text-slate-400 font-mono">
                All submitted bank transfer receipts appear here for server-verified review.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {filteredSubRequests.map((req) => (
                <div
                  key={req.id}
                  className={`rounded-2xl border bg-[#060C18] p-4 sm:p-5 space-y-4 ${
                    req.status === 'PENDING'
                      ? 'border-amber-400/45'
                      : req.status === 'APPROVED'
                      ? 'border-emerald-500/30'
                      : 'border-white/10'
                  }`}
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-white/10 pb-3">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-bold font-mono text-white">{req.orderRef}</span>
                        <span className="text-xs font-mono text-cyan-300 font-bold uppercase">
                          · {req.packageName || req.packageId.toUpperCase()} ({req.durationDays || 30}d)
                        </span>
                        <span
                          className={`text-xs font-mono font-bold ${
                            req.status === 'PENDING'
                              ? 'text-amber-300'
                              : req.status === 'APPROVED'
                              ? 'text-emerald-400'
                              : 'text-rose-400'
                          }`}
                        >
                          · {req.status}
                        </span>
                      </div>
                      <div className="text-xs text-slate-300">
                        <span className="font-semibold text-white">{req.customerName}</span>{' '}
                        <span className="font-mono text-slate-400">({req.customerEmail})</span>
                      </div>
                    </div>

                    <div className="sm:text-right">
                      <div className="text-xl font-bold font-mono tabular-nums text-[#00F0FF]">
                        LKR {req.expectedAmountLkr.toLocaleString()}
                      </div>
                      <div className="text-[11px] font-mono text-slate-400">
                        Submitted: {new Date(req.submittedAt).toLocaleString()}
                      </div>
                    </div>
                  </div>

                  {/* Metadata Grid */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs font-mono">
                    <div className="rounded-xl bg-[#091224] border border-white/5 p-3">
                      <div className="text-[10px] text-slate-500">TRANSACTION ID</div>
                      <div className="text-white font-semibold mt-0.5 break-all">
                        {req.transactionReference}
                      </div>
                    </div>
                    <div className="rounded-xl bg-[#091224] border border-white/5 p-3">
                      <div className="text-[10px] text-slate-500">TRANSFER DATE</div>
                      <div className="text-slate-200 mt-0.5">{req.paymentDate}</div>
                    </div>
                    <div className="rounded-xl bg-[#091224] border border-white/5 p-3">
                      <div className="text-[10px] text-slate-500">REVIEW / EXPIRY</div>
                      <div className="text-slate-200 mt-0.5 truncate">
                        {req.status === 'APPROVED' && req.activatedUntil
                          ? `Active until ${new Date(req.activatedUntil).toLocaleDateString()}`
                          : req.reviewedBy
                          ? `${req.status} by ${req.reviewedBy}`
                          : 'Awaiting Verification'}
                      </div>
                    </div>
                  </div>

                  {req.notes && (
                    <div className="text-xs text-slate-300 bg-[#091224] border border-white/5 rounded-xl px-3 py-2">
                      <span className="text-slate-500 font-mono">Customer Note: </span>
                      {req.notes}
                    </div>
                  )}

                  {req.status === 'REJECTED' && req.rejectionReason && (
                    <div className="text-xs text-rose-300 bg-rose-950/25 border border-rose-500/30 rounded-xl px-3 py-2">
                      <span className="font-semibold">Rejection Reason: </span>
                      {req.rejectionReason}
                    </div>
                  )}

                  {/* Action Buttons */}
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => onViewReceipt(req)}
                      className="px-3.5 py-2 rounded-xl border border-cyan-500/40 bg-cyan-500/10 hover:bg-cyan-500/20 text-cyan-300 text-xs font-mono font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      <span>VIEW RECEIPT</span>
                    </button>

                    {req.status === 'PENDING' && (
                      <>
                        <button
                          type="button"
                          disabled={reviewingSubId === req.id}
                          onClick={() => void onApprovePayment(req)}
                          className="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                        >
                          <Check className="w-3.5 h-3.5" />
                          <span>
                            {reviewingSubId === req.id ? 'VERIFYING...' : 'APPROVE PAYMENT'}
                          </span>
                        </button>
                        <button
                          type="button"
                          disabled={reviewingSubId === req.id}
                          onClick={() => {
                            setRejectModalReq(req);
                            setRejectReason('');
                          }}
                          className="px-4 py-2 rounded-xl border border-rose-500/40 bg-rose-500/15 hover:bg-rose-500/25 text-rose-300 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                        >
                          <X className="w-3.5 h-3.5" />
                          <span>REJECT PAYMENT</span>
                        </button>
                      </>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </>
      )}

      {/* Legacy Purchase Requests Tab */}
      {section === 'legacy' && (
        <div className="space-y-4">
          <div className="flex items-center gap-2 overflow-x-auto pb-1">
            {(['ALL', 'PENDING', 'FULFILLED', 'REJECTED'] as const).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setLegacyStatusFilter(st)}
                className={`px-3 py-1.5 rounded-xl text-xs font-mono font-bold cursor-pointer ${
                  legacyStatusFilter === st
                    ? 'bg-[#00F0FF] text-slate-950'
                    : 'bg-[#060C18] text-slate-400 border border-white/10'
                }`}
              >
                {st}
              </button>
            ))}
          </div>

          {filteredLegacy.length === 0 ? (
            <div className="rounded-2xl border border-white/10 bg-[#060C18] p-10 text-center text-xs text-slate-500 font-mono">
              No coin or store orders found in "{legacyStatusFilter}".
            </div>
          ) : (
            <div className="space-y-3">
              {filteredLegacy.map((req) => (
                <div
                  key={req.id}
                  className="rounded-2xl border border-white/10 bg-[#060C18] p-4 sm:p-5 space-y-3"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-white/10 pb-3">
                    <div>
                      <div className="text-sm font-bold text-white">
                        {req.itemName}{' '}
                        <span
                          className={`text-xs font-mono ml-1 ${
                            req.status === 'PENDING'
                              ? 'text-amber-300'
                              : req.status === 'FULFILLED'
                              ? 'text-emerald-400'
                              : 'text-rose-400'
                          }`}
                        >
                          · {req.status}
                        </span>
                      </div>
                      <div className="text-xs font-mono text-slate-400">
                        Ref: {req.referenceId} · {req.customerName} ({req.customerEmail})
                      </div>
                    </div>
                    <div className="sm:text-right">
                      <div className="text-lg font-bold font-mono text-amber-300">
                        {req.priceFormatted}
                      </div>
                      <div className="text-[11px] font-mono text-slate-400">
                        {new Date(req.createdAt).toLocaleString()}
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <a
                      href={`https://wa.me/?text=${encodeURIComponent(`Hi ${req.customerName}, YASHI HALLS admin regarding order ${req.referenceId}`)}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-xs font-mono text-cyan-400 hover:underline inline-flex items-center gap-1"
                    >
                      <span>WhatsApp Customer</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>

                    {req.status === 'PENDING' && (
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          disabled={fulfillingId === req.id}
                          onClick={() => void onFulfillLegacy(req, 'APPROVE')}
                          className="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                        >
                          {fulfillingId === req.id ? (
                            <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <Check className="w-3.5 h-3.5" />
                          )}
                          <span>Approve &amp; Fulfill</span>
                        </button>
                        <button
                          type="button"
                          disabled={fulfillingId === req.id}
                          onClick={() => void onFulfillLegacy(req, 'REJECT')}
                          className="px-4 py-2 rounded-xl border border-rose-500/40 bg-rose-500/15 text-rose-300 font-bold text-xs cursor-pointer disabled:opacity-50"
                        >
                          Reject
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Reject Reason Modal */}
      {rejectModalReq && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-sm">
          <form
            onSubmit={handleConfirmReject}
            className="w-full max-w-md rounded-2xl border border-rose-500/40 bg-[#060C18] p-5 space-y-4"
          >
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <div>
                <h4 className="text-sm font-bold text-white">
                  Reject Payment · {rejectModalReq.orderRef}
                </h4>
                <p className="text-xs font-mono text-slate-400">
                  {rejectModalReq.customerEmail} · LKR{' '}
                  {rejectModalReq.expectedAmountLkr.toLocaleString()}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setRejectModalReq(null)}
                className="p-1 text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-300">
                Rejection Reason (Saved in Database &amp; Shown to Customer)
              </label>
              <textarea
                rows={3}
                value={rejectReason}
                onChange={(e) => setRejectReason(e.target.value)}
                placeholder="e.g. Receipt amount does not match or bank transaction reference invalid."
                className="w-full rounded-xl bg-[#091224] border border-white/10 px-3 py-2.5 text-xs text-white focus:outline-none focus:border-rose-400"
                required
              />
            </div>

            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setRejectModalReq(null)}
                className="px-4 py-2 rounded-xl bg-white/10 text-slate-300 text-xs font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={reviewingSubId === rejectModalReq.id}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold cursor-pointer"
              >
                {reviewingSubId === rejectModalReq.id ? 'Rejecting...' : 'Confirm Reject Payment'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
