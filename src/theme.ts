import { useColorScheme, useWindowDimensions, type TextStyle } from 'react-native';
import { useStore } from './store';

const light = {
  dark: false,
  bg: '#FFFFFF', wash: '#F0F6F5', press: '#E3EEED', raised: '#FFFFFF', thumb: '#FFFFFF', line: '#DBE7E6',
  ink: '#09262E', soft: '#4B666E', faint: '#5F777E',
  lake: '#0D5265', onLake: '#FFFFFF', water: '#17697E', foam: '#2E8398', onLakeSoft: '#C5E0E3', shallow: '#D3E9E8',
  sun: '#F2913D', sunInk: '#99480B', sunWash: '#FDEEDF', red: '#B3372B',
  shade: 'rgba(6, 32, 40, 0.42)',
};
const dark: typeof light = {
  dark: true,
  bg: '#07191F', wash: '#112C35', press: '#1A3E49', raised: '#0B2028', thumb: '#2B5764', line: '#1C3A43',
  ink: '#ECF5F4', soft: '#A5BDC2', faint: '#8CA5AB',
  lake: '#0F4C5D', onLake: '#FFFFFF', water: '#17697E', foam: '#2E8398', onLakeSoft: '#C0DDE1', shallow: '#17404C',
  sun: '#F6A45B', sunInk: '#F9B880', sunWash: '#33261A', red: '#F08C80',
  shade: 'rgba(0, 8, 12, 0.62)',
};
export type Theme = typeof light;

export function useTheme(): Theme {
  const system = useColorScheme();
  const want = useStore((s) => s.profile.theme);
  return (want === 'auto' ? system === 'dark' : want === 'dark') ? dark : light;
}
export { light as lightTheme };

export const useWide = () => useWindowDimensions().width >= 940;
export const useGutter = () => { const w = useWindowDimensions().width; return w >= 1280 ? 56 : w >= 940 ? 40 : w >= 600 ? 32 : 20; };

const f = (w: 400 | 500 | 600) => ({ 400: 'MonaSans_400Regular', 500: 'MonaSans_500Medium', 600: 'MonaSans_600SemiBold' })[w];
export const type = {
  figure: { fontFamily: f(500), fontSize: 60, lineHeight: 64, letterSpacing: -2.4 },
  display: { fontFamily: f(500), fontSize: 38, lineHeight: 43, letterSpacing: -1.3 },
  title: { fontFamily: f(600), fontSize: 26, lineHeight: 31, letterSpacing: -0.7 },
  head: { fontFamily: f(600), fontSize: 19, lineHeight: 25, letterSpacing: -0.35 },
  strong: { fontFamily: f(600), fontSize: 16, lineHeight: 23, letterSpacing: -0.15 },
  body: { fontFamily: f(400), fontSize: 16, lineHeight: 24, letterSpacing: -0.1 },
  medium: { fontFamily: f(500), fontSize: 15, lineHeight: 21, letterSpacing: -0.1 },
  small: { fontFamily: f(400), fontSize: 14, lineHeight: 20 },
} satisfies Record<string, TextStyle>;
export type TypeName = keyof typeof type;
