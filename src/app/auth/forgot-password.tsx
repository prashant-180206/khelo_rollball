import { Link } from 'expo-router';
import { useState } from 'react';
import { Text, View } from 'react-native';

import { AuthLayout } from '@/components/auth/auth-layout';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { Notice } from '@/components/ui/notice';

export default function ForgotPasswordScreen() {
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = () => {
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) {
      setError('Enter the email address linked to your account.');
      setSent(false);
      return;
    }
    setError(null);
    setSent(true);
  };

  return (
    <AuthLayout
      title="Reset your password"
      subtitle="Enter your account email and the committee office will send reset instructions."
      footer={
        <Text className="text-[13px] text-foreground-secondary">
          Remembered it?{' '}
          <Link href="/auth/login">
            <Text className="font-semibold text-accent-text">Back to sign in</Text>
          </Link>
        </Text>
      }
    >
      {sent ? (
        <Notice
          tone="success"
          title="Reset request received"
          message={`If an account exists for ${email.trim().toLowerCase()}, reset instructions have been sent. For this demo build, use the demo password rollball.`}
        />
      ) : null}
      {error ? <Notice tone="danger" title="Check your email" message={error} /> : null}
      <Field
        label="Email address"
        value={email}
        onChangeText={setEmail}
        placeholder="name@rollball.test"
        keyboardType="email-address"
        autoComplete="email"
        required
      />
      <Button label="Send reset instructions" variant="primary" onPress={submit} />
      <View className="rounded-xl border border-border bg-surface-alt/60 p-3.5">
        <Text className="text-xs leading-5 text-foreground-muted">
          Invited accounts use the temporary password provided by the committee or team admin.
        </Text>
      </View>
    </AuthLayout>
  );
}
