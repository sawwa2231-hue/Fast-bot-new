import React, { useState } from 'react';
import {
  Coins,
  CreditCard,
  Eye,
  Mail,
  Search,
  Trash2,
  UserCheck,
  UserX,
  Users,
  X,
} from 'lucide-react';
import {
  AdminCustomer,
  ManualPaymentRequestItem,
  PurchaseRequest,
  SubscriptionSummary,
} from '../../types';
import { withAuthHeaders } from '../../utils/authHeaders';
import { auth, db, doc, updateDoc, handleFirestoreError, OperationType } from '../../firebase';
import { soundFX } from '../../utils/sound';

interface AdminUsersViewProps {
  customers: AdminCustomer[];
  subscriptions: SubscriptionSummary[];
  paymentRequests: ManualPaymentRequestItem[];
  purchaseRequests: PurchaseRequest[];
  onToggleSuspend: (cust: AdminCustomer) => Promise<void>;
  onDeleteCustomer: (cust: AdminCustomer) => Promise<void>;
  onOpenCoinsModal: (cust: AdminCustomer) => void;
  onViewReceipt: (req: ManualPaymentRequestItem) => void;
  onRefreshAll: () => Promise<void>;
  addToast: (msg: string, type?: 'success' | 'info' | 'error') => void;
}

