import React from 'react';
import { ActivityIndicator, StyleSheet, Text, TouchableOpacity, TouchableOpacityProps } from 'react-native';
import { colors, radius, spacing, typography } from '../../theme/tokens';

type ButtonVariant = 'primary' | 'outline' | 'danger' | 'ghost';

interface AppButtonProps extends TouchableOpacityProps {
    title: string;
    variant?: ButtonVariant;
    loading?: boolean;
}

export const AppButton: React.FC<AppButtonProps> = ({
    title,
    variant = 'primary',
    loading = false,
    disabled,
    style,
    ...props
}) => {
    const isDisabled = disabled || loading;

    return (
        <TouchableOpacity
            disabled={isDisabled}
            activeOpacity={0.8}
            style={[
                styles.base,
                variant === 'primary' && styles.primary,
                variant === 'outline' && styles.outline,
                variant === 'danger' && styles.danger,
                variant === 'ghost' && styles.ghost,
                isDisabled && styles.disabled,
                style,
            ]}
            {...props}
        >
            {loading ? (
                <ActivityIndicator color={variant === 'outline' || variant === 'ghost' ? colors.accentPrimary : '#FFFFFF'} />
            ) : (
                <Text
                    style={[
                        styles.text,
                        (variant === 'outline' || variant === 'ghost') && styles.textDark,
                    ]}
                >
                    {title}
                </Text>
            )}
        </TouchableOpacity>
    );
};

const styles = StyleSheet.create({
    base: {
        height: 46,
        borderRadius: radius.md,
        alignItems: 'center',
        justifyContent: 'center',
        paddingHorizontal: spacing[4],
        borderWidth: 1,
        borderColor: 'transparent',
    },
    primary: {
        backgroundColor: colors.accentPrimary,
    },
    outline: {
        backgroundColor: colors.bgSurface,
        borderColor: colors.borderDefault,
    },
    danger: {
        backgroundColor: colors.statusDanger,
    },
    ghost: {
        backgroundColor: 'transparent',
    },
    disabled: {
        opacity: 0.55,
    },
    text: {
        color: '#FFFFFF',
        fontSize: typography.base,
        fontWeight: '600',
    },
    textDark: {
        color: colors.textPrimary,
    },
});
