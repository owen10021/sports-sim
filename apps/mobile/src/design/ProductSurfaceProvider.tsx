import { StatusBar } from 'expo-status-bar';
import { createContext, useContext, type ReactNode } from 'react';
import { tokens } from './tokens';

export type ProductSurfaceMode = 'broadcast' | 'personnel';

export interface ProductSurfacePalette {
  readonly mode: ProductSurfaceMode;
  readonly base: string;
  readonly raised: string;
  readonly hairline: string;
  readonly text: string;
  readonly textDim: string;
  readonly section: string;
  readonly chip: string;
  readonly onChip: string;
}

const BROADCAST_SURFACE: ProductSurfacePalette = {
  mode: 'broadcast',
  base: tokens.color.base,
  raised: tokens.color.raised,
  hairline: tokens.color.hairline,
  text: tokens.color.text,
  textDim: tokens.color.textDim,
  section: tokens.color.textDim,
  chip: tokens.color.raised,
  onChip: tokens.color.text,
};

const PERSONNEL_SURFACE: ProductSurfacePalette = {
  mode: 'personnel',
  base: tokens.color.personnelBase,
  raised: tokens.color.personnelRaised,
  hairline: tokens.color.personnelHairline,
  text: tokens.color.personnelText,
  textDim: tokens.color.personnelTextDim,
  section: tokens.color.personnelSection,
  chip: tokens.color.personnelChip,
  onChip: tokens.color.personnelOnChip,
};

const SurfaceContext = createContext<ProductSurfacePalette>(BROADCAST_SURFACE);

export function ProductSurfaceProvider({
  mode,
  children,
}: {
  readonly mode: ProductSurfaceMode;
  readonly children: ReactNode;
}) {
  return (
    <SurfaceContext.Provider
      value={mode === 'personnel' ? PERSONNEL_SURFACE : BROADCAST_SURFACE}
    >
      <StatusBar style={mode === 'personnel' ? 'dark' : 'light'} />
      {children}
    </SurfaceContext.Provider>
  );
}

export const useProductSurface = (): ProductSurfacePalette =>
  useContext(SurfaceContext);
