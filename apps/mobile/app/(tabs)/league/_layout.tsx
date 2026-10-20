import { Stack } from 'expo-router';
import { tokens } from '../../../src/design/tokens';

export default function LeagueLayout() {
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        animation: 'none',
        contentStyle: { backgroundColor: tokens.color.base },
      }}
    />
  );
}
