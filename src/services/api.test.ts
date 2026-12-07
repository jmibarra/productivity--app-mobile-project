import * as SecureStore from 'expo-secure-store';
import api, {
    ACCESS_TOKEN_KEY,
    REFRESH_TOKEN_KEY,
    getTasks,
    loginUser,
    storeTokens,
} from './api';

describe('Mobile API Client (Bearer & Refresh)', () => {
    beforeEach(() => {
        jest.clearAllMocks();
    });

    it('adjunta Authorization: Bearer cuando existe accessToken en SecureStore', async () => {
        (SecureStore.getItemAsync as jest.Mock).mockResolvedValue('mock-access-token');

        const adapterSpy = jest.fn().mockResolvedValue({
            data: { tasks: [], count: 0 },
            status: 200,
            statusText: 'OK',
            headers: {},
            config: {},
        });
        api.defaults.adapter = adapterSpy;

        await getTasks();

        expect(adapterSpy).toHaveBeenCalled();
        const requestConfig = adapterSpy.mock.calls[0][0];
        expect(requestConfig.headers.Authorization).toBe('Bearer mock-access-token');
        expect(requestConfig.headers['X-Client-Type']).toBe('mobile');
        expect(requestConfig.headers.Cookie).toBeUndefined();
    });

    it('almacena accessToken y refreshToken bajo las llaves oficiales en SecureStore', async () => {
        await storeTokens('acc-1', 'ref-1');
        expect(SecureStore.setItemAsync).toHaveBeenCalledWith(ACCESS_TOKEN_KEY, 'acc-1');
        expect(SecureStore.setItemAsync).toHaveBeenCalledWith(REFRESH_TOKEN_KEY, 'ref-1');
    });

    it('envía credenciales y X-Client-Type: mobile en loginUser', async () => {
        const adapterSpy = jest.fn().mockResolvedValue({
            data: {
                user: { _id: 'u1', email: 'a@b.com', username: 'ab', fullName: 'AB' },
                accessToken: 'acc',
                refreshToken: 'ref',
            },
            status: 200,
            statusText: 'OK',
            headers: {},
            config: {},
        });
        api.defaults.adapter = adapterSpy;

        const res = await loginUser('a@b.com', '123456');
        expect(res.accessToken).toBe('acc');
        expect(adapterSpy.mock.calls[0][0].headers['X-Client-Type']).toBe('mobile');
    });
});
