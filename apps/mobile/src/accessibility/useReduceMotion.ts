import { useEffect, useState } from 'react';
import { AccessibilityInfo } from 'react-native';
import { useProduct } from '../product/ProductProvider';
import { resolveReduceMotion } from './reduceMotion';

/** The system Reduce Motion setting, kept live. */
export function useSystemReduceMotion(): boolean {
  const [system, setSystem] = useState(false);
  useEffect(() => {
    let live = true;
    AccessibilityInfo.isReduceMotionEnabled().then(
      (enabled) => {
        if (live) setSystem(enabled);
      },
      () => undefined,
    );
    const subscription = AccessibilityInfo.addEventListener(
      'reduceMotionChanged',
      setSystem,
    );
    return () => {
      live = false;
      subscription.remove();
    };
  }, []);
  return system;
}

/** Reduce motion = the player's stored choice if any, otherwise the system setting. */
export function useReduceMotion(): boolean {
  const system = useSystemReduceMotion();
  const { preferences } = useProduct();
  return resolveReduceMotion(system, preferences?.reduceMotionOverride ?? null);
}
