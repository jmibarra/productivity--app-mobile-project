declare module 'react-native-markdown-display' {
    import * as React from 'react';
    export interface MarkdownProps {
        children?: React.ReactNode;
        style?: Record<string, unknown>;
    }
    const Markdown: React.FC<MarkdownProps>;
    export default Markdown;
}
