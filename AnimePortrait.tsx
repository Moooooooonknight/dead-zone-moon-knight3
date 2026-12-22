// tslint:disable
/* eslint-disable */
import React from 'react';
import {AnimeCharacterId} from '../game/types';

interface AnimePortraitProps {
  characterId: AnimeCharacterId;
  size?: number;
  className?: string;
  mood?: 'calm' | 'alert' | 'determined' | 'damaged';
}

const FRAME_COLORS: Record<
  AnimeCharacterId,
  {bg1: string; bg2: string; ring: string; glow: string; hairTop: string; hairBot: string}
> = {
  kai: {
    bg1: '#0a0f1f',
    bg2: '#1b2844',
    ring: '#22d3ee',
    glow: 'rgba(34,211,238,0.48)',
    hairTop: '#2c3d5e',
    hairBot: '#101726',
  },
  hana: {
    bg1: '#081e22',
    bg2: '#124e4c',
    ring: '#2dd4bf',
    glow: 'rgba(45,212,191,0.46)',
    hairTop: '#e2e8f0',
    hairBot: '#7c93ad',
  },
  ren: {
    bg1: '#151c14',
    bg2: '#2d3b29',
    ring: '#f59e0b',
    glow: 'rgba(245,158,11,0.45)',
    hairTop: '#33414c',
    hairBot: '#14191e',
  },
  mira: {
    bg1: '#180c2b',
    bg2: '#3f126b',
    ring: '#c084fc',
    glow: 'rgba(192,132,252,0.50)',
    hairTop: '#6d28d9',
    hairBot: '#210644',
  },
  leo: {
    bg1: '#23150a',
    bg2: '#4d2d14',
    ring: '#fbbf24',
    glow: 'rgba(251,191,36,0.44)',
    hairTop: '#d96930',
    hairBot: '#692a10',
  },
  victor: {
    bg1: '#230b14',
    bg2: '#431524',
    ring: '#f43f5e',
    glow: 'rgba(244,63,94,0.48)',
    hairTop: '#64748b',
    hairBot: '#1e293b',
  },
};

