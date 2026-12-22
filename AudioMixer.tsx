// tslint:disable
/* eslint-disable */
import {Music, Volume2, VolumeX} from 'lucide-react';
import React from 'react';
import {AudioPreferences} from '../game/save';

export interface AudioMixerProps {
  prefs: AudioPreferences;
  compact?: boolean;
  onToggleMusic: () => void;
  onMusicVolumeChange: (volume: number) => void;
  onToggleSfx: () => void;
  onSfxVolumeChange: (volume: number) => void;
  onToggleMuteAll: () => void;
}

export const AudioMixer: React.FC<AudioMixerProps> = ({
  prefs,
  compact = false,
  onToggleMusic,
  onMusicVolumeChange,
  onToggleSfx,
  onSfxVolumeChange,
  onToggleMuteAll,
}) => {
  const musicPct = prefs.musicEnabled ? Math.round(prefs.musicVolume * 100) : 0;
  const sfxPct = prefs.sfxEnabled ? Math.round(prefs.sfxVolume * 100) : 0;
  const allMuted = !prefs.musicEnabled && !prefs.sfxEnabled;

  return (
    <div
      className={`w-full rounded-lg border border-slate-700/90 bg-slate-950/90 ${
        compact ? 'p-2.5 gap-2' : 'p-3.5 gap-3'
      } flex flex-col`}>
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <div className="text-[10px] sm:text-xs font-bold tracking-wider text-cyan-300 uppercase">
            Audio Mixer
          </div>
          <div className="text-[9px] text-slate-400 truncate [@media(max-height:450px)]:hidden">
            Nocturne Requiem · Original Synth Loop
          </div>
        </div>
        <button
          type="button"
          onClick={onToggleMuteAll}
          aria-label={allMuted ? 'Unmute All Audio' : 'Mute All Audio'}
          className={`shrink-0 px-2.5 py-1 min-h-[34px] rounded border text-[10px] font-bold tracking-wide flex items-center gap-1 cursor-pointer transition-colors ${
            allMuted
              ? 'border-rose-500/80 bg-rose-950/70 text-rose-200 hover:bg-rose-900/70'
              : 'border-emerald-500/60 bg-emerald-950/50 text-emerald-200 hover:bg-emerald-900/60'
          }`}>
          {allMuted ? <VolumeX size={13} /> : <Volume2 size={13} />}
          <span>{allMuted ? 'UNMUTE ALL' : 'MUTE ALL'}</span>
        </button>
      </div>

      {/* Music Row (Independent ON/OFF + Volume Slider) */}
      <div className="flex flex-col gap-1">
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={onToggleMusic}
            aria-label={prefs.musicEnabled ? 'Turn Music Off' : 'Turn Music On'}
            className={`min-h-[32px] px-2 py-0.5 rounded border text-[10px] sm:text-[11px] font-bold flex items-center gap-1.5 cursor-pointer transition-colors ${
              prefs.musicEnabled
                ? 'border-violet-400/70 bg-violet-950/70 text-violet-200 hover:bg-violet-900/70'
                : 'border-slate-700 bg-slate-900 text-slate-400 hover:text-slate-200'
            }`}>
            <Music size={12} />
            <span>MUSIC: {prefs.musicEnabled ? 'ON' : 'OFF'}</span>
          </button>
          <span
            className={`text-[10px] sm:text-xs font-bold tabular-nums w-9 text-right ${
              prefs.musicEnabled ? 'text-violet-300' : 'text-slate-500'
            }`}>
            {musicPct}%
          </span>
        </div>
        <input
          type="range"
          min={0}
          max={100}
          step={1}
          value={Math.round(prefs.musicVolume * 100)}
          aria-label="Music Volume"
          onChange={(e) => onMusicVolumeChange(Number(e.target.value) / 100)}
          className="w-full h-2 rounded-lg appearance-none bg-slate-800 accent-violet-400 cursor-pointer touch-auto touch-pan-x"
        />
      </div>

      {/* SFX & Zombie Audio Row (Independent ON/OFF + Volume Slider) */}
      <div className="flex flex-col gap-1">
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={onToggleSfx}
            aria-label={prefs.sfxEnabled ? 'Turn SFX and Zombie Audio Off' : 'Turn SFX and Zombie Audio On'}
            className={`min-h-[32px] px-2 py-0.5 rounded border text-[10px] sm:text-[11px] font-bold flex items-center gap-1.5 cursor-pointer transition-colors ${
              prefs.sfxEnabled
                ? 'border-amber-400/70 bg-amber-950/60 text-amber-200 hover:bg-amber-900/60'
                : 'border-slate-700 bg-slate-900 text-slate-400 hover:text-slate-200'
            }`}>
            {prefs.sfxEnabled ? <Volume2 size={12} /> : <VolumeX size={12} />}
            <span>SFX &amp; ZOMBIES: {prefs.sfxEnabled ? 'ON' : 'OFF'}</span>
          </button>
          <span
            className={`text-[10px] sm:text-xs font-bold tabular-nums w-9 text-right ${
              prefs.sfxEnabled ? 'text-amber-300' : 'text-slate-500'
            }`}>
            {sfxPct}%
          </span>
        </div>
        <input
          type="range"
          min={0}
          max={100}
          step={1}
          value={Math.round(prefs.sfxVolume * 100)}
          aria-label="SFX and Zombie Audio Volume"
          onChange={(e) => onSfxVolumeChange(Number(e.target.value) / 100)}
          className="w-full h-2 rounded-lg appearance-none bg-slate-800 accent-amber-400 cursor-pointer touch-auto touch-pan-x"
        />
      </div>
    </div>
  );
};
