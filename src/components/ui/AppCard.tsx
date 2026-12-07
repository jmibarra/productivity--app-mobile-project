import React from 'react';
import { StyleSheet, View, ViewProps } from 'react-native';
import { colors, radius, spacing } from '../../theme/tokens';

export const AppCard: React.FC<ViewProps> = ({ style, children, ...props }) => (
    <View style={[styles.card, style]} {...props}>
        {children}
    </View>
);

const styles = StyleSheet.create({
    card: {
        backgroundColor: colors.bgSurface,
        borderRadius: radius.md,
        borderWidth: 1,
        borderColor: colors.borderDefault,
        padding: spacing[4],
    },
});
