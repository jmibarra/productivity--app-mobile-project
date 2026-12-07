import React, { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useAuth } from '../context/AuthContext';
import { RootStackParamList } from '../types/api';
import { colors, radius, spacing, typography } from '../theme/tokens';
import { AppButton } from '../components/ui/AppButton';
import { AppInput } from '../components/ui/AppInput';
import { AppCard } from '../components/ui/AppCard';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { ErrorBanner } from '../components/ui/ErrorBanner';

const SettingsScreen: React.FC = () => {
    const { userInfo, logout, updateProfile, deleteAccount } = useAuth();
    const [fullName, setFullName] = useState(userInfo?.fullName || '');
    const [username, setUsername] = useState(userInfo?.username || '');
    const [saving, setSaving] = useState(false);
    const [deleting, setDeleting] = useState(false);
    const [confirmVisible, setConfirmVisible] = useState(false);
    const [statusMessage, setStatusMessage] = useState<string | null>(null);
    const [errorMessage, setErrorMessage] = useState<string | null>(null);

    useEffect(() => {
        if (userInfo) {
            setFullName(userInfo.fullName);
            setUsername(userInfo.username);
        }
    }, [userInfo]);

    const handleSaveProfile = async () => {
        setErrorMessage(null);
        setStatusMessage(null);
        if (!fullName.trim() || !username.trim()) {
            setErrorMessage('Nombre completo y usuario son obligatorios.');
            return;
        }
        setSaving(true);
        try {
            await updateProfile({ fullName: fullName.trim(), username: username.trim() });
            setStatusMessage('Perfil actualizado correctamente.');
        } catch {
            setErrorMessage('No se pudo actualizar el perfil.');
        } finally {
            setSaving(false);
        }
    };

    const handleDeleteAccount = async () => {
        setDeleting(true);
        try {
            await deleteAccount();
        } catch {
            setErrorMessage('No se pudo eliminar la cuenta.');
            setConfirmVisible(false);
        } finally {
            setDeleting(false);
        }
    };

    return (
        <SafeAreaView style={styles.safe}>
            <View style={styles.header}>
                <Text style={styles.headerTitle}>Cuenta y configuración</Text>
                <Text style={styles.headerSubtitle}>{userInfo?.email}</Text>
            </View>

            <ScrollView contentContainerStyle={styles.content}>
                <ErrorBanner message={errorMessage} />
                {statusMessage ? (
                    <View style={styles.successBox}>
                        <Text style={styles.successText}>{statusMessage}</Text>
                    </View>
                ) : null}

                <AppCard style={styles.section}>
                    <Text style={styles.sectionTitle}>Perfil</Text>
                    <AppInput label="Nombre completo" value={fullName} onChangeText={setFullName} />
                    <AppInput label="Usuario" autoCapitalize="none" value={username} onChangeText={setUsername} />
                    <AppButton title="Guardar cambios" loading={saving} onPress={handleSaveProfile} />
                </AppCard>

                <AppCard style={styles.section}>
                    <Text style={styles.sectionTitle}>Sesión</Text>
                    <AppButton title="Cerrar sesión" variant="outline" onPress={() => void logout()} />
                </AppCard>

                <AppCard style={[styles.section, styles.dangerCard]}>
                    <Text style={[styles.sectionTitle, { color: colors.statusDanger }]}>Zona de peligro</Text>
                    <Text style={styles.dangerDesc}>
                        Eliminar la cuenta borra tus listas, tareas, notas, hábitos y registros.
                    </Text>
                    <AppButton title="Eliminar cuenta" variant="danger" onPress={() => setConfirmVisible(true)} />
                </AppCard>
            </ScrollView>

            <ConfirmDialog
                visible={confirmVisible}
                title="Confirmar eliminación"
                message="Esta acción es irreversible y eliminará todos tus datos."
                confirmLabel="Sí, eliminar"
                loading={deleting}
                onCancel={() => setConfirmVisible(false)}
                onConfirm={handleDeleteAccount}
            />
        </SafeAreaView>
    );
};

const styles = StyleSheet.create({
    safe: { flex: 1, backgroundColor: colors.bgCanvas },
    header: {
        padding: spacing[4],
        backgroundColor: colors.bgSurface,
        borderBottomWidth: 1,
        borderBottomColor: colors.borderDefault,
    },
    headerTitle: { fontSize: typography.xl, fontWeight: '700', color: colors.textPrimary },
    headerSubtitle: { marginTop: spacing[1], fontSize: typography.xs, color: colors.textMuted },
    content: { padding: spacing[4], paddingBottom: 110, gap: spacing[4] },
    section: { gap: spacing[2] },
    sectionTitle: { fontSize: typography.base, fontWeight: '700', color: colors.textPrimary, marginBottom: spacing[2] },
    dangerCard: { borderColor: '#FECACA' },
    dangerDesc: { fontSize: typography.sm, color: colors.textSecondary, marginBottom: spacing[3] },
    successBox: {
        backgroundColor: '#F0FDF4',
        borderWidth: 1,
        borderColor: '#BBF7D0',
        borderRadius: radius.sm,
        padding: spacing[3],
    },
    successText: { color: colors.statusSuccess, fontSize: typography.sm },
});

export default SettingsScreen;
