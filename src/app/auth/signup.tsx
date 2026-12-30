import { Link, router } from 'expo-router';
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import { AuthLayout } from '@/components/auth/auth-layout';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { Notice } from '@/components/ui/notice';
import { useAuth } from '@/context/auth-context';

const AGE_GROUPS = [
  'Senior (Above 17)',
  'Junior (Under 17)',
  'Sub-Junior (Under 14)',
  'Mini (Under 11)',
];

const STEPS = [
  { no: '1', label: 'Account' },
  { no: '2', label: 'Team information' },
  { no: '3', label: 'Review' },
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

function ReviewRow({ label, value }: { label: string; value: string }) {
  return (
    <View className="flex-row items-start justify-between gap-4 border-b border-border py-2.5 last:border-b-0">
      <Text className="text-[13px] text-foreground-muted">{label}</Text>
      <Text className="max-w-[62%] text-right text-[13px] font-medium text-foreground">
        {value}
      </Text>
    </View>
  );
}

export default function SignupScreen() {
  const { signupTeamAdmin } = useAuth();
  const [step, setStep] = useState(1);
  const [error, setError] = useState<string | null>(null);
  const [agreed, setAgreed] = useState(false);

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  const [teamName, setTeamName] = useState('');
  const [shortCode, setShortCode] = useState('');
  const [city, setCity] = useState('');
  const [stateName, setStateName] = useState('');
  const [homeVenue, setHomeVenue] = useState('');
  const [category, setCategory] = useState<'Men' | 'Women'>('Men');
  const [ageGroup, setAgeGroup] = useState(AGE_GROUPS[0]);

  const validateStepOne = () => {
    if (!name.trim()) return 'Enter the team admin’s full name.';
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) return 'Enter a valid email address.';
    if (phone.trim().length < 8) return 'Enter a contact phone number.';
    if (password.length < 6) return 'Password must be at least 6 characters.';
    if (password !== confirmPassword) return 'Passwords do not match.';
    return null;
  };

  const validateStepTwo = () => {
    if (!teamName.trim()) return 'Enter the registered team name.';
    if (shortCode.trim().length < 2) return 'Enter a team short code (for example MRA).';
    if (!city.trim() || !stateName.trim()) return 'Enter the team’s city and state.';
    if (!homeVenue.trim()) return 'Enter the home venue or practice ground.';
    return null;
  };

  const next = () => {
    const message = step === 1 ? validateStepOne() : validateStepTwo();
    if (message) {
      setError(message);
      return;
    }
    setError(null);
    setStep((current) => Math.min(3, current + 1));
  };

  const back = () => {
    setError(null);
    if (step === 1) {
      router.back();
      return;
    }
    setStep((current) => Math.max(1, current - 1));
  };

  const submit = async () => {
    if (!agreed) {
      setError('Accept the competition registration declaration to submit.');
      return;
    }
    const result = await signupTeamAdmin({
      name,
      email,
      phone,
      password,
      teamName,
      shortCode,
      city,
      state: stateName,
      homeVenue,
      category,
      ageGroup,
    });
    if (!result.ok) {
      setError(result.error);
      return;
    }
    router.replace('/dashboard');
  };

  return (
    <AuthLayout
      title="Register your team"
      subtitle="Create the team admin account and submit your team information for committee approval."
      footer={
        <Text className="text-[13px] text-foreground-secondary">
          Already have an account?{' '}
          <Link href="/auth/login">
            <Text className="font-semibold text-accent-text">Sign in</Text>
          </Link>
        </Text>
      }
    >
      <View className="flex-row gap-2">
        {STEPS.map((item) => {
          const index = Number(item.no);
          const active = step === index;
          const done = step > index;
          return (
            <View key={item.no} className="flex-1 gap-1.5">
              <View
                className={`h-1.5 rounded-full ${
                  active ? 'bg-accent' : done ? 'bg-accent/50' : 'bg-surface-muted'
                }`}
              />
              <Text
                className={`text-[11px] font-medium ${
                  active ? 'text-foreground' : 'text-foreground-muted'
                }`}
              >
                {item.no}. {item.label}
              </Text>
            </View>
          );
        })}
      </View>

      {error ? <Notice tone="danger" title="Check your details" message={error} /> : null}

      {step === 1 ? (
        <View className="gap-4">
          <Field
            label="Full name"
            value={name}
            onChangeText={setName}
            placeholder="Team admin name"
            autoCapitalize="words"
            autoComplete="name"
            required
          />
          <View className="flex-col gap-4 md:flex-row">
            <Field
              className="flex-1"
              label="Email address"
              value={email}
              onChangeText={setEmail}
              placeholder="name@team.test"
              keyboardType="email-address"
              autoComplete="email"
              required
            />
            <Field
              className="flex-1"
              label="Phone"
              value={phone}
              onChangeText={setPhone}
              placeholder="+91 98220 00000"
              keyboardType="phone-pad"
              autoComplete="tel"
              required
            />
          </View>
          <View className="flex-col gap-4 md:flex-row">
            <Field
              className="flex-1"
              label="Password"
              value={password}
              onChangeText={setPassword}
              placeholder="Minimum 6 characters"
              secureTextEntry
              autoComplete="new-password"
              hint="Used to sign in to your team workspace."
              required
            />
            <Field
              className="flex-1"
              label="Confirm password"
              value={confirmPassword}
              onChangeText={setConfirmPassword}
              placeholder="Repeat password"
              secureTextEntry
              autoComplete="new-password"
              required
            />
          </View>
          <Notice
            tone="info"
            message="Team admin is the only self-registering role. Players, coaches, match admins and committee members are added by invitation."
          />
        </View>
      ) : null}

      {step === 2 ? (
        <View className="gap-4">
          <Field
            label="Team name"
            value={teamName}
            onChangeText={setTeamName}
            placeholder="e.g. Maharashtra Roll Ball Academy"
            autoCapitalize="words"
            required
          />
          <View className="flex-col gap-4 md:flex-row">
            <Field
              className="w-full md:w-[160px]"
              label="Short code"
              value={shortCode}
              onChangeText={(value) => setShortCode(value.toUpperCase())}
              placeholder="MRA"
              maxLength={5}
              autoCapitalize="characters"
              required
            />
            <Field
              className="flex-1"
              label="City"
              value={city}
              onChangeText={setCity}
              placeholder="Pune"
              autoCapitalize="words"
              required
            />
            <Field
              className="flex-1"
              label="State"
              value={stateName}
              onChangeText={setStateName}
              placeholder="Maharashtra"
              autoCapitalize="words"
              required
            />
          </View>
          <Field
            label="Home venue / practice ground"
            value={homeVenue}
            onChangeText={setHomeVenue}
            placeholder="Shree Shiv Chhatrapati Sports Complex"
            autoCapitalize="words"
            required
          />
          <View className="gap-2">
            <Text className="text-[13px] font-medium text-foreground">Category</Text>
            <View className="flex-row gap-2">
              {(['Men', 'Women'] as const).map((option) => (
                <View key={option} className="flex-1">
                  <ChoicePill
                    label={option}
                    selected={category === option}
                    onPress={() => setCategory(option)}
                  />
                </View>
              ))}
            </View>
          </View>
          <View className="gap-2">
            <Text className="text-[13px] font-medium text-foreground">Age group</Text>
            <View className="flex-row flex-wrap gap-2">
              {AGE_GROUPS.map((option) => (
                <ChoicePill
                  key={option}
                  label={option}
                  selected={ageGroup === option}
                  onPress={() => setAgeGroup(option)}
                />
              ))}
            </View>
          </View>
        </View>
      ) : null}

      {step === 3 ? (
        <View className="gap-4">
          <View className="rounded-xl border border-border bg-surface-alt/60 p-4">
            <Text className="mb-2 text-[13px] font-semibold text-foreground">Account details</Text>
            <ReviewRow label="Team admin" value={name} />
            <ReviewRow label="Email" value={email.trim().toLowerCase()} />
            <ReviewRow label="Phone" value={phone} />
          </View>
          <View className="rounded-xl border border-border bg-surface-alt/60 p-4">
            <Text className="mb-2 text-[13px] font-semibold text-foreground">Team information</Text>
            <ReviewRow label="Team name" value={teamName} />
            <ReviewRow label="Short code" value={shortCode.toUpperCase()} />
            <ReviewRow label="Location" value={`${city}, ${stateName}`} />
            <ReviewRow label="Home venue" value={homeVenue} />
            <ReviewRow label="Category" value={`${category} · ${ageGroup}`} />
          </View>
          <Pressable
            onPress={() => setAgreed((current) => !current)}
            className="flex-row items-start gap-3 rounded-xl border border-border bg-surface p-3"
          >
            <View
              className={`mt-0.5 h-5 w-5 items-center justify-center rounded border ${
                agreed ? 'border-accent bg-accent' : 'border-border-strong bg-surface'
              }`}
            >
              {agreed ? <Text className="text-[11px] font-bold text-white">✓</Text> : null}
            </View>
            <Text className="flex-1 text-xs leading-5 text-foreground-secondary">
              I confirm the team information is accurate and understand the team will be reviewed
              by the match handling committee before approval.
            </Text>
          </Pressable>
        </View>
      ) : null}

      <View className="mt-2 flex-row items-center justify-between gap-3 border-t border-border pt-4">
        <Button label={step === 1 ? 'Back to start' : 'Back'} onPress={back} />
        {step < 3 ? (
          <Button label="Continue" variant="primary" onPress={next} />
        ) : (
          <Button label="Create team account" variant="primary" onPress={submit} />
        )}
      </View>
    </AuthLayout>
  );
}
