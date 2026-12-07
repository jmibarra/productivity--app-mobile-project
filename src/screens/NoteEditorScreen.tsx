import React, { useState } from 'react';
import { ScrollView, StyleSheet, Switch, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import Markdown from 'react-native-markdown-display';
import { createNote, deleteNote, updateNote } from '../services/api';
import { RootStackParamList } from '../types/api';
import { colors, notePalette, radius, spacing, typography } from '../theme/tokens';
import { AppButton } from '../components/ui/AppButton';
import { AppInput } from '../components/ui/AppInput';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { DatePickerField } from '../components/ui/DatePickerField';
import { ErrorBanner } from '../components/ui/ErrorBanner';

type Props = NativeStackScreenProps<RootStackParamList, 'NoteEditor'>;

const NoteEditorScreen: React.FC<Props> = ({ navigation, route }) => {
    const existingNote = route.params?.note;
    const [title, setTitle] = useState(existingNote?.title || '');
    const [content, setContent] = useState(existingNote?.content || '');
    const [color, setColor] = useState<string>(existingNote?.color || notePalette[0]);
    const [date, setDate] = useState<string>(existingNote?.date ? existingNote.date.slice(0, 10) : '');
    const [favorite, setFavorite] = useState<boolean>(Boolean(existingNote?.favorite));
    const [previewMode, setPreviewMode] = useState(false);
    const [saving, setSaving] = useState(false);
    const [deleting, setDeleting] = useState(false);
    const [confirmDelete, setConfirmDelete] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const appendSnippet = (snippet: string) => {
        setContent((prev) => (prev ? `${prev}\n${snippet}` : snippet));
    };

    const handleSave = async () => {
        if (!title.trim()) {
            setError('El título es obligatorio.');
            return;
        }
        setSaving(true);
        setError(null);
        try {
            const normalizedDate = date.trim() || null;
            if (existingNote) {
                await updateNote(existingNote._id, {
                    title: title.trim(),
                    content,
                    color,
                    favorite,
                    date: normalizedDate,
                });
            } else {
                await createNote({
                    title: title.trim(),
                    content,
                    color,
                    favorite,
                    date: normalizedDate,
                });
            }
            navigation.goBack();
        } catch {
            setError('No se pudo guardar la nota.');
        } finally {
            setSaving(false);
        }
    };

    const handleDelete = async () => {
        if (!existingNote) return;
        setDeleting(true);
        try {
            await deleteNote(existingNote._id);
            setConfirmDelete(false);
            navigation.goBack();
        } catch {
            setError('No se pudo eliminar la nota.');
        } finally {
            setDeleting(false);
        }
    };

    return (
        <SafeAreaView style={styles.safe}>
            <View style={styles.header}>
                <TouchableOpacity onPress={() => navigation.goBack()}>
                    <Text style={styles.cancelText}>Cancelar</Text>
                </TouchableOpacity>
                <Text style={styles.headerTitle}>{existingNote ? 'Editar nota' : 'Nueva nota'}</Text>
                <TouchableOpacity onPress={() => setPreviewMode((p) => !p)}>
                    <Text style={styles.previewToggle}>{previewMode ? 'Editar' : 'Vista previa'}</Text>
                </TouchableOpacity>
            </View>

            <ScrollView contentContainerStyle={styles.content}>
                <ErrorBanner message={error} />

                <AppInput label="Título" placeholder="Título de la nota" value={title} onChangeText={setTitle} />

                <DatePickerField label="Fecha" value={date} onChange={setDate} placeholder="Sin fecha" />

                {!previewMode ? (
                    <>
                        <View style={styles.toolbar}>
                            <TouchableOpacity style={styles.toolBtn} onPress={() => appendSnippet('**Texto en negrita**')}>
                                <Text style={styles.toolText}>Bold</Text>
                            </TouchableOpacity>
                            <TouchableOpacity style={styles.toolBtn} onPress={() => appendSnippet('*Texto en cursiva*')}>
                                <Text style={styles.toolText}>Italic</Text>
                            </TouchableOpacity>
                            <TouchableOpacity style={styles.toolBtn} onPress={() => appendSnippet('- Elemento')}>
                                <Text style={styles.toolText}>List</Text>
                            </TouchableOpacity>
                            <TouchableOpacity style={styles.toolBtn} onPress={() => appendSnippet('## Encabezado')}>
                                <Text style={styles.toolText}>Heading</Text>
                            </TouchableOpacity>
                        </View>

                        <AppInput
                            label="Contenido (Markdown)"
                            placeholder="Escribe en Markdown..."
                            multiline
                            numberOfLines={8}
                            value={content}
                            onChangeText={setContent}
                            style={styles.editorArea}
                        />
                    </>
                ) : (
                    <View style={[styles.previewBox, { backgroundColor: color }]}>
                        <Markdown>{content || '*Nada para previsualizar*'}</Markdown>
                    </View>
                )}

                <Text style={styles.sectionLabel}>Color de la nota</Text>
                <View style={styles.paletteRow}>
                    {notePalette.map((hex) => (
                        <TouchableOpacity
                            key={hex}
                            accessibilityLabel={`Color ${hex}`}
                            onPress={() => setColor(hex)}
                            style={[
                                styles.swatch,
                                { backgroundColor: hex },
                                color === hex && styles.swatchSelected,
                            ]}
                        />
                    ))}
                </View>

                <View style={styles.switchRow}>
                    <Text style={styles.sectionLabel}>Favorita</Text>
                    <Switch value={favorite} onValueChange={setFavorite} />
                </View>

                <View style={styles.actions}>
                    <AppButton title="Guardar nota" loading={saving} onPress={handleSave} />
                    {existingNote ? (
                        <AppButton title="Eliminar nota" variant="danger" onPress={() => setConfirmDelete(true)} />
                    ) : null}
                </View>
            </ScrollView>

            <ConfirmDialog
                visible={confirmDelete}
                title="Eliminar nota"
                message="¿Deseas eliminar esta nota permanentemente?"
                confirmLabel="Eliminar"
                loading={deleting}
                onCancel={() => setConfirmDelete(false)}
                onConfirm={handleDelete}
            />
        </SafeAreaView>
    );
};

const styles = StyleSheet.create({
    safe: { flex: 1, backgroundColor: colors.bgCanvas },
    header: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        padding: spacing[4],
        backgroundColor: colors.bgSurface,
        borderBottomWidth: 1,
        borderBottomColor: colors.borderDefault,
    },
    cancelText: { fontSize: typography.sm, fontWeight: '600', color: colors.textSecondary },
    headerTitle: { fontSize: typography.base, fontWeight: '700', color: colors.textPrimary },
    previewToggle: { fontSize: typography.sm, fontWeight: '600', color: colors.accentPrimary },
    content: { padding: spacing[4], gap: spacing[2] },
    toolbar: { flexDirection: 'row', gap: spacing[2], marginBottom: spacing[2] },
    toolBtn: {
        paddingHorizontal: spacing[3],
        paddingVertical: 6,
        borderRadius: radius.sm,
        borderWidth: 1,
        borderColor: colors.borderDefault,
        backgroundColor: colors.bgSurface,
    },
    toolText: { fontSize: typography.xs, fontWeight: '600', color: colors.textPrimary },
    editorArea: { minHeight: 160, textAlignVertical: 'top' },
    previewBox: {
        minHeight: 180,
        borderRadius: radius.md,
        borderWidth: 1,
        borderColor: colors.borderDefault,
        padding: spacing[4],
        marginBottom: spacing[3],
    },
    sectionLabel: { fontSize: typography.xs, fontWeight: '600', color: colors.textSecondary },
    paletteRow: { flexDirection: 'row', gap: spacing[3], marginVertical: spacing[2] },
    swatch: {
        width: 32,
        height: 32,
        borderRadius: 16,
        borderWidth: 1,
        borderColor: colors.borderDefault,
    },
    swatchSelected: { borderWidth: 2, borderColor: colors.accentPrimary },
    switchRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginVertical: spacing[2],
    },
    actions: { marginTop: spacing[3], gap: spacing[3] },
});

export default NoteEditorScreen;
