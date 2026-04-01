import { useCallback, useMemo, useState } from 'react';
import { Alert, Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { Feather } from '@expo/vector-icons';
import { getBudgets, getCategories, getSyncStatus, getTransactions, syncNow } from '../storage/db';
import { getCurrentUser } from '../storage/userStore';
import { groupTransactionsByCategory, isSameMonth, money, monthLabel, percent } from '../utils/format';
import { Card, Chip, PageHeader, PrimaryButton, ProgressBar, Screen, SecondaryButton, StatCard, StatusBadge } from '../ui/kit';
import { palette, radius, spacing, typography } from '../theme/tokens';

const QUICK_ACTIONS = [
  { label: 'Categorías', route: 'Categorias', icon: 'tag' },
  { label: 'Metas', route: 'Metas', icon: 'target' },
  { label: 'Recurrencias', route: 'Recurrencias', icon: 'refresh-cw' },
];

export default function HomeScreen({ navigation }) {
  const today = useMemo(() => new Date(), []);
  const [selectedYear, setSelectedYear] = useState(today.getFullYear());
  const [selectedMonth, setSelectedMonth] = useState(today.getMonth());
  const [user, setUser] = useState(null);
  const [transactions, setTransactions] = useState([]);
  const [categories, setCategories] = useState([]);
  const [budgets, setBudgets] = useState([]);
  const [syncStatus, setSyncStatus] = useState(null);
  const [syncing, setSyncing] = useState(false);

  const load = useCallback(async () => {
    try {
      const [currentUser, tx, cats, bdg, sync] = await Promise.all([
        getCurrentUser(),
        getTransactions(),
        getCategories(),
        getBudgets(),
        getSyncStatus(),
      ]);

      if (!currentUser) {
        const rootNav = navigation.getParent?.() || navigation;
        rootNav.reset({ index: 0, routes: [{ name: 'Login' }] });
        return;
      }

      setUser(currentUser);
      setTransactions(tx);
      setCategories(cats);
      setBudgets(bdg);
      setSyncStatus(sync);
    } catch (error) {
      Alert.alert('No se pudo cargar el panel', error?.message || 'Intenta de nuevo.');
    }
  }, [navigation]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  const categoryNameById = useMemo(() => {
    const map = new Map(categories.map((item) => [item.id, item.name]));
    return (id) => (id ? map.get(id) || 'Sin categoría' : 'Sin categoría');
  }, [categories]);

  const monthTransactions = useMemo(
    () => transactions.filter((item) => isSameMonth(item.date, selectedYear, selectedMonth)).sort((a, b) => (a.date < b.date ? 1 : -1)),
    [transactions, selectedYear, selectedMonth]
  );

  const incomes = useMemo(
    () => monthTransactions.filter((item) => item.type === 'income').reduce((acc, item) => acc + Number(item.amount || 0), 0),
    [monthTransactions]
  );
  const expenses = useMemo(
    () => monthTransactions.filter((item) => item.type === 'expense').reduce((acc, item) => acc + Number(item.amount || 0), 0),
    [monthTransactions]
  );
  const balance = useMemo(
    () => transactions.reduce((acc, item) => acc + (item.type === 'income' ? Number(item.amount || 0) : -Number(item.amount || 0)), 0),
    [transactions]
  );
  const netMonth = incomes - expenses;
  const savingRate = incomes ? percent(netMonth, incomes) : 0;
  const budgetTotal = useMemo(
    () => budgets.filter((item) => Number(item.year) === selectedYear && Number(item.month) === selectedMonth + 1).reduce((acc, item) => acc + Number(item.limit || 0), 0),
    [budgets, selectedYear, selectedMonth]
  );
  const budgetUsage = budgetTotal ? percent(expenses, budgetTotal) : 0;
  const topCategories = useMemo(() => groupTransactionsByCategory(monthTransactions, categoryNameById).slice(0, 4), [monthTransactions, categoryNameById]);
  const recentMovements = useMemo(() => monthTransactions.slice(0, 4), [monthTransactions]);

  const syncBadgeTone = !syncStatus?.cloudConfigured
    ? 'neutral'
    : syncStatus?.connected
      ? 'success'
      : 'warning';

  const syncBadgeLabel = !syncStatus?.cloudConfigured
    ? 'Modo local'
    : syncStatus?.connected
      ? 'Nube conectada'
      : 'Nube pendiente';

  const handleSync = async () => {
    setSyncing(true);
    try {
      const status = await syncNow();
      setSyncStatus(status);
      if (status.connected) {
        Alert.alert('Sincronización completada', 'Tus datos locales y remotos ya quedaron alineados.');
      } else {
        Alert.alert('Sincronización pendiente', status.lastError || 'Revisa la configuración cloud.');
      }
      await load();
    } catch (error) {
      Alert.alert('No se pudo sincronizar', error?.message || 'Intenta de nuevo.');
    } finally {
      setSyncing(false);
    }
  };

  const shiftMonth = (direction) => {
    let year = selectedYear;
    let month = selectedMonth + direction;
    if (month < 0) {
      month = 11;
      year -= 1;
    }
    if (month > 11) {
      month = 0;
      year += 1;
    }
    setSelectedYear(year);
    setSelectedMonth(month);
  };

  return (
    <Screen scroll contentContainerStyle={styles.content}>
      <PageHeader
        title={`Hola, ${user?.name?.split(' ')[0] || 'Usuario'}`}
        subtitle="Controla gastos, presupuestos y metas con una vista clara y móvil."
        right={<StatusBadge tone={syncBadgeTone} label={syncBadgeLabel} />}
      />

      <Card style={styles.heroCard}>
        <View style={styles.heroTop}>
          <View style={{ flex: 1, gap: 6 }}>
            <Text style={styles.heroEyebrow}>Control Gastos</Text>
            <Text style={styles.heroTitle}>Tu dinero en una sola vista</Text>
            <Text style={styles.heroSubtitle}>
              Balance global, consumo del mes y sincronización cloud opcional sin perder el modo local.
            </Text>
          </View>
          <Image source={require('../../assets/images/logo.png')} style={styles.logo} resizeMode="contain" />
        </View>

        <View style={styles.heroMetrics}>
          <StatCard label="Saldo acumulado" value={money(balance)} hint="Todos tus movimientos registrados" tone="info" />
          <StatCard label="Ahorro del mes" value={money(netMonth)} hint={`${savingRate}% de tu ingreso actual`} tone={netMonth >= 0 ? 'success' : 'danger'} />
        </View>

        <View style={styles.heroActions}>
          <PrimaryButton label={syncing ? 'Sincronizando…' : 'Sincronizar ahora'} icon="cloud" onPress={handleSync} />
          <SecondaryButton label="Ver movimientos" icon="arrow-right" onPress={() => navigation.navigate('MovimientosTab')} />
        </View>
      </Card>

      <Card>
        <View style={styles.monthHeader}>
          <Pressable onPress={() => shiftMonth(-1)} style={styles.monthIconButton}>
            <Feather name="chevron-left" size={18} color={palette.text} />
          </Pressable>
          <View style={{ flex: 1, alignItems: 'center', gap: 4 }}>
            <Text style={styles.monthTitle}>{monthLabel(selectedYear, selectedMonth)}</Text>
            <Text style={styles.monthSubtitle}>Resumen financiero del periodo seleccionado</Text>
          </View>
          <Pressable onPress={() => shiftMonth(1)} style={styles.monthIconButton}>
            <Feather name="chevron-right" size={18} color={palette.text} />
          </Pressable>
        </View>

        <View style={styles.statsGrid}>
          <StatCard label="Ingresos" value={money(incomes)} tone="success" />
          <StatCard label="Gastos" value={money(expenses)} tone="danger" />
          <StatCard label="Presupuesto" value={budgetTotal ? money(budgetTotal) : 'Sin definir'} tone={budgetTotal ? 'warning' : 'default'} />
        </View>

        <View style={{ gap: 8 }}>
          <View style={styles.inlineBetween}>
            <Text style={styles.sectionTitle}>Uso del presupuesto</Text>
            <Text style={styles.sectionValue}>{budgetTotal ? `${budgetUsage}%` : '0%'}</Text>
          </View>
          <ProgressBar value={Math.min(budgetUsage, 100)} tone={budgetUsage >= 90 ? 'danger' : budgetUsage >= 70 ? 'warning' : 'success'} />
          <Text style={styles.helperText}>
            {budgetTotal
              ? `${money(expenses)} de ${money(budgetTotal)} usados en el mes.`
              : 'Todavía no definiste un presupuesto mensual.'}
          </Text>
        </View>
      </Card>

      <View style={styles.quickGrid}>
        {QUICK_ACTIONS.map((action) => (
          <Pressable
            key={action.route}
            onPress={() => (navigation.getParent?.() ? navigation.getParent().navigate(action.route) : navigation.navigate(action.route))}
            style={styles.quickCard}
          >
            <View style={styles.quickIconWrap}>
              <Feather name={action.icon} size={18} color={palette.primary} />
            </View>
            <Text style={styles.quickTitle}>{action.label}</Text>
            <Text style={styles.quickHint}>Abrir módulo</Text>
          </Pressable>
        ))}
      </View>

      <Card>
        <View style={styles.inlineBetween}>
          <Text style={styles.sectionTitle}>Categorías con mayor gasto</Text>
          <Chip label="Top 4" active tone="warning" />
        </View>

        {topCategories.length === 0 ? (
          <Text style={styles.helperText}>Aún no hay gastos registrados en este mes.</Text>
        ) : (
          topCategories.map((item) => {
            const relative = topCategories[0]?.total ? Math.round((item.total / topCategories[0].total) * 100) : 0;
            return (
              <View key={item.name} style={{ gap: 8 }}>
                <View style={styles.inlineBetween}>
                  <Text style={styles.rowTitle}>{item.name}</Text>
                  <Text style={styles.rowValue}>{money(item.total)}</Text>
                </View>
                <ProgressBar value={relative} tone="warning" />
              </View>
            );
          })
        )}
      </Card>

      <Card>
        <View style={styles.inlineBetween}>
          <Text style={styles.sectionTitle}>Últimos movimientos del mes</Text>
          <SecondaryButton label="Ir al módulo" icon="repeat" onPress={() => navigation.navigate('MovimientosTab')} />
        </View>

        {recentMovements.length === 0 ? (
          <Text style={styles.helperText}>Agrega ingresos o gastos para empezar a ver movimiento real en tu panel.</Text>
        ) : (
          recentMovements.map((item) => (
            <View key={item.id} style={styles.movementRow}>
              <View style={[styles.typeDot, item.type === 'income' ? styles.dotIncome : styles.dotExpense]} />
              <View style={{ flex: 1, gap: 4 }}>
                <Text numberOfLines={1} style={styles.rowTitle}>{item.concept}</Text>
                <Text style={styles.rowMeta}>{item.date} • {categoryNameById(item.categoryId)}</Text>
              </View>
              <Text style={[styles.rowValue, { color: item.type === 'income' ? palette.success : palette.danger }]}> 
                {item.type === 'income' ? '+ ' : '- '}{money(item.amount)}
              </Text>
            </View>
          ))
        )}
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: {
    gap: spacing.lg,
  },
  heroCard: {
    backgroundColor: '#0f2140',
    borderColor: '#17315d',
  },
  heroTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  heroEyebrow: {
    color: '#b3c5ff',
    fontWeight: '800',
    fontSize: typography.small,
    textTransform: 'uppercase',
    letterSpacing: 0.8,
  },
  heroTitle: {
    color: palette.white,
    fontWeight: '900',
    fontSize: typography.hero,
  },
  heroSubtitle: {
    color: '#d7e2ff',
    lineHeight: 20,
    fontWeight: '600',
  },
  heroMetrics: {
    flexDirection: 'row',
    gap: spacing.md,
    flexWrap: 'wrap',
  },
  heroActions: {
    flexDirection: 'row',
    gap: spacing.sm,
    flexWrap: 'wrap',
  },
  logo: {
    width: 68,
    height: 68,
  },
  monthHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  monthIconButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#d7e1ef',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: palette.surface,
  },
  monthTitle: {
    color: palette.text,
    fontWeight: '900',
    fontSize: typography.h2,
    textTransform: 'capitalize',
  },
  monthSubtitle: {
    color: palette.textSoft,
    fontWeight: '600',
  },
  statsGrid: {
    flexDirection: 'row',
    gap: spacing.sm,
    flexWrap: 'wrap',
  },
  sectionTitle: {
    color: palette.text,
    fontWeight: '900',
    fontSize: typography.h3,
  },
  sectionValue: {
    color: palette.primary,
    fontWeight: '900',
    fontSize: typography.body,
  },
  helperText: {
    color: palette.textSoft,
    fontWeight: '600',
    lineHeight: 20,
  },
  inlineBetween: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: spacing.md,
  },
  quickGrid: {
    flexDirection: 'row',
    gap: spacing.md,
    flexWrap: 'wrap',
  },
  quickCard: {
    flex: 1,
    minWidth: 150,
    backgroundColor: palette.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: '#d7e1ef',
    padding: spacing.lg,
    gap: spacing.sm,
  },
  quickIconWrap: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: palette.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  quickTitle: {
    color: palette.text,
    fontWeight: '900',
    fontSize: typography.h3,
  },
  quickHint: {
    color: palette.textSoft,
    fontWeight: '700',
  },
  movementRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: 8,
  },
  typeDot: {
    width: 12,
    height: 12,
    borderRadius: 6,
  },
  dotIncome: {
    backgroundColor: palette.success,
  },
  dotExpense: {
    backgroundColor: palette.danger,
  },
  rowTitle: {
    color: palette.text,
    fontWeight: '800',
  },
  rowMeta: {
    color: palette.textSoft,
    fontWeight: '600',
    fontSize: typography.small,
  },
  rowValue: {
    fontWeight: '900',
  },
});
