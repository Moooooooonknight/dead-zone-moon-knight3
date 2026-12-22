import {useEffect, useRef, useState} from 'react';

/**
 * Tier 2 legacy motion state injected onto `window.__PLAYGROUND_MOTION_STATE__`
 * and emitted on `playground:motionstate` `CustomEvent` payloads by the
 * external Playground host runtime. Uses `declare interface` instead of
 * proto/JSPB because generated games run as standalone browser bundles without
 * a JSPB runtime and receive plain JSON objects across the host boundary.
 * Preserved for backward compatibility with v1 2D/3D games.
 */
export declare interface MotionControlState {
  readonly active: boolean;
  readonly walking: -1 | 0 | 1;
  readonly running: -1 | 0 | 1;
  readonly jumping: boolean;
  readonly punching: boolean;
  readonly headbutting: boolean;
  readonly ducking: boolean;
  readonly torsoLeanX: number;
  readonly cadenceHz: number;
  readonly punchIntensity: number;
  readonly jumpHeightNorm: number;
  readonly armRaiseLeft: number;
  readonly armRaiseRight: number;
}

const INACTIVE_MOTION_STATE: MotionControlState = {
  active: false,
  walking: 0,
  running: 0,
  jumping: false,
  punching: false,
  headbutting: false,
  ducking: false,
  torsoLeanX: 0,
  cadenceHz: 0,
  punchIntensity: 0,
  jumpHeightNorm: 0,
  armRaiseLeft: 0,
  armRaiseRight: 0,
};

/** Hand or body side in mirror-view coordinates (`'right'` = player's physical right). */
export type Side = 'left' | 'right';

/** Lifecycle status of the host MotionState v2 service. */
export type MotionStatusV2 =
  | 'off'
  | 'requesting_camera'
  | 'loading_models'
  | 'ready'
  | 'tracking'
  | 'person_lost'
  | 'permission_denied'
  | 'no_camera'
  | 'error';

/** Tracking modalities supported by MotionState v2. */
export type MotionModality = 'body' | 'hands' | 'face' | 'head';

/** Detected or requested camera body framing. */
export type BodyFraming = 'full' | 'upper' | 'closeup';

/** Locomotion state derived from arm-pumping cadence. */
export type BodyLocomotion = 'idle' | 'walk' | 'run';

/** Active upper-body dodge direction. */
export type BodyDodge = 'none' | 'left' | 'right' | 'duck';

/** Cardinal direction for directional motion events (`dodge`, `swipe`, `tilt`). */
export type MotionEventDirection = 'left' | 'right' | 'up' | 'down';

/** Static and dynamic hand gesture classifications. */
export type HandGesture =
  | 'none'
  | 'open'
  | 'fist'
  | 'pinch'
  | 'point'
  | 'thumbs_up'
  | 'peace'
  | 'wave'
  | 'push'
  | 'circle_cw'
  | 'circle_ccw'
  | 'double_pinch';

/** Discrete edge-triggered event types emitted on `playground:motionevent`. */
export type MotionEventType =
  // Body
  | 'jump'
  | 'land'
  | 'crouch'
  | 'stand'
  | 'run_start'
  | 'run_stop'
  // Upper body
  | 'punch'
  | 'uppercut'
  | 'dodge'
  | 'guard'
  | 'guard_end'
  | 'headbutt'
  // Hands (static + 16-frame temporal classifier)
  | 'pinch'
  | 'pinch_end'
  | 'double_pinch'
  | 'fist'
  | 'open'
  | 'swipe'
  | 'wave'
  | 'push'
  | 'circle_cw'
  | 'circle_ccw'
  // Face
  | 'mouth_open'
  | 'mouth_close'
  | 'chomp'
  | 'blink'
  | 'eyes_closed'
  | 'eyes_open'
  | 'eyes_wide'
  | 'smile'
  | 'cheek_puff'
  | 'brows_up'
  | 'tongue_out'
  | 'wink'
  // Head
  | 'nod'
  | 'shake'
  | 'tilt';

/**
 * Wrist position and velocity inside the host-injected `MotionStateV2` JSON
 * payload in mirror-view `[0, 1]` coordinates (plain JSON rather than
 * proto/JSPB because generated games run as standalone browser bundles).
 */
export declare interface WristKinematics {
  readonly x: number;
  readonly y: number;
  readonly vx: number;
  readonly vy: number;
  /** Optional normalized forward wrist reach relative to shoulder depth (`[-1, 1]`). */
  readonly z?: number;
}

