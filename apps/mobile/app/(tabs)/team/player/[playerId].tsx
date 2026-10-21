import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { EvidenceRow } from '../../../../src/design/components/EvidenceRow';
import { Screen } from '../../../../src/design/components/Screen';
import { StatStrip } from '../../../../src/design/components/StatStrip';
import { StatusLine } from '../../../../src/design/components/StatusLine';
import { Txt } from '../../../../src/design/components/Txt';
import {
  footballDisplayName,
  roleLabel,
  rosterStatusLabel,
} from '../../../../src/design/footballLanguage';
import { tokens } from '../../../../src/design/tokens';
import { useProduct } from '../../../../src/product/ProductProvider';
import { PlayerIdentityPanel } from '../../../../src/team/PlayerIdentityPanel';
import { PlayerProfileSection } from '../../../../src/team/PlayerProfileSection';
import {
  PlayerProfileTabs,
  type PlayerProfileTab,
} from '../../../../src/team/PlayerProfileTabs';
import {
  availabilityPresentation,
  humanizeTeamValue,
} from '../../../../src/team/playerPresenter';

const money = (value: number): string =>
  new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 0,
  }).format(value);

const last = <T,>(values: readonly T[]): T | null =>
  values.length === 0 ? null : (values[values.length - 1] ?? null);

const formatHistoryDate = (value: string): string =>
  new Date(
    value.includes('T') ? value : `${value}T12:00:00`,
  ).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });

const historyEventLabel = (kind: string): string => {
  if (kind === 'contract') return 'Signed contract';
  if (kind === 'roster') return 'Joined roster';
  return humanizeTeamValue(kind);
};

