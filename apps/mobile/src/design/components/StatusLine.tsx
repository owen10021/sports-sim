import { View } from 'react-native';
import { useTeamTheme } from '../theme';
import { tokens } from '../tokens';
import { TONE_GLYPH, TONE_SPOKEN, toneColor, type Tone } from '../tone';
import { Txt } from './Txt';

/**
 * One line of status: a glyph, a label, and (via the accessibility label) a spoken
 * prefix. State is therefore carried by shape and words, never by colour alone.
 */
export function StatusLine({
  tone = 'neutral',
  label,
}: {
  tone?: Tone;
  label: string;
}) {
  const theme = useTeamTheme();
  const color = toneColor(tone, theme);
  return (
    <View
      accessible
      accessibilityLabel={`${TONE_SPOKEN[tone]}${label}`}
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: tokens.space.xs,
      }}
    >
      <Txt
        accessibilityElementsHidden
        importantForAccessibility="no"
        variant="caption"
        style={{ color, width: 14, textAlign: 'center', fontWeight: '800' }}
      >
        {TONE_GLYPH[tone]}
      </Txt>
      <Txt variant="footnote" tone="dim" style={{ flexShrink: 1 }}>
        {label}
      </Txt>
    </View>
  );
}
