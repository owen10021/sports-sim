import { View } from 'react-native';
import { ProductNotice } from '../design/components/ProductNotice';
import { Screen } from '../design/components/Screen';
import { tokens } from '../design/tokens';

/** A calm, honest empty state for a tab whose content is not available yet. */
export function EmptySurface({
  title,
  subtitle,
  heading,
  message,
}: {
  title: string;
  subtitle: string;
  heading: string;
  message: string;
}) {
  return (
    <Screen title={title} subtitle={subtitle}>
      <View style={{ marginTop: tokens.space.lg }}>
        <ProductNotice tone="info" title={heading} message={message} />
      </View>
    </Screen>
  );
}
