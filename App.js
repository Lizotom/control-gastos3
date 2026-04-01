import { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { Feather } from '@expo/vector-icons';

import ConsentScreen from './src/screens/ConsentScreen';
import HomeScreen from './src/screens/HomeScreen';
import LoginScreen from './src/screens/LoginScreen';
import MenuScreen from './src/screens/MenuScreen';
import PrivacyScreen from './src/screens/PrivacyScreen';
import RegisterScreen from './src/screens/RegisterScreen';
import BudgetsScreen from './src/screens/BudgetsScreen';
import CategoriesScreen from './src/screens/CategoriesScreen';
import GoalsScreen from './src/screens/GoalsScreen';
import RecurringScreen from './src/screens/RecurringScreen';
import ReportsScreen from './src/screens/ReportsScreen';
import TransactionsScreen from './src/screens/TransactionsScreen';
import { getCurrentUser } from './src/storage/userStore';
import { palette } from './src/theme/tokens';

const RootStack = createNativeStackNavigator();
const Tab = createBottomTabNavigator();

function BootstrapScreen() {
  return (
    <View style={styles.bootPage}>
      <ActivityIndicator size="large" color={palette.primary} />
      <Text style={styles.bootText}>Preparando tu panel financiero…</Text>
    </View>
  );
}

function AppTabs() {
  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarActiveTintColor: palette.primary,
        tabBarInactiveTintColor: palette.textMuted,
        tabBarStyle: styles.tabBar,
        tabBarLabelStyle: styles.tabLabel,
        tabBarIcon: ({ color, size }) => {
          const iconMap = {
            Dashboard: 'home',
            MovimientosTab: 'repeat',
            PresupuestosTab: 'pie-chart',
            ReportesTab: 'bar-chart-2',
            MenuTab: 'settings',
          };
          return <Feather name={iconMap[route.name] || 'circle'} size={size} color={color} />;
        },
      })}
    >
      <Tab.Screen name="Dashboard" component={HomeScreen} options={{ title: 'Inicio' }} />
      <Tab.Screen name="MovimientosTab" component={TransactionsScreen} options={{ title: 'Movimientos' }} />
      <Tab.Screen name="PresupuestosTab" component={BudgetsScreen} options={{ title: 'Presupuesto' }} />
      <Tab.Screen name="ReportesTab" component={ReportsScreen} options={{ title: 'Reportes' }} />
      <Tab.Screen name="MenuTab" component={MenuScreen} options={{ title: 'Más' }} />
    </Tab.Navigator>
  );
}

export default function App() {
  const [booting, setBooting] = useState(true);
  const [initialUser, setInitialUser] = useState(null);

  useEffect(() => {
    let active = true;
    const bootstrap = async () => {
      try {
        const user = await getCurrentUser();
        if (active) setInitialUser(user || null);
      } finally {
        if (active) setBooting(false);
      }
    };

    bootstrap();
    return () => {
      active = false;
    };
  }, []);

  if (booting) {
    return (
      <GestureHandlerRootView style={{ flex: 1 }}>
        <SafeAreaProvider>
          <StatusBar style="dark" />
          <BootstrapScreen />
        </SafeAreaProvider>
      </GestureHandlerRootView>
    );
  }

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <StatusBar style="dark" />
        <NavigationContainer>
          <RootStack.Navigator
            initialRouteName={initialUser ? 'AppTabs' : 'Login'}
            screenOptions={{
              headerTitleAlign: 'center',
              animation: 'slide_from_right',
              contentStyle: { backgroundColor: palette.background },
              headerShadowVisible: false,
              headerStyle: { backgroundColor: palette.background },
              headerTintColor: palette.text,
              headerTitleStyle: { fontWeight: '900' },
            }}
          >
            <RootStack.Screen name="Login" component={LoginScreen} options={{ headerShown: false }} />
            <RootStack.Screen name="Register" component={RegisterScreen} options={{ headerShown: false }} />
            <RootStack.Screen name="Consent" component={ConsentScreen} options={{ headerShown: false }} />
            <RootStack.Screen name="AppTabs" component={AppTabs} options={{ headerShown: false }} />
            <RootStack.Screen name="Categorias" component={CategoriesScreen} options={{ title: 'Categorías' }} />
            <RootStack.Screen name="Metas" component={GoalsScreen} options={{ title: 'Metas de ahorro' }} />
            <RootStack.Screen name="Recurrencias" component={RecurringScreen} options={{ title: 'Recurrencias' }} />
            <RootStack.Screen name="Privacy" component={PrivacyScreen} options={{ title: 'Aviso de privacidad' }} />
          </RootStack.Navigator>
        </NavigationContainer>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  bootPage: {
    flex: 1,
    backgroundColor: palette.background,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
    padding: 24,
  },
  bootText: {
    color: palette.text,
    fontWeight: '900',
    fontSize: 15,
  },
  tabBar: {
    borderTopWidth: 1,
    borderTopColor: '#d7e1ef',
    backgroundColor: palette.surface,
    height: 68,
    paddingBottom: 8,
    paddingTop: 8,
  },
  tabLabel: {
    fontSize: 11,
    fontWeight: '800',
  },
});
