export interface PanelLogoPreset {
  id: string;
  label: string;
  brand: string;
  platformHint: 'android' | 'ios' | 'pc' | 'android_ios' | 'glory_bot';
  url: string;
}

export const PANEL_LOGO_ASSETS = {
  abcdNonRoot: '/assets/aistudio/IMG_20261010_172849_200_af91dc1c.jpg',
  abcdApkModSpecial: '/assets/aistudio/IMG_20261202_135735_606_b7d305a3.jpg',
  migulMoniteIos: '/assets/aistudio/IMG_20261202_135735_648_dc51765e.jpg',
  migulMoniteSquare: '/assets/aistudio/IMG_20261202_135734_896_4b3cefb4.jpg',
  migulMenuOb54: '/assets/aistudio/IMG_20260910_144519_192_54ceb3c0.jpg',
  hgCheatSafeApkMod: '/assets/aistudio/IMG_20261018_170956_335_c0f392de.jpg',
  hgCheatSafeNormal: '/assets/aistudio/IMG_20261010_174445_853_5f5dca98.jpg',
  hgCheatsProxy: '/assets/aistudio/IMG_20261202_135743_846_b113af8a.jpg',
  hgPrimeProxy: '/assets/aistudio/IMG_20261202_135744_302_0b217e39.jpg',
  dripClientApkMod: '/assets/aistudio/IMG_20261011_140630_703_7a629e30.jpg',
  ffh4xAndroidMod: '/assets/aistudio/IMG_20260924_145814_798_3748a00c.jpg',
  balaModMainId: '/assets/aistudio/IMG_20261202_135735_043_a290fb28.jpg',
  balaModMenuPro: '/assets/aistudio/IMG_20260922_095624_835_a75b71b5.jpg',
  reaperXProRoot: '/assets/aistudio/IMG_20261202_135735_377_db0cdc07.jpg',
  rapidCoreRoot: '/assets/aistudio/IMG_20261202_135735_032_a4f9e9f0.jpg',
  xregModApk: '/assets/aistudio/IMG_20261202_135735_138_0450681a.jpg',
  ghostEliteRoot: '/assets/aistudio/IMG_20261202_135735_655_c9635dbe.jpg',
  aimHackAndroidIos: '/assets/aistudio/IMG_20261202_135743_471_03a542e9.jpg',
  silentProxyAimkill: '/assets/aistudio/IMG_20261202_135744_074_52d1ca37.jpg',
  silentCheatsApkMod: '/assets/aistudio/IMG_20261202_135734_970_c5cf80ea.jpg',
  silentCheatsSafeMode: '/assets/aistudio/IMG_20260910_144451_922_7150f8a6.jpg',
  veloraIosExternal: '/assets/aistudio/IMG_20261202_135743_874_0397bc27.jpg',
  dustuAimkillPc: '/assets/aistudio/IMG_20261202_135743_497_2ba1bceb.jpg',
  trolModzAndroidIos: '/assets/aistudio/IMG_20261202_135743_794_c263e484.jpg',
  ninjaEngine8bp: '/assets/aistudio/IMG_20260911_143513_254_2_45dcf63c.jpg',
  guildGloryBotFf: '/assets/aistudio/IMG_20261202_135743_774_6e69cdfc.jpg',
  patoTeamRegeditProxy: '/assets/aistudio/IMG_20261202_135744_248_71b4586e.jpg',
  hexBladeVpn: '/assets/aistudio/IMG_20261002_210607_930_b80dd47f.jpg',
} as const;

