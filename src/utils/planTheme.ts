export type PlanThemeId = 'mini' | 'pro' | 'business';

export interface PlanThemeTokens {
  id: PlanThemeId;
  label: string;
  // Root App Canvas & Ambient Glows
  appBg: string;
  selectionCls: string;
  orb1Bg: string;
  orb2Bg: string;
  orb3Bg: string;
  // Header
  headerBg: string;
  headerBorder: string;
  headerLaserLine: string;
  logoBorder: string;
  brandAccentText: string;
  subChipCls: string;
  subChipIconText: string;
  // Bottom Nav
  bottomNavBg: string;
  bottomNavBorder: string;
  bottomNavActiveText: string;
  bottomNavActiveBar: string;
  bottomNavActiveIconGlow: string;
  // Sidebar Drawer
  sidebarBg: string;
  sidebarBorder: string;
  sidebarActiveItem: string;
  sidebarActiveIcon: string;
  // Dashboard Hero & Surfaces
  heroBorderGradient: string;
  heroShadow: string;
  heroInnerBg: string;
  heroOrbTop: string;
  heroOrbBottom: string;
  heroBadgeCls: string;
  heroBadgeIcon: string;
  heroAccentWord: string;
  heroGradientWord: string;
  primaryCtaBtn: string;
  // Cards & Borders
  surfaceCardBg: string;
  surfaceCardBorder: string;
  surfaceCardHoverBorder: string;
  statusCardBg: string;
  statusCardBorder: string;
  iconBoxBg: string;
  iconBoxBorder: string;
  iconAccentText: string;
  // Progress Bars
  mediaBarGradient: string;
  aiBarGradient: string;
  // Accent Text / Links
  accentText: string;
  accentTextHover: string;
  accentOutlineBtn: string;
  accentSolidBtn: string;
  featuredCardBorder: string;
  featuredBadge: string;
  // Hologram SVG Palette
  hologramPrimary: string;
  hologramSecondary: string;
  hologramTertiary: string;
  hologramOnlineEye: string;
  hologramPedestalStroke: string;
  hologramVisorStroke: string;
  hologramShadow: string;
  hologramGlowBg: string;
  hologramGlowOnlineBg: string;
}

