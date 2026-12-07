import React from 'react';
import { fireEvent, render, waitFor } from '@testing-library/react-native';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import HabitDetailScreen from '../HabitDetailScreen';
import { getAnnualRangeStart, formatDateKey } from '../../components/HabitYearGrid';
import * as api from '../../services/api';
import { Habit, RootStackParamList } from '../../types/api';

jest.mock('../../services/api', () => ({
    getHabitRecordsRange: jest.fn(),
    createHabitRecord: jest.fn(),
    updateHabitRecord: jest.fn(),
}));

const Stack = createNativeStackNavigator<RootStackParamList>();

const sampleHabit: Habit = {
    _id: 'h1',
    creator: 'u1',
    name: 'Meditar',
    description: '10 minutos al despertar',
    icon: 'moon',
    goal: { type: 'daily', target: 1 },
    frequency: { type: 'daily' },
};

describe('HabitDetailScreen', () => {
    beforeEach(() => {
        jest.clearAllMocks();
    });

    it('carga el rango anual, renderiza el grid con leyenda y permite registrar hoy', async () => {
        const todayKey = formatDateKey(new Date());
        const expectedStart = getAnnualRangeStart();

        (api.getHabitRecordsRange as jest.Mock).mockResolvedValue([]);
        (api.createHabitRecord as jest.Mock).mockResolvedValue({
            _id: 'r1',
            habit_id: 'h1',
            date: todayKey,
            progress: { completed: true, amount: 1 },
        });

        const { getByText, getByLabelText } = render(
            <NavigationContainer>
                <Stack.Navigator>
                    <Stack.Screen
                        name="HabitDetail"
                        component={HabitDetailScreen}
                        initialParams={{ habit: sampleHabit }}
                    />
                </Stack.Navigator>
            </NavigationContainer>
        );

        await waitFor(() => {
            expect(api.getHabitRecordsRange).toHaveBeenCalledWith('h1', expectedStart, todayKey);
            expect(getByText('Vista anual')).toBeTruthy();
            expect(getByText('Menos')).toBeTruthy();
            expect(getByText('Más')).toBeTruthy();
        });

        fireEvent.press(getByLabelText(`Registrar anual ${todayKey}`));

        await waitFor(() => {
            expect(api.createHabitRecord).toHaveBeenCalledWith('h1', {
                date: todayKey,
                progress: { completed: true, amount: 1 },
            });
        });
    });
});
