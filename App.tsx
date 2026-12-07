import React, { useState } from 'react';
import { ActivityIndicator, StyleSheet, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator, NativeStackNavigationProp } from '@react-navigation/native-stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AuthProvider, useAuth } from './src/context/AuthContext';
import { MainTabParamList, RootStackParamList } from './src/types/api';
import { colors } from './src/theme/tokens';
import LoginScreen from './src/screens/LoginScreen';
import RegisterScreen from './src/screens/RegisterScreen';
import TasksScreen from './src/screens/TasksScreen';
import NotesScreen from './src/screens/NotesScreen';
import HabitsScreen from './src/screens/HabitsScreen';
import SettingsScreen from './src/screens/SettingsScreen';
import TaskDetailScreen from './src/screens/TaskDetailScreen';
import CreateTaskScreen from './src/screens/CreateTaskScreen';
import NoteEditorScreen from './src/screens/NoteEditorScreen';
import HabitFormScreen from './src/screens/HabitFormScreen';
import HabitDetailScreen from './src/screens/HabitDetailScreen';
import CreateOptionsModal, { CreateOptionType } from './src/components/CreateOptionsModal';

const Stack = createNativeStackNavigator<RootStackParamList>();
const Tab = createBottomTabNavigator<MainTabParamList>();

const FloatingCreateButton: React.FC<{ onPress: () => void }> = ({ onPress }) => (
    <TouchableOpacity style={styles.fabWrap} onPress={onPress} activeOpacity={0.85} accessibilityLabel="Crear elemento">
        <View style={styles.fabCircle}>
            <Ionicons name="add" size={32} color="#FFFFFF" />
        </View>
    </TouchableOpacity>
);

const MainTabs: React.FC<{ navigation: NativeStackNavigationProp<RootStackParamList> }> = ({ navigation }) => {
    const [modalVisible, setModalVisible] = useState(false);

    const handleSelectOption = (option: CreateOptionType) => {
        setModalVisible(false);
        if (option === 'Task') {
            navigation.navigate('CreateTask');
        } else if (option === 'Note') {
            navigation.navigate('NoteEditor');
        } else {
            navigation.navigate('HabitForm');
        }
    };

    return (
        <>
            <Tab.Navigator
                screenOptions={({ route }) => ({
                    headerShown: false,
                    tabBarActiveTintColor: colors.accentPrimary,
                    tabBarInactiveTintColor: colors.textMuted,
                    tabBarStyle: styles.tabBar,
                    tabBarShowLabel: true,
                    tabBarLabelStyle: { marginBottom: 4, fontSize: 11, fontWeight: '600' },
                    tabBarIcon: ({ focused, color, size }) => {
                        let iconName: keyof typeof Ionicons.glyphMap = 'list-outline';
                        if (route.name === 'Tasks') {
                            iconName = focused ? 'checkbox' : 'checkbox-outline';
                        } else if (route.name === 'Notes') {
                            iconName = focused ? 'document-text' : 'document-text-outline';
                        } else if (route.name === 'Habits') {
                            iconName = focused ? 'calendar' : 'calendar-outline';
                        } else if (route.name === 'Cuenta') {
                            iconName = focused ? 'person-circle' : 'person-circle-outline';
                        }
                        return <Ionicons name={iconName} size={size} color={color} />;
                    },
                })}
            >
                <Tab.Screen name="Tasks" component={TasksScreen} options={{ title: 'Tareas' }} />
                <Tab.Screen name="Notes" component={NotesScreen} options={{ title: 'Notas' }} />
                <Tab.Screen
                    name="Create"
                    component={View}
                    options={{
                        tabBarButton: () => <FloatingCreateButton onPress={() => setModalVisible(true)} />,
                        tabBarLabel: () => null,
                    }}
                />
                <Tab.Screen name="Habits" component={HabitsScreen} options={{ title: 'Hábitos' }} />
                <Tab.Screen name="Cuenta" component={SettingsScreen} options={{ title: 'Cuenta' }} />
            </Tab.Navigator>

            <CreateOptionsModal
                visible={modalVisible}
                onClose={() => setModalVisible(false)}
                onSelect={handleSelectOption}
            />
        </>
    );
};

const AppNavigator: React.FC = () => {
    const { isLoading, userToken } = useAuth();

    if (isLoading) {
        return (
            <View style={styles.loadingCenter}>
                <ActivityIndicator size="large" color={colors.accentPrimary} />
            </View>
        );
    }

    return (
        <NavigationContainer>
            <Stack.Navigator>
                {userToken === null ? (
                    <>
                        <Stack.Screen name="Login" component={LoginScreen} options={{ headerShown: false }} />
                        <Stack.Screen name="Register" component={RegisterScreen} options={{ headerShown: false }} />
                    </>
                ) : (
                    <>
                        <Stack.Screen name="Main" component={MainTabs} options={{ headerShown: false }} />
                        <Stack.Screen
                            name="TaskDetail"
                            component={TaskDetailScreen}
                            options={{ title: 'Detalle de tarea', headerBackTitle: 'Atrás' }}
                        />
                        <Stack.Screen name="CreateTask" component={CreateTaskScreen} options={{ headerShown: false }} />
                        <Stack.Screen name="NoteEditor" component={NoteEditorScreen} options={{ headerShown: false }} />
                        <Stack.Screen name="HabitForm" component={HabitFormScreen} options={{ headerShown: false }} />
                        <Stack.Screen name="HabitDetail" component={HabitDetailScreen} options={{ headerShown: false }} />
                    </>
                )}
            </Stack.Navigator>
        </NavigationContainer>
    );
};

const styles = StyleSheet.create({
    loadingCenter: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
        backgroundColor: colors.bgCanvas,
    },
    tabBar: {
        position: 'absolute',
        bottom: 0,
        backgroundColor: colors.bgSurface,
        borderTopWidth: 1,
        borderTopColor: colors.borderDefault,
        height: 82,
        paddingTop: 6,
    },
    fabWrap: {
        top: -24,
        justifyContent: 'center',
        alignItems: 'center',
    },
    fabCircle: {
        width: 60,
        height: 60,
        borderRadius: 30,
        backgroundColor: colors.accentPrimary,
        justifyContent: 'center',
        alignItems: 'center',
        elevation: 5,
    },
});

export default function App() {
    return (
        <SafeAreaProvider>
            <AuthProvider>
                <AppNavigator />
            </AuthProvider>
        </SafeAreaProvider>
    );
}
