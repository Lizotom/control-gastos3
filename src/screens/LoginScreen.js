import { useState } from 'react';
import { Alert, Image, KeyboardAvoidingView, Platform, StyleSheet, Text, View } from 'react-native';
import { loginUser } from '../storage/userStore';
import { Card, PrimaryButton, Screen, SecondaryButton, StatusBadge, TextField } from '../ui/kit';
import { palette, spacing, typography } from '../theme/tokens';

export default function LoginScreen({ navigation }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);

  const onLogin = async () => {
    if (busy) return;

    try {
      if (!email.trim() || !password) {
        Alert.alert('Faltan datos', 'Escribe tu correo y contraseña.');
        return;
      }

      setBusy(true);
      await loginUser({ email, password });
      navigation.reset({ index: 0, routes: [{ name: 'AppTabs' }] });
    } catch (error) {
      Alert.alert('No se pudo iniciar sesión', error?.message || 'Verifica tus datos.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen scroll contentContainerStyle={styles.content}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <Card style={styles.heroCard}>
          <View style={{ flex: 1, gap: 8 }}>
            <StatusBadge label="Móvil-first" tone="info" />
            <Text style={styles.heroTitle}>Gestiona tu dinero con una app clara y útil</Text>
            <Text style={styles.heroSubtitle}>
              Inicia sesión para acceder a tu dashboard, tus metas y la sincronización cloud opcional.
            </Text>
          </View>
          <Image source={require('../../assets/images/logo.png')} style={styles.logo} resizeMode="contain" />
        </Card>

        <Card>
          <Text style={styles.formTitle}>Iniciar sesión</Text>
          <Text style={styles.formSubtitle}>Tu sesión se mantiene y puede sincronizar datos cuando conectes Supabase.</Text>

          <TextField
            label="Correo electrónico"
            value={email}
            onChangeText={setEmail}
            autoCapitalize="none"
            keyboardType="email-address"
            placeholder="correo@ejemplo.com"
          />
          <TextField
            label="Contraseña"
            value={password}
            onChangeText={setPassword}
            secureTextEntry
            placeholder="Escribe tu contraseña"
          />

          <PrimaryButton label={busy ? 'Ingresando…' : 'Entrar al panel'} onPress={onLogin} icon="log-in" />
          <SecondaryButton label="Crear una cuenta nueva" onPress={() => navigation.navigate('Register')} icon="user-plus" />
        </Card>
      </KeyboardAvoidingView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: {
    flexGrow: 1,
    justifyContent: 'center',
    gap: spacing.lg,
  },
  heroCard: {
    backgroundColor: '#0f2140',
    borderColor: '#17315d',
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  heroTitle: {
    color: palette.white,
    fontSize: 26,
    fontWeight: '900',
    lineHeight: 32,
  },
  heroSubtitle: {
    color: '#d7e2ff',
    fontWeight: '600',
    lineHeight: 20,
  },
  logo: {
    width: 74,
    height: 74,
  },
  formTitle: {
    color: palette.text,
    fontSize: typography.h1,
    fontWeight: '900',
  },
  formSubtitle: {
    color: palette.textSoft,
    fontWeight: '600',
    lineHeight: 20,
  },
});
