import React, { useMemo, useState } from 'react';
import { Modal, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, radius, spacing, typography } from '../../theme/tokens';

const WEEK_DAYS = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'] as const;
const MONTH_NAMES = [
    'Enero',
    'Febrero',
    'Marzo',
    'Abril',
    'Mayo',
    'Junio',
    'Julio',
    'Agosto',
    'Septiembre',
    'Octubre',
    'Noviembre',
    'Diciembre',
] as const;
const SHORT_MONTH_NAMES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'] as const;

interface DatePickerFieldProps {
    label: string;
    value: string;
    onChange: (value: string) => void;
    placeholder?: string;
}

const formatLocalDateKey = (date: Date): string => {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
};

const parseDateKeyLocal = (value: string): Date | null => {
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value.trim());
    if (!match) return null;
    const year = Number(match[1]);
    const month = Number(match[2]) - 1;
    const day = Number(match[3]);
    const parsed = new Date(year, month, day);
    if (parsed.getFullYear() !== year || parsed.getMonth() !== month || parsed.getDate() !== day) {
        return null;
    }
    return parsed;
};

const formatDisplayDate = (value: string): string | null => {
    const parsed = parseDateKeyLocal(value);
    if (!parsed) return null;
    return `${parsed.getDate()} ${SHORT_MONTH_NAMES[parsed.getMonth()]} ${parsed.getFullYear()}`;
};

const addDaysLocal = (date: Date, days: number): Date => {
    const next = new Date(date.getFullYear(), date.getMonth(), date.getDate());
    next.setDate(next.getDate() + days);
    return next;
};

/**
 * Selector visual de fechas con modal de calendario mensual y accesos rápidos.
 */
