import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { colors, radius, spacing, typography } from '../../theme/tokens';

interface ErrorBannerProps {
    message: string | null;
}

export const ErrorBanner: React.FC<ErrorBannerProps> = ({ message }) => {
    if (!message) return null;
    return (
        <View style={styles.banner}>
            <Text style={styles.text}>{message}</Text>
        </View>
    );
};

const styles = StyleSheet.create({
    banner: {
        backgroundColor: '#FEF2F2',
        borderWidth: 1,
        borderColor: '#FECACA',
        borderRadius: radius.sm,
        padding: spacing[3],
        marginBottom: spacing[3],
    },
    text: {
        color: colors.statusDanger,
        fontSize: typography.sm,
    },
});
