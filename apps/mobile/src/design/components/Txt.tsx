import { Text, type TextProps } from 'react-native';
import { useProductSurface } from '../ProductSurfaceProvider';
import { useTeamTheme } from '../theme';
import { tokens, type TypeStyleName } from '../tokens';

export type TextTone =
  'text' | 'dim' | 'accent' | 'good' | 'warning' | 'danger' | 'info';

export interface TxtProps extends TextProps {
  readonly variant?: TypeStyleName;
  readonly tone?: TextTone;
}

/**
 * The one text primitive. System font (so Dynamic Type works), tabular figures on
 * everything so numbers line up, and a bounded scale so layouts survive the largest sizes.
 */
export function Txt({
  variant = 'body',
  tone = 'text',
  style,
  ...rest
}: TxtProps) {
  const theme = useTeamTheme();
  const surface = useProductSurface();
  const color =
    tone === 'text'
      ? surface.text
      : tone === 'dim'
        ? surface.textDim
        : tone === 'accent'
          ? theme.accent
          : tokens.color[tone];
  return (
    <Text
      maxFontSizeMultiplier={
        variant === 'display' || variant === 'headline' ? 1.4 : 2
      }
      {...rest}
      style={[
        { ...tokens.type[variant], color, fontVariant: [...tokens.numeric] },
        style,
      ]}
    />
  );
}
