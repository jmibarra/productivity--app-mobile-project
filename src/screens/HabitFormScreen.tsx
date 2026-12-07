import React, { useState } from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { createHabit, deleteHabit, updateHabit } from '../services/api';
import { RootStackParamList } from '../types/api';
import { colors, radius, spacing, typography } from '../theme/tokens';
import { AppButton } from '../components/ui/AppButton';
import { AppInput } from '../components/ui/AppInput';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { ErrorBanner } from '../components/ui/ErrorBanner';

type Props = NativeStackScreenProps<RootStackParamList, 'HabitForm'>;

const HabitFormScreen: React.FC<Props> = ({ navigation, route }) => {
    const existingHabit = route.params?.habit;
    const [name, setName] = useState(existingHabit?.name || '');
    const [description, setDescription] = useState(existingHabit?.description || '');
    const [icon, setIcon] = useState(existingHabit?.icon || 'check');
    const [goalType, setGoalType] = useState<'daily' | 'quantity'>(existingHabit?.goal.type || 'daily');
    const [target, setTarget] = useState(String(existingHabit?.goal.target || 1));
    const [frequencyType, setFrequencyType] = useState<'daily' | 'weekly' | 'interval'>(
        existingHabit?.frequency.type || 'daily'
    );
    const [saving, setSaving] = useState(false);
    const [deleting, setDeleting] = useState(false);
    const [confirmDelete, setConfirmDelete] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const handleSave = async () => {
        const numericTarget = Number(target);
        if (!name.trim() || !numericTarget || numericTarget <= 0) {
            setError('Nombre y objetivo mayor a 0 son obligatorios.');
            return;
        }
        setSaving(true);
        setError(null);
        const payload = {
            name: name.trim(),
            description: description.trim() || undefined,
            icon,
            goal: { type: goalType, target: numericTarget },
            frequency: { type: frequencyType },
        };

        try {
            if (existingHabit) {
                await updateHabit(existingHabit._id, payload);
            } else {
                await createHabit(payload);
            }
            navigation.goBack();
        } catch {
            setError('No se pudo guardar el hábito.');
        } finally {
            setSaving(false);
        }
    };

    const handleDelete = async () => {
        if (!existingHabit) return;
        setDeleting(true);
        try {
            await deleteHabit(existingHabit._id);
            setConfirmDelete(false);
            navigation.goBack();
        } catch {
            setError('No se pudo eliminar el hábito.');
        } finally {
            setDeleting(false);
        }
    };

    return (
        <SafeAreaView style={styles.safe}>
            <View style={styles.header}>
                <TouchableOpacity onPress={() => navigation.goBack()}>
                    <Text style={styles.cancelText}>Cancelar</Text>
                </TouchableOpacity>
                <Text style={styles.headerTitle}>{existingHabit ? 'Editar hábito' : 'Nuevo hábito'}</Text>
                <View style={{ width: 60 }} />
            </View>

            <ScrollView contentContainerStyle={styles.content}>
                <ErrorBanner message={error} />

                <AppInput label="Nombre" placeholder="Leer 20 páginas" value={name} onChangeText={setName} />
                <AppInput label="Descripción" placeholder="Opcional..." value={description} onChangeText={setDescription} />
                <AppInput label="Ícono" placeholder="check, water, book..." value={icon} onChangeText={setIcon} />
                <AppInput label="Objetivo numérico" keyboardType="numeric" value={target} onChangeText={setTarget} />

                <Text style={styles.label}>Tipo de meta</Text>
                <View style={styles.row}>
                    {(['daily', 'quantity'] as const).map((t) => (
                        <TouchableOpacity
                            key={t}
                            style={[styles.pill, goalType === t && styles.pillActive]}
                            onPress={() => setGoalType(t)}
                        >
                            <Text style={[styles.pillText, goalType === t && styles.pillTextActive]}>
                                {t === 'daily' ? 'Diaria' : 'Cantidad'}
                            </Text>
                        </TouchableOpacity>
                    ))}
                </View>

                <Text style={styles.label}>Frecuencia</Text>
                <View style={styles.row}>
                    {(['daily', 'weekly', 'interval'] as const).map((f) => (
                        <TouchableOpacity
                            key={f}
                            style={[styles.pill, frequencyType === f && styles.pillActive]}
                            onPress={() => setFrequencyType(f)}
                        >
                            <Text style={[styles.pillText, frequencyType === f && styles.pillTextActive]}>
                                {f === 'daily' ? 'Diaria' : f === 'weekly' ? 'Semanal' : 'Intervalo'}
                            </Text>
                        </TouchableOpacity>
                    ))}
                </View>

                <View style={styles.actions}>
                    <AppButton title="Guardar hábito" loading={saving} onPress={handleSave} />
                    {existingHabit ? (
                        <AppButton title="Eliminar hábito" variant="danger" onPress={() => setConfirmDelete(true)} />
                    ) : null}
                </View>
            </ScrollView>

            <ConfirmDialog
                visible={confirmDelete}
                title="Eliminar hábito"
                message="Se eliminará el hábito junto con todos sus registros."
                confirmLabel="Eliminar"
                loading={deleting}
                onCancel={() => setConfirmDelete(false)}
                onConfirm={handleDelete}
            />
        </SafeAreaView>
    );
};

const styles = StyleSheet.create({
    safe: { flex: 1, backgroundColor: colors.bgCanvas },
    header: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        padding: spacing[4],
        backgroundColor: colors.bgSurface,
        borderBottomWidth: 1,
        borderBottomColor: colors.borderDefault,
    },
    cancelText: { fontSize: typography.sm, fontWeight: '600', color: colors.textSecondary },
    headerTitle: { fontSize: typography.base, fontWeight: '700', color: colors.textPrimary },
    content: { padding: spacing[4], gap: spacing[2] },
    label: { fontSize: typography.xs, fontWeight: '600', color: colors.textSecondary, marginTop: spacing[2] },
    row: { flexDirection: 'row', gap: spacing[2], marginVertical: spacing[2] },
    pill: {
        flex: 1,
        alignItems: 'center',
        paddingVertical: spacing[2],
        borderRadius: radius.md,
        borderWidth: 1,
        borderColor: colors.borderDefault,
        backgroundColor: colors.bgSurface,
    },
    pillActive: { borderColor: colors.accentPrimary, backgroundColor: colors.accentSoft },
    pillText: { fontSize: typography.sm, color: colors.textSecondary },
    pillTextActive: { color: colors.accentPrimary, fontWeight: '600' },
    actions: { marginTop: spacing[4], gap: spacing[3] },
});

export default HabitFormScreen;
