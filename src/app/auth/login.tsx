import { Link, router } from 'expo-router';
import { useState } from 'react';
import { Text, View } from 'react-native';

import { AuthLayout } from '@/components/auth/auth-layout';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { Notice } from '@/components/ui/notice';
import { useAuth } from '@/context/auth-context';

export default function LoginScreen() {
  const { login } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async () => {
    if (!email.trim() || !password) {
      setError('Enter your email address and password to sign in.');
      return;
    }
    const result = await login(email, password);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    setError(null);
    router.replace('/dashboard');
  };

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

      <View className="rounded-xl border border-border bg-surface-alt/60 p-3.5">
        <Text className="text-xs leading-5 text-foreground-muted">
          Sign in with the account credentials provided by your team administrator or the match
          handling committee.
        </Text>
      </View>
    </AuthLayout>
  );
}
