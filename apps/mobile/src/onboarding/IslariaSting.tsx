import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Pressable, View } from 'react-native';
import { Txt } from '../design/components/Txt';
import { tokens } from '../design/tokens';
import type { StingPlan } from './onboardingModel';

export interface IslariaStingProps {
  /**
   * null while storage is still opening: the wordmark is held still and nothing times out,
   * so the sting never cuts off a slow start.
   */
  readonly plan: StingPlan | null;
  readonly onFinish: () => void;
}

/**
 * The studio sting. A typographic wordmark, one line that draws beneath it and a quiet
 * "presents". Tap anywhere to skip. With Reduce Motion it is a still wordmark. Only
 * transform and opacity are animated, on the native driver.
 */
export function IslariaSting({ plan, onFinish }: IslariaStingProps) {
  const [line] = useState(() => new Animated.Value(0));
  const [presents] = useState(() => new Animated.Value(0));
  const finish = useRef(onFinish);
  useEffect(() => {
    finish.current = onFinish;
  });

  useEffect(() => {
    if (plan === null) return undefined;
    const timer = setTimeout(() => finish.current(), plan.durationMs);
    if (!plan.animated) {
      line.setValue(1);
      presents.setValue(1);
      return () => clearTimeout(timer);
    }
    const draw = Animated.sequence([
      Animated.timing(line, {
        toValue: 1,
        duration: Math.round(plan.durationMs * 0.45),
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(presents, {
        toValue: 1,
        duration: Math.round(plan.durationMs * 0.25),
        useNativeDriver: true,
      }),
    ]);
    draw.start();
    return () => {
      clearTimeout(timer);
      draw.stop();
    };
  }, [plan, line, presents]);

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Islaria presents. Double tap to skip."
      onPress={onFinish}
      style={{
        flex: 1,
        backgroundColor: tokens.color.base,
        alignItems: 'center',
        justifyContent: 'center',
        padding: tokens.space.lg,
      }}
    >
      <View style={{ alignItems: 'center', gap: tokens.space.md }}>
        <Txt
          variant="display"
          maxFontSizeMultiplier={1.2}
          style={{ letterSpacing: 10, paddingLeft: 10 }}
        >
          ISLARIA
        </Txt>
        <Animated.View
          style={{
            width: 160,
            height: 2,
            backgroundColor: tokens.color.accent,
            transform: [{ scaleX: line }],
          }}
        />
        <Animated.View style={{ opacity: presents }}>
          <Txt variant="footnote" tone="dim" style={{ letterSpacing: 2 }}>
            presents
          </Txt>
        </Animated.View>
      </View>
      <Txt
        variant="caption"
        tone="dim"
        style={{ position: 'absolute', bottom: tokens.space.xl }}
      >
        Tap to skip
      </Txt>
    </Pressable>
  );
}
