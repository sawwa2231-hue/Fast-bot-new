import React, { useState, useEffect, useCallback } from 'react';
import {
  Activity,
  BarChart3,
  Bell,
  Bot,
  Building2,
  Coins,
  Cpu,
  CreditCard,
  Crown,
  FileText,
  Landmark,
  Lock,
  Megaphone,
  Menu,
  Mic,
  Palette,
  RefreshCw,
  Settings as SettingsIcon,
  ShieldCheck,
  Tag,
  Users,
  X,
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { useApp } from '../context/AppContext';
import { soundFX } from '../utils/sound';
import { withAuthHeaders } from '../utils/authHeaders';
import {
  AdminAuditLog,
  AdminCustomer,
  AdminOverviewStats,
  AdminSubscriptionOverview,
  AdminSystemNotification,
  ManualPaymentRequestItem,
  PairedBotAccount,
  PairedBotsSummary,
  PurchaseRequest,
} from '../types';
import { VoiceAutoRepliesAdmin } from './VoiceAutoRepliesAdmin';
import { AdminSiteDesignStudio } from './AdminSiteDesignStudio';
import { AdminBotStudio } from './AdminBotStudio';
import { AdminOverviewView } from './admin/AdminOverviewView';
import { AdminBotsView } from './admin/AdminBotsView';
import { AdminUsersView } from './admin/AdminUsersView';
import { AdminPaymentsView } from './admin/AdminPaymentsView';
import { AdminSubscriptionsView } from './admin/AdminSubscriptionsView';
import { AdminPackagesView } from './admin/AdminPackagesView';
import { AdminBankView } from './admin/AdminBankView';
import { AdminRevenueAnalyticsView } from './admin/AdminRevenueAnalyticsView';
import { AdminNotificationsView } from './admin/AdminNotificationsView';
import { AdminChannelBoostView } from './admin/AdminChannelBoostView';
import {
  auth,
  collection,
  db,
  doc,
  getDoc,
  getDocs,
  handleFirestoreError,
  OperationType,
  updateDoc,
} from '../firebase';

type MasterAdminTab =
  | 'overview'
  | 'bots'
  | 'channel-boost'
  | 'users'
  | 'payments'
  | 'pro-subs'
  | 'business-subs'
  | 'packages'
  | 'bank'
  | 'analytics'
  | 'notifications'
  | 'bot-studio'
  | 'voice'
  | 'wallet'
  | 'site-design'
  | 'settings'
  | 'audit';

export const AdminPanelView: React.FC = () => {
  const { user, isAdmin, addToast, refreshSubscription } = useApp();

  const [activeTab, setActiveTab] = useState<MasterAdminTab>('overview');
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);

  // Core Admin Data State
  const [stats, setStats] = useState<AdminOverviewStats | null>(null);
  const [customers, setCustomers] = useState<AdminCustomer[]>([]);
  const [pairedBots, setPairedBots] = useState<PairedBotAccount[]>([]);
  const [pairedBotsSummary, setPairedBotsSummary] = useState<PairedBotsSummary | null>(null);
  const [lastPairedSyncAt, setLastPairedSyncAt] = useState<string | null>(null);
  const [purchases, setPurchases] = useState<PurchaseRequest[]>([]);
  const [auditLogs, setAuditLogs] = useState<AdminAuditLog[]>([]);
  const [subOverview, setSubOverview] = useState<AdminSubscriptionOverview | null>(null);
  const [adminNotifications, setAdminNotifications] = useState<AdminSystemNotification[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  // Payment Review & Fulfillment State
  const [reviewingSubId, setReviewingSubId] = useState<string | null>(null);
  const [fulfillingId, setFulfillingId] = useState<string | null>(null);

  // Authenticated Receipt Viewer Modal
  const [viewingSubReq, setViewingSubReq] = useState<ManualPaymentRequestItem | null>(null);
  const [receiptBlobUrl, setReceiptBlobUrl] = useState<string | null>(null);
  const [receiptLoading, setReceiptLoading] = useState(false);
  const [receiptLoadError, setReceiptLoadError] = useState<string | null>(null);

  // Bank Details Form State
  const [bankName, setBankName] = useState('NSB (National Savings Bank)');
  const [accountName, setAccountName] = useState('A.M.Y.N Alahakoon');
  const [accountNumber, setAccountNumber] = useState('100156103618');
  const [branchName, setBranchName] = useState('eZ Cash: 074 386 5934');
  const [swiftOrCode, setSwiftOrCode] = useState('');
  const [bankInstructions, setBankInstructions] = useState('');
  const [proPriceLkr, setProPriceLkr] = useState<number>(500);
  const [businessPriceLkr, setBusinessPriceLkr] = useState<number>(1000);
  const [savingBankConfig, setSavingBankConfig] = useState(false);

  // Settings & Coin Pricing State
  const [storeName, setStoreName] = useState('YASHI HALLS Cloud Platform');
  const [adminWhatsapp, setAdminWhatsapp] = useState('0740712934');
  const [proCoinPrice, setProCoinPrice] = useState(10);
  const [businessCoinPrice, setBusinessCoinPrice] = useState(30);

  // Manual Coin Add / Deduct Modal State
  const [coinModalOpen, setCoinModalOpen] = useState(false);
  const [targetCustomer, setTargetCustomer] = useState<AdminCustomer | null>(null);
  const [coinAction, setCoinAction] = useState<'ADD' | 'DEDUCT'>('ADD');
  const [coinAmount, setCoinAmount] = useState<number>(50);
  const [coinReason, setCoinReason] = useState<string>('Manual Topup / Bonus');
  const [isCoinSubmitting, setIsCoinSubmitting] = useState(false);

  useEffect(() => {
    return () => {
      if (receiptBlobUrl) {
        URL.revokeObjectURL(receiptBlobUrl);
      }
    };
  }, [receiptBlobUrl]);

  const fetchAdminData = useCallback(async () => {
    if (!isAdmin) return;
    setIsLoading(true);
    try {
      const headers = withAuthHeaders({
        'Content-Type': 'application/json',
      });

      const [
        resOverview,
        resCust,
        resPurch,
        resLogs,
        resSettings,
        resPaired,
        resSubOverview,
        resNotifs,
      ] = await Promise.all([
        fetch('/api/admin/overview', { headers }),
        fetch('/api/admin/customers', { headers }),
        fetch('/api/admin/purchase-requests', { headers }),
        fetch('/api/admin/audit-logs', { headers }),
        fetch('/api/admin/settings', { headers }),
        fetch('/api/admin/paired-bots', { headers }),
        fetch('/api/subscriptions/admin/overview', { headers }),
        fetch('/api/admin/notifications', { headers }),
      ]);

      if (resOverview.ok) {
        const d = await resOverview.json();
        if (d.success) setStats(d.data);
      }
      if (resPaired.ok) {
        const d = await resPaired.json();
        if (d.success && Array.isArray(d.data)) {
          setPairedBots(d.data);
          if (d.summary) setPairedBotsSummary(d.summary);
          setLastPairedSyncAt(new Date().toLocaleTimeString());
        }
      }
      if (resSubOverview.ok) {
        const d = await resSubOverview.json();
        if (d.success && d.data) {
          setSubOverview(d.data);
          const cfg = d.data.config;
          if (cfg?.bankDetails) {
            setBankName(cfg.bankDetails.bankName || '');
            setAccountName(cfg.bankDetails.accountName || '');
            setAccountNumber(cfg.bankDetails.accountNumber || '');
            setBranchName(cfg.bankDetails.branchName || '');
            setSwiftOrCode(cfg.bankDetails.swiftOrCode || '');
            setBankInstructions(cfg.bankDetails.instructions || '');
          }
          if (cfg?.packagePricesLkr) {
            setProPriceLkr(Number(cfg.packagePricesLkr.pro) || 500);
            setBusinessPriceLkr(Number(cfg.packagePricesLkr.business) || 1000);
          }
        }
      }
      if (resNotifs.ok) {
        const d = await resNotifs.json();
        if (d.success && Array.isArray(d.data)) {
          setAdminNotifications(d.data);
        }
      }

      let loadedCustomers: AdminCustomer[] = [];
      if (resCust.ok) {
        const d = await resCust.json();
        if (d.success && Array.isArray(d.data)) {
          loadedCustomers = d.data;
        }
      }

      if (auth.currentUser?.emailVerified) {
        try {
          const usersSnap = await getDocs(collection(db, 'users'));
          const customerById = new Map<string, AdminCustomer>();
          loadedCustomers.forEach((c) => {
            if (c.id) customerById.set(c.id, c);
            if (c.email) customerById.set(c.email.trim().toLowerCase(), c);
          });

          usersSnap.forEach((docSnap) => {
            const d = docSnap.data();
            const email = (d.email || '').trim().toLowerCase();
            const uid = docSnap.id;
            const existing = customerById.get(uid) || (email ? customerById.get(email) : undefined);
            const resolvedName =
              d.username ||
              d.displayName ||
              d.name ||
              (existing?.username && existing.username !== 'Customer' ? existing.username : '') ||
              (email ? email.split('@')[0] : 'Customer');

            const liveCust: AdminCustomer = {
              id: uid,
              email: d.email || (existing?.email ?? 'Unknown'),
              username: resolvedName,
              plan: existing?.plan || d.plan || 'mini',
              coins: typeof d.coins === 'number' ? d.coins : existing?.coins ?? 5,
              isSuspended: Boolean(d.isSuspended ?? existing?.isSuspended),
              botStatus: existing?.botStatus || (d.botStatus ?? 'none'),
              createdAt: d.createdAt || existing?.createdAt || new Date().toISOString(),
              lastActive: d.lastActive || existing?.lastActive || new Date().toISOString(),
              adminNote: d.adminNote || existing?.adminNote,
              isOnline: Boolean(existing?.isOnline || d.botStatus === 'online'),
              mediaUsed: d.mediaUsed || existing?.mediaUsed || 0,
              aiUsed: d.aiUsed || existing?.aiUsed || 0,
            };
            customerById.set(uid, liveCust);

            fetch('/api/admin/customers/sync', {
              method: 'POST',
              headers: withAuthHeaders({ 'Content-Type': 'application/json' }),
              body: JSON.stringify({
                id: uid,
                email: liveCust.email,
                username: liveCust.username,
                plan: liveCust.plan,
                coins: liveCust.coins,
              }),
            }).catch(() => {});
          });

          setCustomers(Array.from(customerById.values()));
        } catch (err) {
          handleFirestoreError(err, OperationType.LIST, 'users', true);
          setCustomers(loadedCustomers);
        }
      } else {
        setCustomers(loadedCustomers);
      }

      if (resPurch.ok) {
        const d = await resPurch.json();
        if (d.success) setPurchases(d.data);
      }
      if (resLogs.ok) {
        const d = await resLogs.json();
        if (d.success) setAuditLogs(d.data);
      }
      if (resSettings.ok) {
        const d = await resSettings.json();
        if (d.success && d.data) {
          setStoreName(d.data.storeName || '');
          setAdminWhatsapp(d.data.adminWhatsapp || '');
          if (d.data.planPricesCoins) {
            setProCoinPrice(d.data.planPricesCoins.pro || 10);
            setBusinessCoinPrice(d.data.planPricesCoins.business || 30);
          }
        }
      }
    } catch {
      addToast('Failed to load Master Admin dataset', 'error');
    } finally {
      setIsLoading(false);
    }
  }, [isAdmin, addToast]);

  const refreshLiveBotsOnly = useCallback(async () => {
    if (!isAdmin) return;
    try {
      const headers = withAuthHeaders({ 'Content-Type': 'application/json' });
      const [resPaired, resOverview] = await Promise.all([
        fetch('/api/admin/paired-bots', { headers }),
        fetch('/api/admin/overview', { headers }),
      ]);
      if (resPaired.ok) {
        const d = await resPaired.json();
        if (d.success && Array.isArray(d.data)) {
          setPairedBots(d.data);
          if (d.summary) setPairedBotsSummary(d.summary);
          setLastPairedSyncAt(new Date().toLocaleTimeString());
        }
      }
      if (resOverview.ok) {
        const d = await resOverview.json();
        if (d.success && d.data) setStats(d.data);
      }
    } catch {}
  }, [isAdmin]);

  useEffect(() => {
    void fetchAdminData();
  }, [fetchAdminData]);

  useEffect(() => {
    if (!isAdmin) return;
    if (activeTab !== 'overview' && activeTab !== 'bots') return;
    const timer = window.setInterval(() => {
      void refreshLiveBotsOnly();
    }, 10000);
    return () => window.clearInterval(timer);
  }, [isAdmin, activeTab, refreshLiveBotsOnly]);

  // Strict Unauthorized Guard
  if (!isAdmin) {
    return (
      <div className="max-w-xl mx-auto px-4 py-20 text-center space-y-4">
        <div className="w-16 h-16 rounded-2xl bg-rose-500/15 border border-rose-500/40 flex items-center justify-center mx-auto text-rose-400">
          <Lock className="w-8 h-8" />
        </div>
        <h2 className="text-2xl font-bold text-white">ACCESS DENIED</h2>
        <p className="text-sm text-slate-400 leading-relaxed">
          Master Admin Panel requires verified administrator credentials. Sign in with an authorized account such as{' '}
          <span className="text-[#00F0FF] font-mono">epavenav@gmail.com</span>.
        </p>
      </div>
    );
  }

  // --- ADMIN ACTIONS ---
  const handleToggleSuspend = async (cust: AdminCustomer) => {
    soundFX.playClick();
    try {
      const res = await fetch('/api/admin/customers/suspend', {
        method: 'POST',
        headers: withAuthHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({
          customerId: cust.id,
          isSuspended: !cust.isSuspended,
        }),
      });
      const data = await res.json();
      if (data.success) {
        addToast(`User ${cust.email} ${cust.isSuspended ? 'unblocked' : 'blocked'}`, 'info');
        if (auth.currentUser?.emailVerified && cust.id && cust.id.length > 5) {
          try {
            await updateDoc(doc(db, 'users', cust.id), { isSuspended: !cust.isSuspended });
          } catch (fErr) {
            handleFirestoreError(fErr, OperationType.UPDATE, `users/${cust.id}`, true);
          }
        }
        await fetchAdminData();
      }
    } catch {
      addToast('Failed to update user account status', 'error');
    }
  };

  const handleDeleteCustomer = async (cust: AdminCustomer) => {
    soundFX.playClick();
    try {
      const res = await fetch(`/api/admin/customers/${cust.id}`, {
        method: 'DELETE',
        headers: withAuthHeaders(),
      });
      const data = await res.json();
      if (data.success) {
        soundFX.playSuccess();
        addToast(data.message || 'Customer deleted', 'success');
        await fetchAdminData();
      }
    } catch {
      addToast('Failed to delete customer', 'error');
    }
  };

  const handleModifyCoins = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!targetCustomer) return;
    setIsCoinSubmitting(true);
    soundFX.playClick();
    try {
      const res = await fetch('/api/admin/coins/adjust', {
        method: 'POST',
        headers: withAuthHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({
          customerId: targetCustomer.id,
          action: coinAction,
          amount: coinAmount,
          reason: coinReason,
        }),
      });
      const data = await res.json();
      if (data.success) {
        soundFX.playSuccess();
        addToast(data.message, 'success');
        setCoinModalOpen(false);
        if (
          auth.currentUser?.emailVerified &&
          targetCustomer.id &&
          targetCustomer.id.length > 5 &&
          typeof data.newBalance === 'number'
        ) {
          try {
            await updateDoc(doc(db, 'users', targetCustomer.id), { coins: data.newBalance });
          } catch (fErr) {
            handleFirestoreError(fErr, OperationType.UPDATE, `users/${targetCustomer.id}`, true);
          }
        }
        await fetchAdminData();
      } else {
        addToast(data.message || 'Failed to adjust coins', 'error');
      }
    } catch (err: any) {
      addToast(err?.message || 'Server error', 'error');
    } finally {
      setIsCoinSubmitting(false);
    }
  };

  const handleReviewSubscriptionRequest = async (
    req: ManualPaymentRequestItem,
    action: 'APPROVE' | 'REJECT',
    reason?: string
  ) => {
    soundFX.playClick();
    setReviewingSubId(req.id);
    try {
      const res = await fetch(`/api/subscriptions/admin/requests/${req.id}/review`, {
        method: 'POST',
        headers: withAuthHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({
          action,
          rejectionReason:
            action === 'REJECT' ? reason || 'Payment receipt could not be verified.' : undefined,
        }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        soundFX.playSuccess();
        addToast(data.message || `Request ${action.toLowerCase()}d`, 'success');
        await Promise.all([fetchAdminData(), refreshSubscription()]);
      } else {
        addToast(data.message || 'Failed to process payment request', 'error');
      }
    } catch {
      addToast('Server error reviewing payment request', 'error');
    } finally {
      setReviewingSubId(null);
    }
  };

  const handleFulfillPurchase = async (req: PurchaseRequest, action: 'APPROVE' | 'REJECT') => {
    soundFX.playClick();
    setFulfillingId(req.id);
    try {
      const adminEmail = user.email || 'admin';
      const res = await fetch('/api/admin/purchase-requests/fulfill', {
        method: 'POST',
        headers: withAuthHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({
          requestId: req.id,
          action,
          adminNote: `Processed by ${adminEmail} at ${new Date().toLocaleTimeString()}`,
        }),
      });
      const data = await res.json();
      if (data.success) {
        soundFX.playSuccess();
        addToast(data.message || 'Order processed', 'success');
        if (action === 'APPROVE' && req.customerId && auth.currentUser?.emailVerified) {
          try {
            const uRef = doc(db, 'users', req.customerId);
            const uSnap = await getDoc(uRef);
            if (uSnap.exists()) {
              const uData = uSnap.data();
              const payload: any = {};
              if (req.itemType === 'coin_pack' && req.coinAmount) {
                const cur = typeof uData.coins === 'number' ? uData.coins : 5;
                payload.coins = cur + req.coinAmount;
              } else if (req.itemType === 'plan' && req.planId) {
                payload.plan = req.planId;
                const curOwned = Array.isArray(uData.ownedPlans) ? uData.ownedPlans : ['mini'];
                payload.ownedPlans = Array.from(new Set([...curOwned, req.planId]));
              }
              if (Object.keys(payload).length > 0) {
                await updateDoc(uRef, payload);
              }
            }
          } catch (fErr) {
            handleFirestoreError(fErr, OperationType.UPDATE, `users/${req.customerId}`, true);
          }
        }
        await fetchAdminData();
      } else {
        addToast(data.message || 'Order update failed', 'error');
      }
    } catch (err: any) {
      addToast(err?.message || 'Error fulfilling order', 'error');
    } finally {
      setFulfillingId(null);
    }
  };

  const handleSaveBankConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    soundFX.playClick();
    setSavingBankConfig(true);
    try {
      const res = await fetch('/api/subscriptions/admin/config', {
        method: 'POST',
        headers: withAuthHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({
          bankDetails: {
            bankName: bankName.trim(),
            accountName: accountName.trim(),
            accountNumber: accountNumber.trim(),
            branchName: branchName.trim(),
            swiftOrCode: swiftOrCode.trim(),
            instructions: bankInstructions.trim(),
          },
          packagePricesLkr: {
            mini: 0,
            pro: Number(proPriceLkr) || 500,
            business: Number(businessPriceLkr) || 1000,
          },
        }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        soundFX.playSuccess();
        addToast('Bank account details saved and audited', 'success');
        await Promise.all([fetchAdminData(), refreshSubscription()]);
      } else {
        addToast(data.message || 'Failed to save bank details', 'error');
      }
    } catch {
      addToast('Server error saving bank details', 'error');
    } finally {
      setSavingBankConfig(false);
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    soundFX.playClick();
    try {
      const res = await fetch('/api/admin/settings', {
        method: 'POST',
        headers: withAuthHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({
          storeName,
          adminWhatsapp,
          planPricesCoins: {
            mini: 0,
            pro: proCoinPrice,
            business: businessCoinPrice,
          },
        }),
      });
      const data = await res.json();
      if (data.success) {
        soundFX.playSuccess();
        addToast('System settings saved', 'success');
        await fetchAdminData();
      }
    } catch {
      addToast('Failed to save settings', 'error');
    }
  };

  const handleViewReceipt = async (req: ManualPaymentRequestItem) => {
    soundFX.playClick();
    if (receiptBlobUrl) {
      URL.revokeObjectURL(receiptBlobUrl);
      setReceiptBlobUrl(null);
    }
    setViewingSubReq(req);
    setReceiptLoading(true);
    setReceiptLoadError(null);
    try {
      const res = await fetch(req.receiptUrl, { headers: withAuthHeaders() });
      if (!res.ok) throw new Error(`Unable to fetch receipt (${res.status})`);
      const blob = await res.blob();
      setReceiptBlobUrl(URL.createObjectURL(blob));
    } catch (err: any) {
      setReceiptLoadError(err?.message || 'Failed to load receipt screenshot');
    } finally {
      setReceiptLoading(false);
    }
  };

  const closeReceiptModal = () => {
    if (receiptBlobUrl) {
      URL.revokeObjectURL(receiptBlobUrl);
      setReceiptBlobUrl(null);
    }
    setViewingSubReq(null);
    setReceiptLoadError(null);
  };

  const handleMarkNotificationsRead = async (ids: string[] | 'ALL') => {
    try {
      const res = await fetch('/api/admin/notifications/read', {
        method: 'POST',
        headers: withAuthHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({ ids }),
      });
      if (res.ok) {
        const resNotifs = await fetch('/api/admin/notifications', { headers: withAuthHeaders() });
        if (resNotifs.ok) {
          const d = await resNotifs.json();
          if (d.success && Array.isArray(d.data)) setAdminNotifications(d.data);
        }
      }
    } catch {}
  };

  const pendingPaymentsCount =
    (subOverview?.revenue?.pendingCount || 0) +
    purchases.filter((p) => p.status === 'PENDING').length;
  const unreadNotifCount = adminNotifications.filter((n) => !n.read).length;

  const coreNavItems: {
    id: MasterAdminTab;
    label: string;
    icon: React.FC<{ className?: string }>;
    badge?: number;
  }[] = [
    { id: 'overview', label: 'Dashboard Overview', icon: Activity },
    { id: 'bots', label: 'Bot Management', icon: Bot, badge: pairedBotsSummary?.onlineCount },
    { id: 'channel-boost', label: 'Channel Boost', icon: Megaphone },
    { id: 'users', label: 'Users Management', icon: Users },
    { id: 'payments', label: 'Payment Approvals', icon: CreditCard, badge: pendingPaymentsCount },
    { id: 'pro-subs', label: 'PRO Subscriptions', icon: Crown },
    { id: 'business-subs', label: 'BUSINESS Subscriptions', icon: Building2 },
    { id: 'packages', label: 'Plans & Packages', icon: Tag },
    { id: 'bank', label: 'Bank Account', icon: Landmark },
    { id: 'analytics', label: 'Revenue Analytics', icon: BarChart3 },
    { id: 'notifications', label: 'Notifications', icon: Bell, badge: unreadNotifCount },
  ];

  const studioNavItems: {
    id: MasterAdminTab;
    label: string;
    icon: React.FC<{ className?: string }>;
  }[] = [
    { id: 'bot-studio', label: 'Bot & Baileys Studio', icon: Cpu },
    { id: 'voice', label: 'Voice Auto-Replies', icon: Mic },
    { id: 'wallet', label: 'Coins & Wallet Hub', icon: Coins },
    { id: 'site-design', label: 'Site Design & CSS', icon: Palette },
    { id: 'settings', label: 'Security & Settings', icon: SettingsIcon },
    { id: 'audit', label: 'Admin Audit Trail', icon: FileText },
  ];

  const allNavItems = [...coreNavItems, ...studioNavItems];
  const currentTabMeta = allNavItems.find((item) => item.id === activeTab) || coreNavItems[0];

  const switchTab = (tab: string) => {
    soundFX.playClick();
    setActiveTab(tab as MasterAdminTab);
    setMobileDrawerOpen(false);
  };

  const renderSidebarLinks = () => (
    <div className="space-y-5">
      <div>
        <div className="px-3 pb-2 text-[10px] font-mono font-bold uppercase tracking-wider text-slate-500">
          Master Operations
        </div>
        <div className="space-y-1">
          {coreNavItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => switchTab(item.id)}
                className={`w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl text-xs font-medium transition-colors cursor-pointer ${
                  isActive
                    ? 'bg-gradient-to-r from-cyan-500/20 to-purple-500/15 border border-cyan-400/45 text-white font-semibold'
                    : 'text-slate-400 hover:text-white hover:bg-white/5 border border-transparent'
                }`}
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <Icon
                    className={`w-4 h-4 shrink-0 ${
                      isActive ? 'text-[#00F0FF]' : 'text-slate-400'
                    }`}
                  />
                  <span className="truncate">{item.label}</span>
                </span>
                {typeof item.badge === 'number' && item.badge > 0 && (
                  <span
                    className={`px-1.5 py-0.5 rounded-md font-mono text-[10px] font-bold tabular-nums shrink-0 ${
                      item.id === 'payments' || item.id === 'notifications'
                        ? 'bg-amber-400/20 text-amber-300 border border-amber-400/40'
                        : 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                    }`}
                  >
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      <div>
        <div className="px-3 pb-2 text-[10px] font-mono font-bold uppercase tracking-wider text-slate-500">
          Studio &amp; System
        </div>
        <div className="space-y-1">
          {studioNavItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => switchTab(item.id)}
                className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-medium transition-colors cursor-pointer ${
                  isActive
                    ? 'bg-purple-500/20 border border-purple-400/45 text-white font-semibold'
                    : 'text-slate-400 hover:text-white hover:bg-white/5 border border-transparent'
                }`}
              >
                <Icon
                  className={`w-4 h-4 shrink-0 ${isActive ? 'text-purple-300' : 'text-slate-400'}`}
                />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#020612] text-slate-100 pb-24 lg:pb-10">
      <div className="max-w-[1440px] mx-auto px-3 sm:px-5 pt-4 lg:pt-6">
        <div className="flex flex-col lg:flex-row gap-5 items-start">
          {/* Desktop Sidebar */}
          <aside className="hidden lg:block w-64 shrink-0 sticky top-4 rounded-2xl border border-white/10 bg-[#050B16] p-3.5 max-h-[calc(100vh-2rem)] overflow-y-auto">
            <div className="px-3 pb-4 mb-3 border-b border-white/10">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-5 h-5 text-[#00F0FF] shrink-0" />
                <span className="text-sm font-black tracking-wide text-white">YASHI HALLS</span>
              </div>
              <div className="text-[10px] font-mono tracking-widest text-purple-300 mt-1">
                MASTER ADMIN PANEL
              </div>
            </div>
            {renderSidebarLinks()}
          </aside>

          {/* Mobile Drawer */}
          <AnimatePresence>
            {mobileDrawerOpen && (
              <div className="fixed inset-0 z-50 lg:hidden flex">
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  onClick={() => setMobileDrawerOpen(false)}
                  className="fixed inset-0 bg-black/80 backdrop-blur-sm"
                />
                <motion.div
                  initial={{ x: -280 }}
                  animate={{ x: 0 }}
                  exit={{ x: -280 }}
                  transition={{ type: 'spring', damping: 28, stiffness: 280 }}
                  className="relative w-72 max-w-[85vw] h-full bg-[#050B16] border-r border-cyan-500/30 p-4 overflow-y-auto z-10"
                >
                  <div className="flex items-center justify-between pb-4 mb-4 border-b border-white/10">
                    <div>
                      <div className="text-sm font-black text-white flex items-center gap-2">
                        <ShieldCheck className="w-4 h-4 text-[#00F0FF]" />
                        <span>YASHI HALLS</span>
                      </div>
                      <div className="text-[10px] font-mono text-purple-300">MASTER ADMIN PANEL</div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setMobileDrawerOpen(false)}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-white cursor-pointer"
                    >
                      <X className="w-5 h-5" />
                    </button>
                  </div>
                  {renderSidebarLinks()}
                </motion.div>
              </div>
            )}
          </AnimatePresence>

          {/* Main Workspace */}
          <div className="flex-1 min-w-0 w-full space-y-5">
            {/* Top Header Bar */}
            <header className="rounded-2xl border border-white/10 bg-[#060C18] px-4 py-3.5 sm:px-5 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <button
                  type="button"
                  onClick={() => setMobileDrawerOpen(true)}
                  className="lg:hidden p-2 rounded-xl border border-white/10 bg-[#091224] text-cyan-300 cursor-pointer"
                  aria-label="Open Master Admin Navigation"
                >
                  <Menu className="w-4 h-4" />
                </button>
                <div className="min-w-0">
                  <div className="text-[10px] font-mono uppercase tracking-widest text-cyan-300">
                    YASHI HALLS · MASTER ADMIN PANEL
                  </div>
                  <h1 className="text-lg sm:text-xl font-bold text-white truncate">
                    {currentTabMeta.label}
                  </h1>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => switchTab('notifications')}
                  className="relative px-3 py-2 rounded-xl border border-white/10 bg-[#091224] hover:border-purple-400/40 text-slate-300 hover:text-white text-xs font-mono inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                >
                  <Bell className="w-3.5 h-3.5 text-purple-300" />
                  <span className="hidden sm:inline">Alerts</span>
                  {unreadNotifCount > 0 && (
                    <span className="px-1.5 py-0.5 rounded bg-amber-400 text-slate-950 font-bold text-[10px] tabular-nums">
                      {unreadNotifCount}
                    </span>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => {
                    soundFX.playClick();
                    void fetchAdminData();
                  }}
                  disabled={isLoading}
                  className="px-3.5 py-2 rounded-xl border border-cyan-500/35 bg-cyan-500/10 hover:bg-cyan-500/20 text-cyan-300 text-xs font-mono font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
                  <span>{isLoading ? 'Syncing...' : 'Refresh'}</span>
                </button>
              </div>
            </header>

            {/* View Router */}
            {activeTab === 'overview' && (
              <AdminOverviewView
                stats={stats}
                subOverview={subOverview}
                pairedBots={pairedBots}
                pairedBotsSummary={pairedBotsSummary}
                notifications={adminNotifications}
                totalCustomersCount={customers.length}
                onNavigate={switchTab}
              />
            )}

            {activeTab === 'bots' && (
              <AdminBotsView
                pairedBots={pairedBots}
                pairedBotsSummary={pairedBotsSummary}
                lastPairedSyncAt={lastPairedSyncAt}
                onRefresh={refreshLiveBotsOnly}
                onRefreshAll={fetchAdminData}
                addToast={addToast}
              />
            )}

            {activeTab === 'channel-boost' && (
              <AdminChannelBoostView addToast={addToast} />
            )}

            {activeTab === 'users' && (
              <AdminUsersView
                customers={customers}
                subscriptions={subOverview?.subscriptions || []}
                paymentRequests={subOverview?.requests || []}
                purchaseRequests={purchases}
                onToggleSuspend={handleToggleSuspend}
                onDeleteCustomer={handleDeleteCustomer}
                onOpenCoinsModal={(c) => {
                  setTargetCustomer(c);
                  setCoinAction('ADD');
                  setCoinModalOpen(true);
                }}
                onViewReceipt={handleViewReceipt}
                onRefreshAll={fetchAdminData}
                addToast={addToast}
              />
            )}

            {activeTab === 'payments' && (
              <AdminPaymentsView
                requests={subOverview?.requests || []}
                legacyPurchases={purchases}
                reviewingSubId={reviewingSubId}
                fulfillingId={fulfillingId}
                onApprovePayment={(r) => handleReviewSubscriptionRequest(r, 'APPROVE')}
                onRejectPayment={(r, reason) => handleReviewSubscriptionRequest(r, 'REJECT', reason)}
                onViewReceipt={handleViewReceipt}
                onFulfillLegacy={handleFulfillPurchase}
              />
            )}

            {activeTab === 'pro-subs' && (
              <AdminSubscriptionsView
                tier="pro"
                subscriptions={subOverview?.subscriptions || []}
                requests={subOverview?.requests || []}
                onRefreshAll={async () => {
                  await Promise.all([fetchAdminData(), refreshSubscription()]);
                }}
                addToast={addToast}
              />
            )}

            {activeTab === 'business-subs' && (
              <AdminSubscriptionsView
                tier="business"
                subscriptions={subOverview?.subscriptions || []}
                requests={subOverview?.requests || []}
                onRefreshAll={async () => {
                  await Promise.all([fetchAdminData(), refreshSubscription()]);
                }}
                addToast={addToast}
              />
            )}

            {activeTab === 'packages' && (
              <AdminPackagesView
                packages={subOverview?.packages || subOverview?.config?.packages || []}
                proCoinPrice={proCoinPrice}
                businessCoinPrice={businessCoinPrice}
                onChangeProCoinPrice={setProCoinPrice}
                onChangeBusinessCoinPrice={setBusinessCoinPrice}
                onSaveCoinPricing={handleSaveSettings}
                onRefreshAll={async () => {
                  await Promise.all([fetchAdminData(), refreshSubscription()]);
                }}
                addToast={addToast}
              />
            )}

            {activeTab === 'bank' && (
              <AdminBankView
                bankName={bankName}
                accountName={accountName}
                accountNumber={accountNumber}
                branchName={branchName}
                swiftOrCode={swiftOrCode}
                bankInstructions={bankInstructions}
                saving={savingBankConfig}
                onChangeBankName={setBankName}
                onChangeAccountName={setAccountName}
                onChangeAccountNumber={setAccountNumber}
                onChangeBranchName={setBranchName}
                onChangeSwiftOrCode={setSwiftOrCode}
                onChangeInstructions={setBankInstructions}
                onSave={handleSaveBankConfig}
              />
            )}

            {activeTab === 'analytics' && (
              <AdminRevenueAnalyticsView
                subOverview={subOverview}
                onViewReceipt={handleViewReceipt}
              />
            )}

            {activeTab === 'notifications' && (
              <AdminNotificationsView
                notifications={adminNotifications}
                onMarkRead={handleMarkNotificationsRead}
                onNavigate={switchTab}
              />
            )}

            {activeTab === 'bot-studio' && (
              <AdminBotStudio
                adminEmail={user.email || 'epavenav@gmail.com'}
                addToast={addToast}
              />
            )}

            {activeTab === 'voice' && (
              <VoiceAutoRepliesAdmin
                userEmail={user.email}
                addToast={addToast}
                customers={customers}
              />
            )}

            {activeTab === 'wallet' && (
              <div className="space-y-4">
                <div className="rounded-2xl border border-white/10 bg-[#060C18] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div>
                    <h3 className="text-base font-bold text-white flex items-center gap-2">
                      <Coins className="w-5 h-5 text-amber-400" />
                      <span>Manual Coin Wallet Hub</span>
                    </h3>
                    <p className="text-xs text-slate-400 mt-0.5">
                      Credit or debit customer coin balances with audit trail logging.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      soundFX.playClick();
                      setTargetCustomer(customers[0] || null);
                      setCoinAction('ADD');
                      setCoinModalOpen(true);
                    }}
                    className="px-4 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-xs whitespace-nowrap self-start cursor-pointer"
                  >
                    + Adjust Customer Coins
                  </button>
                </div>

                <div className="rounded-2xl border border-white/10 bg-[#060C18] p-4 divide-y divide-white/5">
                  {customers.map((c, idx) => (
                    <div
                      key={`wallet-${c.id}-${idx}`}
                      className="py-3 flex items-center justify-between gap-3 text-xs"
                    >
                      <div className="min-w-0">
                        <div className="font-semibold text-white truncate">{c.username}</div>
                        <div className="text-[11px] font-mono text-slate-400 truncate">{c.email}</div>
                      </div>
                      <div className="flex items-center gap-3 shrink-0">
                        <span className="font-mono font-bold text-amber-300 tabular-nums">
                          {c.coins} coins
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            soundFX.playClick();
                            setTargetCustomer(c);
                            setCoinAction('ADD');
                            setCoinModalOpen(true);
                          }}
                          className="px-3 py-1.5 rounded-lg border border-cyan-500/35 bg-cyan-500/10 text-cyan-300 font-mono text-[11px] cursor-pointer"
                        >
                          Modify
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {activeTab === 'site-design' && (
              <AdminSiteDesignStudio
                adminEmail={user.email || 'epavenav@gmail.com'}
                addToast={addToast}
              />
            )}

            {activeTab === 'settings' && (
              <form
                onSubmit={handleSaveSettings}
                className="rounded-2xl border border-white/10 bg-[#060C18] p-5 sm:p-6 space-y-4 max-w-3xl"
              >
                <div className="border-b border-white/10 pb-3">
                  <h3 className="text-base font-bold text-white flex items-center gap-2">
                    <SettingsIcon className="w-5 h-5 text-[#00F0FF]" />
                    <span>Platform &amp; Admin Contact Settings</span>
                  </h3>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Configure brand title, WhatsApp support routing, and backend security policies.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                  <div className="space-y-1.5">
                    <label className="font-semibold text-slate-300">Brand / Platform Name</label>
                    <input
                      type="text"
                      value={storeName}
                      onChange={(e) => setStoreName(e.target.value)}
                      className="w-full rounded-xl bg-[#091224] border border-white/10 px-3.5 py-2.5 text-white focus:outline-none focus:border-cyan-400"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="font-semibold text-slate-300">
                      Admin WhatsApp Contact Number
                    </label>
                    <input
                      type="text"
                      value={adminWhatsapp}
                      onChange={(e) => setAdminWhatsapp(e.target.value)}
                      className="w-full rounded-xl bg-[#091224] border border-white/10 px-3.5 py-2.5 font-mono text-white focus:outline-none focus:border-cyan-400"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  className="px-5 py-2.5 rounded-xl bg-[#00F0FF] hover:bg-cyan-300 text-slate-950 font-bold text-xs cursor-pointer"
                >
                  Save Platform Settings
                </button>
              </form>
            )}

            {activeTab === 'audit' && (
              <div className="rounded-2xl border border-white/10 bg-[#060C18] p-5 space-y-4">
                <div className="border-b border-white/10 pb-3">
                  <h3 className="text-base font-bold text-white flex items-center gap-2">
                    <FileText className="w-5 h-5 text-[#00F0FF]" />
                    <span>Admin Activity &amp; Security Audit Log</span>
                  </h3>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Immutable server log of payment approvals, rejections, package edits, user blocks, and bot actions.
                  </p>
                </div>

                <div className="space-y-2 max-h-[65vh] overflow-y-auto pr-1">
                  {auditLogs.length === 0 ? (
                    <div className="p-8 text-center text-xs text-slate-500 font-mono">
                      No audit events recorded yet.
                    </div>
                  ) : (
                    auditLogs.map((log) => (
                      <div
                        key={log.id}
                        className="rounded-xl border border-white/10 bg-[#091224] p-3.5 text-xs font-mono space-y-1"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-cyan-300 font-bold">{log.action}</span>
                          <span className="text-slate-500 text-[11px]">
                            {new Date(log.timestamp).toLocaleString()}
                          </span>
                        </div>
                        <div className="text-slate-200 leading-relaxed">{log.details}</div>
                        <div className="text-[11px] text-slate-400">Admin: {log.adminEmail}</div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Compact Mobile Bottom Quick Navigation (Inside Master Admin) */}
      <nav className="lg:hidden fixed bottom-0 left-0 right-0 z-40 border-t border-cyan-500/25 bg-[#040914]/95 backdrop-blur-md px-2 py-1.5 flex items-center justify-around">
        {(
          [
            { id: 'overview', label: 'Overview', icon: Activity },
            { id: 'bots', label: 'Bots', icon: Bot },
            { id: 'payments', label: 'Payments', icon: CreditCard, badge: pendingPaymentsCount },
            { id: 'users', label: 'Users', icon: Users },
          ] as Array<{
            id: MasterAdminTab;
            label: string;
            icon: React.FC<{ className?: string }>;
            badge?: number;
          }>
        ).map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => switchTab(item.id)}
              className={`relative flex flex-col items-center gap-0.5 px-3 py-1 rounded-xl text-[10px] font-mono whitespace-nowrap shrink-0 cursor-pointer ${
                active ? 'text-[#00F0FF] font-bold' : 'text-slate-400'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{item.label}</span>
              {typeof item.badge === 'number' && item.badge > 0 && (
                <span className="absolute -top-0.5 right-1 px-1 rounded bg-amber-400 text-slate-950 font-bold text-[9px]">
                  {item.badge}
                </span>
              )}
            </button>
          );
        })}
        <button
          type="button"
          onClick={() => setMobileDrawerOpen(true)}
          className="flex flex-col items-center gap-0.5 px-3 py-1 rounded-xl text-[10px] font-mono text-purple-300 whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Menu className="w-4 h-4" />
          <span>More</span>
        </button>
      </nav>

      {/* MODAL: COIN ADJUSTMENT */}
      <AnimatePresence>
        {coinModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-sm">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="w-full max-w-md rounded-2xl bg-[#060C18] border border-cyan-500/40 p-5 sm:p-6 space-y-4"
            >
              <div className="flex items-center justify-between pb-3 border-b border-white/10">
                <h3 className="text-sm font-bold text-white flex items-center gap-2">
                  <Coins className="w-4 h-4 text-amber-400" />
                  <span>Manual Coin Adjustment</span>
                </h3>
                <button
                  type="button"
                  onClick={() => setCoinModalOpen(false)}
                  className="text-slate-400 hover:text-white cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={handleModifyCoins} className="space-y-3.5 text-xs">
                <div>
                  <label className="block text-slate-300 mb-1">Target Customer</label>
                  <select
                    value={targetCustomer?.id || ''}
                    onChange={(e) => {
                      const found = customers.find((c) => c.id === e.target.value);
                      if (found) setTargetCustomer(found);
                    }}
                    className="w-full bg-[#091224] border border-white/10 rounded-xl px-3 py-2 text-white"
                  >
                    {customers.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.username} ({c.email}) — {c.coins} coins
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setCoinAction('ADD')}
                    className={`py-2 rounded-xl font-bold cursor-pointer ${
                      coinAction === 'ADD'
                        ? 'bg-emerald-500 text-slate-950'
                        : 'bg-[#091224] text-slate-400 border border-white/10'
                    }`}
                  >
                    + ADD COINS
                  </button>
                  <button
                    type="button"
                    onClick={() => setCoinAction('DEDUCT')}
                    className={`py-2 rounded-xl font-bold cursor-pointer ${
                      coinAction === 'DEDUCT'
                        ? 'bg-rose-500 text-white'
                        : 'bg-[#091224] text-slate-400 border border-white/10'
                    }`}
                  >
                    - DEDUCT COINS
                  </button>
                </div>

                <div>
                  <label className="block text-slate-300 mb-1">Amount</label>
                  <input
                    type="number"
                    min="1"
                    value={coinAmount}
                    onChange={(e) => setCoinAmount(Math.max(1, Number(e.target.value)))}
                    className="w-full bg-[#091224] border border-white/10 rounded-xl px-3 py-2 font-mono text-white"
                    required
                  />
                </div>

                <div>
                  <label className="block text-slate-300 mb-1">Audit Reason</label>
                  <input
                    type="text"
                    value={coinReason}
                    onChange={(e) => setCoinReason(e.target.value)}
                    className="w-full bg-[#091224] border border-white/10 rounded-xl px-3 py-2 text-white"
                    required
                  />
                </div>

                <div className="pt-2 flex items-center gap-2">
                  <button
                    type="submit"
                    disabled={isCoinSubmitting}
                    className="flex-1 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold uppercase cursor-pointer"
                  >
                    {isCoinSubmitting ? 'Updating...' : `Confirm ${coinAction} ${coinAmount}`}
                  </button>
                  <button
                    type="button"
                    onClick={() => setCoinModalOpen(false)}
                    className="py-2.5 px-4 rounded-xl bg-white/10 text-slate-300 cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* AUTHENTICATED RECEIPT PREVIEW MODAL */}
      {viewingSubReq && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-sm">
          <div className="w-full max-w-lg rounded-2xl border border-cyan-500/35 bg-[#060C18] p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <div>
                <h4 className="text-sm font-bold text-white">
                  Receipt · {viewingSubReq.orderRef} ({viewingSubReq.packageId.toUpperCase()})
                </h4>
                <p className="text-xs text-slate-400 font-mono">
                  {viewingSubReq.customerEmail} · Ref: {viewingSubReq.transactionReference} · LKR{' '}
                  {viewingSubReq.expectedAmountLkr.toLocaleString()}
                </p>
              </div>
              <button
                type="button"
                onClick={closeReceiptModal}
                className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="rounded-xl border border-white/10 bg-black/50 p-3 min-h-[240px] flex items-center justify-center">
              {receiptLoading && <div className="text-xs text-slate-400">Loading receipt image...</div>}
              {!receiptLoading && receiptLoadError && (
                <div className="text-xs text-rose-400">{receiptLoadError}</div>
              )}
              {!receiptLoading && receiptBlobUrl && (
                <img
                  src={receiptBlobUrl}
                  alt={`Receipt ${viewingSubReq.transactionReference}`}
                  className="max-h-[60vh] w-auto rounded-lg object-contain"
                />
              )}
            </div>

            {viewingSubReq.status === 'PENDING' && (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={reviewingSubId === viewingSubReq.id}
                  onClick={async () => {
                    await handleReviewSubscriptionRequest(viewingSubReq, 'APPROVE');
                    closeReceiptModal();
                  }}
                  className="flex-1 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs cursor-pointer"
                >
                  Approve &amp; Activate ({viewingSubReq.durationDays || 30} Days)
                </button>
                <button
                  type="button"
                  onClick={closeReceiptModal}
                  className="py-2.5 px-4 rounded-xl bg-white/10 text-slate-300 text-xs font-semibold cursor-pointer"
                >
                  Close
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
