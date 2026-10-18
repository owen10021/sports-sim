import type { ReactNode } from 'react';
import { ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { tokens } from '../tokens';
import { Txt } from './Txt';

export interface ScreenProps {
  readonly title: string;
  readonly subtitle?: string;
  readonly children: ReactNode;
  /** Pinned below the scrolling content, above the tab bar (a StickyActionBar). */
  readonly footer?: ReactNode;
}

/**
 * The page frame every surface shares: night-turf background, the title as a heading, a
 * scrolling body, and an optional pinned footer. Content is laid out as rows on the page,
 * not as stacked cards.
 */
export function Screen({ title, subtitle, children, footer }: ScreenProps) {
  return (
    <SafeAreaView
      edges={['top', 'left', 'right']}
      style={{ flex: 1, backgroundColor: tokens.color.base }}
    >
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{
          paddingHorizontal: tokens.space.md,
          paddingTop: tokens.space.md,
          paddingBottom: tokens.space.xl,
        }}
      >
        <View accessibilityRole="header" style={{ gap: tokens.space.xxs }}>
          <Txt variant="headline">{title}</Txt>
          {subtitle !== undefined && (
            <Txt variant="footnote" tone="dim">
              {subtitle}
            </Txt>
          )}
        </View>
        {children}
      </ScrollView>
      {footer}
    </SafeAreaView>
  );
}