/**
 * 2D mirror-view `[0, 1]` joint coordinate inside the host-injected
 * `MotionStateV2` JSON payload for pose-matching and skeleton previews
 * (plain JSON rather than proto/JSPB because generated games run as
 * standalone browser bundles).
 */
export declare interface JointPoint {
  readonly x: number;
  readonly y: number;
}

/**
 * Optional normalized 2D upper/lower-body skeletal joints inside the
 * host-injected `MotionStateV2` JSON payload exposed on `BodyState`
 * (plain JSON rather than proto/JSPB because generated games run as
 * standalone browser bundles).
 */
export declare interface BodyJoints {
  readonly leftShoulder?: JointPoint;
  readonly rightShoulder?: JointPoint;
  readonly leftElbow?: JointPoint;
  readonly rightElbow?: JointPoint;
  readonly leftHip?: JointPoint;
  readonly rightHip?: JointPoint;
  readonly leftKnee?: JointPoint;
  readonly rightKnee?: JointPoint;
}

/**
 * Full-body and seated upper-body pose slice inside the host-injected
 * `MotionStateV2` JSON payload in mirror-view coordinates (plain JSON rather
 * than proto/JSPB because generated games run as standalone browser bundles).
 */
export declare interface BodyState {
  readonly tracked: boolean;
  readonly framing: 'full' | 'upper';
  readonly leanX: number;
  readonly leanZ: number;
  readonly hipY: number;
  readonly shoulderY: number;
  readonly jumping: boolean;
  readonly jumpHeight: number;
  readonly crouching: boolean;
  /** Continuous crouch depth in `[0, 1]` when supported by the host runtime. */
  readonly crouchAmount?: number;
  /** Continuous combined overhead arm raise in `[0, 1]`. */
  readonly armsUp?: number;
  /** Continuous locomotion sprint intensity in `[0, 1]`. */
  readonly sprintIntensity?: number;
  readonly locomotion: BodyLocomotion;
  readonly cadenceHz: number;
  readonly stepPhase: number;
  readonly leftWrist: WristKinematics;
  readonly rightWrist: WristKinematics;
  /** Optional normalized 2D upper/lower-body skeletal joints in `[0, 1]`. */
  readonly joints?: BodyJoints;
  readonly armRaiseLeft: number;
  readonly armRaiseRight: number;
  readonly guarding: boolean;
  readonly dodge: BodyDodge;
  readonly punchingLeft: boolean;
  readonly punchingRight: boolean;
  readonly punchPower: number;
  readonly headbutting: boolean;
}

/**
 * Single-hand tracking slice inside the host-injected `MotionStateV2` JSON
 * payload in mirror-view coordinates (`x, y` in `[0, 1]`; plain JSON rather
 * than proto/JSPB because generated games run as standalone browser bundles).
 */
export declare interface HandState {
  readonly tracked: boolean;
  readonly side: Side;
  readonly palm: {readonly x: number; readonly y: number; readonly z: number};
  readonly indexTip: {readonly x: number; readonly y: number};
  readonly thumbTip: {readonly x: number; readonly y: number};
  readonly pinchStrength: number;
  readonly openness: number;
  readonly pointAngleRad: number;
  readonly velocity: {
    readonly vx: number;
    readonly vy: number;
    readonly speed: number;
  };
  readonly gesture: HandGesture;
}

/**
 * Facial expression blendshape and mouth center slice inside the host-injected
 * `MotionStateV2` JSON payload (plain JSON rather than proto/JSPB because
 * generated games run as standalone browser bundles).
 */
export declare interface FaceState {
  readonly tracked: boolean;
  readonly mouthOpen: number;
  readonly mouthWidth: number;
  readonly smile: number;
  readonly browsUp: number;
  readonly browFurrow: number;
  readonly eyeBlinkLeft: number;
  readonly eyeBlinkRight: number;
  readonly eyesWide: number;
  readonly pucker: number;
  readonly cheekPuff: number;
  /** `[0, 1]` when supported by the runtime model, or `-1` when unsupported. */
  readonly tongueOut: number;
  readonly mouthCenter: {readonly x: number; readonly y: number};
}

/**
 * Head pose orientation (`[-1, 1]`, full scale `+-35 deg`) and cursor anchors
 * inside the host-injected `MotionStateV2` JSON payload (plain JSON rather than
 * proto/JSPB because generated games run as standalone browser bundles).
 */
