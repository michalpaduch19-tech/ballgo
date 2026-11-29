import React from 'react';

export type LogoVariant = 'primary' | 'monochrome' | 'dark' | 'light' | 'icon';

interface RollItLogoProps {
  variant?: LogoVariant;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

export const RollItLogo: React.FC<RollItLogoProps> = ({
  variant = 'primary',
  size = 'md',
  className = '',
}) => {
  const heightPx = size === 'sm' ? 28 : size === 'lg' ? 48 : 36;

  if (variant === 'icon') {
    return (
      <svg
        width={heightPx}
        height={heightPx}
        viewBox="0 0 64 64"
        fill="none"
        className={className}
        aria-label="ROLL IT"
      >
        <defs>
          <linearGradient id="riIconBg" x1="0" y1="0" x2="64" y2="64" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#17253D" />
            <stop offset="100%" stopColor="#263B61" />
          </linearGradient>
          <radialGradient id="riSphere" cx="38%" cy="32%" r="65%">
            <stop offset="0%" stopColor="#FFFFFF" />
            <stop offset="35%" stopColor="#567BFA" />
            <stop offset="80%" stopColor="#8A5CF6" />
            <stop offset="100%" stopColor="#17253D" />
          </radialGradient>
        </defs>
        <rect x="2" y="2" width="60" height="60" rx="16" fill="url(#riIconBg)" stroke="#567BFA" strokeWidth="2.5" />
        <path d="M12 46 Q32 36 52 46" stroke="#52D6A0" strokeWidth="3.5" strokeLinecap="round" opacity="0.9" />
        <circle cx="32" cy="28" r="14" fill="url(#riSphere)" />
        <ellipse cx="32" cy="28" rx="14" ry="4.5" stroke="#FFD45A" strokeWidth="2.2" transform="rotate(-18 32 28)" />
      </svg>
    );
  }

  const textColor =
    variant === 'light'
      ? '#17253D'
      : variant === 'monochrome'
        ? '#DCE3EA'
        : '#FFFFFF';
  const accentA = variant === 'monochrome' ? '#DCE3EA' : '#567BFA';
  const accentB = variant === 'monochrome' ? '#94A3B8' : '#8A5CF6';
  const gold = variant === 'monochrome' ? '#FFFFFF' : '#FFD45A';

  return (
    <div className={`inline-flex items-center gap-2.5 select-none ${className}`}>
      <svg
        width={heightPx * 1.05}
        height={heightPx}
        viewBox="0 0 44 40"
        fill="none"
        aria-hidden="true"
      >
        <defs>
          <radialGradient id={`riBall_${variant}`} cx="35%" cy="30%" r="70%">
            <stop offset="0%" stopColor="#FFFFFF" />
            <stop offset="38%" stopColor={accentA} />
            <stop offset="85%" stopColor={accentB} />
            <stop offset="100%" stopColor="#17253D" />
          </radialGradient>
        </defs>
        <path
          d="M4 33 C14 27, 29 27, 40 33"
          stroke={variant === 'monochrome' ? '#DCE3EA' : '#52D6A0'}
          strokeWidth="3"
          strokeLinecap="round"
        />
        <circle cx="22" cy="18" r="13" fill={`url(#riBall_${variant})`} />
        <ellipse
          cx="22"
          cy="18"
          rx="13.5"
          ry="4.2"
          stroke={gold}
          strokeWidth="2.2"
          transform="rotate(-16 22 18)"
        />
      </svg>
      <span
        className="font-display font-extrabold tracking-tight leading-none whitespace-nowrap"
        style={{
          color: textColor,
          fontSize: size === 'sm' ? '1.125rem' : size === 'lg' ? '1.85rem' : '1.35rem',
        }}
      >
        R
        <span style={{ color: accentA }}>O</span>
        LL <span style={{ color: gold }}>IT</span>
      </span>
    </div>
  );
};
