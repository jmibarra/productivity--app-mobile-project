import React, { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { createTask, getLists } from '../services/api';
import { RootStackParamList, TaskList } from '../types/api';
import { colors, radius, spacing, typography } from '../theme/tokens';
import { AppButton } from '../components/ui/AppButton';
import { AppInput } from '../components/ui/AppInput';
import { ErrorBanner } from '../components/ui/ErrorBanner';

type Props = NativeStackScreenProps<RootStackParamList, 'CreateTask'>;

const PRIORITIES = [
    { value: 1, label: 'Baja' },
    { value: 2, label: 'Media' },
    { value: 3, label: 'Alta' },
] as const;

const CreateTaskScreen: React.FC<Props> = ({ navigation, route }) => {
    const [title, setTitle] = useState('');
    const [description, setDescription] = useState('');
    const [priority, setPriority] = useState<number>(2);
    const [dueDate, setDueDate] = useState('');
    const [lists, setLists] = useState<TaskList[]>([]);
    const [selectedListId, setSelectedListId] = useState<string | null>(route.params?.defaultListId ?? null);
    const [error, setError] = useState<string | null>(null);
    const [saving, setSaving] = useState(false);

    useEffect(() => {
        void getLists().then(setLists).catch(() => {});
    }, []);

    const handleCreate = async () => {
        if (!title.trim()) {
            setError('El título es obligatorio.');
            return;
        }
        setError(null);
        setSaving(true);
        try {
            await createTask({
                title: title.trim(),
                description: description.trim() || undefined,
                priority,
                completed: false,
                dueDate: dueDate.trim() || null,
                list: selectedListId,
            });
            navigation.goBack();
        } catch {
            setError('No se pudo crear la tarea.');
        } finally {
            setSaving(false);
        }
    };

    return (
        <SafeAreaView style={styles.safe}>
            <View style={styles.header}>
                <TouchableOpacity onPress={() => navigation.goBack()}>
                    <Text style={styles.cancelText}>Cancelar</Text>
                </TouchableOpacity>
                <Text style={styles.headerTitle}>Nueva tarea</Text>
                <View style={{ width: 60 }} />
            </View>

            <ScrollView contentContainerStyle={styles.content}>
                <ErrorBanner message={error} />

                <AppInput label="Título" placeholder="¿Qué necesitas hacer?" value={title} onChangeText={setTitle} />
                <AppInput
                    label="Descripción"
                    placeholder="Detalles opcionales..."
                    multiline
                    numberOfLines={3}
                    value={description}
                    onChangeText={setDescription}
                    style={styles.textArea}
                />
                <AppInput
                    label="Fecha límite (YYYY-MM-DD)"
                    placeholder="2026-12-31"
                    value={dueDate}
                    onChangeText={setDueDate}
                />

                <Text style={styles.sectionLabel}>Prioridad</Text>
                <View style={styles.row}>
                    {PRIORITIES.map((item) => (
                        <TouchableOpacity
                            key={item.value}
                            style={[styles.pill, priority === item.value && styles.pillActive]}
                            onPress={() => setPriority(item.value)}
                        >
                            <Text style={[styles.pillText, priority === item.value && styles.pillTextActive]}>
                                {item.label}
                            </Text>
                        </TouchableOpacity>
                    ))}
                </View>

                <Text style={styles.sectionLabel}>Lista</Text>
                <View style={styles.rowWrap}>
                    <TouchableOpacity
                        style={[styles.pill, selectedListId === null && styles.pillActive]}
                        onPress={() => setSelectedListId(null)}
                    >
                        <Text style={[styles.pillText, selectedListId === null && styles.pillTextActive]}>Sin lista</Text>
                    </TouchableOpacity>
                    {lists.map((list) => (
                        <TouchableOpacity
                            key={list._id}
                            style={[styles.pill, selectedListId === list._id && styles.pillActive]}
                            onPress={() => setSelectedListId(list._id)}
                        >
                            <Text style={[styles.pillText, selectedListId === list._id && styles.pillTextActive]}>
                                {list.name}
                            </Text>
                        </TouchableOpacity>
                    ))}
                </View>

                <AppButton title="Crear tarea" loading={saving} onPress={handleCreate} style={styles.saveBtn} />
            </ScrollView>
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
    cancelText: { fontSize: typography.sm, fontWeight: '600', color: colors.accentPrimary },
    headerTitle: { fontSize: typography.base, fontWeight: '700', color: colors.textPrimary },
    content: { padding: spacing[4] },
    textArea: { minHeight: 88, textAlignVertical: 'top' },
    sectionLabel: {
        fontSize: typography.xs,
        fontWeight: '600',
        color: colors.textSecondary,
        marginTop: spacing[2],
        marginBottom: spacing[2],
    },
    row: { flexDirection: 'row', gap: spacing[2], marginBottom: spacing[3] },
    rowWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing[2], marginBottom: spacing[5] },
    pill: {
        paddingHorizontal: spacing[3],
        paddingVertical: spacing[2],
        borderRadius: radius.md,
        borderWidth: 1,
        borderColor: colors.borderDefault,
        backgroundColor: colors.bgSurface,
    },
    pillActive: { borderColor: colors.accentPrimary, backgroundColor: colors.accentSoft },
    pillText: { fontSize: typography.sm, color: colors.textSecondary, fontWeight: '500' },
    pillTextActive: { color: colors.accentPrimary, fontWeight: '600' },
    saveBtn: { marginTop: spacing[2] },
});

export default CreateTaskScreen;
