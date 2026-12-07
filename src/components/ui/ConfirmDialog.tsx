import React from 'react';
import { Modal, StyleSheet, Text, View } from 'react-native';
import { colors, radius, spacing, typography } from '../../theme/tokens';
import { AppButton } from './AppButton';

interface ConfirmDialogProps {
    visible: boolean;
    title: string;
    message: string;
    confirmLabel?: string;
    loading?: boolean;
    onCancel: () => void;
    onConfirm: () => void;
}

export const ConfirmDialog: React.FC<ConfirmDialogProps> = ({
    visible,
    title,
    message,
    confirmLabel = 'Confirmar',
    loading = false,
    onCancel,
    onConfirm,
}) => (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onCancel}>
        <View style={styles.overlay}>
            <View style={styles.dialog}>
                <Text style={styles.title}>{title}</Text>
                <Text style={styles.message}>{message}</Text>
                <View style={styles.actions}>
                    <AppButton title="Cancelar" variant="outline" onPress={onCancel} style={styles.btn} />
                    <AppButton
                        title={confirmLabel}
                        variant="danger"
                        loading={loading}
                        onPress={onConfirm}
                        style={styles.btn}
                    />
                </View>
            </View>
        </View>
    </Modal>
);

const styles = StyleSheet.create({
    overlay: {
        flex: 1,
        backgroundColor: 'rgba(15, 23, 42, 0.45)',
        justifyContent: 'center',
        padding: spacing[4],
    },
    dialog: {
        backgroundColor: colors.bgSurface,
        borderRadius: radius.lg,
        padding: spacing[5],
    },
    title: {
        fontSize: typography.lg,
        fontWeight: '700',
        color: colors.textPrimary,
    },
    message: {
        marginTop: spacing[2],
        fontSize: typography.sm,
        color: colors.textSecondary,
        lineHeight: 20,
    },
    actions: {
        marginTop: spacing[5],
        flexDirection: 'row',
        gap: spacing[3],
    },
    btn: {
        flex: 1,
    },
});