export const DatePickerField: React.FC<DatePickerFieldProps> = ({
    label,
    value,
    onChange,
    placeholder = 'Sin fecha límite',
}) => {
    const [visible, setVisible] = useState(false);
    const [displayMonth, setDisplayMonth] = useState<{ year: number; month: number }>(() => {
        const initial = parseDateKeyLocal(value) ?? new Date();
        return { year: initial.getFullYear(), month: initial.getMonth() };
    });

    const todayKey = useMemo(() => formatLocalDateKey(new Date()), []);
    const formattedValue = useMemo(() => formatDisplayDate(value), [value]);

    const openPicker = () => {
        const base = parseDateKeyLocal(value) ?? new Date();
        setDisplayMonth({ year: base.getFullYear(), month: base.getMonth() });
        setVisible(true);
    };

    const handleSelectDateKey = (dateKey: string) => {
        onChange(dateKey);
        setVisible(false);
    };

    const handleShiftMonth = (delta: number) => {
        setDisplayMonth((prev) => {
            const shifted = new Date(prev.year, prev.month + delta, 1);
            return { year: shifted.getFullYear(), month: shifted.getMonth() };
        });
    };

    const calendarCells = useMemo(() => {
        const firstDayOfMonth = new Date(displayMonth.year, displayMonth.month, 1);
        const startOffset = firstDayOfMonth.getDay();
        const daysInMonth = new Date(displayMonth.year, displayMonth.month + 1, 0).getDate();

        const cells: Array<{ key: string; dayNumber: number | null; dateKey?: string }> = [];
        for (let i = 0; i < startOffset; i++) {
            cells.push({ key: `empty-start-${i}`, dayNumber: null });
        }
        for (let day = 1; day <= daysInMonth; day++) {
            const cellDate = new Date(displayMonth.year, displayMonth.month, day);
            const dateKey = formatLocalDateKey(cellDate);
            cells.push({ key: dateKey, dayNumber: day, dateKey });
        }
        while (cells.length % 7 !== 0) {
            cells.push({ key: `empty-end-${cells.length}`, dayNumber: null });
        }
        return cells;
    }, [displayMonth.year, displayMonth.month]);

    const today = new Date();
    const quickOptions = [
        { label: 'Hoy', dateKey: formatLocalDateKey(today) },
        { label: 'Mañana', dateKey: formatLocalDateKey(addDaysLocal(today, 1)) },
        { label: 'Próx. semana', dateKey: formatLocalDateKey(addDaysLocal(today, 7)) },
    ];

    return (
        <View style={styles.container}>
            <Text style={styles.label}>{label}</Text>
            <View style={styles.fieldRow}>
                <TouchableOpacity
                    style={styles.triggerBtn}
                    onPress={openPicker}
                    accessibilityLabel={`Seleccionar ${label}`}
                >
                    <Ionicons
                        name="calendar-outline"
                        size={18}
                        color={formattedValue ? colors.accentPrimary : colors.textMuted}
                    />
                    <Text style={[styles.valueText, !formattedValue && styles.placeholderText]}>
                        {formattedValue ?? placeholder}
                    </Text>
                </TouchableOpacity>

                {value ? (
                    <TouchableOpacity
                        style={styles.clearBtn}
                        onPress={() => onChange('')}
                        accessibilityLabel={`Limpiar ${label}`}
                    >
                        <Ionicons name="close-circle" size={18} color={colors.textMuted} />
                    </TouchableOpacity>
                ) : null}
            </View>

            <Modal visible={visible} transparent animationType="fade" onRequestClose={() => setVisible(false)}>
                <View style={styles.modalOverlay}>
                    <View style={styles.modalCard}>
                        <View style={styles.modalHeader}>
                            <Text style={styles.modalTitle}>Seleccionar fecha</Text>
                            <TouchableOpacity onPress={() => setVisible(false)} accessibilityLabel="Cerrar calendario">
                                <Ionicons name="close" size={22} color={colors.textSecondary} />
                            </TouchableOpacity>
                        </View>

                        <View style={styles.quickRow}>
                            {quickOptions.map((opt) => (
                                <TouchableOpacity
                                    key={opt.label}
                                    style={[styles.quickChip, value === opt.dateKey && styles.quickChipActive]}
                                    onPress={() => handleSelectDateKey(opt.dateKey)}
                                >
                                    <Text
                                        style={[
                                            styles.quickChipText,
                                            value === opt.dateKey && styles.quickChipTextActive,
                                        ]}
                                    >
                                        {opt.label}
                                    </Text>
                                </TouchableOpacity>
                            ))}
                            <TouchableOpacity style={styles.quickChip} onPress={() => handleSelectDateKey('')}>
                                <Text style={styles.quickChipText}>Sin fecha</Text>
                            </TouchableOpacity>
                        </View>

                        <View style={styles.monthBar}>
                            <TouchableOpacity
                                onPress={() => handleShiftMonth(-1)}
                                style={styles.monthNavBtn}
                                accessibilityLabel="Mes anterior"
                            >
                                <Ionicons name="chevron-back" size={18} color={colors.textPrimary} />
                            </TouchableOpacity>
                            <Text style={styles.monthTitle}>
                                {MONTH_NAMES[displayMonth.month]} {displayMonth.year}
                            </Text>
                            <TouchableOpacity
                                onPress={() => handleShiftMonth(1)}
                                style={styles.monthNavBtn}
                                accessibilityLabel="Mes siguiente"
                            >
                                <Ionicons name="chevron-forward" size={18} color={colors.textPrimary} />
                            </TouchableOpacity>
                        </View>

                        <View style={styles.weekHeader}>
                            {WEEK_DAYS.map((dayName) => (
                                <Text key={dayName} style={styles.weekDayText}>
                                    {dayName}
                                </Text>
                            ))}
                        </View>

                        <View style={styles.daysGrid}>
                            {calendarCells.map((cell) => {
                                if (!cell.dayNumber || !cell.dateKey) {
                                    return <View key={cell.key} style={styles.dayCellSlot} />;
                                }

                                const isSelected = value === cell.dateKey;
                                const isToday = todayKey === cell.dateKey;

                                return (
                                    <View key={cell.key} style={styles.dayCellSlot}>
                                        <TouchableOpacity
                                            onPress={() => handleSelectDateKey(cell.dateKey!)}
                                            accessibilityLabel={`Fecha ${cell.dateKey}`}
                                            style={[
                                                styles.dayBtn,
                                                isToday && styles.dayBtnToday,
                                                isSelected && styles.dayBtnSelected,
                                            ]}
                                        >
                                            <Text
                                                style={[
                                                    styles.dayBtnText,
                                                    isToday && styles.dayBtnTextToday,
                                                    isSelected && styles.dayBtnTextSelected,
                                                ]}
                                            >
                                                {cell.dayNumber}
                                            </Text>
                                        </TouchableOpacity>
                                    </View>
                                );
                            })}
                        </View>
                    </View>
                </View>
            </Modal>
        </View>
    );
};

