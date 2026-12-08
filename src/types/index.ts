export type AppTab = 
  | 'dashboard' 
  | 'deployments' 
  | 'autoreply-bot'
  | 'business-bot'
  | 'subscription'
  | 'templates' 
  | 'wallet' 
  | 'settings' 
  | 'billing' 
  | 'pricing' 
  | 'suggest' 
  | 'invite'
  | 'admin';

export interface PurchaseRequest {
  id: string;
  referenceId: string;
  customerId: string;
  customerEmail: string;
  customerName: string;
  itemType: 'plan' | 'coin_pack';
  itemName: string;
  planId?: 'pro' | 'business';
  coinAmount?: number;
  priceLkr: number;
  priceFormatted: string;
  status: 'PENDING' | 'APPROVED' | 'FULFILLED' | 'REJECTED' | 'CANCELLED';
  createdAt: string;
  updatedAt?: string;
  adminNote?: string;
  fulfilledBy?: string;
}

export interface AdminCustomer {
  id: string;
  email: string;
  username: string;
  plan: 'mini' | 'pro' | 'business';
  coins: number;
  isSuspended: boolean;
  botStatus: 'online' | 'offline' | 'none';
  createdAt: string;
  lastActive: string;
  isOnline?: boolean;
  avatarUrl?: string;
  adminNote?: string;
  mediaUsed?: number;
  aiUsed?: number;
  totalEarnedCoins?: number;
  totalSpentCoins?: number;
  planActivatedAt?: string;
  planExpiresAt?: string;
}

export interface AdminWalletTransaction {
  id: string;
  customerId: string;
  customerEmail?: string;
  customerName?: string;
  adminId?: string;
  type: 'ADD' | 'DEDUCT' | 'PURCHASE' | 'SPENT' | 'REDEEM';
  amount: number;
  previousBalance: number;
  newBalance: number;
  reason: string;
  date: string;
  status: 'COMPLETED';
}

export interface LiveCustomerMetrics {
  totalCustomers: number;
  miniUsers: number;
  proUsers: number;
  businessUsers: number;
  onlineCustomers: number;
  activeToday: number;
  newRegistrationsToday: number;
  pendingPurchases: number;
  totalCoinsInCirculation: number;
  totalCoinsEarned: number;
  totalCoinsSpent: number;
  systemHealth: string;
}

export interface AdminAuditLog {
  id: string;
  timestamp: string;
  adminEmail: string;
  action: string;
  details: string;
  targetId?: string;
}

export interface AdminOverviewStats {
  totalCustomers: number;
  activeCustomers: number;
  activeBots: number;
  offlineBots: number;
  connectedBotsOnline?: number;
  disconnectedBots?: number;
  totalPairedBots?: number;
  registeredBotsCount?: number;
  pairedWhatsAppAccounts?: number;
  planDistribution: { mini: number; pro: number; business: number };
  totalCoinsInCirculation: number;
  pendingPurchases: number;
  completedPurchases: number;
  failedPurchases: number;
  totalApprovedRevenueLkr?: number;
  pendingSubscriptionPayments?: number;
  activeProSubscriptions?: number;
  activeBusinessSubscriptions?: number;
  expiredSubscriptions?: number;
  systemHealth: string;
}

export interface PairedBotAccount {
  id: string;
  sessionId: string;
  baseUserId: string;
  pairedNumber: string;
  whatsappName?: string | null;
  connectionStatus: 'disconnected' | 'connecting' | 'qr_ready' | 'pairing_code_ready' | 'connected' | 'reconnecting';
  isOnline: boolean;
  isRegistered: boolean;
  botCategory: 'standard' | 'autoreply' | 'business';
  plan: 'mini' | 'pro' | 'business';
  botName: string;
  botMode: 'public' | 'private';
  prefix: string;
  ownerNumber: string;
  customerId?: string | null;
  customerName?: string | null;
  customerEmail?: string | null;
  customerCoins?: number | null;
  customerSuspended?: boolean;
  subscriptionPlan?: 'mini' | 'pro' | 'business';
  subscriptionStatus?: 'FREE' | 'ACTIVE' | 'EXPIRED';
  subscriptionExpiresAt?: string | null;
  subscriptionDaysRemaining?: number;
  uptimeSeconds: number;
  startedAt?: string | null;
  lastActive: string;
  totalMessagesReceived: number;
  totalCommandsExecuted: number;
  totalAiQueries?: number;
  autoRepliesSentCount?: number;
  voiceAutoRepliesSentCount?: number;
  activeGroupCount?: number;
  mediaRequestsUsed?: number;
  aiRequestsUsed?: number;
  singleReplyInfo?: {
    enabled: boolean;
    replyMode: 'once' | 'cooldown';
    cooldownMinutes: number;
    totalSent: number;
    uniqueCustomersCount: number;
    sendToGroups: boolean;
  } | null;
}

