import type {
  PackageFFrontOfficeAction,
  PackageFContractOfferView,
} from '@sport-sim/sim-core';

export const money = (amount: number): string =>
  `$${Math.abs(amount).toLocaleString('en-US')}${amount < 0 ? ' over' : ''}`;

export const humanize = (value: string): string =>
  value
    .replaceAll('_', ' ')
    .replace(/\b\w/g, (character) => character.toUpperCase());

export const actionLabel = (action: PackageFFrontOfficeAction): string =>
  humanize(action.id);

export const actionDisabledText = (
  action: PackageFFrontOfficeAction,
): string | null => {
  switch (action.disabledReason) {
    case 'market_closed':
      return 'Market closed';
    case 'trade_deadline_passed':
      return 'Trade deadline passed';
    case 'missing_right':
      return `Requires ${action.requiredRight}`;
    case null:
      return null;
  }
};

export const contractOfferSummary = (
  offer: PackageFContractOfferView,
): string => {
  const years = offer.terms.years.length;
  const total =
    offer.terms.signingBonus +
    offer.terms.years.reduce(
      (sum, year) => sum + year.baseSalary + year.rosterBonus,
      0,
    );
  return `${years} yr | ${money(total)} | ${humanize(offer.roleCommitment)} | ${humanize(offer.status)}`;
};
