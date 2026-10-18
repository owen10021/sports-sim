import { View } from 'react-native';
import { tokens } from '../tokens';
import { Txt } from './Txt';

/** A section title with an optional quiet detail (a count, a date). Announced as a heading. */
export function SectionHeader({
  title,
  detail,
}: {
  title: string;
  detail?: string;
}) {
  return (
    <View
      accessibilityRole="header"
      style={{
        flexDirection: 'row',
        alignItems: 'baseline',
        justifyContent: 'space-between',
        gap: tokens.space.sm,
        paddingTop: tokens.space.lg,
        paddingBottom: tokens.space.xs,
      }}
    >
      <Txt variant="title">{title}</Txt>
      {detail !== undefined && (
        <Txt variant="footnote" tone="dim">
          {detail}
        </Txt>
      )}
    </View>
  );
}