export const PANEL_LOGO_PRESETS: PanelLogoPreset[] = [
  { id: 'drip-client', label: 'Drip Client APKMod', brand: 'DRIP CLIENT', platformHint: 'android_ios', url: PANEL_LOGO_ASSETS.dripClientApkMod },
  { id: 'bala-mod-main', label: 'Bala Mod Main ID', brand: 'BALAMOD', platformHint: 'android', url: PANEL_LOGO_ASSETS.balaModMainId },
  { id: 'bala-mod-pro', label: 'Bala Mod Menu Pro', brand: 'BALAMOD PRO', platformHint: 'android', url: PANEL_LOGO_ASSETS.balaModMenuPro },
  { id: 'hg-safe-apk', label: 'HG Cheat Safe APKMod', brand: 'HG CHEATS', platformHint: 'android', url: PANEL_LOGO_ASSETS.hgCheatSafeApkMod },
  { id: 'hg-safe-normal', label: 'HG Cheat Safe Normal V1', brand: 'HG SAFE NORMAL', platformHint: 'android', url: PANEL_LOGO_ASSETS.hgCheatSafeNormal },
  { id: 'hg-proxy', label: 'HG Cheats Proxy', brand: 'HG PROXY', platformHint: 'android', url: PANEL_LOGO_ASSETS.hgCheatsProxy },
  { id: 'hg-prime-proxy', label: 'HG Prime Proxy New', brand: 'HG PRIME', platformHint: 'android', url: PANEL_LOGO_ASSETS.hgPrimeProxy },
  { id: 'abcd-non-root', label: 'ABCD Panel Non Root', brand: 'ABCD', platformHint: 'android', url: PANEL_LOGO_ASSETS.abcdNonRoot },
  { id: 'abcd-special', label: 'ABCD Panell APKMod Special', brand: 'ABCD SPECIAL', platformHint: 'android', url: PANEL_LOGO_ASSETS.abcdApkModSpecial },
  { id: 'xreg-mod', label: 'XREG Mod APK', brand: 'XREG', platformHint: 'android_ios', url: PANEL_LOGO_ASSETS.xregModApk },
  { id: 'rapid-core', label: 'Rapid Core Injector / Root', brand: 'RAPID CORE', platformHint: 'android', url: PANEL_LOGO_ASSETS.rapidCoreRoot },
  { id: 'reaper-x-pro', label: 'Reaper X Pro Root', brand: 'REAPER X', platformHint: 'android', url: PANEL_LOGO_ASSETS.reaperXProRoot },
  { id: 'ghost-elite', label: 'Ghost Elite Streamer Root', brand: 'GHOST ELITE', platformHint: 'android', url: PANEL_LOGO_ASSETS.ghostEliteRoot },
  { id: 'silent-proxy', label: 'Silent Proxy Aimkill', brand: 'SILENT PROXY', platformHint: 'android', url: PANEL_LOGO_ASSETS.silentProxyAimkill },
  { id: 'silent-cheats', label: 'Silent Cheats APKMod', brand: 'SILENT CHEATS', platformHint: 'android', url: PANEL_LOGO_ASSETS.silentCheatsApkMod },
  { id: 'silent-safe', label: 'Silent Cheats Safe Mode', brand: 'SILENT SAFE', platformHint: 'android', url: PANEL_LOGO_ASSETS.silentCheatsSafeMode },
  { id: 'velora-ios', label: 'Velora iOS External', brand: 'VELORA', platformHint: 'ios', url: PANEL_LOGO_ASSETS.veloraIosExternal },
  { id: 'migul-monite', label: 'Migul-Monite iOS Pro', brand: 'MIGUL MONITE', platformHint: 'ios', url: PANEL_LOGO_ASSETS.migulMoniteIos },
  { id: 'migul-ob54', label: 'Menu Migul Hack FF', brand: 'MIGUL', platformHint: 'ios', url: PANEL_LOGO_ASSETS.migulMenuOb54 },
  { id: 'migul-monite-sq', label: 'Migul-Monite Pro Alt', brand: 'MONITE', platformHint: 'ios', url: PANEL_LOGO_ASSETS.migulMoniteSquare },
  { id: 'aim-hack', label: 'Aim Hack Android + iOS', brand: 'AIM HACK', platformHint: 'android_ios', url: PANEL_LOGO_ASSETS.aimHackAndroidIos },
  { id: 'trol-modz', label: 'Free Fire Trol Modz', brand: 'TROL MODZ', platformHint: 'android_ios', url: PANEL_LOGO_ASSETS.trolModzAndroidIos },
  { id: 'ffh4x-mod', label: 'FFH4X Android APK Mod', brand: 'FFH4X', platformHint: 'android', url: PANEL_LOGO_ASSETS.ffh4xAndroidMod },
  { id: 'pato-team', label: 'Pato Team Regedit Proxy', brand: 'PATO TEAM', platformHint: 'android', url: PANEL_LOGO_ASSETS.patoTeamRegeditProxy },
  { id: 'hex-blade-vpn', label: 'Hex Blade VPN Panel', brand: 'HEX BLADE', platformHint: 'android', url: PANEL_LOGO_ASSETS.hexBladeVpn },
  { id: 'dustu-pc', label: 'Dustu Aimkill PC', brand: 'DUSTU PC', platformHint: 'pc', url: PANEL_LOGO_ASSETS.dustuAimkillPc },
  { id: 'ninja-8bp', label: 'Ninja Engine 8BP', brand: 'NINJA 8BP', platformHint: 'android_ios', url: PANEL_LOGO_ASSETS.ninjaEngine8bp },
  { id: 'guild-glory', label: 'Guild Glory Bot FF', brand: 'GUILD GLORY', platformHint: 'glory_bot', url: PANEL_LOGO_ASSETS.guildGloryBotFf },
];

