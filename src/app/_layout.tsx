import { MonaSans_400Regular } from '@expo-google-fonts/mona-sans/400Regular';
import { MonaSans_500Medium } from '@expo-google-fonts/mona-sans/500Medium';
import { MonaSans_600SemiBold } from '@expo-google-fonts/mona-sans/600SemiBold';
import { useFonts } from 'expo-font';
import { Redirect, Stack, usePathname } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { useStore } from '@/store';
import { useTheme, useWide } from '@/theme';
import { Shell } from '@/ui/shell';

void SplashScreen.preventAutoHideAsync().catch(() => {});

export default function Layout() {
  const [fonts, failed] = useFonts({ MonaSans_400Regular, MonaSans_500Medium, MonaSans_600SemiBold });
  const loaded = useStore((s) => s.loaded), started = useStore((s) => s.started);
  const c = useTheme(), wide = useWide(), path = usePathname();
  const ready = (fonts || !!failed) && loaded;
  useEffect(() => { if (ready) void SplashScreen.hideAsync().catch(() => {}); }, [ready]);
  if (!ready) return <View style={{ flex: 1, backgroundColor: c.lake }} />;
  const root = ['/', '/clients', '/projects', '/money'].includes(path);
  const onWater = path === '/' || path.startsWith('/project/') || path.startsWith('/view') || path === '/welcome';
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <StatusBar style={onWater ? 'light' : c.dark ? 'light' : 'dark'} />
        <Shell>
          <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: c.bg }, animation: wide || root ? 'none' : 'default' }} />
          {!started && path !== '/welcome' && <Redirect href={'/welcome' as never} />}
        </Shell>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
