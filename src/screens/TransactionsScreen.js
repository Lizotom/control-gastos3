import { useCallback, useMemo, useState } from 'react';
import { Alert, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { addTransaction, deleteTransaction, getCategories, getTransactions, updateTransaction } from '../storage/db';
import { formatIsoDate, money, todayISO } from '../utils/format';
import { Card, Chip, EmptyState, ListRow, ModalSheet, PageHeader, PrimaryButton, Screen, SecondaryButton, StatCard, TextField } from '../ui/kit';
import { palette, spacing, typography } from '../theme/tokens';

export default function TransactionsScreen() {
  const [transactions, setTransactions] = useState([]);
  const [categories, setCategories] = useState([]);
  const [query, setQuery] = useState('');
  const [type, setType] = useState('all');
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(null);

  const [concept, setConcept] = useState('');
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState(todayISO());
  const [categoryId, setCategoryId] = useState(null);
  const [transactionType, setTransactionType] = useState('expense');

  const load = useCallback(async () => {
    const [tx, cats] = await Promise.all([getTransactions(), getCategories()]);
    setTransactions(tx);
    setCategories(cats);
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

  const filtered = useMemo(() => {
    const cleanQuery = query.trim().toLowerCase();
    return transactions
      .filter((item) => (type === 'all' ? true : item.type === type))
      .filter((item) => {
        if (!cleanQuery) return true;
        return [item.concept, item.date, categoryNameById(item.categoryId)]
          .filter(Boolean)
          .some((value) => String(value).toLowerCase().includes(cleanQuery));
      })
      .sort((a, b) => (a.date < b.date ? 1 : -1));
  }, [transactions, type, query, categoryNameById]);

  const totals = useMemo(() => ({
    income: filtered.filter((item) => item.type === 'income').reduce((acc, item) => acc + Number(item.amount || 0), 0),
    expense: filtered.filter((item) => item.type === 'expense').reduce((acc, item) => acc + Number(item.amount || 0), 0),
  }), [filtered]);

  const resetForm = () => {
    setEditing(null);
    setConcept('');
    setAmount('');
    setDate(todayISO());
    setCategoryId(categories[0]?.id || null);
    setTransactionType('expense');
  };

  const openCreate = () => {
    resetForm();
    setOpen(true);
  };

  const openEdit = (item) => {
    setEditing(item);
    setConcept(item.concept || '');
    setAmount(String(item.amount || ''));
    setDate(item.date || todayISO());
    setCategoryId(item.categoryId || null);
    setTransactionType(item.type || 'expense');
    setOpen(true);
  };

  const save = async () => {
    const cleanConcept = concept.trim();
    const numericAmount = Number(amount);
    if (!cleanConcept) return Alert.alert('Falta concepto', 'Escribe el concepto del movimiento.');
    if (!Number.isFinite(numericAmount) || numericAmount <= 0) return Alert.alert('Monto inválido', 'El monto debe ser mayor a 0.');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return Alert.alert('Fecha inválida', 'Usa formato YYYY-MM-DD.');

    const payload = {
      concept: cleanConcept,
      amount: Number(numericAmount.toFixed(2)),
      date,
      categoryId,
      type: transactionType,
    };

    if (editing) await updateTransaction(editing.id, payload);
    else await addTransaction(payload);

    setOpen(false);
    resetForm();
    await load();
  };

  const remove = (item) => {
    Alert.alert('Eliminar movimiento', '¿Quieres eliminar este movimiento?', [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Eliminar',
        style: 'destructive',
        onPress: async () => {
          await deleteTransaction(item.id);
          await load();
        },
      },
    ]);
  };

  return (
    <Screen scroll>
      <PageHeader
        title="Movimientos"
        subtitle="Registra ingresos y gastos con filtros claros y edición rápida."
        right={<PrimaryButton label="Agregar" icon="plus" onPress={openCreate} />}
      />

      <Card>
        <TextField label="Buscar movimiento" value={query} onChangeText={setQuery} placeholder="Concepto, categoría o fecha" />
        <View style={styles.chipRow}>
          <Chip label="Todos" active={type === 'all'} onPress={() => setType('all')} />
          <Chip label="Ingresos" active={type === 'income'} onPress={() => setType('income')} tone="success" />
          <Chip label="Gastos" active={type === 'expense'} onPress={() => setType('expense')} tone="warning" />
        </View>
        <View style={styles.statsGrid}>
          <StatCard label="Ingresos filtrados" value={money(totals.income)} tone="success" />
          <StatCard label="Gastos filtrados" value={money(totals.expense)} tone="danger" />
        </View>
      </Card>

      {filtered.length === 0 ? (
        <EmptyState icon="repeat" title="Todavía no hay movimientos" description="Empieza con un ingreso o gasto para ver reportes y presupuestos reales." actionLabel="Agregar movimiento" onAction={openCreate} />
      ) : (
        filtered.map((item) => (
          <ListRow
            key={item.id}
            title={item.concept}
            subtitle={`${formatIsoDate(item.date)} • ${categoryNameById(item.categoryId)}`}
            right={
              <>
                <Text style={[styles.amount, { color: item.type === 'income' ? palette.success : palette.danger }]}>
                  {item.type === 'income' ? '+ ' : '- '}{money(item.amount)}
                </Text>
                <View style={styles.actionsRow}>
                  <SecondaryButton label="Editar" onPress={() => openEdit(item)} icon="edit-2" style={styles.inlineButton} />
                  <SecondaryButton label="Eliminar" onPress={() => remove(item)} icon="trash-2" style={styles.inlineButton} danger />
                </View>
              </>
            }
          />
        ))
      )}

      <ModalSheet
        visible={open}
        onClose={() => setOpen(false)}
        title={editing ? 'Editar movimiento' : 'Nuevo movimiento'}
        subtitle="Valida el tipo, la fecha y la categoría para mantener reportes consistentes."
        footer={
          <View style={styles.modalFooter}>
            <SecondaryButton label="Cancelar" onPress={() => setOpen(false)} />
            <PrimaryButton label="Guardar" onPress={save} icon="save" />
          </View>
        }
      >
        <View style={styles.modalBody}>
          <View style={styles.chipRow}>
            <Chip label="Gasto" active={transactionType === 'expense'} onPress={() => setTransactionType('expense')} tone="warning" />
            <Chip label="Ingreso" active={transactionType === 'income'} onPress={() => setTransactionType('income')} tone="success" />
          </View>

          <TextField label="Concepto" value={concept} onChangeText={setConcept} placeholder="Ej. Supermercado" />
          <TextField label="Monto" value={amount} onChangeText={setAmount} placeholder="Ej. 350.00" keyboardType="numeric" />
          <TextField label="Fecha" value={date} onChangeText={setDate} helper="Formato requerido: YYYY-MM-DD" placeholder="2026-03-31" />

          <Text style={styles.label}>Categoría</Text>
          <View style={styles.chipRow}>
            <Chip label="Sin categoría" active={!categoryId} onPress={() => setCategoryId(null)} />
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
  chipRow: {
    flexDirection: 'row',
    gap: spacing.sm,
    flexWrap: 'wrap',
  },
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  amount: {
    fontWeight: '900',
    fontSize: typography.body,
  },
  actionsRow: {
    flexDirection: 'row',
    gap: spacing.xs,
    flexWrap: 'wrap',
    justifyContent: 'flex-end',
  },
  inlineButton: {
    minHeight: 38,
    paddingHorizontal: 10,
  },
  modalBody: {
    gap: spacing.md,
    paddingBottom: spacing.sm,
  },
  modalFooter: {
    flexDirection: 'row',
    gap: spacing.sm,
    justifyContent: 'flex-end',
  },
  label: {
    color: palette.text,
    fontWeight: '800',
    fontSize: typography.small,
  },
});