export declare interface HeadState {
  readonly tracked: boolean;
  readonly yaw: number;
  readonly pitch: number;
  readonly roll: number;
  readonly nose: {readonly x: number; readonly y: number};
  /** Forehead landmark `#8` cursor anchor (decoupled from jaw/mouth motion). */
  readonly cursor?: {readonly x: number; readonly y: number};
}

/**
 * Multi-modal camera motion snapshot injected onto
 * `window.__PLAYGROUND_MOTION_V2__` and emitted on `playground:motion`
 * `CustomEvent` payloads by the external Playground host runtime. Uses
 * `declare interface` instead of proto/JSPB because generated games run as
 * standalone browser bundles consuming plain JSON from the host.
 */
export declare interface MotionStateV2 {
  readonly version: 2;
  readonly active: boolean;
  readonly status: MotionStatusV2;
  readonly modalities: readonly MotionModality[];
  readonly fps: number;
  readonly latencyMs: number;
  /** Frame timestamp in ms (field name fixed by the host wire contract). */
  readonly t: number;
  readonly personPresent: boolean;
  readonly body: BodyState | null;
  readonly hands: {
    readonly left: HandState | null;
    readonly right: HandState | null;
    readonly primary: HandState | null;
  } | null;
  readonly face: FaceState | null;
  readonly head: HeadState | null;
}

/**
 * Discrete edge-triggered gesture event emitted on `playground:motionevent`
 * `CustomEvent` payloads by the external Playground host runtime. Uses
 * `declare interface` instead of proto/JSPB because generated games run as
 * standalone browser bundles consuming plain JSON from the host.
 */
export declare interface MotionEventV2 {
  readonly type: MotionEventType;
  /** Event timestamp in ms (field name fixed by the host wire contract). */
  readonly t: number;
  readonly intensity: number;
  readonly side?: Side;
  readonly direction?: MotionEventDirection;
  readonly position?: {readonly x: number; readonly y: number};
}

/**
 * Attenuation-only profile declaration sent from the game to the external
 * Playground host via `window.__PLAYGROUND_PENDING_MOTION_PROFILE__` and the
 * `playground:declaremotionprofile` `CustomEvent` (forwarded over the dedicated
 * `MessagePort`). The host intersects requested modalities with the
 * server-trusted `GameplayOptions.motion_profile` ceiling. Uses
 * `declare interface` instead of proto/JSPB because generated games run as
 * standalone browser bundles sending plain JSON to the host.
 */
export declare interface MotionProfileDeclaration {
  readonly modalities: readonly MotionModality[];
  readonly framing?: BodyFraming;
  readonly maxHands?: 0 | 1 | 2;
  readonly modelTierHint?: 'lite' | 'full' | 'auto';
  /** When false, disables synthetic Tier-1 host KeyboardEvent injection. */
  readonly keyboardFallback?: boolean;
}

/**
 * Host-injected and host-polled globals on `window` for Playground motion
 * control. Uses `declare interface` instead of proto/JSPB because the external
 * Playground host exchanges plain JSON objects on `window` with standalone
 * browser-bundled games.
 */
declare interface PlaygroundMotionWindow extends Window {
  readonly __PLAYGROUND_MOTION_STATE__?: MotionControlState;
  readonly __PLAYGROUND_MOTION_V2__?: MotionStateV2;
  __PLAYGROUND_PENDING_MOTION_PROFILE__?: MotionProfileDeclaration;
}

/**
 * Declares the game's active motion modalities to the Playground host so
 * unused neural landmarkers stay unloaded and synthetic Tier-1 keys can be
 * disabled when the game reads `getMotionStateV2()` directly.
 */
export function declareMotionProfile(
  declaration: MotionProfileDeclaration,
): void {
  const motionWindow: PlaygroundMotionWindow = window;
  // Mutate `window` as required by the external Playground host integration so
  // declarations dispatched before the host registers its
  // `playground:declaremotionprofile` listener can still be read on startup.
  motionWindow.__PLAYGROUND_PENDING_MOTION_PROFILE__ = declaration;
  window.dispatchEvent(
    new CustomEvent<MotionProfileDeclaration>(
      'playground:declaremotionprofile',
      {detail: declaration},
    ),
  );
}

/**
 * Requests user-consented camera activation from an explicit player interaction
 * (such as clicking an "Enable Camera" button on the game's start screen).
 */
export function requestMotionCamera(): void {
  window.dispatchEvent(new CustomEvent('playground:startmotioncamera'));
}

/** Stops the host camera motion session for the current game. */
export function stopMotionCamera(): void {
  window.dispatchEvent(new CustomEvent('playground:stopmotioncamera'));
}

