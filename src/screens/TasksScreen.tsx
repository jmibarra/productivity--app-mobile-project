import React, { useCallback, useState } from 'react';
import {
    ActivityIndicator,
    FlatList,
    Modal,
    ScrollView,
    StyleSheet,
    Switch,
    Text,
    TouchableOpacity,
    View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Ionicons } from '@expo/vector-icons';
import { createList, deleteList, deleteTask, getLists, getTasks, updateList, updateTask } from '../services/api';
import { RootStackParamList, Task, TaskList } from '../types/api';
import { colors, radius, spacing, typography } from '../theme/tokens';
import { EmptyState } from '../components/ui/EmptyState';
import { ErrorBanner } from '../components/ui/ErrorBanner';
import { AppInput } from '../components/ui/AppInput';
import { AppButton } from '../components/ui/AppButton';
import { TaskPriorityBadge } from '../components/TaskPriorityControl';

const TasksScreen: React.FC = () => {
    const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
    const [tasks, setTasks] = useState<Task[]>([]);
    const [lists, setLists] = useState<TaskList[]>([]);
    const [selectedListId, setSelectedListId] = useState<string>('all');
    const [showUncompletedOnly, setShowUncompletedOnly] = useState(false);
    const [page, setPage] = useState(1);
    const [hasMore, setHasMore] = useState(true);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [loadingMore, setLoadingMore] = useState(false);
    const [error, setError] = useState<string | null>(null);

    // Modal de gestión de listas (crear / editar / eliminar)
    const [listModalVisible, setListModalVisible] = useState(false);
    const [editingList, setEditingList] = useState<TaskList | null>(null);
    const [listName, setListName] = useState('');
    const [savingList, setSavingList] = useState(false);

    const loadLists = useCallback(async () => {
        try {
            const data = await getLists();
            setLists(data);
        } catch {
            setError('No se pudieron cargar las listas.');
        }
    }, []);

    const loadTasks = useCallback(
        async (pageNum: number, reset = false) => {
            try {
                if (reset) setLoading(true);
                else setLoadingMore(true);
                setError(null);

                const data = await getTasks(pageNum, 10, 'createdAt', 'desc', selectedListId);
                const incoming = data.tasks || [];

                if (reset) {
                    setTasks(incoming);
                } else {
                    setTasks((prev) => {
                        const existingIds = new Set(prev.map((item) => item._id));
                        return [...prev, ...incoming.filter((item) => !existingIds.has(item._id))];
                    });
                }
                setHasMore(incoming.length === 10);
            } catch {
                setError('No se pudieron cargar las tareas.');
            } finally {
                setLoading(false);
                setRefreshing(false);
                setLoadingMore(false);
            }
        },
        [selectedListId]
    );

    useFocusEffect(
        useCallback(() => {
            setPage(1);
            setHasMore(true);
            void loadLists();
            void loadTasks(1, true);
        }, [loadLists, loadTasks])
    );

    const handleToggleComplete = async (task: Task) => {
        const nextCompleted = !task.completed;
        setTasks((prev) => prev.map((t) => (t._id === task._id ? { ...t, completed: nextCompleted } : t)));
        try {
            await updateTask(task._id, { completed: nextCompleted });
        } catch {
            setTasks((prev) => prev.map((t) => (t._id === task._id ? { ...t, completed: task.completed } : t)));
            setError('No se pudo actualizar la tarea.');
        }
    };

    const handleDeleteTask = async (taskId: string) => {
        try {
            await deleteTask(taskId);
            setTasks((prev) => prev.filter((t) => t._id !== taskId));
        } catch {
            setError('No se pudo eliminar la tarea.');
        }
    };

    const openListModal = (list?: TaskList) => {
        setEditingList(list || null);
        setListName(list ? list.name : '');
        setListModalVisible(true);
    };

    const handleSaveList = async () => {
        if (!listName.trim()) return;
        setSavingList(true);
        try {
            if (editingList) {
                const updated = await updateList(editingList._id, { name: listName.trim() });
                setLists((prev) => prev.map((l) => (l._id === updated._id ? updated : l)));
            } else {
                const created = await createList({ name: listName.trim(), color: colors.accentPrimary });
                setLists((prev) => [...prev, created]);
                setSelectedListId(created._id);
            }
            setListModalVisible(false);
        } catch {
            setError('No se pudo guardar la lista.');
        } finally {
            setSavingList(false);
        }
    };

    const handleDeleteList = async (list: TaskList) => {
        try {
            await deleteList(list._id);
            setLists((prev) => prev.filter((l) => l._id !== list._id));
            if (selectedListId === list._id) {
                setSelectedListId('all');
            }
            setListModalVisible(false);
            void loadTasks(1, true);
        } catch {
            setError('No se pudo eliminar la lista.');
        }
    };

    const filteredTasks = showUncompletedOnly ? tasks.filter((t) => !t.completed) : tasks;

    return (
        <SafeAreaView style={styles.safe}>
            <View style={styles.header}>
                <View>
                    <Text style={styles.headerTitle}>Mis tareas</Text>
                </View>
                <View style={styles.filterRow}>
                    <Text style={styles.filterText}>Pendientes</Text>
                    <Switch value={showUncompletedOnly} onValueChange={setShowUncompletedOnly} />
                </View>
            </View>

            <View style={styles.listsBar}>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.listsScroll}>
                    <TouchableOpacity
                        style={[styles.chip, selectedListId === 'all' && styles.chipActive]}
                        onPress={() => setSelectedListId('all')}
                    >
                        <Text style={[styles.chipText, selectedListId === 'all' && styles.chipTextActive]}>Todas</Text>
                    </TouchableOpacity>

                    {lists.map((list) => {
                        const active = selectedListId === list._id;
                        return (
                            <View key={list._id} style={styles.listChipWrap}>
                                <TouchableOpacity
                                    style={[styles.chip, active && styles.chipActive]}
                                    onPress={() => setSelectedListId(list._id)}
                                    onLongPress={() => openListModal(list)}
                                >
                                    <Text style={[styles.chipText, active && styles.chipTextActive]}>{list.name}</Text>
                                </TouchableOpacity>
                                {active && (
                                    <TouchableOpacity
                                        onPress={() => openListModal(list)}
                                        accessibilityLabel={`Editar lista ${list.name}`}
                                        style={styles.editListBtn}
                                    >
                                        <Ionicons name="pencil" size={14} color={colors.accentPrimary} />
                                    </TouchableOpacity>
                                )}
                            </View>
                        );
                    })}

                    <TouchableOpacity style={styles.addListChip} onPress={() => openListModal()}>
                        <Ionicons name="add" size={16} color={colors.accentPrimary} />
                        <Text style={styles.addListText}>Nueva lista</Text>
                    </TouchableOpacity>
                </ScrollView>
            </View>

            <View style={styles.body}>
                <ErrorBanner message={error} />
                {loading ? (
                    <View style={styles.center}>
                        <ActivityIndicator size="large" color={colors.accentPrimary} />
                    </View>
                ) : (
                    <FlatList
                        data={filteredTasks}
                        keyExtractor={(item) => item._id}
                        contentContainerStyle={styles.listContent}
                        refreshing={refreshing}
                        onRefresh={() => {
                            setRefreshing(true);
                            setPage(1);
                            void loadTasks(1, true);
                        }}
                        onEndReached={() => {
                            if (!loadingMore && hasMore && !loading) {
                                const nextPage = page + 1;
                                setPage(nextPage);
                                void loadTasks(nextPage, false);
                            }
                        }}
                        onEndReachedThreshold={0.4}
                        ListEmptyComponent={
                            <EmptyState
                                icon="checkmark-done-outline"
                                title="Sin tareas aquí"
                                description="Usa el botón + central para agregar una nueva tarea."
                            />
                        }
                        ListFooterComponent={
                            loadingMore ? <ActivityIndicator size="small" color={colors.accentPrimary} /> : null
                        }
                        renderItem={({ item }) => (
                            <View style={[styles.card, item.completed && styles.cardDone]}>
                                <TouchableOpacity
                                    onPress={() => void handleToggleComplete(item)}
                                    style={styles.checkBtn}
                                    accessibilityLabel={`Completar ${item.title}`}
                                >
                                    <Ionicons
                                        name={item.completed ? 'checkmark-circle' : 'ellipse-outline'}
                                        size={24}
                                        color={item.completed ? colors.statusSuccess : colors.accentPrimary}
                                    />
                                </TouchableOpacity>

                                <TouchableOpacity
                                    style={styles.cardBody}
                                    onPress={() => navigation.navigate('TaskDetail', { taskId: item._id, task: item })}
                                >
                                    <Text style={[styles.taskTitle, item.completed && styles.taskTitleDone]} numberOfLines={1}>
                                        {item.title}
                                    </Text>
                                    {item.description ? (
                                        <Text style={styles.taskDesc} numberOfLines={1}>
                                            {item.description}
                                        </Text>
                                    ) : null}
                                </TouchableOpacity>

                                <TaskPriorityBadge priority={item.priority} />

                                <TouchableOpacity
                                    onPress={() => void handleDeleteTask(item._id)}
                                    accessibilityLabel={`Eliminar tarea ${item.title}`}
                                    style={styles.deleteBtn}
                                >
                                    <Ionicons name="trash-outline" size={18} color={colors.textMuted} />
                                </TouchableOpacity>
                            </View>
                        )}
                    />
                )}
            </View>

            <Modal visible={listModalVisible} transparent animationType="fade" onRequestClose={() => setListModalVisible(false)}>
                <View style={styles.modalOverlay}>
                    <View style={styles.modalCard}>
                        <Text style={styles.modalTitle}>{editingList ? 'Editar lista' : 'Nueva lista'}</Text>
                        <AppInput label="Nombre de la lista" value={listName} onChangeText={setListName} placeholder="Ej. Trabajo" />
                        <View style={styles.modalActions}>
                            {editingList && (
                                <AppButton
                                    title="Eliminar"
                                    variant="danger"
                                    onPress={() => void handleDeleteList(editingList)}
                                    style={styles.modalBtn}
                                />
                            )}
                            <AppButton title="Cancelar" variant="outline" onPress={() => setListModalVisible(false)} style={styles.modalBtn} />
                            <AppButton title="Guardar" loading={savingList} onPress={() => void handleSaveList()} style={styles.modalBtn} />
                        </View>
                    </View>
                </View>
            </Modal>
        </SafeAreaView>
    );
};

