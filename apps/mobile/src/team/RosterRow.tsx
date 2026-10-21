import type { PackageFRosterRow } from '@sport-sim/sim-core';
import { memo } from 'react';
import { Pressable, View } from 'react-native';
import { Txt } from '../design/components/Txt';
import { useProductSurface } from '../design/ProductSurfaceProvider';
import { useTeamTheme } from '../design/theme';
import { tokens } from '../design/tokens';
import { PersonPortrait } from '../identity/PersonPortrait';
import { R2A_VISUAL_IDENTITY_SEED_VERSION } from '../identity/identityConfig';
import { rosterRowPresentation } from './playerPresenter';

export interface RosterRowProps {
  readonly row: PackageFRosterRow;
  readonly comparing: boolean;
  readonly comparisonMode: boolean;
  readonly onOpen: (playerId: string) => void;
  readonly onToggleCompare: (playerId: string) => void;
}

/** Compact personnel-board row with routine states quiet and exceptions attached to the player. */
export const RosterRow = memo(function RosterRow({
  row,
  comparing,
  comparisonMode,
  onOpen,
  onToggleCompare,
}: RosterRowProps) {
  const shown = rosterRowPresentation(row);
  const theme = useTeamTheme();
  const surface = useProductSurface();
  const signals = [
    shown.contract,
    shown.staffSignal,
    shown.status !== 'Active' ? shown.status : null,
    shown.availability.tone !== 'neutral' &&
    shown.availability.label !== 'Full go'
      ? shown.availability.label
      : null,
  ].filter(Boolean);

  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'stretch',
        borderBottomWidth: tokens.hairlineWidth,
        borderBottomColor: surface.hairline,
      }}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={shown.spoken}
        accessibilityHint="Opens player profile"
        onPress={() => onOpen(row.playerId)}
        style={({ pressed }) => ({
          flex: 1,
          flexDirection: 'row',
          alignItems: 'center',
          minHeight: 50,
          opacity: pressed ? 0.68 : 1,
          borderLeftWidth: 2,
          borderLeftColor: comparing ? theme.accent : 'transparent',
          paddingLeft: comparing ? 4 : 6,
        })}
      >
        <View style={{ width: 42, alignItems: 'flex-start' }}>
          <PersonPortrait
            personId={row.playerId}
            seedVersion={R2A_VISUAL_IDENTITY_SEED_VERSION}
            affiliationKey={null}
            size={34}
          />
        </View>
        <View style={{ width: 34, alignItems: 'flex-start' }}>
          <Txt variant="bodyStrong" tone="accent">
            {shown.role}
          </Txt>
        </View>

        <View style={{ flex: 1, paddingRight: tokens.space.xs, gap: 1 }}>
          <Txt variant="bodyStrong">{shown.name}</Txt>
          {signals.length > 0 && (
            <Txt
              variant="caption"
              tone={shown.staffSignal === null ? 'dim' : 'accent'}
              numberOfLines={1}
            >
              {signals.join(' · ')}
            </Txt>
          )}
        </View>

        <View style={{ width: 42, alignItems: 'center' }}>
          <Txt variant="footnote" tone="dim">
            {shown.age}
          </Txt>
        </View>
      </Pressable>

      {comparisonMode && (
        <Pressable
          accessibilityRole="checkbox"
          accessibilityState={{ checked: comparing }}
          accessibilityLabel={`${comparing ? 'Remove' : 'Add'} ${shown.name} ${comparing ? 'from' : 'to'} comparison`}
          onPress={() => onToggleCompare(row.playerId)}
          style={({ pressed }) => ({
            width: 62,
            minHeight: tokens.touch.min,
            alignItems: 'center',
            justifyContent: 'center',
            opacity: pressed ? 0.68 : 1,
          })}
        >
          <Txt variant="caption" tone={comparing ? 'accent' : 'dim'}>
            {comparing ? 'Selected' : 'Select'}
          </Txt>
        </Pressable>
      )}
    </View>
  );
});
