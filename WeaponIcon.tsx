// tslint:disable
/* eslint-disable */
import React from 'react';
import {RPG_WEAPONS} from '../game/rpgItems';
import {WeaponId} from '../game/types';

interface WeaponIconProps {
  weaponId: WeaponId;
  className?: string;
  size?: number;
}

/**
 * Custom cel-shaded inline SVG weapon silhouettes covering all 24 RPG weapons.
 * Pure vector graphics — instant load, razor crisp on mobile DPR.
 */
export const WeaponIcon: React.FC<WeaponIconProps> = ({
  weaponId,
  className = '',
  size = 18,
}) => {
  const h = Math.round(size * 0.62);
  const def = RPG_WEAPONS[weaponId];
  const cat = def?.category ?? 'pistol';
  const accent = def?.color ?? '#fbbf24';

  if (cat === 'sword') {
    return (
      <svg width={size} height={h} viewBox="0 0 38 22" fill="none" className={`shrink-0 ${className}`} aria-hidden="true">
        <path d="M5 17 L13 11 L15 13 L7 19 Z" fill="#78350f" stroke="#090c14" strokeWidth="1.4" />
        <path d="M12 10 L16 14" stroke="#fbbf24" strokeWidth="2.4" strokeLinecap="round" />
        <path d="M14 12 L34 3 L26 11 L16 14 Z" fill={accent} stroke="#090c14" strokeWidth="1.3" strokeLinejoin="round" />
      </svg>
    );
  }
  if (cat === 'axe') {
    return (
      <svg width={size} height={h} viewBox="0 0 38 22" fill="none" className={`shrink-0 ${className}`} aria-hidden="true">
        <path d="M4 18 L28 6" stroke="#92400e" strokeWidth="3.2" strokeLinecap="round" />
        <path d="M22 4 C29 2 35 6 33 14 C28 15 24 12 22 8 Z" fill={accent} stroke="#090c14" strokeWidth="1.4" />
      </svg>
    );
  }
  if (cat === 'spear') {
    return (
      <svg width={size} height={h} viewBox="0 0 40 22" fill="none" className={`shrink-0 ${className}`} aria-hidden="true">
        <path d="M3 16 L30 7" stroke="#64748b" strokeWidth="2.6" strokeLinecap="round" />
        <path d="M27 8 L38 4 L31 11 Z" fill={accent} stroke="#090c14" strokeWidth="1.3" />
      </svg>
    );
  }
  if (cat === 'bow') {
    return (
      <svg width={size} height={h} viewBox="0 0 36 22" fill="none" className={`shrink-0 ${className}`} aria-hidden="true">
        <path d="M14 3 C26 7 26 15 14 19" stroke={accent} strokeWidth="2.6" fill="none" strokeLinecap="round" />
        <path d="M14 3 L14 19" stroke="#cbd5e1" strokeWidth="1" />
        <path d="M5 11 L30 11" stroke="#f8fafc" strokeWidth="1.6" />
      </svg>
    );
  }
  if (cat === 'magic') {
    return (
      <svg width={size} height={h} viewBox="0 0 38 22" fill="none" className={`shrink-0 ${className}`} aria-hidden="true">
        <path d="M4 17 L27 8" stroke="#475569" strokeWidth="3" strokeLinecap="round" />
        <circle cx="30" cy="7" r="5" fill={accent} stroke="#090c14" strokeWidth="1.4" />
        <circle cx="30" cy="7" r="2" fill="#ffffff" />
      </svg>
    );
  }
  if (cat === 'pistol' || cat === 'revolver') {
    return (
      <svg width={size} height={h} viewBox="0 0 36 22" fill="none" className={`shrink-0 ${className}`} aria-hidden="true">
        <path d="M5 6 H28 L31 7.5 V10 H24 L21 12 H15 L12.5 19.5 H7.2 L9.5 12 H5 Z" fill="#334155" stroke="#090c14" strokeWidth="1.6" strokeLinejoin="round" />
        <path d="M6 6.8 H27.5 V8.6 H6 Z" fill={accent} opacity="0.88" />
        <rect x="28" y="7.5" width="3.5" height="2" rx="0.6" fill="#fef08a" />
      </svg>
    );
  }
  if (cat === 'smg' || cat === 'assault_rifle') {
    return (
      <svg width={size} height={h} viewBox="0 0 38 22" fill="none" className={`shrink-0 ${className}`} aria-hidden="true">
        <path d="M2 8.5 H8 V7 H26 L29 8.2 H36 V10.8 H29 L27.5 12.2 H24.5 L25.5 17 H22.5 L21 12.2 H16 L14.5 19.5 H11 L12 12.2 H8 V14 H4 L2 11 Z" fill="#334155" stroke="#090c14" strokeWidth="1.5" strokeLinejoin="round" />
        <path d="M9 7.8 H25.5 V9.5 H9 Z" fill="#94a3b8" />
        <rect x="14" y="4.5" width="6" height="2.4" rx="0.8" fill={accent} stroke="#090c14" strokeWidth="0.9" />
      </svg>
    );
  }
  if (cat === 'shotgun') {
    return (
      <svg width={size} height={h} viewBox="0 0 40 22" fill="none" className={`shrink-0 ${className}`} aria-hidden="true">
        <path d="M2 15 L8.5 10 H16 L18 8 H37.5 V10.4 H28 L27.5 12.5 H19.5 L17 13 H12 L8 17.5 H2 Z" fill="#475569" stroke="#090c14" strokeWidth="1.5" strokeLinejoin="round" />
        <path d="M2 15 L8.8 10.5 H13.5 L8 17.2 H2 Z" fill="#92400e" stroke="#090c14" strokeWidth="1" />
        <path d="M18.5 8.8 H36.8" stroke={accent} strokeWidth="1.4" strokeLinecap="round" />
      </svg>
    );
  }
  // Sniper / Heavy / Experimental energy rifle
  return (
    <svg width={size} height={h} viewBox="0 0 42 22" fill="none" className={`shrink-0 ${className}`} aria-hidden="true">
      <path d="M2 12.5 L6.5 7.5 H17 L19 5.5 H31 L34 7.5 H39.5 V11.5 H34 L31.5 13.5 H17.5 L15.5 18 H12 L13.2 13 H8 L4 16 Z" fill="#1e1b4b" stroke="#090c14" strokeWidth="1.5" strokeLinejoin="round" />
      <rect x="20" y="7.8" width="11" height="3.4" rx="1.4" fill={accent} />
      <path d="M21 9.5 H30" stroke="#f0f9ff" strokeWidth="1.2" strokeLinecap="round" />
      <circle cx="38" cy="9.5" r="2.2" fill={accent} />
    </svg>
  );
};
