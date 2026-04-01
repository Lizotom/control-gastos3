import { useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { acceptConsent } from '../storage/userStore';
import { PRIVACY_NOTICE } from '../text/privacyNotice';
import { Card, PrimaryButton, Screen, StatusBadge } from '../ui/kit';
import { palette, radius, spacing, typography } from '../theme/tokens';

export default function ConsentScreen({ route, navigation }) {
  const email = route?.params?.email;
  const [accepted, setAccepted] = useState(false);
  const [busy, setBusy] = useState(false);

  const onContinue = async () => {
    if (busy) return;
    try {
      if (!accepted) {
        Alert.alert('Falta consentimiento', 'Debes aceptar el aviso para continuar.');
        return;
      }
      setBusy(true);
      await acceptConsent(email);
      Alert.alert('Consentimiento registrado', 'Ya puedes iniciar sesión con tu cuenta.');
      navigation.reset({ index: 0, routes: [{ name: 'Login' }] });
    } catch (error) {
      Alert.alert('No se pudo guardar el consentimiento', error?.message || 'Intenta de nuevo.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen scroll contentContainerStyle={{ gap: spacing.lg }}>
      <Card>
        <StatusBadge label="Aviso obligatorio" tone="warning" />
        <Text style={styles.title}>Privacidad y consentimiento</Text>
        <Text style={styles.subtitle}>Cuenta vinculada: {email}</Text>
        <Text style={styles.body}>
          Antes de usar la app debes aceptar el tratamiento de tus datos para guardar tu perfil, tus movimientos y la posible sincronización remota.
        </Text>
      </Card>

      <Card>
        <Text style={styles.notice}>{PRIVACY_NOTICE}</Text>
      </Card>

      <Card>
        <Pressable onPress={() => setAccepted((current) => !current)} style={styles.checkRow}>
          <View style={[styles.checkbox, accepted && styles.checkboxOn]}>
            {accepted ? <Text style={styles.checkMark}>✓</Text> : null}
          </View>
          <Text style={styles.checkText}>Acepto el uso de mis datos personales conforme al aviso de privacidad mostrado.</Text>
        </Pressable>

        <PrimaryButton label={busy ? 'Guardando…' : 'Aceptar y continuar'} onPress={onContinue} icon="shield" />
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  title: {
    color: palette.text,
    fontSize: typography.h1,
    fontWeight: '900',
  },
  subtitle: {
    color: palette.primary,
    fontWeight: '800',
  },
  body: {
    color: palette.textSoft,
    fontWeight: '600',
    lineHeight: 20,
  },
  notice: {
    color: palette.text,
    lineHeight: 22,
    fontWeight: '600',
  },
  checkRow: {
    flexDirection: 'row',
    gap: spacing.md,
    alignItems: 'flex-start',
  },
  checkbox: {
    width: 26,
    height: 26,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#c0cde0',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: palette.surface,
    marginTop: 2,
  },
  checkboxOn: {
    backgroundColor: palette.primary,
    borderColor: palette.primary,
  },
  checkMark: {
    color: palette.white,
    fontWeight: '900',
  },
  checkText: {
    flex: 1,
    color: palette.text,
    fontWeight: '700',
    lineHeight: 20,
  },
});
