import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
    clearStoredTokens,
    deleteUserAccount,
    getMe,
    getStoredTokens,
    loginUser,
    logoutUser,
    registerUser,
    setAuthFailureHandler,
    storeTokens,
    updateUserProfile,
} from '../services/api';
import { User } from '../types/api';

export interface AuthContextValue {
    userToken: string | null;
    userInfo: User | null;
    isLoading: boolean;
    login: (email: string, password: string) => Promise<void>;
    register: (payload: {
        email: string;
        password: string;
        username?: string;
        fullName?: string;
    }) => Promise<void>;
    logout: () => Promise<void>;
    updateProfile: (payload: { username?: string; fullName?: string }) => Promise<User>;
    deleteAccount: () => Promise<void>;
}

export const AuthContext = createContext<AuthContextValue>({
    userToken: null,
    userInfo: null,
    isLoading: true,
    login: async () => {},
    register: async () => {},
    logout: async () => {},
    updateProfile: async () => {
        throw new Error('AuthProvider no inicializado');
    },
    deleteAccount: async () => {},
});

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
    const [userToken, setUserToken] = useState<string | null>(null);
    const [userInfo, setUserInfo] = useState<User | null>(null);
    const [isLoading, setIsLoading] = useState<boolean>(true);

    const resetLocalAuth = useCallback(() => {
        setUserToken(null);
        setUserInfo(null);
    }, []);

    useEffect(() => {
        setAuthFailureHandler(() => {
            resetLocalAuth();
        });
        return () => setAuthFailureHandler(null);
    }, [resetLocalAuth]);

    useEffect(() => {
        let active = true;
        const restoreSession = async () => {
            try {
                const { accessToken, refreshToken } = await getStoredTokens();
                if (!accessToken && !refreshToken) {
                    if (active) resetLocalAuth();
                    return;
                }
                const user = await getMe();
                const latestTokens = await getStoredTokens();
                if (active) {
                    setUserToken(latestTokens.accessToken);
                    setUserInfo(user);
                }
            } catch {
                await clearStoredTokens();
                if (active) resetLocalAuth();
            } finally {
                if (active) setIsLoading(false);
            }
        };

        void restoreSession();
        return () => {
            active = false;
        };
    }, [resetLocalAuth]);

    const login = async (email: string, password: string) => {
        const session = await loginUser(email, password);
        await storeTokens(session.accessToken, session.refreshToken);
        setUserToken(session.accessToken);
        setUserInfo(session.user);
    };

    const register = async (payload: {
        email: string;
        password: string;
        username?: string;
        fullName?: string;
    }) => {
        const session = await registerUser(payload);
        await storeTokens(session.accessToken, session.refreshToken);
        setUserToken(session.accessToken);
        setUserInfo(session.user);
    };

    const logout = async () => {
        try {
            const { refreshToken } = await getStoredTokens();
            await logoutUser(refreshToken);
        } catch {
            // Limpia tokens locales incluso si el servidor no responde
        } finally {
            await clearStoredTokens();
            resetLocalAuth();
        }
    };

    const updateProfile = async (payload: { username?: string; fullName?: string }) => {
        if (!userInfo) throw new Error('Sesión no iniciada');
        const updated = await updateUserProfile(userInfo._id, payload);
        setUserInfo(updated);
        return updated;
    };

    const deleteAccount = async () => {
        if (!userInfo) throw new Error('Sesión no iniciada');
        await deleteUserAccount(userInfo._id);
        await clearStoredTokens();
        resetLocalAuth();
    };

    return (
        <AuthContext.Provider
            value={{
                userToken,
                userInfo,
                isLoading,
                login,
                register,
                logout,
                updateProfile,
                deleteAccount,
            }}
        >
            {children}
        </AuthContext.Provider>
    );
};

export const useAuth = () => useContext(AuthContext);
