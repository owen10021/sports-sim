import { View } from 'react-native';
import { tokens } from '../tokens';
import { Txt } from './Txt';

export interface StatStripItem {
  readonly label: string;
  readonly value: string;
}

export function StatStrip({
  items,
}: {
  readonly items: readonly StatStripItem[];
}) {
  return (
    <View
      style={{
        flexDirection: 'row',
        flexWrap: 'wrap',
        borderTopWidth: tokens.hairlineWidth,
        borderBottomWidth: tokens.hairlineWidth,
        borderColor: tokens.color.hairline,
      }}
    >
      {items.map((item) => (
        <View
          key={`${item.label}:${item.value}`}
          accessible
          accessibilityLabel={`${item.label}: ${item.value}`}
          style={{
            minWidth: 88,
            flexGrow: 1,
            flexBasis: 88,
            paddingVertical: tokens.space.sm,
            paddingRight: tokens.space.md,
            gap: tokens.space.xxs,
          }}
        >
          <Txt variant="overline" tone="dim">
            {item.label.toUpperCase()}
          </Txt>
          <Txt variant="bodyStrong">{item.value}</Txt>
        </View>
      ))}
    </View>
  );
}
