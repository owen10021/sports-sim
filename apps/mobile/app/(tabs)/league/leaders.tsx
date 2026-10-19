import { Screen } from '../../../src/design/components/Screen';
import { StatusLine } from '../../../src/design/components/StatusLine';
import { LeagueAreaNav } from '../../../src/league/LeagueAreaNav';

export default function LeadersRoute() {
  return (
    <Screen title="Leaders" subtitle="League statistical leaders">
      <LeagueAreaNav active="Leaders" />
      <StatusLine
        tone="neutral"
        label="League-wide leader tables are unavailable in the accepted world model right now. Sport Sim will not estimate or invent leaders from incomplete data."
      />
    </Screen>
  );
}