export interface PairedBotsSummary {
  onlineCount: number;
  totalCount: number;
  registeredCount: number;
  uniqueCustomersConnected: number;
  byCategory: {
    standard: number;
    autoreply: number;
    business: number;
  };
  byPlan: {
    mini: number;
    pro: number;
    business: number;
  };
}

export type ThemeMode = 'dark' | 'light' | 'system';

export interface UserProfile {
  username: string;
  email: string;
  isVerified: boolean;
  signInMethod: string;
  plan: 'mini' | 'pro' | 'business';
  ownedPlans?: ('mini' | 'pro' | 'business')[];
  botSlotsUsed: number;
  botSlotsTotal: number;
  avatarLetter: string;
  emailNotifications: boolean;
  productUpdates: boolean;
}

export interface PlanTierConfig {
  id: 'mini' | 'pro' | 'business';
  name: string;
  badge: string;
  priceCoins: number;
  slots: number;
  mediaDailyQuota: number;
  aiDailyQuota: number;
  isFree: boolean;
  description: string;
  features: string[];
}

export interface Transaction {
  id: string;
  title: string;
  date: string;
  amount: number;
  category?: 'deploy' | 'claim' | 'bonus' | 'purchase' | 'promo' | 'unlock';
}

export interface CoinPack {
  id: string;
  coins: number;
  priceLkr: number;
  priceKes: number;
  daysEstimate: number;
  maxBots: number;
  isBestValue?: boolean;
}

export interface BotDeployment {
  id: string;
  name: string;
  templateName: string;
  platform: 'WhatsApp' | 'Discord' | 'Telegram' | 'NodeJS' | 'Python';
  status: 'running' | 'stopped' | 'rebuilding' | 'deploying';
  uptime: string;
  cpu: number;
  ramUsedMb: number;
  ramMaxMb: number;
  port: number;
  region: string;
  env: Record<string, string>;
  logs: string[];
}

export interface BotTemplate {
  id: string;
  name: string;
  title: string;
  description: string;
  platform: 'WhatsApp' | 'Discord' | 'Telegram' | 'NodeJS';
  category: string;
  badge?: string;
  costCoins: number;
  repoUrl: string;
  defaultEnv: { key: string; defaultValue: string; description: string; required: boolean }[];
}

export interface AppNotification {
  id: string;
  title: string;
  message: string;
  time: string;
  read: boolean;
  type: 'info' | 'success' | 'warning';
}

export interface ToastItem {
  id: string;
  title?: string;
  message: string;
  type: 'success' | 'info' | 'error';
}

export interface PairingSession {
  phoneNumber: string;
  pairCode: string;
  status: 'idle' | 'generating' | 'ready' | 'linked';
  generatedAt: number;
  expiresInSeconds: number;
}

export interface ServerBotLog {
  id: string;
  timestamp: string;
  level: 'INFO' | 'WARN' | 'ERROR' | 'CMD';
  message: string;
}

export interface CallEventLog {
  id: string;
  from: string;
  timestamp: string;
  rejected: boolean;
  replied: boolean;
}

export interface ServerBotConfig {
  botName: string;
  ownerName?: string;
  botLogoUrl?: string;
  prefix: string;
  mode: 'public' | 'private';
  ownerNumber: string;
  autoReadStatus: boolean;
  plan: 'mini' | 'pro' | 'business';
  antiLink: boolean;
  antiSpam: boolean;
  welcomeMessage: boolean;
  welcomeTemplate: string;
  callDetectorEnabled: boolean;
  voiceAutoReplyEnabled: boolean;
  smartAutoReply?: boolean;
  channelAutoReact?: boolean;
  channelReactEmojis?: string;
  customGreetingSinhala?: string;
  customGreetingEnglish?: string;
}