export const AdminUsersView: React.FC<AdminUsersViewProps> = ({
  customers,
  subscriptions,
  paymentRequests,
  purchaseRequests,
  onToggleSuspend,
  onDeleteCustomer,
  onOpenCoinsModal,
  onViewReceipt,
  onRefreshAll,
  addToast,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [planFilter, setPlanFilter] = useState<'ALL' | 'mini' | 'pro' | 'business'>('ALL');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'ACTIVE' | 'BLOCKED'>('ALL');
  const [selectedUser, setSelectedUser] = useState<AdminCustomer | null>(null);
  const [noteInput, setNoteInput] = useState('');
  const [savingNote, setSavingNote] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const findSubForUser = (cust: AdminCustomer): SubscriptionSummary | undefined => {
    const cleanEmail = (cust.email || '').trim().toLowerCase();
    return subscriptions.find(
      (s) => s.userId === cust.id || (cleanEmail && s.email.toLowerCase() === cleanEmail)
    );
  };

  const q = searchQuery.trim().toLowerCase();
  const filteredUsers = customers.filter((c) => {
    if (planFilter !== 'ALL' && c.plan !== planFilter) return false;
    if (statusFilter === 'ACTIVE' && c.isSuspended) return false;
    if (statusFilter === 'BLOCKED' && !c.isSuspended) return false;
    if (!q) return true;
    return (
      (c.email || '').toLowerCase().includes(q) ||
      (c.username || '').toLowerCase().includes(q) ||
      (c.id || '').toLowerCase().includes(q)
    );
  });

  const openUserModal = (cust: AdminCustomer) => {
    soundFX.playClick();
    setSelectedUser(cust);
    setNoteInput(cust.adminNote || '');
  };

  const handleSaveAdminNote = async () => {
    if (!selectedUser) return;
    soundFX.playClick();
    setSavingNote(true);
    try {
      const res = await fetch('/api/admin/customers/note', {
        method: 'POST',
        headers: withAuthHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({ customerId: selectedUser.id, note: noteInput }),
      });
      const data = await res.json();
      if (data.success) {
        if (auth.currentUser?.emailVerified && selectedUser.id && selectedUser.id.length > 5) {
          try {
            await updateDoc(doc(db, 'users', selectedUser.id), { adminNote: noteInput });
          } catch (fErr) {
            handleFirestoreError(fErr, OperationType.UPDATE, `users/${selectedUser.id}`, true);
          }
        }
        addToast('Customer note updated', 'success');
        setSelectedUser({ ...selectedUser, adminNote: noteInput });
        await onRefreshAll();
      } else {
        addToast(data.message || 'Failed to update note', 'error');
      }
    } catch {
      addToast('Failed to save customer note', 'error');
    } finally {
      setSavingNote(false);
    }
  };

  const getUserPaymentHistory = (cust: AdminCustomer) => {
    const cleanEmail = (cust.email || '').trim().toLowerCase();
    const subHistory = paymentRequests.filter(
      (r) => r.userId === cust.id || (cleanEmail && r.customerEmail.toLowerCase() === cleanEmail)
    );
    const legacyHistory = purchaseRequests.filter(
      (p) =>
        p.customerId === cust.id ||
        (cleanEmail && (p.customerEmail || '').toLowerCase() === cleanEmail)
    );
    return { subHistory, legacyHistory };
  };

  return (
    <div className="space-y-5">
      {/* Top Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="rounded-2xl border border-cyan-500/25 bg-[#060C18] p-4">
          <div className="text-xs text-slate-400">Total Registered Users</div>
          <div className="mt-1 text-2xl font-bold font-mono tabular-nums text-[#00F0FF]">
            {customers.length}
          </div>
        </div>
        <div className="rounded-2xl border border-white/10 bg-[#060C18] p-4">
          <div className="text-xs text-slate-400">Active Accounts</div>
          <div className="mt-1 text-2xl font-bold font-mono tabular-nums text-emerald-400">
            {customers.filter((c) => !c.isSuspended).length}
          </div>
        </div>
        <div className="rounded-2xl border border-white/10 bg-[#060C18] p-4">
          <div className="text-xs text-slate-400">Blocked / Suspended</div>
          <div className="mt-1 text-2xl font-bold font-mono tabular-nums text-rose-400">
            {customers.filter((c) => c.isSuspended).length}
          </div>
        </div>
        <div className="rounded-2xl border border-purple-500/25 bg-[#060C18] p-4">
          <div className="text-xs text-slate-400">Paid Plan Accounts</div>
          <div className="mt-1 text-2xl font-bold font-mono tabular-nums text-purple-300">
            {customers.filter((c) => c.plan === 'pro' || c.plan === 'business').length}
          </div>
        </div>
      </div>

      {/* Search & Filters */}
      <div className="rounded-2xl border border-white/10 bg-[#060C18] p-4 flex flex-col lg:flex-row lg:items-center gap-3">
        <div className="flex-1 flex items-center gap-2.5 bg-[#091224] border border-white/10 rounded-xl px-3.5 py-2.5 text-xs">
          <Search className="w-4 h-4 text-cyan-400 shrink-0" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search users by email, username, or user ID..."
            className="bg-transparent flex-1 text-white placeholder-slate-500 focus:outline-none font-mono"
          />
        </div>
        <div className="flex flex-wrap items-center gap-2 text-xs font-mono">
          {(['ALL', 'mini', 'pro', 'business'] as const).map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => setPlanFilter(p)}
              className={`px-3 py-2 rounded-xl uppercase cursor-pointer ${
                planFilter === p
                  ? 'bg-[#00F0FF] text-slate-950 font-bold'
                  : 'bg-[#091224] text-slate-400 border border-white/10 hover:text-white'
              }`}
            >
              {p}
            </button>
          ))}
          {(['ALL', 'ACTIVE', 'BLOCKED'] as const).map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`px-3 py-2 rounded-xl cursor-pointer ${
                statusFilter === st
                  ? 'bg-purple-500 text-white font-bold'
                  : 'bg-[#091224] text-slate-400 border border-white/10 hover:text-white'
              }`}
            >
              {st}
            </button>
          ))}
        </div>
      </div>

      {/* Users Table */}
      <div className="rounded-2xl border border-white/10 bg-[#060C18] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#091224] text-slate-400 font-mono border-b border-white/10">
              <tr>
                <th className="p-3.5">User Account</th>
                <th className="p-3.5">User ID</th>
                <th className="p-3.5">Subscription</th>
                <th className="p-3.5">Status</th>
                <th className="p-3.5">Registered</th>
                <th className="p-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5 text-slate-300">
              {filteredUsers.length === 0 ? (
                <tr>
                  <td colSpan={6} className="p-10 text-center text-slate-500 font-mono">
                    No registered users match this search filter.
                  </td>
                </tr>
              ) : (
                filteredUsers.map((c, idx) => {
                  const sub = findSubForUser(c);
                  const activePlan = sub?.plan || c.plan || 'mini';
                  return (
                    <tr key={`${c.id}-${idx}`} className="hover:bg-[#0A1428] transition-colors">
                      <td className="p-3.5">
                        <div className="font-semibold text-white">{c.username || 'User'}</div>
                        <div className="text-[11px] font-mono text-slate-400">{c.email}</div>
                        {c.adminNote && (
                          <div className="text-[10px] text-amber-300 mt-0.5 truncate max-w-[220px]">
                            Note: {c.adminNote}
                          </div>
                        )}
                      </td>
                      <td className="p-3.5 font-mono text-[11px] text-slate-400 max-w-[140px] truncate">
                        {c.id}
                      </td>
                      <td className="p-3.5 font-mono">
                        <span
                          className={`font-bold uppercase ${
                            activePlan === 'business'
                              ? 'text-purple-300'
                              : activePlan === 'pro'
                              ? 'text-[#00F0FF]'
                              : 'text-slate-300'
                          }`}
                        >
                          {activePlan}
                        </span>
                        <div className="text-[10px] text-slate-400">
                          {c.coins} coins
                          {sub?.expiresAt ? ` · Exp ${new Date(sub.expiresAt).toLocaleDateString()}` : ''}
                        </div>
                      </td>
                      <td className="p-3.5 font-mono">
                        <span
                          className={`font-bold ${
                            c.isSuspended ? 'text-rose-400' : 'text-emerald-400'
                          }`}
                        >
                          {c.isSuspended ? 'BLOCKED' : 'ACTIVE'}
                        </span>
                      </td>
                      <td className="p-3.5 font-mono text-[11px] text-slate-400 whitespace-nowrap">
                        {new Date(c.createdAt).toLocaleDateString()}
                      </td>
                      <td className="p-3.5 text-right space-x-1.5 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => openUserModal(c)}
                          className="px-2.5 py-1.5 rounded-lg border border-cyan-500/35 bg-cyan-500/10 hover:bg-cyan-500/20 text-cyan-300 font-mono text-[11px] inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Eye className="w-3 h-3" />
                          <span>Details</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onOpenCoinsModal(c)}
                          className="px-2.5 py-1.5 rounded-lg border border-amber-500/35 bg-amber-500/10 hover:bg-amber-500/20 text-amber-300 font-mono text-[11px] cursor-pointer"
                          title="Adjust Coins"
                        >
                          Coins
                        </button>
                        <button
                          type="button"
                          onClick={() => void onToggleSuspend(c)}
                          className={`px-2.5 py-1.5 rounded-lg border font-mono text-[11px] inline-flex items-center gap-1 cursor-pointer ${
                            c.isSuspended
                              ? 'border-emerald-500/35 bg-emerald-500/15 text-emerald-300 hover:bg-emerald-500/25'
                              : 'border-rose-500/35 bg-rose-500/15 text-rose-300 hover:bg-rose-500/25'
                          }`}
                        >
                          {c.isSuspended ? (
                            <>
                              <UserCheck className="w-3 h-3" />
                              <span>Unblock</span>
                            </>
                          ) : (
                            <>
                              <UserX className="w-3 h-3" />
                              <span>Block</span>
                            </>
                          )}
                        </button>
                        {confirmDeleteId === c.id ? (
                          <button
                            type="button"
                            onClick={async () => {
                              setConfirmDeleteId(null);
                              await onDeleteCustomer(c);
                            }}
                            className="px-2.5 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white font-mono text-[11px] font-bold cursor-pointer"
                          >
                            Confirm
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(c.id)}
                            className="p-1.5 rounded-lg border border-white/10 hover:border-rose-500/40 text-slate-400 hover:text-rose-400 cursor-pointer"
                            title="Delete Account"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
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

      {/* User Details & Payment History Modal */}
      {selectedUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-sm">
          <div className="w-full max-w-2xl rounded-2xl border border-cyan-500/35 bg-[#060C18] p-5 sm:p-6 space-y-5 max-h-[90vh] overflow-y-auto">
            {(() => {
              const sub = findSubForUser(selectedUser);
              const { subHistory, legacyHistory } = getUserPaymentHistory(selectedUser);
              return (
                <>
                  <div className="flex items-start justify-between gap-3 border-b border-white/10 pb-3">
                    <div>
                      <h3 className="text-base font-bold text-white flex items-center gap-2">
                        <Users className="w-5 h-5 text-[#00F0FF]" />
                        <span>{selectedUser.username}</span>
                      </h3>
                      <p className="text-xs font-mono text-slate-400 flex items-center gap-1.5 mt-0.5">
                        <Mail className="w-3.5 h-3.5" />
                        <span>{selectedUser.email}</span>
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setSelectedUser(null)}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 cursor-pointer"
                    >
                      <X className="w-5 h-5" />
                    </button>
                  </div>

                  {/* Account Summary Grid */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs font-mono">
                    <div className="rounded-xl bg-[#091224] border border-white/10 p-3">
                      <div className="text-[10px] text-slate-400">PLAN TIER</div>
                      <div className="text-sm font-bold text-[#00F0FF] uppercase mt-0.5">
                        {sub?.plan || selectedUser.plan}
                      </div>
                    </div>
                    <div className="rounded-xl bg-[#091224] border border-white/10 p-3">
                      <div className="text-[10px] text-slate-400">STATUS</div>
                      <div
                        className={`text-sm font-bold mt-0.5 ${
                          selectedUser.isSuspended ? 'text-rose-400' : 'text-emerald-400'
                        }`}
                      >
                        {selectedUser.isSuspended ? 'BLOCKED' : 'ACTIVE'}
                      </div>
                    </div>
                    <div className="rounded-xl bg-[#091224] border border-white/10 p-3">
                      <div className="text-[10px] text-slate-400">COINS</div>
                      <div className="text-sm font-bold text-amber-300 tabular-nums mt-0.5">
                        {selectedUser.coins}
                      </div>
                    </div>
                    <div className="rounded-xl bg-[#091224] border border-white/10 p-3">
                      <div className="text-[10px] text-slate-400">REGISTERED</div>
                      <div className="text-xs font-semibold text-white mt-0.5">
                        {new Date(selectedUser.createdAt).toLocaleDateString()}
                      </div>
                    </div>
                  </div>

                  <div className="rounded-xl bg-[#091224] border border-white/10 p-3 text-xs font-mono text-slate-300 space-y-1">
                    <div>
                      <span className="text-slate-500">User ID: </span>
                      <span className="text-white break-all">{selectedUser.id}</span>
                    </div>
                    <div>
                      <span className="text-slate-500">Subscription Status: </span>
                      <span>
                        {sub?.status || 'FREE'}
                        {sub?.expiresAt
                          ? ` · Expires ${new Date(sub.expiresAt).toLocaleString()} (${sub.daysRemaining}d left)`
                          : ''}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-500">Last Active: </span>
                      <span>{new Date(selectedUser.lastActive).toLocaleString()}</span>
                    </div>
                  </div>

                  {/* Admin Note Editor */}
                  <div className="space-y-2">
                    <label className="text-xs font-semibold text-slate-300 block">
                      Internal Admin Note
                    </label>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={noteInput}
                        onChange={(e) => setNoteInput(e.target.value)}
                        placeholder="Add verification or support note for this customer..."
                        className="flex-1 bg-[#091224] border border-white/10 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-cyan-400"
                      />
                      <button
                        type="button"
                        disabled={savingNote}
                        onClick={handleSaveAdminNote}
                        className="px-4 py-2 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold text-xs cursor-pointer"
                      >
                        {savingNote ? 'Saving...' : 'Save Note'}
                      </button>
                    </div>
                  </div>

                  {/* User Payment History */}
                  <div className="space-y-2.5 border-t border-white/10 pt-4">
                    <h4 className="text-xs font-semibold text-white flex items-center gap-2">
                      <CreditCard className="w-4 h-4 text-purple-400" />
                      <span>
                        User Payment History ({subHistory.length + legacyHistory.length})
                      </span>
                    </h4>
                    {subHistory.length === 0 && legacyHistory.length === 0 ? (
                      <div className="rounded-xl border border-white/5 bg-[#091224] p-4 text-center text-xs text-slate-500 font-mono">
                        No payment submissions recorded for this user.
                      </div>
                    ) : (
                      <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                        {subHistory.map((r) => (
                          <div
                            key={r.id}
                            className="rounded-xl border border-white/10 bg-[#091224] p-3 flex items-center justify-between gap-3 text-xs"
                          >
                            <div className="min-w-0">
                              <div className="font-mono font-bold text-white">
                                {r.orderRef} · {r.packageId.toUpperCase()} ·{' '}
                                <span
                                  className={
                                    r.status === 'APPROVED'
                                      ? 'text-emerald-400'
                                      : r.status === 'REJECTED'
                                      ? 'text-rose-400'
                                      : 'text-amber-300'
                                  }
                                >
                                  {r.status}
                                </span>
                              </div>
                              <div className="text-[11px] font-mono text-slate-400 truncate">
                                Ref: {r.transactionReference} · {new Date(r.submittedAt).toLocaleDateString()}
                              </div>
                            </div>
                            <div className="flex items-center gap-2 shrink-0">
                              <span className="font-mono font-bold text-cyan-300 tabular-nums">
                                LKR {r.expectedAmountLkr.toLocaleString()}
                              </span>
                              <button
                                type="button"
                                onClick={() => onViewReceipt(r)}
                                className="px-2 py-1 rounded-lg border border-cyan-500/35 bg-cyan-500/10 text-cyan-300 text-[11px] font-mono cursor-pointer"
                              >
                                Receipt
                              </button>
                            </div>
                          </div>
                        ))}
                        {legacyHistory.map((p) => (
                          <div
                            key={p.id}
                            className="rounded-xl border border-white/10 bg-[#091224] p-3 flex items-center justify-between gap-3 text-xs"
                          >
                            <div className="min-w-0">
                              <div className="font-mono font-bold text-white">
                                {p.itemName} · {p.status}
                              </div>
                              <div className="text-[11px] font-mono text-slate-400">
                                {p.referenceId} · {new Date(p.createdAt).toLocaleDateString()}
                              </div>
                            </div>
                            <span className="font-mono font-bold text-amber-300 shrink-0">
                              {p.priceFormatted}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Quick Footer Actions */}
                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-3">
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedUser(null);
                        onOpenCoinsModal(selectedUser);
                      }}
                      className="px-3.5 py-2 rounded-xl border border-amber-500/40 bg-amber-500/15 text-amber-300 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Coins className="w-3.5 h-3.5" />
                      <span>Adjust Coins</span>
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        await onToggleSuspend(selectedUser);
                        setSelectedUser({
                          ...selectedUser,
                          isSuspended: !selectedUser.isSuspended,
                        });
                      }}
                      className={`px-4 py-2 rounded-xl text-xs font-bold cursor-pointer ${
                        selectedUser.isSuspended
                          ? 'bg-emerald-500 text-slate-950'
                          : 'bg-rose-500/20 border border-rose-500/40 text-rose-300'
                      }`}
                    >
                      {selectedUser.isSuspended ? 'Unblock Account' : 'Block Account'}
                    </button>
                  </div>
                </>
              );
            })()}
          </div>
        </div>
      )}
    </div>
  );
};
