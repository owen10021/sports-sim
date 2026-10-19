import { router, useLocalSearchParams } from 'expo-router';
import { Pressable } from 'react-native';
import { EvidenceRow } from '../../../../src/design/components/EvidenceRow';
import { Screen } from '../../../../src/design/components/Screen';
import { SectionHeader } from '../../../../src/design/components/SectionHeader';
import { StatusLine } from '../../../../src/design/components/StatusLine';
import { Txt } from '../../../../src/design/components/Txt';
import { tokens } from '../../../../src/design/tokens';
import { useProduct } from '../../../../src/product/ProductProvider';
import { humanizeTeamValue } from '../../../../src/team/playerPresenter';

export default function LeaguePersonRoute() {
  const params = useLocalSearchParams<{ personId?: string | string[] }>();
  const product = useProduct();
  const personId = Array.isArray(params.personId)
    ? params.personId[0]
    : params.personId;
  const room = product.staffRoom();
  const history = product.staffHistory();
  const person =
    room?.people.find((item) => item.personId === personId) ?? null;
  const roles =
    history?.roleEpisodes.filter((role) => role.personId === personId) ?? [];
  const destinations =
    history?.careerDestinations.filter((role) => role.personId === personId) ??
    [];

  if (person === null) {
    return (
      <Screen title="Person" subtitle="Profile unavailable">
        <Pressable
          accessibilityRole="button"
          onPress={() => router.back()}
          style={{ minHeight: tokens.touch.min, justifyContent: 'center' }}
        >
          <Txt tone="accent">‹ Back to People</Txt>
        </Pressable>
        <StatusLine
          tone="neutral"
          label="This person is unavailable through the organization’s legitimate staff view. Rival-private people are not exposed."
        />
      </Screen>
    );
  }

  return (
    <Screen title={person.name} subtitle="Organization staff history">
      <Pressable
        accessibilityRole="button"
        onPress={() => router.back()}
        style={{ minHeight: tokens.touch.min, justifyContent: 'center' }}
      >
        <Txt tone="accent">‹ Back</Txt>
      </Pressable>
      <SectionHeader title="Current responsibility" />
      {person.currentRoles.map((role) => (
        <EvidenceRow
          key={role.id}
          label={role.title}
          value={humanizeTeamValue(role.role)}
          basis={`${role.startDate} → ${role.endDate ?? 'present'}`}
        />
      ))}
      <SectionHeader title="Current authority" />
      {person.currentRights.length === 0 ? (
        <Txt tone="dim">
          No delegated decision rights are currently recorded.
        </Txt>
      ) : (
        person.currentRights.map((item) => (
          <EvidenceRow
            key={item.category}
            label={humanizeTeamValue(item.category)}
            value={item.rights.map(humanizeTeamValue).join(' · ')}
          />
        ))
      )}
      <SectionHeader
        title="Role chronology"
        detail={`${roles.length} organization episodes`}
      />
      {roles
        .slice()
        .reverse()
        .map((role) => (
          <EvidenceRow
            key={role.id}
            label={role.title}
            value={role.organizationName}
            basis={`${role.startDate} → ${role.endDate ?? 'present'}`}
          />
        ))}
      {destinations.length > 0 && (
        <>
          <SectionHeader title="Later destinations" />
          {destinations.map((role) => (
            <EvidenceRow
              key={role.id}
              label={role.organizationName}
              value={role.title}
              basis={`${role.startDate} → ${role.endDate ?? 'present'}`}
            />
          ))}
        </>
      )}
    </Screen>
  );
}
