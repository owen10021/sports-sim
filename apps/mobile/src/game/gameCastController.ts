export type GameCastPresentationMode = 'condensed' | 'full';
export type GameCastSpeed = 0.5 | 1 | 2;

export interface GameCastPlaybackState {
  readonly index: number;
  readonly playing: boolean;
  readonly speed: GameCastSpeed;
  readonly mode: GameCastPresentationMode;
}

export const createGameCastState = (
  frameCount: number,
  mode: GameCastPresentationMode,
): GameCastPlaybackState => ({
  index: frameCount > 0 ? 0 : -1,
  playing: frameCount > 1,
  speed: 1,
  mode,
});

export const advanceGameCast = (
  state: GameCastPlaybackState,
  frameCount: number,
): GameCastPlaybackState => {
  if (frameCount < 1 || state.index < 0)
    return { ...state, index: -1, playing: false };
  const index = Math.min(state.index + 1, frameCount - 1);
  return { ...state, index, playing: index < frameCount - 1 && state.playing };
};

export const setGameCastSpeed = (
  state: GameCastPlaybackState,
  speed: GameCastSpeed,
): GameCastPlaybackState => ({ ...state, speed });

export const skipGameCast = (
  state: GameCastPlaybackState,
  frameCount: number,
): GameCastPlaybackState => ({
  ...state,
  index: frameCount > 0 ? frameCount - 1 : -1,
  playing: false,
});

export const backgroundGameCast = (
  state: GameCastPlaybackState,
): GameCastPlaybackState => ({ ...state, playing: false });

export const toggleGameCastPlayback = (
  state: GameCastPlaybackState,
  frameCount: number,
): GameCastPlaybackState =>
  frameCount < 2 || state.index < 0 || state.index >= frameCount - 1
    ? { ...state, playing: false }
    : { ...state, playing: !state.playing };

/** Drive ordinal derived only from the retained full play order and possession changes. */
export const driveNumberForPlay = <
  T extends {
    readonly playId: string;
    readonly offenseOrganizationId: string;
  },
>(
  frames: readonly T[],
  playId: string,
): number | null => {
  let drive = 0;
  let offense: string | null = null;
  for (const frame of frames) {
    if (frame.offenseOrganizationId !== offense) {
      drive += 1;
      offense = frame.offenseOrganizationId;
    }
    if (frame.playId === playId) return drive;
  }
  return null;
};
