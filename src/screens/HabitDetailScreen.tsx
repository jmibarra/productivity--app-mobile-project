import React, { useCallback, useMemo, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Ionicons } from '@expo/vector-icons';
import { createHabitRecord, getHabitRecordsRange, updateHabitRecord } from '../services/api';
import { HabitRecord, RootStackParamList } from '../types/api';
import { colors, radius, spacing, typography } from '../theme/tokens';
import { HabitYearGrid, formatDateKey, getAnnualRangeStart } from '../components/HabitYearGrid';
import { ErrorBanner } from '../components/ui/ErrorBanner';

type Props = NativeStackScreenProps<RootStackParamList, 'HabitDetail'>;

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
    const totalYear = completedSet.size;
    return { streak, doneInWeek, totalYear };
};

const HabitDetailScreen: React.FC<Props> = ({ navigation, route }) => {
    const { habit } = route.params;
    const [records, setRecords] = useState<HabitRecord[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    const last7Keys = useMemo(() => getLast7DateKeys(), []);
    const yearStart = useMemo(() => getAnnualRangeStart(), []);
    const todayKey = useMemo(() => formatDateKey(new Date()), []);

    const loadRecords = useCallback(async () => {
        try {
            setError(null);
            const data = await getHabitRecordsRange(habit._id, yearStart, todayKey);
            setRecords(data);
        } catch {
            setError('No se pudo cargar el historial anual del hábito.');
        } finally {
            setLoading(false);
        }
    }, [habit._id, yearStart, todayKey]);

    useFocusEffect(
        useCallback(() => {
            void loadRecords();
        }, [loadRecords])
    );

    const handleToggleDate = async (dateKey: string, existing?: HabitRecord) => {
        try {
            setError(null);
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

            setRecords((prev) =>
                existing ? prev.map((r) => (r._id === existing._id ? saved : r)) : [...prev, saved]
            );
        } catch {
            setError('No se pudo actualizar el registro del hábito.');
        }
    };

    const { streak, doneInWeek, totalYear } = useMemo(() => computeMetrics(records, last7Keys), [records, last7Keys]);
    const recordByDate = useMemo(() => new Map(records.map((r) => [r.date, r])), [records]);

    return (
        <SafeAreaView style={styles.safe}>
            <View style={styles.header}>
                <TouchableOpacity onPress={() => navigation.goBack()} style={styles.iconBtn} accessibilityLabel="Volver">
                    <Ionicons name="arrow-back" size={22} color={colors.textPrimary} />
                </TouchableOpacity>
                <Text numberOfLines={1} style={styles.headerTitle}>
                    {habit.name}
                </Text>
                <TouchableOpacity
                    onPress={() => navigation.navigate('HabitForm', { habitId: habit._id, habit })}
                    style={styles.iconBtn}
                    accessibilityLabel={`Editar hábito ${habit.name}`}
                >
                    <Ionicons name="pencil-outline" size={20} color={colors.textSecondary} />
                </TouchableOpacity>
            </View>

            <ScrollView contentContainerStyle={styles.content}>
                <ErrorBanner message={error} />

                {habit.description ? <Text style={styles.description}>{habit.description}</Text> : null}

                <View style={styles.metricsRow}>
                    <View style={styles.metricBox}>
                        <Text style={styles.metricLabel}>Racha</Text>
                        <Text style={styles.metricValue}>{streak} días</Text>
                    </View>
                    <View style={styles.metricBox}>
                        <Text style={styles.metricLabel}>Último año</Text>
                        <Text style={styles.metricValue}>{totalYear}</Text>
                    </View>
                    <View style={styles.metricBox}>
                        <Text style={styles.metricLabel}>Últimos 7 días</Text>
                        <Text style={styles.metricValue}>{doneInWeek}/7</Text>
                    </View>
                </View>

                <View style={styles.sectionCard}>
                    <Text style={styles.sectionTitle}>Vista anual</Text>
                    {loading ? (
                        <View style={styles.loadingWrap}>
                            <ActivityIndicator size="small" color={colors.accentPrimary} />
                        </View>
                    ) : (
                        <HabitYearGrid records={records} goalTarget={habit.goal.target} onToggleDate={handleToggleDate} />
                    )}
                </View>

                <View style={styles.sectionCard}>
                    <Text style={styles.sectionTitle}>Últimos 7 días</Text>
                    <View style={styles.daysRow}>
                        {last7Keys.map((dateKey) => {
                            const existing = recordByDate.get(dateKey);
                            const completed = Boolean(existing?.progress.completed);
                            return (
                                <TouchableOpacity
                                    key={dateKey}
                                    onPress={() => void handleToggleDate(dateKey, existing)}
                                    accessibilityLabel={`Registrar ${habit.name} ${dateKey}`}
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
            </ScrollView>
        </SafeAreaView>
    );
};

const styles = StyleSheet.create({
    safe: { flex: 1, backgroundColor: colors.bgCanvas },
    header: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingHorizontal: spacing[3],
        paddingVertical: spacing[3],
        backgroundColor: colors.bgSurface,
        borderBottomWidth: 1,
        borderBottomColor: colors.borderDefault,
    },
    iconBtn: { padding: spacing[1] },
    headerTitle: {
        flex: 1,
        textAlign: 'center',
        fontSize: typography.lg,
        fontWeight: '700',
        color: colors.textPrimary,
        marginHorizontal: spacing[2],
    },
    content: { padding: spacing[4], gap: spacing[4] },
    description: { fontSize: typography.sm, color: colors.textSecondary },
    metricsRow: { flexDirection: 'row', gap: spacing[2] },
    metricBox: {
        flex: 1,
        backgroundColor: colors.bgSurface,
        borderRadius: radius.md,
        borderWidth: 1,
        borderColor: colors.borderDefault,
        padding: spacing[3],
    },
    metricLabel: { fontSize: typography.xs, color: colors.textMuted },
    metricValue: { marginTop: 4, fontSize: typography.base, fontWeight: '700', color: colors.textPrimary },
    sectionCard: {
        backgroundColor: colors.bgSurface,
        borderRadius: radius.lg,
        borderWidth: 1,
        borderColor: colors.borderDefault,
        padding: spacing[4],
        gap: spacing[3],
    },
    sectionTitle: { fontSize: typography.base, fontWeight: '700', color: colors.textPrimary },
    loadingWrap: { paddingVertical: spacing[6], alignItems: 'center' },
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

export default HabitDetailScreen;
