import React, { useCallback, useState } from 'react';
import { ActivityIndicator, FlatList, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Ionicons } from '@expo/vector-icons';
import {
    createHabitRecord,
    deleteHabit,
    getHabitRecordsRange,
    getHabits,
    updateHabitRecord,
} from '../services/api';
import { Habit, HabitRecord, RootStackParamList } from '../types/api';
import { colors, radius, spacing, typography } from '../theme/tokens';
import { EmptyState } from '../components/ui/EmptyState';
import { ErrorBanner } from '../components/ui/ErrorBanner';

const formatDateKey = (date: Date): string => {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
};

const getLast7DateKeys = (): string[] => {
    const today = new Date();
    const keys: string[] = [];
    for (let offset = 6; offset >= 0; offset--) {
        const d = new Date(today);
        d.setDate(today.getDate() - offset);
        keys.push(formatDateKey(d));
    }
    return keys;
};

const computeMetrics = (records: HabitRecord[], last7Keys: string[]) => {
    const completedSet = new Set(records.filter((r) => r.progress.completed).map((r) => r.date));
    let streak = 0;
    const today = new Date();

    for (let offset = 0; offset < 365; offset++) {
        const d = new Date(today);
        d.setDate(today.getDate() - offset);
        const key = formatDateKey(d);
        if (completedSet.has(key)) {
            streak += 1;
        } else if (offset === 0) {
            continue;
        } else {
            break;
        }
    }

    const doneInWeek = last7Keys.filter((k) => completedSet.has(k)).length;
    const rate = Math.round((doneInWeek / last7Keys.length) * 100);
    return { streak, doneInWeek, rate };
};

