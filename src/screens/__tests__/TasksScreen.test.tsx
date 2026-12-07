import React from 'react';
import { fireEvent, render, waitFor } from '@testing-library/react-native';
import { NavigationContainer } from '@react-navigation/native';
import TasksScreen from '../TasksScreen';
import { TaskPrioritySelector } from '../../components/TaskPriorityControl';
import { DatePickerField } from '../../components/ui/DatePickerField';
import { AuthContext } from '../../context/AuthContext';
import * as api from '../../services/api';

jest.mock('../../services/api', () => ({
    getTasks: jest.fn(),
    getLists: jest.fn(),
    updateTask: jest.fn(),
    deleteTask: jest.fn(),
    createList: jest.fn(),
    updateList: jest.fn(),
    deleteList: jest.fn(),
}));

describe('TasksScreen', () => {
    it('renderiza tareas, listas y permite eliminar una tarea', async () => {
        (api.getLists as jest.Mock).mockResolvedValue([
            { _id: 'l1', name: 'Trabajo', order: 1, creator: 'u1' },
        ]);
        (api.getTasks as jest.Mock).mockResolvedValue({
            tasks: [
                { _id: 't1', title: 'Revisar entrega', completed: false, priority: 3, creator: 'u1', list: 'l1' },
            ],
            count: 1,
        });
        (api.deleteTask as jest.Mock).mockResolvedValue(undefined);

        const { getByText, getByLabelText } = render(
            <NavigationContainer>
                <AuthContext.Provider
                    value={{
                        userToken: 'tok',
                        userInfo: { _id: 'u1', email: 'test@example.com', username: 'testu', fullName: 'Test User' },
                        isLoading: false,
                        login: async () => {},
                        register: async () => {},
                        logout: async () => {},
                        updateProfile: async () => ({
                            _id: 'u1',
                            email: 'test@example.com',
                            username: 'testu',
                            fullName: 'Test User',
                        }),
                        deleteAccount: async () => {},
                    }}
                >
                    <TasksScreen />
                </AuthContext.Provider>
            </NavigationContainer>
        );

        await waitFor(() => {
            expect(getByText('Revisar entrega')).toBeTruthy();
            expect(getByText('Trabajo')).toBeTruthy();
            expect(getByLabelText('Prioridad Alta')).toBeTruthy();
        });

        fireEvent.press(getByLabelText('Eliminar tarea Revisar entrega'));
        await waitFor(() => {
            expect(api.deleteTask).toHaveBeenCalledWith('t1');
        });
    });

    it('permite seleccionar prioridad mediante iconos en TaskPrioritySelector', () => {
        const handleChange = jest.fn();
        const { getByLabelText } = render(<TaskPrioritySelector value={2} onChange={handleChange} />);

        expect(getByLabelText('Prioridad Baja')).toBeTruthy();
        expect(getByLabelText('Prioridad Media')).toBeTruthy();
        expect(getByLabelText('Prioridad Alta')).toBeTruthy();

        fireEvent.press(getByLabelText('Prioridad Alta'));
        expect(handleChange).toHaveBeenCalledWith(3);
    });

    it('permite seleccionar y limpiar fecha en DatePickerField sin texto libre', () => {
        const handleChange = jest.fn();
        const now = new Date();
        const expectedToday = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(
            now.getDate()
        ).padStart(2, '0')}`;

        const { getByLabelText, getByText, rerender } = render(
            <DatePickerField label="Fecha límite" value="" onChange={handleChange} />
        );

        fireEvent.press(getByLabelText('Seleccionar Fecha límite'));
        fireEvent.press(getByText('Hoy'));
        expect(handleChange).toHaveBeenCalledWith(expectedToday);

        rerender(<DatePickerField label="Fecha límite" value={expectedToday} onChange={handleChange} />);
        fireEvent.press(getByLabelText('Limpiar Fecha límite'));
        expect(handleChange).toHaveBeenLastCalledWith('');
    });
});