export interface VoiceReply {
  id: string;
  name: string;
  triggers: string[];
  audioFileName: string;
  audioUrl: string;
  mimeType: string;
  fileSizeBytes: number;
  fileSizeFormatted: string;
  durationSeconds?: number;
  language: 'Sinhala' | 'English' | 'Both';
  enabled: boolean;
  scope: 'GLOBAL' | 'CUSTOMER';
  customerId?: string;
  customerEmail?: string;
  createdAt: string;
  updatedAt?: string;
  playCount: number;
  lastPlayedAt?: string;
}

export interface PlanQuotas {
  mediaRequestsUsed: number;
  mediaQuotaMax: number;
  aiRequestsUsed: number;
  aiQuotaMax: number;
  maxBotSlots: number;
  maxVoiceReplies?: number;
}

export interface ServerBotState {
  connectionStatus: 'disconnected' | 'connecting' | 'qr_ready' | 'pairing_code_ready' | 'connected' | 'reconnecting';
  isOnline: boolean;
  pairedNumber: string | null;
  qrCodeDataUrl: string | null;
  pairingCode: string | null;
  pairingPhone?: string | null;
  uptimeSeconds: number;
  startedAt: string | null;
  lastPingMs: number;
  totalMessagesReceived: number;
  totalCommandsExecuted: number;
  totalAiQueries: number;
  activeGroupCount: number;
  incomingCallsCount: number;
  callsRejectedCount: number;
  autoRepliesSentCount: number;
  voiceAutoRepliesSentCount: number;
  recentCalls: CallEventLog[];
  config: ServerBotConfig;
  quotas: PlanQuotas;
}

export interface BankDetailsConfig {
  bankName: string;
  accountName: string;
  accountNumber: string;
  branchName: string;
  swiftOrCode?: string;
  instructions: string;
}

export interface PackagePricesLkr {
  mini: number;
  pro: number;
  business: number;
}

export interface BillingPackageOption {
  id: string;
  tier?: 'mini' | 'pro' | 'business';
  name: string;
  priceLkr: number;
  durationDays: number;
  durationLabel: string;
  slots: number;
  tagline: string;
  enabled: boolean;
  features?: string[];
  isSystem?: boolean;
}

export interface BillingConfigData {
  bankDetails: BankDetailsConfig | null;
  packagePricesLkr: PackagePricesLkr;
  packages: BillingPackageOption[];
}

export interface SubscriptionSummary {
  userId: string;
  email: string;
  username: string;
  plan: 'mini' | 'pro' | 'business';
  status: 'FREE' | 'ACTIVE' | 'EXPIRED';
  activatedAt: string | null;
  expiresAt: string | null;
  downgradedAt?: string | null;
  paymentReference: string | null;
  paymentRequestId: string | null;
  daysRemaining: number;
  hoursRemaining: number;
  isExpiringSoon: boolean;
  renewalReminderMessage: string | null;
}

export interface ManualPaymentRequestItem {
  id: string;
  orderRef: string;
  userId: string;
  customerEmail: string;
  customerName: string;
  packageId: 'pro' | 'business';
  packageName?: string;
  durationDays?: number;
  expectedAmountLkr: number;
  transactionReference: string;
  normalizedTransactionRef?: string;
  paymentDate: string;
  receiptFileName: string;
  receiptMimeType: string;
  receiptSizeBytes: number;
  receiptUrl: string;
  notes?: string;
  status: 'PENDING' | 'APPROVED' | 'REJECTED';
  submittedAt: string;
  reviewedAt?: string | null;
  reviewedBy?: string | null;
  rejectionReason?: string | null;
  activatedUntil?: string | null;
}

export interface SubscriptionNotificationItem {
  id: string;
  userId: string;
  email: string;
  title: string;
  message: string;
  type: 'info' | 'success' | 'warning';
  createdAt: string;
  read: boolean;
}

export interface RevenueTimeBucket {
  label: string;
  dateKey: string;
  totalLkr: number;
  proLkr: number;
  businessLkr: number;
  count: number;
}

export interface RevenueAnalyticsBreakdown {
  totalApprovedLkr: number;
  dailyTodayLkr: number;
  weeklyTotalLkr: number;
  monthlyTotalLkr: number;
  proRevenueLkr: number;
  businessRevenueLkr: number;
  dailySeries: RevenueTimeBucket[];
  weeklySeries: RevenueTimeBucket[];
  monthlySeries: RevenueTimeBucket[];
}

