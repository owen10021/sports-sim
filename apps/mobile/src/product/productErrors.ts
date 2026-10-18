import type { Rejection } from '@sport-sim/sim-core';

/**
 * Stable, player-safe error categories. Screens branch on `category` and show `message`;
 * `diagnostic` keeps the original detail for developer surfaces and never reaches a player
 * by default.
 */
export type ProductErrorCategory =
  'setup' | 'not_ready' | 'stale' | 'rejected' | 'unexpected';

export class ProductCommandError extends Error {
  readonly category: ProductErrorCategory;
  readonly code: string;
  /** Original, possibly technical detail. Not for player-facing display. */
  readonly diagnostic: string;

  constructor(input: {
    readonly category: ProductErrorCategory;
    readonly code: string;
    readonly message: string;
    readonly diagnostic: string;
  }) {
    super(input.message);
    this.name = 'ProductCommandError';
    this.category = input.category;
    this.code = input.code;
    this.diagnostic = input.diagnostic;
  }
}

/** What a screen is allowed to hold: no diagnostic detail. */
export interface ProductErrorView {
  readonly category: ProductErrorCategory;
  readonly code: string;
  readonly message: string;
}

export const toErrorView = (error: ProductCommandError): ProductErrorView => ({
  category: error.category,
  code: error.code,
  message: error.message,
});

export const setupError = (diagnostic: string): ProductCommandError =>
  new ProductCommandError({
    category: 'setup',
    code: 'SETUP_INCOMPLETE',
    message: 'Finish setting up your franchise before continuing.',
    diagnostic,
  });

export const fromRejection = (rejection: Rejection): ProductCommandError => {
  const diagnostic = `${rejection.code}: ${rejection.message}`;
  const make = (
    category: ProductErrorCategory,
    message: string,
  ): ProductCommandError =>
    new ProductCommandError({
      category,
      code: rejection.code,
      message,
      diagnostic,
    });
  switch (rejection.code) {
    case 'STALE_REVISION':
      return make(
        'stale',
        'The game moved on before that finished. Try again.',
      );
    case 'UNAUTHORIZED_ACTOR':
    case 'INSUFFICIENT_AUTHORITY':
      return make('rejected', 'You do not have the authority to do that.');
    case 'PROTECTED_CONSTRAINT':
      return make('rejected', 'That would break a league rule.');
    case 'DUPLICATE_COMMAND':
      return make('rejected', 'That was already submitted.');
    case 'SCHEMA_INVALID':
    case 'INVALID_PAYLOAD':
      return make('rejected', 'That request was not valid.');
    case 'INTERNAL_ERROR':
      return make('unexpected', 'Something went wrong. Please try again.');
  }
};

/** Normalise anything thrown into a ProductCommandError without losing the original. */
export const toProductError = (error: unknown): ProductCommandError => {
  if (error instanceof ProductCommandError) return error;
  const detail =
    error instanceof Error ? `${error.name}: ${error.message}` : String(error);
  if (
    error instanceof Error &&
    /No writable career is loaded/.test(error.message)
  )
    return new ProductCommandError({
      category: 'not_ready',
      code: 'CAREER_NOT_WRITABLE',
      message: 'Your career is not open for changes right now.',
      diagnostic: detail,
    });
  return new ProductCommandError({
    category: 'unexpected',
    code: 'UNEXPECTED',
    message: 'Something went wrong. Please try again.',
    diagnostic: detail,
  });
};
