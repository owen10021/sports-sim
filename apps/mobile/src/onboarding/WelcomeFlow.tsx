import { Redirect, type Href } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useReduceMotion } from '../accessibility/useReduceMotion';
import { ChoiceRow } from '../design/components/ChoiceRow';
import { DecisionRow } from '../design/components/DecisionRow';
import { ProductNotice } from '../design/components/ProductNotice';
import { Screen } from '../design/components/Screen';
import { SectionHeader } from '../design/components/SectionHeader';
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
  ADVANCED_SETUP,
  DEFAULT_GUIDANCE_MODE,
  GUIDANCE_OPTIONS,
  motionChoiceFor,
  motionOverrideFor,
  onboardingStep,
  stingPlan,
  syntheticNotice,
  type MotionChoice,
  type OnboardingSession,
} from './onboardingModel';

const DIFFERENT: readonly { title: string; detail: string }[] = [
  {
    title: 'You decide. The league plays out.',
    detail:
      'You are the general manager. Time moves only when you say so, and closing the app never advances the league.',
  },
  {
    title: 'One simulation',
    detail:
      'Fast Sim, Condensed and Full GameCast show the same game. How much you watch never changes the result.',
  },
  {
    title: 'You know what a real GM would know',
    detail:
      'Hidden information stays hidden until your organization legitimately learns it, and estimates are labelled as estimates.',
  },
  {
    title: 'Help when you want it',
    detail:
      'The GM Academy explains what things mean, why they matter and how they were determined.',
  },
];

const FIRST_SESSION: OnboardingSession = {
  stingFinished: false,
  welcomeSeen: false,
  guidanceChosen: false,
};

/**
 * The launch gate. It plays the studio sting, walks a new player through the welcome,
 * guidance and club choices, and then hands over to the real Command Center (`home`).
 * A returning player sees the sting briefly and goes straight in.
 *
 * The only thing it ever asks the product to do is `startCareer`, which records the
 * player's presentation choices and creates the career. It submits no football command.
 */
