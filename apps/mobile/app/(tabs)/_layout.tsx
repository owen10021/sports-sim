import { Tabs } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useTeamTheme } from '../../src/design/theme';
import { tokens } from '../../src/design/tokens';

/**
 * The four permanent tabs, in this order, for every club: Command, Team, Front Office,
 * League. Only the accent colour follows the team; the structure never changes.
 */
export default function TabsLayout() {
  const theme = useTeamTheme();
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: theme.accent,
        tabBarInactiveTintColor: tokens.color.textDim,
        tabBarStyle: {
          backgroundColor: tokens.color.base,
          borderTopColor: tokens.color.hairline,
        },
        tabBarLabelStyle: { fontSize: 11, fontWeight: '600' },
      }}
    >
      <Tabs.Screen
        name="command"
        options={{
          title: 'Command',
          tabBarIcon: ({ color, size }) => (
            <SymbolView name="flag.fill" tintColor={color} size={size} />
          ),
        }}
      />
      <Tabs.Screen
        name="team"
        options={{
          title: 'Team',
          tabBarIcon: ({ color, size }) => (
            <SymbolView name="sportscourt.fill" tintColor={color} size={size} />
          ),
        }}
      />
      <Tabs.Screen
        name="front-office"
        options={{
          title: 'Front Office',
          tabBarIcon: ({ color, size }) => (
            <SymbolView name="briefcase.fill" tintColor={color} size={size} />
          ),
        }}
      />
      <Tabs.Screen
        name="league"
        options={{
          title: 'League',
          tabBarIcon: ({ color, size }) => (
            <SymbolView name="trophy.fill" tintColor={color} size={size} />
          ),
        }}
      />
    </Tabs>
  );
}