const styles = StyleSheet.create({
    container: {
        width: '100%',
        marginBottom: spacing[3],
    },
    label: {
        fontSize: typography.xs,
        fontWeight: '600',
        color: colors.textSecondary,
        marginBottom: spacing[1],
    },
    fieldRow: {
        minHeight: 44,
        flexDirection: 'row',
        alignItems: 'center',
        borderWidth: 1,
        borderColor: colors.borderDefault,
        borderRadius: radius.sm,
        backgroundColor: colors.bgSurface,
    },
    triggerBtn: {
        flex: 1,
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing[2],
        paddingHorizontal: spacing[3],
        paddingVertical: spacing[2],
    },
    valueText: {
        fontSize: typography.base,
        color: colors.textPrimary,
    },
    placeholderText: {
        color: colors.textMuted,
    },
    clearBtn: {
        paddingHorizontal: spacing[3],
        paddingVertical: spacing[2],
    },
    modalOverlay: {
        flex: 1,
        backgroundColor: 'rgba(15,23,42,0.45)',
        justifyContent: 'center',
        padding: spacing[4],
    },
    modalCard: {
        backgroundColor: colors.bgSurface,
        borderRadius: radius.lg,
        padding: spacing[4],
        gap: spacing[3],
    },
    modalHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
    },
    modalTitle: {
        fontSize: typography.base,
        fontWeight: '700',
        color: colors.textPrimary,
    },
    quickRow: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: spacing[2],
    },
    quickChip: {
        paddingHorizontal: spacing[2],
        paddingVertical: 5,
        borderRadius: radius.sm,
        borderWidth: 1,
        borderColor: colors.borderDefault,
        backgroundColor: colors.bgSubtle,
    },
    quickChipActive: {
        borderColor: colors.accentPrimary,
        backgroundColor: colors.accentSoft,
    },
    quickChipText: {
        fontSize: typography.xs,
        fontWeight: '600',
        color: colors.textSecondary,
    },
    quickChipTextActive: {
        color: colors.accentPrimary,
    },
    monthBar: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
    },
    monthNavBtn: {
        padding: spacing[1],
        borderRadius: radius.sm,
        backgroundColor: colors.bgSubtle,
    },
    monthTitle: {
        fontSize: typography.sm,
        fontWeight: '700',
        color: colors.textPrimary,
    },
    weekHeader: {
        flexDirection: 'row',
    },
    weekDayText: {
        width: '14.2857%',
        textAlign: 'center',
        fontSize: typography.xs,
        fontWeight: '600',
        color: colors.textMuted,
    },
    daysGrid: {
        flexDirection: 'row',
        flexWrap: 'wrap',
    },
    dayCellSlot: {
        width: '14.2857%',
        alignItems: 'center',
        marginVertical: 2,
    },
    dayBtn: {
        width: 34,
        height: 34,
        borderRadius: 17,
        alignItems: 'center',
        justifyContent: 'center',
    },
    dayBtnToday: {
        borderWidth: 1,
        borderColor: colors.accentPrimary,
    },
    dayBtnSelected: {
        backgroundColor: colors.accentPrimary,
    },
    dayBtnText: {
        fontSize: typography.sm,
        color: colors.textPrimary,
        fontWeight: '500',
    },
    dayBtnTextToday: {
        color: colors.accentPrimary,
        fontWeight: '700',
    },
    dayBtnTextSelected: {
        color: '#FFFFFF',
        fontWeight: '700',
    },
});