const MINI_THEME: PlanThemeTokens = {
  id: 'mini',
  label: 'MINI',
  appBg: 'bg-[#020612]',
  selectionCls: 'selection:bg-cyan-500/30 selection:text-cyan-300',
  orb1Bg: 'bg-cyan-500/10',
  orb2Bg: 'bg-blue-600/10',
  orb3Bg: 'bg-indigo-600/10',

  headerBg: 'bg-[#040814]/90',
  headerBorder: 'border-[#0f1d32]',
  headerLaserLine: 'bg-gradient-to-r from-blue-500/30 via-cyan-400 to-emerald-400/30 shadow-[0_0_12px_rgba(0,240,255,0.8)]',
  logoBorder: 'border-cyan-400/60 shadow-[0_0_15px_rgba(0,240,255,0.4)]',
  brandAccentText: 'text-cyan-400 group-hover:text-cyan-300 drop-shadow-[0_0_10px_rgba(0,240,255,0.5)]',
  subChipCls: 'border-cyan-500/35 bg-[#081222] hover:border-cyan-400 text-cyan-300',
  subChipIconText: 'text-cyan-400',

  bottomNavBg: 'bg-[#040814]/95',
  bottomNavBorder: 'border-[#101E34]',
  bottomNavActiveText: 'text-cyan-400 font-bold',
  bottomNavActiveBar: 'bg-cyan-400 shadow-[0_0_12px_rgba(0,240,255,0.9)]',
  bottomNavActiveIconGlow: 'text-cyan-400 drop-shadow-[0_0_8px_rgba(0,240,255,0.7)]',

  sidebarBg: 'bg-[#060C18]/98',
  sidebarBorder: 'border-[#101E34]',
  sidebarActiveItem: 'border border-cyan-500/70 bg-cyan-950/30 text-cyan-400 shadow-[0_0_20px_rgba(6,182,212,0.15)] font-bold',
  sidebarActiveIcon: 'text-cyan-400',

  heroBorderGradient: 'bg-gradient-to-r from-blue-500/50 via-cyan-400/60 to-emerald-400/50',
  heroShadow: 'shadow-[0_0_35px_rgba(0,240,255,0.2)]',
  heroInnerBg: 'bg-gradient-to-br from-[#060c18] via-[#040813] to-[#081224]',
  heroOrbTop: 'bg-cyan-500/15',
  heroOrbBottom: 'bg-blue-500/20',
  heroBadgeCls: 'bg-cyan-950/60 border-cyan-400/50 text-cyan-300 shadow-[0_0_12px_rgba(0,240,255,0.25)]',
  heroBadgeIcon: 'text-cyan-400',
  heroAccentWord: 'text-[#00F0FF] drop-shadow-[0_0_15px_rgba(0,240,255,0.7)]',
  heroGradientWord: 'from-cyan-300 via-sky-300 to-blue-400 drop-shadow-[0_0_15px_rgba(56,189,248,0.5)]',
  primaryCtaBtn: 'bg-gradient-to-r from-[#00F0FF] via-[#00E1FF] to-[#00C8FF] hover:from-[#38BDF8] hover:to-[#00F0FF] text-slate-950 shadow-[0_0_25px_rgba(0,240,255,0.55)]',

  surfaceCardBg: 'bg-[#060C18]',
  surfaceCardBorder: 'border-[#101E34]',
  surfaceCardHoverBorder: 'hover:border-cyan-500/35',
  statusCardBg: 'bg-gradient-to-r from-[#060C18] via-[#050A16] to-[#091528]',
  statusCardBorder: 'border-cyan-500/40',
  iconBoxBg: 'bg-[#091526]',
  iconBoxBorder: 'border-[#132640]',
  iconAccentText: 'text-cyan-400',

  mediaBarGradient: 'bg-gradient-to-r from-cyan-500 to-blue-500',
  aiBarGradient: 'bg-gradient-to-r from-sky-500 to-indigo-500',

  accentText: 'text-cyan-400',
  accentTextHover: 'hover:text-cyan-300',
  accentOutlineBtn: 'bg-cyan-500/10 hover:bg-cyan-500/20 border-cyan-500/35 text-cyan-300',
  accentSolidBtn: 'bg-cyan-500 hover:bg-cyan-400 text-slate-950',
  featuredCardBorder: 'border-cyan-500/30',
  featuredBadge: 'bg-cyan-500/20 text-cyan-300',

  hologramPrimary: '#00F0FF',
  hologramSecondary: '#3B82F6',
  hologramTertiary: '#38BDF8',
  hologramOnlineEye: '#34D399',
  hologramPedestalStroke: '#0284C7',
  hologramVisorStroke: '#1E3A8A',
  hologramShadow: 'drop-shadow-[0_0_20px_rgba(6,182,212,0.6)]',
  hologramGlowBg: 'radial-gradient(circle, rgba(59,130,246,0.35) 0%, rgba(0,240,255,0.22) 60%, transparent 80%)',
  hologramGlowOnlineBg: 'radial-gradient(circle, rgba(16,185,129,0.35) 0%, rgba(6,182,212,0.2) 60%, transparent 80%)',
};

