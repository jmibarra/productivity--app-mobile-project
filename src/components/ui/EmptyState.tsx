import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, radius, spacing, typography } from '../../theme/tokens';

interface EmptyStateProps {
    icon?: keyof typeof Ionicons.glyphMap;
    title: string;
    description?: string;
}

export const EmptyState: React.FC<EmptyStateProps> = ({ icon = 'albums-outline', title, description }) => (
    <View style={styles.container}>
        <Ionicons name={icon} size={36} color={colors.textMuted} />
        <Text style={styles.title}>{title}</Text>
        {description ? <Text style={styles.description}>{description}</Text> : null}
    </View>
);

const styles = StyleSheet.create({
    container: {
        alignItems: 'center',
        justifyContent: 'center',
        paddingVertical: spacing[6],
        paddingHorizontal: spacing[4],
        backgroundColor: colors.bgSurface,
        borderRadius: radius.lg,
        borderWidth: 1,
        borderColor: colors.borderDefault,
        borderStyle: 'dashed',
        marginTop: spacing[4],
    },
    title: {
        marginTop: spacing[3],
        fontSize: typography.base,
        fontWeight: '600',
        color: colors.textPrimary,
        textAlign: 'center',
    },
    description: {
        marginTop: spacing[1],
        fontSize: typography.sm,
        color: colors.textSecondary,
        textAlign: 'center',
    },
});
