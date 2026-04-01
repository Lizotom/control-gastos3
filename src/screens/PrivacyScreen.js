import { StyleSheet, Text } from 'react-native';
import { Card, PageHeader, Screen } from '../ui/kit';
import { palette } from '../theme/tokens';
import { PRIVACY_NOTICE } from '../text/privacyNotice';

export default function PrivacyScreen() {
  return (
    <Screen scroll>
      <PageHeader title="Aviso de privacidad" subtitle="Consulta el texto completo que el usuario acepta al registrarse." />
      <Card>
        <Text style={styles.notice}>{PRIVACY_NOTICE}</Text>
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  notice: {
    color: palette.text,
    lineHeight: 22,
    fontWeight: '600',
  },
});
