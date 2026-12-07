import { NativeModules } from 'react-native';

/**
 * Obtiene la URL base de la API priorizando EXPO_PUBLIC_API_URL y usando el host de Metro como respaldo.
 */
const resolveApiUrl = (): string => {
    const envUrl = process.env.EXPO_PUBLIC_API_URL?.trim();
    if (envUrl) {
        return envUrl;
    }

    try {
        const scriptUrl = NativeModules?.SourceCode?.scriptURL;
        if (typeof scriptUrl === 'string' && scriptUrl.length > 0) {
            const parsed = new URL(scriptUrl);
            if (parsed.hostname) {
                return `http://${parsed.hostname}:3000`;
            }
        }
    } catch {
        // Ignora errores si SourceCode no está disponible (p. ej. entorno de pruebas)
    }

    return 'http://localhost:3000';
};

export const API_URL = resolveApiUrl();
