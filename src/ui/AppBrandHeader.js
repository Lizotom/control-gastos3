import { Image, StyleSheet, Text, View } from 'react-native';

export default function AppBrandHeader({ title, subtitle }) {
  return (
    <View style={styles.wrap}>
      <Image
        source={require('../../assets/images/logo.png')}
        style={styles.logo}
        resizeMode="contain"
      />
      <Text style={styles.appName}>CONTROL GASTOS</Text>

      {title ? <Text style={styles.title}>{title}</Text> : null}
      {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: 'center', gap: 6, marginBottom: 14 },
  logo: { width: 84, height: 84 },
  appName: { fontWeight: '900', fontSize: 18, color: '#111827', letterSpacing: 1 },
  title: { fontWeight: '900', fontSize: 22, color: '#111827', marginTop: 4 },
  subtitle: { fontWeight: '600', color: '#6b7280', textAlign: 'center', paddingHorizontal: 20 },
});