export function WelcomeFlow({ home }: { home: Href }) {
  const product = useProduct();
  const insets = useSafeAreaInsets();
  const reduceMotion = useReduceMotion();
  const { setup, preferences } = product;

  const [session, setSession] = useState<OnboardingSession>(FIRST_SESSION);
  const [page, setPage] = useState<0 | 1>(0);
  const [guidanceChoice, setGuidanceChoice] = useState<GuidanceMode | null>(
    null,
  );
  const [franchiseChoice, setFranchiseChoice] = useState<string | null>(null);
  const [gameCastChoice, setGameCastChoice] = useState<GameCastMode | null>(
    null,
  );
  const [motionChoice, setMotionChoice] = useState<MotionChoice | null>(null);
  const [advancedOpen, setAdvancedOpen] = useState(false);

  // First launch is decided once, when storage has opened, and then held.
  const loaded = setup.phase !== 'loading';
  const [firstLaunch, setFirstLaunch] = useState<boolean | null>(null);
  if (loaded && firstLaunch === null) setFirstLaunch(preferences === null);
  const plan = useMemo(
    () =>
      firstLaunch === null ? null : stingPlan({ firstLaunch, reduceMotion }),
    [firstLaunch, reduceMotion],
  );

  const step = onboardingStep({ setup, preferences, session });

  if (step === 'first_day' || step === 'complete')
    return <Redirect href={home} />;

  if (step === 'islaria')
    return (
      <IslariaSting
        plan={plan}
        onFinish={() => setSession((s) => ({ ...s, stingFinished: true }))}
      />
    );

  const footer = (action: {
    label: string;
    onPress: () => void;
    busy?: boolean;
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

  if (step === 'welcome') {
    if (page === 0)
      return (
        <Screen
          title="Sport Sim"
          subtitle="Run a professional football organization."
          footer={footer({ label: 'Get started', onPress: () => setPage(1) })}
        >
          <View style={{ marginTop: tokens.space.lg, gap: tokens.space.sm }}>
            <Txt variant="body">
              You are the general manager. You build the roster, manage the
              money and answer to the owner, and a whole league plays out around
              you.
            </Txt>
          </View>
        </Screen>
      );
    return (
      <Screen
        title="Why this game is different"
        footer={footer({
          label: 'Choose how much help you want',
          onPress: () => setSession((s) => ({ ...s, welcomeSeen: true })),
        })}
      >
        <View style={{ marginTop: tokens.space.sm }}>
          {DIFFERENT.map((item) => (
            <DecisionRow
              key={item.title}
              title={item.title}
              detail={item.detail}
              tone="accent"
            />
          ))}
        </View>
      </Screen>
    );
  }

  const guidance =
    guidanceChoice ?? preferences?.guidanceMode ?? DEFAULT_GUIDANCE_MODE;

  if (step === 'guidance')
    return (
      <Screen
        title="How much help do you want?"
        subtitle="This changes the teaching only. The game plays the same either way, and you can change it later."
        footer={footer({
          label: 'Continue',
          onPress: () => setSession((s) => ({ ...s, guidanceChosen: true })),
        })}
      >
        <View
          accessibilityRole="radiogroup"
          style={{ marginTop: tokens.space.md }}
        >
          {GUIDANCE_OPTIONS.map((option) => (
            <ChoiceRow
              key={option.mode}
              title={option.title}
              detail={option.summary}
              badge={option.recommended ? 'Recommended' : undefined}
              selected={guidance === option.mode}
              onPress={() => setGuidanceChoice(option.mode)}
            />
          ))}
        </View>
      </Screen>
    );

  // step === 'franchise'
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
      (f) => f.organizationId === selectedId,
    ) ?? PACKAGE_F_PLAYABLE_FRANCHISES[0];
  const gameCast = gameCastChoice ?? preferences?.gameCastMode ?? 'condensed';
  const motion =
    motionChoice ?? motionChoiceFor(preferences?.reduceMotionOverride ?? null);
  const synthetic = syntheticNotice(__DEV__);

  if (franchise === undefined)
    return (
      <Screen title="Choose your club">
        <View style={{ marginTop: tokens.space.md }}>
          <ProductNotice
            tone="danger"
            title="No clubs are available"
            message="This build has no playable clubs. Reinstall the app or contact support."
          />
        </View>
      </Screen>
    );

  return (
    <Screen
      title="Choose your club"
      subtitle="You will be its general manager."
      footer={footer({
        label: `Start with ${franchise.displayName}`,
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
      {synthetic !== null && (
        <View style={{ marginTop: tokens.space.md }}>
          <ProductNotice
            tone="info"
            title="Development build"
            message={synthetic}
          />
        </View>
      )}
      <SectionHeader title="Clubs" />
      <View accessibilityRole="radiogroup">
        {PACKAGE_F_PLAYABLE_FRANCHISES.map((option) => (
          <ChoiceRow
            key={option.organizationId}
            title={option.displayName}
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
          {advancedOpen ? '▾ Advanced setup' : '▸ Advanced setup'}
        </Txt>
      </Pressable>
      {advancedOpen &&
        ADVANCED_SETUP.map((section) => (
          <View key={section.id}>
            <SectionHeader title={section.title} />
            <Txt variant="footnote" tone="dim">
              {section.description}
            </Txt>
            <View accessibilityRole="radiogroup">
              {section.id === 'gameCastMode'
                ? section.options.map((option) => (
                    <ChoiceRow
                      key={option.value}
                      title={option.label}
                      selected={gameCast === option.value}
                      onPress={() => setGameCastChoice(option.value)}
                    />
                  ))
                : section.options.map((option) => (
                    <ChoiceRow
                      key={option.value}
                      title={option.label}
                      selected={motion === option.value}
                      onPress={() => setMotionChoice(option.value)}
                    />
                  ))}
            </View>
          </View>
        ))}
    </Screen>
  );
}
