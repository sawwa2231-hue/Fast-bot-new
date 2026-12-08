import React from 'react';
import {
  Home,
  Bot,
  CreditCard,
  Wallet,
  Settings,
} from 'lucide-react';
import { motion } from 'motion/react';
import { useApp } from '../context/AppContext';
import { AppTab } from '../types';
import { soundFX } from '../utils/sound';
import { getPlanTheme } from '../utils/planTheme';

export const BottomNav: React.FC = () => {
  const { activeTab, setActiveTab, user } = useApp();
  const pt = getPlanTheme(user.plan);

  const tabs: { id: AppTab; label: string; icon: React.ElementType }[] = [
    { id: 'dashboard', label: 'Dashboard', icon: Home },
    { id: 'deployments', label: 'Bots', icon: Bot },
    { id: 'subscription', label: 'Plans', icon: CreditCard },
    { id: 'wallet', label: 'Wallet', icon: Wallet },
    { id: 'settings', label: 'Settings', icon: Settings },
  ];

  const handleTabClick = (id: AppTab) => {
    soundFX.playClick();
    setActiveTab(id);
  };

  return (
    <nav className={`fixed bottom-0 left-0 right-0 z-40 ${pt.bottomNavBg} backdrop-blur-2xl border-t ${pt.bottomNavBorder} px-2 py-2 transition-colors duration-300`}>
      <div className="max-w-md mx-auto flex items-center justify-around relative">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const isActive =
            activeTab === tab.id ||
            (tab.id === 'deployments' && (activeTab === 'business-bot' || activeTab === 'autoreply-bot')) ||
            (tab.id === 'subscription' && (activeTab === 'billing' || activeTab === 'pricing'));

          return (
            <button
              key={tab.id}
              onClick={() => handleTabClick(tab.id)}
              className={`relative flex flex-col items-center justify-center py-1 px-3 min-w-[56px] transition-all select-none whitespace-nowrap shrink-0 cursor-pointer ${
                isActive
                  ? pt.bottomNavActiveText
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {isActive && (
                <motion.div
                  layoutId="active-tab-glow"
                  className={`absolute -top-2 w-8 h-[3px] rounded-full ${pt.bottomNavActiveBar}`}
                  transition={{ type: 'spring', stiffness: 450, damping: 30 }}
                />
              )}

              <Icon
                className={`w-5 h-5 mb-1 transition-all duration-200 ${
                  isActive
                    ? `scale-110 ${pt.bottomNavActiveIconGlow}`
                    : ''
                }`}
              />
              <span
                className={`text-[11px] tracking-tight transition-colors ${
                  isActive ? pt.bottomNavActiveText : 'text-slate-400'
                }`}
              >
                {tab.label}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
};
