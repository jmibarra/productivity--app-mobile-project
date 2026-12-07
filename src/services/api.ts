import axios, { AxiosError, InternalAxiosRequestConfig } from 'axios';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';
import { API_URL } from '../constants/config';
import {
    AuthSessionResponse,
    Habit,
    HabitFrequency,
    HabitGoal,
    HabitRecord,
    HabitsResponse,
    ListFolder,
    Note,
    NotesResponse,
    Task,
    TaskList,
    TasksResponse,
    User,
} from '../types/api';

export const ACCESS_TOKEN_KEY = 'prod_app_access_token';
export const REFRESH_TOKEN_KEY = 'prod_app_refresh_token';

interface RetryableRequestConfig extends InternalAxiosRequestConfig {
    _retry?: boolean;
}

const AUTH_EXCLUDED_PATHS = ['/auth/login', '/auth/register', '/auth/refresh'];

let refreshPromise: Promise<string> | null = null;
let authFailureHandler: (() => void) | null = null;

/**
 * Registra el callback para limpiar el estado de sesión en AuthContext si falla la renovación.
 */
export const setAuthFailureHandler = (handler: (() => void) | null) => {
    authFailureHandler = handler;
};

// Helpers de almacenamiento seguro con fallback a localStorage en entorno web
const getTokenItem = async (key: string): Promise<string | null> => {
    if (Platform.OS === 'web') {
        try {
            return globalThis.localStorage?.getItem(key) ?? null;
        } catch {
            return null;
        }
    }
    return SecureStore.getItemAsync(key);
};

const setTokenItem = async (key: string, value: string): Promise<void> => {
    if (Platform.OS === 'web') {
        try {
            globalThis.localStorage?.setItem(key, value);
        } catch {
            // Ignora errores de almacenamiento restringido en navegador
        }
        return;
    }
    await SecureStore.setItemAsync(key, value);
};

const deleteTokenItem = async (key: string): Promise<void> => {
    if (Platform.OS === 'web') {
        try {
            globalThis.localStorage?.removeItem(key);
        } catch {
            // Ignora errores de almacenamiento restringido en navegador
        }
        return;
    }
    await SecureStore.deleteItemAsync(key);
};

export const getStoredTokens = async () => {
    const [accessToken, refreshToken] = await Promise.all([
        getTokenItem(ACCESS_TOKEN_KEY),
        getTokenItem(REFRESH_TOKEN_KEY),
    ]);
    return { accessToken, refreshToken };
};

export const storeTokens = async (accessToken: string, refreshToken: string) => {
    await Promise.all([
        setTokenItem(ACCESS_TOKEN_KEY, accessToken),
        setTokenItem(REFRESH_TOKEN_KEY, refreshToken),
    ]);
};

export const clearStoredTokens = async () => {
    await Promise.all([
        deleteTokenItem(ACCESS_TOKEN_KEY),
        deleteTokenItem(REFRESH_TOKEN_KEY),
    ]);
};

/**
 * Extrae un mensaje legible de errores de red o respuestas de la API.
 */
export const extractApiErrorMessage = (error: unknown, fallbackMessage: string): string => {
    if (axios.isAxiosError(error)) {
        if (!error.response) {
            return `No se pudo conectar con el servidor (${API_URL}). Verifica que la API esté activa y en la misma red.`;
        }
        const apiMessage = (error.response.data as { error?: { message?: unknown } } | undefined)?.error?.message;
        if (typeof apiMessage === 'string' && apiMessage.trim().length > 0) {
            return apiMessage;
        }
    }

    if (error instanceof Error && error.message) {
        const isGenericError =
            error.message === 'Network Error' ||
            /^Request failed with status code \d+$/i.test(error.message) ||
            /^timeout of \d+ms exceeded$/i.test(error.message);
        if (!isGenericError) {
            return error.message;
        }
    }

    return fallbackMessage;
};

const api = axios.create({
    baseURL: API_URL,
    timeout: 10000,
    headers: {
        'Content-Type': 'application/json',
        'X-Client-Type': 'mobile',
    },
});

const refreshClient = axios.create({
    baseURL: API_URL,
    timeout: 10000,
    headers: {
        'Content-Type': 'application/json',
        'X-Client-Type': 'mobile',
    },
});

