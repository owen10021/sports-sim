import type { ReactNode } from 'react';
import { ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  ProductSurfaceProvider,
  useProductSurface,
  type ProductSurfaceMode,
} from '../ProductSurfaceProvider';
import { tokens } from '../tokens';
import { Txt } from './Txt';

export interface ScreenProps {
  readonly title?: string;
  readonly subtitle?: string;
  readonly children: ReactNode;
  readonly surface?: ProductSurfaceMode;
  /** Pinned below the scrolling content, above the tab bar (a StickyActionBar). */
  readonly footer?: ReactNode;
}

function ScreenBody({
  title,
  subtitle,
  children,
  footer,
}: Omit<ScreenProps, 'surface'>) {
  const surface = useProductSurface();
  return (
    <SafeAreaView
      edges={['top', 'left', 'right']}
      style={{ flex: 1, backgroundColor: surface.base }}
    >
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        keyboardShouldPersistTaps="handled"
        style={{ backgroundColor: surface.base }}
        contentContainerStyle={{
          paddingHorizontal: tokens.space.md,
          paddingTop: tokens.space.md,
          paddingBottom: tokens.space.xl,
        }}
      >
        {(title !== undefined || subtitle !== undefined) && (
          <View accessibilityRole="header" style={{ gap: tokens.space.xxs }}>
            {title !== undefined && <Txt variant="headline">{title}</Txt>}
            {subtitle !== undefined && (
              <Txt variant="footnote" tone="dim">
                {subtitle}
              </Txt>
            )}
          </View>
        )}
        {children}
      </ScrollView>
      {footer}
    </SafeAreaView>
  );
}

/** Shared page frame. Broadcast is the default; workbench screens may opt into Personnel Binder. */
export function Screen({
  title,
  subtitle,
  children,
  footer,
  surface = 'broadcast',
}: ScreenProps) {
  return (
    <ProductSurfaceProvider mode={surface}>
      <ScreenBody title={title} subtitle={subtitle} footer={footer}>
        {children}
      </ScreenBody>
    </ProductSurfaceProvider>
  );
}
