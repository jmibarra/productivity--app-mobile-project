import React, { ComponentRef, useMemo, useRef, useState } from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { HabitRecord } from '../types/api';
import { colors, radius, spacing, typography } from '../theme/tokens';

const MONTH_LABELS = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];
const HEATMAP_LEVEL_COLORS = ['#EBEDF0', '#9BE9A8', '#40C463', '#30A14E', '#216E39'] as const;
const TOTAL_WEEKS = 53;
const CELL_SIZE = 12;
const CELL_GAP = 3;

interface HabitYearGridProps {
    records: HabitRecord[];
    goalTarget: number;
    onToggleDate: (dateKey: string, existing?: HabitRecord) => void | Promise<void>;
    endDate?: Date;
}

const normalizeDay = (date: Date): Date => new Date(date.getFullYear(), date.getMonth(), date.getDate());

const addDaysLocal = (date: Date, days: number): Date => {
    const next = new Date(date);
    next.setDate(next.getDate() + days);
    return next;
};

export const formatDateKey = (date: Date): string => {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
};

/**
 * Calcula la fecha inicial (domingo) de las 53 semanas cubiertas por la vista anual.
 */
export const getAnnualRangeStart = (endDate: Date = new Date()): string => {
    const base = normalizeDay(endDate);
    const fiftyTwoWeeksAgo = addDaysLocal(base, -(TOTAL_WEEKS - 1) * 7);
    const gridStart = addDaysLocal(fiftyTwoWeeksAgo, -fiftyTwoWeeksAgo.getDay());
    return formatDateKey(gridStart);
};

const getIntensityLevel = (record: HabitRecord | undefined, goalTarget: number): number => {
    if (!record) return 0;

    const amount = record.progress.amount ?? 0;
    const completed = record.progress.completed;
    if (!completed && amount <= 0) return 0;

    if (goalTarget <= 1) {
        if (amount > 1) return 4;
        return completed ? 3 : 0;
    }

    const effectiveAmount = record.progress.amount ?? (completed ? goalTarget : 0);
    const ratio = effectiveAmount / goalTarget;
    if (ratio <= 0) return 0;
    if (ratio <= 0.25) return 1;
    if (ratio <= 0.5) return 2;
    if (ratio < 1) return 3;
    return 4;
};

/**
 * Grilla anual estilo GitHub con scroll horizontal para los últimos 12 meses.
 */
