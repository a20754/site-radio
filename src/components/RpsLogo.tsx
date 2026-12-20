import React from 'react';

interface RpsLogoProps {
  stationName?: string;
  customLogoUrl?: string;
  className?: string;
}

export const RpsLogo: React.FC<RpsLogoProps> = ({
  stationName = 'Rádio Portugal Sarthe',
  customLogoUrl,
  className = '',
}) => {
  const trimmedLogo = (customLogoUrl || '').trim();
  const isSafeLogo =
    trimmedLogo.startsWith('data:image/') ||
    trimmedLogo.startsWith('https://') ||
    trimmedLogo.startsWith('http://') ||
    trimmedLogo.startsWith('/');

  if (isSafeLogo) {
    return (
      <img
        src={trimmedLogo}
        alt={stationName}
        className={`h-14 w-auto max-w-[260px] object-contain ${className}`}
      />
    );
  }

  const normalizedName = stationName.trim() || 'Rádio Portugal Sarthe';
  if (normalizedName.toLowerCase() !== 'rádio portugal sarthe') {
    return (
      <div className={`inline-flex items-center select-none ${className}`} aria-label={normalizedName}>
        <span
          className="font-bold italic tracking-tight"
          style={{
            fontFamily: "'Playfair Display', Georgia, serif",
            fontSize: '28px',
            lineHeight: 1.1,
            color: '#DC2626',
            textShadow: '0 2px 0 #111827',
          }}
        >
          {normalizedName}
        </span>
      </div>
    );
  }

  return (
    <div className={`inline-flex items-center select-none ${className}`} aria-label={normalizedName}>
      <svg
        viewBox="0 0 210 96"
        className="h-[66px] w-auto overflow-visible"
        role="img"
        aria-label={stationName}
      >
        <defs>
          <linearGradient id="rpsMicGrad" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#F1F5F9" />
            <stop offset="45%" stopColor="#94A3B8" />
            <stop offset="100%" stopColor="#334155" />
          </linearGradient>
          <filter id="rpsTextShadow" x="-10%" y="-10%" width="120%" height="120%">
            <feDropShadow dx="1.5" dy="2" stdDeviation="1" floodColor="#0F172A" floodOpacity="0.45" />
          </filter>
        </defs>

        {/* Retro studio microphone tilted slightly behind the wordmark */}
        <g transform="translate(120, 4) rotate(12)">
          <rect x="0" y="0" width="24" height="36" rx="12" fill="url(#rpsMicGrad)" stroke="#1E293B" strokeWidth="1.8" />
          <line x1="3" y1="9" x2="21" y2="9" stroke="#1E293B" strokeWidth="1.4" />
          <line x1="2" y1="15" x2="22" y2="15" stroke="#1E293B" strokeWidth="1.4" />
          <line x1="2" y1="21" x2="22" y2="21" stroke="#1E293B" strokeWidth="1.4" />
          <line x1="4" y1="27" x2="20" y2="27" stroke="#1E293B" strokeWidth="1.4" />
          <rect x="9" y="36" width="6" height="10" fill="#475569" stroke="#1E293B" strokeWidth="1.2" />
        </g>

        {/* Portuguese circular flag emblem on bottom right */}
        <g transform="translate(132, 66)">
          <circle cx="15" cy="15" r="14" fill="#DC2626" stroke="#FFFFFF" strokeWidth="2" />
          <path d="M15,1 A14,14 0 0,0 15,29 Z" fill="#15803D" />
          <circle cx="15" cy="15" r="5" fill="#FACC15" stroke="#991B1B" strokeWidth="1" />
        </g>

        {/* Dynamic stacked script wordmark mirroring screenshot */}
        <g filter="url(#rpsTextShadow)">
          <text
            x="22"
            y="34"
            transform="rotate(-9 70 30)"
            fill="#DC2626"
            stroke="#111827"
            strokeWidth="4.5"
            paintOrder="stroke"
            fontFamily="'Playfair Display', Georgia, serif"
            fontStyle="italic"
            fontWeight="800"
            fontSize="24"
          >
            Rádio
          </text>
          <text
            x="8"
            y="58"
            transform="rotate(-9 76 54)"
            fill="#FFFFFF"
            stroke="#111827"
            strokeWidth="5.5"
            paintOrder="stroke"
            fontFamily="'Playfair Display', Georgia, serif"
            fontStyle="italic"
            fontWeight="800"
            fontSize="31"
          >
            Portugal
          </text>
          <text
            x="26"
            y="82"
            transform="rotate(-9 78 78)"
            fill="#DC2626"
            stroke="#111827"
            strokeWidth="5"
            paintOrder="stroke"
            fontFamily="'Playfair Display', Georgia, serif"
            fontStyle="italic"
            fontWeight="800"
            fontSize="27"
          >
            Sarthe
          </text>
        </g>
      </svg>
    </div>
  );
};