function stableHash(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

function pickDeterministic(key: string, pool: string[]): string {
  if (!pool.length) return PANEL_LOGO_ASSETS.dripClientApkMod;
  return pool[stableHash(key) % pool.length];
}

/**
 * Resolves the best matching uploaded banner/logo URL for any panel name
 * (covers all 47 DripClient synced panels + default manual panels).
 */
export function resolveDefaultPanelLogo(
  name: string,
  category?: string,
  platform?: string
): string {
  const rawName = String(name || '').trim();
  const upper = rawName.toUpperCase();
  const compact = upper.replace(/[^A-Z0-9]/g, '');
  const upperCat = String(category || '').toUpperCase();
  const lowerPlat = String(platform || '').toLowerCase();

  // 1. Exact & High-Priority Brand / Variant Matches
  if (upper.includes('GUILD GLORY') || upper.includes('GLORY BOT') || lowerPlat === 'glory_bot') {
    return PANEL_LOGO_ASSETS.guildGloryBotFf;
  }

  if (
    upper.includes('NINJA') ||
    upper.includes('8BP') ||
    upper.includes('8 BALL') ||
    compact.includes('8BALL') ||
    upper.includes('POOL')
  ) {
    return PANEL_LOGO_ASSETS.ninjaEngine8bp;
  }

  if (upper.includes('DUSTU')) {
    return PANEL_LOGO_ASSETS.dustuAimkillPc;
  }

  if (upper.includes('TROL') || upper.includes('TROLL')) {
    return PANEL_LOGO_ASSETS.trolModzAndroidIos;
  }

  if (upper.includes('VELORA')) {
    return PANEL_LOGO_ASSETS.veloraIosExternal;
  }

  if (upper.includes('PATO')) {
    return PANEL_LOGO_ASSETS.patoTeamRegeditProxy;
  }

  if (upper.includes('HEX BLADE') || compact.includes('HEXBLADE') || upper.includes('HEXBLOOD')) {
    return PANEL_LOGO_ASSETS.hexBladeVpn;
  }

  if (upper.includes('REAPER')) {
    return PANEL_LOGO_ASSETS.reaperXProRoot;
  }

  if (upper.includes('RAPID') || compact.includes('RAPIDCORE')) {
    return PANEL_LOGO_ASSETS.rapidCoreRoot;
  }

  if (upper.includes('GHOST')) {
    return PANEL_LOGO_ASSETS.ghostEliteRoot;
  }

  if (upper.includes('XREG') || compact.includes('XREG')) {
    return PANEL_LOGO_ASSETS.xregModApk;
  }

  // MIGUL / MONITE variants
  if (upper.includes('MONITE') || (upper.includes('MIGUL') && (upper.includes('IOS') || upper.includes('PRO')))) {
    return PANEL_LOGO_ASSETS.migulMoniteIos;
  }
  if (upper.includes('MIGUL')) {
    return PANEL_LOGO_ASSETS.migulMenuOb54;
  }

  // HG CHEATS variants (order: Prime Proxy -> Proxy -> Safe Normal -> Safe APKMod)
  if (upper.includes('HG') && upper.includes('PRIME')) {
    return PANEL_LOGO_ASSETS.hgPrimeProxy;
  }
  if (upper.includes('PRIME PROXY')) {
    return PANEL_LOGO_ASSETS.hgPrimeProxy;
  }
  if ((upper.includes('HG') || upper.includes('H G')) && upper.includes('PROXY')) {
    return PANEL_LOGO_ASSETS.hgCheatsProxy;
  }
  if (upper.includes('HG') && (upper.includes('NORMAL') || upper.includes('V1'))) {
    return PANEL_LOGO_ASSETS.hgCheatSafeNormal;
  }
  if (
    upper.includes('HG CHEAT') ||
    upper.includes('HGCHEAT') ||
    /\bHG\b/.test(upper) ||
    upper.includes('HG SAFE') ||
    upper.includes('HG APK')
  ) {
    return PANEL_LOGO_ASSETS.hgCheatSafeApkMod;
  }

  // SILENT variants (Proxy Aimkill -> Safe Mode -> APKMod Special)
  if (upper.includes('SILENT') && (upper.includes('PROXY') || upper.includes('AIMKILL') || upper.includes('SHIZUKU') || upper.includes('SIZUKU'))) {
    return PANEL_LOGO_ASSETS.silentProxyAimkill;
  }
  if (upper.includes('SILENT') && (upper.includes('SAFE') || upper.includes('MENU'))) {
    return PANEL_LOGO_ASSETS.silentCheatsSafeMode;
  }
  if (upper.includes('SILENT') && (lowerPlat === 'pc' || upperCat.includes('PC') || upper.includes('PC'))) {
    return PANEL_LOGO_ASSETS.dustuAimkillPc;
  }
  if (upper.includes('SILENT')) {
    return PANEL_LOGO_ASSETS.silentCheatsApkMod;
  }

  // BALA MOD variants
  if ((upper.includes('BALA') || compact.includes('BALAMOD')) && (upper.includes('PRO') || upper.includes('MENU'))) {
    return PANEL_LOGO_ASSETS.balaModMenuPro;
  }
  if (upper.includes('BALA') || compact.includes('BALAMOD')) {
    return PANEL_LOGO_ASSETS.balaModMainId;
  }

  // ABCD variants
  if (upper.includes('ABCD') && (upper.includes('SPECIAL') || upper.includes('APK') || upper.includes('PANELL'))) {
    return PANEL_LOGO_ASSETS.abcdApkModSpecial;
  }
  if (upper.includes('ABCD')) {
    return PANEL_LOGO_ASSETS.abcdNonRoot;
  }

  // DRIP CLIENT / DRIP WIRE / DRIP APKMOD
  if (upper.includes('DRIP')) {
    return PANEL_LOGO_ASSETS.dripClientApkMod;
  }

  // FFH4X
  if (upper.includes('FFH4X') || compact.includes('FFH4X')) {
    return PANEL_LOGO_ASSETS.ffh4xAndroidMod;
  }

  // AIM HACK / AIMKILL
  if (upper.includes('AIMKILL') && (lowerPlat === 'pc' || upper.includes('PC'))) {
    return PANEL_LOGO_ASSETS.dustuAimkillPc;
  }
  if (upper.includes('AIM HACK') || compact.includes('AIMHACK') || upper.includes('AIMKILL')) {
    return PANEL_LOGO_ASSETS.aimHackAndroidIos;
  }

  // 2. Smart Category & Platform Fallbacks (ensures all 47 panels always have a sharp, relevant banner)
  const hashKey = compact || upper || 'default';

  if (lowerPlat === 'pc' || upperCat.includes('PC') || /\bPC\b/.test(upper) || upper.includes('EMULATOR')) {
    return PANEL_LOGO_ASSETS.dustuAimkillPc;
  }

  if (upper.includes('PROXY') || upper.includes('VPN') || upperCat.includes('PROXY')) {
    return pickDeterministic(hashKey, [
      PANEL_LOGO_ASSETS.hexBladeVpn,
      PANEL_LOGO_ASSETS.hgCheatsProxy,
      PANEL_LOGO_ASSETS.hgPrimeProxy,
      PANEL_LOGO_ASSETS.patoTeamRegeditProxy,
      PANEL_LOGO_ASSETS.silentProxyAimkill,
    ]);
  }

  if (lowerPlat === 'android_ios' || upperCat.includes('WEBMODE') || upperCat.includes('ANDROID+ IOS')) {
    return pickDeterministic(hashKey, [
      PANEL_LOGO_ASSETS.aimHackAndroidIos,
      PANEL_LOGO_ASSETS.trolModzAndroidIos,
      PANEL_LOGO_ASSETS.xregModApk,
      PANEL_LOGO_ASSETS.dripClientApkMod,
    ]);
  }

  if (lowerPlat === 'ios' || upperCat.includes('IOS')) {
    return pickDeterministic(hashKey, [
      PANEL_LOGO_ASSETS.veloraIosExternal,
      PANEL_LOGO_ASSETS.migulMoniteIos,
      PANEL_LOGO_ASSETS.migulMenuOb54,
      PANEL_LOGO_ASSETS.aimHackAndroidIos,
    ]);
  }

  if (upperCat.includes('ROOT') && !upperCat.includes('NON ROOT')) {
    return pickDeterministic(hashKey, [
      PANEL_LOGO_ASSETS.reaperXProRoot,
      PANEL_LOGO_ASSETS.rapidCoreRoot,
      PANEL_LOGO_ASSETS.ghostEliteRoot,
    ]);
  }

  return pickDeterministic(hashKey, [
    PANEL_LOGO_ASSETS.dripClientApkMod,
    PANEL_LOGO_ASSETS.abcdApkModSpecial,
    PANEL_LOGO_ASSETS.hgCheatSafeApkMod,
    PANEL_LOGO_ASSETS.balaModMainId,
    PANEL_LOGO_ASSETS.ffh4xAndroidMod,
    PANEL_LOGO_ASSETS.silentCheatsApkMod,
  ]);
}
