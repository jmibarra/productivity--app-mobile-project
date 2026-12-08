import React, { useCallback, useMemo, useState } from 'react';
import {
    ActivityIndicator,
    FlatList,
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
import { useAuth } from '../context/AuthContext';
import {
    createList,
    createListFolder,
    deleteList,
    deleteListFolder,
    deleteTask,
    getListFolders,
    getLists,
    getTasks,
    reorderLists,
    updateList,
    updateListFolder,
    updateTask,
} from '../services/api';
import { ListFolder, RootStackParamList, Task, TaskList } from '../types/api';
import { colors, radius, spacing, typography } from '../theme/tokens';
import { EmptyState } from '../components/ui/EmptyState';
import { ErrorBanner } from '../components/ui/ErrorBanner';
import { TaskPriorityBadge } from '../components/TaskPriorityControl';
import {
    ListsTreeDrawer,
    ReorderListPayloadItem,
    SmartTaskView,
    TaskDrawerCounts,
} from '../components/ListsTreeDrawer';

const formatLocalDateKey = (date: Date): string => {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
};

const addDaysLocal = (date: Date, days: number): Date => {
    const next = new Date(date.getFullYear(), date.getMonth(), date.getDate());
    next.setDate(next.getDate() + days);
    return next;
};

const SMART_VIEW_TITLES: Record<SmartTaskView, string> = {
    all: 'Buzón de entrada',
    today: 'Hoy',
    tomorrow: 'Mañana',
    next7: 'Próximos 7 días',
};

const TasksScreen: React.FC = () => {
    const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
    const { userInfo } = useAuth();
    const [tasks, setTasks] = useState<Task[]>([]);
    const [allTasksForCounts, setAllTasksForCounts] = useState<Task[]>([]);
    const [lists, setLists] = useState<TaskList[]>([]);
    const [folders, setFolders] = useState<ListFolder[]>([]);
    const [selectedListId, setSelectedListId] = useState<string>('all');
    const [selectedSmartView, setSelectedSmartView] = useState<SmartTaskView>('all');
    const [showUncompletedOnly, setShowUncompletedOnly] = useState(false);
    const [drawerVisible, setDrawerVisible] = useState(false);
    const [page, setPage] = useState(1);
    const [hasMore, setHasMore] = useState(true);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [loadingMore, setLoadingMore] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const loadListsAndFolders = useCallback(async () => {
        try {
            const [listsData, foldersData, summaryData] = await Promise.all([
                getLists(),
                getListFolders(),
                getTasks(1, 100, 'createdAt', 'desc', 'all'),
            ]);
            setLists(listsData);
            setFolders(foldersData);
            setAllTasksForCounts(summaryData.tasks || []);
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
            void loadListsAndFolders();
            void loadTasks(1, true);
        }, [loadListsAndFolders, loadTasks])
    );

    const handleToggleComplete = async (task: Task) => {
        const nextCompleted = !task.completed;
        setTasks((prev) => prev.map((t) => (t._id === task._id ? { ...t, completed: nextCompleted } : t)));
        setAllTasksForCounts((prev) => prev.map((t) => (t._id === task._id ? { ...t, completed: nextCompleted } : t)));
        try {
            await updateTask(task._id, { completed: nextCompleted });
        } catch {
            setTasks((prev) => prev.map((t) => (t._id === task._id ? { ...t, completed: task.completed } : t)));
            setAllTasksForCounts((prev) =>
                prev.map((t) => (t._id === task._id ? { ...t, completed: task.completed } : t))
            );
            setError('No se pudo actualizar la tarea.');
        }
    };

    const handleDeleteTask = async (taskId: string) => {
        try {
            await deleteTask(taskId);
            setTasks((prev) => prev.filter((t) => t._id !== taskId));
            setAllTasksForCounts((prev) => prev.filter((t) => t._id !== taskId));
        } catch {
            setError('No se pudo eliminar la tarea.');
        }
    };

    const handleCreateFolder = async (payload: { name: string; color?: string }) => {
        try {
            const created = await createListFolder(payload);
            setFolders((prev) => [...prev, created]);
        } catch {
            setError('No se pudo crear la carpeta.');
        }
    };

    const handleUpdateFolder = async (id: string, payload: { name?: string; color?: string }) => {
        try {
            const updated = await updateListFolder(id, payload);
            setFolders((prev) => prev.map((f) => (f._id === updated._id ? updated : f)));
        } catch {
            setError('No se pudo actualizar la carpeta.');
        }
    };

    const handleDeleteFolder = async (folder: ListFolder) => {
        try {
            await deleteListFolder(folder._id);
            setFolders((prev) => prev.filter((f) => f._id !== folder._id));
            setLists((prev) => prev.map((l) => (l.folder === folder._id ? { ...l, folder: null } : l)));
        } catch {
            setError('No se pudo eliminar la carpeta.');
        }
    };

    const handleCreateList = async (payload: {
        name: string;
        icon?: string;
        color?: string;
        folder?: string | null;
    }) => {
        try {
            const created = await createList(payload);
            setLists((prev) => [...prev, created]);
            setSelectedListId(created._id);
            setSelectedSmartView('all');
        } catch {
            setError('No se pudo crear la lista.');
        }
    };

    const handleUpdateList = async (
        id: string,
        payload: { name?: string; icon?: string; color?: string; folder?: string | null }
    ) => {
        try {
            const updated = await updateList(id, payload);
            setLists((prev) => prev.map((l) => (l._id === updated._id ? updated : l)));
        } catch {
            setError('No se pudo actualizar la lista.');
        }
    };

    const handleDeleteList = async (list: TaskList) => {
        try {
            await deleteList(list._id);
            setLists((prev) => prev.filter((l) => l._id !== list._id));
            if (selectedListId === list._id) {
                setSelectedListId('all');
            }
            void loadTasks(1, true);
        } catch {
            setError('No se pudo eliminar la lista.');
        }
    };

    const handleReorderLists = async (items: ReorderListPayloadItem[]) => {
        const prevSnapshot = lists;
        const itemMap = new Map(items.map((item) => [item.id, item]));
        setLists((prev) =>
            prev
                .map((list) => {
                    const next = itemMap.get(list._id);
                    return next ? { ...list, order: next.order, folder: next.folder } : list;
                })
                .sort((a, b) => a.order - b.order)
        );
        try {
            const updated = await reorderLists(items);
            setLists(updated);
        } catch {
            setLists(prevSnapshot);
            setError('No se pudieron reordenar las listas.');
        }
    };

    const todayDate = new Date();
    const todayKey = formatLocalDateKey(todayDate);
    const tomorrowKey = formatLocalDateKey(addDaysLocal(todayDate, 1));
    const next7EndKey = formatLocalDateKey(addDaysLocal(todayDate, 7));

    const summarySource = allTasksForCounts.length > 0 ? allTasksForCounts : tasks;

    const counts: TaskDrawerCounts = useMemo(() => {
        const byList: Record<string, number> = {};
        let all = 0;
        let today = 0;
        let tomorrow = 0;
        let next7 = 0;

        for (const task of summarySource) {
            if (task.completed) continue;
            all += 1;
            if (task.list) {
                byList[task.list] = (byList[task.list] ?? 0) + 1;
            }
            const dueKey = task.dueDate?.slice(0, 10);
            if (dueKey) {
                if (dueKey === todayKey) today += 1;
                if (dueKey === tomorrowKey) tomorrow += 1;
                if (dueKey >= todayKey && dueKey <= next7EndKey) next7 += 1;
            }
        }

        return { all, today, tomorrow, next7, byList };
    }, [summarySource, todayKey, tomorrowKey, next7EndKey]);

    const isSmartDateFilter = selectedListId === 'all' && selectedSmartView !== 'all';

    const baseTasks = useMemo(() => {
        if (!isSmartDateFilter) return tasks;

        return summarySource.filter((task) => {
            if (task.completed) return false;
            const dueKey = task.dueDate?.slice(0, 10);
            if (!dueKey) return false;
            if (selectedSmartView === 'today') return dueKey === todayKey;
            if (selectedSmartView === 'tomorrow') return dueKey === tomorrowKey;
            return dueKey >= todayKey && dueKey <= next7EndKey;
        });
    }, [isSmartDateFilter, tasks, summarySource, selectedSmartView, todayKey, tomorrowKey, next7EndKey]);

    const listById = useMemo(() => new Map(lists.map((l) => [l._id, l])), [lists]);
    const activeList = selectedListId === 'all' ? null : listById.get(selectedListId) ?? null;
    const filteredTasks = showUncompletedOnly ? baseTasks.filter((t) => !t.completed) : baseTasks;

    const triggerTitle = activeList
        ? `${activeList.icon ? `${activeList.icon} ` : ''}${activeList.name}`
        : SMART_VIEW_TITLES[selectedSmartView];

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

            <View style={styles.treeTriggerBar}>
                <TouchableOpacity
                    style={styles.drawerTriggerBtn}
                    onPress={() => setDrawerVisible(true)}
                    accessibilityLabel="Abrir panel de listas y carpetas"
                >
                    <Ionicons name="menu-outline" size={20} color={colors.accentPrimary} />
                    <Text style={styles.drawerTriggerTitle} numberOfLines={1}>
                        {triggerTitle}
                    </Text>
                    <View style={styles.folderCountBadge}>
                        <Ionicons name="folder-outline" size={12} color={colors.textSecondary} />
                        <Text style={styles.folderCountText}>{folders.length}</Text>
                    </View>
                </TouchableOpacity>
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
                            void loadListsAndFolders();
                            void loadTasks(1, true);
                        }}
                        onEndReached={() => {
                            if (!isSmartDateFilter && !loadingMore && hasMore && !loading) {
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
                            loadingMore ? <ActivityIndicator size="small" color={colors.accentPrimary} /> : undefined
                        }
                        renderItem={({ item }) => {
                            const itemList = item.list ? listById.get(item.list) : undefined;
                            return (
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
                                        <Text
                                            style={[styles.taskTitle, item.completed && styles.taskTitleDone]}
                                            numberOfLines={1}
                                        >
                                            {item.title}
                                        </Text>
                                        {item.description ? (
                                            <Text style={styles.taskDesc} numberOfLines={1}>
                                                {item.description}
                                            </Text>
                                        ) : null}
                                        {itemList ? (
                                            <Text style={styles.taskListLabel} numberOfLines={1}>
                                                {itemList.icon ? `${itemList.icon} ` : ''}
                                                {itemList.name}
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
                            );
                        }}
                    />
                )}
            </View>

            <ListsTreeDrawer
                visible={drawerVisible}
                userName={userInfo?.fullName || userInfo?.username}
                lists={lists}
                folders={folders}
                selectedListId={selectedListId}
                selectedSmartView={selectedSmartView}
                counts={counts}
                onClose={() => setDrawerVisible(false)}
                onSelectSmartView={(view) => {
                    setSelectedSmartView(view);
                    setSelectedListId('all');
                    setPage(1);
                }}
                onSelectList={(id) => {
                    setSelectedListId(id);
                    if (id !== 'all') {
                        setSelectedSmartView('all');
                    }
                    setPage(1);
                }}
                onCreateFolder={handleCreateFolder}
                onUpdateFolder={handleUpdateFolder}
                onDeleteFolder={handleDeleteFolder}
                onCreateList={handleCreateList}
                onUpdateList={handleUpdateList}
                onDeleteList={handleDeleteList}
                onReorderLists={handleReorderLists}
            />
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
    treeTriggerBar: {
        backgroundColor: colors.bgSurface,
        borderBottomWidth: 1,
        borderBottomColor: colors.borderDefault,
        paddingHorizontal: spacing[4],
        paddingVertical: spacing[2],
    },
    drawerTriggerBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing[2],
        borderRadius: radius.md,
        borderWidth: 1,
        borderColor: colors.borderDefault,
        backgroundColor: colors.bgSubtle,
        paddingHorizontal: spacing[3],
        paddingVertical: 8,
    },
    drawerTriggerTitle: {
        flex: 1,
        fontSize: typography.sm,
        fontWeight: '600',
        color: colors.textPrimary,
    },
    folderCountBadge: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 4,
        backgroundColor: colors.bgSurface,
        borderRadius: radius.sm,
        paddingHorizontal: 6,
        paddingVertical: 2,
        borderWidth: 1,
        borderColor: colors.borderDefault,
    },
    folderCountText: {
        fontSize: 11,
        fontWeight: '600',
        color: colors.textSecondary,
    },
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
    taskListLabel: {
        marginTop: 4,
        fontSize: 11,
        fontWeight: '600',
        color: colors.accentPrimary,
    },
    deleteBtn: { paddingLeft: spacing[2], paddingVertical: 4 },
});

export default TasksScreen;
