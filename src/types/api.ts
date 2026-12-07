export interface User {
    _id: string;
    username: string;
    email: string;
    fullName: string;
    avatarUrl?: string;
}

export interface AuthSessionResponse {
    user: User;
    accessToken: string;
    refreshToken: string;
}

export interface ListFolder {
    _id: string;
    name: string;
    color?: string;
    order: number;
    creator: string;
    createdAt?: string;
    updatedAt?: string;
}

export interface TaskList {
    _id: string;
    name: string;
    icon?: string;
    color?: string;
    folder?: string | null;
    order: number;
    creator: string;
    createdAt?: string;
    updatedAt?: string;
}

export interface Task {
    _id: string;
    title: string;
    description?: string;
    completed: boolean;
    color?: string;
    dueDate?: string | null;
    priority?: number;
    list?: string | null;
    labels?: string[];
    creator: string;
    createdAt?: string;
    updatedAt?: string;
}

export interface TasksResponse {
    tasks: Task[];
    count: number;
}

export interface Note {
    _id: string;
    title: string;
    content: string;
    favorite: boolean;
    color: string;
    date?: string | null;
    labels?: string[];
    creator: string;
    createdAt?: string;
    updatedAt?: string;
}

export interface NotesResponse {
    notes: Note[];
    count: number;
}

export interface HabitGoal {
    type: 'daily' | 'quantity';
    target: number;
}

export interface HabitFrequency {
    type: 'daily' | 'weekly' | 'interval';
    details?: {
        days_of_week?: string[];
        weekly_target?: number;
        interval_days?: number;
    };
}

export interface Habit {
    _id: string;
    creator: string;
    name: string;
    description?: string;
    icon: string;
    goal: HabitGoal;
    frequency: HabitFrequency;
    createdAt?: string;
    updatedAt?: string;
}

export interface HabitsResponse {
    habits: Habit[];
    count: number;
}

export interface HabitRecord {
    _id: string;
    habit_id: string;
    date: string;
    progress: {
        completed: boolean;
        amount?: number | null;
    };
    notes?: string;
}

export type RootStackParamList = {
    Login: undefined;
    Register: undefined;
    Main: undefined;
    CreateTask: { defaultListId?: string | null } | undefined;
    TaskDetail: { taskId: string; task?: Task };
    NoteEditor: { noteId?: string; note?: Note } | undefined;
    HabitForm: { habitId?: string; habit?: Habit } | undefined;
    HabitDetail: { habit: Habit };
};

export type MainTabParamList = {
    Tasks: undefined;
    Notes: undefined;
    Create: undefined;
    Habits: undefined;
    Cuenta: undefined;
};
