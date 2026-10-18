import { Stack } from 'expo-router';
import { tokens } from '../design/tokens';

/**
 * Each tab owns a stack so later surfaces push inside their tab and the four-tab
 * structure never changes, whichever club the player runs.
 */
export function TabStack() {
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: tokens.color.base },
      }}
    />
  );
}
