/**
 * Package F design tokens.
 *
 * Pure data: no react-native imports and no simulation imports, so the same
 * values can be unit-tested for contrast and reused by any surface.
 *
 * Direction: a football operations room at night. Dark turf-green neutrals,
 * chalk-white text, one warm "flag" accent. A team may recolour the accent
 * (see teamTheme.ts) but never the structural palette, so navigation looks the
 * same for every franchise.
 */

export const tokens = {
  color: {
    /** Screen background: night turf. */
    base: '#0F1512',
    /** Raised surface for grouped rows and sheets. */
    raised: '#171E1A',
    /** Hairline dividers and quiet outlines. */
    hairline: '#2A332E',
    /** Primary text. */
    text: '#ECEFEA',
    /** Secondary text; still meets 4.5:1 on every surface. */
    textDim: '#9AA69F',
    /** Default accent ("flag yellow") used when a team has no usable colour. */
    accent: '#E3B93C',
    /** Semantic colours. Always paired with a glyph or label, never colour alone. */
    good: '#5FC98A',
    warning: '#F0A33A',
    danger: '#FF7A6B',
    info: '#6FB3F2',
    /** Text drawn on top of the accent in its default form. */
    onAccent: '#0F1512',
    /** Personnel Binder surface from the approved roster/workspace direction. */
    personnelBase: '#F0EDE0',
    personnelRaised: '#E7E2D2',
    personnelText: '#0F1212',
    personnelTextDim: '#575952',
    personnelHairline: '#B8B2A3',
    personnelSection: '#593314',
    personnelChip: '#1A1F24',
    personnelOnChip: '#F0F2F5',
    /** Scrim behind sheets and modals. */
    scrim: 'rgba(5, 8, 6, 0.64)',
  },
  /** Spacing scale, all multiples of 4. */
  space: {
    xxs: 4,
    xs: 8,
    sm: 12,
    md: 16,
    lg: 24,
    xl: 32,
    xxl: 48,
  },
  /** Small, restrained radii: the product is not a card stack. */
  radius: {
    sm: 4,
    md: 8,
    pill: 999,
  },
  touch: {
    /** Minimum touch target in points (Apple HIG). */
    min: 44,
  },
  /** Width of the status rail that marks a decision row. */
  rail: 4,
  hairlineWidth: 1,
  /** Type scale. System font (SF on iPhone) so Dynamic Type and VoiceOver behave natively. */
  type: {
    overline: { fontSize: 11, lineHeight: 14, fontWeight: '700' },
    caption: { fontSize: 12, lineHeight: 16, fontWeight: '500' },
    footnote: { fontSize: 13, lineHeight: 18, fontWeight: '400' },
    body: { fontSize: 16, lineHeight: 22, fontWeight: '400' },
    bodyStrong: { fontSize: 16, lineHeight: 22, fontWeight: '600' },
    title: { fontSize: 19, lineHeight: 25, fontWeight: '700' },
    headline: { fontSize: 26, lineHeight: 32, fontWeight: '800' },
    display: { fontSize: 34, lineHeight: 40, fontWeight: '800' },
  },
  /** Applied to every figure so columns of numbers line up. */
  numeric: ['tabular-nums'],
  /** Motion durations in milliseconds; zero is used when Reduce Motion is on. */
  motion: {
    quick: 140,
    standard: 220,
  },
} as const;

export type Tokens = typeof tokens;
export type TypeStyleName = keyof Tokens['type'];