export interface AdminSystemNotification {
  id: string;
  category: 'payment' | 'user' | 'expiry' | 'bot' | 'security';
  severity: 'info' | 'warning' | 'critical' | 'success';
  title: string;
  message: string;
  timestamp: string;
  read: boolean;
  actionTab?: string;
  meta?: Record<string, any>;
}

export interface AdminSubscriptionOverview {
  config: BillingConfigData;
  packages?: BillingPackageOption[];
  requests: ManualPaymentRequestItem[];
  subscriptions: SubscriptionSummary[];
  activeSubscriptions: SubscriptionSummary[];
  expiredSubscriptions: SubscriptionSummary[];
  revenue: {
    totalRevenueLkr: number;
    proRevenueLkr: number;
    businessRevenueLkr: number;
    approvedCount: number;
    pendingCount: number;
    rejectedCount: number;
    proActiveCount: number;
    businessActiveCount: number;
    expiredCount: number;
  };
  analytics?: RevenueAnalyticsBreakdown;
}

export type ChannelBoostActionMode = 'react' | 'follow' | 'both';
export type ChannelReactStrategy = 'all' | 'rotate' | 'random';
export type ChannelAutoFrequency = 'every_post' | 'one_daily';
export type ChannelBotPoolMode = 'ALL_ONLINE' | 'ADMIN_ONLY' | 'SELECTED';

export interface ChannelFleetBotItem {
  sessionId: string;
  pairedNumber: string;
  whatsappName: string | null;
  botName: string;
  botCategory: 'standard' | 'autoreply' | 'business';
  customerEmail: string | null;
  isAdminBot: boolean;
  isOnline: boolean;
}

export interface ChannelResolvedInfo {
  inputUrl: string;
  linkType: 'channel' | 'post';
  inviteCode: string | null;
  newsletterJid: string;
  channelName: string;
  subscribersCount: number | null;
  serverId: string | null;
  latestServerId: string | null;
}

export interface ChannelBoostBotLog {
  sessionId: string;
  phone: string;
  botName: string;
  followStatus: 'success' | 'failed' | 'skipped';
  reactStatus: 'success' | 'failed' | 'skipped';
  emojiUsed?: string;
  error?: string;
  timestamp: string;
}

export interface ChannelBoostJob {
  id: string;
  source: 'manual' | 'auto_rule';
  ruleId?: string;
  channelUrl: string;
  newsletterJid: string;
  channelName: string;
  postServerId: string | null;
  actionMode: ChannelBoostActionMode;
  emojis: string[];
  reactMode: ChannelReactStrategy;
  botPoolMode: ChannelBotPoolMode;
  delayMs: number;
  targetBotsCount: number;
  completedBots: number;
  followSuccessCount: number;
  followFailedCount: number;
  reactSuccessCount: number;
  reactFailedCount: number;
  status: 'running' | 'completed' | 'stopped' | 'failed';
  errorMessage?: string;
  createdBy: string;
  createdAt: string;
  finishedAt?: string | null;
  botLogs: ChannelBoostBotLog[];
}

export interface ChannelAutoReactRule {
  id: string;
  channelUrl: string;
  inviteCode: string | null;
  newsletterJid: string;
  channelName: string;
  frequency: ChannelAutoFrequency;
  emojis: string[];
  reactMode: ChannelReactStrategy;
  botPoolMode: ChannelBotPoolMode;
  selectedSessionIds: string[];
  maxBots: number;
  delayMs: number;
  autoFollowOnPost: boolean;
  enabled: boolean;
  rotateCursor: number;
  lastTriggeredDateKey: string | null;
  lastPostServerId: string | null;
  totalPostsReacted: number;
  totalReactionsSent: number;
  createdBy: string;
  createdAt: string;
  lastTriggeredAt?: string | null;
}

export interface ChannelBoostStats {
  totalFollowsSent: number;
  totalReactionsSent: number;
  totalJobsRun: number;
  completedJobs: number;
  activeAutoRulesCount: number;
  totalAutoRulesCount: number;
  onlineFleetCount: number;
  successRatePercent: number;
}

export interface ChannelBoostDashboardState {
  fleetBots: ChannelFleetBotItem[];
  stats: ChannelBoostStats;
  autoRules: ChannelAutoReactRule[];
  history: ChannelBoostJob[];
  activeJob: ChannelBoostJob | null;
}


