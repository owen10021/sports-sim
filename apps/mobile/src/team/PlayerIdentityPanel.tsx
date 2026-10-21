import { View } from 'react-native';
import { Txt } from '../design/components/Txt';
import { useProductSurface } from '../design/ProductSurfaceProvider';
import { useTeamTheme } from '../design/theme';
import type { Tone } from '../design/tone';
import { tokens } from '../design/tokens';
import { PersonPortrait } from '../identity/PersonPortrait';
import { R2A_VISUAL_IDENTITY_SEED_VERSION } from '../identity/identityConfig';

export interface PlayerIdentityPanelProps {
  readonly personId: string;
  readonly name: string;
  readonly role: string;
  readonly age: number;
  readonly rosterStatus: string;
  readonly availability: string;
  readonly availabilityTone: Tone;
  readonly contract: string;
}

/** Compact broadcast-style player identity using only club-visible facts. */
export function PlayerIdentityPanel({
  personId,
  name,
  role,
  age,
  rosterStatus,
  availability,
  availabilityTone,
  contract,
}: PlayerIdentityPanelProps) {
  const theme = useTeamTheme();
  const surface = useProductSurface();
  const availabilityTextTone =
    availabilityTone === 'neutral' ? 'dim' : availabilityTone;
  return (
    <View
      style={{
        backgroundColor: surface.raised,
        borderTopWidth: tokens.hairlineWidth,
        borderBottomWidth: tokens.hairlineWidth,
        borderTopColor: surface.hairline,
        borderBottomColor: surface.hairline,
        borderLeftWidth: 4,
        borderLeftColor: theme.accent,
      }}
    >
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          gap: tokens.space.sm,
          paddingHorizontal: tokens.space.sm,
          paddingVertical: tokens.space.sm,
        }}
      >
        <PersonPortrait
          personId={personId}
          seedVersion={R2A_VISUAL_IDENTITY_SEED_VERSION}
          affiliationKey={null}
          size={68}
        />
        <View style={{ flex: 1, gap: 3 }}>
          <Txt variant="headline">
            {role} · {name}
          </Txt>
          <Txt variant="footnote" tone="dim">
            Age {age} · {rosterStatus}
          </Txt>
        </View>
      </View>

      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          gap: tokens.space.sm,
          paddingHorizontal: tokens.space.sm,
          paddingVertical: tokens.space.xs,
          borderTopWidth: tokens.hairlineWidth,
          borderTopColor: surface.hairline,
        }}
      >
        {availabilityTone !== 'neutral' && (
          <>
            <Txt
              variant="footnote"
              tone={availabilityTextTone}
              numberOfLines={1}
            >
              {availability}
            </Txt>
            <Txt variant="footnote" tone="dim">
              ·
            </Txt>
          </>
        )}
        <Txt
          variant="footnote"
          tone="dim"
          numberOfLines={1}
          style={{ flex: 1 }}
        >
          {contract}
        </Txt>
      </View>
    </View>
  );
}
