import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, radius, spacing, typography } from '../theme/tokens';

export type TaskPriorityValue = 1 | 2 | 3;

export interface TaskPriorityConfig {
    value: TaskPriorityValue;
    label: string;
    icon: 'arrow-down' | 'flag' | 'flame';
    color: string;
    bgColor: string;
    borderColor: string;
}

export const TASK_PRIORITIES: readonly TaskPriorityConfig[] = [
    {
        value: 1,
        label: 'Baja',
        icon: 'arrow-down',
        color: '#2563EB',
        bgColor: '#EFF6FF',
        borderColor: '#BFDBFE',
    },
    {
        value: 2,
        label: 'Media',
        icon: 'flag',
        color: '#D97706',
        bgColor: '#FFFBEB',
        borderColor: '#FDE68A',
    },
    {
        value: 3,
        label: 'Alta',
        icon: 'flame',
        color: '#DC2626',
        bgColor: '#FEF2F2',
        borderColor: '#FECACA',
    },
] as const;

/**
 * Obtiene la configuración de ícono y color correspondiente a una prioridad numérica (1-3).
 */
export const getTaskPriorityConfig = (priority?: number): TaskPriorityConfig | undefined => {
    if (priority === undefined || priority === null) return undefined;
    return TASK_PRIORITIES.find((item) => item.value === Number(priority));
};

interface TaskPriorityBadgeProps {
    priority?: number;
}

/**
 * Insignia compacta con ícono y color representativo para las tarjetas de tarea.
 */
export const TaskPriorityBadge: React.FC<TaskPriorityBadgeProps> = ({ priority }) => {
    const config = getTaskPriorityConfig(priority);
    if (!config) return null;

    return (
        <View
            accessibilityLabel={`Prioridad ${config.label}`}
            style={[
                styles.badge,
                {
                    backgroundColor: config.bgColor,
                    borderColor: config.borderColor,
                },
            ]}
        >
            <Ionicons name={config.icon} size={15} color={config.color} />
        </View>
    );
};

interface TaskPrioritySelectorProps {
    value: number;
    onChange: (value: TaskPriorityValue) => void;
}

/**
 * Selector visual de prioridad mediante iconos para pantallas de creación y detalle.
 */
export const TaskPrioritySelector: React.FC<TaskPrioritySelectorProps> = ({ value, onChange }) => {
    const normalizedValue = Number(value);

    return (
        <View accessibilityRole="radiogroup" style={styles.selectorRow}>
            {TASK_PRIORITIES.map((item) => {
                const isSelected = normalizedValue === item.value;

                return (
                    <TouchableOpacity
                        key={item.value}
                        accessibilityRole="radio"
                        accessibilityState={{ selected: isSelected }}
                        accessibilityLabel={`Prioridad ${item.label}`}
                        onPress={() => onChange(item.value)}
                        style={[
                            styles.selectorCard,
                            isSelected && {
                                backgroundColor: item.bgColor,
                                borderColor: item.color,
                            },
                        ]}
                    >
                        <Ionicons
                            name={item.icon}
                            size={20}
                            color={isSelected ? item.color : colors.textSecondary}
                        />
                        <Text
                            style={[
                                styles.selectorLabel,
                                isSelected && { color: item.color, fontWeight: '700' },
                            ]}
                        >
                            {item.label}
                        </Text>
                    </TouchableOpacity>
                );
            })}
        </View>
    );
};

const styles = StyleSheet.create({
    badge: {
        width: 28,
        height: 28,
        borderRadius: radius.sm,
        borderWidth: 1,
        alignItems: 'center',
        justifyContent: 'center',
        marginRight: spacing[1],
    },
    selectorRow: {
        flexDirection: 'row',
        gap: spacing[2],
        marginBottom: spacing[3],
    },
    selectorCard: {
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center',
        gap: 4,
        paddingVertical: spacing[2],
        borderRadius: radius.md,
        borderWidth: 1,
        borderColor: colors.borderDefault,
        backgroundColor: colors.bgSurface,
    },
    selectorLabel: {
        fontSize: typography.xs,
        color: colors.textSecondary,
        fontWeight: '500',
    },
});
