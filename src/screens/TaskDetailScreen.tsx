import React, { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Switch, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { deleteTask, getLists, getTaskById, updateTask } from '../services/api';
import { RootStackParamList, Task, TaskList } from '../types/api';
import { colors, radius, spacing, typography } from '../theme/tokens';
import { AppButton } from '../components/ui/AppButton';
import { AppInput } from '../components/ui/AppInput';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { ErrorBanner } from '../components/ui/ErrorBanner';

type Props = NativeStackScreenProps<RootStackParamList, 'TaskDetail'>;

const TaskDetailScreen: React.FC<Props> = ({ route, navigation }) => {
    const { taskId, task: initialTask } = route.params;
    const [task, setTask] = useState<Task | null>(initialTask ?? null);
    const [title, setTitle] = useState(initialTask?.title || '');
    const [description, setDescription] = useState(initialTask?.description || '');
    const [completed, setCompleted] = useState(Boolean(initialTask?.completed));
    const [priority, setPriority] = useState<number>(initialTask?.priority || 2);
    const [dueDate, setDueDate] = useState(initialTask?.dueDate ? initialTask.dueDate.slice(0, 10) : '');
    const [listId, setListId] = useState<string | null>(initialTask?.list ?? null);
    const [lists, setLists] = useState<TaskList[]>([]);
    const [saving, setSaving] = useState(false);
    const [deleting, setDeleting] = useState(false);
    const [confirmDelete, setConfirmDelete] = useState(false);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        void getLists().then(setLists).catch(() => {});
        if (!initialTask) {
            void getTaskById(taskId)
                .then((loaded) => {
                    setTask(loaded);
                    setTitle(loaded.title);
                    setDescription(loaded.description || '');
                    setCompleted(loaded.completed);
                    setPriority(loaded.priority || 2);
                    setDueDate(loaded.dueDate ? loaded.dueDate.slice(0, 10) : '');
                    setListId(loaded.list ?? null);
                })
                .catch(() => setError('No se pudo cargar la tarea.'));
        }
    }, [taskId, initialTask]);

    const handleSave = async () => {
        if (!title.trim()) {
            setError('El título es obligatorio.');
            return;
        }
        setSaving(true);
        setError(null);
        try {
            await updateTask(taskId, {
                title: title.trim(),
                description: description.trim() || undefined,
                completed,
                priority,
                dueDate: dueDate.trim() || null,
                list: listId,
            });
            navigation.goBack();
        } catch {
            setError('No se pudo actualizar la tarea.');
        } finally {
            setSaving(false);
        }
    };

    const handleDelete = async () => {
        setDeleting(true);
        try {
            await deleteTask(taskId);
            setConfirmDelete(false);
            navigation.goBack();
        } catch {
            setError('No se pudo eliminar la tarea.');
        } finally {
            setDeleting(false);
        }
    };

    return (
        <SafeAreaView style={styles.safe} edges={['bottom']}>
            <ScrollView contentContainerStyle={styles.content}>
                <ErrorBanner message={error} />
                {!task && !error ? <Text style={styles.loadingText}>Cargando...</Text> : null}

                <AppInput label="Título" value={title} onChangeText={setTitle} />
                <AppInput
                    label="Descripción"
                    multiline
                    numberOfLines={4}
                    value={description}
                    onChangeText={setDescription}
                    style={styles.textArea}
                />
                <AppInput label="Fecha límite (YYYY-MM-DD)" placeholder="2026-12-31" value={dueDate} onChangeText={setDueDate} />

                <View style={styles.switchRow}>
                    <Text style={styles.label}>Completada</Text>
                    <Switch value={completed} onValueChange={setCompleted} />
                </View>

                <Text style={styles.label}>Prioridad</Text>
                <View style={styles.rowWrap}>
                    {[1, 2, 3].map((val) => (
                        <TouchableOpacity
                            key={val}
                            style={[styles.pill, priority === val && styles.pillActive]}
                            onPress={() => setPriority(val)}
                        >
                            <Text style={[styles.pillText, priority === val && styles.pillTextActive]}>
                                {val === 1 ? 'Baja' : val === 2 ? 'Media' : 'Alta'}
                            </Text>
                        </TouchableOpacity>
                    ))}
                </View>

                <Text style={styles.label}>Lista</Text>
                <View style={styles.rowWrap}>
                    <TouchableOpacity
                        style={[styles.pill, listId === null && styles.pillActive]}
                        onPress={() => setListId(null)}
                    >
                        <Text style={[styles.pillText, listId === null && styles.pillTextActive]}>Sin lista</Text>
                    </TouchableOpacity>
                    {lists.map((item) => (
                        <TouchableOpacity
                            key={item._id}
                            style={[styles.pill, listId === item._id && styles.pillActive]}
                            onPress={() => setListId(item._id)}
                        >
                            <Text style={[styles.pillText, listId === item._id && styles.pillTextActive]}>{item.name}</Text>
                        </TouchableOpacity>
                    ))}
                </View>

                <View style={styles.actions}>
                    <AppButton title="Guardar cambios" loading={saving} onPress={handleSave} />
                    <AppButton title="Eliminar tarea" variant="danger" onPress={() => setConfirmDelete(true)} />
                </View>
            </ScrollView>

            <ConfirmDialog
                visible={confirmDelete}
                title="Eliminar tarea"
                message="¿Deseas eliminar esta tarea permanentemente?"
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
    content: { padding: spacing[4], gap: spacing[2] },
    loadingText: { color: colors.textMuted, marginBottom: spacing[2] },
    textArea: { minHeight: 96, textAlignVertical: 'top' },
    switchRow: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingVertical: spacing[2],
    },
    label: { fontSize: typography.xs, fontWeight: '600', color: colors.textSecondary, marginTop: spacing[2] },
    rowWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing[2], marginVertical: spacing[2] },
    pill: {
        paddingHorizontal: spacing[3],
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

export default TaskDetailScreen;
