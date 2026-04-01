import { useCallback, useState } from 'react';
import { Alert, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { addCategory, deleteCategory, getCategories, updateCategory } from '../storage/db';
import { Card, EmptyState, ListRow, ModalSheet, PageHeader, PrimaryButton, Screen, SecondaryButton, TextField } from '../ui/kit';
import { palette, spacing, typography } from '../theme/tokens';

export default function CategoriesScreen() {
  const [categories, setCategories] = useState([]);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [name, setName] = useState('');

  const load = useCallback(async () => {
    setCategories(await getCategories());
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  const openCreate = () => {
    setEditing(null);
    setName('');
    setOpen(true);
  };

  const openEdit = (item) => {
    setEditing(item);
    setName(item.name);
    setOpen(true);
  };

  const save = async () => {
    try {
      if (editing) await updateCategory(editing.id, name);
      else await addCategory(name);
      setOpen(false);
      await load();
    } catch (error) {
      Alert.alert('No se pudo guardar', error?.message || 'Intenta de nuevo.');
    }
  };

  const remove = (item) => {
    Alert.alert('Eliminar categoría', 'Los movimientos existentes quedarán como “Sin categoría”. ¿Continuar?', [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Eliminar',
        style: 'destructive',
        onPress: async () => {
          await deleteCategory(item.id);
          await load();
        },
      },
    ]);
  };

  return (
    <Screen scroll>
      <PageHeader title="Categorías" subtitle="Organiza tus gastos e ingresos con nombres claros y consistentes." right={<PrimaryButton label="Agregar" icon="plus" onPress={openCreate} />} />

      {categories.length === 0 ? (
        <EmptyState icon="tag" title="No hay categorías" description="Crea categorías para mejorar filtros, reportes y presupuestos." actionLabel="Crear categoría" onAction={openCreate} />
      ) : (
        categories.map((item) => (
          <ListRow
            key={item.id}
            title={item.name}
            subtitle="Se usa en filtros, reportes y presupuestos."
            right={
              <View style={styles.actionsRow}>
                <SecondaryButton label="Editar" onPress={() => openEdit(item)} icon="edit-2" style={styles.inlineButton} />
                <SecondaryButton label="Eliminar" onPress={() => remove(item)} icon="trash-2" style={styles.inlineButton} danger />
              </View>
            }
          />
        ))
      )}

      <ModalSheet
        visible={open}
        onClose={() => setOpen(false)}
        title={editing ? 'Editar categoría' : 'Nueva categoría'}
        subtitle="Usa nombres cortos y claros para que la experiencia sea más legible en móvil."
        footer={
          <View style={styles.modalFooter}>
            <SecondaryButton label="Cancelar" onPress={() => setOpen(false)} />
            <PrimaryButton label="Guardar" onPress={save} icon="save" />
          </View>
        }
      >
        <Card>
          <Text style={styles.helper}>Ejemplos: Alimentación, Transporte, Servicios, Ocio.</Text>
          <TextField label="Nombre" value={name} onChangeText={setName} placeholder="Gasolina" />
        </Card>
      </ModalSheet>
    </Screen>
  );
}

const styles = StyleSheet.create({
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
  modalFooter: {
    flexDirection: 'row',
    gap: spacing.sm,
    justifyContent: 'flex-end',
  },
  helper: {
    color: palette.textSoft,
    fontWeight: '600',
    lineHeight: 20,
  },
});
