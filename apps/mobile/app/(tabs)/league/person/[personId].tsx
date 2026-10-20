import { router, useLocalSearchParams } from 'expo-router';
import { Pressable, View } from 'react-native';
import { Screen } from '../../../../src/design/components/Screen';
import { StatusLine } from '../../../../src/design/components/StatusLine';
import { Txt } from '../../../../src/design/components/Txt';
import { footballDisplayName } from '../../../../src/design/footballLanguage';
import { formatSimDate } from '../../../../src/design/formatters';
import { tokens } from '../../../../src/design/tokens';
import { LeagueDetailHeader } from '../../../../src/league/LeagueDetailHeader';
import {
  authorityAreaLabel,
  groupAuthorityAreas,
  primaryStaffRoleLabel,
  staffSinceLabel,
} from '../../../../src/league/leaguePresenter';
import { useProduct } from '../../../../src/product/ProductProvider';
import { humanizeTeamValue } from '../../../../src/team/playerPresenter';

function SectionTitle({ title, detail }: { title: string; detail?: string }) {
  return (
    <View
      style={{
        paddingTop: tokens.space.md,
        paddingBottom: tokens.space.xs,
        borderBottomWidth: tokens.hairlineWidth,
        borderBottomColor: tokens.color.hairline,
      }}
    >
      <Txt variant="title">{title}</Txt>
      {detail ? (
        <Txt variant="caption" tone="dim">
          {detail}
        </Txt>
      ) : null}
    </View>
  );
}

function DateRange({ start, end }: { start: string; end: string | null }) {
  return (
    <Txt variant="caption" tone="dim">
      {formatSimDate(start, 'medium')} →{' '}
      {end === null ? 'present' : formatSimDate(end, 'medium')}
    </Txt>
  );
}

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
  const previousRoles = roles.filter((role) => role.endDate !== null);
  const destinations =
    history?.careerDestinations.filter((role) => role.personId === personId) ??
    [];
  const authorityGroups = groupAuthorityAreas(person?.currentRights ?? []);

  if (person === null) {
    return (
      <Screen title="Person">
        <Pressable
          accessibilityRole="button"
          onPress={() => router.back()}
          style={{ minHeight: tokens.touch.min, justifyContent: 'center' }}
        >
          <Txt tone="accent">‹ People</Txt>
        </Pressable>
        <StatusLine tone="neutral" label="Staff profile unavailable." />
      </Screen>
    );
  }

  return (
    <Screen>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Back to People"
        onPress={() => router.back()}
        style={{ minHeight: tokens.touch.min, justifyContent: 'center' }}
      >
        <Txt tone="accent">‹ People</Txt>
      </Pressable>

      <LeagueDetailHeader
        title={footballDisplayName(person.name)}
        detail={primaryStaffRoleLabel(person.currentRoles)}
        facts={[
          { label: 'Since', value: staffSinceLabel(person.currentRoles) },
          {
            label: 'Authority areas',
            value: String(person.currentRights.length),
          },
          { label: 'Career stops', value: String(destinations.length) },
        ]}
      />

      {person.currentRoles.length > 1 ? (
        <>
          <SectionTitle title="Current roles" />
          {person.currentRoles.map((role) => (
            <View
              key={role.id}
              style={{
                paddingVertical: tokens.space.sm,
                borderBottomWidth: tokens.hairlineWidth,
                borderBottomColor: tokens.color.hairline,
                gap: 3,
              }}
            >
              <Txt variant="bodyStrong">{footballDisplayName(role.title)}</Txt>
              {humanizeTeamValue(role.role) !==
              footballDisplayName(role.title) ? (
                <Txt variant="caption" tone="dim">
                  {humanizeTeamValue(role.role)}
                </Txt>
              ) : null}
              <DateRange start={role.startDate} end={role.endDate} />
            </View>
          ))}
        </>
      ) : person.currentRoles.length === 0 ? (
        <StatusLine tone="neutral" label="No current role is recorded." />
      ) : null}

      <SectionTitle title="Decision authority" />
      {authorityGroups.length === 0 ? (
        <Txt tone="dim">No delegated authority is currently recorded.</Txt>
      ) : (
        authorityGroups.map((group) => (
          <View
            key={group.categories.join('|')}
            style={{
              paddingVertical: tokens.space.sm,
              borderBottomWidth: tokens.hairlineWidth,
              borderBottomColor: tokens.color.hairline,
              gap: tokens.space.xs,
            }}
          >
            <Txt variant="bodyStrong">{group.summary}</Txt>
            <Txt variant="caption" tone="dim">
              {authorityAreaLabel(group.categories)}
            </Txt>
          </View>
        ))
      )}

      {previousRoles.length > 0 ? (
        <>
          <SectionTitle
            title="Career history"
            detail={`${previousRoles.length} previous role${previousRoles.length === 1 ? '' : 's'}`}
          />
          {previousRoles
            .slice()
            .reverse()
            .map((role) => (
              <View
                key={role.id}
                style={{
                  paddingVertical: tokens.space.sm,
                  borderBottomWidth: tokens.hairlineWidth,
                  borderBottomColor: tokens.color.hairline,
                  gap: 3,
                }}
              >
                <View
                  style={{
                    flexDirection: 'row',
                    justifyContent: 'space-between',
                    gap: tokens.space.sm,
                  }}
                >
                  <Txt variant="bodyStrong">
                    {footballDisplayName(role.title)}
                  </Txt>
                  <Txt tone="dim">
                    {footballDisplayName(role.organizationName)}
                  </Txt>
                </View>
                <DateRange start={role.startDate} end={role.endDate} />
              </View>
            ))}
        </>
      ) : null}

      {destinations.length > 0 ? (
        <>
          <SectionTitle title="Later destinations" />
          {destinations.map((role) => (
            <View
              key={role.id}
              style={{
                paddingVertical: tokens.space.sm,
                borderBottomWidth: tokens.hairlineWidth,
                borderBottomColor: tokens.color.hairline,
                gap: 3,
              }}
            >
              <Txt variant="bodyStrong">
                {footballDisplayName(role.organizationName)}
              </Txt>
              <Txt tone="dim">{footballDisplayName(role.title)}</Txt>
              <DateRange start={role.startDate} end={role.endDate} />
            </View>
          ))}
        </>
      ) : null}
    </Screen>
  );
}