export const HabitYearGrid: React.FC<HabitYearGridProps> = ({ records, goalTarget, onToggleDate, endDate }) => {
    const today = useMemo(() => normalizeDay(endDate ?? new Date()), [endDate]);
    const todayKey = useMemo(() => formatDateKey(today), [today]);
    const [selectedDateKey, setSelectedDateKey] = useState<string>(todayKey);
    const scrollRef = useRef<ComponentRef<typeof ScrollView> | null>(null);
    const hasInitialScrolled = useRef(false);

    const { weeks, monthLabels, completedDaysCount, recordByDate } = useMemo(() => {
        const map = new Map(records.map((record) => [record.date, record]));
        const fiftyTwoWeeksAgo = addDaysLocal(today, -(TOTAL_WEEKS - 1) * 7);
        const gridStart = addDaysLocal(fiftyTwoWeeksAgo, -fiftyTwoWeeksAgo.getDay());

        const builtWeeks: Array<Array<{ key: string; isFuture: boolean }>> = [];
        const rawMonthMarkers = new Map<number, string>();
        let firstMonthChangeCol = TOTAL_WEEKS;
        let completedCount = 0;

        for (let weekIdx = 0; weekIdx < TOTAL_WEEKS; weekIdx++) {
            const weekDays: Array<{ key: string; isFuture: boolean }> = [];
            for (let dayIdx = 0; dayIdx < 7; dayIdx++) {
                const currentDay = addDaysLocal(gridStart, weekIdx * 7 + dayIdx);
                const key = formatDateKey(currentDay);
                const isFuture = currentDay.getTime() > today.getTime();
                weekDays.push({ key, isFuture });

                if (!isFuture) {
                    if (currentDay.getDate() === 1) {
                        rawMonthMarkers.set(weekIdx, MONTH_LABELS[currentDay.getMonth()]);
                        if (weekIdx > 0 && weekIdx < firstMonthChangeCol) {
                            firstMonthChangeCol = weekIdx;
                        }
                    }
                    if (map.get(key)?.progress.completed) {
                        completedCount += 1;
                    }
                }
            }
            builtWeeks.push(weekDays);
        }

        // Muestra el mes inicial en la columna 0 solo si no se solapa con la siguiente etiqueta
        if (!rawMonthMarkers.has(0) && firstMonthChangeCol >= 3) {
            rawMonthMarkers.set(0, MONTH_LABELS[gridStart.getMonth()]);
        }

        return {
            weeks: builtWeeks,
            monthLabels: rawMonthMarkers,
            completedDaysCount: completedCount,
            recordByDate: map,
        };
    }, [records, today]);

    const selectedRecord = recordByDate.get(selectedDateKey);
    const isSelectedCompleted = Boolean(selectedRecord?.progress.completed);

    return (
        <View style={styles.wrapper}>
            <View style={styles.matrixRow}>
                {/* Columna fija de días a la izquierda */}
                <View style={styles.dayLabelsCol}>
                    <View style={styles.monthSpacer} />
                    <View style={styles.dayLabelsStack}>
                        <Text style={styles.dayLabel} />
                        <Text style={styles.dayLabel}>Lun</Text>
                        <Text style={styles.dayLabel} />
                        <Text style={styles.dayLabel}>Mié</Text>
                        <Text style={styles.dayLabel} />
                        <Text style={styles.dayLabel}>Vie</Text>
                        <Text style={styles.dayLabel} />
                    </View>
                </View>

                <ScrollView
                    ref={scrollRef}
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    onContentSizeChange={() => {
                        if (!hasInitialScrolled.current) {
                            hasInitialScrolled.current = true;
                            scrollRef.current?.scrollToEnd({ animated: false });
                        }
                    }}
                >
                    <View>
                        {/* Cabecera de meses */}
                        <View style={styles.monthsRow}>
                            {weeks.map((_, weekIdx) => (
                                <View key={`m-${weekIdx}`} style={styles.monthCell}>
                                    {monthLabels.has(weekIdx) && (
                                        <Text numberOfLines={1} style={styles.monthLabel}>
                                            {monthLabels.get(weekIdx)}
                                        </Text>
                                    )}
                                </View>
                            ))}
                        </View>

                        {/* Matriz 53 semanas × 7 filas */}
                        <View style={styles.weeksRow}>
                            {weeks.map((week, weekIdx) => (
                                <View key={`w-${weekIdx}`} style={styles.weekCol}>
                                    {week.map((day) => {
                                        if (day.isFuture) {
                                            return <View key={day.key} style={styles.futureCell} />;
                                        }

                                        const existing = recordByDate.get(day.key);
                                        const level = getIntensityLevel(existing, goalTarget);
                                        const isSelected = selectedDateKey === day.key;

                                        return (
                                            <TouchableOpacity
                                                key={day.key}
                                                onPress={() => setSelectedDateKey(day.key)}
                                                accessibilityLabel={`Día anual ${day.key}`}
                                                style={[
                                                    styles.cell,
                                                    { backgroundColor: HEATMAP_LEVEL_COLORS[level] },
                                                    isSelected && styles.cellSelected,
                                                ]}
                                            />
                                        );
                                    })}
                                </View>
                            ))}
                        </View>
                    </View>
                </ScrollView>
            </View>

            {/* Panel compacto para registrar o desmarcar el día seleccionado */}
            <View style={styles.selectedPanel}>
                <View>
                    <Text style={styles.selectedDate}>{selectedDateKey}</Text>
                    <Text style={styles.selectedStatus}>
                        {isSelectedCompleted ? 'Completado' : 'Sin completar'}
                    </Text>
                </View>
                <TouchableOpacity
                    style={[styles.toggleBtn, isSelectedCompleted && styles.toggleBtnDone]}
                    onPress={() => void onToggleDate(selectedDateKey, selectedRecord)}
                    accessibilityLabel={`Registrar anual ${selectedDateKey}`}
                >
                    <Text style={[styles.toggleBtnText, isSelectedCompleted && styles.toggleBtnTextDone]}>
                        {isSelectedCompleted ? 'Desmarcar' : 'Marcar completado'}
                    </Text>
                </TouchableOpacity>
            </View>

            <View style={styles.footerRow}>
                <Text style={styles.footerCount}>
                    {completedDaysCount} {completedDaysCount === 1 ? 'día completado' : 'días completados'} en el último año
                </Text>
                <View style={styles.legendRow}>
                    <Text style={styles.legendLabel}>Menos</Text>
                    {HEATMAP_LEVEL_COLORS.map((color, idx) => (
                        <View key={`lg-${idx}`} style={[styles.legendBox, { backgroundColor: color }]} />
                    ))}
                    <Text style={styles.legendLabel}>Más</Text>
                </View>
            </View>
        </View>
    );
};