const styles = StyleSheet.create({
    safe: { flex: 1, backgroundColor: colors.bgCanvas },
    header: {
        paddingHorizontal: spacing[4],
        paddingVertical: spacing[3],
        backgroundColor: colors.bgSurface,
        borderBottomWidth: 1,
        borderBottomColor: colors.borderDefault,
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
    },
    headerTitle: { fontSize: typography.xl, fontWeight: '700', color: colors.textPrimary },
    filterRow: { flexDirection: 'row', alignItems: 'center', gap: spacing[2] },
    filterText: { fontSize: typography.xs, color: colors.textSecondary, fontWeight: '600' },
    listsBar: {
        backgroundColor: colors.bgSurface,
        borderBottomWidth: 1,
        borderBottomColor: colors.borderDefault,
        paddingVertical: spacing[2],
    },
    listsScroll: { paddingHorizontal: spacing[4], gap: spacing[2], alignItems: 'center' },
    listChipWrap: { flexDirection: 'row', alignItems: 'center', gap: 4 },
    chip: {
        paddingHorizontal: spacing[3],
        paddingVertical: 6,
        borderRadius: 999,
        borderWidth: 1,
        borderColor: colors.borderDefault,
        backgroundColor: colors.bgSubtle,
    },
    chipActive: {
        borderColor: colors.accentPrimary,
        backgroundColor: colors.accentSoft,
    },
    chipText: { fontSize: typography.xs, fontWeight: '600', color: colors.textSecondary },
    chipTextActive: { color: colors.accentPrimary },
    editListBtn: { padding: 4 },
    addListChip: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 4,
        paddingHorizontal: spacing[3],
        paddingVertical: 6,
        borderRadius: 999,
        borderWidth: 1,
        borderColor: colors.accentPrimary,
    },
    addListText: { fontSize: typography.xs, fontWeight: '600', color: colors.accentPrimary },
    body: { flex: 1, paddingHorizontal: spacing[4] },
    center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
    listContent: { paddingTop: spacing[3], paddingBottom: 110, gap: spacing[2] },
    card: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: colors.bgSurface,
        borderRadius: radius.md,
        borderWidth: 1,
        borderColor: colors.borderDefault,
        padding: spacing[3],
    },
    cardDone: { opacity: 0.7 },
    checkBtn: { paddingRight: spacing[3] },
    cardBody: { flex: 1 },
    taskTitle: { fontSize: typography.base, fontWeight: '600', color: colors.textPrimary },
    taskTitleDone: { textDecorationLine: 'line-through', color: colors.textMuted },
    taskDesc: { marginTop: 2, fontSize: typography.xs, color: colors.textSecondary },
    deleteBtn: { paddingLeft: spacing[2], paddingVertical: 4 },
    modalOverlay: { flex: 1, backgroundColor: 'rgba(15,23,42,0.45)', justifyContent: 'center', padding: spacing[4] },
    modalCard: { backgroundColor: colors.bgSurface, borderRadius: radius.lg, padding: spacing[5] },
    modalTitle: { fontSize: typography.lg, fontWeight: '700', color: colors.textPrimary, marginBottom: spacing[4] },
    modalActions: { flexDirection: 'row', gap: spacing[2], marginTop: spacing[2] },
    modalBtn: { flex: 1 },
});

export default TasksScreen;
