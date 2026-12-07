import React from 'react';
import { fireEvent, render, waitFor } from '@testing-library/react-native';
import { NavigationContainer } from '@react-navigation/native';
import HabitsScreen from '../HabitsScreen';
import * as api from '../../services/api';

jest.mock('../../services/api', () => ({
    getHabits: jest.fn(),
    getHabitRecordsRange: jest.fn(),
    createHabitRecord: jest.fn(),
    updateHabitRecord: jest.fn(),
    deleteHabit: jest.fn(),
}));

const getTodayKey = () => {
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
};

describe('HabitsScreen', () => {
    it('desempaqueta data.habits, calcula métricas y registra cumplimiento del día', async () => {
        const todayKey = getTodayKey();

        (api.getHabits as jest.Mock).mockResolvedValue({
            habits: [
                {
                    _id: 'h1',
                    creator: 'u1',
                    name: 'Meditar',
                    icon: 'moon',
                    goal: { type: 'daily', target: 1 },
                    frequency: { type: 'daily' },
                },
            ],
            count: 1,
        });
        (api.getHabitRecordsRange as jest.Mock).mockResolvedValue([]);
        (api.createHabitRecord as jest.Mock).mockResolvedValue({
            _id: 'r1',
            habit_id: 'h1',
            date: todayKey,
            progress: { completed: true, amount: 1 },
        });

        const { getByText, getByLabelText } = render(
            <NavigationContainer>
                <HabitsScreen />
            </NavigationContainer>
        );

        await waitFor(() => {
            expect(getByText('Meditar')).toBeTruthy();
            expect(getByText('Racha: 0 días · 0/7 (0%)')).toBeTruthy();
        });

        fireEvent.press(getByLabelText(`Registrar Meditar ${todayKey}`));
        await waitFor(() => {
            expect(api.createHabitRecord).toHaveBeenCalledWith('h1', {
                date: todayKey,
                progress: { completed: true, amount: 1 },
            });
        });
    });
});
