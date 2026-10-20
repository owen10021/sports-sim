import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { ProductThemeProvider } from '../src/design/ProductThemeProvider';
import { tokens } from '../src/design/tokens';
import { ProductProvider } from '../src/product/ProductProvider';

export default function RootLayout() {
  return (
    <ProductProvider>
      <ProductThemeProvider>
        <StatusBar style="light" />
        <Stack
          screenOptions={{
            contentStyle: { backgroundColor: tokens.color.base },
          }}
        >
          <Stack.Screen name="index" options={{ headerShown: false }} />
          <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
          <Stack.Screen
            name="help"
            options={{
              title: 'GM Academy',
              headerStyle: { backgroundColor: tokens.color.base },
              headerTintColor: tokens.color.text,
            }}
          />
          <Stack.Screen
            name="diagnostics"
            options={{
              title: 'Developer tools',
              headerStyle: { backgroundColor: tokens.color.base },
              headerTintColor: tokens.color.text,
            }}
          />
        </Stack>
      </ProductThemeProvider>
    </ProductProvider>
  );
}
