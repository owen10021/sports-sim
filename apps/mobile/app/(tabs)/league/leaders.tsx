import { View } from 'react-native';
import { Screen } from '../../../src/design/components/Screen';
import { StatusLine } from '../../../src/design/components/StatusLine';
import { Txt } from '../../../src/design/components/Txt';
import { tokens } from '../../../src/design/tokens';
import { LeagueShellHeader } from '../../../src/league/LeagueShellHeader';

export default function LeadersRoute() {
  return (
    <Screen>
      <LeagueShellHeader active="Leaders" />
      <View
        style={{
          paddingVertical: tokens.space.sm,
          borderBottomWidth: tokens.hairlineWidth,
          borderBottomColor: tokens.color.hairline,
        }}
      >
        <Txt variant="title">Leaders</Txt>
      </View>
      <View style={{ paddingVertical: tokens.space.md }}>
        <StatusLine
          tone="neutral"
          label="Leader tables aren't available yet."
        />
      </View>
    </Screen>
  );
}
