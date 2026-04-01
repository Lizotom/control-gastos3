import { useCallback, useMemo, useState } from 'react';
import { Alert, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { deleteBudget, getBudgets, getCategories, getTransactions, upsertBudget } from '../storage/db';
import { money } from '../utils/format';
import { Card, Chip, EmptyState, ListRow, ModalSheet, PageHeader, PrimaryButton, ProgressBar, Screen, SecondaryButton, StatCard, TextField } from '../ui/kit';
import { palette, spacing, typography } from '../theme/tokens';

const MONTHS = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];

export default function BudgetsScreen() {
  const [budgets, setBudgets] = useState([]);
  const [categories, setCategories] = useState([]);
  const [transactions, setTransactions] = useState([]);
  const [open, setOpen] = useState(false);
  const [year, setYear] = useState(String(new Date().getFullYear()));
  const [month, setMonth] = useState(String(new Date().getMonth() + 1));
  const [categoryId, setCategoryId] = useState(null);
  const [limit, setLimit] = useState('');

  const load = useCallback(async () => {
    const [budgetRows, categoryRows, transactionRows] = await Promise.all([getBudgets(), getCategories(), getTransactions()]);
    setBudgets(budgetRows);
    setCategories(categoryRows);
    setTransactions(transactionRows);
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  const categoryNameById = useMemo(() => {
    const map = new Map(categories.map((item) => [item.id, item.name]));
    return (id) => (id ? map.get(id) || 'Categoría' : 'Categoría');
  }, [categories]);

  const enrichedBudgets = useMemo(() => {
    return budgets
      .map((item) => {
        const spent = transactions
          .filter((tx) => tx.type === 'expense' && Number(String(tx.date).slice(0, 4)) === item.year && Number(String(tx.date).slice(5, 7)) === item.month && tx.categoryId === item.categoryId)
          .reduce((acc, tx) => acc + Number(tx.amount || 0), 0);
        const usage = item.limit ? Math.round((spent / item.limit) * 100) : 0;
        return {
          ...item,
          spent,
          usage,
        };
      })
      .sort((a, b) => `${b.year}-${String(b.month).padStart(2, '0')}`.localeCompare(`${a.year}-${String(a.month).padStart(2, '0')}`));
  }, [budgets, transactions]);

  const totals = useMemo(() => ({
    limit: enrichedBudgets.reduce((acc, item) => acc + Number(item.limit || 0), 0),
    spent: enrichedBudgets.reduce((acc, item) => acc + Number(item.spent || 0), 0),
  }), [enrichedBudgets]);

  const openCreate = () => {
    setYear(String(new Date().getFullYear()));
    setMonth(String(new Date().getMonth() + 1));
    setCategoryId(categories[0]?.id || null);
    setLimit('');
    setOpen(true);
  };

  const save = async () => {
    const parsedYear = Number(year);
    const parsedMonth = Number(month);
    const parsedLimit = Number(limit);
    if (!Number.isFinite(parsedYear) || parsedYear < 2024 || parsedYear > 2100) return Alert.alert('Año inválido', 'Usa un año válido.');
    if (!Number.isFinite(parsedMonth) || parsedMonth < 1 || parsedMonth > 12) return Alert.alert('Mes inválido', 'El mes debe estar entre 1 y 12.');
    if (!categoryId) return Alert.alert('Falta categoría', 'Selecciona una categoría.');
    if (!Number.isFinite(parsedLimit) || parsedLimit <= 0) return Alert.alert('Límite inválido', 'Debe ser mayor a 0.');

    await upsertBudget({
      year: parsedYear,
      month: parsedMonth,
      categoryId,
      limit: Number(parsedLimit.toFixed(2)),
    });
    setOpen(false);
    await load();
  };

  const remove = (item) => {
    Alert.alert('Eliminar presupuesto', '¿Quieres eliminar este presupuesto?', [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Eliminar',
        style: 'destructive',
        onPress: async () => {
          await deleteBudget(item.id);
          await load();
        },
      },
    ]);
  };

  return (
    <Screen scroll>
      <PageHeader
        title="Presupuestos"
        subtitle="Define límites por categoría y compara contra el gasto real de cada mes."
        right={<PrimaryButton label="Agregar" icon="plus" onPress={openCreate} />}
      />

      <Card>
        <View style={styles.statsGrid}>
          <StatCard label="Límites definidos" value={money(totals.limit)} tone="info" />
          <StatCard label="Gasto registrado" value={money(totals.spent)} tone="warning" />
        </View>
      </Card>

      {enrichedBudgets.length === 0 ? (
        <EmptyState icon="pie-chart" title="No hay presupuestos" description="Define límites por categoría para controlar mejor tu consumo mensual." actionLabel="Crear presupuesto" onAction={openCreate} />
      ) : (
        enrichedBudgets.map((item) => (
          <Card key={item.id}>
            <View style={styles.rowHead}>
              <View style={{ flex: 1, gap: 4 }}>
                <Text style={styles.cardTitle}>{categoryNameById(item.categoryId)}</Text>
                <Text style={styles.cardSubtitle}>{MONTHS[item.month - 1]} {item.year}</Text>
              </View>
              <Chip label={item.usage >= 90 ? 'Crítico' : item.usage >= 70 ? 'Atención' : 'Saludable'} active tone={item.usage >= 90 ? 'warning' : 'success'} />
            </View>

            <View style={styles.inlineBetween}>
              <Text style={styles.helperText}>Consumido</Text>
              <Text style={styles.helperText}>{money(item.spent)} / {money(item.limit)}</Text>
            </View>
            <ProgressBar value={Math.min(item.usage, 100)} tone={item.usage >= 90 ? 'danger' : item.usage >= 70 ? 'warning' : 'success'} />
            <Text style={styles.helperText}>{item.usage}% del límite utilizado</Text>

            <View style={styles.actionsRow}>
              <SecondaryButton label="Eliminar" onPress={() => remove(item)} icon="trash-2" danger />
            </View>
          </Card>
        ))
      )}

      <ModalSheet
        visible={open}
        onClose={() => setOpen(false)}
        title="Nuevo presupuesto"
        subtitle="Si ya existe uno para el mismo mes y categoría, se actualiza el límite."
        footer={
          <View style={styles.modalFooter}>
            <SecondaryButton label="Cancelar" onPress={() => setOpen(false)} />
            <PrimaryButton label="Guardar" onPress={save} icon="save" />
          </View>
        }
      >
        <View style={styles.modalBody}>
          <View style={styles.doubleField}>
            <TextField label="Año" value={year} onChangeText={setYear} keyboardType="numeric" placeholder="2026" style={{ flex: 1 }} />
            <TextField label="Mes" value={month} onChangeText={setMonth} keyboardType="numeric" placeholder="1-12" style={{ flex: 1 }} />
          </View>
          <TextField label="Límite mensual" value={limit} onChangeText={setLimit} keyboardType="numeric" placeholder="2500" />
          <Text style={styles.label}>Categoría</Text>
          <View style={styles.chipRow}>
            {categories.map((item) => (
              <Chip key={item.id} label={item.name} active={categoryId === item.id} onPress={() => setCategoryId(item.id)} />
            ))}
          </View>
        </View>
      </ModalSheet>
    </Screen>
  );
}

const styles = StyleSheet.create({
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  rowHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  cardTitle: {
    color: palette.text,
    fontWeight: '900',
    fontSize: typography.h3,
  },
  cardSubtitle: {
    color: palette.textSoft,
    fontWeight: '700',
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
  actionsRow: {
    alignItems: 'flex-end',
  },
  modalBody: {
    gap: spacing.md,
    paddingBottom: spacing.sm,
  },
  modalFooter: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: spacing.sm,
  },
  doubleField: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  label: {
    color: palette.text,
    fontWeight: '800',
    fontSize: typography.small,
  },
});
