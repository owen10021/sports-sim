import { Redirect, type Href } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useReduceMotion } from '../accessibility/useReduceMotion';
import { ProductNotice } from '../design/components/ProductNotice';
import { Screen } from '../design/components/Screen';
import { StickyActionBar } from '../design/components/StickyActionBar';
import { Txt } from '../design/components/Txt';
import { tokens } from '../design/tokens';
import {
  findPlayableFranchise,
  type GameCastMode,
  type GuidanceMode,
} from '../preferences/productPreferences';
import { PACKAGE_F_PLAYABLE_FRANCHISES } from '../product/productCareerConfig';
import { useProduct } from '../product/ProductProvider';
import { IslariaSting } from './IslariaSting';
import {
  FranchiseChoiceCard,
  GuidanceSegment,
  SetupSegment,
} from './SetupControls';
import {
  ADVANCED_SETUP,
  DEFAULT_GUIDANCE_MODE,
  GUIDANCE_OPTIONS,
  motionChoiceFor,
  motionOverrideFor,
  onboardingStep,
  stingPlan,
  type MotionChoice,
  type OnboardingSession,
} from './onboardingModel';

const FIRST_SESSION: OnboardingSession = {
  stingFinished: false,
  welcomeSeen: false,
  guidanceChosen: false,
};

