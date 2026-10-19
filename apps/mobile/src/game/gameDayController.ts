import type { GameCastMode } from '../preferences/productPreferences';

export const gamePresentationDestination = (
  fixtureId: string,
  mode: GameCastMode,
): string =>
  mode === 'fast_sim'
    ? `/game/${fixtureId}/postgame`
    : `/game/${fixtureId}/cast`;

export const shouldOfferGameResolution = (
  canResolveGame: boolean,
  alreadyResolved: boolean,
): boolean => canResolveGame && !alreadyResolved;

export const presentationModeLabel = (mode: GameCastMode): string => {
  switch (mode) {
    case 'fast_sim':
      return 'Fast Sim';
    case 'condensed':
      return 'Condensed GameCast';
    case 'full':
      return 'Full GameCast';
  }
};