export default function PlayerProfileRoute() {
  const params = useLocalSearchParams<{ playerId?: string | string[] }>();
  const product = useProduct();
  const [activeTab, setActiveTab] = useState<PlayerProfileTab>('overview');
  const playerId = Array.isArray(params.playerId)
    ? params.playerId[0]
    : params.playerId;
  const profile = playerId ? product.playerProfile(playerId, 'roster') : null;

  if (profile === null) {
    return (
      <Screen surface="personnel">
        <Pressable
          accessibilityRole="button"
          onPress={() => router.back()}
          style={{ minHeight: tokens.touch.min, justifyContent: 'center' }}
        >
          <Txt tone="accent">‹ Roster</Txt>
        </Pressable>
        <StatusLine
          tone="warning"
          label="This player is no longer available in the current roster view."
        />
      </Screen>
    );
  }

  const { snapshot } = profile;
  const name = footballDisplayName(snapshot.name);
  const role = roleLabel(snapshot.primaryRole);
  const status = snapshot.rosterStatus
    ? rosterStatusLabel(snapshot.rosterStatus)
    : humanizeTeamValue(snapshot.relationship);
  const availability = availabilityPresentation(snapshot.availability);
  const contract = profile.contractCareer.contract;
  const latestGame = profile.football.recentGames[0] ?? null;
  const latestObservation = last(profile.development.observations);
  const healthEpisode = last(profile.health?.episodes ?? []);
  const report = last(healthEpisode?.reports ?? []);
  const recommendation = last(healthEpisode?.recommendations ?? []);
  const clearance = healthEpisode?.clearance ?? null;
  const usage = profile.health?.recentUsage[0] ?? null;
  const contractFact =
    contract === null
      ? 'No current deal'
      : `Signed through ${contract.finalSeason}`;
  const staffReportCount = profile.assessments.rows.length;
  const staffDisagreementCount = profile.assessments.disagreements.length;
  const staffFileStatus =
    staffReportCount === 0
      ? 'No staff report on file'
      : `${staffReportCount} staff report${staffReportCount === 1 ? '' : 's'} on file`;
  const staffFileBasis =
    staffDisagreementCount === 0
      ? undefined
      : `${staffDisagreementCount} active disagreement${staffDisagreementCount === 1 ? '' : 's'}`;
  const medicalFileStatus =
    profile.health === null
      ? 'No medical file visible to club'
      : healthEpisode === null
        ? 'No current designation'
        : availability.label;
  const developmentWorkCount =
    profile.development.allocations.length +
    profile.development.schemeAssignments.length;
  const developmentFileStatus =
    latestObservation !== null
      ? `${humanizeTeamValue(latestObservation.dimension)} · ${humanizeTeamValue(latestObservation.signal)}`
      : developmentWorkCount > 0
        ? `${developmentWorkCount} active development item${developmentWorkCount === 1 ? '' : 's'}`
        : 'No development note on file';
  const season = profile.meta.asOf.slice(0, 4);
  const totals = profile.football.totals;
  const seasonStats =
    totals.passAttempts > 0
      ? [
          { label: 'CMP', value: String(totals.completions) },
          { label: 'ATT', value: String(totals.passAttempts) },
          { label: 'PASS YDS', value: String(totals.passingYards) },
          { label: 'G', value: String(profile.football.gamesPlayed) },
        ]
      : totals.rushAttempts > 0
        ? [
            { label: 'ATT', value: String(totals.rushAttempts) },
            { label: 'RUSH YDS', value: String(totals.rushingYards) },
            { label: 'G', value: String(profile.football.gamesPlayed) },
          ]
        : totals.targets > 0
          ? [
              { label: 'REC', value: String(totals.receptions) },
              { label: 'TGT', value: String(totals.targets) },
              { label: 'G', value: String(profile.football.gamesPlayed) },
            ]
          : totals.tackles > 0
            ? [
                { label: 'TKL', value: String(totals.tackles) },
                { label: 'G', value: String(profile.football.gamesPlayed) },
              ]
            : [
                { label: 'PLAYS', value: String(totals.plays) },
                { label: 'G', value: String(profile.football.gamesPlayed) },
              ];

  return (
    <Screen surface="personnel">
      <Pressable
        accessibilityRole="button"
        onPress={() => router.back()}
        style={{ minHeight: tokens.touch.min, justifyContent: 'center' }}
      >
        <Txt tone="accent">‹ Roster</Txt>
      </Pressable>

      <View style={{ gap: tokens.space.sm }}>
        <PlayerIdentityPanel
          personId={snapshot.playerId}
          name={name}
          role={role}
          age={snapshot.ageYears}
          rosterStatus={status}
          availability={availability.label}
          availabilityTone={availability.tone}
          contract={contractFact}
        />

        <PlayerProfileTabs active={activeTab} onChange={setActiveTab} />

        {activeTab === 'overview' && (
          <View style={{ gap: tokens.space.sm }}>
            {profile.football.gamesPlayed > 0 ? (
              <PlayerProfileSection title={`${season} Season`}>
                <StatStrip items={seasonStats} />
                {latestGame !== null && (
                  <EvidenceRow
                    label={`Last game · ${footballDisplayName(latestGame.opponentName)}`}
                    value={`${latestGame.plays} plays · ${latestGame.workloadUnits} workload`}
                    basis={latestGame.playedAt}
                  />
                )}
              </PlayerProfileSection>
            ) : (
              <StatusLine
                tone="neutral"
                label="Season stats start with Week 1."
              />
            )}

            <PlayerProfileSection title="Personnel file">
              <EvidenceRow
                label="Staff reports"
                value={staffFileStatus}
                basis={staffFileBasis}
              />
              <EvidenceRow label="Medical" value={medicalFileStatus} />
              <EvidenceRow
                label="Development"
                value={developmentFileStatus}
                basis={
                  latestObservation === null
                    ? undefined
                    : `${footballDisplayName(latestObservation.sourceName)} · ${humanizeTeamValue(latestObservation.confidence)} confidence`
                }
              />
            </PlayerProfileSection>

            {((availability.tone !== 'neutral' &&
              availability.label !== 'No designation') ||
              report !== null) && (
              <PlayerProfileSection title="Availability">
                {availability.tone !== 'neutral' &&
                  availability.label !== 'No designation' && (
                    <StatusLine
                      tone={availability.tone}
                      label={availability.label}
                    />
                  )}
                {healthEpisode !== null && report !== null && (
                  <EvidenceRow
                    label="Latest report"
                    value={report.structuralFinding ?? 'Report on file'}
                    basis={`${footballDisplayName(report.evaluatorName)} · ${report.formedAt}`}
                  />
                )}
              </PlayerProfileSection>
            )}

            {latestObservation !== null && (
              <PlayerProfileSection title="Development">
                <EvidenceRow
                  label={humanizeTeamValue(latestObservation.dimension)}
                  value={humanizeTeamValue(latestObservation.signal)}
                  basis={`${footballDisplayName(latestObservation.sourceName)} · ${humanizeTeamValue(latestObservation.confidence)} confidence`}
                />
              </PlayerProfileSection>
            )}
          </View>
        )}

        {activeTab === 'contract' && (
          <View style={{ gap: tokens.space.sm }}>
            <PlayerProfileSection title="Contract">
              {contract === null ? (
                <StatusLine
                  tone="neutral"
                  label="No current signed contract."
                />
              ) : (
                <>
                  <EvidenceRow
                    label="Term"
                    value={`${contract.yearsRemaining} year${contract.yearsRemaining === 1 ? '' : 's'} left · through ${contract.finalSeason}`}
                    basis={`Signed ${contract.signedAt}`}
                  />
                  {contract.capChargeBySeason?.map((season) => (
                    <EvidenceRow
                      key={season.season}
                      label={`${season.season} cap`}
                      value={money(season.amount)}
                    />
                  ))}
                </>
              )}
            </PlayerProfileSection>
          </View>
        )}

        {activeTab === 'reports' && (
          <View style={{ gap: tokens.space.sm }}>
            {profile.health !== null &&
            healthEpisode === null &&
            profile.assessments.rows.length === 0 &&
            profile.assessments.disagreements.length === 0 &&
            latestObservation === null &&
            profile.development.allocations.length === 0 &&
            profile.development.schemeAssignments.length === 0 ? (
              <StatusLine
                tone="neutral"
                label="No medical or staff reports on file."
              />
            ) : (
              <>
                {(profile.health === null || healthEpisode !== null) && (
                  <PlayerProfileSection title="Medical">
                    {profile.health === null ? (
                      <StatusLine
                        tone="neutral"
                        label="Medical information is not available to your club."
                      />
                    ) : (
                      <>
                        <StatusLine
                          tone={availability.tone}
                          label={availability.label}
                        />
                        <EvidenceRow
                          label="Medical report"
                          value={
                            report?.structuralFinding ??
                            (healthEpisode?.conditionKey
                              ? humanizeTeamValue(healthEpisode.conditionKey)
                              : 'Report on file')
                          }
                          basis={
                            report === null
                              ? undefined
                              : `${footballDisplayName(report.evaluatorName)} · ${humanizeTeamValue(report.confidence)} confidence · ${report.formedAt}`
                          }
                        />
                        <EvidenceRow
                          label="Recommendation"
                          value={
                            recommendation === null
                              ? 'No recommendation on file'
                              : humanizeTeamValue(recommendation.participation)
                          }
                          basis={
                            recommendation === null
                              ? undefined
                              : `${footballDisplayName(recommendation.medicalName)} · ${recommendation.issuedAt}`
                          }
                        />
                        <EvidenceRow
                          label="Clearance"
                          value={
                            clearance === null
                              ? 'Awaiting clearance'
                              : humanizeTeamValue(clearance.participation)
                          }
                          basis={clearance?.committedAt}
                        />
                        {usage !== null && (
                          <EvidenceRow
                            label="Last game workload"
                            value={`${usage.plays} plays · ${usage.workloadUnits} workload`}
                            basis={usage.playedAt}
                          />
                        )}
                      </>
                    )}
                  </PlayerProfileSection>
                )}

                {(profile.assessments.rows.length > 0 ||
                  profile.assessments.disagreements.length > 0) && (
                  <PlayerProfileSection title="Staff">
                    {profile.assessments.rows.slice(0, 8).map((assessment) => (
                      <EvidenceRow
                        key={assessment.beliefId}
                        label={`${footballDisplayName(assessment.authorName)} · ${humanizeTeamValue(assessment.topicKey)}`}
                        value={`${humanizeTeamValue(assessment.assessmentType)} · ${humanizeTeamValue(assessment.confidence)} confidence`}
                        basis={assessment.formedAt}
                      />
                    ))}
                    {profile.assessments.disagreements.map((disagreement) => {
                      const authors = profile.assessments.rows
                        .filter((row) =>
                          disagreement.beliefIds.includes(row.beliefId),
                        )
                        .map((row) => footballDisplayName(row.authorName));
                      return (
                        <StatusLine
                          key={disagreement.topicKey}
                          tone="warning"
                          label={`${authors.join(' / ')} disagree on ${humanizeTeamValue(disagreement.topicKey)}.`}
                        />
                      );
                    })}
                  </PlayerProfileSection>
                )}

                {(latestObservation !== null ||
                  profile.development.allocations.length > 0 ||
                  profile.development.schemeAssignments.length > 0) && (
                  <PlayerProfileSection title="Development">
                    {latestObservation !== null && (
                      <EvidenceRow
                        label={humanizeTeamValue(latestObservation.dimension)}
                        value={humanizeTeamValue(latestObservation.signal)}
                        basis={`${footballDisplayName(latestObservation.sourceName)} · ${latestObservation.observedAt} · ${humanizeTeamValue(latestObservation.confidence)} confidence`}
                      />
                    )}
                    {profile.development.allocations.length > 0 && (
                      <EvidenceRow
                        label="Current work"
                        value={`${profile.development.allocations.length} development allocation${profile.development.allocations.length === 1 ? '' : 's'}`}
                      />
                    )}
                    {profile.development.schemeAssignments.length > 0 && (
                      <EvidenceRow
                        label="Scheme work"
                        value={`${profile.development.schemeAssignments.length} assignment${profile.development.schemeAssignments.length === 1 ? '' : 's'}`}
                      />
                    )}
                  </PlayerProfileSection>
                )}
              </>
            )}
          </View>
        )}

        {activeTab === 'history' && (
          <View style={{ gap: tokens.space.sm }}>
            <PlayerProfileSection title="Career football">
              {profile.football.gamesPlayed === 0 ? (
                <StatusLine tone="neutral" label="No game log yet." />
              ) : (
                <>
                  <StatStrip
                    items={[
                      {
                        label: 'Games',
                        value: String(profile.football.gamesPlayed),
                      },
                      {
                        label: 'Plays',
                        value: String(profile.football.totals.plays),
                      },
                      {
                        label: 'Workload',
                        value: String(profile.football.totals.workloadUnits),
                      },
                    ]}
                  />
                  {profile.football.totals.passAttempts > 0 && (
                    <EvidenceRow
                      label="Passing"
                      value={`${profile.football.totals.completions}/${profile.football.totals.passAttempts} · ${profile.football.totals.passingYards} yds`}
                    />
                  )}
                  {profile.football.totals.rushAttempts > 0 && (
                    <EvidenceRow
                      label="Rushing"
                      value={`${profile.football.totals.rushAttempts} att · ${profile.football.totals.rushingYards} yds`}
                    />
                  )}
                  {profile.football.totals.targets > 0 && (
                    <EvidenceRow
                      label="Receiving"
                      value={`${profile.football.totals.receptions}/${profile.football.totals.targets} · rec/targets`}
                    />
                  )}
                  {profile.football.totals.tackles > 0 && (
                    <EvidenceRow
                      label="Tackles"
                      value={String(profile.football.totals.tackles)}
                    />
                  )}
                </>
              )}
            </PlayerProfileSection>

            <PlayerProfileSection title="Timeline">
              {profile.history.events.length === 0 ? (
                <StatusLine
                  tone="neutral"
                  label="No career events recorded yet."
                />
              ) : (
                profile.history.events
                  .slice(0, 12)
                  .map((event) => (
                    <EvidenceRow
                      key={`${event.kind}-${event.id}`}
                      label={historyEventLabel(event.kind)}
                      value={formatHistoryDate(event.date)}
                    />
                  ))
              )}
            </PlayerProfileSection>
          </View>
        )}
      </View>
    </Screen>
  );
}
