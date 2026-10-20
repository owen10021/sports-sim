import { Tabs } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useTeamTheme } from '../../src/design/theme';
import { tokens } from '../../src/design/tokens';

/** The permanent football shell. Workspaces can remain routeable without owning a tab. */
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
        name="today"
        options={{
          title: 'Today',
          tabBarIcon: ({ color, size }) => (
            <SymbolView name="house.fill" tintColor={color} size={size} />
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
        name="league"
        options={{
          title: 'League',
          tabBarIcon: ({ color, size }) => (
            <SymbolView name="trophy.fill" tintColor={color} size={size} />
          ),
        }}
      />
      <Tabs.Screen
        name="career"
        options={{
          title: 'Career',
          tabBarIcon: ({ color, size }) => (
            <SymbolView
              name="person.crop.circle.fill"
              tintColor={color}
              size={size}
            />
          ),
        }}
      />
      <Tabs.Screen name="front-office" options={{ href: null }} />
      <Tabs.Screen name="command" options={{ href: null }} />
    </Tabs>
  );
}
