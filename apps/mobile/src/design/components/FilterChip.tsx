import { Pressable } from 'react-native';
import { useProductSurface } from '../ProductSurfaceProvider';
import { useTeamTheme } from '../theme';
import { tokens } from '../tokens';
import { Txt } from './Txt';

export function FilterChip({
  label,
  selected,
  onPress,
}: {
  readonly label: string;
  readonly selected: boolean;
  readonly onPress: () => void;
}) {
  const theme = useTeamTheme();
  const surface = useProductSurface();
  const personnel = surface.mode === 'personnel';
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={onPress}
      style={({ pressed }) => ({
        minHeight: tokens.touch.min,
        minWidth: personnel ? 58 : undefined,
        justifyContent: 'center',
        alignItems: personnel ? 'center' : undefined,
        paddingHorizontal: tokens.space.sm,
        borderRadius: personnel ? tokens.radius.pill : 0,
        backgroundColor: personnel
          ? selected
            ? theme.accent
            : surface.chip
          : 'transparent',
        borderBottomWidth: personnel ? 0 : selected ? 2 : tokens.hairlineWidth,
        borderBottomColor: selected ? theme.accent : surface.hairline,
        opacity: pressed ? 0.68 : 1,
      })}
    >
      <Txt
        variant="footnote"
        tone={personnel ? 'text' : selected ? 'text' : 'dim'}
        style={{
          fontWeight: selected ? '700' : '500',
          color: personnel
            ? selected
              ? tokens.color.onAccent
              : surface.onChip
            : undefined,
        }}
      >
        {label}
      </Txt>
    </Pressable>
  );
}
