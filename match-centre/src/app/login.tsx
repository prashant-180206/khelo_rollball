import React, { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { API_URL } from '../config';
import { useAuth } from '../store/auth';
import { Button, Field, Notice, T } from '../ui/kit';
import { Mark } from '../ui/Mark';
import { space, useTheme } from '../ui/theme';

export default function Login() {
  const c = useTheme();
  const { login, loading, error } = useAuth();
  const [email, setEmail] = useState(__DEV__ ? 'scorer@rollball.test' : '');
  const [password, setPassword] = useState('');

  const submit = () => { if (email && password) void login(email, password); };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: c.bg }}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={{ flexGrow: 1, justifyContent: 'center', alignItems: 'center', padding: space.xl }} keyboardShouldPersistTaps="handled">
          <View style={{ width: '100%', maxWidth: 420, gap: space.lg }}>
            <View style={{ gap: space.md, borderBottomWidth: 2, borderBottomColor: c.text, paddingBottom: space.lg }}>
              <Mark width={96} />
              <View>
                <T kind="cond" weight="800" caps style={{ fontSize: 52, lineHeight: 52, letterSpacing: 1.5 }}>Roll Ball</T>
                <T kind="cond" weight="600" caps color={c.accent} style={{ fontSize: 20, letterSpacing: 4 }}>Match Centre</T>
              </View>
              <T muted>Official scoring, timekeeping and match records.</T>
            </View>
            {error ? <Notice tone="danger" icon="alert-circle" text={error} /> : null}
            <Field label="Email" value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" autoComplete="email" testID="login-email" onSubmitEditing={submit} />
            <Field label="Password" value={password} onChangeText={setPassword} secureTextEntry autoComplete="password" testID="login-password" onSubmitEditing={submit} />
            <Button label="Sign in" variant="primary" size="lg" block loading={loading} disabled={!email || !password} onPress={submit} testID="login-submit" />
            {__DEV__ ? <T size="xs" muted>Dev server: {API_URL}. Test login: scorer@rollball.test / rollball</T> : null}
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
