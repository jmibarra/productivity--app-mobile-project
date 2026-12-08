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

export type SmartTaskView = 'inbox' | 'today' | 'tomorrow' | 'next7';

export const LIST_ICONS = ['📋', '👤', '♻️', '🏠', '💼', '📌', '🎯', '🛒', '📚', '💡', '🏋️', '✈️'] as const;

export interface TaskDrawerCounts {
    inbox: number;
    today: number;
    tomorrow: number;
    next7: number;
    byList: Record<string, number>;
}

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

interface DragHandleProps {
    label: string;
    highlighted?: boolean;
    onStart: (moveY: number) => void;
    onMove: (moveY: number) => void;
    onEnd: (moveY: number) => void;
    onCancel: () => void;
}

/**
 * Manejador táctil estable con PanResponder persistente para evitar pérdida del gesto al re-renderizar.
 */
const DragHandle: React.FC<DragHandleProps> = ({
    label,
    highlighted = false,
    onStart,
    onMove,
    onEnd,
    onCancel,
}) => {
    const callbacksRef = useRef({ onStart, onMove, onEnd, onCancel });
    callbacksRef.current = { onStart, onMove, onEnd, onCancel };

    const panResponder = useMemo(
        () =>
            PanResponder.create({
                onStartShouldSetPanResponder: () => true,
                onStartShouldSetPanResponderCapture: () => true,
                onMoveShouldSetPanResponder: () => true,
                onMoveShouldSetPanResponderCapture: () => true,
                onPanResponderTerminationRequest: () => false,
                onShouldBlockNativeResponder: () => true,
                onPanResponderGrant: (_evt, gestureState) => {
                    callbacksRef.current.onStart(gestureState.y0 || gestureState.moveY);
                },
                onPanResponderMove: (_evt, gestureState) => {
                    callbacksRef.current.onMove(gestureState.moveY);
                },
                onPanResponderRelease: (_evt, gestureState) => {
                    callbacksRef.current.onEnd(gestureState.moveY);
                },
                onPanResponderTerminate: () => {
                    callbacksRef.current.onCancel();
                },
            }),
        []
    );

    return (
        <View
            {...panResponder.panHandlers}
            style={[styles.dragHandle, highlighted && styles.dragHandleActive]}
            accessibilityLabel={label}
        >
            <Ionicons
                name="reorder-two"
                size={18}
                color={highlighted ? colors.accentPrimary : colors.textMuted}
            />
        </View>
    );
};