/** Fast first launch: studio sting, role, guidance, club, then Today. */
export function WelcomeFlow({ home }: { home: Href }) {
  const product = useProduct();
  const insets = useSafeAreaInsets();
  const reduceMotion = useReduceMotion();
  const { setup, preferences } = product;

  const [session, setSession] = useState<OnboardingSession>(FIRST_SESSION);
  const [guidanceChoice, setGuidanceChoice] = useState<GuidanceMode | null>(
    null,
  );
  const [franchiseChoice, setFranchiseChoice] = useState<string | null>(null);
  const [gameCastChoice, setGameCastChoice] = useState<GameCastMode | null>(
    null,
  );
  const [motionChoice, setMotionChoice] = useState<MotionChoice | null>(null);
  const [advancedOpen, setAdvancedOpen] = useState(false);

  const loaded = setup.phase !== 'loading';
  const [firstLaunch, setFirstLaunch] = useState<boolean | null>(null);
  if (loaded && firstLaunch === null) setFirstLaunch(preferences === null);
  const plan = useMemo(
    () =>
      firstLaunch === null ? null : stingPlan({ firstLaunch, reduceMotion }),
    [firstLaunch, reduceMotion],
  );

  const step = onboardingStep({ setup, preferences, session });
  if (step === 'complete') return <Redirect href={home} />;

  if (step === 'islaria')
    return (
      <IslariaSting
        plan={plan}
        onFinish={() =>
          setSession((current) => ({ ...current, stingFinished: true }))
        }
      />
    );

  const footer = (action: {
    readonly label: string;
    readonly onPress: () => void;
    readonly busy?: boolean;
  }) => (
    <View
      style={{
        backgroundColor: tokens.color.base,
        paddingBottom: insets.bottom,
      }}
    >
      <StickyActionBar {...action} />
    </View>
  );

  if (step === 'welcome')
    return (
      <Screen
        title="Take the job"
        subtitle="You run the football operation."
        footer={footer({
          label: 'Set up my office',
          onPress: () =>
            setSession((current) => ({ ...current, welcomeSeen: true })),
        })}
      >
        <View
          style={{
            marginTop: tokens.space.lg,
            borderRadius: 14,
            overflow: 'hidden',
            borderWidth: tokens.hairlineWidth,
            borderColor: tokens.color.hairline,
            backgroundColor: tokens.color.raised,
          }}
        >
          <View style={{ height: 5, backgroundColor: tokens.color.accent }} />
          <View style={{ padding: tokens.space.lg, gap: tokens.space.md }}>
            <Txt variant="overline" tone="dim">
              GENERAL MANAGER
            </Txt>
            <Txt variant="headline">Build the team. Own the decisions.</Txt>
            <Txt tone="dim">
              Roster. Contracts. Staff. Scouting. Sundays. The league moves when
              you do.
            </Txt>
          </View>
        </View>
      </Screen>
    );

  const guidance =
    guidanceChoice ?? preferences?.guidanceMode ?? DEFAULT_GUIDANCE_MODE;

  if (step === 'guidance')
    return (
      <Screen
        title="How much help?"
        subtitle="Same game. Different amount of teaching."
        footer={footer({
          label: 'Choose a club',
          onPress: () =>
            setSession((current) => ({ ...current, guidanceChosen: true })),
        })}
      >
        <View style={{ marginTop: tokens.space.lg, gap: tokens.space.sm }}>
          <Txt variant="overline" tone="dim">
            COACHING LEVEL
          </Txt>
          <GuidanceSegment
            options={GUIDANCE_OPTIONS}
            value={guidance}
            onChange={setGuidanceChoice}
          />
        </View>
      </Screen>
    );

  const resumed =
    preferences === null
      ? undefined
      : findPlayableFranchise(
          preferences.organizationId,
          preferences.gmPersonId,
        );
  const selectedId =
    franchiseChoice ??
    resumed?.organizationId ??
    PACKAGE_F_PLAYABLE_FRANCHISES[0]?.organizationId;
  const franchise =
    PACKAGE_F_PLAYABLE_FRANCHISES.find(
      (option) => option.organizationId === selectedId,
    ) ?? PACKAGE_F_PLAYABLE_FRANCHISES[0];
  const gameCast = gameCastChoice ?? preferences?.gameCastMode ?? 'condensed';
  const motion =
    motionChoice ?? motionChoiceFor(preferences?.reduceMotionOverride ?? null);

  if (franchise === undefined)
    return (
      <Screen title="Pick a club">
        <View style={{ marginTop: tokens.space.md }}>
          <ProductNotice
            tone="danger"
            title="No clubs are available"
            message="This build has no playable clubs."
          />
        </View>
      </Screen>
    );

  const gameCastSetup = ADVANCED_SETUP.find(
    (section) => section.id === 'gameCastMode',
  );
  const motionSetup = ADVANCED_SETUP.find((section) => section.id === 'motion');

  return (
    <Screen
      title="Choose your club"
      subtitle="This is your job."
      footer={footer({
        label: `Take over ${franchise.displayName}`,
        busy: product.busy,
        onPress: () =>
          void product.startCareer(franchise, guidance, {
            gameCastMode: gameCast,
            reduceMotionOverride: motionOverrideFor(motion),
          }),
      })}
    >
      {product.error !== null && (
        <View style={{ marginTop: tokens.space.md }}>
          <ProductNotice
            tone="danger"
            title={product.error.message}
            actionLabel="Dismiss"
            onAction={product.clearError}
          />
        </View>
      )}

      <View
        accessibilityRole="radiogroup"
        style={{ marginTop: tokens.space.md, gap: tokens.space.sm }}
      >
        {PACKAGE_F_PLAYABLE_FRANCHISES.map((option) => (
          <FranchiseChoiceCard
            key={option.organizationId}
            franchise={option}
            selected={option.organizationId === franchise.organizationId}
            disabled={product.busy}
            onPress={() => setFranchiseChoice(option.organizationId)}
          />
        ))}
      </View>

      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: advancedOpen }}
        onPress={() => setAdvancedOpen((open) => !open)}
        style={{
          minHeight: tokens.touch.min,
          justifyContent: 'center',
          marginTop: tokens.space.md,
        }}
      >
        <Txt variant="bodyStrong" tone="accent">
          {advancedOpen ? 'Hide options' : 'More options'}
        </Txt>
      </Pressable>

      {advancedOpen && (
        <View style={{ gap: tokens.space.lg }}>
          {gameCastSetup?.id === 'gameCastMode' && (
            <View style={{ gap: tokens.space.xs }}>
              <Txt variant="overline" tone="dim">
                GAME PRESENTATION
              </Txt>
              <SetupSegment
                options={gameCastSetup.options}
                value={gameCast}
                onChange={setGameCastChoice}
              />
              <Txt variant="caption" tone="dim">
                {gameCastSetup.description}
              </Txt>
            </View>
          )}
          {motionSetup?.id === 'motion' && (
            <View style={{ gap: tokens.space.xs }}>
              <Txt variant="overline" tone="dim">
                MOTION
              </Txt>
              <SetupSegment
                options={motionSetup.options}
                value={motion}
                onChange={setMotionChoice}
              />
              <Txt variant="caption" tone="dim">
                {motionSetup.description}
              </Txt>
            </View>
          )}
        </View>
      )}
    </Screen>
  );
}
