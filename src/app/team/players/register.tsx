import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import { AuthRequired } from '@/components/auth/auth-required';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Field } from '@/components/ui/field';
import { Notice } from '@/components/ui/notice';
import { PageHeading, SectionTitle } from '@/components/ui/page-heading';
import { ScreenShell } from '@/components/ui/screen-shell';
import { useAuth } from '@/context/auth-context';
import {
  type PlayerInput,
  type PlayerRecord,
  type PlayerStatus,
} from '@/lib/auth-data';

const POSITIONS: PlayerRecord['position'][] = [
  'Goalkeeper',
  'Defender',
  'All-rounder',
  'Attacker',
];

const STATUS_OPTIONS: { value: PlayerStatus; label: string; hint: string }[] = [
  { value: 'active', label: 'Active', hint: 'Eligible for selection' },
  { value: 'pending', label: 'Pending', hint: 'Awaiting document check' },
  { value: 'injured', label: 'Injured', hint: 'Unavailable, keep on roster' },
  { value: 'suspended', label: 'Suspended', hint: 'Serving a match ban' },
];

function ChoicePill({
  label,
  selected,
  onPress,
}: {
  label: string;
  selected?: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      className={`rounded-lg border px-3 py-2 ${
        selected ? 'border-accent bg-accent-soft' : 'border-border bg-surface'
      }`}
    >
      <Text
        className={`text-[13px] font-medium ${
          selected ? 'text-accent-text' : 'text-foreground-secondary'
        }`}
      >
        {label}
      </Text>
    </Pressable>
  );
}

