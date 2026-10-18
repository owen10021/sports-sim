import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';
import { AccessibilityInfo } from 'react-native';
import { DEFAULT_THEME, type TeamTheme } from './teamTheme';

const ThemeContext = createContext<TeamTheme>(DEFAULT_THEME);

export function ThemeProvider({
  theme = DEFAULT_THEME,
  children,
}: {
  theme?: TeamTheme;
  children: ReactNode;
}) {
  return (
    <ThemeContext.Provider value={theme}>{children}</ThemeContext.Provider>
  );
}

export const useTeamTheme = (): TeamTheme => useContext(ThemeContext);

/**
 * Whether motion should be reduced. The player's in-app choice wins; with no choice
 * (null) the system Reduce Motion setting decides.
 */
export function useReduceMotion(override: boolean | null = null): boolean {
  const [system, setSystem] = useState(false);
  useEffect(() => {
    let live = true;
    AccessibilityInfo.isReduceMotionEnabled().then(
      (enabled) => {
        if (live) setSystem(enabled);
      },
      () => undefined,
    );
    const subscription = AccessibilityInfo.addEventListener(
      'reduceMotionChanged',
      setSystem,
    );
    return () => {
      live = false;
      subscription.remove();
    };
  }, []);
  return override ?? system;
}
