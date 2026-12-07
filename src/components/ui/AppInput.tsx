import React from 'react';
import { StyleSheet, Text, TextInput, TextInputProps, View } from 'react-native';
import { colors, radius, spacing, typography } from '../../theme/tokens';

interface AppInputProps extends TextInputProps {
    label?: string;
    error?: string;
}

export const AppInput: React.FC<AppInputProps> = ({ label, error, style, ...props }) => (
    <View style={styles.container}>
        {label ? <Text style={styles.label}>{label}</Text> : null}
        <TextInput
            placeholderTextColor={colors.textMuted}
            style={[styles.input, error ? styles.inputError : null, style]}
            {...props}
        />
        {error ? <Text style={styles.error}>{error}</Text> : null}
    </View>
);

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
    input: {
        minHeight: 44,
        borderWidth: 1,
        borderColor: colors.borderDefault,
        borderRadius: radius.sm,
        backgroundColor: colors.bgSurface,
        paddingHorizontal: spacing[3],
        paddingVertical: spacing[2],
        fontSize: typography.base,
        color: colors.textPrimary,
    },
    inputError: {
        borderColor: colors.statusDanger,
    },
    error: {
        marginTop: spacing[1],
        fontSize: typography.xs,
        color: colors.statusDanger,
    },
});