/** Re-anchors neutral body, face, and head baselines on the host. */
export function calibrateNeutral(): void {
  window.dispatchEvent(new CustomEvent('playground:motioncalibrate'));
}

/** Returns whether `value` is a non-null, non-array object record. */
function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** Validates runtime `CustomEvent` payloads for legacy `MotionControlState`. */
function isMotionControlState(value: unknown): value is MotionControlState {
  return isRecord(value) && typeof value['active'] === 'boolean';
}

/** Validates runtime `CustomEvent` payloads for `MotionStateV2`. */
function isMotionStateV2(value: unknown): value is MotionStateV2 {
  return (
    isRecord(value) &&
    value['version'] === 2 &&
    typeof value['active'] === 'boolean' &&
    typeof value['status'] === 'string'
  );
}

/** Validates runtime `CustomEvent` payloads for `MotionEventV2`. */
function isMotionEventV2(value: unknown): value is MotionEventV2 {
  return (
    isRecord(value) &&
    typeof value['type'] === 'string' &&
    typeof value['t'] === 'number' &&
    typeof value['intensity'] === 'number'
  );
}

/**
 * Reads the latest Tier 2 camera motion state synchronously (ideal inside
 * `useFrame` or `requestAnimationFrame` game loops without React re-renders).
 */
export function getMotionControlState(): MotionControlState {
  const motionWindow: PlaygroundMotionWindow = window;
  return motionWindow.__PLAYGROUND_MOTION_STATE__ ?? INACTIVE_MOTION_STATE;
}

/**
 * Subscribes to `playground:motionstate` updates from the host. For 60fps
 * 3D/Canvas loops, prefer calling `getMotionControlState()` inside `useFrame` /
 * `requestAnimationFrame`.
 */
export function useMotionControl(): MotionControlState {
  const [motionState, setMotionState] = useState<MotionControlState>(() =>
    getMotionControlState(),
  );

  useEffect(() => {
    setMotionState(getMotionControlState());
    const handler = (event: Event) => {
      if (!(event instanceof CustomEvent)) {
        return;
      }
      const detail: unknown = event.detail;
      if (isMotionControlState(detail)) {
        setMotionState(detail);
      }
    };
    window.addEventListener('playground:motionstate', handler);
    return () => {
      window.removeEventListener('playground:motionstate', handler);
    };
  }, []);

  return motionState;
}

/**
 * Reads the latest MotionState v2 snapshot synchronously from
 * `window.__PLAYGROUND_MOTION_V2__` (ideal inside `requestAnimationFrame` or
 * Three.js `useFrame` loops without triggering React re-renders).
 */
export function getMotionStateV2(): MotionStateV2 | null {
  const motionWindow: PlaygroundMotionWindow = window;
  return motionWindow.__PLAYGROUND_MOTION_V2__ ?? null;
}

/**
 * Subscribes to `playground:motion` (`MotionStateV2`) updates from the host.
 * Returns `null` when MotionState v2 is not active.
 */
export function useMotionState(): MotionStateV2 | null {
  const [motionState, setMotionState] = useState<MotionStateV2 | null>(() =>
    getMotionStateV2(),
  );

  useEffect(() => {
    setMotionState(getMotionStateV2());
    const handler = (event: Event) => {
      if (!(event instanceof CustomEvent)) {
        return;
      }
      const detail: unknown = event.detail;
      if (detail === null || isMotionStateV2(detail)) {
        setMotionState(detail);
      }
    };
    window.addEventListener('playground:motion', handler);
    return () => {
      window.removeEventListener('playground:motion', handler);
    };
  }, []);

  return motionState;
}

/**
 * Subscribes to discrete `playground:motionevent` (`MotionEventV2`) gestures
 * from the host. Pass `'*'` to receive all event types or a specific
 * `MotionEventType` (such as `'jump'`, `'punch'`, `'chomp'`, or `'headbutt'`).
 */
export function useMotionEvent(
  type: MotionEventType | '*',
  handler: (event: MotionEventV2) => void,
): void {
  const handlerRef = useRef(handler);
  handlerRef.current = handler;

  useEffect(() => {
    const listener = (event: Event) => {
      if (!(event instanceof CustomEvent)) {
        return;
      }
      const detail: unknown = event.detail;
      if (!isMotionEventV2(detail)) {
        return;
      }
      if (type === '*' || detail.type === type) {
        handlerRef.current(detail);
      }
    };
    window.addEventListener('playground:motionevent', listener);
    return () => {
      window.removeEventListener('playground:motionevent', listener);
    };
  }, [type]);
}
