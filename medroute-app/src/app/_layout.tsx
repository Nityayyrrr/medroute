import { Stack } from 'expo-router';
import { SocketProvider } from '@/contexts/SocketContext';

export default function RootLayout() {
  return (
    <SocketProvider>
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Screen name="index" />
        <Stack.Screen name="(patient)" />
        <Stack.Screen name="(driver)" />
        <Stack.Screen name="(hospital)" />
      </Stack>
    </SocketProvider>
  );
}