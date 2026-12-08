import React from 'react';
import { getPlanTheme, PlanThemeId } from '../utils/planTheme';

interface CyberBotHologramProps {
  size?: 'sm' | 'md' | 'lg';
  className?: string;
  isOnline?: boolean;
  plan?: PlanThemeId;
}

export const CyberBotHologram: React.FC<CyberBotHologramProps> = ({
  size = 'md',
  className = '',
  isOnline = false,
  plan = 'mini',
}) => {
  const dim = size === 'sm' ? 90 : size === 'lg' ? 220 : 160;
  const pt = getPlanTheme(plan);
  const gradSuffix = plan;

  return (
    <div 
      className={`relative flex items-center justify-center select-none pointer-events-none ${className}`}
      style={{ width: dim, height: dim }}
    >
      {/* Ambient Radial Backlight Glow */}
      <div 
        className="absolute inset-0 rounded-full blur-2xl opacity-60"
        style={{
          background: isOnline ? pt.hologramGlowOnlineBg : pt.hologramGlowBg,
        }}
      />

      <svg
        viewBox="0 0 200 200"
        width={dim}
        height={dim}
        className={`overflow-visible ${pt.hologramShadow}`}
      >
        <defs>
          <linearGradient id={`neonGrad-${gradSuffix}`} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor={pt.hologramPrimary} />
            <stop offset="50%" stopColor={pt.hologramTertiary} />
            <stop offset="100%" stopColor={pt.hologramSecondary} />
          </linearGradient>

          <linearGradient id={`crownGrad-${gradSuffix}`} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor={pt.hologramTertiary} />
            <stop offset="50%" stopColor={pt.hologramPrimary} />
            <stop offset="100%" stopColor={pt.hologramSecondary} />
          </linearGradient>

          <linearGradient id={`pedestalGrad-${gradSuffix}`} x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor={pt.hologramPedestalStroke} stopOpacity="0.8" />
            <stop offset="50%" stopColor="#0F172A" stopOpacity="0.9" />
            <stop offset="100%" stopColor="#020617" stopOpacity="0.95" />
          </linearGradient>

          <filter id={`neonGlow-${gradSuffix}`} x="-30%" y="-30%" width="160%" height="160%">
            <feGaussianBlur stdDeviation="3" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>

          <radialGradient id={`beamLight-${gradSuffix}`} cx="50%" cy="100%" r="90%">
            <stop offset="0%" stopColor={pt.hologramPrimary} stopOpacity="0.35" />
            <stop offset="60%" stopColor={pt.hologramSecondary} stopOpacity="0.1" />
            <stop offset="100%" stopColor="#0F172A" stopOpacity="0" />
          </radialGradient>
        </defs>

        {/* 1. Holographic Vertical Light Beam */}
        <path
          d="M 60 175 L 140 175 L 165 95 L 35 95 Z"
          fill={`url(#beamLight-${gradSuffix})`}
        />

        {/* 2. Holographic Pedestal / Base Discs */}
        <ellipse
          cx="100"
          cy="176"
          rx="72"
          ry="15"
          fill={`url(#pedestalGrad-${gradSuffix})`}
          stroke={pt.hologramPedestalStroke}
          strokeWidth="1.5"
          opacity="0.8"
        />
        <ellipse
          cx="100"
          cy="176"
          rx="66"
          ry="12"
          fill="none"
          stroke={pt.hologramPrimary}
          strokeWidth="2"
          filter={`url(#neonGlow-${gradSuffix})`}
          opacity="0.85"
        />
        <ellipse
          cx="100"
          cy="168"
          rx="52"
          ry="9"
          fill="#0B132B"
          stroke={pt.hologramTertiary}
          strokeWidth="1.2"
        />
        <ellipse
          cx="100"
          cy="167"
          rx="44"
          ry="7"
          fill={pt.hologramPrimary}
          opacity="0.25"
        />

        {/* 3. Floating Orbital Rings */}
        <g transform="rotate(-15 100 105)">
          <ellipse
            cx="100"
            cy="105"
            rx="64"
            ry="24"
            fill="none"
            stroke={`url(#neonGrad-${gradSuffix})`}
            strokeWidth="1.5"
            strokeDasharray="6 3"
            opacity="0.65"
          />
          <circle cx="162" cy="104" r="2.5" fill={pt.hologramPrimary} filter={`url(#neonGlow-${gradSuffix})`} />
          <circle cx="38" cy="106" r="2" fill={pt.hologramTertiary} filter={`url(#neonGlow-${gradSuffix})`} />
        </g>

        <g transform="rotate(22 100 105)">
          <ellipse
            cx="100"
            cy="105"
            rx="58"
            ry="20"
            fill="none"
            stroke={pt.hologramPrimary}
            strokeWidth="1.5"
            opacity="0.5"
          />
          <circle cx="156" cy="105" r="2.5" fill={pt.hologramTertiary} filter={`url(#neonGlow-${gradSuffix})`} />
          <circle cx="44" cy="105" r="2" fill={pt.hologramPrimary} />
        </g>

        {/* 4. Robot Head Assembly */}
        <rect
          x="42"
          y="93"
          width="8"
          height="18"
          rx="4"
          fill="#0F172A"
          stroke={pt.hologramPrimary}
          strokeWidth="1.5"
        />
        <rect
          x="150"
          y="93"
          width="8"
          height="18"
          rx="4"
          fill="#0F172A"
          stroke={pt.hologramPrimary}
          strokeWidth="1.5"
        />

        <rect
          x="48"
          y="68"
          width="104"
          height="70"
          rx="34"
          fill="#070E1A"
          stroke={pt.hologramPrimary}
          strokeWidth="2.5"
          filter={`url(#neonGlow-${gradSuffix})`}
        />

        <rect
          x="54"
          y="74"
          width="92"
          height="58"
          rx="27"
          fill="#020816"
          stroke={pt.hologramVisorStroke}
          strokeWidth="1.5"
        />

        <path
          d="M 62 82 Q 90 76 138 82 Q 130 90 62 90 Z"
          fill="white"
          opacity="0.08"
        />

        {/* Eyes & Smile */}
        <path
          d="M 74 97 Q 82 89 90 97"
          fill="none"
          stroke={isOnline ? pt.hologramOnlineEye : pt.hologramPrimary}
          strokeWidth="3.5"
          strokeLinecap="round"
          filter={`url(#neonGlow-${gradSuffix})`}
        />
        <path
          d="M 110 97 Q 118 89 126 97"
          fill="none"
          stroke={isOnline ? pt.hologramOnlineEye : pt.hologramPrimary}
          strokeWidth="3.5"
          strokeLinecap="round"
          filter={`url(#neonGlow-${gradSuffix})`}
        />

        <path
          d="M 94 112 Q 100 117 106 112"
          fill="none"
          stroke={isOnline ? pt.hologramOnlineEye : pt.hologramPrimary}
          strokeWidth="2.5"
          strokeLinecap="round"
          filter={`url(#neonGlow-${gradSuffix})`}
        />

        <circle cx="68" cy="108" r="3" fill={pt.hologramPrimary} opacity="0.3" filter={`url(#neonGlow-${gradSuffix})`} />
        <circle cx="132" cy="108" r="3" fill={pt.hologramPrimary} opacity="0.3" filter={`url(#neonGlow-${gradSuffix})`} />

        {/* 5. Glowing Royal Crown */}
        <g transform="translate(0, -2)">
          <path
            d="M 88 57 L 112 57"
            stroke={`url(#crownGrad-${gradSuffix})`}
            strokeWidth="2"
            strokeLinecap="round"
            filter={`url(#neonGlow-${gradSuffix})`}
          />
          <path
            d="M 86 56 L 82 43 L 94 50 L 100 38 L 106 50 L 118 43 L 114 56 Z"
            fill="none"
            stroke={`url(#crownGrad-${gradSuffix})`}
            strokeWidth="2"
            strokeLinejoin="round"
            filter={`url(#neonGlow-${gradSuffix})`}
          />
          <circle cx="82" cy="42" r="2.2" fill={pt.hologramPrimary} filter={`url(#neonGlow-${gradSuffix})`} />
          <circle cx="100" cy="37" r="2.5" fill={pt.hologramTertiary} filter={`url(#neonGlow-${gradSuffix})`} />
          <circle cx="118" cy="42" r="2.2" fill={pt.hologramPrimary} filter={`url(#neonGlow-${gradSuffix})`} />
        </g>

        {/* Floating Particle Sparkles */}
        <circle cx="34" cy="62" r="1.5" fill={pt.hologramPrimary} opacity="0.7" />
        <circle cx="170" cy="74" r="2" fill={pt.hologramTertiary} opacity="0.8" filter={`url(#neonGlow-${gradSuffix})`} />
        <circle cx="162" cy="148" r="1.5" fill={pt.hologramSecondary} opacity="0.6" />
        <circle cx="28" cy="138" r="1.8" fill={pt.hologramPrimary} opacity="0.7" />
        <circle cx="100" cy="22" r="1.5" fill={pt.hologramPrimary} opacity="0.8" />
      </svg>
    </div>
  );
};
