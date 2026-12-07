import React from 'react';
import { fireEvent, render, waitFor } from '@testing-library/react-native';
import { NavigationContainer } from '@react-navigation/native';
import NotesScreen from '../NotesScreen';
import * as api from '../../services/api';

jest.mock('../../services/api', () => ({
    getNotes: jest.fn(),
    updateNote: jest.fn(),
    deleteNote: jest.fn(),
}));

describe('NotesScreen', () => {
    it('renderiza notas en Markdown y permite eliminar una nota', async () => {
        (api.getNotes as jest.Mock).mockResolvedValue({
            notes: [
                {
                    _id: 'n1',
                    title: 'Nota móvil',
                    content: '**Markdown activo**',
                    favorite: false,
                    color: '#DBEAFE',
                    creator: 'u1',
                },
            ],
            count: 1,
        });
        (api.deleteNote as jest.Mock).mockResolvedValue(undefined);

        const { getByText, getByLabelText } = render(
            <NavigationContainer>
                <NotesScreen />
            </NavigationContainer>
        );

        await waitFor(() => {
            expect(getByText('Nota móvil')).toBeTruthy();
            expect(getByText('**Markdown activo**')).toBeTruthy();
        });

        fireEvent.press(getByLabelText('Eliminar nota Nota móvil'));
        await waitFor(() => {
            expect(api.deleteNote).toHaveBeenCalledWith('n1');
        });
    });
});