const HabitsScreen: React.FC = () => {
    const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
    const [habits, setHabits] = useState<Habit[]>([]);
    const [recordsMap, setRecordsMap] = useState<Record<string, HabitRecord[]>>({});
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const last7Keys = getLast7DateKeys();
    const startDate = last7Keys[0];
    const endDate = last7Keys[last7Keys.length - 1];

    const loadHabitsAndRecords = useCallback(async () => {
        try {
            setError(null);
            const data = await getHabits(1, 50);
            const list = data.habits || [];
            setHabits(list);

            const entries = await Promise.all(
                list.map(async (habit) => {
                    const recs = await getHabitRecordsRange(habit._id, startDate, endDate);
                    return [habit._id, recs] as const;
                })
            );
            setRecordsMap(Object.fromEntries(entries));
        } catch {
            setError('No se pudieron cargar los hábitos.');
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    }, [startDate, endDate]);

    useFocusEffect(
        useCallback(() => {
            void loadHabitsAndRecords();
        }, [loadHabitsAndRecords])
    );

    const handleToggleDay = async (habit: Habit, dateKey: string, existing?: HabitRecord) => {
        try {
            let saved: HabitRecord;
            if (existing) {
                saved = await updateHabitRecord(habit._id, existing._id, {
                    progress: {
                        completed: !existing.progress.completed,
                        amount: !existing.progress.completed ? habit.goal.target : 0,
                    },
                });
            } else {
                saved = await createHabitRecord(habit._id, {
                    date: dateKey,
                    progress: { completed: true, amount: habit.goal.target },
                });
            }

            setRecordsMap((prev) => {
                const current = prev[habit._id] || [];
                const next = existing
                    ? current.map((r) => (r._id === existing._id ? saved : r))
                    : [...current, saved];
                return { ...prev, [habit._id]: next };
            });
        } catch {
            setError('No se pudo actualizar el registro del hábito.');
        }
    };

    const handleDeleteHabit = async (habitId: string) => {
        try {
            await deleteHabit(habitId);
            setHabits((prev) => prev.filter((h) => h._id !== habitId));
        } catch {
            setError('No se pudo eliminar el hábito.');
        }
    };

    return (
        <SafeAreaView style={styles.safe}>
            <View style={styles.header}>
                <Text style={styles.headerTitle}>Mis hábitos</Text>
                <TouchableOpacity
                    style={styles.newBtn}
                    onPress={() => navigation.navigate('HabitForm')}
                    accessibilityLabel="Crear nuevo hábito"
                >
                    <Ionicons name="add" size={20} color="#FFFFFF" />
                    <Text style={styles.newBtnText}>Nuevo</Text>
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
                        data={habits}
                        keyExtractor={(item) => item._id}
                        refreshing={refreshing}
                        onRefresh={() => {
                            setRefreshing(true);
                            void loadHabitsAndRecords();
                        }}
                        contentContainerStyle={styles.listContent}
                        ListEmptyComponent={
                            <EmptyState
                                icon="calendar-outline"
                                title="Sin hábitos configurados"
                                description="Crea tu primer hábito para seguir tu cumplimiento semanal."
                            />
                        }
                        renderItem={({ item }) => {
                            const records = recordsMap[item._id] || [];
                            const { streak, doneInWeek, rate } = computeMetrics(records, last7Keys);
                            const byDate = new Map(records.map((r) => [r.date, r]));

                            return (
                                <View style={styles.card}>
                                    <View style={styles.cardTop}>
                                        <TouchableOpacity
                                            style={styles.titleWrap}
                                            onPress={() => navigation.navigate('HabitDetail', { habit: item })}
                                        >
                                            <Text style={styles.habitName}>{item.name}</Text>
                                            <Text style={styles.metricsText}>
                                                Racha: {streak} días · {doneInWeek}/7 ({rate}%)
                                            </Text>
                                        </TouchableOpacity>

                                        <View style={styles.cardActions}>
                                            <TouchableOpacity
                                                onPress={() => navigation.navigate('HabitDetail', { habit: item })}
                                                accessibilityLabel={`Ver vista anual de ${item.name}`}
                                            >
                                                <Ionicons name="grid-outline" size={18} color={colors.textSecondary} />
                                            </TouchableOpacity>
                                            <TouchableOpacity
                                                onPress={() => navigation.navigate('HabitForm', { habitId: item._id, habit: item })}
                                                accessibilityLabel={`Editar hábito ${item.name}`}
                                            >
                                                <Ionicons name="pencil-outline" size={18} color={colors.textSecondary} />
                                            </TouchableOpacity>
                                            <TouchableOpacity
                                                onPress={() => void handleDeleteHabit(item._id)}
                                                accessibilityLabel={`Eliminar hábito ${item.name}`}
                                            >
                                                <Ionicons name="trash-outline" size={18} color={colors.textMuted} />
                                            </TouchableOpacity>
                                        </View>
                                    </View>

                                    <View style={styles.daysRow}>
                                        {last7Keys.map((dateKey) => {
                                            const existing = byDate.get(dateKey);
                                            const completed = Boolean(existing?.progress.completed);
                                            return (
                                                <TouchableOpacity
                                                    key={dateKey}
                                                    onPress={() => void handleToggleDay(item, dateKey, existing)}
                                                    accessibilityLabel={`Registrar ${item.name} ${dateKey}`}
                                                    style={[styles.dayCell, completed && styles.dayCellDone]}
                                                >
                                                    <Text style={[styles.dayNum, completed && styles.dayNumDone]}>
                                                        {dateKey.slice(8, 10)}
                                                    </Text>
                                                    <Ionicons
                                                        name={completed ? 'checkmark' : 'ellipse-outline'}
                                                        size={14}
                                                        color={completed ? '#FFFFFF' : colors.textMuted}
                                                    />
                                                </TouchableOpacity>
                                            );
                                        })}
                                    </View>
                                </View>
                            );
                        }}
                    />
                )}
            </View>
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
        alignItems: 'center',
        justifyContent: 'space-between',
    },
    headerTitle: { fontSize: typography.xl, fontWeight: '700', color: colors.textPrimary },
    newBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 4,
        backgroundColor: colors.accentPrimary,
        paddingHorizontal: spacing[3],
        paddingVertical: 7,
        borderRadius: radius.md,
    },
    newBtnText: { color: '#FFFFFF', fontSize: typography.sm, fontWeight: '600' },
    body: { flex: 1, paddingHorizontal: spacing[4] },
    center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
    listContent: { paddingTop: spacing[3], paddingBottom: 110, gap: spacing[3] },
    card: {
        backgroundColor: colors.bgSurface,
        borderRadius: radius.lg,
        borderWidth: 1,
        borderColor: colors.borderDefault,
        padding: spacing[4],
    },
    cardTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: spacing[3] },
    titleWrap: { flex: 1, paddingRight: spacing[2] },
    habitName: { fontSize: typography.base, fontWeight: '700', color: colors.textPrimary },
    metricsText: { marginTop: 2, fontSize: typography.xs, color: colors.textSecondary },
    cardActions: { flexDirection: 'row', gap: spacing[3] },
    daysRow: { flexDirection: 'row', justifyContent: 'space-between', gap: 6 },
    dayCell: {
        flex: 1,
        alignItems: 'center',
        paddingVertical: spacing[2],
        borderRadius: radius.sm,
        borderWidth: 1,
        borderColor: colors.borderDefault,
        backgroundColor: colors.bgSubtle,
        gap: 4,
    },
    dayCellDone: {
        borderColor: colors.statusSuccess,
        backgroundColor: colors.statusSuccess,
    },
    dayNum: { fontSize: typography.xs, fontWeight: '600', color: colors.textSecondary },
    dayNumDone: { color: '#FFFFFF' },
});

export default HabitsScreen;
