import { View } from 'react-native';
import { Screen } from '../../../src/design/components/Screen';
import { StatusLine } from '../../../src/design/components/StatusLine';
import { WorkspaceHeader } from '../../../src/design/components/WorkspaceHeader';
import { WorkspacePanel } from '../../../src/design/components/WorkspacePanel';
import { Txt } from '../../../src/design/components/Txt';
import { tokens } from '../../../src/design/tokens';
import { FrontOfficeAreaNav } from '../../../src/frontOffice/FrontOfficeAreaNav';
import { useProduct } from '../../../src/product/ProductProvider';
import { humanizeTeamValue } from '../../../src/team/playerPresenter';

export default function OrganizationRoute() {
  const product = useProduct();
  const map = product.organizationMap();
  const activePeople =
    map?.categories.reduce(
      (sum, category) =>
        sum +
        category.people.filter((person) => person.rights.length > 0).length,
      0,
    ) ?? 0;

  return (
    <Screen>
      <WorkspaceHeader
        area="Front Office"
        title="Organization"
        detail={map?.meta.asOf ?? 'Organization loading'}
        facts={[
          {
            label: 'Decision areas',
            value: String(map?.categories.length ?? 0),
          },
          { label: 'Active people', value: String(activePeople) },
        ]}
      />
      <FrontOfficeAreaNav active="Organization" />
      {map === null ? (
        <StatusLine
          tone="neutral"
          label="Organization authority is unavailable until the career is ready."
        />
      ) : (
        <>
          {map.categories.map((category) => {
            const active = category.people.filter(
              (person) => person.rights.length > 0,
            );
            return (
              <View key={category.category}>
                <WorkspacePanel
                  title={humanizeTeamValue(category.category)}
                  detail={`${active.length} people with current rights`}
                />
                {active.length === 0 ? (
                  <Txt tone="dim">
                    No staff member currently holds rights in this category.
                  </Txt>
                ) : (
                  active.map((person) => (
                    <View
                      key={`${category.category}:${person.personId}`}
                      style={{
                        paddingVertical: tokens.space.sm,
                        borderBottomWidth: tokens.hairlineWidth,
                        borderBottomColor: tokens.color.hairline,
                      }}
                    >
                      <Txt style={{ fontWeight: '700' }}>
                        {person.personName}
                      </Txt>
                      <Txt tone="dim">
                        {person.roleTitles.join(' · ') || 'Current staff role'}
                      </Txt>
                      <Txt>
                        {person.rights.map(humanizeTeamValue).join(' · ')}
                      </Txt>
                    </View>
                  ))
                )}
              </View>
            );
          })}
        </>
      )}
    </Screen>
  );
}