export const AnimePortrait: React.FC<AnimePortraitProps> = ({
  characterId,
  size = 96,
  className = '',
  mood = 'calm',
}) => {
  const pal = FRAME_COLORS[characterId] ?? FRAME_COLORS.kai;
  const uid = `ap_${characterId}`;
  const eyeColor =
    characterId === 'kai'
      ? '#38bdf8'
      : characterId === 'hana'
        ? '#2dd4bf'
        : characterId === 'ren'
          ? '#f59e0b'
          : characterId === 'mira'
            ? '#e879f9'
            : characterId === 'leo'
              ? '#fb923c'
              : '#fb7185';
  const skinTop =
    characterId === 'victor' ? '#f0d2ba' : characterId === 'ren' ? '#e9c3a5' : '#ffe3d0';
  const skinMid =
    characterId === 'victor' ? '#e2bca0' : characterId === 'ren' ? '#d8ad8d' : '#f4ccb3';
  const skinBot =
    characterId === 'victor' ? '#c5987c' : characterId === 'ren' ? '#ba8b6a' : '#dda98e';

  const isSerious =
    mood === 'determined' ||
    mood === 'alert' ||
    characterId === 'victor' ||
    characterId === 'ren';

  return (
    <div
      className={`relative rounded-xl overflow-hidden shrink-0 select-none ${className}`}
      style={{
        width: size,
        height: size,
        border: `2px solid ${pal.ring}`,
        boxShadow: `0 0 22px ${pal.glow}, inset 0 0 18px rgba(0,0,0,0.55)`,
        background: `radial-gradient(circle at 38% 24%, ${pal.bg2}, ${pal.bg1} 82%)`,
      }}>
      <svg
        viewBox="0 0 120 120"
        width={size}
        height={size}
        className="block w-full h-full"
        role="img"
        aria-label={`Portrait of ${characterId}`}>
        <defs>
          <radialGradient id={`${uid}_bg`} cx="35%" cy="22%" r="78%">
            <stop offset="0%" stopColor={pal.bg2} />
            <stop offset="68%" stopColor={pal.bg1} />
            <stop offset="100%" stopColor="#070a14" />
          </radialGradient>
          <radialGradient id={`${uid}_halo`} cx="50%" cy="46%" r="48%">
            <stop offset="0%" stopColor={pal.ring} stopOpacity="0.32" />
            <stop offset="100%" stopColor={pal.ring} stopOpacity="0" />
          </radialGradient>
          <linearGradient id={`${uid}_skin`} x1="0.2" y1="0" x2="0.8" y2="1">
            <stop offset="0%" stopColor={skinTop} />
            <stop offset="56%" stopColor={skinMid} />
            <stop offset="100%" stopColor={skinBot} />
          </linearGradient>
          <linearGradient id={`${uid}_hair`} x1="0.15" y1="0" x2="0.85" y2="1">
            <stop offset="0%" stopColor={pal.hairTop} />
            <stop offset="100%" stopColor={pal.hairBot} />
          </linearGradient>
          <linearGradient id={`${uid}_iris`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#070b14" />
            <stop offset="32%" stopColor="#0f172a" />
            <stop offset="62%" stopColor={eyeColor} />
            <stop offset="100%" stopColor="#f8fafc" />
          </linearGradient>
          <linearGradient id={`${uid}_shine`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#ffffff" stopOpacity="0.16" />
            <stop offset="50%" stopColor="#ffffff" stopOpacity="0" />
            <stop offset="100%" stopColor={pal.ring} stopOpacity="0.14" />
          </linearGradient>
          <clipPath id={`${uid}_clip`}>
            <rect x="0" y="0" width="120" height="120" />
          </clipPath>
        </defs>

        <g clipPath={`url(#${uid}_clip)`}>
          {/* Layered anime portrait backdrop + speed rays + atmospheric halo */}
          <rect x="0" y="0" width="120" height="120" fill={`url(#${uid}_bg)`} />
          <circle cx="60" cy="54" r="56" fill={`url(#${uid}_halo)`} />
          <g opacity="0.16" stroke={pal.ring} strokeWidth="1.2">
            <line x1="60" y1="-8" x2="-4" y2="128" />
            <line x1="60" y1="-8" x2="26" y2="128" />
            <line x1="60" y1="-8" x2="54" y2="128" />
            <line x1="60" y1="-8" x2="86" y2="128" />
            <line x1="60" y1="-8" x2="124" y2="128" />
          </g>
          {/* Floating neon dust motes */}
          <circle cx="20" cy="24" r="1.4" fill={pal.ring} opacity="0.65" />
          <circle cx="101" cy="30" r="1.8" fill="#ffffff" opacity="0.55" />
          <circle cx="94" cy="70" r="1.1" fill={pal.ring} opacity="0.5" />
          <circle cx="16" cy="72" r="1.2" fill="#ffffff" opacity="0.45" />

          {/* Back hair layer for long hairstyles */}
          {characterId === 'mira' && (
            <g>
              <path
                d="M24 38 Q18 82 16 122 L104 122 Q102 82 96 38 Z"
                fill={`url(#${uid}_hair)`}
                stroke="#090614"
                strokeWidth="2.4"
              />
              <path
                d="M26 52 Q24 88 22 120 M94 52 Q96 88 98 120"
                fill="none"
                stroke="#c084fc"
                strokeWidth="1.4"
                opacity="0.35"
              />
              <path d="M22 86 L40 122 L16 122 Z M98 86 L104 122 L80 122 Z" fill="#e11d48" opacity="0.88" />
            </g>
          )}
          {characterId === 'hana' && (
            <path
              d="M30 46 Q25 76 34 90 L86 90 Q95 76 90 46 Z"
              fill={`url(#${uid}_hair)`}
              stroke="#090c14"
              strokeWidth="2.2"
            />
          )}

          {/* Shoulders / Coat / Armored Tactical Gear */}
          <g>
            {characterId === 'kai' && (
              <g>
                {/* Layered dark-navy jacket with lapel shadows + olive/slate ballistic carrier */}
                <path
                  d="M12 124 Q18 86 43 79 L77 79 Q102 86 108 124 Z"
                  fill="#182235"
                  stroke="#090c14"
                  strokeWidth="2.6"
                />
                {/* Shoulder bevel highlights */}
                <path d="M18 92 Q28 84 42 82" fill="none" stroke="#64748b" strokeWidth="2" opacity="0.55" />
                <path d="M102 92 Q92 84 78 82" fill="none" stroke="#22d3ee" strokeWidth="2" opacity="0.6" />
                {/* Graphite ballistic plate vest */}
                <path
                  d="M35 84 L45 124 L75 124 L85 84 Z"
                  fill="#313d4f"
                  stroke="#090c14"
                  strokeWidth="2.1"
                />
                <path d="M39 88 L47 120 M81 88 L73 120" stroke="#0f172a" strokeWidth="1.5" opacity="0.7" />
                {/* Chest rig pouches & cyan comms badge */}
                <rect x="42" y="102" width="11" height="12" rx="1.5" fill="#1e293b" stroke="#090c14" strokeWidth="1.3" />
                <rect x="67" y="102" width="11" height="12" rx="1.5" fill="#1e293b" stroke="#090c14" strokeWidth="1.3" />
                <circle cx="71" cy="94" r="2.2" fill="#22d3ee" stroke="#090c14" strokeWidth="1" />
                {/* Collar lapels */}
                <path d="M40 83 L54 102 L60 95 L66 102 L80 83" fill="#0f172a" stroke="#22d3ee" strokeWidth="1.3" />
                {/* Tactical amber squad patch */}
                <rect x="19" y="96" width="14" height="7" rx="1.5" fill="#f59e0b" stroke="#090c14" strokeWidth="1.4" />
                {/* Flowing crimson tactical scarf with fold highlight & gold seam */}
                <path
                  d="M33 76 Q60 91 88 74 L91 90 Q60 103 31 89 Z"
                  fill="#be123c"
                  stroke="#090c14"
                  strokeWidth="2.2"
                />
                <path d="M36 80 Q60 92 85 78" fill="none" stroke="#fb7185" strokeWidth="2.2" opacity="0.7" />
                <path d="M71 86 L95 110 L81 116 L62 91 Z" fill="#e11d48" stroke="#090c14" strokeWidth="2" />
                <path d="M76 92 L90 109" fill="none" stroke="#fbbf24" strokeWidth="1.4" />
              </g>
            )}

            {characterId === 'hana' && (
              <g>
                <path d="M14 124 Q20 88 43 80 L77 80 Q100 88 106 124 Z" fill="#e2f2f1" stroke="#090c14" strokeWidth="2.5" />
                <path d="M18 98 L40 124 L14 124 Z M102 98 L106 124 L80 124 Z" fill="#0d9488" />
                <path d="M44 80 L60 112 L76 80 Z" fill="#0f766e" stroke="#090c14" strokeWidth="1.9" />
                {/* Crisp white lapel folds */}
                <path d="M42 82 L53 108 L45 106 L34 86 Z" fill="#f8fafc" stroke="#090c14" strokeWidth="1.4" />
                <path d="M78 82 L67 108 L75 106 L86 86 Z" fill="#f8fafc" stroke="#090c14" strokeWidth="1.4" />
                {/* Stethoscope curve + crimson medic cross badge */}
                <path d="M46 86 Q44 102 52 106" fill="none" stroke="#334155" strokeWidth="2.2" strokeLinecap="round" />
                <circle cx="52" cy="107" r="3" fill="#2dd4bf" stroke="#090c14" strokeWidth="1.2" />
                <rect x="74" y="96" width="14" height="14" rx="2.5" fill="#1e293b" stroke="#090c14" strokeWidth="1.3" />
                <rect x="79.2" y="98.5" width="3.6" height="9" fill="#f43f5e" />
                <rect x="76.5" y="101.2" width="9" height="3.6" fill="#f43f5e" />
              </g>
            )}

            {characterId === 'ren' && (
              <g>
                <path d="M10 124 Q14 82 41 76 L79 76 Q106 82 110 124 Z" fill="#2c3a32" stroke="#090c14" strokeWidth="2.8" />
                <path d="M26 82 L40 124 L80 124 L94 82 Z" fill="#465748" stroke="#090c14" strokeWidth="2.2" />
                {/* Heavy armored pauldrons with rivets */}
                <path d="M11 91 L36 83 L33 102 L11 108 Z" fill="#1f2922" stroke="#090c14" strokeWidth="2" />
                <path d="M109 91 L84 83 L87 102 L109 108 Z" fill="#1f2922" stroke="#090c14" strokeWidth="2" />
                <circle cx="20" cy="96" r="1.4" fill="#f59e0b" />
                <circle cx="100" cy="96" r="1.4" fill="#f59e0b" />
                {/* Diagonal harness strap + amber chevron trim */}
                <path d="M40 80 L64 124" stroke="#1c1917" strokeWidth="6" />
                <path d="M43 81 L60 98 L77 81" fill="none" stroke="#f59e0b" strokeWidth="2.6" />
                <rect x="66" y="99" width="12" height="10" rx="1.4" fill="#292524" stroke="#090c14" strokeWidth="1.2" />
              </g>
            )}

            {characterId === 'mira' && (
              <g>
                <path d="M12 124 Q18 80 40 74 L80 74 Q102 80 108 124 Z" fill="#1b152c" stroke="#090c14" strokeWidth="2.6" />
                <path d="M40 76 L60 116 L80 76" fill="#3b0764" stroke="#c084fc" strokeWidth="1.6" />
                <path d="M24 77 Q42 68 60 88 Q78 68 96 77" fill="none" stroke="#581c87" strokeWidth="8" strokeLinecap="round" />
                <path d="M26 77 Q42 70 60 87 Q78 70 94 77" fill="none" stroke="#c084fc" strokeWidth="1.4" opacity="0.65" />
                {/* Glowing cyan bio-keycard pendant */}
                <line x1="60" y1="84" x2="60" y2="96" stroke="#e2e8f0" strokeWidth="1.2" />
                <polygon points="60,94 67,104 60,113 53,104" fill="#22d3ee" stroke="#f0abfc" strokeWidth="1.4" />
                <polygon points="60,98 63.5,104 60,108 56.5,104" fill="#ffffff" opacity="0.7" />
              </g>
            )}

            {characterId === 'leo' && (
              <g>
                <path d="M14 124 Q20 88 44 80 L76 80 Q100 88 106 124 Z" fill="#27272a" stroke="#090c14" strokeWidth="2.6" />
                <path d="M34 82 L44 124 L76 124 L86 82 Z" fill="#f59e0b" stroke="#090c14" strokeWidth="2" />
                <path d="M38 86 L46 120" stroke="#fef08a" strokeWidth="1.6" opacity="0.5" />
                <path d="M46 82 L60 105 L74 82 Z" fill="#18181b" stroke="#090c14" strokeWidth="1.4" />
                <rect x="38" y="99" width="13" height="11" rx="1.6" fill="#78350f" stroke="#090c14" strokeWidth="1.4" />
                <rect x="69" y="99" width="12" height="10" rx="1.6" fill="#334155" stroke="#090c14" strokeWidth="1.4" />
                <circle cx="75" cy="104" r="2" fill="#38bdf8" />
              </g>
            )}

            {characterId === 'victor' && (
              <g>
                <path d="M10 124 Q14 82 41 76 L79 76 Q106 82 110 124 Z" fill="#1d1b28" stroke="#090c14" strokeWidth="2.8" />
                <path d="M35 78 L52 124 L68 124 L85 78 Z" fill="#312c3f" />
                {/* Crimson officer lapels & metallic buttons */}
                <path d="M29 80 L43 110 L55 88 Z" fill="#be123c" stroke="#090c14" strokeWidth="1.7" />
                <path d="M91 80 L77 110 L65 88 Z" fill="#be123c" stroke="#090c14" strokeWidth="1.7" />
                <circle cx="52" cy="105" r="2" fill="#fbbf24" stroke="#090c14" strokeWidth="0.9" />
                <circle cx="68" cy="105" r="2" fill="#fbbf24" stroke="#090c14" strokeWidth="0.9" />
                {/* Gold shoulder epaulettes */}
                <rect x="16" y="83" width="19" height="5.5" rx="1.4" fill="#fbbf24" stroke="#090c14" strokeWidth="1.3" />
                <rect x="85" y="83" width="19" height="5.5" rx="1.4" fill="#fbbf24" stroke="#090c14" strokeWidth="1.3" />
              </g>
            )}
          </g>

          {/* Neck + directional core shadow */}
          <rect
            x="52"
            y="68"
            width="16"
            height="18"
            fill={`url(#${uid}_skin)`}
            stroke="#090c14"
            strokeWidth="1.9"
          />
          <path d="M52 70 Q60 80 68 70 L68 68 L52 68 Z" fill="#7c4a3a" opacity="0.45" />

          {/* Sculpted Anime Face + core shadow + rim gleam */}
          <path
            d="M35 44 Q35 27 60 27 Q85 27 85 44 L83 62 Q73 78 60 82 Q47 78 37 62 Z"
            fill={`url(#${uid}_skin)`}
            stroke="#090c14"
            strokeWidth="2.4"
          />
          {/* Left cheekbone core shadow */}
          <path d="M36 52 Q38 69 57 81 Q43 72 39 58 Z" fill="#a86d54" opacity="0.28" />
          {/* Right rim highlight crescent */}
          <path d="M84 46 L82 62 Q75 74 66 80" fill="none" stroke={pal.ring} strokeWidth="1.9" opacity="0.72" />
          {/* Soft blush accent */}
          <ellipse cx="43" cy="61" rx="4.2" ry="1.8" fill="#fb7185" opacity="0.18" />
          <ellipse cx="77" cy="61" rx="4.2" ry="1.8" fill="#fb7185" opacity="0.18" />

          {characterId === 'ren' && (
            <path d="M69 56 L78 64" stroke="#991b1b" strokeWidth="2" strokeLinecap="round" opacity="0.88" />
          )}
          {mood === 'damaged' && (
            <path d="M40 55 L48 59 M71 64 L79 59" stroke="#dc2626" strokeWidth="2.2" strokeLinecap="round" />
          )}

          {/* High-craft Multi-layered Anime Eyes */}
          <g>
            {/* Left eye */}
            <path d="M41 52 Q48 47.5 55.5 52 L54.2 57.6 Q48.5 60 42.5 57.2 Z" fill="#f8fafc" stroke="#090c14" strokeWidth="1.5" />
            <path d="M41.5 52 Q48.5 49 55 52.2 L54.5 54 Q48.5 51.5 42 54 Z" fill="#cbd5e1" opacity="0.65" />
            <ellipse cx="49" cy="54.2" rx="4.3" ry="4.7" fill={`url(#${uid}_iris)`} />
            <circle cx="49" cy="54.3" r="1.9" fill="#050810" />
            {/* Lower luminous iris crescent */}
            <path d="M46 56.8 Q49 58.6 52 56.8" fill="none" stroke="#ffffff" strokeWidth="1.2" opacity="0.72" />
            <circle cx="47.1" cy="51.9" r="1.6" fill="#ffffff" />
            <circle cx="51" cy="55.8" r="0.8" fill="#ffffff" opacity="0.9" />
            <path
              d={isSerious ? 'M40.5 49.2 L56.2 51.2' : 'M40.5 51 Q48.5 45.8 56.2 51'}
              fill="none"
              stroke="#090c14"
              strokeWidth="2.8"
              strokeLinecap="round"
            />

            {/* Right eye */}
            <path d="M64.5 52 Q72 47.5 79 52 L77.5 57.2 Q71.5 60 65.8 57.6 Z" fill="#f8fafc" stroke="#090c14" strokeWidth="1.5" />
            <path d="M65 52.2 Q71.5 49 78.5 52 L78 54 Q71.5 51.5 65.5 54 Z" fill="#cbd5e1" opacity="0.65" />
            <ellipse cx="71" cy="54.2" rx="4.3" ry="4.7" fill={`url(#${uid}_iris)`} />
            <circle cx="71" cy="54.3" r="1.9" fill="#050810" />
            <path d="M68 56.8 Q71 58.6 74 56.8" fill="none" stroke="#ffffff" strokeWidth="1.2" opacity="0.72" />
            <circle cx="69.1" cy="51.9" r="1.6" fill="#ffffff" />
            <circle cx="73" cy="55.8" r="0.8" fill="#ffffff" opacity="0.9" />
            <path
              d={isSerious ? 'M79.5 49.2 L63.8 51.2' : 'M63.8 51 Q71.5 45.8 79.5 51'}
              fill="none"
              stroke="#090c14"
              strokeWidth="2.8"
              strokeLinecap="round"
            />

            {/* Sculpted eyebrows */}
            <path
              d={
                isSerious
                  ? 'M40 43.8 L55.5 47 M80 43.8 L64.5 47'
                  : 'M40.5 45 Q48 41.8 54.5 45 M65.5 45 Q72 41.8 79.5 45'
              }
              fill="none"
              stroke={characterId === 'hana' ? '#475569' : characterId === 'leo' ? '#7c2d12' : '#090c14'}
              strokeWidth="2.3"
              strokeLinecap="round"
            />
          </g>

          {/* Nose highlight & mouth */}
          <path d="M60 60.5 L58.6 64.2 L61.2 64.8" fill="none" stroke="#9a6b52" strokeWidth="1.4" strokeLinecap="round" />
          <path d="M58.5 63.2 L60.5 61.5" stroke="#ffffff" strokeWidth="1" opacity="0.55" strokeLinecap="round" />
          <path
            d={
              isSerious
                ? 'M54 71.2 Q60 69.5 66 71.2'
                : characterId === 'hana' || characterId === 'leo'
                  ? 'M53.5 70.2 Q60 73.8 66.5 70.2'
                  : 'M55 71 L65 71'
            }
            fill="none"
            stroke="#5c3322"
            strokeWidth="1.8"
            strokeLinecap="round"
          />

          {/* Layered Cel-Shaded Hairstyles + Glossy Specular Sheen Bands */}
          {characterId === 'kai' && (
            <g>
              <path
                d="M25 53 L21 37 L33 24 L47 14 L60 19 L75 12 L88 23 L98 36 L93 53 L86 39 L80 52 L72 37 L65 51 L57 35 L49 50 L41 37 L33 51 Z"
                fill={`url(#${uid}_hair)`}
                stroke="#060912"
                strokeWidth="2.5"
                strokeLinejoin="round"
              />
              {/* Glossy anime specular band */}
              <path d="M35 30 Q60 21 85 30" fill="none" stroke="#67e8f9" strokeWidth="2.5" opacity="0.65" strokeLinecap="round" />
              <path d="M40 34 Q58 28 74 33" fill="none" stroke="#ffffff" strokeWidth="1.2" opacity="0.4" strokeLinecap="round" />
              {/* Side lock strands */}
              <path d="M33 44 L29 64 L35 58 Z" fill="#182235" stroke="#060912" strokeWidth="1.4" />
              <path d="M87 44 L91 64 L85 58 Z" fill="#182235" stroke="#060912" strokeWidth="1.4" />
            </g>
          )}

          {characterId === 'hana' && (
            <g>
              <path
                d="M29 55 Q26 27 52 19 Q75 17 90 31 Q95 45 90 57 L82 40 L74 49 L64 36 L52 47 L42 36 L34 49 Z"
                fill={`url(#${uid}_hair)`}
                stroke="#090c14"
                strokeWidth="2.3"
                strokeLinejoin="round"
              />
              <path d="M36 31 Q60 23 82 32" fill="none" stroke="#ffffff" strokeWidth="2.6" opacity="0.78" strokeLinecap="round" />
              <rect x="74" y="34" width="12" height="3.8" rx="1.6" transform="rotate(14 79 35)" fill="#14b8a6" stroke="#090c14" strokeWidth="1.3" />
            </g>
          )}

          {characterId === 'ren' && (
            <g>
              <path
                d="M26 49 L20 30 L35 27 L33 14 L52 21 L62 11 L73 21 L89 14 L85 29 L98 33 L91 51 L82 38 L74 46 L60 34 L46 47 L38 38 Z"
                fill={`url(#${uid}_hair)`}
                stroke="#06090d"
                strokeWidth="2.4"
                strokeLinejoin="round"
              />
              <path d="M31 35 Q60 27 89 35 L88 41.5 Q60 34 32 41.5 Z" fill="#f59e0b" stroke="#090c14" strokeWidth="1.7" />
              <path d="M38 36 L78 36" stroke="#fef08a" strokeWidth="1.6" opacity="0.8" strokeLinecap="round" />
            </g>
          )}

          {characterId === 'mira' && (
            <g>
              <path
                d="M27 55 Q24 23 58 18 Q90 21 93 55 L84 43 L78 58 L70 37 L60 49 L48 35 L38 57 Z"
                fill={`url(#${uid}_hair)`}
                stroke="#0d051a"
                strokeWidth="2.4"
                strokeLinejoin="round"
              />
              <path d="M34 30 Q60 21 86 31" fill="none" stroke="#f0abfc" strokeWidth="2.4" opacity="0.72" strokeLinecap="round" />
              <path d="M29 48 L36 71 L30 70 Z" fill="#e11d48" />
            </g>
          )}

          {characterId === 'leo' && (
            <g>
              <path
                d="M26 51 L19 35 L32 29 L38 17 L55 23 L67 15 L79 23 L93 19 L89 32 L98 42 L89 53 L82 40 L72 47 L60 37 L48 47 L38 39 Z"
                fill={`url(#${uid}_hair)`}
                stroke="#1c0d07"
                strokeWidth="2.3"
                strokeLinejoin="round"
              />
              <path d="M30 34 Q60 27 90 34" fill="none" stroke="#18181b" strokeWidth="5.2" />
              <circle cx="48" cy="33" r="8.8" fill="#38bdf8" stroke="#b45309" strokeWidth="3.2" />
              <path d="M43 29 L49 35" stroke="#ffffff" strokeWidth="2" opacity="0.7" strokeLinecap="round" />
              <circle cx="72" cy="33" r="8.8" fill="#38bdf8" stroke="#b45309" strokeWidth="3.2" />
              <path d="M67 29 L73 35" stroke="#ffffff" strokeWidth="2" opacity="0.7" strokeLinecap="round" />
              <rect x="56" y="31" width="8" height="4.2" fill="#d97706" stroke="#090c14" strokeWidth="0.9" />
            </g>
          )}

          {characterId === 'victor' && (
            <g>
              <path
                d="M31 49 L29 36 L89 36 L87 49 L80 40 L40 40 Z"
                fill={`url(#${uid}_hair)`}
                stroke="#090c14"
                strokeWidth="2.1"
              />
              <path d="M34 38 L44 38 L40 47 Z" fill="#e2e8f0" opacity="0.78" />
              <path d="M20 30 Q60 11 100 30 L91 40 Q60 32 29 40 Z" fill="#1e1b29" stroke="#090c14" strokeWidth="2.5" />
              <path d="M27 36 Q60 27 93 36 L91 42.5 Q60 34 29 42.5 Z" fill="#be123c" stroke="#090c14" strokeWidth="1.7" />
              <polygon points="60,20 63,26.5 70,26.5 64.5,30.5 66.5,36.5 60,32.8 53.5,36.5 55.5,30.5 50,26.5 57,26.5" fill="#fbbf24" stroke="#090c14" strokeWidth="0.8" />
            </g>
          )}

          {/* Diagonal subtle glass gloss overlay across portrait frame */}
          <rect x="0" y="0" width="120" height="120" fill={`url(#${uid}_shine)`} />
        </g>
      </svg>
    </div>
  );
};
