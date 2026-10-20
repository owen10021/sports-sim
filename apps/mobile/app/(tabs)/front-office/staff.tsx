import { router, type Href } from 'expo-router';
import { Pressable, View } from 'react-native';
import { EvidenceRow } from '../../../src/design/components/EvidenceRow';
import { Screen } from '../../../src/design/components/Screen';
import { StatusLine } from '../../../src/design/components/StatusLine';
import { WorkspaceHeader } from '../../../src/design/components/WorkspaceHeader';
import { WorkspacePanel } from '../../../src/design/components/WorkspacePanel';
import { Txt } from '../../../src/design/components/Txt';
import { tokens } from '../../../src/design/tokens';
import { FrontOfficeAreaNav } from '../../../src/frontOffice/FrontOfficeAreaNav';
import { useProduct } from '../../../src/product/ProductProvider';
import { humanizeTeamValue } from '../../../src/team/playerPresenter';

export default function StaffRoute() {
  const product = useProduct();
  const room = product.staffRoom();
  const history = product.staffHistory();
  const partyName = (id: string): string =>
    room?.people.find((person) => person.personId === id)?.name ??
    product.directory?.organizations.find(
      (organization) => organization.organizationId === id,
    )?.name ??
    'Known organization member';

  return (
    <Screen>
      <WorkspaceHeader
        area="Front Office"
        title="Staff Room"
        detail={room?.meta.asOf ?? 'Staff room loading'}
        facts={[
          { label: 'Staff', value: String(room?.people.length ?? 0) },
          {
            label: 'Relationships',
            value: String(room?.relationships.length ?? 0),
          },
          {
            label: 'Role history',
            value: String(history?.roleEpisodes.length ?? 0),
          },
        ]}
      />
      <FrontOfficeAreaNav active="Staff" />
      {room === null ? (
        <StatusLine
          tone="neutral"
          label="Staff information is unavailable until the career is ready."
        />
      ) : (
        <>
          <WorkspacePanel
            title="Current staff"
            detail={`${room.people.length}`}
          />
          {room.people.map((person) => (
            <View
              key={person.personId}
              style={{
                paddingVertical: tokens.space.sm,
                borderBottomWidth: tokens.hairlineWidth,
                borderBottomColor: tokens.color.hairline,
                gap: tokens.space.xs,
              }}
            >
              <Txt variant="title">{person.name}</Txt>
              <Txt tone="dim">
                {person.currentRoles.map((role) => role.title).join(' · ') ||
                  'No current role title'}
              </Txt>
              <EvidenceRow
                label="Decision areas"
                value={
                  person.currentRights.length === 0
                    ? 'No current delegated rights'
                    : person.currentRights
                        .map((item) => humanizeTeamValue(item.category))
                        .join(', ')
                }
              />
              <EvidenceRow
                label="Visible assessments"
                value={String(person.visibleBeliefs.length)}
              />
              <Pressable
                accessibilityRole="button"
                onPress={() =>
                  router.push(
                    `/(tabs)/league/person/${person.personId}` as Href,
                  )
                }
                style={{
                  minHeight: tokens.touch.min,
                  justifyContent: 'center',
                }}
              >
                <Txt tone="accent">Open staff history</Txt>
              </Pressable>
            </View>
          ))}

          <WorkspacePanel
            title="Working relationships"
            detail={`${room.relationships.length}`}
          />
          {room.relationships.length === 0 ? (
            <Txt tone="dim">
              No recorded staff relationship dimensions are available.
            </Txt>
          ) : (
            room.relationships.slice(0, 20).map((relationship) => (
              <View
                key={relationship.id}
                style={{ paddingVertical: tokens.space.sm }}
              >
                <Txt style={{ fontWeight: '700' }}>
                  {partyName(relationship.partyA.entityId)} ↔{' '}
                  {partyName(relationship.partyB.entityId)}
                </Txt>
                <Txt tone="dim">
                  Trust {humanizeTeamValue(relationship.dimensions.trust)} ·
                  Respect{' '}
                  {humanizeTeamValue(
                    relationship.dimensions.professionalRespect,
                  )}{' '}
                  · Alignment{' '}
                  {humanizeTeamValue(relationship.dimensions.alignment)} ·
                  Tension {humanizeTeamValue(relationship.dimensions.tension)}
                </Txt>
              </View>
            ))
          )}
        </>
      )}

      <WorkspacePanel
        title="Staff history"
        detail={`${history?.roleEpisodes.length ?? 0} organization role episodes`}
      />
      {history === null || history.roleEpisodes.length === 0 ? (
        <Txt tone="dim">No staff role history is recorded yet.</Txt>
      ) : (
        history.roleEpisodes
          .slice()
          .reverse()
          .slice(0, 30)
          .map((role) => (
            <EvidenceRow
              key={role.id}
              label={role.personName}
              value={role.title}
              basis={`${role.startDate} → ${role.endDate ?? 'present'}`}
            />
          ))
      )}
    </Screen>
  );
}
