import { Image } from 'expo-image';
import { useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, StyleSheet, View } from 'react-native';
import { Text } from '../components/AppText';
import Button from '../components/Button';
import Field from '../components/Field';
import { supabase } from '../lib/supabase';
import { C, F } from '../lib/theme';

// Each box has a visible label (not just grey example text), so it's clear what goes where
// and screen readers announce "Email" and "Password".
export default function Login() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);

  async function signIn() {
    if (!email.trim() || !password) return Alert.alert('Sign in', 'Type your email and password.');
    setBusy(true);
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    setBusy(false);
    if (error) Alert.alert('Login failed', error.message);
  }

  return (
    <KeyboardAvoidingView style={s.wrap} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <View style={s.inner}>
        <Image source={require('../../assets/images/melt-aways-logo.png')} style={s.logo} contentFit="contain"
          accessibilityLabel="Melt Aways" />
        <Text style={s.title} accessibilityRole="header">Melt Aways Spa Dashboard</Text>
        <Field label="Email" placeholder="The email you log in with" autoCapitalize="none" autoCorrect={false}
          keyboardType="email-address" autoComplete="email" textContentType="username" returnKeyType="next"
          value={email} onChangeText={setEmail} />
        <Field label="Password" placeholder="Your password" secureTextEntry autoComplete="current-password"
          textContentType="password" returnKeyType="go" value={password} onChangeText={setPassword} onSubmitEditing={signIn} />
        <Button title={busy ? 'Signing in…' : 'Sign in'} onPress={signIn} loading={busy} size="lg" style={s.btn} />
      </View>
    </KeyboardAvoidingView>
  );
}

const s = StyleSheet.create({
  wrap: { flex: 1, justifyContent: 'center', backgroundColor: C.bg },
  inner: { padding: 24, gap: 16, width: '100%', maxWidth: 420, alignSelf: 'center' },
  logo: { width: 240, height: 142, alignSelf: 'center', marginBottom: 4 },
  title: { fontFamily: F.title, fontSize: 24, textAlign: 'center', marginBottom: 8, color: C.heading },
  btn: { marginTop: 8 },
});
