import { useCallback, useMemo, useState } from 'react';
import { Alert, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { addGoal, deleteGoal, getGoals, updateGoal } from '../storage/db';
import { clamp, money } from '../utils/format';
import { Card, EmptyState, ModalSheet, PageHeader, PrimaryButton, ProgressBar, Screen, SecondaryButton, StatCard, TextField } from '../ui/kit';
import { palette, spacing, typography } from '../theme/tokens';

export default function GoalsScreen() {
  const [goals, setGoals] = useState([]);
  const [open, setOpen] = useState(false);
  const [progressOpen, setProgressOpen] = useState(false);
  const [selectedGoal, setSelectedGoal] = useState(null);
  const [name, setName] = useState('');
  const [target, setTarget] = useState('');
  const [progressValue, setProgressValue] = useState('');
  const [progressMode, setProgressMode] = useState('add');

  const load = useCallback(async () => {
    setGoals(await getGoals());
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  const totals = useMemo(() => ({
    current: goals.reduce((acc, item) => acc + Number(item.current || 0), 0),
    target: goals.reduce((acc, item) => acc + Number(item.target || 0), 0),
  }), [goals]);

  const openCreate = () => {
    setName('');
    setTarget('');
    setOpen(true);
  };

  const save = async () => {
    const parsedTarget = Number(target);
    if (!name.trim()) return Alert.alert('Falta nombre', 'Escribe el nombre de la meta.');
    if (!Number.isFinite(parsedTarget) || parsedTarget <= 0) return Alert.alert('Monto inválido', 'La meta debe ser mayor a 0.');

    await addGoal(name.trim(), Number(parsedTarget.toFixed(2)));
    setOpen(false);
    await load();
  };

  const openProgress = (goal, mode) => {
    setSelectedGoal(goal);
    setProgressMode(mode);
    setProgressValue(mode === 'set' ? String(goal.current || 0) : '');
    setProgressOpen(true);
  };

  const saveProgress = async () => {
    const amount = Number(progressValue);
    if (!selectedGoal) return;
    if (!Number.isFinite(amount) || amount < 0 || (progressMode === 'add' && amount === 0)) {
      return Alert.alert('Monto inválido', progressMode === 'add' ? 'Debe ser mayor a 0.' : 'Debe ser 0 o mayor.');
    }

    const nextCurrent = progressMode === 'add'
      ? Number(((selectedGoal.current || 0) + amount).toFixed(2))
      : Number(amount.toFixed(2));

    await updateGoal(selectedGoal.id, { current: nextCurrent });
    setProgressOpen(false);
    setSelectedGoal(null);
    setProgressValue('');
    await load();
  };

  const remove = (goal) => {
    Alert.alert('Eliminar meta', '¿Quieres eliminar esta meta?', [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Eliminar',
        style: 'destructive',
        onPress: async () => {
          await deleteGoal(goal.id);
          await load();
        },
      },
    ]);
  };

  return (
    <Screen scroll>
      <PageHeader title="Metas de ahorro" subtitle="Lleva seguimiento a objetivos y registra avances parciales o ajustes totales." right={<PrimaryButton label="Agregar" icon="plus" onPress={openCreate} />} />

      <Card>
        <View style={styles.statsGrid}>
          <StatCard label="Ahorro acumulado" value={money(totals.current)} tone="success" />
          <StatCard label="Objetivo total" value={money(totals.target)} tone="info" />
        </View>
      </Card>

      {goals.length === 0 ? (
        <EmptyState icon="target" title="Aún no tienes metas" description="Crear metas hace que tu app se sienta útil, no solo como un registro de gastos." actionLabel="Crear meta" onAction={openCreate} />
      ) : (
        goals.map((goal) => {
          const progress = goal.target ? clamp(Math.round(((goal.current || 0) / goal.target) * 100), 0, 100) : 0;
          return (
            <Card key={goal.id}>
              <View style={styles.rowHead}>
                <View style={{ flex: 1, gap: 4 }}>
                  <Text style={styles.title}>{goal.name}</Text>
                  <Text style={styles.subtitle}>{money(goal.current || 0)} guardados de {money(goal.target || 0)}</Text>
                </View>
                <Text style={styles.progressLabel}>{progress}%</Text>
              </View>
              <ProgressBar value={progress} tone={progress >= 100 ? 'success' : 'primary'} />
              <View style={styles.actionsRow}>
                <SecondaryButton label="Sumar ahorro" onPress={() => openProgress(goal, 'add')} icon="plus-circle" />
                <SecondaryButton label="Ajustar total" onPress={() => openProgress(goal, 'set')} icon="edit-2" />
                <SecondaryButton label="Eliminar" onPress={() => remove(goal)} icon="trash-2" danger />
              </View>
            </Card>
          );
        })
      )}

      <ModalSheet
        visible={open}
        onClose={() => setOpen(false)}
        title="Nueva meta"
        subtitle="Define objetivos específicos para que la app ayude a tomar decisiones reales."
        footer={
          <View style={styles.modalFooter}>
            <SecondaryButton label="Cancelar" onPress={() => setOpen(false)} />
            <PrimaryButton label="Guardar" onPress={save} icon="save" />
          </View>
        }
      >
        <View style={styles.modalBody}>
          <TextField label="Nombre de la meta" value={name} onChangeText={setName} placeholder="Viaje, emergencia, laptop…" />
          <TextField label="Monto objetivo" value={target} onChangeText={setTarget} keyboardType="numeric" placeholder="10000" />
        </View>
      </ModalSheet>

      <ModalSheet
        visible={progressOpen}
        onClose={() => setProgressOpen(false)}
        title={progressMode === 'add' ? 'Registrar ahorro' : 'Ajustar progreso'}
        subtitle={selectedGoal ? selectedGoal.name : ''}
        footer={
          <View style={styles.modalFooter}>
            <SecondaryButton label="Cancelar" onPress={() => setProgressOpen(false)} />
            <PrimaryButton label="Guardar avance" onPress={saveProgress} icon="check" />
          </View>
        }
      >
        <View style={styles.modalBody}>
          <TextField
            label={progressMode === 'add' ? 'Monto a sumar' : 'Monto acumulado'}
            value={progressValue}
            onChangeText={setProgressValue}
            keyboardType="numeric"
            placeholder="0.00"
          />
        </View>
      </ModalSheet>
    </Screen>
  );
}

const styles = StyleSheet.create({
  statsGrid: {
    flexDirection: 'row',
    gap: spacing.sm,
    flexWrap: 'wrap',
  },
  rowHead: {
    flexDirection: 'row',
    gap: spacing.md,
    alignItems: 'center',
  },
  title: {
    color: palette.text,
    fontWeight: '900',
    fontSize: typography.h3,
  },
  subtitle: {
    color: palette.textSoft,
    fontWeight: '700',
  },
  progressLabel: {
    color: palette.primary,
    fontWeight: '900',
    fontSize: typography.h3,
  },
  actionsRow: {
    flexDirection: 'row',
    gap: spacing.sm,
    flexWrap: 'wrap',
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
});
