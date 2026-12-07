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

const loginSchema = z.object({
    email: z.string().trim().email('Ingresa un correo válido'),
    password: z.string().min(1, 'Ingresa tu contraseña'),
});

type Props = NativeStackScreenProps<RootStackParamList, 'Login'>;

const LoginScreen: React.FC<Props> = ({ navigation }) => {
    const { login } = useAuth();
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [fieldErrors, setFieldErrors] = useState<{ email?: string; password?: string }>({});
    const [apiError, setApiError] = useState<string | null>(null);
    const [submitting, setSubmitting] = useState(false);

    const handleLogin = async () => {
        setApiError(null);
        const parsed = loginSchema.safeParse({ email, password });
        if (!parsed.success) {
            const flat = parsed.error.flatten().fieldErrors;
            setFieldErrors({ email: flat.email?.[0], password: flat.password?.[0] });
            return;
        }
        setFieldErrors({});
        setSubmitting(true);
        try {
            await login(parsed.data.email, parsed.data.password);
        } catch (error) {
            setApiError(
                extractApiErrorMessage(error, 'Credenciales inválidas o error de conexión con el servidor.')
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
                        <Text style={styles.title}>Iniciar sesión</Text>
                        <Text style={styles.subtitle}>Accede a tus tareas, notas y hábitos.</Text>

                        <ErrorBanner message={apiError} />

                        <AppInput
                            label="Correo electrónico"
                            placeholder="nombre@correo.com"
                            autoCapitalize="none"
                            keyboardType="email-address"
                            value={email}
                            onChangeText={setEmail}
                            error={fieldErrors.email}
                        />

                        <AppInput
                            label="Contraseña"
                            placeholder="••••••••"
                            secureTextEntry
                            value={password}
                            onChangeText={setPassword}
                            error={fieldErrors.password}
                        />

                        <AppButton title="Ingresar" loading={submitting} onPress={handleLogin} style={styles.submitBtn} />

                        <TouchableOpacity onPress={() => navigation.navigate('Register')} style={styles.linkBtn}>
                            <Text style={styles.linkText}>¿No tienes cuenta? Regístrate</Text>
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

export default LoginScreen;