export default function RegisterPlayerScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const {
    user,
    currentTeam,
    currentPlayers,
    players,
    addPlayer,
    updatePlayer,
  } = useAuth();

  const existing = players.find((player) => player.id === id);
  const editing = Boolean(id && existing);

  const [name, setName] = useState(existing?.name ?? '');
  const [jerseyNo, setJerseyNo] = useState(existing?.jerseyNo ?? '');
  const [position, setPosition] = useState<PlayerRecord['position']>(
    existing?.position ?? 'All-rounder',
  );
  const [dateOfBirth, setDateOfBirth] = useState(existing?.dateOfBirth ?? '');
  const [phone, setPhone] = useState(existing?.phone ?? '');
  const [email, setEmail] = useState(existing?.email ?? '');
  const [guardianName, setGuardianName] = useState(existing?.guardianName ?? '');
  const [guardianPhone, setGuardianPhone] = useState(existing?.guardianPhone ?? '');
  const [status, setStatus] = useState<PlayerStatus>(existing?.status ?? 'active');
  const [isCaptain, setIsCaptain] = useState(existing?.isCaptain ?? false);
  const [notes, setNotes] = useState(existing?.notes ?? '');
  const [error, setError] = useState<string | null>(null);

  if (!user) {
    return <AuthRequired title="Sign in to register players" />;
  }

  const canManage = user.role === 'team_admin';

  if (!canManage) {
    return (
      <ScreenShell tone="light" contentClassName="pb-16">
        <View className="gap-5">
          <PageHeading
            backHref="/team/players"
            backLabel="Player roster"
            title="Register player"
          />
          <Notice
            tone="warning"
            title="Team admin access required"
            message="Only a team admin can register or edit players. Coaches, players and officials can view the roster."
          />
        </View>
      </ScreenShell>
    );
  }

  if (!currentTeam) {
    return (
      <ScreenShell tone="light" contentClassName="pb-16">
        <View className="gap-5">
          <PageHeading backHref="/dashboard" backLabel="Workspace" title="Register player" />
          <Notice
            tone="warning"
            title="No team linked"
            message="Your account is not linked to a team yet. Ask the match handling committee to assign you before registering players."
          />
        </View>
      </ScreenShell>
    );
  }

  const submit = () => {
    if (!name.trim()) {
      setError('Enter the player’s full name.');
      return;
    }
    if (!jerseyNo.trim()) {
      setError('Enter a jersey number.');
      return;
    }
    const duplicate = currentPlayers.find(
      (player) => player.jerseyNo === jerseyNo.trim() && player.id !== id,
    );
    if (duplicate) {
      setError(`Jersey #${jerseyNo.trim()} is already used by ${duplicate.name}.`);
      return;
    }
    if (email.trim() && !/^\S+@\S+\.\S+$/.test(email.trim())) {
      setError('Enter a valid player email address or leave it blank.');
      return;
    }
    const payload: PlayerInput = {
      name,
      jerseyNo,
      position,
      dateOfBirth,
      phone,
      email,
      guardianName,
      guardianPhone,
      status,
      isCaptain,
      notes,
    };
    if (editing && existing) {
      updatePlayer(existing.id, payload);
    } else {
      addPlayer(currentTeam.id, payload);
    }
    router.replace('/team/players');
  };

  return (
    <ScreenShell tone="light" contentClassName="pb-16">
      <View className="gap-5">
        <PageHeading
          backHref="/team/players"
          backLabel="Player roster"
          eyebrow={`${currentTeam.name} · ${currentTeam.shortCode}`}
          title={editing ? 'Edit player' : 'Register a player'}
          subtitle={
            editing
              ? 'Update the player’s details, availability status or captaincy.'
              : 'Add a player to the team squad. Jersey numbers must be unique within the team.'
          }
        />

        {error ? <Notice tone="danger" title="Check player details" message={error} /> : null}

        <View className="flex-col gap-4 xl:flex-row xl:items-start">
          <View className="flex-1 gap-4">
            <Card className="gap-4">
              <SectionTitle
                title="Player details"
                subtitle="Required information for registration"
              />
              <View className="flex-col gap-4 md:flex-row">
                <Field
                  className="flex-1"
                  label="Full name"
                  value={name}
                  onChangeText={setName}
                  placeholder="Player full name"
                  autoCapitalize="words"
                  required
                />
                <Field
                  className="w-full md:w-[130px]"
                  label="Jersey no."
                  value={jerseyNo}
                  onChangeText={setJerseyNo}
                  placeholder="e.g. 7"
                  keyboardType="number-pad"
                  maxLength={3}
                  required
                />
              </View>
              <View className="gap-2">
                <Text className="text-[13px] font-medium text-foreground">Position</Text>
                <View className="flex-row flex-wrap gap-2">
                  {POSITIONS.map((option) => (
                    <ChoicePill
                      key={option}
                      label={option}
                      selected={position === option}
                      onPress={() => setPosition(option)}
                    />
                  ))}
                </View>
              </View>
              <Field
                label="Date of birth"
                value={dateOfBirth}
                onChangeText={setDateOfBirth}
                placeholder="YYYY-MM-DD"
                hint="Used for age-group eligibility checks."
              />
            </Card>

            <Card className="gap-4">
              <SectionTitle title="Contact & guardian" subtitle="For team communication" />
              <View className="flex-col gap-4 md:flex-row">
                <Field
                  className="flex-1"
                  label="Phone"
                  value={phone}
                  onChangeText={setPhone}
                  placeholder="+91 98220 00000"
                  keyboardType="phone-pad"
                />
                <Field
                  className="flex-1"
                  label="Email"
                  value={email}
                  onChangeText={setEmail}
                  placeholder="player@rollball.test"
                  keyboardType="email-address"
                />
              </View>
              <View className="flex-col gap-4 md:flex-row">
                <Field
                  className="flex-1"
                  label="Guardian name"
                  value={guardianName}
                  onChangeText={setGuardianName}
                  placeholder="Parent or guardian"
                  autoCapitalize="words"
                />
                <Field
                  className="flex-1"
                  label="Guardian phone"
                  value={guardianPhone}
                  onChangeText={setGuardianPhone}
                  placeholder="+91 98220 00000"
                  keyboardType="phone-pad"
                />
              </View>
            </Card>

            <Card className="gap-4">
              <SectionTitle title="Player status" subtitle="Availability & notes" />
              <View className="flex-row flex-wrap gap-2">
                {STATUS_OPTIONS.map((option) => (
                  <Pressable
                    key={option.value}
                    onPress={() => setStatus(option.value)}
                    className={`min-w-[150px] flex-1 rounded-lg border px-3 py-2.5 ${
                      status === option.value
                        ? 'border-accent bg-accent-soft'
                        : 'border-border bg-surface'
                    }`}
                  >
                    <Text
                      className={`text-[13px] font-semibold ${
                        status === option.value ? 'text-accent-text' : 'text-foreground'
                      }`}
                    >
                      {option.label}
                    </Text>
                    <Text className="text-[11px] text-foreground-muted">{option.hint}</Text>
                  </Pressable>
                ))}
              </View>
              <Pressable
                onPress={() => setIsCaptain((current) => !current)}
                className="flex-row items-center gap-3 rounded-lg border border-border bg-surface p-3"
              >
                <View
                  className={`h-5 w-5 items-center justify-center rounded border ${
                    isCaptain ? 'border-accent bg-accent' : 'border-border-strong bg-surface'
                  }`}
                >
                  {isCaptain ? <Text className="text-[11px] font-bold text-white">✓</Text> : null}
                </View>
                <View className="flex-1">
                  <Text className="text-[13px] font-medium text-foreground">
                    Designate as team captain
                  </Text>
                  <Text className="text-[11px] text-foreground-muted">
                    Only one captain can be marked per team.
                  </Text>
                </View>
              </Pressable>
              <Field
                label="Notes"
                value={notes}
                onChangeText={setNotes}
                placeholder="Injury updates, documents pending, selection notes..."
                multiline
              />
            </Card>

            <View className="flex-row flex-wrap justify-end gap-2">
              <Button label="Cancel" onPress={() => router.replace('/team/players')} />
              <Button
                label={editing ? 'Save player changes' : 'Register player'}
                variant="primary"
                onPress={submit}
              />
            </View>
          </View>

          <View className="w-full gap-4 xl:w-[320px]">
            <Card className="gap-3">
              <SectionTitle title="Registration checklist" subtitle="Before saving" />
              {[
                'Full name and unique jersey number',
                'Position on court',
                'Date of birth for age-group verification',
                'Contact number for match-day coordination',
                'Status set to active if eligible',
              ].map((item) => (
                <View key={item} className="flex-row items-start gap-2">
                  <Text className="text-xs font-bold text-accent-text">✓</Text>
                  <Text className="flex-1 text-[13px] leading-5 text-foreground-secondary">
                    {item}
                  </Text>
                </View>
              ))}
            </Card>

            <Card className="gap-2">
              <Text className="text-[13px] font-semibold text-foreground">Team context</Text>
              <Text className="text-xs text-foreground-secondary">
                Team: {currentTeam.name}
              </Text>
              <Text className="text-xs text-foreground-secondary">
                Current squad size: {currentPlayers.length} players
              </Text>
              <Text className="text-xs leading-5 text-foreground-muted">
                Players marked pending are reviewed by the committee before they are eligible for
                selection.
              </Text>
            </Card>
          </View>
        </View>
      </View>
    </ScreenShell>
  );
}
