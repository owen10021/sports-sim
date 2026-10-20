import { useMemo, type ReactNode } from 'react';
import { useProduct } from '../product/ProductProvider';
import { PACKAGE_F_PLAYABLE_FRANCHISES } from '../product/productCareerConfig';
import { ThemeProvider } from './theme';
import { DEFAULT_THEME, deriveTeamTheme } from './teamTheme';

/** Bridges the selected franchise's presentation identity into the design system. */
export function ProductThemeProvider({
  children,
}: {
  readonly children: ReactNode;
}) {
  const product = useProduct();
  const organizationId = product.preferences?.organizationId ?? null;
  const theme = useMemo(() => {
    if (organizationId === null) return DEFAULT_THEME;
    const franchise = PACKAGE_F_PLAYABLE_FRANCHISES.find(
      (candidate) => candidate.organizationId === organizationId,
    );
    return franchise === undefined
      ? DEFAULT_THEME
      : deriveTeamTheme(franchise.colors);
  }, [organizationId]);

  return <ThemeProvider theme={theme}>{children}</ThemeProvider>;
}
