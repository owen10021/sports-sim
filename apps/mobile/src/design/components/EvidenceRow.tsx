import { View } from 'react-native';
import { tokens } from '../tokens';
import { Txt } from './Txt';

/**
 * A fact and the basis it is known on ("Scouting report, 3 views"). The basis is shown
 * with the value so the precision the player sees is never more than they actually know.
 */
export function EvidenceRow({
  label,
  value,
  basis,
}: {
  label: string;
  value: string;
  basis?: string;
}) {
  return (
    <View
      accessible
      accessibilityLabel={`${label}: ${value}${basis ? `. ${basis}` : ''}`}
      style={{
        minHeight: tokens.touch.min,
        paddingVertical: tokens.space.xs,
        borderBottomWidth: tokens.hairlineWidth,
        borderBottomColor: tokens.color.hairline,
        justifyContent: 'center',
      }}
    >
      <View
        style={{
          flexDirection: 'row',
          justifyContent: 'space-between',
          alignItems: 'baseline',
          gap: tokens.space.md,
        }}
      >
        <Txt tone="dim" style={{ flexShrink: 1 }}>
          {label}
        </Txt>
        <Txt variant="bodyStrong" style={{ textAlign: 'right' }}>
          {value}
        </Txt>
      </View>
      {basis !== undefined && (
        <Txt
          variant="caption"
          tone="dim"
          style={{ marginTop: tokens.space.xxs }}
        >
          {basis}
        </Txt>
      )}
    </View>
  );
}
