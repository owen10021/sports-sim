import {
  moneyAmount,
  type PackageFContractOfferRules,
  type RoleCommitment,
  type RosterStatus,
} from '@sport-sim/sim-core';
import { useState } from 'react';
import { Pressable, TextInput, View } from 'react-native';
import { Txt } from '../design/components/Txt';
import { tokens } from '../design/tokens';
import type { ProductContractOfferDraft } from '../product/ProductSession';

const ROLES: readonly RoleCommitment[] = [
  'starter',
  'rotation',
  'depth',
  'developmental',
];

const asInt = (value: string, fallback: number): number => {
  const parsed = Number(value.replace(/[^0-9]/g, ''));
  return Number.isSafeInteger(parsed) ? parsed : fallback;
};

export function ContractOfferEditor({
  playerId,
  rules,
  targetRosterStatus,
  disabled,
  onSubmit,
}: {
  playerId: string;
  rules: PackageFContractOfferRules;
  targetRosterStatus: RosterStatus;
  disabled: boolean;
  onSubmit: (draft: ProductContractOfferDraft) => void;
}) {
  const [years, setYears] = useState(String(rules.minYears));
  const [base, setBase] = useState(String(rules.minimumBaseSalary));
  const [signingBonus, setSigningBonus] = useState('0');
  const [rosterBonus, setRosterBonus] = useState('0');
  const [guaranteedBase, setGuaranteedBase] = useState('0');
  const [priority, setPriority] = useState('100');
  const [fallbackGroup, setFallbackGroup] = useState('');
  const [role, setRole] = useState<RoleCommitment>('depth');

  const yearCount = Math.max(
    rules.minYears,
    Math.min(rules.maxYears, asInt(years, rules.minYears)),
  );
  const baseAmount = Math.max(
    rules.minimumBaseSalary,
    asInt(base, rules.minimumBaseSalary),
  );
  const guaranteed = Math.min(baseAmount, asInt(guaranteedBase, 0));
  const submit = () => {
    const contractYears = Array.from({ length: yearCount }, (_, index) => ({
      season: rules.currentSeason + index,
      baseSalary: moneyAmount(baseAmount),
      rosterBonus: moneyAmount(asInt(rosterBonus, 0)),
      guaranteedBase: moneyAmount(guaranteed),
    }));
    onSubmit({
      playerId,
      terms: {
        startSeason: rules.currentSeason,
        signingBonus: moneyAmount(asInt(signingBonus, 0)),
        years: contractYears,
      },
      roleCommitment: role,
      targetRosterStatus,
      priority: Math.max(0, Math.min(1000, asInt(priority, 100))),
      contingencyGroupId:
        fallbackGroup.trim() === '' ? null : fallbackGroup.trim(),
    });
  };

  const field = (
    label: string,
    value: string,
    setValue: (value: string) => void,
  ) => (
    <View style={{ gap: tokens.space.xs }}>
      <Txt variant="caption" tone="dim">
        {label}
      </Txt>
      <TextInput
        accessibilityLabel={label}
        value={value}
        onChangeText={setValue}
        keyboardType="number-pad"
        style={{
          minHeight: tokens.touch.min,
          borderBottomWidth: tokens.hairlineWidth,
          borderBottomColor: tokens.color.hairline,
          color: tokens.color.text,
          fontSize: 16,
        }}
      />
    </View>
  );

  return (
    <View style={{ gap: tokens.space.sm }}>
      <Txt tone="dim">
        League minimum {rules.minimumBaseSalary}; legal length {rules.minYears}-
        {rules.maxYears} years.
      </Txt>
      {field('Years', years, setYears)}
      {field('Base salary per year', base, setBase)}
      {field('Signing bonus', signingBonus, setSigningBonus)}
      {field('Roster bonus per year', rosterBonus, setRosterBonus)}
      {field('Guaranteed base per year', guaranteedBase, setGuaranteedBase)}
      {field('Priority (0-1000)', priority, setPriority)}
      <View style={{ gap: tokens.space.xs }}>
        <Txt variant="caption" tone="dim">
          Role commitment
        </Txt>
        <Pressable
          accessibilityRole="button"
          onPress={() =>
            setRole(ROLES[(ROLES.indexOf(role) + 1) % ROLES.length]!)
          }
          style={{ minHeight: tokens.touch.min, justifyContent: 'center' }}
        >
          <Txt tone="accent">{role} - tap to change</Txt>
        </Pressable>
      </View>
      <View style={{ gap: tokens.space.xs }}>
        <Txt variant="caption" tone="dim">
          Fallback group (optional)
        </Txt>
        <TextInput
          accessibilityLabel="Fallback group"
          value={fallbackGroup}
          onChangeText={setFallbackGroup}
          autoCapitalize="none"
          style={{
            minHeight: tokens.touch.min,
            borderBottomWidth: tokens.hairlineWidth,
            borderBottomColor: tokens.color.hairline,
            color: tokens.color.text,
            fontSize: 16,
          }}
        />
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ disabled }}
        disabled={disabled}
        onPress={submit}
        style={({ pressed }) => ({
          minHeight: tokens.touch.min,
          justifyContent: 'center',
          opacity: disabled ? 0.45 : pressed ? 0.7 : 1,
        })}
      >
        <Txt tone="accent">Submit contract offer</Txt>
      </Pressable>
    </View>
  );
}