interface ListsTreeDrawerProps {
    visible: boolean;
    userName?: string;
    lists: TaskList[];
    folders: ListFolder[];
    selectedListId: string;
    selectedSmartView: SmartTaskView;
    counts: TaskDrawerCounts;
    onClose: () => void;
    onSelectSmartView: (view: SmartTaskView) => void;
    onSelectList: (listId: string) => void;
    onCreateFolder: (payload: { name: string; color?: string }) => Promise<void>;
    onUpdateFolder: (id: string, payload: { name?: string; color?: string }) => Promise<void>;
    onDeleteFolder: (folder: ListFolder) => Promise<void>;
    onCreateList: (payload: { name: string; icon?: string; color?: string; folder?: string | null }) => Promise<void>;
    onUpdateList: (
        id: string,
        payload: { name?: string; icon?: string; color?: string; folder?: string | null }
    ) => Promise<void>;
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
 * Drawer lateral en árbol para móvil con vistas inteligentes, carpetas limpias y drag-and-drop táctil.
 */
export const ListsTreeDrawer: React.FC<ListsTreeDrawerProps> = ({
    visible,
    userName,
    lists,
    folders,
    selectedListId,
    selectedSmartView,
    counts,
    onClose,
    onSelectSmartView,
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
    const [manageMode, setManageMode] = useState(false);
    const [addMenuOpen, setAddMenuOpen] = useState(false);

    // Estado de arrastre táctil
    const [draggingList, setDraggingList] = useState<TaskList | null>(null);
    const [ghostTop, setGhostTop] = useState(0);
    const [activeDropKey, setActiveDropKey] = useState<string | null>(null);

    // Overlay interno para crear/editar carpeta o lista sin anidar otro <Modal>
    const [editorKind, setEditorKind] = useState<'folder' | 'list' | null>(null);
    const [editingFolder, setEditingFolder] = useState<ListFolder | null>(null);
    const [editingList, setEditingList] = useState<TaskList | null>(null);
    const [formName, setFormName] = useState('');
    const [formIcon, setFormIcon] = useState<string>('📋');
    const [formFolderId, setFormFolderId] = useState<string | null>(null);
    const [savingForm, setSavingForm] = useState(false);

    const drawerContainerRef = useRef<ComponentRef<typeof View> | null>(null);
    const drawerTopRef = useRef(0);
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

        const drawerNode = drawerContainerRef.current as unknown as {
            measureInWindow?: (cb: (x: number, y: number, w: number, h: number) => void) => void;
        } | null;
        if (drawerNode && typeof drawerNode.measureInWindow === 'function') {
            drawerNode.measureInWindow((_x, y) => {
                drawerTopRef.current = y;
            });
        }

        dropRefs.current.forEach(({ view, info }) => {
            const measurable = view as unknown as {
                measureInWindow?: (cb: (x: number, y: number, w: number, h: number) => void) => void;
            };
            if (typeof measurable.measureInWindow === 'function') {
                measurable.measureInWindow((_x, y, _w, h) => {
                    if (h > 0) {
                        nextZones.push({ info, top: y, bottom: y + h });
                    }
                });
            }
        });
        measuredZones.current = nextZones;
    };

    const findZoneAtY = (moveY: number, draggedId: string): MeasuredDropZone | undefined => {
        const matching = measuredZones.current.filter(
            (zone) => moveY >= zone.top && moveY <= zone.bottom && zone.info.beforeListId !== draggedId
        );
        return (
            matching.find((z) => z.info.type === 'list') ||
            matching.find((z) => z.info.type === 'folder') ||
            matching.find((z) => z.info.type === 'root')
        );
    };

    const handleDragStart = (list: TaskList, startY: number) => {
        measureAllDropZones();
        setDraggingList(list);
        setGhostTop(Math.max(60, startY - drawerTopRef.current - 22));
        setActiveDropKey(null);
    };

    const handleDragMove = (list: TaskList, moveY: number) => {
        if (moveY > 0) {
            setGhostTop(Math.max(40, moveY - drawerTopRef.current - 22));
            const hit = findZoneAtY(moveY, list._id);
            setActiveDropKey(hit ? hit.info.key : null);
        }
    };

    const handleDragEnd = (list: TaskList, moveY: number) => {
        const hit = moveY > 0 ? findZoneAtY(moveY, list._id) : undefined;
        setDraggingList(null);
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
    };

    const handleDragCancel = () => {
        setDraggingList(null);
        setActiveDropKey(null);
    };

    const handleStepOrder = (list: TaskList, direction: -1 | 1) => {
        const currentFolder = list.folder ?? null;
        const siblings = sortedLists.filter((item) => (item.folder ?? null) === currentFolder);
        const idx = siblings.findIndex((item) => item._id === list._id);
        const targetIdx = idx + direction;
        if (idx < 0 || targetIdx < 0 || targetIdx >= siblings.length) return;

        const targetSibling = siblings[targetIdx];
        const nextSiblings = [...siblings];
        nextSiblings[idx] = targetSibling;
        nextSiblings[targetIdx] = list;

        // Reconstruye el orden global respetando los bloques
        const updatedIds = new Map(nextSiblings.map((item, i) => [item._id, i]));
        const others = sortedLists.filter((item) => !updatedIds.has(item._id));
        const merged = [...nextSiblings, ...others];
        const payload = merged.map((item, orderIdx) => ({
            id: item._id,
            order: orderIdx,
            folder: item.folder ?? null,
        }));
        void onReorderLists(payload);
    };

    const openFolderEditor = (folder?: ListFolder) => {
        setAddMenuOpen(false);
        setEditingFolder(folder || null);
        setEditingList(null);
        setFormName(folder ? folder.name : '');
        setEditorKind('folder');
    };

    const openListEditor = (list?: TaskList, defaultFolderId: string | null = null) => {
        setAddMenuOpen(false);
        setEditingList(list || null);
        setEditingFolder(null);
        setFormName(list ? list.name : '');
        setFormIcon(list?.icon || '📋');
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
                    await onUpdateList(editingList._id, {
                        name: trimmed,
                        icon: formIcon,
                        folder: formFolderId,
                    });
                } else {
                    await onCreateList({
                        name: trimmed,
                        icon: formIcon,
                        color: colors.accentPrimary,
                        folder: formFolderId,
                    });
                }
            }
            setEditorKind(null);
        } finally {
            setSavingForm(false);
        }
    };

    const smartViews: Array<{
        id: SmartTaskView;
        label: string;
        count: number;
        icon: keyof typeof Ionicons.glyphMap;
        iconColor: string;
    }> = [
        { id: 'inbox', label: 'Bandeja de entrada', count: counts.inbox, icon: 'mail-outline', iconColor: '#EA580C' },
        { id: 'today', label: 'Hoy', count: counts.today, icon: 'calendar-outline', iconColor: '#EA580C' },
        { id: 'tomorrow', label: 'Mañana', count: counts.tomorrow, icon: 'sunny-outline', iconColor: '#F59E0B' },
        {
            id: 'next7',
            label: 'Próximos 7 días',
            count: counts.next7,
            icon: 'calendar-number-outline',
            iconColor: '#EAB308',
        },
    ];

    const displayName = userName?.trim() || 'Mi cuenta';
    const userInitial = displayName.charAt(0).toUpperCase();

    const renderListRow = (list: TaskList, indented: boolean) => {
        const isSelected = selectedListId === list._id;
        const dropKey = `list:${list._id}`;
        const isTarget = activeDropKey === dropKey;
        const isBeingDragged = draggingList?._id === list._id;
        const listCount = counts.byList[list._id] ?? 0;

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
                    isSelected && styles.rowSelectedPill,
                    isTarget && styles.dropHighlight,
                    isBeingDragged && styles.draggingSource,
                ]}
            >
                <TouchableOpacity
                    style={styles.listSelectBtn}
                    onPress={() => {
                        onSelectList(list._id);
                        onClose();
                    }}
                    onLongPress={() => openListEditor(list)}
                >
                    <Text style={styles.listEmoji}>{list.icon || '📋'}</Text>
                    <Text numberOfLines={1} style={[styles.listName, isSelected && styles.listNameSelected]}>
                        {list.name}
                    </Text>
                </TouchableOpacity>

                <View style={styles.rowRight}>
                    {manageMode ? (
                        <View style={styles.rowActions}>
                            <TouchableOpacity
                                onPress={() => handleStepOrder(list, -1)}
                                accessibilityLabel={`Subir lista ${list.name}`}
                                style={styles.smallAction}
                            >
                                <Ionicons name="arrow-up" size={14} color={colors.textSecondary} />
                            </TouchableOpacity>
                            <TouchableOpacity
                                onPress={() => handleStepOrder(list, 1)}
                                accessibilityLabel={`Bajar lista ${list.name}`}
                                style={styles.smallAction}
                            >
                                <Ionicons name="arrow-down" size={14} color={colors.textSecondary} />
                            </TouchableOpacity>
                            <TouchableOpacity
                                onPress={() => openListEditor(list)}
                                accessibilityLabel={`Editar lista ${list.name}`}
                                style={styles.smallAction}
                            >
                                <Ionicons name="pencil-outline" size={14} color={colors.textSecondary} />
                            </TouchableOpacity>
                            <TouchableOpacity
                                onPress={() => void onDeleteList(list)}
                                accessibilityLabel={`Eliminar lista ${list.name}`}
                                style={styles.smallAction}
                            >
                                <Ionicons name="trash-outline" size={14} color={colors.textMuted} />
                            </TouchableOpacity>
                        </View>
                    ) : (
                        <>
                            <View style={[styles.colorDot, { backgroundColor: list.color || colors.accentPrimary }]} />
                            <Text style={styles.rowCount}>{listCount}</Text>
                        </>
                    )}

                    <DragHandle
                        label={`Arrastrar lista ${list.name}`}
                        highlighted={manageMode}
                        onStart={(y) => handleDragStart(list, y)}
                        onMove={(y) => handleDragMove(list, y)}
                        onEnd={(y) => handleDragEnd(list, y)}
                        onCancel={handleDragCancel}
                    />
                </View>
            </View>
        );
    };

    return (
        <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
            <View style={styles.overlay}>
                <SafeAreaView style={styles.drawer}>
                    <View ref={drawerContainerRef} style={styles.drawerInner}>
                        {/* Header de perfil similar a listas-1.jpeg */}
                        <View style={styles.profileHeader}>
                            <View style={styles.profileLeft}>
                                <View style={styles.avatarCircle}>
                                    <Text style={styles.avatarInitial}>{userInitial}</Text>
                                </View>
                                <Text numberOfLines={1} style={styles.profileName}>
                                    {displayName}
                                </Text>
                            </View>
                            <TouchableOpacity onPress={onClose} accessibilityLabel="Cerrar panel de listas">
                                <Ionicons name="close" size={22} color={colors.textSecondary} />
                            </TouchableOpacity>
                        </View>

                        <ScrollView
                            scrollEnabled={!draggingList}
                            contentContainerStyle={styles.treeContent}
                            showsVerticalScrollIndicator={false}
                        >
                            {/* Vistas rápidas */}
                            <View style={styles.smartSection}>
                                {smartViews.map((view) => {
                                    const isActive = selectedListId === 'all' && selectedSmartView === view.id;
                                    return (
                                        <TouchableOpacity
                                            key={view.id}
                                            style={[styles.smartRow, isActive && styles.rowSelectedPill]}
                                            onPress={() => {
                                                onSelectSmartView(view.id);
                                                onClose();
                                            }}
                                        >
                                            <View style={styles.smartLeft}>
                                                <Ionicons name={view.icon} size={20} color={view.iconColor} />
                                                <Text style={[styles.smartLabel, isActive && styles.smartLabelActive]}>
                                                    {view.label}
                                                </Text>
                                            </View>
                                            <Text style={styles.rowCount}>{view.count}</Text>
                                        </TouchableOpacity>
                                    );
                                })}
                            </View>

                            <View style={styles.divider} />

                            {/* Carpetas limpias sin cajas */}
                            <View style={styles.foldersSection}>
                                {sortedFolders.map((folder) => {
                                    const isCollapsed = Boolean(collapsedFolders[folder._id]);
                                    const folderLists = listsByFolder.get(folder._id) ?? [];
                                    const folderCount = folderLists.reduce(
                                        (acc, item) => acc + (counts.byList[item._id] ?? 0),
                                        0
                                    );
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
                                                    onLongPress={() => openFolderEditor(folder)}
                                                >
                                                    <Ionicons
                                                        name="folder"
                                                        size={18}
                                                        color={folder.color || '#334155'}
                                                    />
                                                    <Text numberOfLines={1} style={styles.folderName}>
                                                        {folder.name}
                                                    </Text>
                                                </TouchableOpacity>

                                                <View style={styles.rowRight}>
                                                    {manageMode ? (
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
                                                                <Ionicons
                                                                    name="pencil-outline"
                                                                    size={15}
                                                                    color={colors.textSecondary}
                                                                />
                                                            </TouchableOpacity>
                                                            <TouchableOpacity
                                                                onPress={() => void onDeleteFolder(folder)}
                                                                accessibilityLabel={`Eliminar carpeta ${folder.name}`}
                                                                style={styles.smallAction}
                                                            >
                                                                <Ionicons name="trash-outline" size={15} color={colors.textMuted} />
                                                            </TouchableOpacity>
                                                        </View>
                                                    ) : (
                                                        <Text style={styles.rowCount}>{folderCount}</Text>
                                                    )}
                                                    <TouchableOpacity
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

                                {/* Listas raíz (sin carpeta) */}
                                <View
                                    ref={registerDropRef('root', {
                                        key: 'root',
                                        type: 'root',
                                        folderId: null,
                                    })}
                                    style={[
                                        styles.rootSection,
                                        sortedFolders.length > 0 && styles.rootSectionMinHeight,
                                        activeDropKey === 'root' && styles.dropHighlight,
                                    ]}
                                >
                                    {rootLists.map((list) => renderListRow(list, false))}
                                    {sortedFolders.length > 0 && rootLists.length === 0 && draggingList ? (
                                        <Text style={styles.emptyRootHint}>Suelta aquí para sacar de la carpeta</Text>
                                    ) : null}
                                </View>
                            </View>
                        </ScrollView>

                        {/* Menú contextual del botón + Añadir */}
                        {addMenuOpen ? (
                            <View style={styles.addMenu}>
                                <TouchableOpacity
                                    style={styles.addMenuItem}
                                    onPress={() => openListEditor()}
                                    accessibilityLabel="Nueva lista"
                                >
                                    <Ionicons name="list-outline" size={17} color={colors.textPrimary} />
                                    <Text style={styles.addMenuText}>Nueva lista</Text>
                                </TouchableOpacity>
                                <TouchableOpacity
                                    style={styles.addMenuItem}
                                    onPress={() => openFolderEditor()}
                                    accessibilityLabel="Nueva carpeta"
                                >
                                    <Ionicons name="folder-outline" size={17} color={colors.textPrimary} />
                                    <Text style={styles.addMenuText}>Nueva carpeta</Text>
                                </TouchableOpacity>
                            </View>
                        ) : null}

                        {/* Footer fijo inferior igual que listas-1.jpeg */}
                        <View style={styles.footerBar}>
                            <TouchableOpacity
                                style={styles.footerAddBtn}
                                onPress={() => setAddMenuOpen((prev) => !prev)}
                                accessibilityLabel="Añadir lista o carpeta"
                            >
                                <Ionicons name="add-circle-outline" size={20} color={colors.textPrimary} />
                                <Text style={styles.footerAddText}>Añadir</Text>
                            </TouchableOpacity>

                            <TouchableOpacity
                                style={[styles.footerOrganizeBtn, manageMode && styles.footerOrganizeBtnActive]}
                                onPress={() => setManageMode((prev) => !prev)}
                                accessibilityLabel="Organizar listas"
                            >
                                <Ionicons
                                    name="options-outline"
                                    size={20}
                                    color={manageMode ? colors.accentPrimary : colors.textPrimary}
                                />
                            </TouchableOpacity>
                        </View>

                        {/* Fila flotante fantasma que sigue el dedo durante el arrastre */}
                        {draggingList ? (
                            <View pointerEvents="none" style={[styles.floatingGhost, { top: ghostTop }]}>
                                <Ionicons name="reorder-two" size={18} color={colors.accentPrimary} />
                                <Text style={styles.listEmoji}>{draggingList.icon || '📋'}</Text>
                                <Text numberOfLines={1} style={styles.ghostTitle}>
                                    {draggingList.name}
                                </Text>
                            </View>
                        ) : null}

                        {/* Editor interno de carpeta / lista */}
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
                                        placeholder={editorKind === 'folder' ? 'Ej. Personal' : 'Ej. Trabajo'}
                                    />

                                    {editorKind === 'list' ? (
                                        <View style={styles.iconPicker}>
                                            <Text style={styles.folderPickerLabel}>Ícono</Text>
                                            <View style={styles.iconGrid}>
                                                {LIST_ICONS.map((emoji) => (
                                                    <TouchableOpacity
                                                        key={emoji}
                                                        style={[
                                                            styles.iconOption,
                                                            formIcon === emoji && styles.iconOptionActive,
                                                        ]}
                                                        onPress={() => setFormIcon(emoji)}
                                                    >
                                                        <Text style={styles.iconOptionText}>{emoji}</Text>
                                                    </TouchableOpacity>
                                                ))}
                                            </View>
                                        </View>
                                    ) : null}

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
                                                                formFolderId === folder._id &&
                                                                    styles.folderPillTextActive,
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
                    </View>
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
    },
    drawerInner: {
        flex: 1,
        position: 'relative',
    },
    backdropDismiss: {
        flex: 1,
    },
    profileHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingHorizontal: spacing[4],
        paddingTop: spacing[3],
        paddingBottom: spacing[3],
    },
    profileLeft: {
        flex: 1,
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing[3],
        paddingRight: spacing[2],
    },
    avatarCircle: {
        width: 34,
        height: 34,
        borderRadius: 17,
        backgroundColor: colors.accentSoft,
        alignItems: 'center',
        justifyContent: 'center',
    },
    avatarInitial: {
        fontSize: typography.sm,
        fontWeight: '700',
        color: colors.accentPrimary,
    },
    profileName: {
        flex: 1,
        fontSize: typography.base,
        fontWeight: '700',
        color: colors.textPrimary,
    },
    treeContent: {
        paddingHorizontal: spacing[3],
        paddingBottom: spacing[6],
    },
    smartSection: {
        gap: 2,
    },
    smartRow: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingHorizontal: spacing[3],
        paddingVertical: 11,
        borderRadius: radius.md,
    },
    smartLeft: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing[3],
    },
    smartLabel: {
        fontSize: typography.base,
        fontWeight: '500',
        color: colors.textPrimary,
    },
    smartLabelActive: {
        fontWeight: '700',
    },
    rowSelectedPill: {
        backgroundColor: '#EEF2FF',
        borderRadius: radius.md,
    },
    divider: {
        height: 1,
        backgroundColor: '#F1F5F9',
        marginVertical: spacing[3],
        marginHorizontal: spacing[2],
    },
    foldersSection: {
        gap: 4,
    },
    folderBlock: {
        borderRadius: radius.md,
        paddingVertical: 2,
    },
    folderHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingHorizontal: spacing[3],
        paddingVertical: 9,
    },
    folderToggle: {
        flex: 1,
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing[3],
        paddingRight: spacing[2],
    },
    folderName: {
        flex: 1,
        fontSize: typography.base,
        fontWeight: '600',
        color: colors.textPrimary,
    },
    folderChildren: {
        gap: 2,
    },
    emptyFolderText: {
        paddingLeft: 44,
        fontSize: typography.xs,
        color: colors.textMuted,
        paddingVertical: 6,
    },
    rootSection: {
        marginTop: spacing[1],
        borderRadius: radius.md,
        gap: 2,
    },
    rootSectionMinHeight: {
        minHeight: 40,
    },
    emptyRootHint: {
        textAlign: 'center',
        fontSize: typography.xs,
        color: colors.textMuted,
        paddingVertical: spacing[2],
    },
    listRow: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        borderRadius: radius.md,
        paddingVertical: 9,
        paddingHorizontal: spacing[3],
    },
    listRowIndented: {
        paddingLeft: 28,
    },
    dropHighlight: {
        borderWidth: 1.5,
        borderColor: colors.accentPrimary,
        backgroundColor: colors.accentSoft,
    },
    draggingSource: {
        opacity: 0.25,
    },
    listSelectBtn: {
        flex: 1,
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing[3],
        paddingRight: spacing[2],
    },
    listEmoji: {
        fontSize: 16,
    },
    listName: {
        flex: 1,
        fontSize: typography.sm,
        color: colors.textPrimary,
        fontWeight: '500',
    },
    listNameSelected: {
        fontWeight: '700',
    },
    rowRight: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing[2],
    },
    colorDot: {
        width: 8,
        height: 8,
        borderRadius: 4,
    },
    rowCount: {
        fontSize: typography.xs,
        color: colors.textMuted,
        minWidth: 16,
        textAlign: 'right',
    },
    dragHandle: {
        paddingHorizontal: 4,
        paddingVertical: 4,
        borderRadius: radius.sm,
    },
    dragHandleActive: {
        backgroundColor: colors.accentSoft,
    },
    rowActions: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 2,
    },
    smallAction: {
        padding: 4,
    },
    floatingGhost: {
        position: 'absolute',
        left: spacing[4],
        right: spacing[4],
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing[2],
        backgroundColor: colors.bgSurface,
        borderRadius: radius.md,
        borderWidth: 1.5,
        borderColor: colors.accentPrimary,
        paddingHorizontal: spacing[3],
        paddingVertical: 10,
        elevation: 8,
    },
    ghostTitle: {
        flex: 1,
        fontSize: typography.sm,
        fontWeight: '700',
        color: colors.textPrimary,
    },
    addMenu: {
        position: 'absolute',
        left: spacing[4],
        bottom: 58,
        backgroundColor: colors.bgSurface,
        borderRadius: radius.md,
        borderWidth: 1,
        borderColor: colors.borderDefault,
        paddingVertical: spacing[1],
        minWidth: 170,
        elevation: 6,
    },
    addMenuItem: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing[2],
        paddingHorizontal: spacing[3],
        paddingVertical: 10,
    },
    addMenuText: {
        fontSize: typography.sm,
        fontWeight: '600',
        color: colors.textPrimary,
    },
    footerBar: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingHorizontal: spacing[4],
        paddingVertical: spacing[3],
        borderTopWidth: 1,
        borderTopColor: '#F1F5F9',
        backgroundColor: colors.bgSurface,
    },
    footerAddBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing[2],
        paddingVertical: 4,
    },
    footerAddText: {
        fontSize: typography.sm,
        fontWeight: '600',
        color: colors.textPrimary,
    },
    footerOrganizeBtn: {
        padding: 6,
        borderRadius: radius.sm,
    },
    footerOrganizeBtnActive: {
        backgroundColor: colors.accentSoft,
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
    iconPicker: {
        gap: spacing[1],
        marginBottom: spacing[1],
    },
    iconGrid: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: 6,
    },
    iconOption: {
        width: 36,
        height: 36,
        borderRadius: radius.sm,
        borderWidth: 1,
        borderColor: colors.borderDefault,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: colors.bgSubtle,
    },
    iconOptionActive: {
        borderColor: colors.accentPrimary,
        backgroundColor: colors.accentSoft,
    },
    iconOptionText: {
        fontSize: 18,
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
