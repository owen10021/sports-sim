import { Pressable, View } from 'react-native';
import { useTeamTheme } from '../theme';
import { tokens } from '../tokens';
import { TONE_GLYPH, TONE_SPOKEN, toneColor, type Tone } from '../tone';
import { Txt } from './Txt';

export interface ProductNoticeProps {
  readonly tone?: Exclude<Tone, 'neutral' | 'accent'>;
  /** What happened, in a few plain words. */
  readonly title: string;
  /** What to do about it. Never apologises and never vague. */
  readonly message?: string;
  readonly actionLabel?: string;
  readonly onAction?: () => void;
}

/** An inline notice for errors, warnings and information. Announced when it appears. */
export function ProductNotice({
  tone = 'info',
  title,
  message,
  actionLabel,
  onAction,
}: ProductNoticeProps) {
  const theme = useTeamTheme();
  const color = toneColor(tone, theme);
  const urgent = tone === 'danger' || tone === 'warning';
  return (
    <View
      accessible
      accessibilityRole={urgent ? 'alert' : undefined}
      accessibilityLiveRegion={urgent ? 'assertive' : 'polite'}
      accessibilityLabel={`${TONE_SPOKEN[tone]}${title}${message ? `. ${message}` : ''}`}
      style={{
        flexDirection: 'row',
        gap: tokens.space.sm,
        padding: tokens.space.md,
        borderRadius: tokens.radius.md,
        backgroundColor: tokens.color.raised,
        borderLeftWidth: tokens.rail,
        borderLeftColor: color,
      }}
    >
      <Txt
        accessibilityElementsHidden
        importantForAccessibility="no"
        variant="bodyStrong"
        style={{ color, width: 16, textAlign: 'center' }}
      >
        {TONE_GLYPH[tone]}
      </Txt>
      <View style={{ flex: 1, gap: tokens.space.xxs }}>
        <Txt variant="bodyStrong">{title}</Txt>
        {message !== undefined && (
          <Txt variant="footnote" tone="dim">
            {message}
          </Txt>
        )}
        {actionLabel !== undefined && onAction !== undefined && (
          <Pressable
            accessibilityRole="button"
            onPress={onAction}
            style={{
              minHeight: tokens.touch.min,
              justifyContent: 'center',
              alignSelf: 'flex-start',
            }}
          >
            <Txt variant="bodyStrong" tone="accent">
              {actionLabel}
            </Txt>
          </Pressable>
        )}
      </View>
    </View>
  );
}
