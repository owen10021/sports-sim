import { View } from 'react-native';
import { Txt } from '../design/components/Txt';
import { formatSimDate } from '../design/formatters';
import { useTeamTheme } from '../design/theme';
import { tokens } from '../design/tokens';
import { useProduct } from '../product/ProductProvider';
import { LeagueAreaNav, type LeagueAreaLabel } from './LeagueAreaNav';

export function LeagueShellHeader({ active }: { active: LeagueAreaLabel }) {
  const product = useProduct();
  const theme = useTeamTheme();
  const asOf = product.leagueWeek()?.meta.asOf ?? product.view?.simDate ?? null;
  const season = asOf?.slice(0, 4) ?? 'League';

  return (
    <>
      <View style={{ gap: tokens.space.sm }}>
        <View
          style={{ height: 5, borderRadius: 4, backgroundColor: theme.accent }}
        />
        <View style={{ flexDirection: 'row', alignItems: 'flex-end' }}>
          <View style={{ flex: 1 }}>
            <Txt variant="overline" tone="dim">
              LEAGUE
            </Txt>
            <Txt variant="headline">
              {season === 'League' ? season : `${season} Season`}
            </Txt>
          </View>
          {asOf !== null ? (
            <Txt variant="bodyStrong" tone="accent">
              {formatSimDate(asOf, 'short')}
            </Txt>
          ) : null}
        </View>
      </View>
      <LeagueAreaNav active={active} />
    </>
  );
}
