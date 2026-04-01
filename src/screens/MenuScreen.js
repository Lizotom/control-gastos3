import { useCallback, useState } from 'react';
import { Alert, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { Card, EmptyState, PageHeader, PrimaryButton, Screen, SecondaryButton, StatusBadge } from '../ui/kit';
import { palette, spacing, typography } from '../theme/tokens';
import { getSyncStatus, syncNow } from '../storage/db';
import { getCurrentUser, logout } from '../storage/userStore';

export default function MenuScreen({ navigation }) {
  const [user, setUser] = useState(null);
  const [status, setStatus] = useState(null);
  const [syncing, setSyncing] = useState(false);

  const load = useCallback(async () => {
    const [currentUser, syncStatus] = await Promise.all([getCurrentUser(), getSyncStatus()]);
    setUser(currentUser);
    setStatus(syncStatus);
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  const onLogout = async () => {
    await logout();
    const rootNav = navigation.getParent?.() || navigation;
    rootNav.reset({ index: 0, routes: [{ name: 'Login' }] });
  };

  const onSync = async () => {
    setSyncing(true);
    try {
      const result = await syncNow();
      setStatus(result);
      Alert.alert(result.connected ? 'Sincronización lista' : 'Sincronización pendiente', result.lastError || 'El estado cloud se actualizó.');
    } catch (error) {
      Alert.alert('No se pudo sincronizar', error?.message || 'Intenta de nuevo.');
    } finally {
      setSyncing(false);
    }
  };

  const badgeTone = !status?.cloudConfigured ? 'neutral' : status?.connected ? 'success' : 'warning';

  return (
    <Screen scroll>
      <PageHeader title="Más opciones" subtitle="Perfil, privacidad y estado de sincronización de tu app." />

      <Card>
        <Text style={styles.userName}>{user?.name || 'Usuario'}</Text>
        <Text style={styles.userEmail}>{user?.email || 'correo@ejemplo.com'}</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
          <StatusBadge tone={badgeTone} label={!status?.cloudConfigured ? 'Modo local' : status?.connected ? 'Conectado a nube' : 'Conexión pendiente'} />
          {status?.lastSyncAt ? <StatusBadge tone="info" label={`Último sync: ${new Date(status.lastSyncAt).toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit' })}`} /> : null}
        </View>
        <Text style={styles.syncText}>
          {status?.lastError
            ? status.lastError
            : status?.connected
              ? 'Tus datos pueden mantenerse en local y en Supabase al mismo tiempo.'
              : 'Puedes usar la app completamente en local aunque todavía no hayas configurado la nube.'}
        </Text>
        <PrimaryButton label={syncing ? 'Sincronizando…' : 'Sincronizar datos'} onPress={onSync} icon="cloud" />
      </Card>

      <Card>
        <Text style={styles.sectionTitle}>Configuración útil</Text>
        <SecondaryButton label="Abrir aviso de privacidad" icon="shield" onPress={() => (navigation.getParent?.() ? navigation.getParent().navigate('Privacy') : navigation.navigate('Privacy'))} />
        <SecondaryButton label="Administrar categorías" icon="tag" onPress={() => (navigation.getParent?.() ? navigation.getParent().navigate('Categorias') : navigation.navigate('Categorias'))} />
        <SecondaryButton label="Administrar metas" icon="target" onPress={() => (navigation.getParent?.() ? navigation.getParent().navigate('Metas') : navigation.navigate('Metas'))} />
        <SecondaryButton label="Administrar recurrencias" icon="refresh-cw" onPress={() => (navigation.getParent?.() ? navigation.getParent().navigate('Recurrencias') : navigation.navigate('Recurrencias'))} />
      </Card>

      <EmptyState icon="lock" title="Cerrar sesión" description="Úsalo cuando termines para proteger tus datos en el dispositivo actual." />
      <SecondaryButton label="Cerrar sesión" icon="log-out" onPress={onLogout} danger />
    </Screen>
  );
}

const styles = StyleSheet.create({
  userName: {
    color: palette.text,
    fontWeight: '900',
    fontSize: typography.h2,
  },
  userEmail: {
    color: palette.textSoft,
    fontWeight: '700',
  },
  syncText: {
    color: palette.textSoft,
    lineHeight: 20,
    fontWeight: '600',
  },
  sectionTitle: {
    color: palette.text,
    fontWeight: '900',
    fontSize: typography.h3,
  },
});
