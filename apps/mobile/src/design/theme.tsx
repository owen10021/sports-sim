import { createContext, useContext, type ReactNode } from 'react';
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
