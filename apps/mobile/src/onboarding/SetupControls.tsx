import { Pressable, View } from 'react-native';
import { Txt } from '../design/components/Txt';
import { deriveTeamTheme } from '../design/teamTheme';
import { tokens } from '../design/tokens';
import type { GuidanceMode } from '../preferences/productPreferences';
import type { PlayableFranchise } from '../product/productCareerConfig';
import type { GuidanceOption, SetupChoice } from './onboardingModel';

export function FranchiseChoiceCard({
  franchise,
  selected,
  disabled,
  onPress,
}: {
  readonly franchise: PlayableFranchise;
  readonly selected: boolean;
  readonly disabled?: boolean;
  readonly onPress: () => void;
}) {
  const theme = deriveTeamTheme(franchise.colors);
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ selected, disabled: disabled ?? false }}
      accessibilityLabel={`${franchise.displayName}. ${selected ? 'Selected.' : ''} General Manager job.`}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => ({
        minHeight: selected ? 128 : 102,
        borderRadius: 14,
        overflow: 'hidden',
        borderWidth: selected ? 2 : tokens.hairlineWidth,
        borderColor: selected ? theme.accent : tokens.color.hairline,
        backgroundColor: tokens.color.raised,
        opacity: disabled ? 0.55 : pressed ? 0.72 : 1,
      })}
    >
      <View
        style={{
          height: 4,
          backgroundColor: selected ? theme.accent : tokens.color.hairline,
        }}
      />
      <View
        style={{
          padding: tokens.space.sm,
          flexDirection: 'row',
          alignItems: 'center',
          gap: tokens.space.sm,
        }}
      >
        <View
          style={{
            width: selected ? 64 : 54,
            height: selected ? 64 : 54,
            borderRadius: 11,
            backgroundColor: theme.accent,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Txt variant="bodyStrong" style={{ color: theme.onAccent }}>
            {franchise.abbreviation}
          </Txt>
        </View>
        <View style={{ flex: 1, gap: 4 }}>
          <Txt variant={selected ? 'headline' : 'title'}>
            {franchise.displayName}
          </Txt>
          <Txt variant="footnote" tone="dim">
            General Manager
          </Txt>
          {selected && (
            <View
              style={{
                alignSelf: 'flex-start',
                borderRadius: 6,
                backgroundColor: theme.accent,
                paddingHorizontal: 8,
                paddingVertical: 3,
              }}
            >
              <Txt variant="caption" style={{ color: theme.onAccent }}>
                SELECTED
              </Txt>
            </View>
          )}
        </View>
        <Txt variant="headline" tone={selected ? 'accent' : 'dim'}>
          ›
        </Txt>
      </View>
    </Pressable>
  );
}

export function GuidanceSegment({
  options,
  value,
  onChange,
}: {
  readonly options: readonly GuidanceOption[];
  readonly value: GuidanceMode;
  readonly onChange: (value: GuidanceMode) => void;
}) {
  const selected =
    options.find((option) => option.mode === value) ?? options[0];
  return (
    <View style={{ gap: tokens.space.sm }}>
      <View
        accessibilityRole="radiogroup"
        style={{ flexDirection: 'row', gap: tokens.space.xs }}
      >
        {options.map((option) => {
          const active = option.mode === value;
          const label =
            option.mode === 'guided'
              ? 'Guided'
              : option.mode === 'light'
                ? 'Light'
                : 'Veteran';
          return (
            <Pressable
              key={option.mode}
              accessibilityRole="radio"
              accessibilityState={{ selected: active }}
              accessibilityLabel={`${option.title}. ${option.summary}`}
              onPress={() => onChange(option.mode)}
              style={({ pressed }) => ({
                minHeight: 42,
                flex: 1,
                alignItems: 'center',
                justifyContent: 'center',
                borderRadius: 9,
                borderWidth: tokens.hairlineWidth,
                borderColor: active
                  ? tokens.color.accent
                  : tokens.color.hairline,
                backgroundColor: active
                  ? tokens.color.accent
                  : tokens.color.raised,
                opacity: pressed ? 0.72 : 1,
              })}
            >
              <Txt
                variant="footnote"
                style={active ? { color: tokens.color.onAccent } : undefined}
              >
                {label}
              </Txt>
            </Pressable>
          );
        })}
      </View>
      {selected && (
        <Txt variant="footnote" tone="dim">
          {selected.summary}
        </Txt>
      )}
    </View>
  );
}

export function SetupSegment<V extends string>({
  options,
  value,
  onChange,
}: {
  readonly options: readonly SetupChoice<V>[];
  readonly value: V;
  readonly onChange: (value: V) => void;
}) {
  return (
    <View
      accessibilityRole="radiogroup"
      style={{ flexDirection: 'row', flexWrap: 'wrap', gap: tokens.space.xs }}
    >
      {options.map((option) => {
        const active = option.value === value;
        return (
          <Pressable
            key={option.value}
            accessibilityRole="radio"
            accessibilityState={{ selected: active }}
            onPress={() => onChange(option.value)}
            style={({ pressed }) => ({
              minHeight: 40,
              minWidth: 96,
              flexGrow: 1,
              paddingHorizontal: tokens.space.sm,
              alignItems: 'center',
              justifyContent: 'center',
              borderRadius: 8,
              borderWidth: tokens.hairlineWidth,
              borderColor: active ? tokens.color.accent : tokens.color.hairline,
              backgroundColor: active
                ? tokens.color.accent
                : tokens.color.raised,
              opacity: pressed ? 0.72 : 1,
            })}
          >
            <Txt
              variant="footnote"
              style={active ? { color: tokens.color.onAccent } : undefined}
            >
              {option.label}
            </Txt>
          </Pressable>
        );
      })}
    </View>
  );
}
