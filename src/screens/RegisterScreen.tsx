import React, { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { z } from 'zod';
import { useAuth } from '../context/AuthContext';
import { extractApiErrorMessage } from '../services/api';
import { RootStackParamList } from '../types/api';
import { colors, radius, spacing, typography } from '../theme/tokens';
import { AppButton } from '../components/ui/AppButton';
import { AppInput } from '../components/ui/AppInput';
import { ErrorBanner } from '../components/ui/ErrorBanner';

const registerSchema = z.object({
    fullName: z.string().trim().min(2, 'Ingresa tu nombre completo'),
    username: z.string().trim().min(2, 'Ingresa un nombre de usuario'),
    email: z.string().trim().email('Ingresa un correo válido'),
    password: z.string().min(6, 'Mínimo 6 caracteres'),
});

type Props = NativeStackScreenProps<RootStackParamList, 'Register'>;

const RegisterScreen: React.FC<Props> = ({ navigation }) => {
    const { register } = useAuth();
    const [fullName, setFullName] = useState('');
    const [username, setUsername] = useState('');
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [fieldErrors, setFieldErrors] = useState<Record<string, string | undefined>>({});
    const [apiError, setApiError] = useState<string | null>(null);
    const [submitting, setSubmitting] = useState(false);

    const handleRegister = async () => {
        setApiError(null);
        const parsed = registerSchema.safeParse({ fullName, username, email, password });
        if (!parsed.success) {
            const flat = parsed.error.flatten().fieldErrors;
            setFieldErrors({
                fullName: flat.fullName?.[0],
                username: flat.username?.[0],
                email: flat.email?.[0],
                password: flat.password?.[0],
            });
            return;
        }

        setFieldErrors({});
        setSubmitting(true);
        try {
            await register(parsed.data);
        } catch (error) {
            setApiError(
                extractApiErrorMessage(error, 'No se pudo crear la cuenta. Verifica si el correo ya está en uso.')
            );
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <SafeAreaView style={styles.safe}>
            <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.flex}>
                <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
                    <View style={styles.card}>
                        <Text style={styles.title}>Crear cuenta</Text>
                        <Text style={styles.subtitle}>Organiza tus tareas, notas y hábitos desde cualquier lugar.</Text>

                        <ErrorBanner message={apiError} />

                        <AppInput label="Nombre completo" placeholder="Juan Pérez" value={fullName} onChangeText={setFullName} error={fieldErrors.fullName} />
                        <AppInput label="Usuario" placeholder="juanp" autoCapitalize="none" value={username} onChangeText={setUsername} error={fieldErrors.username} />
                        <AppInput label="Correo electrónico" placeholder="nombre@correo.com" autoCapitalize="none" keyboardType="email-address" value={email} onChangeText={setEmail} error={fieldErrors.email} />
                        <AppInput label="Contraseña" placeholder="Mínimo 6 caracteres" secureTextEntry value={password} onChangeText={setPassword} error={fieldErrors.password} />

                        <AppButton title="Registrarme" loading={submitting} onPress={handleRegister} style={styles.submitBtn} />

                        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.linkBtn}>
                            <Text style={styles.linkText}>¿Ya tienes cuenta? Inicia sesión</Text>
                        </TouchableOpacity>
                    </View>
                </ScrollView>
            </KeyboardAvoidingView>
        </SafeAreaView>
    );
};

const styles = StyleSheet.create({
    safe: { flex: 1, backgroundColor: colors.bgCanvas },
    flex: { flex: 1 },
    container: { flexGrow: 1, justifyContent: 'center', padding: spacing[4] },
    card: {
        backgroundColor: colors.bgSurface,
        borderRadius: radius.lg,
        borderWidth: 1,
        borderColor: colors.borderDefault,
        padding: spacing[5],
    },
    title: { fontSize: typography.xl, fontWeight: '700', color: colors.textPrimary },
    subtitle: { marginTop: spacing[1], marginBottom: spacing[5], fontSize: typography.sm, color: colors.textSecondary },
    submitBtn: { marginTop: spacing[2] },
    linkBtn: { marginTop: spacing[4], alignItems: 'center' },
    linkText: { fontSize: typography.sm, fontWeight: '600', color: colors.accentPrimary },
});

export default RegisterScreen;