const styles = StyleSheet.create({
    wrapper: {
        gap: spacing[3],
    },
    matrixRow: {
        flexDirection: 'row',
        alignItems: 'flex-start',
    },
    dayLabelsCol: {
        width: 28,
        marginRight: 4,
    },
    monthSpacer: {
        height: 16,
        marginBottom: 4,
    },
    dayLabelsStack: {
        gap: CELL_GAP,
    },
    dayLabel: {
        height: CELL_SIZE,
        lineHeight: CELL_SIZE,
        fontSize: 10,
        color: colors.textMuted,
    },
    monthsRow: {
        flexDirection: 'row',
        gap: CELL_GAP,
        marginBottom: 4,
        height: 16,
    },
    monthCell: {
        width: CELL_SIZE,
        overflow: 'visible',
    },
    monthLabel: {
        position: 'absolute',
        left: 0,
        top: 0,
        width: 32,
        fontSize: 10,
        fontWeight: '500',
        color: colors.textMuted,
    },
    weeksRow: {
        flexDirection: 'row',
        gap: CELL_GAP,
    },
    weekCol: {
        gap: CELL_GAP,
    },
    cell: {
        width: CELL_SIZE,
        height: CELL_SIZE,
        borderRadius: 2,
    },
    cellSelected: {
        borderWidth: 1.5,
        borderColor: '#0F172A',
    },
    futureCell: {
        width: CELL_SIZE,
        height: CELL_SIZE,
        opacity: 0,
    },
    selectedPanel: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        backgroundColor: colors.bgSubtle,
        borderRadius: radius.md,
        borderWidth: 1,
        borderColor: colors.borderDefault,
        paddingHorizontal: spacing[3],
        paddingVertical: spacing[2],
    },
    selectedDate: {
        fontSize: typography.sm,
        fontWeight: '700',
        color: colors.textPrimary,
    },
    selectedStatus: {
        fontSize: typography.xs,
        color: colors.textSecondary,
    },
    toggleBtn: {
        backgroundColor: colors.accentPrimary,
        paddingHorizontal: spacing[3],
        paddingVertical: 7,
        borderRadius: radius.sm,
    },
    toggleBtnDone: {
        backgroundColor: colors.bgSurface,
        borderWidth: 1,
        borderColor: colors.borderDefault,
    },
    toggleBtnText: {
        fontSize: typography.xs,
        fontWeight: '600',
        color: '#FFFFFF',
    },
    toggleBtnTextDone: {
        color: colors.textPrimary,
    },
    footerRow: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: spacing[2],
    },
    footerCount: {
        fontSize: typography.xs,
        color: colors.textSecondary,
    },
    legendRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 3,
    },
    legendLabel: {
        fontSize: 10,
        color: colors.textMuted,
        marginHorizontal: 2,
    },
    legendBox: {
        width: 10,
        height: 10,
        borderRadius: 2,
    },
});
