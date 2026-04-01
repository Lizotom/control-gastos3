import { useCallback, useMemo, useState } from 'react';
import { Alert, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { addRecurring, deleteRecurring, generateRecurringForMonth, getCategories, getRecurring, updateRecurring } from '../storage/db';
import { money } from '../utils/format';
import { Card, Chip, EmptyState, ListRow, ModalSheet, PageHeader, PrimaryButton, Screen, SecondaryButton, TextField } from '../ui/kit';
import { palette, spacing, typography } from '../theme/tokens';

export default function RecurringScreen() {
  const [rules, setRules] = useState([]);
  const [categories, setCategories] = useState([]);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [concept, setConcept] = useState('');
  const [amount, setAmount] = useState('');
  const [day, setDay] = useState('1');
  const [type, setType] = useState('expense');
  const [categoryId, setCategoryId] = useState(null);

  const load = useCallback(async () => {
    const [ruleRows, categoryRows] = await Promise.all([getRecurring(), getCategories()]);
    setRules(ruleRows);
    setCategories(categoryRows);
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

  const openCreate = () => {
    setEditing(null);
    setConcept('');
    setAmount('');
    setDay('1');
    setType('expense');
    setCategoryId(categories[0]?.id || null);
    setOpen(true);
  };

  const openEdit = (rule) => {
    setEditing(rule);
    setConcept(rule.concept || '');
    setAmount(String(rule.amount || ''));
    setDay(String(rule.day || '1'));
    setType(rule.type || 'expense');
    setCategoryId(rule.categoryId || null);
    setOpen(true);
  };

  const save = async () => {
    const parsedAmount = Number(amount);
    const parsedDay = Number(day);
    if (!concept.trim()) return Alert.alert('Falta concepto', 'Escribe el nombre del movimiento recurrente.');
    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) return Alert.alert('Monto inválido', 'El monto debe ser mayor a 0.');
    if (!Number.isFinite(parsedDay) || parsedDay < 1 || parsedDay > 28) return Alert.alert('Día inválido', 'Usa un día entre 1 y 28.');

    const payload = {
      concept: concept.trim(),
      amount: Number(parsedAmount.toFixed(2)),
      day: parsedDay,
      type,
      categoryId,
      frequency: 'monthly',
    };

    if (editing) await updateRecurring(editing.id, payload);
    else await addRecurring(payload);

    setOpen(false);
    await load();
  };

  const generateMonth = async () => {
    const now = new Date();
    const count = await generateRecurringForMonth(now.getFullYear(), now.getMonth() + 1);
    Alert.alert('Recurrencias procesadas', `${count} movimientos generados para este mes.`);
  };

  const remove = (rule) => {
    Alert.alert('Eliminar regla', '¿Quieres eliminar esta recurrencia?', [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Eliminar',
        style: 'destructive',
        onPress: async () => {
          await deleteRecurring(rule.id);
          await load();
        },
      },
    ]);
  };

  return (
    <Screen scroll>
      <PageHeader
        title="Recurrencias"
        subtitle="Automatiza pagos fijos, ingresos periódicos o suscripciones mensuales."
        right={<PrimaryButton label="Agregar" icon="plus" onPress={openCreate} />}
      />

      <Card>
        <Text style={styles.helperText}>Genera una sola vez los movimientos del mes actual sin duplicados por fecha y regla.</Text>
        <SecondaryButton label="Procesar recurrencias de este mes" onPress={generateMonth} icon="refresh-cw" />
      </Card>

      {rules.length === 0 ? (
        <EmptyState icon="refresh-cw" title="No hay reglas recurrentes" description="Úsalas para que tu app sí haga trabajo útil y no solo registro manual." actionLabel="Crear regla" onAction={openCreate} />
      ) : (
        rules.map((rule) => (
          <ListRow
            key={rule.id}
            title={rule.concept}
            subtitle={`${rule.type === 'income' ? 'Ingreso' : 'Gasto'} • ${categoryNameById(rule.categoryId)} • Día ${rule.day}`}
            right={
              <View style={styles.rightSide}>
                <Text style={styles.amount}>{money(rule.amount)}</Text>
                <View style={styles.actionsRow}>
                  <SecondaryButton label="Editar" onPress={() => openEdit(rule)} icon="edit-2" style={styles.inlineButton} />
                  <SecondaryButton label="Eliminar" onPress={() => remove(rule)} icon="trash-2" style={styles.inlineButton} danger />
                </View>
              </View>
            }
          />
        ))
      )}

      <ModalSheet
        visible={open}
        onClose={() => setOpen(false)}
        title={editing ? 'Editar recurrencia' : 'Nueva recurrencia'}
        subtitle="Piensa en renta, colegiatura, suscripciones o un ingreso fijo mensual."
        footer={
          <View style={styles.modalFooter}>
            <SecondaryButton label="Cancelar" onPress={() => setOpen(false)} />
            <PrimaryButton label="Guardar" onPress={save} icon="save" />
          </View>
        }
      >
        <View style={styles.modalBody}>
          <View style={styles.chipRow}>
            <Chip label="Gasto" active={type === 'expense'} onPress={() => setType('expense')} tone="warning" />
            <Chip label="Ingreso" active={type === 'income'} onPress={() => setType('income')} tone="success" />
          </View>
          <TextField label="Concepto" value={concept} onChangeText={setConcept} placeholder="Renta, Spotify, sueldo…" />
          <TextField label="Monto" value={amount} onChangeText={setAmount} keyboardType="numeric" placeholder="3500" />
          <TextField label="Día del mes" value={day} onChangeText={setDay} keyboardType="numeric" helper="Usa 1 a 28 para evitar meses irregulares" placeholder="1" />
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
  helperText: {
    color: palette.textSoft,
    lineHeight: 20,
    fontWeight: '600',
  },
  rightSide: {
    alignItems: 'flex-end',
    gap: spacing.sm,
  },
  amount: {
    color: palette.text,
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
