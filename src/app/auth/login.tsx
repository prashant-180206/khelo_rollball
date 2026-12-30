import { Link, router } from 'expo-router';
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import { AuthLayout } from '@/components/auth/auth-layout';
import { RoleMark } from '@/components/auth/role-badge';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { Notice } from '@/components/ui/notice';
import { useAuth } from '@/context/auth-context';
import { DEMO_PASSWORD, DEMO_USERS, ROLE_META, type UserRole } from '@/lib/auth-data';

const DEMO_LOGINS: { role: UserRole; email: string }[] = [
  { role: 'team_admin', email: 'teamadmin@rollball.test' },
  { role: 'coach', email: 'coach@rollball.test' },
  { role: 'player', email: 'player@rollball.test' },
  { role: 'match_admin', email: 'matchadmin@rollball.test' },
  { role: 'committee', email: 'committee@rollball.test' },
];

export default function LoginScreen() {
  const { login } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = () => {
    if (!email.trim() || !password) {
      setError('Enter your email address and password to sign in.');
      return;
    }
    const result = login(email, password);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    setError(null);
    router.replace('/dashboard');
  };

  const fillDemo = (demoEmail: string) => {
    setEmail(demoEmail);
    setPassword(DEMO_PASSWORD);
    setError(null);
  };

  const demoName = (demoEmail: string) =>
    DEMO_USERS.find((item) => item.email === demoEmail)?.name ?? '';

  return (
    <AuthLayout
      title="Sign in to Match Centre"
      subtitle="Use your role account to open your team workspace, match desk or committee tools."
      footer={
        <View className="gap-3">
          <View className="flex-row flex-wrap items-center justify-between gap-2">
            <Text className="text-[13px] text-foreground-secondary">
              New team admin?{' '}
              <Link href="/auth/signup">
                <Text className="font-semibold text-accent-text">Create a team account</Text>
              </Link>
            </Text>
            <Link href="/auth/forgot-password">
              <Text className="text-[13px] font-medium text-accent-text">Forgot password?</Text>
            </Link>
          </View>
          <Text className="text-xs leading-5 text-foreground-muted">
            Player, coach, match admin and match handling committee accounts are created by
            invitation from the committee or team admin.
          </Text>
        </View>
      }
    >
      {error ? <Notice tone="danger" title="Sign in failed" message={error} /> : null}

      <Field
        label="Email address"
        value={email}
        onChangeText={setEmail}
        placeholder="name@rollball.test"
        keyboardType="email-address"
        autoComplete="email"
        testID="login-email"
      />
      <Field
        label="Password"
        value={password}
        onChangeText={setPassword}
        placeholder="Enter password"
        secureTextEntry
        autoComplete="password"
        testID="login-password"
      />

      <Button
        label="Sign in"
        variant="primary"
        className="mt-1"
        onPress={handleSubmit}
        testID="login-submit"
      />

      <View className="gap-2.5 rounded-xl border border-border bg-surface-alt/60 p-3.5">
        <View className="gap-0.5">
          <Text className="text-[13px] font-semibold text-foreground">Demo accounts</Text>
          <Text className="text-xs text-foreground-muted">
            Tap a role to fill the form. Password for all demo accounts:{' '}
            <Text className="font-semibold text-foreground-secondary">{DEMO_PASSWORD}</Text>
          </Text>
        </View>
        <View className="gap-2">
          {DEMO_LOGINS.map((demo) => (
            <Pressable
              key={demo.role}
              onPress={() => fillDemo(demo.email)}
              className="flex-row items-center gap-3 rounded-lg border border-border bg-surface px-3 py-2"
            >
              <RoleMark role={demo.role} size="sm" />
              <View className="flex-1">
                <Text className="text-[13px] font-semibold text-foreground">
                  {ROLE_META[demo.role].label}
                </Text>
                <Text className="text-[11px] text-foreground-muted">
                  {demoName(demo.email)} · {demo.email}
                </Text>
              </View>
              <Text className="text-xs font-semibold text-accent-text">
                {email === demo.email ? 'Filled' : 'Use'}
              </Text>
            </Pressable>
          ))}
        </View>
      </View>
    </AuthLayout>
  );
}