const PRO_THEME: PlanThemeTokens = {
  id: 'pro',
  label: 'PRO',
  appBg: 'bg-[#070312]',
  selectionCls: 'selection:bg-fuchsia-500/30 selection:text-fuchsia-200',
  orb1Bg: 'bg-purple-600/15',
  orb2Bg: 'bg-fuchsia-600/12',
  orb3Bg: 'bg-violet-700/12',

  headerBg: 'bg-[#0a0518]/90',
  headerBorder: 'border-purple-900/45',
  headerLaserLine: 'bg-gradient-to-r from-purple-500/40 via-fuchsia-400 to-pink-500/40 shadow-[0_0_14px_rgba(217,70,239,0.85)]',
  logoBorder: 'border-fuchsia-400/70 shadow-[0_0_16px_rgba(217,70,239,0.45)]',
  brandAccentText: 'text-fuchsia-400 group-hover:text-fuchsia-300 drop-shadow-[0_0_10px_rgba(217,70,239,0.55)]',
  subChipCls: 'border-purple-500/45 bg-[#120926] hover:border-fuchsia-400 text-fuchsia-300',
  subChipIconText: 'text-fuchsia-400',

  bottomNavBg: 'bg-[#0a0518]/95',
  bottomNavBorder: 'border-purple-900/45',
  bottomNavActiveText: 'text-fuchsia-400 font-bold',
  bottomNavActiveBar: 'bg-fuchsia-400 shadow-[0_0_12px_rgba(217,70,239,0.95)]',
  bottomNavActiveIconGlow: 'text-fuchsia-400 drop-shadow-[0_0_8px_rgba(217,70,239,0.75)]',

  sidebarBg: 'bg-[#0b061a]/98',
  sidebarBorder: 'border-purple-900/45',
  sidebarActiveItem: 'border border-fuchsia-500/70 bg-fuchsia-950/35 text-fuchsia-300 shadow-[0_0_20px_rgba(217,70,239,0.2)] font-bold',
  sidebarActiveIcon: 'text-fuchsia-400',

  heroBorderGradient: 'bg-gradient-to-r from-purple-500/65 via-fuchsia-400/75 to-pink-500/65',
  heroShadow: 'shadow-[0_0_38px_rgba(192,38,211,0.25)]',
  heroInnerBg: 'bg-gradient-to-br from-[#0e071e] via-[#080415] to-[#15082a]',
  heroOrbTop: 'bg-purple-500/25',
  heroOrbBottom: 'bg-pink-500/20',
  heroBadgeCls: 'bg-purple-950/75 border-fuchsia-400/60 text-fuchsia-200 shadow-[0_0_12px_rgba(217,70,239,0.3)]',
  heroBadgeIcon: 'text-fuchsia-300',
  heroAccentWord: 'text-[#E879F9] drop-shadow-[0_0_15px_rgba(232,121,249,0.75)]',
  heroGradientWord: 'from-purple-300 via-fuchsia-300 to-pink-300 drop-shadow-[0_0_15px_rgba(236,72,153,0.55)]',
  primaryCtaBtn: 'bg-gradient-to-r from-[#E879F9] via-[#D946EF] to-[#A855F7] hover:from-[#F0ABFC] hover:to-[#C084FC] text-slate-950 shadow-[0_0_25px_rgba(217,70,239,0.55)]',

  surfaceCardBg: 'bg-[#0b061a]',
  surfaceCardBorder: 'border-[#251745]',
  surfaceCardHoverBorder: 'hover:border-fuchsia-500/45',
  statusCardBg: 'bg-gradient-to-r from-[#0c061c] via-[#080515] to-[#160a2c]',
  statusCardBorder: 'border-fuchsia-500/45',
  iconBoxBg: 'bg-[#160d2e]',
  iconBoxBorder: 'border-[#2e1c59]',
  iconAccentText: 'text-fuchsia-400',

  mediaBarGradient: 'bg-gradient-to-r from-purple-500 to-fuchsia-500',
  aiBarGradient: 'bg-gradient-to-r from-fuchsia-500 to-pink-500',

  accentText: 'text-fuchsia-400',
  accentTextHover: 'hover:text-fuchsia-300',
  accentOutlineBtn: 'bg-fuchsia-500/15 hover:bg-fuchsia-500/25 border-fuchsia-500/45 text-fuchsia-300',
  accentSolidBtn: 'bg-gradient-to-r from-fuchsia-400 to-purple-500 hover:from-fuchsia-300 hover:to-purple-400 text-slate-950',
  featuredCardBorder: 'border-fuchsia-500/35',
  featuredBadge: 'bg-fuchsia-500/20 text-fuchsia-300',

  hologramPrimary: '#E879F9',
  hologramSecondary: '#A855F7',
  hologramTertiary: '#F472B6',
  hologramOnlineEye: '#34D399',
  hologramPedestalStroke: '#9333EA',
  hologramVisorStroke: '#581C87',
  hologramShadow: 'drop-shadow-[0_0_20px_rgba(217,70,239,0.65)]',
  hologramGlowBg: 'radial-gradient(circle, rgba(168,85,247,0.38) 0%, rgba(236,72,153,0.24) 60%, transparent 80%)',
  hologramGlowOnlineBg: 'radial-gradient(circle, rgba(16,185,129,0.35) 0%, rgba(217,70,239,0.22) 60%, transparent 80%)',
};

