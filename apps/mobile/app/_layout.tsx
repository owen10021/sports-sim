import { Stack } from 'expo-router';
import { ProductProvider } from '../src/product/ProductProvider';

export default function RootLayout() {
  return (
    <ProductProvider>
      <Stack>
        <Stack.Screen name="index" options={{ title: 'Sport Sim' }} />
        <Stack.Screen name="diagnostics" options={{ title: 'Diagnostics' }} />
      </Stack>
    </ProductProvider>
  );
}
