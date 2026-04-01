import { useCallback, useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { getBudgets, getCategories, getGoals, getTransactions } from '../storage/db';
import { groupTransactionsByCategory, isSameMonth, money, monthLabel, percent } from '../utils/format';
import { Card, Chip, EmptyState, PageHeader, ProgressBar, Screen, StatCard } from '../ui/kit';
import { palette, spacing, typography } from '../theme/tokens';

export default function ReportsScreen() {
  const today = useMemo(() => new Date(), []);
  const [selectedYear, setSelectedYear] = useState(today.getFullYear());
  const [selectedMonth, setSelectedMonth] = useState(today.getMonth());
  const [transactions, setTransactions] = useState([]);
  const [categories, setCategories] = useState([]);
  const [budgets, setBudgets] = useState([]);
  const [goals, setGoals] = useState([]);

  const load = useCallback(async () => {
    const [tx, cats, budgetRows, goalRows] = await Promise.all([getTransactions(), getCategories(), getBudgets(), getGoals()]);
    setTransactions(tx);
    setCategories(cats);
    setBudgets(budgetRows);
    setGoals(goalRows);
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  const categoryNameById = useMemo(() => {
    const map = new Map(categories.map((item) => [item.id, item.name]));
    return (id) => (id ? map.get(id) || 'Sin categoría' : 'Sin categoría');
  }, [categories]);

  const monthlyTransactions = useMemo(
    () => transactions.filter((item) => isSameMonth(item.date, selectedYear, selectedMonth)),
    [transactions, selectedYear, selectedMonth]
  );

  const incomes = useMemo(() => monthlyTransactions.filter((item) => item.type === 'income').reduce((acc, item) => acc + Number(item.amount || 0), 0), [monthlyTransactions]);
  const expenses = useMemo(() => monthlyTransactions.filter((item) => item.type === 'expense').reduce((acc, item) => acc + Number(item.amount || 0), 0), [monthlyTransactions]);
  const topCategories = useMemo(() => groupTransactionsByCategory(monthlyTransactions, categoryNameById).slice(0, 5), [monthlyTransactions, categoryNameById]);
  const budgetTotal = useMemo(() => budgets.filter((item) => item.year === selectedYear && item.month === selectedMonth + 1).reduce((acc, item) => acc + Number(item.limit || 0), 0), [budgets, selectedYear, selectedMonth]);
  const totalGoalCurrent = useMemo(() => goals.reduce((acc, item) => acc + Number(item.current || 0), 0), [goals]);
  const totalGoalTarget = useMemo(() => goals.reduce((acc, item) => acc + Number(item.target || 0), 0), [goals]);
  const savingRate = incomes ? percent(incomes - expenses, incomes) : 0;
  const budgetUsage = budgetTotal ? percent(expenses, budgetTotal) : 0;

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
    <Screen scroll>
      <PageHeader title="Reportes" subtitle="Interpretación clara de gasto, ahorro, presupuesto y metas." />

      <Card>
        <View style={styles.monthSwitch}>
          <Chip label="←" active onPress={() => shiftMonth(-1)} />
          <Text style={styles.monthLabel}>{monthLabel(selectedYear, selectedMonth)}</Text>
          <Chip label="→" active onPress={() => shiftMonth(1)} />
        </View>
        <View style={styles.statsGrid}>
          <StatCard label="Ingresos" value={money(incomes)} tone="success" />
          <StatCard label="Gastos" value={money(expenses)} tone="danger" />
          <StatCard label="Ahorro" value={money(incomes - expenses)} tone={incomes - expenses >= 0 ? 'info' : 'warning'} />
        </View>
      </Card>

      <Card>
        <Text style={styles.sectionTitle}>Indicadores del periodo</Text>
        <View style={styles.indicatorBlock}>
          <View style={styles.inlineBetween}>
            <Text style={styles.helperText}>Tasa de ahorro</Text>
            <Text style={styles.value}>{savingRate}%</Text>
          </View>
          <ProgressBar value={Math.max(0, Math.min(100, savingRate))} tone={savingRate >= 20 ? 'success' : savingRate >= 0 ? 'warning' : 'danger'} />
        </View>
        <View style={styles.indicatorBlock}>
          <View style={styles.inlineBetween}>
            <Text style={styles.helperText}>Uso del presupuesto</Text>
            <Text style={styles.value}>{budgetTotal ? `${budgetUsage}%` : 'Sin límite'}</Text>
          </View>
          <ProgressBar value={Math.min(100, budgetUsage)} tone={budgetUsage >= 90 ? 'danger' : budgetUsage >= 70 ? 'warning' : 'success'} />
          <Text style={styles.helperText}>{budgetTotal ? `${money(expenses)} de ${money(budgetTotal)}` : 'Define presupuestos para medir este KPI.'}</Text>
        </View>
        <View style={styles.indicatorBlock}>
          <View style={styles.inlineBetween}>
            <Text style={styles.helperText}>Avance global de metas</Text>
            <Text style={styles.value}>{totalGoalTarget ? `${percent(totalGoalCurrent, totalGoalTarget)}%` : '0%'}</Text>
          </View>
          <ProgressBar value={totalGoalTarget ? percent(totalGoalCurrent, totalGoalTarget) : 0} tone="primary" />
          <Text style={styles.helperText}>{money(totalGoalCurrent)} acumulados de {money(totalGoalTarget || 0)}</Text>
        </View>
      </Card>

      <Card>
        <Text style={styles.sectionTitle}>Gasto por categoría</Text>
        {topCategories.length === 0 ? (
          <EmptyState icon="bar-chart-2" title="Sin datos suficientes" description="Registra gastos para visualizar tendencias por categoría." />
        ) : (
          topCategories.map((item) => {
            const relative = topCategories[0]?.total ? Math.round((item.total / topCategories[0].total) * 100) : 0;
            return (
              <View key={item.name} style={styles.indicatorBlock}>
                <View style={styles.inlineBetween}>
                  <Text style={styles.helperText}>{item.name}</Text>
                  <Text style={styles.value}>{money(item.total)}</Text>
                </View>
                <ProgressBar value={relative} tone="warning" />
              </View>
            );
          })
        )}
      </Card>

      <Card>
        <Text style={styles.sectionTitle}>Lectura rápida</Text>
        <Text style={styles.paragraph}>
          {expenses === 0 && incomes === 0
            ? 'Este periodo aún no tiene movimientos. Para que los reportes sean útiles, registra ingresos y gastos reales.'
            : incomes >= expenses
              ? 'Tus ingresos del periodo cubren tus gastos. Aprovecha para empujar metas de ahorro y definir límites más finos por categoría.'
              : 'Tus gastos superan los ingresos del periodo. Revisa en qué categorías se concentra el consumo y ajusta tu presupuesto cuanto antes.'}
        </Text>
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  monthSwitch: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  monthLabel: {
    color: palette.text,
    fontWeight: '900',
    fontSize: typography.h2,
    textTransform: 'capitalize',
  },
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  sectionTitle: {
    color: palette.text,
    fontWeight: '900',
    fontSize: typography.h3,
  },
  indicatorBlock: {
    gap: 8,
  },
  inlineBetween: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: spacing.md,
  },
  helperText: {
    color: palette.textSoft,
    fontWeight: '600',
  },
  value: {
    color: palette.text,
    fontWeight: '900',
  },
  paragraph: {
    color: palette.textSoft,
    lineHeight: 22,
    fontWeight: '600',
  },
});
