import React, { ComponentRef, useMemo, useRef, useState } from 'react';
import {
    Modal,
    PanResponder,
    ScrollView,
    StyleSheet,
    Text,
    TouchableOpacity,
    View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { ListFolder, TaskList } from '../types/api';
import { colors, radius, spacing, typography } from '../theme/tokens';
import { AppButton } from './ui/AppButton';
import { AppInput } from './ui/AppInput';

export interface ReorderListPayloadItem {
    id: string;
    order: number;
    folder: string | null;
}

interface DropTargetInfo {
    key: string;
    type: 'folder' | 'list' | 'root';
    folderId: string | null;
    beforeListId?: string;
}

interface MeasuredDropZone {
    info: DropTargetInfo;
    top: number;
    bottom: number;
}

interface ListsTreeDrawerProps {
    visible: boolean;
    lists: TaskList[];
    folders: ListFolder[];
    selectedListId: string;
    onClose: () => void;
    onSelectList: (listId: string) => void;
    onCreateFolder: (payload: { name: string; color?: string }) => Promise<void>;
    onUpdateFolder: (id: string, payload: { name?: string; color?: string }) => Promise<void>;
    onDeleteFolder: (folder: ListFolder) => Promise<void>;
    onCreateList: (payload: { name: string; color?: string; folder?: string | null }) => Promise<void>;
    onUpdateList: (id: string, payload: { name?: string; color?: string; folder?: string | null }) => Promise<void>;
    onDeleteList: (list: TaskList) => Promise<void>;
    onReorderLists: (items: ReorderListPayloadItem[]) => Promise<void>;
}

const buildReorderedItems = (
    allLists: TaskList[],
    draggedId: string,
    targetFolderId: string | null,
    beforeListId?: string
): ReorderListPayloadItem[] | null => {
    const sorted = [...allLists].sort((a, b) => a.order - b.order);
    const dragged = sorted.find((item) => item._id === draggedId);
    if (!dragged) return null;

    const remaining = sorted.filter((item) => item._id !== draggedId);
    const updatedDragged: TaskList = { ...dragged, folder: targetFolderId };

    let insertIndex = remaining.length;
    if (beforeListId) {
        const idx = remaining.findIndex((item) => item._id === beforeListId);
        if (idx >= 0) insertIndex = idx;
    } else {
        let lastIndexInFolder = -1;
        remaining.forEach((item, index) => {
            if ((item.folder ?? null) === targetFolderId) {
                lastIndexInFolder = index;
            }
        });
        if (lastIndexInFolder >= 0) {
            insertIndex = lastIndexInFolder + 1;
        }
    }

    const nextLists = [...remaining.slice(0, insertIndex), updatedDragged, ...remaining.slice(insertIndex)];
    return nextLists.map((item, idx) => ({
        id: item._id,
        order: idx,
        folder: item.folder ?? null,
    }));
};

/**
 * Panel lateral en árbol para navegar, agrupar en carpetas y arrastrar listas en móvil.
 */
export const ListsTreeDrawer: React.FC<ListsTreeDrawerProps> = ({
    visible,
    lists,
    folders,
    selectedListId,
    onClose,
    onSelectList,
    onCreateFolder,
    onUpdateFolder,
    onDeleteFolder,
    onCreateList,
    onUpdateList,
    onDeleteList,
    onReorderLists,
}) => {
    const [collapsedFolders, setCollapsedFolders] = useState<Record<string, boolean>>({});
    const [draggingList, setDraggingList] = useState<TaskList | null>(null);
    const [dragDy, setDragDy] = useState(0);
    const [activeDropKey, setActiveDropKey] = useState<string | null>(null);

    // Overlay interno para crear/editar carpeta o lista sin anidar otro <Modal>
    const [editorKind, setEditorKind] = useState<'folder' | 'list' | null>(null);
    const [editingFolder, setEditingFolder] = useState<ListFolder | null>(null);
    const [editingList, setEditingList] = useState<TaskList | null>(null);
    const [formName, setFormName] = useState('');
    const [formFolderId, setFormFolderId] = useState<string | null>(null);
    const [savingForm, setSavingForm] = useState(false);

    const dropRefs = useRef<Map<string, { view: ComponentRef<typeof View>; info: DropTargetInfo }>>(new Map());
    const measuredZones = useRef<MeasuredDropZone[]>([]);

    const sortedLists = useMemo(() => [...lists].sort((a, b) => a.order - b.order), [lists]);
    const sortedFolders = useMemo(() => [...folders].sort((a, b) => a.order - b.order), [folders]);

    const rootLists = useMemo(() => {
        const folderIds = new Set(sortedFolders.map((f) => f._id));
        return sortedLists.filter((list) => !list.folder || !folderIds.has(list.folder));
    }, [sortedLists, sortedFolders]);

    const listsByFolder = useMemo(() => {
        const map = new Map<string, TaskList[]>();
        for (const folder of sortedFolders) {
            map.set(folder._id, []);
        }
        for (const list of sortedLists) {
            if (list.folder && map.has(list.folder)) {
                map.get(list.folder)!.push(list);
            }
        }
        return map;
    }, [sortedFolders, sortedLists]);

    const registerDropRef = (key: string, info: DropTargetInfo) => (node: ComponentRef<typeof View> | null) => {
        if (node) {
            dropRefs.current.set(key, { view: node, info });
        } else {
            dropRefs.current.delete(key);
        }
    };

    const measureAllDropZones = () => {
        const nextZones: MeasuredDropZone[] = [];
        dropRefs.current.forEach(({ view, info }) => {
            const measurable = view as unknown as {
                measureInWindow?: (cb: (x: number, y: number, w: number, h: number) => void) => void;
            };
            if (typeof measurable.measureInWindow === 'function') {
                measurable.measureInWindow((_x: number, y: number, _w: number, h: number) => {
                    if (h > 0) {
                        nextZones.push({ info, top: y, bottom: y + h });
                    }
                });
            }
        });
        measuredZones.current = nextZones;
    };

    const findZoneAtY = (moveY: number, draggedId: string): MeasuredDropZone | undefined => {
        // Prioriza filas específicas de lista antes que el contenedor general de carpeta/raíz
        const matching = measuredZones.current.filter(
            (zone) => moveY >= zone.top && moveY <= zone.bottom && zone.info.beforeListId !== draggedId
        );
        return (
            matching.find((z) => z.info.type === 'list') ||
            matching.find((z) => z.info.type === 'folder') ||
            matching.find((z) => z.info.type === 'root')
        );
    };

    const openFolderEditor = (folder?: ListFolder) => {
        setEditingFolder(folder || null);
        setEditingList(null);
        setFormName(folder ? folder.name : '');
        setEditorKind('folder');
    };

    const openListEditor = (list?: TaskList, defaultFolderId: string | null = null) => {
        setEditingList(list || null);
        setEditingFolder(null);
        setFormName(list ? list.name : '');
        setFormFolderId(list ? list.folder ?? null : defaultFolderId);
        setEditorKind('list');
    };

    const handleSubmitEditor = async () => {
        const trimmed = formName.trim();
        if (!trimmed) return;
        setSavingForm(true);
        try {
            if (editorKind === 'folder') {
                if (editingFolder) {
                    await onUpdateFolder(editingFolder._id, { name: trimmed });
                } else {
                    await onCreateFolder({ name: trimmed, color: '#475569' });
                }
            } else if (editorKind === 'list') {
                if (editingList) {
                    await onUpdateList(editingList._id, { name: trimmed, folder: formFolderId });
                } else {
                    await onCreateList({ name: trimmed, color: colors.accentPrimary, folder: formFolderId });
                }
            }
            setEditorKind(null);
        } finally {
            setSavingForm(false);
        }
    };

    const createHandlePanResponder = (list: TaskList) =>
        PanResponder.create({
            onStartShouldSetPanResponder: () => true,
            onMoveShouldSetPanResponder: () => true,
            onPanResponderGrant: () => {
                setDraggingList(list);
                setDragDy(0);
                setActiveDropKey(null);
                measureAllDropZones();
            },
            onPanResponderMove: (_evt, gestureState) => {
                setDragDy(gestureState.dy);
                const hit = findZoneAtY(gestureState.moveY, list._id);
                setActiveDropKey(hit ? hit.info.key : null);
            },
            onPanResponderRelease: (_evt, gestureState) => {
                const hit = findZoneAtY(gestureState.moveY, list._id);
                setDraggingList(null);
                setDragDy(0);
                setActiveDropKey(null);

                if (hit) {
                    const payload = buildReorderedItems(
                        sortedLists,
                        list._id,
                        hit.info.folderId,
                        hit.info.beforeListId
                    );
                    if (payload) {
                        void onReorderLists(payload);
                        if (hit.info.folderId) {
                            setCollapsedFolders((prev) => ({ ...prev, [hit.info.folderId!]: false }));
                        }
                    }
                }
            },
            onPanResponderTerminate: () => {
                setDraggingList(null);
                setDragDy(0);
                setActiveDropKey(null);
            },
        });

    const renderListRow = (list: TaskList, indented: boolean) => {
        const isSelected = selectedListId === list._id;
        const dropKey = `list:${list._id}`;
        const isTarget = activeDropKey === dropKey;
        const isBeingDragged = draggingList?._id === list._id;
        const panResponder = createHandlePanResponder(list);

        return (
            <View
                key={list._id}
                ref={registerDropRef(dropKey, {
                    key: dropKey,
                    type: 'list',
                    folderId: list.folder ?? null,
                    beforeListId: list._id,
                })}
                style={[
                    styles.listRow,
                    indented && styles.listRowIndented,
                    isSelected && styles.listRowSelected,
                    isTarget && styles.dropHighlight,
                    isBeingDragged && styles.draggingSource,
                ]}
            >
                <View
                    {...panResponder.panHandlers}
                    style={styles.dragHandle}
                    accessibilityLabel={`Arrastrar lista ${list.name}`}
                >
                    <Ionicons name="reorder-two" size={18} color={colors.textMuted} />
                </View>

                <TouchableOpacity
                    style={styles.listSelectBtn}
                    onPress={() => {
                        onSelectList(list._id);
                        onClose();
                    }}
                >
                    <View style={[styles.dot, { backgroundColor: list.color || colors.accentPrimary }]} />
                    <Text numberOfLines={1} style={[styles.listName, isSelected && styles.listNameSelected]}>
                        {list.name}
                    </Text>
                </TouchableOpacity>

                <View style={styles.rowActions}>
                    <TouchableOpacity
                        onPress={() => openListEditor(list)}
                        accessibilityLabel={`Editar lista ${list.name}`}
                        style={styles.smallAction}
                    >
                        <Ionicons name="pencil-outline" size={15} color={colors.textSecondary} />
                    </TouchableOpacity>
                    <TouchableOpacity
                        onPress={() => void onDeleteList(list)}
                        accessibilityLabel={`Eliminar lista ${list.name}`}
                        style={styles.smallAction}
                    >
                        <Ionicons name="trash-outline" size={15} color={colors.textMuted} />
                    </TouchableOpacity>
                </View>
            </View>
        );
    };

    return (
        <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
            <View style={styles.overlay}>
                <SafeAreaView style={styles.drawer}>
                    <View style={styles.drawerHeader}>
                        <Text style={styles.drawerTitle}>Listas y carpetas</Text>
                        <TouchableOpacity onPress={onClose} accessibilityLabel="Cerrar panel de listas">
                            <Ionicons name="close" size={22} color={colors.textSecondary} />
                        </TouchableOpacity>
                    </View>

                    <View style={styles.toolbar}>
                        <TouchableOpacity
                            style={styles.toolBtn}
                            onPress={() => openFolderEditor()}
                            accessibilityLabel="Nueva carpeta"
                        >
                            <Ionicons name="folder-outline" size={16} color={colors.accentPrimary} />
                            <Text style={styles.toolBtnText}>Nueva carpeta</Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                            style={styles.toolBtn}
                            onPress={() => openListEditor()}
                            accessibilityLabel="Nueva lista"
                        >
                            <Ionicons name="add" size={16} color={colors.accentPrimary} />
                            <Text style={styles.toolBtnText}>Nueva lista</Text>
                        </TouchableOpacity>
                    </View>

                    {draggingList ? (
                        <View style={[styles.dragBanner, { transform: [{ translateY: Math.max(-24, Math.min(24, dragDy * 0.15)) }] }]}>
                            <Ionicons name="move" size={14} color={colors.accentPrimary} />
                            <Text style={styles.dragBannerText}>
                                Arrastrando “{draggingList.name}” sobre una carpeta o lista...
                            </Text>
                        </View>
                    ) : null}

                    <ScrollView contentContainerStyle={styles.treeContent}>
                        <TouchableOpacity
                            style={[styles.allRow, selectedListId === 'all' && styles.listRowSelected]}
                            onPress={() => {
                                onSelectList('all');
                                onClose();
                            }}
                        >
                            <Ionicons name="albums-outline" size={17} color={colors.accentPrimary} />
                            <Text style={[styles.listName, selectedListId === 'all' && styles.listNameSelected]}>
                                Todas las tareas
                            </Text>
                        </TouchableOpacity>

                        {sortedFolders.map((folder) => {
                            const isCollapsed = Boolean(collapsedFolders[folder._id]);
                            const folderLists = listsByFolder.get(folder._id) ?? [];
                            const dropKey = `folder:${folder._id}`;
                            const isTarget = activeDropKey === dropKey;

                            return (
                                <View
                                    key={folder._id}
                                    ref={registerDropRef(dropKey, {
                                        key: dropKey,
                                        type: 'folder',
                                        folderId: folder._id,
                                    })}
                                    style={[styles.folderBlock, isTarget && styles.dropHighlight]}
                                >
                                    <View style={styles.folderHeader}>
                                        <TouchableOpacity
                                            style={styles.folderToggle}
                                            onPress={() =>
                                                setCollapsedFolders((prev) => ({
                                                    ...prev,
                                                    [folder._id]: !prev[folder._id],
                                                }))
                                            }
                                        >
                                            <Ionicons
                                                name={isCollapsed ? 'chevron-forward' : 'chevron-down'}
                                                size={16}
                                                color={colors.textMuted}
                                            />
                                            <Ionicons
                                                name={isCollapsed ? 'folder' : 'folder-open'}
                                                size={17}
                                                color={folder.color || '#475569'}
                                            />
                                            <Text numberOfLines={1} style={styles.folderName}>
                                                {folder.name} ({folderLists.length})
                                            </Text>
                                        </TouchableOpacity>

                                        <View style={styles.rowActions}>
                                            <TouchableOpacity
                                                onPress={() => openListEditor(undefined, folder._id)}
                                                accessibilityLabel={`Agregar lista en ${folder.name}`}
                                                style={styles.smallAction}
                                            >
                                                <Ionicons name="add" size={16} color={colors.textSecondary} />
                                            </TouchableOpacity>
                                            <TouchableOpacity
                                                onPress={() => openFolderEditor(folder)}
                                                accessibilityLabel={`Editar carpeta ${folder.name}`}
                                                style={styles.smallAction}
                                            >
                                                <Ionicons name="pencil-outline" size={15} color={colors.textSecondary} />
                                            </TouchableOpacity>
                                            <TouchableOpacity
                                                onPress={() => void onDeleteFolder(folder)}
                                                accessibilityLabel={`Eliminar carpeta ${folder.name}`}
                                                style={styles.smallAction}
                                            >
                                                <Ionicons name="trash-outline" size={15} color={colors.textMuted} />
                                            </TouchableOpacity>
                                        </View>
                                    </View>

                                    {!isCollapsed ? (
                                        <View style={styles.folderChildren}>
                                            {folderLists.length === 0 ? (
                                                <Text style={styles.emptyFolderText}>Arrastra una lista aquí</Text>
                                            ) : (
                                                folderLists.map((list) => renderListRow(list, true))
                                            )}
                                        </View>
                                    ) : null}
                                </View>
                            );
                        })}

                        <View
                            ref={registerDropRef('root', {
                                key: 'root',
                                type: 'root',
                                folderId: null,
                            })}
                            style={[styles.rootSection, activeDropKey === 'root' && styles.dropHighlight]}
                        >
                            {sortedFolders.length > 0 ? (
                                <Text style={styles.rootTitle}>Sin carpeta</Text>
                            ) : null}
                            {rootLists.map((list) => renderListRow(list, false))}
                        </View>
                    </ScrollView>

                    {editorKind ? (
                        <View style={styles.editorBackdrop}>
                            <View style={styles.editorCard}>
                                <Text style={styles.editorTitle}>
                                    {editorKind === 'folder'
                                        ? editingFolder
                                            ? 'Editar carpeta'
                                            : 'Nueva carpeta'
                                        : editingList
                                        ? 'Editar lista'
                                        : 'Nueva lista'}
                                </Text>

                                <AppInput
                                    label={editorKind === 'folder' ? 'Nombre de la carpeta' : 'Nombre de la lista'}
                                    value={formName}
                                    onChangeText={setFormName}
                                    placeholder={editorKind === 'folder' ? 'Ej. Proyectos' : 'Ej. Trabajo'}
                                />

                                {editorKind === 'list' && sortedFolders.length > 0 ? (
                                    <View style={styles.folderPicker}>
                                        <Text style={styles.folderPickerLabel}>Carpeta</Text>
                                        <View style={styles.folderPills}>
                                            <TouchableOpacity
                                                style={[
                                                    styles.folderPill,
                                                    formFolderId === null && styles.folderPillActive,
                                                ]}
                                                onPress={() => setFormFolderId(null)}
                                            >
                                                <Text
                                                    style={[
                                                        styles.folderPillText,
                                                        formFolderId === null && styles.folderPillTextActive,
                                                    ]}
                                                >
                                                    Sin carpeta
                                                </Text>
                                            </TouchableOpacity>
                                            {sortedFolders.map((folder) => (
                                                <TouchableOpacity
                                                    key={folder._id}
                                                    style={[
                                                        styles.folderPill,
                                                        formFolderId === folder._id && styles.folderPillActive,
                                                    ]}
                                                    onPress={() => setFormFolderId(folder._id)}
                                                >
                                                    <Text
                                                        style={[
                                                            styles.folderPillText,
                                                            formFolderId === folder._id && styles.folderPillTextActive,
                                                        ]}
                                                    >
                                                        {folder.name}
                                                    </Text>
                                                </TouchableOpacity>
                                            ))}
                                        </View>
                                    </View>
                                ) : null}

                                <View style={styles.editorActions}>
                                    <AppButton
                                        title="Cancelar"
                                        variant="outline"
                                        onPress={() => setEditorKind(null)}
                                        style={styles.editorBtn}
                                    />
                                    <AppButton
                                        title="Guardar"
                                        loading={savingForm}
                                        onPress={() => void handleSubmitEditor()}
                                        style={styles.editorBtn}
                                    />
                                </View>
                            </View>
                        </View>
                    ) : null}
                </SafeAreaView>

                <TouchableOpacity style={styles.backdropDismiss} activeOpacity={1} onPress={onClose} />
            </View>
        </Modal>
    );
};

const styles = StyleSheet.create({
    overlay: {
        flex: 1,
        flexDirection: 'row',
        backgroundColor: 'rgba(15,23,42,0.45)',
    },
    drawer: {
        width: '84%',
        maxWidth: 360,
        backgroundColor: colors.bgSurface,
        borderRightWidth: 1,
        borderRightColor: colors.borderDefault,
    },
    backdropDismiss: {
        flex: 1,
    },
    drawerHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingHorizontal: spacing[4],
        paddingVertical: spacing[3],
        borderBottomWidth: 1,
        borderBottomColor: colors.borderDefault,
    },
    drawerTitle: {
        fontSize: typography.lg,
        fontWeight: '700',
        color: colors.textPrimary,
    },
    toolbar: {
        flexDirection: 'row',
        gap: spacing[2],
        paddingHorizontal: spacing[4],
        paddingVertical: spacing[2],
        borderBottomWidth: 1,
        borderBottomColor: colors.borderDefault,
        backgroundColor: colors.bgSubtle,
    },
    toolBtn: {
        flex: 1,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 6,
        paddingVertical: 7,
        borderRadius: radius.sm,
        borderWidth: 1,
        borderColor: colors.accentPrimary,
        backgroundColor: colors.bgSurface,
    },
    toolBtnText: {
        fontSize: typography.xs,
        fontWeight: '600',
        color: colors.accentPrimary,
    },
    dragBanner: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        backgroundColor: colors.accentSoft,
        paddingHorizontal: spacing[4],
        paddingVertical: 6,
    },
    dragBannerText: {
        fontSize: typography.xs,
        fontWeight: '600',
        color: colors.accentPrimary,
    },
    treeContent: {
        padding: spacing[3],
        gap: spacing[2],
        paddingBottom: spacing[6],
    },
    allRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing[2],
        paddingHorizontal: spacing[3],
        paddingVertical: spacing[2],
        borderRadius: radius.sm,
    },
    folderBlock: {
        borderRadius: radius.md,
        borderWidth: 1,
        borderColor: colors.borderDefault,
        backgroundColor: colors.bgSubtle,
        padding: spacing[2],
        gap: 4,
    },
    folderHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
    },
    folderToggle: {
        flex: 1,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        paddingRight: spacing[1],
    },
    folderName: {
        fontSize: typography.sm,
        fontWeight: '700',
        color: colors.textPrimary,
        flex: 1,
    },
    folderChildren: {
        gap: 2,
        marginTop: 4,
    },
    emptyFolderText: {
        marginLeft: spacing[6],
        fontSize: typography.xs,
        color: colors.textMuted,
        paddingVertical: 4,
    },
    rootSection: {
        borderRadius: radius.md,
        padding: spacing[1],
        gap: 4,
    },
    rootTitle: {
        fontSize: 11,
        fontWeight: '700',
        textTransform: 'uppercase',
        color: colors.textMuted,
        marginBottom: 2,
        paddingHorizontal: spacing[1],
    },
    listRow: {
        flexDirection: 'row',
        alignItems: 'center',
        borderRadius: radius.sm,
        paddingVertical: 6,
        paddingHorizontal: spacing[2],
        backgroundColor: colors.bgSurface,
    },
    listRowIndented: {
        marginLeft: spacing[4],
    },
    listRowSelected: {
        backgroundColor: colors.accentSoft,
    },
    dropHighlight: {
        borderWidth: 1.5,
        borderColor: colors.accentPrimary,
        backgroundColor: colors.accentSoft,
    },
    draggingSource: {
        opacity: 0.45,
    },
    dragHandle: {
        paddingRight: spacing[1],
        paddingVertical: 2,
    },
    listSelectBtn: {
        flex: 1,
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing[2],
    },
    dot: {
        width: 8,
        height: 8,
        borderRadius: 4,
    },
    listName: {
        flex: 1,
        fontSize: typography.sm,
        color: colors.textPrimary,
        fontWeight: '500',
    },
    listNameSelected: {
        color: colors.accentPrimary,
        fontWeight: '700',
    },
    rowActions: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 4,
    },
    smallAction: {
        padding: 4,
    },
    editorBackdrop: {
        position: 'absolute',
        top: 0,
        right: 0,
        bottom: 0,
        left: 0,
        backgroundColor: 'rgba(15,23,42,0.5)',
        justifyContent: 'center',
        padding: spacing[4],
    },
    editorCard: {
        backgroundColor: colors.bgSurface,
        borderRadius: radius.lg,
        padding: spacing[4],
        gap: spacing[2],
    },
    editorTitle: {
        fontSize: typography.base,
        fontWeight: '700',
        color: colors.textPrimary,
        marginBottom: spacing[1],
    },
    folderPicker: {
        gap: spacing[1],
        marginBottom: spacing[2],
    },
    folderPickerLabel: {
        fontSize: typography.xs,
        fontWeight: '600',
        color: colors.textSecondary,
    },
    folderPills: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: spacing[2],
    },
    folderPill: {
        paddingHorizontal: spacing[2],
        paddingVertical: 6,
        borderRadius: radius.sm,
        borderWidth: 1,
        borderColor: colors.borderDefault,
        backgroundColor: colors.bgSubtle,
    },
    folderPillActive: {
        borderColor: colors.accentPrimary,
        backgroundColor: colors.accentSoft,
    },
    folderPillText: {
        fontSize: typography.xs,
        color: colors.textSecondary,
        fontWeight: '500',
    },
    folderPillTextActive: {
        color: colors.accentPrimary,
        fontWeight: '700',
    },
    editorActions: {
        flexDirection: 'row',
        gap: spacing[2],
        marginTop: spacing[2],
    },
    editorBtn: {
        flex: 1,
    },
});
