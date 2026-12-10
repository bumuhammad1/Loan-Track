export type ColorThemeId =
  | 'cobalt'
  | 'emerald'
  | 'teal'
  | 'violet'
  | 'amber'
  | 'rose'
  | 'mono';

export const COLOR_THEME_STORAGE_KEY = 'loan-ledger-color-theme';
export const DEFAULT_COLOR_THEME: ColorThemeId = 'cobalt';

export interface ColorThemeOption {
  id: ColorThemeId;
  swatchLight: string;
  swatchDark: string;
  darkInkOnLight: boolean;
  darkInkOnDark: boolean;
  bgHexLight: string;
  bgHexDark: string;
}

export const COLOR_THEMES: ColorThemeOption[] = [
  {
    id: 'cobalt',
    swatchLight: '#1d63ff',
    swatchDark: '#4f9dff',
    darkInkOnLight: false,
    darkInkOnDark: true,
    bgHexLight: '#f4f8ff',
    bgHexDark: '#091124',
  },
  {
    id: 'emerald',
    swatchLight: '#00d27a',
    swatchDark: '#2ef29c',
    darkInkOnLight: true,
    darkInkOnDark: true,
    bgHexLight: '#f2fcf7',
    bgHexDark: '#071710',
  },
  {
    id: 'teal',
    swatchLight: '#00cce6',
    swatchDark: '#26ecff',
    darkInkOnLight: true,
    darkInkOnDark: true,
    bgHexLight: '#f2fcfe',
    bgHexDark: '#07151c',
  },
  {
    id: 'violet',
    swatchLight: '#7f2bff',
    swatchDark: '#b37dff',
    darkInkOnLight: false,
    darkInkOnDark: true,
    bgHexLight: '#f8f5ff',
    bgHexDark: '#120b24',
  },
  {
    id: 'amber',
    swatchLight: '#c5b393',
    swatchDark: '#c5b393',
    darkInkOnLight: true,
    darkInkOnDark: true,
    bgHexLight: '#f9f6f0',
    bgHexDark: '#17140e',
  },
  {
    id: 'rose',
    swatchLight: '#8a1538',
    swatchDark: '#9e1b42',
    darkInkOnLight: false,
    darkInkOnDark: false,
    bgHexLight: '#faf7f2',
    bgHexDark: '#14080c',
  },
  {
    id: 'mono',
    swatchLight: '#171717',
    swatchDark: '#f5f5f5',
    darkInkOnLight: false,
    darkInkOnDark: true,
    bgHexLight: '#ffffff',
    bgHexDark: '#0a0a0a',
  },
];

export function isValidColorTheme(value: string | null | undefined): value is ColorThemeId {
  return COLOR_THEMES.some((theme) => theme.id === value);
}

export function getStoredColorTheme(): ColorThemeId {
  if (typeof window === 'undefined') return DEFAULT_COLOR_THEME;
  const saved = window.localStorage.getItem(COLOR_THEME_STORAGE_KEY);
  return isValidColorTheme(saved) ? saved : DEFAULT_COLOR_THEME;
}

export function getThemeMetaColor(themeId: ColorThemeId, darkMode: boolean): string {
  const found = COLOR_THEMES.find((t) => t.id === themeId) ?? COLOR_THEMES[0];
  return darkMode ? found.bgHexDark : found.bgHexLight;
}
