import React, { useState } from 'react';
import {
  AlertTriangle,
  ArrowUpRight,
  Bell,
  Bot,
  CheckCheck,
  CreditCard,
  ShieldAlert,
  Users,
} from 'lucide-react';
import { AdminSystemNotification } from '../../types';

interface AdminNotificationsViewProps {
  notifications: AdminSystemNotification[];
  onMarkRead: (ids: string[] | 'ALL') => Promise<void>;
  onNavigate: (tab: string) => void;
}

export const AdminNotificationsView: React.FC<AdminNotificationsViewProps> = ({
  notifications,
  onMarkRead,
  onNavigate,
}) => {
  const [category, setCategory] = useState<'ALL' | 'payment' | 'user' | 'expiry' | 'bot' | 'security'>('ALL');
  const [markingAll, setMarkingAll] = useState(false);

  const unreadCount = notifications.filter((n) => !n.read).length;
  const filtered = notifications.filter((n) => category === 'ALL' || n.category === category);

  const getCategoryIcon = (cat: AdminSystemNotification['category']) => {
    switch (cat) {
      case 'payment':
        return <CreditCard className="w-4 h-4 text-amber-400" />;
      case 'user':
        return <Users className="w-4 h-4 text-[#00F0FF]" />;
      case 'expiry':
        return <AlertTriangle className="w-4 h-4 text-rose-400" />;
      case 'bot':
        return <Bot className="w-4 h-4 text-purple-400" />;
      default:
        return <ShieldAlert className="w-4 h-4 text-cyan-300" />;
    }
  };

  return (
    <div className="space-y-5">
      <div className="rounded-2xl border border-purple-500/25 bg-[#060C18] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h3 className="text-base font-bold text-white flex items-center gap-2">
            <Bell className="w-5 h-5 text-purple-400" />
            <span>Admin Notification Center</span>
          </h3>
          <p className="text-xs text-slate-400 mt-0.5">
            {unreadCount} unread operational alerts from payments, registrations, expirations, and bots.
          </p>
        </div>

        <button
          type="button"
          disabled={unreadCount === 0 || markingAll}
          onClick={async () => {
            setMarkingAll(true);
            await onMarkRead('ALL');
            setMarkingAll(false);
          }}
          className="px-4 py-2 rounded-xl border border-cyan-500/40 bg-cyan-500/15 hover:bg-cyan-500/25 text-cyan-300 text-xs font-semibold inline-flex items-center gap-1.5 self-start sm:self-auto cursor-pointer disabled:opacity-40"
        >
          <CheckCheck className="w-4 h-4" />
          <span>{markingAll ? 'Marking...' : 'Mark All Read'}</span>
        </button>
      </div>

      {/* Category Filter */}
      <div className="flex flex-wrap items-center gap-2 text-xs font-mono">
        {(
          [
            { id: 'ALL', label: `All (${notifications.length})` },
            {
              id: 'payment',
              label: `Payments (${notifications.filter((n) => n.category === 'payment').length})`,
            },
            {
              id: 'user',
              label: `New Users (${notifications.filter((n) => n.category === 'user').length})`,
            },
            {
              id: 'expiry',
              label: `Expirations (${notifications.filter((n) => n.category === 'expiry').length})`,
            },
            {
              id: 'bot',
              label: `Bot Alerts (${notifications.filter((n) => n.category === 'bot').length})`,
            },
            {
              id: 'security',
              label: `Security (${notifications.filter((n) => n.category === 'security').length})`,
            },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setCategory(tab.id)}
            className={`px-3 py-1.5 rounded-xl cursor-pointer ${
              category === tab.id
                ? 'bg-[#00F0FF] text-slate-950 font-bold'
                : 'bg-[#060C18] text-slate-400 border border-white/10 hover:text-white'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Notifications List */}
      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-white/10 bg-[#060C18] p-12 text-center text-xs text-slate-500 font-mono">
          No alerts recorded in this category.
        </div>
      ) : (
        <div className="space-y-2.5">
          {filtered.map((n) => (
            <div
              key={n.id}
              className={`rounded-2xl border p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-colors ${
                n.read
                  ? 'border-white/5 bg-[#060C18]/70 opacity-75'
                  : n.severity === 'critical'
                  ? 'border-rose-500/40 bg-[#081224]'
                  : n.severity === 'warning'
                  ? 'border-amber-400/35 bg-[#081224]'
                  : 'border-cyan-500/30 bg-[#081224]'
              }`}
            >
              <div className="flex items-start gap-3 min-w-0">
                <div className="mt-0.5 shrink-0">{getCategoryIcon(n.category)}</div>
                <div className="min-w-0 space-y-0.5">
                  <div className="flex items-center gap-2">
                    {!n.read && <span className="w-2 h-2 rounded-full bg-[#00F0FF] shrink-0" />}
                    <span className="text-xs font-bold text-white">{n.title}</span>
                  </div>
                  <p className="text-xs text-slate-300 leading-relaxed">{n.message}</p>
                  <div className="text-[10px] font-mono text-slate-500">
                    {new Date(n.timestamp).toLocaleString()}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                {!n.read && (
                  <button
                    type="button"
                    onClick={() => void onMarkRead([n.id])}
                    className="px-3 py-1.5 rounded-lg border border-white/10 bg-white/5 hover:bg-white/10 text-slate-300 text-xs font-mono cursor-pointer"
                  >
                    Mark Read
                  </button>
                )}
                {n.actionTab && (
                  <button
                    type="button"
                    onClick={() => onNavigate(n.actionTab!)}
                    className="px-3 py-1.5 rounded-lg border border-cyan-500/35 bg-cyan-500/15 hover:bg-cyan-500/25 text-cyan-300 text-xs font-mono font-semibold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <span>Open</span>
                    <ArrowUpRight className="w-3 h-3" />
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
