import React from 'react';
import { Modal, StyleSheet, Text, TouchableOpacity, TouchableWithoutFeedback, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, radius, spacing, typography } from '../theme/tokens';

export type CreateOptionType = 'Task' | 'Note' | 'Habit';

interface CreateOptionsModalProps {
    visible: boolean;
    onClose: () => void;
    onSelect: (option: CreateOptionType) => void;
}

const CreateOptionsModal: React.FC<CreateOptionsModalProps> = ({ visible, onClose, onSelect }) => (
    <Modal animationType="fade" transparent visible={visible} onRequestClose={onClose}>
        <TouchableWithoutFeedback onPress={onClose}>
            <View style={styles.overlay}>
                <TouchableWithoutFeedback>
                    <View style={styles.container}>
                        <Text style={styles.title}>Crear nuevo</Text>
                        <View style={styles.row}>
                            <TouchableOpacity style={styles.option} onPress={() => onSelect('Task')}>
                                <View style={[styles.iconCircle, { backgroundColor: colors.accentPrimary }]}>
                                    <Ionicons name="checkbox-outline" size={26} color="#FFFFFF" />
                                </View>
                                <Text style={styles.label}>Tarea</Text>
                            </TouchableOpacity>

                            <TouchableOpacity style={styles.option} onPress={() => onSelect('Note')}>
                                <View style={[styles.iconCircle, { backgroundColor: colors.statusWarning }]}>
                                    <Ionicons name="document-text-outline" size={26} color="#FFFFFF" />
                                </View>
                                <Text style={styles.label}>Nota</Text>
                            </TouchableOpacity>

                            <TouchableOpacity style={styles.option} onPress={() => onSelect('Habit')}>
                                <View style={[styles.iconCircle, { backgroundColor: colors.statusSuccess }]}>
                                    <Ionicons name="calendar-outline" size={26} color="#FFFFFF" />
                                </View>
                                <Text style={styles.label}>Hábito</Text>
                            </TouchableOpacity>
                        </View>

                        <TouchableOpacity style={styles.closeButton} onPress={onClose} accessibilityLabel="Cerrar menú de creación">
                            <Ionicons name="close" size={22} color={colors.textSecondary} />
                        </TouchableOpacity>
                    </View>
                </TouchableWithoutFeedback>
            </View>
        </TouchableWithoutFeedback>
    </Modal>
);

const styles = StyleSheet.create({
    overlay: {
        flex: 1,
        backgroundColor: 'rgba(15, 23, 42, 0.45)',
        justifyContent: 'flex-end',
    },
    container: {
        backgroundColor: colors.bgSurface,
        borderTopLeftRadius: radius.lg,
        borderTopRightRadius: radius.lg,
        padding: spacing[5],
        paddingBottom: spacing[6],
        alignItems: 'center',
    },
    title: {
        fontSize: typography.lg,
        fontWeight: '700',
        color: colors.textPrimary,
        marginBottom: spacing[5],
    },
    row: {
        flexDirection: 'row',
        justifyContent: 'space-around',
        width: '100%',
        marginBottom: spacing[4],
    },
    option: {
        alignItems: 'center',
    },
    iconCircle: {
        width: 56,
        height: 56,
        borderRadius: 28,
        alignItems: 'center',
        justifyContent: 'center',
        marginBottom: spacing[2],
    },
    label: {
        fontSize: typography.sm,
        fontWeight: '600',
        color: colors.textPrimary,
    },
    closeButton: {
        marginTop: spacing[2],
        padding: spacing[2],
        borderRadius: 20,
        backgroundColor: colors.bgSubtle,
    },
});

export default CreateOptionsModal;
