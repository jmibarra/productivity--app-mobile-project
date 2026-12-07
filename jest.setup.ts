jest.mock('expo-secure-store', () => ({
    getItemAsync: jest.fn().mockResolvedValue(null),
    setItemAsync: jest.fn().mockResolvedValue(undefined),
    deleteItemAsync: jest.fn().mockResolvedValue(undefined),
}));

jest.mock('@expo/vector-icons', () => {
    const mockReact = require('react');
    const { Text } = require('react-native');
    return {
        Ionicons: ({ name }: { name: string }) => mockReact.createElement(Text, null, name),
    };
});

jest.mock('react-native-markdown-display', () => {
    const mockReact = require('react');
    const { Text } = require('react-native');
    return {
        __esModule: true,
        default: ({ children }: { children?: unknown }) => mockReact.createElement(Text, null, children),
    };
});