const BUSINESS_THEME: PlanThemeTokens = {
  id: 'business',
  label: 'BUSINESS',
  appBg: 'bg-[#070502]',
  selectionCls: 'selection:bg-amber-500/30 selection:text-amber-200',
  orb1Bg: 'bg-amber-500/12',
  orb2Bg: 'bg-yellow-600/10',
  orb3Bg: 'bg-orange-600/10',

  headerBg: 'bg-[#0b0803]/92',
  headerBorder: 'border-amber-500/25',
  headerLaserLine: 'bg-gradient-to-r from-amber-600/40 via-amber-400 to-yellow-300/40 shadow-[0_0_14px_rgba(251,191,36,0.85)]',
  logoBorder: 'border-amber-400/75 shadow-[0_0_16px_rgba(251,191,36,0.45)]',
  brandAccentText: 'text-amber-400 group-hover:text-amber-300 drop-shadow-[0_0_10px_rgba(251,191,36,0.55)]',
  subChipCls: 'border-amber-500/45 bg-[#161005] hover:border-amber-400 text-amber-300',
  subChipIconText: 'text-amber-400',

  bottomNavBg: 'bg-[#0b0803]/95',
  bottomNavBorder: 'border-amber-500/25',
  bottomNavActiveText: 'text-amber-400 font-bold',
  bottomNavActiveBar: 'bg-amber-400 shadow-[0_0_12px_rgba(251,191,36,0.95)]',
  bottomNavActiveIconGlow: 'text-amber-400 drop-shadow-[0_0_8px_rgba(251,191,36,0.75)]',

  sidebarBg: 'bg-[#0d0a04]/98',
  sidebarBorder: 'border-amber-500/25',
  sidebarActiveItem: 'border border-amber-400/75 bg-amber-950/35 text-amber-300 shadow-[0_0_20px_rgba(251,191,36,0.2)] font-bold',
  sidebarActiveIcon: 'text-amber-400',

  heroBorderGradient: 'bg-gradient-to-r from-amber-600/70 via-yellow-400/80 to-orange-500/70',
  heroShadow: 'shadow-[0_0_38px_rgba(245,158,11,0.25)]',
  heroInnerBg: 'bg-gradient-to-br from-[#120d04] via-[#090703] to-[#1a1306]',
  heroOrbTop: 'bg-amber-500/20',
  heroOrbBottom: 'bg-yellow-500/18',
  heroBadgeCls: 'bg-amber-950/75 border-amber-400/60 text-amber-200 shadow-[0_0_12px_rgba(251,191,36,0.3)]',
  heroBadgeIcon: 'text-amber-300',
  heroAccentWord: 'text-[#FBBF24] drop-shadow-[0_0_15px_rgba(251,191,36,0.75)]',
  heroGradientWord: 'from-amber-200 via-yellow-300 to-orange-300 drop-shadow-[0_0_15px_rgba(245,158,11,0.55)]',
  primaryCtaBtn: 'bg-gradient-to-r from-[#FDE047] via-[#FBBF24] to-[#D97706] hover:from-[#FEF08A] hover:to-[#F59E0B] text-slate-950 shadow-[0_0_25px_rgba(251,191,36,0.55)]',

  surfaceCardBg: 'bg-[#0d0a04]',
  surfaceCardBorder: 'border-[#2c210d]',
  surfaceCardHoverBorder: 'hover:border-amber-400/45',
  statusCardBg: 'bg-gradient-to-r from-[#100b04] via-[#0a0803] to-[#1a1306]',
  statusCardBorder: 'border-amber-400/45',
  iconBoxBg: 'bg-[#1a1307]',
  iconBoxBorder: 'border-[#3d2c10]',
  iconAccentText: 'text-amber-400',

  mediaBarGradient: 'bg-gradient-to-r from-amber-400 to-yellow-500',
  aiBarGradient: 'bg-gradient-to-r from-yellow-400 to-orange-500',

  accentText: 'text-amber-400',
  accentTextHover: 'hover:text-amber-300',
  accentOutlineBtn: 'bg-amber-500/15 hover:bg-amber-500/25 border-amber-400/45 text-amber-300',
  accentSolidBtn: 'bg-gradient-to-r from-amber-400 to-yellow-500 hover:from-amber-300 hover:to-yellow-400 text-slate-950',
  featuredCardBorder: 'border-amber-500/35',
  featuredBadge: 'bg-amber-500/20 text-amber-300',

  hologramPrimary: '#FBBF24',
  hologramSecondary: '#D97706',
  hologramTertiary: '#FDE047',
  hologramOnlineEye: '#34D399',
  hologramPedestalStroke: '#B45309',
  hologramVisorStroke: '#78350F',
  hologramShadow: 'drop-shadow-[0_0_20px_rgba(251,191,36,0.65)]',
  hologramGlowBg: 'radial-gradient(circle, rgba(251,191,36,0.38) 0%, rgba(217,119,6,0.24) 60%, transparent 80%)',
  hologramGlowOnlineBg: 'radial-gradient(circle, rgba(16,185,129,0.35) 0%, rgba(251,191,36,0.22) 60%, transparent 80%)',
};

export function getPlanTheme(plan?: string | null): PlanThemeTokens {
  if (plan === 'business') return BUSINESS_THEME;
  if (plan === 'pro') return PRO_THEME;
  return MINI_THEME;
}
