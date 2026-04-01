import { useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, StyleSheet, Text } from 'react-native';
import { registerUser } from '../storage/userStore';
import { Card, PrimaryButton, Screen, SecondaryButton, TextField } from '../ui/kit';
import { palette, spacing, typography } from '../theme/tokens';

export default function RegisterScreen({ navigation }) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);

  const onRegister = async () => {
    if (busy) return;

    try {
      if (!name.trim() || !email.trim() || !password) {
        Alert.alert('Faltan datos', 'Completa nombre, correo y contraseña.');
        return;
      }
      if (!email.includes('@')) {
        Alert.alert('Correo inválido', 'Escribe un correo válido.');
        return;
      }
      if (password.length < 6) {
        Alert.alert('Contraseña débil', 'Usa al menos 6 caracteres.');
        return;
      }

      setBusy(true);
      const user = await registerUser({ name, email, password });
      Alert.alert('Cuenta creada', 'Ahora falta aceptar el aviso de privacidad y consentimiento.');
      navigation.replace('Consent', { email: user.email });
    } catch (error) {
      Alert.alert('No se pudo crear la cuenta', error?.message || 'Intenta de nuevo.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen scroll contentContainerStyle={styles.content}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <Card>
          <Text style={styles.title}>Crear cuenta</Text>
          <Text style={styles.subtitle}>
            Registrarte crea tu perfil local y deja preparada la sincronización cloud si más tarde configuras Supabase.
          </Text>

          <TextField label="Nombre completo" value={name} onChangeText={setName} placeholder="Tu nombre" />
          <TextField label="Correo electrónico" value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" placeholder="correo@ejemplo.com" />
          <TextField label="Contraseña" value={password} onChangeText={setPassword} secureTextEntry helper="Mínimo 6 caracteres" placeholder="Crea una contraseña segura" />

          <PrimaryButton label={busy ? 'Creando cuenta…' : 'Crear cuenta'} onPress={onRegister} icon="user-plus" />
          <SecondaryButton label="Ya tengo cuenta" onPress={() => navigation.goBack()} icon="arrow-left" />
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
  title: {
    color: palette.text,
    fontSize: typography.h1,
    fontWeight: '900',
  },
  subtitle: {
    color: palette.textSoft,
    fontWeight: '600',
    lineHeight: 20,
  },
});
