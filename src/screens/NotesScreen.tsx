import React, { useCallback, useState } from 'react';
import { ActivityIndicator, FlatList, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Ionicons } from '@expo/vector-icons';
import Markdown from 'react-native-markdown-display';
import { deleteNote, getNotes, updateNote } from '../services/api';
import { Note, RootStackParamList } from '../types/api';
import { colors, radius, spacing, typography } from '../theme/tokens';
import { EmptyState } from '../components/ui/EmptyState';
import { ErrorBanner } from '../components/ui/ErrorBanner';

const NotesScreen: React.FC = () => {
    const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
    const [notes, setNotes] = useState<Note[]>([]);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const loadNotes = useCallback(async () => {
        try {
            setError(null);
            const data = await getNotes(1, 50);
            setNotes(data.notes || []);
        } catch {
            setError('No se pudieron cargar las notas.');
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    }, []);

    useFocusEffect(
        useCallback(() => {
            void loadNotes();
        }, [loadNotes])
    );

    const handleToggleFavorite = async (note: Note) => {
        try {
            const updated = await updateNote(note._id, { favorite: !note.favorite });
            setNotes((prev) => prev.map((n) => (n._id === note._id ? updated : n)));
        } catch {
            setError('No se pudo actualizar favorita.');
        }
    };

    const handleDeleteNote = async (noteId: string) => {
        try {
            await deleteNote(noteId);
            setNotes((prev) => prev.filter((n) => n._id !== noteId));
        } catch {
            setError('No se pudo eliminar la nota.');
        }
    };

    return (
        <SafeAreaView style={styles.safe}>
            <View style={styles.header}>
                <Text style={styles.headerTitle}>Mis notas</Text>
                <TouchableOpacity
                    style={styles.newBtn}
                    onPress={() => navigation.navigate('NoteEditor')}
                    accessibilityLabel="Crear nueva nota"
                >
                    <Ionicons name="add" size={20} color="#FFFFFF" />
                    <Text style={styles.newBtnText}>Nueva</Text>
                </TouchableOpacity>
            </View>

            <View style={styles.body}>
                <ErrorBanner message={error} />
                {loading ? (
                    <View style={styles.center}>
                        <ActivityIndicator size="large" color={colors.accentPrimary} />
                    </View>
                ) : (
                    <FlatList
                        data={notes}
                        keyExtractor={(item) => item._id}
                        refreshing={refreshing}
                        onRefresh={() => {
                            setRefreshing(true);
                            void loadNotes();
                        }}
                        contentContainerStyle={styles.listContent}
                        ListEmptyComponent={
                            <EmptyState
                                icon="document-text-outline"
                                title="Aún no tienes notas"
                                description="Crea una nota en Markdown desde el botón + o Nueva."
                            />
                        }
                        renderItem={({ item }) => (
                            <View style={[styles.card, { backgroundColor: item.color || '#FEF9C3' }]}>
                                <View style={styles.cardHeader}>
                                    <TouchableOpacity
                                        style={styles.cardTitleWrap}
                                        onPress={() => navigation.navigate('NoteEditor', { noteId: item._id, note: item })}
                                    >
                                        <Text style={styles.cardTitle} numberOfLines={1}>
                                            {item.title}
                                        </Text>
                                    </TouchableOpacity>
                                    <View style={styles.cardActions}>
                                        <TouchableOpacity
                                            onPress={() => void handleToggleFavorite(item)}
                                            accessibilityLabel={`Favorita ${item.title}`}
                                        >
                                            <Ionicons
                                                name={item.favorite ? 'star' : 'star-outline'}
                                                size={18}
                                                color={item.favorite ? colors.statusWarning : colors.textSecondary}
                                            />
                                        </TouchableOpacity>
                                        <TouchableOpacity
                                            onPress={() => void handleDeleteNote(item._id)}
                                            accessibilityLabel={`Eliminar nota ${item.title}`}
                                        >
                                            <Ionicons name="trash-outline" size={18} color={colors.textSecondary} />
                                        </TouchableOpacity>
                                    </View>
                                </View>

                                <TouchableOpacity
                                    onPress={() => navigation.navigate('NoteEditor', { noteId: item._id, note: item })}
                                    activeOpacity={0.85}
                                >
                                    <Markdown>{item.content || '*Nota vacía*'}</Markdown>
                                </TouchableOpacity>

                                <Text style={styles.dateText}>
                                    {item.updatedAt
                                        ? new Date(item.updatedAt).toLocaleDateString()
                                        : item.createdAt
                                        ? new Date(item.createdAt).toLocaleDateString()
                                        : ''}
                                </Text>
                            </View>
                        )}
                    />
                )}
            </View>
        </SafeAreaView>
    );
};

const styles = StyleSheet.create({
    safe: { flex: 1, backgroundColor: colors.bgCanvas },
    header: {
        paddingHorizontal: spacing[4],
        paddingVertical: spacing[3],
        backgroundColor: colors.bgSurface,
        borderBottomWidth: 1,
        borderBottomColor: colors.borderDefault,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
    },
    headerTitle: { fontSize: typography.xl, fontWeight: '700', color: colors.textPrimary },
    newBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 4,
        backgroundColor: colors.accentPrimary,
        paddingHorizontal: spacing[3],
        paddingVertical: 7,
        borderRadius: radius.md,
    },
    newBtnText: { color: '#FFFFFF', fontSize: typography.sm, fontWeight: '600' },
    body: { flex: 1, paddingHorizontal: spacing[4] },
    center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
    listContent: { paddingTop: spacing[3], paddingBottom: 110, gap: spacing[3] },
    card: {
        borderRadius: radius.lg,
        borderWidth: 1,
        borderColor: colors.borderDefault,
        padding: spacing[4],
    },
    cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: spacing[2] },
    cardTitleWrap: { flex: 1, paddingRight: spacing[2] },
    cardTitle: { fontSize: typography.base, fontWeight: '700', color: colors.textPrimary },
    cardActions: { flexDirection: 'row', gap: spacing[3] },
    dateText: { marginTop: spacing[2], fontSize: typography.xs, color: colors.textSecondary, alignSelf: 'flex-end' },
});

export default NotesScreen;
