import { View } from 'react-native';
import { Txt } from '../design/components/Txt';
import { tokens } from '../design/tokens';
import { clubIdentityForOrganization } from '../identity/clubIdentity';
import { ProductionClubMark } from '../identity/ProductionClubMark';
import type { TodayRow } from './todayModel';

export interface LeagueWireIdentityRow {
  readonly id: string;
  readonly homeOrganizationId: string;
  readonly awayOrganizationId: string;
}

export function LeagueWire({
  rows,
  identityRows = [],
}: {
  readonly rows: readonly TodayRow[];
  readonly identityRows?: readonly LeagueWireIdentityRow[];
}) {
  return (
    <View
      style={{
        borderTopWidth: tokens.hairlineWidth,
        borderBottomWidth: tokens.hairlineWidth,
        borderTopColor: tokens.color.hairline,
        borderBottomColor: tokens.color.hairline,
      }}
    >
      {rows.length === 0 ? (
        <View style={{ paddingVertical: tokens.space.sm }}>
          <Txt variant="bodyStrong">No finals yet</Txt>
          <Txt variant="footnote" tone="dim">
            Scores will appear here once games are played.
          </Txt>
        </View>
      ) : (
        rows.map((row, index) => {
          const identityRow = identityRows.find((entry) => entry.id === row.id);
          const homeIdentity = identityRow
            ? clubIdentityForOrganization(identityRow.homeOrganizationId)
            : null;
          const awayIdentity = identityRow
            ? clubIdentityForOrganization(identityRow.awayOrganizationId)
            : null;
          return (
            <View
              key={row.id}
              style={{
                paddingVertical: tokens.space.sm,
                gap: tokens.space.xs,
                borderTopWidth: index === 0 ? 0 : tokens.hairlineWidth,
                borderTopColor: tokens.color.hairline,
              }}
            >
              {(homeIdentity !== null || awayIdentity !== null) && (
                <View style={{ flexDirection: 'row', gap: tokens.space.xs }}>
                  {homeIdentity !== null && (
                    <ProductionClubMark identity={homeIdentity} size={28} />
                  )}
                  {awayIdentity !== null && (
                    <ProductionClubMark identity={awayIdentity} size={28} />
                  )}
                </View>
              )}
              <Txt variant="bodyStrong">{row.title}</Txt>
              {row.detail !== undefined && (
                <Txt variant="caption" tone="dim">
                  {row.detail}
                </Txt>
              )}
            </View>
          );
        })
      )}
    </View>
  );
}
