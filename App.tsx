// tslint:disable
/* eslint-disable */
import {
  Activity,
  Heart,
  HelpCircle,
  Home,
  Info,
  Menu,
  Package,
  Play,
  RotateCw,
  Shield,
  Sparkles,
  Trophy,
  Volume2,
  VolumeX,
  X,
  Zap,
} from 'lucide-react';
import React, {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {AnimePortrait} from './components/AnimePortrait';
import {AudioMixer} from './components/AudioMixer';
import {MonsterEncyclopediaModal} from './components/MonsterEncyclopediaModal';
import {PerfMonitorOverlay} from './components/PerfMonitorOverlay';
import {RosterModal} from './components/RosterModal';
import {RpgHubModal, RpgHubTab} from './components/RpgHubModal';
import {WeaponIcon} from './components/WeaponIcon';
import {getConfig, THEME, TOTAL_LEVELS} from './constants';
import {AudioSceneMode, nocturneAudio} from './game/audio';
import {RARITY_COLORS, CharacterRarity} from './game/characterDatabase';
import {
  adjustCameraZoom,
  applyDialogueChoice,
  buildHudSnapshot,
  createWorldSim,
  equipSurvivorBlueprint,
  resetCameraZoom,
  resetEnginePerfState,
  spawnTestEnemyBlueprint,
  spawnTestMonsterBlueprint,
  triggerActiveSkill,
  unlockSurvivorBlueprint,
  updateTitleDemo,
  updateWorldSim,
  upgradeCharacterLevel,
} from './game/engine';
import {clearRendererCaches, drawIsometricWorld} from './game/isoRenderer';
import {MERCHANT_NPCS, MerchantId} from './game/merchantsAndAllies';
import {clearModularSpriteCache} from './game/modularRenderer';
import {ELEMENT_COLORS} from './game/monsterDatabase';
import {clearMonsterCaches} from './game/monsterRenderer';
import {ANIME_NPCS} from './game/npcStory';
import {areHudSnapshotsEqual, recordFrameSample} from './game/perfCache';
import {perfMonitor} from './game/perfMonitor';
import {
  AudioPreferences,
  clearSavedRun,
  hasSavedRun,
  loadSaveFromStorage,
  readAudioPreferences,
  readStoredBestScore,
  readStoredBestTime,
  saveGameToStorage,
  writeAudioPreferences,
  writeStoredBestScore,
  writeStoredBestTime,
} from './game/save';
import {HudSnapshot, RunStats, WeaponId, WorldSim} from './game/types';
import {
  createTouchState,
  FloatingStick,
  HoldButton,
  TapButton,
  useTouchMode,
  useTouchReset,
} from './TouchControls';
import {
  createFixedStepper,
  formatTime,
  gameAudio,
  GameState,
  MenuOverlay,
  Overlay,
  prepareCanvas,
  useAssets,
  useInput,
  usePageVisibility,
} from './utils/helper';
import {
  usePlayground,
  usePlaygroundGameLifecycle,
  usePlaygroundResume,
  useRpc,
} from './utils/usePlayground';

const EMPTY_ASSETS_MANIFEST: Record<string, string> = {};

interface CustomWindow extends Window {
  canHandleBackKey?: boolean;
}

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const ctxRef = useRef<CanvasRenderingContext2D | null>(null);
  const lastFrameMsRef = useRef<number>(16.6);
  const stepperRef = useRef<ReturnType<typeof createFixedStepper>>();
  const lastCancelRef = useRef(false);

  const {sdk, isReady} = usePlayground();
  const [exitChat] = useRpc<Record<string, unknown>, void>('ExitChat');
  const {isReady: assetsReady} = useAssets(EMPTY_ASSETS_MANIFEST);
  const isPageVisible = usePageVisibility();

  const canvasWidth = getConfig('baseCanvasWidth') as number;
  const canvasHeight = getConfig('baseCanvasHeight') as number;

  const touchRef = useRef(createTouchState());
  const showTouchControls = useTouchMode(touchRef);

  // Do not remove: Playground save/resume
  const {initialLevel, initialScore, persistenceEnabled, autoStartPending} =
    usePlaygroundResume({
      isReady,
      assetsReady,
      onAutoStart: () => {
        if (gameStateRef.current.status === 'START') {
          initGame();
        }
      },
    });

  const startLevel = Math.min(initialLevel, TOTAL_LEVELS);
  const startScore = initialScore;
  const levelStartScoreRef = useRef(startScore);
  const prevLevelRef = useRef(startLevel);
  const runWonRef = useRef(false);

  const [gameState, setGameState] = useState<GameState>({
    status: 'START',
    score: startScore,
    level: startLevel,
  });
  const gameStateRef = useRef(gameState);
  gameStateRef.current = gameState;

  const [isGameMenuOpen, setIsGameMenuOpen] = useState(false);
  const [isHowToPlayOpen, setIsHowToPlayOpen] = useState(false);
  const [isMapOpen, setIsMapOpen] = useState(false);
  const [isInvOpen, setIsInvOpen] = useState(false);
  const [isDialogueOpen, setIsDialogueOpen] = useState(false);
  const [isAudioOpen, setIsAudioOpen] = useState(false);
  const [isRosterOpen, setIsRosterOpen] = useState(false);
  const [isBestiaryOpen, setIsBestiaryOpen] = useState(false);
  const [rpgTab, setRpgTab] = useState<RpgHubTab>('weapons');
  const [activeMerchantId, setActiveMerchantId] = useState<MerchantId>('vance');
  const [selectedDistId, setSelectedDistId] = useState<number>(1);
  const [invVersion, setInvVersion] = useState(0);

  const [audioPrefs, setAudioPrefs] = useState<AudioPreferences>(() => readAudioPreferences());
  const [assistOn, setAssistOn] = useState(false);
  const [perfMonitorOn, setPerfMonitorOn] = useState(() => perfMonitor.enabled);
  const [saveExists, setSaveExists] = useState(() => hasSavedRun());
  const [bestScore, setBestScore] = useState(() => readStoredBestScore());
  const [bestTime, setBestTime] = useState(() => readStoredBestTime());
  const [lastRunStats, setLastRunStats] = useState<RunStats>({
    score: 0,
    kills: 0,
    timeSurvived: 0,
    liberated: 0,
    survivors: 0,
    won: false,
  });

  const isOverlayPausedRef = useRef(false);
  isOverlayPausedRef.current =
    isGameMenuOpen ||
    isHowToPlayOpen ||
    isMapOpen ||
    isInvOpen ||
    isDialogueOpen ||
    isAudioOpen ||
    isRosterOpen ||
    isBestiaryOpen;
  const assistOnRef = useRef(assistOn);
  assistOnRef.current = assistOn;

  useTouchReset(
    touchRef,
    gameState.status,
    showTouchControls,
    isGameMenuOpen || isMapOpen || isInvOpen || isDialogueOpen || isAudioOpen || isRosterOpen || isBestiaryOpen,
  );

  const simRef = useRef<WorldSim | null>(null);
  if (!simRef.current) {
    simRef.current = createWorldSim(startScore, canvasWidth, canvasHeight, false, null);
  }

  const [hud, setHud] = useState<HudSnapshot>(() => buildHudSnapshot(simRef.current!));
  const hudRef = useRef<HudSnapshot>(hud);
  hudRef.current = hud;

  const syncHudSnapshot = useCallback((sim: WorldSim, force = false) => {
    const next = buildHudSnapshot(sim);
    if (force || !areHudSnapshotsEqual(hudRef.current, next)) {
      hudRef.current = next;
      setHud(next);
    }
  }, []);

  const shiftHeldRef = useRef(false);
  const fireKeyHeldRef = useRef(false);
  const reloadEdgeRef = useRef(false);
  const interactEdgeRef = useRef(false);
  const healEdgeRef = useRef(false);
  const dodgeEdgeRef = useRef(false);
  const meleeEdgeRef = useRef(false);
  const pulseEdgeRef = useRef(false);
  const switchWeaponRef = useRef<WeaponId | null>(null);
  const cycleWeaponEdgeRef = useRef(false);

  useEffect(() => {
    const linkId = 'dead-zone-google-fonts';
    if (!document.getElementById(linkId)) {
      const link = document.createElement('link');
      link.id = linkId;
      link.rel = 'stylesheet';
      link.href =
        'https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@500;700;800&family=Silkscreen:wght@400;700&display=swap';
      document.head.appendChild(link);
    }
    return () => {
      nocturneAudio.dispose();
      resetEnginePerfState();
      clearRendererCaches();
      clearMonsterCaches();
      clearModularSpriteCache();
    };
  }, []);

  useEffect(() => {
    return perfMonitor.subscribe(() => {
      setPerfMonitorOn(perfMonitor.enabled);
    });
  }, []);

  useEffect(() => {
    nocturneAudio.setMusicEnabled(audioPrefs.musicEnabled);
    nocturneAudio.setMusicVolume(audioPrefs.musicVolume);
    nocturneAudio.setSfxEnabled(audioPrefs.sfxEnabled);
    nocturneAudio.setSfxVolume(audioPrefs.sfxVolume);
    gameAudio.setMuted(!audioPrefs.sfxEnabled || audioPrefs.sfxVolume <= 0.001);
    gameAudio.setVolume(audioPrefs.sfxVolume);
    writeAudioPreferences(audioPrefs);
  }, [audioPrefs]);

  useEffect(() => {
    let mode: AudioSceneMode = 'gameplay';
    if (gameState.status === 'START') {
      mode = 'menu';
    } else if (gameState.status === 'GAME_OVER' || gameState.status === 'VICTORY') {
      mode = 'gameover';
    } else if (isDialogueOpen) {
      mode = 'dialogue';
    } else if (isGameMenuOpen || isMapOpen || isInvOpen || isRosterOpen || isBestiaryOpen) {
      mode = 'pause';
    } else {
      mode = 'gameplay';
    }
    nocturneAudio.setSceneMode(mode);
  }, [gameState.status, isGameMenuOpen, isDialogueOpen, isMapOpen, isInvOpen, isRosterOpen, isBestiaryOpen]);

  useEffect(() => {
    if (gameState.level !== prevLevelRef.current) {
      prevLevelRef.current = gameState.level;
      levelStartScoreRef.current = gameStateRef.current.score;
    }
  }, [gameState.level]);

  useEffect(() => {
    if (gameState.status === 'VICTORY') {
      runWonRef.current = true;
      gameAudio.playVictoryFanfare();
    } else if (gameState.status === 'GAME_OVER') {
      gameAudio.playDefeatMotif();
    }
  }, [gameState.status]);

  useEffect(() => {
    const canHandle = gameState.status !== 'START' || isOverlayPausedRef.current;
    (window as CustomWindow).canHandleBackKey = canHandle;
    if (window.parent && window.parent !== window) {
      window.parent.postMessage(
        {type: 'PLAYGROUND_CAN_HANDLE_BACK_KEY', value: canHandle},
        '*',
      );
    }
  }, [gameState.status, isGameMenuOpen, isHowToPlayOpen, isMapOpen, isInvOpen, isDialogueOpen, isAudioOpen, isRosterOpen, isBestiaryOpen]);

  const inputRef = useInput(canvasRef, true, {
    width: canvasWidth,
    height: canvasHeight,
  });

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const key = e.key.toLowerCase();
      if (!e.repeat && (e.key === 'F3' || e.key === '`')) {
        e.preventDefault();
        perfMonitor.toggleEnabled();
        return;
      }
      if (e.key === 'Shift') shiftHeldRef.current = true;
      if (e.key === ' ' || e.code === 'Space') fireKeyHeldRef.current = true;
      if (!isOverlayPausedRef.current && simRef.current && gameStateRef.current.status === 'PLAYING') {
        if (e.key === '+' || e.key === '=') {
          e.preventDefault();
          adjustCameraZoom(simRef.current, 0.1);
          syncHudSnapshot(simRef.current);
          return;
        }
        if (e.key === '-' || e.key === '_') {
          e.preventDefault();
          adjustCameraZoom(simRef.current, -0.1);
          syncHudSnapshot(simRef.current);
          return;
        }
        if (e.key === '0' && !e.repeat) {
          e.preventDefault();
          resetCameraZoom(simRef.current);
          syncHudSnapshot(simRef.current);
          return;
        }
      }
      if (!e.repeat) {
        if (key === 'r') reloadEdgeRef.current = true;
        if (key === 'e') interactEdgeRef.current = true;
        if (key === 'h') healEdgeRef.current = true;
        if (key === 'c') dodgeEdgeRef.current = true;
        if (key === 'f' || key === 'v') meleeEdgeRef.current = true;
        if (key === 'g') pulseEdgeRef.current = true;
        if (key === 'q') cycleWeaponEdgeRef.current = true;
        if (key === '1') switchWeaponRef.current = 'pistol';
        if (key === '2') switchWeaponRef.current = 'smg';
        if (key === '3') switchWeaponRef.current = 'shotgun';
        if (key === '4') switchWeaponRef.current = 'bio_pulse';
        if ((key === 'z' || key === 'x' || key === 'b') && gameStateRef.current.status === 'PLAYING' && !isOverlayPausedRef.current && simRef.current) {
          triggerActiveSkill(simRef.current, key as 'z' | 'x' | 'b', {
            onScoreChange: (sc) => setGameState((p) => ({...p, score: sc})),
            onGameOver: () => {},
            onVictory: () => {},
            onOpenStash: () => {},
          });
          setHud(buildHudSnapshot(simRef.current));
        }

        if (key === 'm' && gameStateRef.current.status === 'PLAYING' && !isDialogueOpen) {
          e.preventDefault();
          gameAudio.playCrispClick();
          setIsInvOpen(false);
          setIsGameMenuOpen(false);
          if (simRef.current) setSelectedDistId(simRef.current.activeDistrictId);
          setIsMapOpen((o) => !o);
          return;
        }
        if ((key === 'i' || e.key === 'Tab') && gameStateRef.current.status === 'PLAYING' && !isDialogueOpen) {
          e.preventDefault();
          gameAudio.playCrispClick();
          setIsMapOpen(false);
          setIsGameMenuOpen(false);
          setIsInvOpen((o) => !o);
          setInvVersion((v) => v + 1);
          return;
        }
        if (key === 'escape' || key === 'p') {
          if (isBestiaryOpen) {
            e.preventDefault();
            setIsBestiaryOpen(false);
            return;
          }
          if (isRosterOpen) {
            e.preventDefault();
            setIsRosterOpen(false);
            return;
          }
          if (isAudioOpen) {
            e.preventDefault();
            setIsAudioOpen(false);
            return;
          }
          if (isDialogueOpen) {
            e.preventDefault();
            if (simRef.current) simRef.current.activeDialogue = null;
            setIsDialogueOpen(false);
            return;
          }
          if (isHowToPlayOpen) {
            e.preventDefault();
            setIsHowToPlayOpen(false);
            return;
          }
          if (isMapOpen) {
            e.preventDefault();
            setIsMapOpen(false);
            return;
          }
          if (isInvOpen) {
            e.preventDefault();
            setIsInvOpen(false);
            return;
          }
          if (gameStateRef.current.status === 'PLAYING') {
            e.preventDefault();
            gameAudio.playCrispClick();
            setIsGameMenuOpen((open) => !open);
          }
        }
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.key === 'Shift') shiftHeldRef.current = false;
      if (e.key === ' ' || e.code === 'Space') fireKeyHeldRef.current = false;
    };
    const onContextMenu = (e: MouseEvent) => {
      if (gameStateRef.current.status === 'PLAYING' && !isOverlayPausedRef.current) {
        e.preventDefault();
        dodgeEdgeRef.current = true;
      }
    };
    const onBlur = () => {
      shiftHeldRef.current = false;
      fireKeyHeldRef.current = false;
      reloadEdgeRef.current = false;
      interactEdgeRef.current = false;
      healEdgeRef.current = false;
      dodgeEdgeRef.current = false;
      meleeEdgeRef.current = false;
      pulseEdgeRef.current = false;
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('contextmenu', onContextMenu);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('contextmenu', onContextMenu);
      window.removeEventListener('blur', onBlur);
    };
  }, [isAudioOpen, isHowToPlayOpen, isMapOpen, isInvOpen, isDialogueOpen, isRosterOpen, isBestiaryOpen]);

  // Adjustable mouse-wheel & two-finger pinch-to-zoom on canvas (ignored while modals are open)
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    let lastPinchDist = 0;

    const onWheel = (e: WheelEvent) => {
      if (isOverlayPausedRef.current || gameStateRef.current.status !== 'PLAYING' || !simRef.current) return;
      e.preventDefault();
      const step = e.deltaY < 0 ? 0.08 : -0.08;
      adjustCameraZoom(simRef.current, step);
      syncHudSnapshot(simRef.current);
    };

    const onTouchStart = (e: TouchEvent) => {
      if (isOverlayPausedRef.current || gameStateRef.current.status !== 'PLAYING') return;
      if (e.touches.length === 2) {
        const dx = e.touches[1].clientX - e.touches[0].clientX;
        const dy = e.touches[1].clientY - e.touches[0].clientY;
        lastPinchDist = Math.hypot(dx, dy);
      }
    };

    const onTouchMove = (e: TouchEvent) => {
      if (isOverlayPausedRef.current || gameStateRef.current.status !== 'PLAYING' || !simRef.current) return;
      if (e.touches.length === 2 && lastPinchDist > 12) {
        const dx = e.touches[1].clientX - e.touches[0].clientX;
        const dy = e.touches[1].clientY - e.touches[0].clientY;
        const dist = Math.hypot(dx, dy);
        const delta = (dist - lastPinchDist) * 0.0025;
        if (Math.abs(delta) > 0.01) {
          adjustCameraZoom(simRef.current, delta);
          syncHudSnapshot(simRef.current);
          lastPinchDist = dist;
        }
      }
    };

    const onTouchEnd = () => {
      lastPinchDist = 0;
    };

    canvas.addEventListener('wheel', onWheel, {passive: false});
    canvas.addEventListener('touchstart', onTouchStart, {passive: true});
    canvas.addEventListener('touchmove', onTouchMove, {passive: true});
    canvas.addEventListener('touchend', onTouchEnd, {passive: true});
    canvas.addEventListener('touchcancel', onTouchEnd, {passive: true});
    return () => {
      canvas.removeEventListener('wheel', onWheel);
      canvas.removeEventListener('touchstart', onTouchStart);
      canvas.removeEventListener('touchmove', onTouchMove);
      canvas.removeEventListener('touchend', onTouchEnd);
      canvas.removeEventListener('touchcancel', onTouchEnd);
    };
  }, [syncHudSnapshot]);

  const persistBest = useCallback((stats: RunStats) => {
    writeStoredBestScore(stats.score);
    writeStoredBestTime(stats.timeSurvived);
    setBestScore(readStoredBestScore());
    setBestTime(readStoredBestTime());
  }, []);

  const startRun = useCallback(
    (level: number, score: number, loadSave = false) => {
      levelStartScoreRef.current = score;
      prevLevelRef.current = level;
      runWonRef.current = false;
      setIsGameMenuOpen(false);
      setIsHowToPlayOpen(false);
      setIsMapOpen(false);
      setIsInvOpen(false);
      setIsDialogueOpen(false);
      setIsAudioOpen(false);
      setIsRosterOpen(false);
      setIsBestiaryOpen(false);
      shiftHeldRef.current = false;
      fireKeyHeldRef.current = false;
      reloadEdgeRef.current = false;
      interactEdgeRef.current = false;
      healEdgeRef.current = false;
      dodgeEdgeRef.current = false;
      meleeEdgeRef.current = false;
      pulseEdgeRef.current = false;

      const save = loadSave ? loadSaveFromStorage() : null;
      const fresh = createWorldSim(score, canvasWidth, canvasHeight, !save, save);
      simRef.current = fresh;
      setSelectedDistId(fresh.activeDistrictId);
      setHud(buildHudSnapshot(fresh));
      setSaveExists(hasSavedRun());
      setGameState({
        status: 'PLAYING',
        level,
        score: fresh.score,
      });

      gameAudio.resume();
      nocturneAudio.unlockAndStartMusic();
      if (sdk) sdk.startGame();
    },
    [sdk, canvasWidth, canvasHeight],
  );

  const initGame = useCallback(() => {
    if (persistenceEnabled && !runWonRef.current) {
      startRun(gameStateRef.current.level, levelStartScoreRef.current, false);
    } else {
      startRun(1, 0, false);
    }
  }, [startRun, persistenceEnabled]);

  const continueSavedRun = useCallback(() => {
    startRun(1, 0, true);
  }, [startRun]);

  const startNewRunFresh = useCallback(() => {
    clearSavedRun();
    setSaveExists(false);
    startRun(1, 0, false);
  }, [startRun]);

  const resetGame = useCallback(() => {
    startRun(1, 0, false);
  }, [startRun]);

  const quitToMenu = useCallback(() => {
    if (simRef.current && gameStateRef.current.status === 'PLAYING') {
      saveGameToStorage(simRef.current);
      setSaveExists(hasSavedRun());
    }
    setIsGameMenuOpen(false);
    setIsHowToPlayOpen(false);
    setIsMapOpen(false);
    setIsInvOpen(false);
    setIsDialogueOpen(false);
    setIsAudioOpen(false);
    setIsRosterOpen(false);
    setIsBestiaryOpen(false);
    const demo = createWorldSim(0, canvasWidth, canvasHeight, false, null);
    simRef.current = demo;
    setHud(buildHudSnapshot(demo));
    setGameState({status: 'START', level: 1, score: 0});
  }, [canvasWidth, canvasHeight]);

  usePlaygroundGameLifecycle(gameState, sdk);

  const hasAutoplayed = useRef(false);
  useEffect(() => {
    if (!hasAutoplayed.current && new URLSearchParams(window.location.search).has('autoplay')) {
      hasAutoplayed.current = true;
      initGame();
    }
  }, [initGame]);

  const update = (dt: number) => {
    const sim = simRef.current;
    if (!sim) return;

    if (gameStateRef.current.status === 'START') {
      updateTitleDemo(sim, dt, canvasWidth, canvasHeight);
      return;
    }

    if (gameStateRef.current.status !== 'PLAYING' || isOverlayPausedRef.current) {
      return;
    }

    const reloadEdge = reloadEdgeRef.current;
    const interactEdge = interactEdgeRef.current;
    const healEdge = healEdgeRef.current;
    const dodgeEdge = dodgeEdgeRef.current;
    const meleeEdge = meleeEdgeRef.current;
    const pulseEdge = pulseEdgeRef.current;
    const sw = switchWeaponRef.current;
    const cyc = cycleWeaponEdgeRef.current;
    reloadEdgeRef.current = false;
    interactEdgeRef.current = false;
    healEdgeRef.current = false;
    dodgeEdgeRef.current = false;
    meleeEdgeRef.current = false;
    pulseEdgeRef.current = false;
    switchWeaponRef.current = null;
    cycleWeaponEdgeRef.current = false;

    updateWorldSim(
      sim,
      dt,
      {
        input: inputRef.current,
        touch: touchRef.current,
        shiftHeld: shiftHeldRef.current,
        reloadPressedEdge: reloadEdge,
        interactPressedEdge: interactEdge,
        healPressedEdge: healEdge,
        dodgePressedEdge: dodgeEdge,
        meleePressedEdge: meleeEdge,
        pulsePressedEdge: pulseEdge,
        switchWeaponId: sw,
        cycleWeaponEdge: cyc,
        fireKeyHeld: fireKeyHeldRef.current,
        assistOn: assistOnRef.current,
        canvasW: canvasWidth,
        canvasH: canvasHeight,
      },
      {
        onScoreChange: (newScore) => {
          setGameState((prev) => (prev.score === newScore ? prev : {...prev, score: newScore}));
        },
        onGameOver: () => {
          const stats: RunStats = {
            score: sim.score,
            kills: sim.kills,
            timeSurvived: sim.timeSurvived,
            liberated: sim.districts.filter((d) => d.status === 'liberated').length,
            survivors: sim.map.survivors.filter((s) => s.rescued).length,
            won: false,
          };
          setLastRunStats(stats);
          persistBest(stats);
          setHud(buildHudSnapshot(sim));
          setGameState((prev) => ({...prev, status: 'GAME_OVER', score: sim.score}));
        },
        onVictory: () => {
          const stats: RunStats = {
            score: sim.score,
            kills: sim.kills,
            timeSurvived: sim.timeSurvived,
            liberated: sim.districts.length,
            survivors: sim.map.survivors.filter((s) => s.rescued).length,
            won: true,
          };
          setLastRunStats(stats);
          persistBest(stats);
          setHud(buildHudSnapshot(sim));
          setGameState((prev) => ({...prev, status: 'VICTORY', score: sim.score}));
        },
        onOpenStash: () => {
          setRpgTab('craft');
          setIsInvOpen(true);
          setInvVersion((v) => v + 1);
        },
        onDialogueChange: (open) => {
          setIsDialogueOpen(open);
          setHud(buildHudSnapshot(sim));
        },
        onOpenMerchant: (merchantId) => {
          setActiveMerchantId(merchantId);
          setRpgTab('shop');
          setIsInvOpen(true);
          setInvVersion((v) => v + 1);
        },
      },
    );

    if (sim.globalTime - sim.lastHudSync >= 0.095) {
      sim.lastHudSync = sim.globalTime;
      syncHudSnapshot(sim);
    }
  };

  // Manage full-DPR backing-store sizing cleanly via ResizeObserver & resize listener
  // (never touches canvas.width inside the 60 FPS draw loop!)
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    // Request opaque 2D context (`alpha: false`) to eliminate full-viewport compositor alpha blending!
    const ctx = canvas.getContext('2d', {alpha: false});
    ctxRef.current = ctx;
    const syncCanvasSize = () => {
      const c = ctxRef.current ?? canvas.getContext('2d', {alpha: false});
      if (c) {
        ctxRef.current = c;
        prepareCanvas(c, canvasWidth, canvasHeight);
      }
    };
    syncCanvasSize();
    const ro =
      typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(syncCanvasSize)
        : null;
    if (ro && canvas.parentElement) ro.observe(canvas.parentElement);
    window.addEventListener('resize', syncCanvasSize);
    return () => {
      ro?.disconnect();
      window.removeEventListener('resize', syncCanvasSize);
    };
  }, [canvasWidth, canvasHeight]);

  const draw = (ctx: CanvasRenderingContext2D) => {
    const sim = simRef.current;
    if (!sim) return;
    const isPlaying =
      gameStateRef.current.status === 'PLAYING' && !isOverlayPausedRef.current;
    drawIsometricWorld(
      ctx,
      sim,
      canvasWidth,
      canvasHeight,
      inputRef.current.pointer.x,
      inputRef.current.pointer.y,
      !touchRef.current.usingTouch,
      isPlaying,
      lastFrameMsRef.current,
    );
  };

  const updateRef = useRef(update);
  const drawRef = useRef(draw);
  updateRef.current = update;
  drawRef.current = draw;

  const drawCanvasFrame = useCallback(() => {
    let ctx = ctxRef.current;
    if (!ctx) {
      ctx = canvasRef.current?.getContext('2d', {alpha: false}) ?? null;
      ctxRef.current = ctx;
    }
    if (ctx) drawRef.current(ctx);
  }, []);

  const handleCancelInput = useCallback(() => {
    const cancel = inputRef.current?.actions.cancel;
    if (cancel && !lastCancelRef.current) {
      if (gameStateRef.current.status === 'START' && !isOverlayPausedRef.current) {
        exitChat({}).catch(() => {});
      }
    }
    lastCancelRef.current = Boolean(cancel);
  }, [exitChat, inputRef]);

  useEffect(() => {
    if (!isPageVisible) return;
    stepperRef.current = createFixedStepper(getConfig('stepMs'), getConfig('maxSubSteps'));
    perfMonitor.markFrameSkip();
    let raf = 0;
    let prevTime = 0;
    const loop = (time: number) => {
      if (perfMonitor.enabled) {
        perfMonitor.recordFrame(performance.now(), simRef.current);
      }
      if (prevTime > 0) {
        const frameMs = time - prevTime;
        lastFrameMsRef.current = frameMs;
        recordFrameSample(frameMs);
      }
      prevTime = time;
      handleCancelInput();
      stepperRef.current?.(time, (rawDt) => {
        const dt = Math.min(rawDt, 0.05);
        updateRef.current(dt);
      });
      drawCanvasFrame();
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [drawCanvasFrame, handleCancelInput, isPageVisible]);

  const handleToggleMusic = useCallback(() => {
    nocturneAudio.unlockAndStartMusic();
    setAudioPrefs((prev) => ({...prev, musicEnabled: !prev.musicEnabled}));
  }, []);

  const handleMusicVolumeChange = useCallback((volume: number) => {
    nocturneAudio.unlockAndStartMusic();
    const clamped = Math.max(0, Math.min(1, volume));
    setAudioPrefs((prev) => ({
      ...prev,
      musicVolume: clamped,
      musicEnabled: clamped > 0 ? true : prev.musicEnabled,
    }));
  }, []);

  const handleToggleSfx = useCallback(() => {
    nocturneAudio.unlockAndStartMusic();
    setAudioPrefs((prev) => ({...prev, sfxEnabled: !prev.sfxEnabled}));
  }, []);

  const handleSfxVolumeChange = useCallback((volume: number) => {
    nocturneAudio.unlockAndStartMusic();
    const clamped = Math.max(0, Math.min(1, volume));
    setAudioPrefs((prev) => ({
      ...prev,
      sfxVolume: clamped,
      sfxEnabled: clamped > 0 ? true : prev.sfxEnabled,
    }));
  }, []);

  const handleToggleMuteAll = useCallback(() => {
    nocturneAudio.unlockAndStartMusic();
    setAudioPrefs((prev) => {
      const allMuted = !prev.musicEnabled && !prev.sfxEnabled;
      return {
        ...prev,
        musicEnabled: allMuted,
        sfxEnabled: allMuted,
      };
    });
  }, []);

  const openAudioSettings = useCallback(() => {
    nocturneAudio.unlockAndStartMusic();
    setIsAudioOpen((o) => !o);
  }, []);

  const allAudioMuted = !audioPrefs.musicEnabled && !audioPrefs.sfxEnabled;
  const anyAudioMuted = !audioPrefs.musicEnabled || !audioPrefs.sfxEnabled;

  const handleDialogueChoice = (choiceIdx: 0 | 1) => {
    const sim = simRef.current;
    if (!sim || !sim.activeDialogue) return;
    applyDialogueChoice(sim, sim.activeDialogue.npcId, choiceIdx, (newScore) => {
      setGameState((prev) => ({...prev, score: newScore}));
    });
    setHud(buildHudSnapshot(sim));
  };

  const closeDialogue = () => {
    if (simRef.current) simRef.current.activeDialogue = null;
    setIsDialogueOpen(false);
    if (simRef.current) setHud(buildHudSnapshot(simRef.current));
  };

  const hpPct = Math.max(0, Math.min(100, (hud.hp / Math.max(1, hud.maxHp)) * 100));
  const armorPct = Math.max(0, Math.min(100, (hud.armor / Math.max(1, hud.maxArmor)) * 100));
  const hpColor = hpPct > 55 ? THEME.hpFull : hpPct > 30 ? THEME.hpWarn : THEME.hpCrit;
  const stamPct = Math.max(0, Math.min(100, (hud.stamina / Math.max(1, hud.maxStamina)) * 100));

  const sim = simRef.current;
  const selectedDist = sim?.districts[selectedDistId] ?? sim?.districts[0];
  const savedLiberated = useMemo(() => {
    if (!saveExists) return 0;
    const savedPreview = loadSaveFromStorage();
    return savedPreview
      ? savedPreview.districts.filter((d) => d.status === 'liberated').length
      : 0;
  }, [saveExists]);

  const activeNpcDef = hud.activeDialogue
    ? ANIME_NPCS.find((n) => n.id === hud.activeDialogue?.npcId) ?? null
    : null;

  return (
    <div
      className="fixed inset-0 w-screen h-screen overflow-hidden touch-none flex flex-col items-center bg-[#0e1120] text-slate-100 select-none"
      style={{fontFamily: THEME.fontBody}}>
      {/* COMPACT EDGE-TO-EDGE TOP HUD (zero overflow at 360px, zero touch-corner overlap) */}
      <header className="w-full max-w-full overflow-x-hidden flex flex-wrap items-center justify-between gap-x-1.5 gap-y-1 px-2 sm:px-3 py-1.5 bg-[#0e1120]/85 backdrop-blur-md border-b border-cyan-500/25 shadow-[0_2px_16px_rgba(0,0,0,0.45)] z-20 shrink-0">
        <div className="flex flex-wrap items-center gap-1.5 min-w-0">
          <div className="flex items-center gap-1 bg-slate-950/75 backdrop-blur-sm border border-rose-500/40 shadow-[inset_0_1px_0_rgba(255,255,255,0.08)] rounded-md px-1.5 py-0.5 shrink-0">
            <Heart size={11} className="text-rose-400 shrink-0" />
            <div className="relative w-10 sm:w-14 h-2.5 bg-slate-900/90 rounded-sm overflow-hidden border border-slate-800">
              <div
                className="absolute inset-y-0 left-0 bg-amber-200/70 transition-all duration-500 delay-150"
                style={{width: `${hpPct}%`}}
              />
              <div
                className="relative h-full transition-all duration-100"
                style={{
                  width: `${hpPct}%`,
                  background: `linear-gradient(90deg, ${hpColor}, ${hpPct > 55 ? '#86efac' : hpPct > 30 ? '#fde047' : '#fb7185'})`,
                }}
              />
            </div>
            <span className="text-[10px] sm:text-xs font-bold tabular-nums w-6 text-right">{hud.hp}</span>
          </div>

          <div className="flex items-center gap-1 bg-slate-950/75 backdrop-blur-sm border border-cyan-400/45 shadow-[inset_0_1px_0_rgba(255,255,255,0.08)] rounded-md px-1.5 py-0.5 shrink-0">
            <Shield size={10} className="text-cyan-300 shrink-0" />
            <div className="w-8 sm:w-11 h-2 bg-slate-900/90 rounded-sm overflow-hidden border border-slate-800">
              <div
                className="h-full transition-all duration-100"
                style={{
                  width: `${armorPct}%`,
                  background: 'linear-gradient(90deg, #0284c7, #67e8f9)',
                }}
              />
            </div>
          </div>

          <div className="flex items-center gap-1 bg-slate-950/75 backdrop-blur-sm border border-amber-400/35 shadow-[inset_0_1px_0_rgba(255,255,255,0.06)] rounded-md px-1.5 py-0.5 shrink-0 max-[400px]:hidden">
            <Zap size={10} className="text-amber-300 shrink-0" />
            <div className="w-7 sm:w-10 h-2 bg-slate-900/90 rounded-sm overflow-hidden border border-slate-800">
              <div
                className="h-full transition-all duration-75"
                style={{
                  width: `${stamPct}%`,
                  background: hud.sprinting
                    ? 'linear-gradient(90deg, #f59e0b, #fef08a)'
                    : 'linear-gradient(90deg, #06b6d4, #67e8f9)',
                }}
              />
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              cycleWeaponEdgeRef.current = true;
            }}
            className="flex items-center gap-1 bg-slate-950/85 backdrop-blur-sm border border-amber-400/55 hover:border-amber-200 shadow-[inset_0_1px_0_rgba(255,255,255,0.1)] rounded-md px-1.5 py-0.5 text-[10px] sm:text-xs whitespace-nowrap shrink-0 cursor-pointer">
            <WeaponIcon weaponId={hud.activeWeapon} size={22} />
            <span className="font-bold text-amber-200">{hud.weaponShort}</span>
            <span className="font-bold text-amber-400 tabular-nums">
              {hud.activeWeaponIsMelee ? 'MLY' : hud.magSize === 0 ? '∞' : hud.reloading ? 'RLD' : `${hud.mag}/${hud.reserve}`}
            </span>
          </button>
          <span className="hidden sm:inline-block px-1.5 py-0.5 rounded bg-amber-950/80 border border-amber-400/50 text-[10px] font-bold text-amber-300 tabular-nums shrink-0">
            {hud.coins}G
          </span>

          <button
            type="button"
            onClick={() => {
              healEdgeRef.current = true;
            }}
            className="flex items-center gap-1 bg-slate-950/85 backdrop-blur-sm border border-emerald-400/45 hover:border-emerald-200 shadow-[inset_0_1px_0_rgba(255,255,255,0.08)] rounded-md px-1.5 py-0.5 text-[10px] sm:text-xs whitespace-nowrap shrink-0 cursor-pointer">
            <span className="text-emerald-300 font-bold">+{hud.medkits}</span>
            <span className="max-[400px]:hidden text-slate-400 text-[9px]">MED</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 min-w-0 max-[380px]:order-3">
          <div className="flex items-center gap-1.5 bg-slate-950/75 backdrop-blur-sm border border-slate-700/80 shadow-[inset_0_1px_0_rgba(255,255,255,0.06)] rounded-md px-1.5 py-0.5 text-[10px] sm:text-xs whitespace-nowrap shrink-0">
            <span
              className="font-bold tracking-wide"
              style={{
                color:
                  hud.districtStatus === 'liberated'
                    ? THEME.extractGreen
                    : hud.districtStatus === 'raid'
                      ? THEME.hazardAmber
                      : '#fda4af',
              }}>
              {hud.districtShort}
            </span>
            <span className="text-slate-400 tabular-nums">
              {hud.districtStatus === 'liberated' ? 'SAFE' : `${hud.districtInfection}%`}
            </span>
          </div>
          <div className="hidden sm:flex items-center gap-1.5 bg-slate-950/75 backdrop-blur-sm border border-slate-700/80 rounded-md px-1.5 py-0.5 text-[10px] text-slate-300 whitespace-nowrap shrink-0">
            <span>{hud.clockText}</span>
            <span className="text-amber-300 font-bold">{hud.dayPhaseLabel}</span>
            <span className="text-cyan-300 uppercase">{hud.weather}</span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1 min-w-0 shrink-0">
          <button
            type="button"
            onClick={() => {
              gameAudio.playCrispClick();
              setIsInvOpen(false);
              if (simRef.current) setSelectedDistId(simRef.current.activeDistrictId);
              setIsMapOpen((o) => !o);
            }}
            aria-label="Open City Map"
            className="px-2 py-1 min-h-[30px] rounded border border-cyan-500/50 bg-slate-900 hover:bg-cyan-500/20 text-cyan-200 text-[10px] sm:text-xs font-bold cursor-pointer">
            MAP
          </button>
          <button
            type="button"
            onClick={() => {
              gameAudio.playCrispClick();
              setIsMapOpen(false);
              setIsRosterOpen(false);
              setIsBestiaryOpen(false);
              setRpgTab('weapons');
              setIsInvOpen((o) => !o);
              setInvVersion((v) => v + 1);
            }}
            aria-label="Open RPG Hub (Weapons, Magic, Shop, Quests, Allies)"
            className="relative px-2 py-1 min-h-[30px] rounded border border-violet-500/50 bg-slate-900 hover:bg-violet-500/20 text-violet-200 text-[10px] sm:text-xs font-bold flex items-center gap-1 cursor-pointer">
            <Package size={12} />
            <span className="max-[420px]:hidden">RPG</span>
            {hud.claimableQuestsCount > 0 && (
              <span className="w-2 h-2 rounded-full bg-amber-400 animate-pulse" />
            )}
          </button>
          <button
            type="button"
            onClick={() => {
              gameAudio.playCrispClick();
              setIsMapOpen(false);
              setIsInvOpen(false);
              setIsRosterOpen(false);
              setIsBestiaryOpen((o) => !o);
            }}
            aria-label="Open 8,000 Monster Bestiary"
            className="px-2 py-1 min-h-[30px] rounded border border-rose-500/50 bg-slate-900 hover:bg-rose-500/20 text-rose-200 text-[10px] sm:text-xs font-bold cursor-pointer">
            8K
          </button>
          <button
            type="button"
            onClick={() => {
              gameAudio.playCrispClick();
              setIsMapOpen(false);
              setIsInvOpen(false);
              setIsBestiaryOpen(false);
              setIsRosterOpen((o) => !o);
            }}
            aria-label="Open 1,500 Character Roster & Codex"
            className="px-2 py-1 min-h-[30px] rounded border border-emerald-500/50 bg-slate-900 hover:bg-emerald-500/20 text-emerald-200 text-[10px] sm:text-xs font-bold flex items-center gap-1 cursor-pointer">
            <Sparkles size={12} />
            <span className="max-[460px]:hidden">1.5K</span>
          </button>
          <button
            type="button"
            onClick={openAudioSettings}
            aria-label="Open Audio Settings"
            className="p-1.5 min-h-[30px] rounded border border-slate-700 bg-slate-900 hover:bg-cyan-500/20 hover:border-cyan-400/70 text-slate-200 cursor-pointer">
            {allAudioMuted ? (
              <VolumeX size={13} className="text-rose-400" />
            ) : anyAudioMuted ? (
              <Volume2 size={13} className="text-amber-300" />
            ) : (
              <Volume2 size={13} className="text-emerald-400" />
            )}
          </button>
          <button
            type="button"
            onClick={() => {
              gameAudio.playCrispClick();
              if (gameState.status === 'PLAYING') {
                setIsMapOpen(false);
                setIsInvOpen(false);
                setIsGameMenuOpen((open) => !open);
              }
            }}
            aria-label="Open Game Menu"
            className="shrink-0 flex items-center gap-1 px-2 py-1 min-h-[30px] rounded border border-amber-500/60 bg-slate-900 hover:bg-amber-500/20 text-amber-200 text-[10px] sm:text-xs font-bold cursor-pointer">
            <Menu size={13} />
            <span className="max-[400px]:hidden">MENU</span>
          </button>
        </div>
      </header>

      {/* PLAYFIELD */}
      <div className="flex-1 w-full min-h-0 relative flex items-center justify-center bg-[#0e1120]">
        <canvas
          ref={canvasRef}
          width={canvasWidth}
          height={canvasHeight}
          style={{
            aspectRatio: `${canvasWidth} / ${canvasHeight}`,
            width: `min(100%, calc(100vh * ${canvasWidth} / ${canvasHeight}))`,
          }}
          className="h-auto max-w-full max-h-full block cursor-crosshair"
        />

        {/* Compact Top-Left Story Objective Chip (safe zone away from touch controls!) */}
        {gameState.status === 'PLAYING' && !isOverlayPausedRef.current && (
          <div className="pointer-events-none absolute top-2 left-2 z-20 max-w-[180px] sm:max-w-[235px] bg-[#0e1120]/80 backdrop-blur-md border border-cyan-400/50 rounded-lg px-2.5 py-1 shadow-[0_4px_18px_rgba(0,0,0,0.45),inset_0_1px_0_rgba(255,255,255,0.08)]">
            <div className="text-[9px] font-bold tracking-widest text-cyan-300">
              MISSION {hud.storyStage + 1}/6
            </div>
            <div className="text-[10px] sm:text-[11px] font-bold text-white leading-tight truncate">
              {hud.storyTitle}
            </div>
            <div className="text-[9px] text-slate-300 leading-tight truncate hidden sm:block">
              {hud.storyHint}
            </div>
          </div>
        )}

        {/* Optional Zero-Overhead Real-Time Performance Monitor Overlay */}
        <PerfMonitorOverlay />

        {/* Compact Top-Right Zoom Chip (hidden on narrow portrait <640px for zero clutter & zero touch overlap!) */}
        {gameState.status === 'PLAYING' && !isOverlayPausedRef.current && (
          <div className="hidden sm:flex absolute top-2 right-2 z-20 items-center gap-1 bg-[#0e1120]/80 backdrop-blur-md border border-slate-700/80 rounded-lg px-1.5 py-0.5 shadow-lg text-[10px] font-bold text-slate-200">
            <button
              type="button"
              aria-label="Zoom Out"
              onClick={() => {
                if (simRef.current) {
                  adjustCameraZoom(simRef.current, -0.1);
                  setHud(buildHudSnapshot(simRef.current));
                }
              }}
              className="w-5 h-5 rounded bg-slate-800 hover:bg-cyan-500/30 text-cyan-200 flex items-center justify-center cursor-pointer">
              -
            </button>
            <button
              type="button"
              title="Reset Zoom (0)"
              onClick={() => {
                if (simRef.current) {
                  resetCameraZoom(simRef.current);
                  setHud(buildHudSnapshot(simRef.current));
                }
              }}
              className="px-1 tabular-nums text-amber-200 hover:text-white cursor-pointer">
              {Math.round((hud.cameraZoom || 0.82) * 100)}%
            </button>
            <button
              type="button"
              aria-label="Zoom In"
              onClick={() => {
                if (simRef.current) {
                  adjustCameraZoom(simRef.current, 0.1);
                  setHud(buildHudSnapshot(simRef.current));
                }
              }}
              className="w-5 h-5 rounded bg-slate-800 hover:bg-cyan-500/30 text-cyan-200 flex items-center justify-center cursor-pointer">
              +
            </button>
          </div>
        )}

        {/* Boss Health Bar with delayed trailing damage-ghost bar */}
        {gameState.status === 'PLAYING' && !isOverlayPausedRef.current && hud.boss && (
          <div className="pointer-events-none absolute top-3 inset-x-0 z-20 flex justify-center px-4">
            <div className="w-full max-w-md bg-[#0e1120]/88 backdrop-blur-md border border-rose-400/90 rounded-lg px-3 py-1.5 shadow-[0_6px_28px_rgba(225,29,72,0.35),inset_0_1px_0_rgba(255,255,255,0.12)]">
              <div className="flex items-center justify-between gap-2 text-[10px] sm:text-xs font-bold tracking-widest mb-1">
                <span className="text-rose-300 truncate flex items-center gap-1.5">
                  <span>{hud.boss.name}</span>
                  {hud.boss.element && (
                    <span
                      className="text-[8px] px-1 py-0.5 rounded uppercase border"
                      style={{
                        borderColor: ELEMENT_COLORS[hud.boss.element],
                        color: ELEMENT_COLORS[hud.boss.element],
                      }}>
                      {hud.boss.element}
                    </span>
                  )}
                  {hud.boss.rarity && (
                    <span
                      className="text-[8px] px-1 py-0.5 rounded uppercase border"
                      style={{
                        borderColor: RARITY_COLORS[(hud.boss.rarity as CharacterRarity) ?? 'mythic'],
                        color: RARITY_COLORS[(hud.boss.rarity as CharacterRarity) ?? 'mythic'],
                      }}>
                      {hud.boss.rarity}
                    </span>
                  )}
                  {hud.boss.rage ? <span className="text-amber-300">· PHASE 2</span> : null}
                </span>
                <span className="text-amber-300 tabular-nums shrink-0">
                  {hud.boss.hp}/{hud.boss.maxHp}
                </span>
              </div>
              <div className="relative w-full h-3 bg-slate-950 rounded overflow-hidden border border-slate-800">
                <div
                  className="absolute inset-y-0 left-0 bg-amber-200/75 transition-all duration-500 delay-150"
                  style={{
                    width: `${Math.max(0, (hud.boss.hp / hud.boss.maxHp) * 100)}%`,
                  }}
                />
                <div
                  className="relative h-full transition-all duration-100"
                  style={{
                    width: `${Math.max(0, (hud.boss.hp / hud.boss.maxHp) * 100)}%`,
                    background: hud.boss.telegraph
                      ? 'linear-gradient(90deg, #f59e0b, #fb7185, #e11d48)'
                      : 'linear-gradient(90deg, #7c3aed, #c084fc, #e11d48)',
                  }}
                />
              </div>
            </div>
          </div>
        )}

        {/* Brief Ready Beat */}
        {gameState.status === 'PLAYING' && !isOverlayPausedRef.current && hud.launchActive && (
          <div className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center">
            <div
              className="px-6 py-2 rounded border-2 border-cyan-400/80 bg-[#0e1120]/80 text-cyan-300 text-2xl sm:text-4xl font-bold tracking-widest shadow-2xl"
              style={{fontFamily: THEME.fontDisplay}}>
              {hud.launchLabel}
            </div>
          </div>
        )}

        {/* Dynamic Event Banner */}
        {gameState.status === 'PLAYING' &&
          !isOverlayPausedRef.current &&
          !hud.launchActive &&
          !hud.boss &&
          hud.bannerText && (
            <div className="pointer-events-none absolute top-3 inset-x-0 z-20 flex justify-center px-3">
              <div
                className="px-3 py-1 rounded border bg-[#0e1120]/88 text-[10px] sm:text-xs font-bold tracking-wider shadow-lg text-center"
                style={{
                  borderColor: hud.bannerColor,
                  color: hud.bannerColor,
                  fontFamily: THEME.fontDisplay,
                }}>
                {hud.bannerText}
              </div>
            </div>
          )}

        {/* Desktop Contextual Interact Prompt + Compact Action Bar */}
        {!showTouchControls &&
          gameState.status === 'PLAYING' &&
          !isOverlayPausedRef.current && (
            <div className="pointer-events-none absolute bottom-4 inset-x-0 z-20 flex flex-col items-center gap-1.5 px-3">
              {hud.prompt && (
                <div className="px-4 py-1.5 rounded-lg border-2 border-cyan-400/85 bg-[#0e1120]/95 text-center shadow-xl">
                  <div className="text-xs sm:text-sm font-bold text-cyan-200">
                    [E] {hud.prompt.label}
                  </div>
                  <div className="text-[10px] text-slate-300">{hud.prompt.sublabel}</div>
                </div>
              )}
              <div className="flex items-center gap-2 text-[10px] text-slate-300 bg-[#0e1120]/75 border border-slate-700/70 rounded-full px-3 py-1">
                <span className={hud.dodgeReady ? 'text-cyan-300 font-bold' : 'text-slate-500'}>[C] DODGE</span>
                <span className={hud.meleeReady ? 'text-amber-300 font-bold' : 'text-slate-500'}>[F] SLASH</span>
                <span className={hud.pulseCharges > 0 ? 'text-violet-300 font-bold' : 'text-slate-500'}>[G] EMP ({hud.pulseCharges})</span>
                <span className={hud.potionCount > 0 ? 'text-rose-300 font-bold' : 'text-slate-500'}>[Z] POT</span>
                <span className={hud.skillCooldowns.x <= 0 ? 'text-orange-300 font-bold' : 'text-slate-500'}>[X] SPELL</span>
                <span className={hud.spiritOrbActive ? 'text-fuchsia-300 font-bold' : 'text-slate-500'}>[B] ORB</span>
              </div>
            </div>
          )}

        {/* Mobile Touch Controls (useTouchMode gated, left-8 / right-8 >= 32px, bottom >= 28px, <=3 right buttons, 1 HoldButton) */}
        {showTouchControls &&
          gameState.status === 'PLAYING' &&
          !isOverlayPausedRef.current && (
            <div className="absolute inset-0 z-30 pointer-events-none">
              <FloatingStick
                touch={touchRef}
                radius={getConfig('stickRadiusPx')}
                axis="xy"
                className="left-8 w-[calc(50%-40px)] max-w-[200px] h-[45%] max-h-[190px] min-h-[120px]"
                style={{bottom: 'calc(28px + env(safe-area-inset-bottom, 0px))'}}
              />
              <div
                className="absolute right-8 flex flex-col items-end gap-2 max-w-[calc(50%-40px)]"
                style={{bottom: 'calc(28px + env(safe-area-inset-bottom, 0px))'}}>
                {hud.prompt && (
                  <TapButton
                    touch={touchRef}
                    name="interact"
                    className="px-3 py-2 min-h-[48px] rounded-xl border-2 border-cyan-300 bg-cyan-900/85 text-white text-[11px] font-bold shadow-lg whitespace-nowrap">
                    {hud.prompt.kind === 'npc' ? 'TALK' : hud.prompt.kind.toUpperCase()}
                  </TapButton>
                )}
                <div className="flex flex-wrap justify-end items-end gap-2.5 w-full">
                  <TapButton
                    touch={touchRef}
                    name="dodge"
                    className="w-14 h-14 sm:w-16 sm:h-16 rounded-full border-2 border-cyan-300 bg-cyan-800/75 text-white text-[10px] font-bold flex items-center justify-center shrink-0">
                    ROLL
                  </TapButton>
                  <TapButton
                    touch={touchRef}
                    name="melee"
                    className="w-14 h-14 sm:w-16 sm:h-16 rounded-full border-2 border-amber-300 bg-amber-700/75 text-white text-[10px] font-bold flex items-center justify-center shrink-0">
                    SLASH
                  </TapButton>
                  <HoldButton
                    touch={touchRef}
                    name="shoot"
                    className="w-16 h-16 sm:w-20 sm:h-20 rounded-full border-2 border-rose-200 bg-rose-600/85 text-white text-xs font-bold flex items-center justify-center shrink-0 shadow-[0_0_16px_rgba(225,29,72,0.5)]">
                    FIRE
                  </HoldButton>
                </div>
              </div>
            </div>
          )}
      </div>

      {/* MAIN MENU OVERLAY (live animated anime neon city shining behind) */}
      {gameState.status === 'START' && !autoStartPending && assetsReady && (
        <MenuOverlay tone="neutral" zIndex={40} backdropClassName="bg-[#0e1120]/28">
          <div className="w-full max-w-md max-h-[calc(100dvh-16px)] overflow-y-auto flex flex-col items-center bg-[#0e1120]/88 backdrop-blur-sm border-2 border-cyan-400/75 rounded-xl p-5 [@media(max-height:450px)]:p-3 gap-3 [@media(max-height:450px)]:gap-1.5 shadow-[0_0_50px_rgba(124,58,237,0.35)]">
            <div className="flex items-center gap-3 w-full justify-center">
              <div className="[@media(max-height:450px)]:hidden">
                <AnimePortrait characterId="kai" size={76} mood="determined" />
              </div>
              <div className="text-center sm:text-left">
                <h1
                  className="text-3xl sm:text-4xl [@media(max-height:450px)]:text-2xl leading-tight font-bold text-rose-400 tracking-wider drop-shadow-[0_2px_0_rgba(34,211,238,0.65)]"
                  style={{fontFamily: THEME.fontDisplay}}>
                  DEAD ZONE
                </h1>
                <div className="text-[11px] sm:text-xs font-bold tracking-[0.22em] text-cyan-300 mt-0.5">
                  BY NIGHTWARDEN
                </div>
                <div className="text-[10px] text-amber-300/90 mt-1 [@media(max-height:450px)]:hidden">
                  1,500 Survivors · 8,000 Unique Monsters · 24 Weapons
                </div>
              </div>
            </div>

            <div className="w-full grid grid-cols-1 [@media(max-height:450px)]:grid-cols-2 gap-2">
              {saveExists ? (
                <>
                  <button
                    type="button"
                    autoFocus
                    data-testid="start-button"
                    onClick={() => {
                      gameAudio.playCrispClick();
                      continueSavedRun();
                    }}
                    className="w-full min-h-[48px] bg-emerald-400 hover:bg-emerald-300 text-slate-950 px-5 py-2.5 rounded-lg font-extrabold text-base tracking-wider flex items-center justify-center gap-2 cursor-pointer">
                    <Play size={18} fill="currentColor" />
                    CONTINUE
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      gameAudio.playCrispClick();
                      startNewRunFresh();
                    }}
                    className="w-full min-h-[48px] bg-amber-400 hover:bg-amber-300 text-slate-950 px-5 py-2 rounded-lg font-extrabold text-sm tracking-wider flex items-center justify-center gap-2 cursor-pointer">
                    <RotateCw size={16} />
                    NEW RUN
                  </button>
                </>
              ) : (
                <>
                  <button
                    type="button"
                    autoFocus
                    data-testid="start-button"
                    onClick={() => {
                      gameAudio.playCrispClick();
                      initGame();
                    }}
                    className="w-full min-h-[48px] bg-amber-400 hover:bg-amber-300 text-slate-950 px-5 py-2.5 rounded-lg font-extrabold text-base tracking-wider flex items-center justify-center gap-2 cursor-pointer">
                    <Play size={18} fill="currentColor" />
                    PLAY
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      gameAudio.playCrispClick();
                      setIsHowToPlayOpen(true);
                    }}
                    className="w-full min-h-[48px] bg-slate-800 hover:bg-slate-700 border border-slate-600 text-slate-100 px-4 py-2 rounded-lg font-bold text-sm tracking-wide flex items-center justify-center gap-2 cursor-pointer">
                    <HelpCircle size={16} />
                    HOW TO PLAY
                  </button>
                </>
              )}
            </div>

            <div className="w-full flex items-center justify-between px-3 py-2 rounded-lg bg-slate-950/90 border border-slate-800 text-[11px] [@media(max-height:450px)]:hidden">
              <span className="text-slate-400">
                BEST <strong className="text-amber-300 tabular-nums">{bestScore}</strong>
              </span>
              <span className="text-slate-400">
                LIBERATED <strong className="text-emerald-300 tabular-nums">{savedLiberated}/{hud.totalDistricts}</strong>
              </span>
              <span className="text-slate-400">
                TIME <strong className="text-cyan-300 tabular-nums">{formatTime(bestTime)}</strong>
              </span>
            </div>

            <div className="flex items-center gap-3 text-xs text-slate-400 [@media(max-height:450px)]:hidden">
              <button
                type="button"
                onClick={() => {
                  gameAudio.playCrispClick();
                  setIsBestiaryOpen(true);
                }}
                className="flex items-center gap-1 text-violet-300 hover:text-violet-200 font-bold cursor-pointer">
                <span>Bestiary (8K)</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  gameAudio.playCrispClick();
                  setIsRosterOpen(true);
                }}
                className="flex items-center gap-1 text-emerald-300 hover:text-emerald-200 font-bold cursor-pointer">
                <Sparkles size={14} />
                <span>Roster (1.5K)</span>
              </button>
              <button
                type="button"
                onClick={openAudioSettings}
                className="flex items-center gap-1 hover:text-cyan-300 cursor-pointer">
                {allAudioMuted ? (
                  <VolumeX size={14} className="text-rose-400" />
                ) : (
                  <Volume2 size={14} className={anyAudioMuted ? 'text-amber-300' : 'text-emerald-400'} />
                )}
                <span>{allAudioMuted ? 'Muted' : 'Audio'}</span>
              </button>
              {saveExists && (
                <button
                  type="button"
                  onClick={() => {
                    gameAudio.playCrispClick();
                    setIsHowToPlayOpen(true);
                  }}
                  className="flex items-center gap-1 hover:text-amber-300 cursor-pointer">
                  <HelpCircle size={14} />
                  <span>Guide</span>
                </button>
              )}
            </div>
          </div>
        </MenuOverlay>
      )}

      {/* BRANCHING ANIME NPC DIALOGUE MODAL */}
      {isDialogueOpen && hud.activeDialogue && activeNpcDef && (
        <MenuOverlay tone="neutral" zIndex={55} backdropClassName="bg-black/75">
          <div className="w-full max-w-lg max-h-[calc(100dvh-16px)] overflow-y-auto bg-[#0e1120] border-2 rounded-xl p-4 flex flex-col gap-3 shadow-2xl"
            style={{borderColor: activeNpcDef.accentColor}}>
            <div className="flex items-center gap-3">
              <AnimePortrait characterId={activeNpcDef.id} size={84} mood="determined" />
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-base sm:text-lg font-bold text-white truncate" style={{fontFamily: THEME.fontDisplay}}>
                    {activeNpcDef.name}
                  </h2>
                  <button
                    type="button"
                    onClick={closeDialogue}
                    className="p-1.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer">
                    <X size={16} />
                  </button>
                </div>
                <span
                  className="inline-block text-[10px] font-bold px-2 py-0.5 rounded uppercase tracking-wider mt-1"
                  style={{backgroundColor: `${activeNpcDef.accentColor}28`, color: activeNpcDef.accentColor}}>
                  {activeNpcDef.role}
                </span>
                <p className="text-xs sm:text-sm text-slate-200 mt-2 leading-relaxed">
                  {hud.activeDialogue.stage === 'replied'
                    ? hud.activeDialogue.replyText
                    : sim?.player.talkedNpcIds.includes(activeNpcDef.id)
                      ? activeNpcDef.repeatLine
                      : activeNpcDef.introLine}
                </p>
              </div>
            </div>

            {hud.activeDialogue.rewardBanner && (
              <div className="rounded-lg border border-amber-400/70 bg-amber-950/50 px-3 py-2 text-xs font-bold text-amber-200 text-center">
                {hud.activeDialogue.rewardBanner}
              </div>
            )}

            {hud.activeDialogue.stage === 'intro' && !sim?.player.talkedNpcIds.includes(activeNpcDef.id) ? (
              <div className="grid grid-cols-1 gap-2">
                {activeNpcDef.choices.map((ch, idx) => (
                  <button
                    key={ch.id}
                    type="button"
                    onClick={() => handleDialogueChoice(idx as 0 | 1)}
                    className="w-full min-h-[48px] text-left px-3.5 py-2.5 rounded-lg border-2 border-slate-700 hover:border-cyan-300 bg-slate-900 hover:bg-slate-800 text-xs sm:text-sm font-bold text-white cursor-pointer flex items-center justify-between gap-2">
                    <span>{ch.label}</span>
                    <span className="text-[10px] uppercase tracking-wider text-amber-300 shrink-0">
                      {ch.tone}
                    </span>
                  </button>
                ))}
              </div>
            ) : (
              <button
                type="button"
                autoFocus
                onClick={closeDialogue}
                className="w-full min-h-[48px] rounded-lg bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-extrabold text-sm tracking-wider cursor-pointer">
                CONTINUE
              </button>
            )}
          </div>
        </MenuOverlay>
      )}

      {/* INTERACTIVE 4x4 (16-DISTRICT) OPEN-WORLD CITY MAP OVERLAY */}
      {isMapOpen && gameState.status === 'PLAYING' && sim && (
        <MenuOverlay tone="neutral" zIndex={50} backdropClassName="bg-black/85">
          <div className="w-full max-w-2xl max-h-[calc(100dvh-16px)] overflow-y-auto bg-[#0e1120] border-2 border-cyan-500/70 rounded-xl p-4 [@media(max-height:450px)]:p-2.5 gap-2.5 flex flex-col shadow-2xl">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="text-base sm:text-xl font-bold text-cyan-300 tracking-wider" style={{fontFamily: THEME.fontDisplay}}>
                  CITY MAP · {hud.liberatedCount}/{hud.totalDistricts} LIBERATED
                </h2>
                <div className="text-[10px] text-slate-400">
                  {sim.map.cols}×{sim.map.rows} Seamless Open World · Highways, Parks &amp; Bunkers
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsMapOpen(false)}
                className="p-1.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer">
                <X size={16} />
              </button>
            </div>

            <div className="relative w-full aspect-square max-h-[58vh] mx-auto rounded-lg border-2 border-slate-700 bg-slate-950 overflow-hidden p-1">
              {/* Connecting Highway Grid Lines */}
              <div className="pointer-events-none absolute inset-0">
                {[12.5, 37.5, 62.5, 87.5].map((pct) => (
                  <React.Fragment key={`hw_${pct}`}>
                    <div
                      className="absolute top-0 bottom-0 w-2 -translate-x-1/2 bg-slate-700/70 border-x border-amber-400/20"
                      style={{left: `${pct}%`}}
                    />
                    <div
                      className="absolute left-0 right-0 h-2 -translate-y-1/2 bg-slate-700/70 border-y border-amber-400/20"
                      style={{top: `${pct}%`}}
                    />
                  </React.Fragment>
                ))}
              </div>

              <div className="relative z-10 w-full h-full grid grid-cols-4 grid-rows-4 gap-1 sm:gap-1.5">
                {sim.districts.map((d) => {
                  const isHere = d.id === hud.districtId;
                  const isSelected = d.id === selectedDistId;
                  const npcHere = ANIME_NPCS.filter((n) => n.districtId === d.id);
                  const merchHere = MERCHANT_NPCS.filter((m) => m.districtId === d.id);
                  const isParkTile = d.type === 'forest';
                  const bg =
                    d.status === 'liberated'
                      ? 'bg-emerald-950/80 border-emerald-400/80'
                      : d.status === 'raid'
                        ? 'bg-amber-950/85 border-amber-400 animate-pulse'
                        : isParkTile
                          ? 'bg-teal-950/70 border-emerald-500/60'
                          : 'bg-rose-950/65 border-rose-500/60';
                  return (
                    <button
                      key={d.id}
                      type="button"
                      onClick={() => setSelectedDistId(d.id)}
                      className={`relative rounded border-2 p-1 sm:p-1.5 text-left transition-transform cursor-pointer flex flex-col justify-between overflow-hidden ${bg} ${
                        isSelected ? 'ring-2 ring-cyan-300 scale-[1.02] z-20' : ''
                      } ${isHere ? 'border-cyan-300' : ''}`}>
                      <div>
                        <div className="text-[8px] sm:text-[10px] font-bold text-white truncate leading-tight">
                          {d.shortName}
                        </div>
                        <div className="text-[8px] text-slate-300 tabular-nums leading-tight">
                          {d.status === 'liberated' ? 'SAFE' : `${Math.round(d.infection)}%`}
                        </div>
                      </div>
                      <div className="flex items-center flex-wrap gap-0.5 text-[7px] sm:text-[8px] leading-tight">
                        {d.safeHouseClaimed && <span className="text-emerald-300 font-bold">★SH</span>}
                        {d.hasBunker && !d.bunkerLooted && <span className="text-amber-300 font-bold">BKR</span>}
                        {npcHere.map((n) => (
                          <span key={n.id} style={{color: n.accentColor}} className="font-bold">
                            {n.shortName}
                          </span>
                        ))}
                        {merchHere.map((m) => (
                          <span key={m.id} className="text-amber-200 font-bold">
                            [{m.shortName.slice(0, 3)}]
                          </span>
                        ))}
                        {d.type === 'lab' && !d.bossDefeated && (
                          <span className="text-violet-300 font-bold">BOSS</span>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Exact Live Player Position Dot over entire 128x128 City */}
              <div
                title="Player Position"
                className="pointer-events-none absolute z-30 w-3 h-3 -translate-x-1/2 -translate-y-1/2 rounded-full bg-cyan-300 ring-2 ring-white shadow-[0_0_10px_#22d3ee]"
                style={{
                  left: `${Math.max(2, Math.min(98, (sim.player.wx / sim.map.cols) * 100))}%`,
                  top: `${Math.max(2, Math.min(98, (sim.player.wy / sim.map.rows) * 100))}%`,
                }}
              />
            </div>

            {selectedDist && (
              <div className="rounded-lg bg-slate-950/90 border border-slate-700 p-2.5 text-xs flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="font-bold text-amber-200 text-sm">{selectedDist.name}</div>
                  <div className="text-slate-400">
                    Status: <span className="uppercase font-bold text-white">{selectedDist.status}</span> ·
                    Infection: {Math.round(selectedDist.infection)}%
                  </div>
                </div>
                <div className="text-right text-[11px] text-slate-300">
                  <div>Safe House: {selectedDist.safeHouseClaimed ? 'Claimed' : 'Unclaimed'}</div>
                  <div>Bunker: {selectedDist.hasBunker ? (selectedDist.bunkerLooted ? 'Looted' : 'Active') : 'None'}</div>
                </div>
              </div>
            )}
          </div>
        </MenuOverlay>
      )}

      {/* UNIFIED MOBILE-FRIENDLY RPG HUB (Weapons, Magic, Shop/Forge, Quests, Allies, Craft/Base) */}
      {isInvOpen && gameState.status === 'PLAYING' && sim && (
        <RpgHubModal
          key={`${rpgTab}-${activeMerchantId}`}
          sim={sim}
          initialTab={rpgTab}
          initialMerchantId={activeMerchantId}
          onClose={() => setIsInvOpen(false)}
          onRefresh={() => {
            if (simRef.current) setHud(buildHudSnapshot(simRef.current));
            setInvVersion((v) => v + 1);
          }}
          onScoreChange={(sc) => setGameState((p) => ({...p, score: sc}))}
          onOpenBestiary={() => {
            setIsInvOpen(false);
            setIsBestiaryOpen(true);
          }}
          onOpenRoster={() => {
            setIsInvOpen(false);
            setIsRosterOpen(true);
          }}
        />
      )}

      {/* GAME MENU (Pause) */}
      {isGameMenuOpen && gameState.status === 'PLAYING' && (
        <MenuOverlay tone="neutral" zIndex={45} backdropClassName="bg-black/80">
          <div className="w-full max-w-md max-h-[calc(100dvh-16px)] overflow-y-auto flex flex-col items-center bg-[#0e1120] border-2 border-cyan-500/70 rounded-xl p-5 [@media(max-height:450px)]:p-3 gap-3 [@media(max-height:450px)]:gap-1.5 shadow-2xl">
            <h2 className="text-3xl sm:text-4xl [@media(max-height:450px)]:text-2xl leading-tight font-bold text-cyan-300 tracking-wider" style={{fontFamily: THEME.fontDisplay}}>
              PAUSED
            </h2>

            <button
              type="button"
              autoFocus
              onClick={() => {
                gameAudio.playCrispClick();
                setIsGameMenuOpen(false);
              }}
              className="w-full min-h-[48px] bg-amber-400 hover:bg-amber-300 text-slate-950 px-5 py-2.5 rounded-lg font-extrabold text-base tracking-wider flex items-center justify-center gap-2 cursor-pointer">
              <Play size={18} fill="currentColor" />
              RESUME
            </button>

            <div className="w-full grid grid-cols-2 gap-2 [@media(max-height:450px)]:gap-1.5">
              <button
                type="button"
                onClick={() => {
                  gameAudio.playCrispClick();
                  setIsGameMenuOpen(false);
                  startRun(gameStateRef.current.level, levelStartScoreRef.current, false);
                }}
                className="min-h-[48px] bg-slate-800 hover:bg-slate-700 border border-slate-600 text-slate-100 px-3 py-2 rounded-lg text-xs sm:text-sm font-bold flex items-center justify-center gap-1.5 cursor-pointer">
                <RotateCw size={15} />
                Restart Run
              </button>
              <button
                type="button"
                onClick={() => {
                  gameAudio.playCrispClick();
                  setIsHowToPlayOpen(true);
                }}
                className="min-h-[48px] bg-slate-800 hover:bg-slate-700 border border-slate-600 text-slate-100 px-3 py-2 rounded-lg text-xs sm:text-sm font-bold flex items-center justify-center gap-1.5 cursor-pointer">
                <HelpCircle size={15} />
                How to Play
              </button>
              <button
                type="button"
                onClick={() => {
                  gameAudio.playCrispClick();
                  setAssistOn((a) => !a);
                }}
                className={`min-h-[48px] border px-3 py-2 rounded-lg text-xs sm:text-sm font-bold flex items-center justify-center gap-1.5 cursor-pointer ${
                  assistOn ? 'bg-emerald-900/70 border-emerald-400 text-emerald-200' : 'bg-slate-800 hover:bg-slate-700 border-slate-600 text-slate-100'
                }`}>
                <Shield size={15} />
                Assist: {assistOn ? 'On' : 'Off'}
              </button>
              <button
                type="button"
                onClick={() => {
                  gameAudio.playCrispClick();
                  quitToMenu();
                }}
                className="min-h-[48px] bg-rose-950/80 hover:bg-rose-900 border border-rose-500/60 text-rose-200 px-3 py-2 rounded-lg text-xs sm:text-sm font-bold flex items-center justify-center gap-1.5 cursor-pointer">
                <Home size={15} />
                Save &amp; Quit
              </button>
              <button
                type="button"
                onClick={() => {
                  gameAudio.playCrispClick();
                  if (simRef.current) {
                    simRef.current.perfMode = simRef.current.perfMode === 'high' ? 'balanced' : 'high';
                    setInvVersion((v) => v + 1);
                  }
                }}
                className="min-h-[48px] bg-slate-800 hover:bg-slate-700 border border-slate-600 text-cyan-200 px-3 py-2 rounded-lg text-xs sm:text-sm font-bold flex items-center justify-center gap-1.5 cursor-pointer">
                <Zap size={15} />
                Perf: {simRef.current?.perfMode === 'balanced' ? 'Balanced' : 'High'}
              </button>
              <button
                type="button"
                onClick={() => {
                  gameAudio.playCrispClick();
                  setIsGameMenuOpen(false);
                  setIsBestiaryOpen(true);
                }}
                className="min-h-[48px] bg-violet-950/80 hover:bg-violet-900 border border-violet-400/70 text-violet-200 px-3 py-2 rounded-lg text-xs sm:text-sm font-bold flex items-center justify-center gap-1.5 cursor-pointer">
                Bestiary (8K)
              </button>
              <button
                type="button"
                onClick={() => {
                  gameAudio.playCrispClick();
                  setIsGameMenuOpen(false);
                  setIsRosterOpen(true);
                }}
                className="min-h-[48px] bg-emerald-950/80 hover:bg-emerald-900 border border-emerald-400/70 text-emerald-200 px-3 py-2 rounded-lg text-xs sm:text-sm font-bold flex items-center justify-center gap-1.5 cursor-pointer">
                <Sparkles size={15} />
                Roster (1.5K)
              </button>
              <button
                type="button"
                onClick={() => {
                  gameAudio.playCrispClick();
                  perfMonitor.toggleEnabled();
                }}
                className={`min-h-[48px] border px-3 py-2 rounded-lg text-xs sm:text-sm font-bold flex items-center justify-center gap-1.5 cursor-pointer ${
                  perfMonitorOn
                    ? 'bg-cyan-950/85 border-cyan-400 text-cyan-200'
                    : 'bg-slate-800 hover:bg-slate-700 border-slate-600 text-slate-200'
                }`}>
                <Activity size={15} />
                Perf Mon: {perfMonitorOn ? 'On' : 'Off'}
              </button>
            </div>

            {/* Adjustable Camera Zoom Controls inside Pause / Settings Menu */}
            <div className="w-full flex items-center justify-between gap-2 rounded-lg bg-slate-950/90 border border-slate-700 px-3 py-1.5 text-xs">
              <span className="font-bold text-cyan-300">Camera Zoom</span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    if (simRef.current) {
                      adjustCameraZoom(simRef.current, -0.1);
                      setHud(buildHudSnapshot(simRef.current));
                    }
                  }}
                  className="min-w-[36px] min-h-[32px] rounded bg-slate-800 hover:bg-slate-700 border border-slate-600 text-white font-bold cursor-pointer">
                  -
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (simRef.current) {
                      resetCameraZoom(simRef.current);
                      setHud(buildHudSnapshot(simRef.current));
                    }
                  }}
                  className="min-w-[56px] min-h-[32px] rounded bg-slate-900 border border-amber-400/50 text-amber-200 font-bold tabular-nums cursor-pointer">
                  {Math.round((hud.cameraZoom || 0.82) * 100)}%
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (simRef.current) {
                      adjustCameraZoom(simRef.current, 0.1);
                      setHud(buildHudSnapshot(simRef.current));
                    }
                  }}
                  className="min-w-[36px] min-h-[32px] rounded bg-slate-800 hover:bg-slate-700 border border-slate-600 text-white font-bold cursor-pointer">
                  +
                </button>
              </div>
            </div>

            <AudioMixer
              compact
              prefs={audioPrefs}
              onToggleMusic={handleToggleMusic}
              onMusicVolumeChange={handleMusicVolumeChange}
              onToggleSfx={handleToggleSfx}
              onSfxVolumeChange={handleSfxVolumeChange}
              onToggleMuteAll={handleToggleMuteAll}
            />
          </div>
        </MenuOverlay>
      )}

      {/* LIGHTWEIGHT AUDIO SETTINGS POPOVER / MODAL */}
      {isAudioOpen && (
        <MenuOverlay tone="neutral" zIndex={65} backdropClassName="bg-black/75">
          <div className="w-full max-w-sm max-h-[calc(100dvh-16px)] overflow-y-auto bg-[#0e1120] border-2 border-cyan-400/75 rounded-xl p-4 [@media(max-height:450px)]:p-3 gap-3 [@media(max-height:450px)]:gap-2 flex flex-col shadow-2xl">
            <div className="flex items-center justify-between gap-2">
              <h2
                className="text-lg sm:text-xl font-bold text-cyan-300 tracking-wider flex items-center gap-2"
                style={{fontFamily: THEME.fontDisplay}}>
                <Volume2 size={18} />
                AUDIO
              </h2>
              <button
                type="button"
                onClick={() => setIsAudioOpen(false)}
                aria-label="Close Audio Settings"
                className="p-1.5 min-w-[36px] min-h-[36px] rounded bg-slate-800 hover:bg-slate-700 text-slate-200 flex items-center justify-center cursor-pointer">
                <X size={16} />
              </button>
            </div>
            <AudioMixer
              prefs={audioPrefs}
              onToggleMusic={handleToggleMusic}
              onMusicVolumeChange={handleMusicVolumeChange}
              onToggleSfx={handleToggleSfx}
              onSfxVolumeChange={handleSfxVolumeChange}
              onToggleMuteAll={handleToggleMuteAll}
            />
            <button
              type="button"
              autoFocus
              onClick={() => setIsAudioOpen(false)}
              className="w-full min-h-[48px] bg-cyan-400 hover:bg-cyan-300 text-slate-950 rounded-lg font-extrabold text-sm tracking-wider cursor-pointer">
              DONE
            </button>
          </div>
        </MenuOverlay>
      )}

      {/* HOW TO PLAY */}
      {isHowToPlayOpen && (
        <MenuOverlay tone="neutral" zIndex={60} backdropClassName="bg-black/90">
          <div className="w-full max-w-md max-h-[calc(100dvh-16px)] overflow-y-auto flex flex-col items-center bg-[#0e1120] border-2 border-cyan-400/70 rounded-xl p-5 [@media(max-height:450px)]:p-3 gap-3 shadow-2xl">
            <h2 className="text-2xl font-bold text-cyan-300 tracking-wider flex items-center gap-2" style={{fontFamily: THEME.fontDisplay}}>
              <Info size={20} /> HOW TO PLAY
            </h2>
            <div className="w-full space-y-1.5 text-xs text-slate-200 bg-slate-950/90 border border-slate-800 rounded-lg p-3">
              <p><strong className="text-cyan-300">Move:</strong> WASD / Arrows or Left analog stick (push past 84% to sprint).</p>
              <p><strong className="text-amber-300">Combat:</strong> Mouse+Click/Space Fire · <strong>C</strong>/Right-Click Dodge Roll · <strong>F/V</strong> Knife Slash · <strong>G</strong> EMP Pulse · <strong>R</strong> Reload.</p>
              <p><strong className="text-rose-300">Interact:</strong> Press <strong>E</strong> near <strong>Dr. Hana Mori</strong> (starting corner!), allies, Safe Houses, or Bunkers.</p>
              <p><strong className="text-violet-300">Progression:</strong> Smash wooden crates &amp; explode red fuel drums! Open <strong>RPG</strong> to craft items, manage weapons/magic &amp; deploy Safe House Auto-Turrets.</p>
            </div>
            <button
              type="button"
              autoFocus
              onClick={() => setIsHowToPlayOpen(false)}
              className="w-full min-h-[48px] bg-cyan-400 hover:bg-cyan-300 text-slate-950 px-5 py-2 rounded-lg font-extrabold text-sm tracking-wider cursor-pointer">
              BACK
            </button>
          </div>
        </MenuOverlay>
      )}

      {/* 8,000 UNIQUE NON-HUMAN MONSTER ENCYCLOPEDIA */}
      {isBestiaryOpen && sim && (
        <MonsterEncyclopediaModal
          isPlaying={gameState.status === 'PLAYING'}
          discoveredIds={sim.player.discoveredMonsterIds}
          monsterKills={sim.player.monsterKills}
          onClose={() => setIsBestiaryOpen(false)}
          onSpawnHunt={(monsterId) => {
            if (simRef.current && spawnTestMonsterBlueprint(simRef.current, monsterId)) {
              setHud(buildHudSnapshot(simRef.current));
              setIsBestiaryOpen(false);
            }
          }}
        />
      )}

      {/* 1,500-CHARACTER MODULAR ROSTER & CODEX MODAL */}
      {isRosterOpen && sim && (
        <RosterModal
          isPlaying={gameState.status === 'PLAYING'}
          scrap={sim.player.scrap}
          selectedSurvivorId={sim.player.selectedSurvivorId}
          unlockedIds={sim.player.unlockedCharacterIds}
          discoveredIds={sim.player.discoveredCharacterIds}
          progress={sim.player.characterProgress}
          onClose={() => setIsRosterOpen(false)}
          onEquip={(id) => {
            if (simRef.current && equipSurvivorBlueprint(simRef.current, id)) {
              setHud(buildHudSnapshot(simRef.current));
              setInvVersion((v) => v + 1);
            }
          }}
          onUnlock={(id) => {
            if (simRef.current && unlockSurvivorBlueprint(simRef.current, id)) {
              setHud(buildHudSnapshot(simRef.current));
              setInvVersion((v) => v + 1);
            }
          }}
          onUpgrade={(id) => {
            if (simRef.current && upgradeCharacterLevel(simRef.current, id)) {
              setHud(buildHudSnapshot(simRef.current));
              setInvVersion((v) => v + 1);
            }
          }}
          onSpawnHunt={(id) => {
            if (simRef.current && spawnTestEnemyBlueprint(simRef.current, id)) {
              setHud(buildHudSnapshot(simRef.current));
              setIsRosterOpen(false);
            }
          }}
        />
      )}

      {/* GAME OVER OVERLAY */}
      {gameState.status === 'GAME_OVER' && (
        <Overlay
          title="OVERRUN"
          description={`Score: ${lastRunStats.score} · Best: ${bestScore}`}
          actionLabel="TRY AGAIN"
          onAction={initGame}
          icon={<RotateCw size={20} />}
          tone="danger">
          <div className="w-full mt-4 grid grid-cols-3 gap-2 text-center bg-black/60 border border-rose-400/40 rounded-lg p-3 text-xs sm:text-sm">
            <div>
              <div className="text-slate-400 text-[10px]">KILLS</div>
              <div className="font-bold text-rose-300 tabular-nums">{lastRunStats.kills}</div>
            </div>
            <div>
              <div className="text-slate-400 text-[10px]">DISTRICTS</div>
              <div className="font-bold text-emerald-300 tabular-nums">{lastRunStats.liberated}/{hud.totalDistricts}</div>
            </div>
            <div>
              <div className="text-slate-400 text-[10px]">TIME</div>
              <div className="font-bold text-amber-300 tabular-nums">{formatTime(lastRunStats.timeSurvived)}</div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              gameAudio.playCrispClick();
              quitToMenu();
            }}
            className="mt-3 min-h-[48px] px-6 py-2 rounded-full border border-white/40 bg-black/40 hover:bg-black/70 text-white font-bold text-sm flex items-center gap-2 cursor-pointer">
            <Home size={16} />
            MAIN MENU
          </button>
        </Overlay>
      )}

      {/* VICTORY OVERLAY */}
      {gameState.status === 'VICTORY' && (
        <Overlay
          title="CITY LIBERATED!"
          description={`Score: ${lastRunStats.score} · Best: ${bestScore}`}
          actionLabel="PLAY AGAIN"
          onAction={resetGame}
          icon={<Trophy size={20} />}
          tone="victory">
          <div className="w-full mt-4 grid grid-cols-3 gap-2 text-center bg-black/60 border border-emerald-400/40 rounded-lg p-3 text-xs sm:text-sm">
            <div>
              <div className="text-slate-400 text-[10px]">KILLS</div>
              <div className="font-bold text-emerald-300 tabular-nums">{lastRunStats.kills}</div>
            </div>
            <div>
              <div className="text-slate-400 text-[10px]">SURVIVORS</div>
              <div className="font-bold text-cyan-300 tabular-nums">{lastRunStats.survivors}</div>
            </div>
            <div>
              <div className="text-slate-400 text-[10px]">TIME</div>
              <div className="font-bold text-amber-300 tabular-nums">{formatTime(lastRunStats.timeSurvived)}</div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              gameAudio.playCrispClick();
              quitToMenu();
            }}
            className="mt-3 min-h-[48px] px-6 py-2 rounded-full border border-white/40 bg-black/40 hover:bg-black/70 text-white font-bold text-sm flex items-center gap-2 cursor-pointer">
            <Sparkles size={16} />
            MAIN MENU
          </button>
        </Overlay>
      )}
    </div>
  );
}