api.interceptors.request.use(async (config) => {
    const token = await getTokenItem(ACCESS_TOKEN_KEY);
    if (token) {
        config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
});

api.interceptors.response.use(
    (response) => response,
    async (error: AxiosError) => {
        const originalRequest = error.config as RetryableRequestConfig | undefined;
        const status = error.response?.status;
        const requestUrl = originalRequest?.url || '';
        const isExcluded = AUTH_EXCLUDED_PATHS.some((path) => requestUrl.includes(path));

        if (status === 401 && originalRequest && !originalRequest._retry && !isExcluded) {
            originalRequest._retry = true;

            try {
                // Coordinador single-flight para evitar múltiples refresh concurrentes ante ráfagas de 401
                if (!refreshPromise) {
                    refreshPromise = (async () => {
                        const refreshToken = await getTokenItem(REFRESH_TOKEN_KEY);
                        if (!refreshToken) {
                            throw new Error('Refresh token ausente');
                        }
                        const { data } = await refreshClient.post<AuthSessionResponse>('/auth/refresh', {
                            refreshToken,
                        });
                        await storeTokens(data.accessToken, data.refreshToken);
                        return data.accessToken;
                    })();
                }

                const newAccessToken = await refreshPromise;
                originalRequest.headers.Authorization = `Bearer ${newAccessToken}`;
                return api(originalRequest);
            } catch (refreshError) {
                await clearStoredTokens();
                authFailureHandler?.();
                return Promise.reject(refreshError);
            } finally {
                refreshPromise = null;
            }
        }

        return Promise.reject(error);
    }
);

// Autenticación y Usuario
export const loginUser = async (email: string, password: string): Promise<AuthSessionResponse> => {
    const { data } = await api.post<AuthSessionResponse>('/auth/login', { email, password });
    return data;
};

export const registerUser = async (payload: {
    email: string;
    password: string;
    username?: string;
    fullName?: string;
}): Promise<AuthSessionResponse> => {
    const { data } = await api.post<AuthSessionResponse>('/auth/register', payload);
    return data;
};

export const logoutUser = async (refreshToken: string | null): Promise<void> => {
    if (refreshToken) {
        await api.post('/auth/logout', { refreshToken });
    }
};

export const getMe = async (): Promise<User> => {
    const { data } = await api.get<{ user: User }>('/auth/me');
    return data.user;
};

export const updateUserProfile = async (
    userId: string,
    payload: { username?: string; fullName?: string }
): Promise<User> => {
    const { data } = await api.patch<{ user: User }>(`/users/${userId}`, payload);
    return data.user;
};

export const deleteUserAccount = async (userId: string): Promise<void> => {
    await api.delete(`/users/${userId}`);
};

// Listas y Carpetas
export const getLists = async (): Promise<TaskList[]> => {
    const { data } = await api.get<TaskList[]>('/lists');
    return data;
};

export const createList = async (payload: {
    name: string;
    color?: string;
    icon?: string;
    folder?: string | null;
}): Promise<TaskList> => {
    const { data } = await api.post<TaskList>('/lists', payload);
    return data;
};

export const updateList = async (
    id: string,
    payload: { name?: string; color?: string; icon?: string; folder?: string | null; order?: number }
): Promise<TaskList> => {
    const { data } = await api.patch<TaskList>(`/lists/${id}`, payload);
    return data;
};

export const reorderLists = async (
    items: Array<{ id: string; order: number; folder: string | null }>
): Promise<TaskList[]> => {
    const { data } = await api.put<TaskList[]>('/lists/reorder', { items });
    return data;
};

export const deleteList = async (id: string): Promise<void> => {
    await api.delete(`/lists/${id}`);
};

export const getListFolders = async (): Promise<ListFolder[]> => {
    const { data } = await api.get<ListFolder[]>('/list-folders');
    return data;
};

export const createListFolder = async (payload: { name: string; color?: string }): Promise<ListFolder> => {
    const { data } = await api.post<ListFolder>('/list-folders', payload);
    return data;
};

export const updateListFolder = async (
    id: string,
    payload: { name?: string; color?: string; order?: number }
): Promise<ListFolder> => {
    const { data } = await api.patch<ListFolder>(`/list-folders/${id}`, payload);
    return data;
};

export const deleteListFolder = async (id: string): Promise<void> => {
    await api.delete(`/list-folders/${id}`);
};

// Tareas
export const getTasks = async (
    page = 1,
    limit = 10,
    sortBy = 'createdAt',
    sortDirection: 'asc' | 'desc' = 'desc',
    listId: string | null = null
): Promise<TasksResponse> => {
    const endpoint = listId && listId !== 'all' ? `/tasks/list/${listId}` : '/tasks';
    const { data } = await api.get<TasksResponse>(endpoint, {
        params: { page, limit, sortBy, sortDirection },
    });
    return data;
};

export const getTaskById = async (id: string): Promise<Task> => {
    const { data } = await api.get<Task>(`/tasks/${id}`);
    return data;
};

export const createTask = async (payload: {
    title: string;
    description?: string;
    completed?: boolean;
    priority?: number;
    dueDate?: string | null;
    list?: string | null;
}): Promise<Task> => {
    const { data } = await api.post<Task>('/tasks', payload);
    return data;
};

export const updateTask = async (id: string, updates: Partial<Task>): Promise<Task> => {
    const { data } = await api.patch<Task>(`/tasks/${id}`, updates);
    return data;
};

export const deleteTask = async (id: string): Promise<void> => {
    await api.delete(`/tasks/${id}`);
};

// Notas
export const getNotes = async (page = 1, limit = 50): Promise<NotesResponse> => {
    const { data } = await api.get<NotesResponse>('/notes', { params: { page, limit } });
    return data;
};

export const createNote = async (payload: {
    title: string;
    content: string;
    color: string;
    favorite?: boolean;
    date?: string | null;
}): Promise<Note> => {
    const { data } = await api.post<Note>('/notes', payload);
    return data;
};

export const updateNote = async (id: string, payload: Partial<Note>): Promise<Note> => {
    const { data } = await api.patch<Note>(`/notes/${id}`, payload);
    return data;
};

export const deleteNote = async (id: string): Promise<void> => {
    await api.delete(`/notes/${id}`);
};

// Hábitos y registros diarios
export const getHabits = async (page = 1, limit = 50): Promise<HabitsResponse> => {
    const { data } = await api.get<HabitsResponse>('/habits', { params: { page, limit } });
    return data;
};

export const createHabit = async (payload: {
    name: string;
    description?: string;
    icon: string;
    goal: HabitGoal;
    frequency: HabitFrequency;
}): Promise<Habit> => {
    const { data } = await api.post<Habit>('/habits', payload);
    return data;
};

export const updateHabit = async (
    id: string,
    payload: Partial<{
        name: string;
        description?: string;
        icon: string;
        goal: HabitGoal;
        frequency: HabitFrequency;
    }>
): Promise<Habit> => {
    const { data } = await api.patch<Habit>(`/habits/${id}`, payload);
    return data;
};

export const deleteHabit = async (id: string): Promise<void> => {
    await api.delete(`/habits/${id}`);
};

export const getHabitRecordsRange = async (
    habitId: string,
    startDate: string,
    endDate: string
): Promise<HabitRecord[]> => {
    const { data } = await api.get<HabitRecord[]>(
        `/habit/${habitId}/habit-records/range/${startDate}/${endDate}`
    );
    return data;
};

export const createHabitRecord = async (
    habitId: string,
    payload: {
        date: string;
        progress: { completed: boolean; amount?: number | null };
        notes?: string;
    }
): Promise<HabitRecord> => {
    const { data } = await api.post<HabitRecord>(`/habit/${habitId}/habit-records`, payload);
    return data;
};

export const updateHabitRecord = async (
    habitId: string,
    habitRecordId: string,
    payload: Partial<{
        date: string;
        progress: { completed: boolean; amount?: number | null };
        notes?: string;
    }>
): Promise<HabitRecord> => {
    const { data } = await api.patch<HabitRecord>(
        `/habit/${habitId}/habit-records/${habitRecordId}`,
        payload
    );
    return data;
};

export default api;
