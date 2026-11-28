import { StyleSheet } from 'react-native';

import { ThemedText, type ThemedTextProps } from '@/components/themed-text';
import { FontFamily } from '@/constants/theme';

// спортски наслов (Bricolage Grotesque): поздрави, датуми, големи бројки
export function DisplayText({ style, ...rest }: ThemedTextProps) {
    return <ThemedText {...rest} style={[styles.display, style]} />;
}

const styles = StyleSheet.create({
    display: {
        fontFamily: FontFamily.display,
        letterSpacing: -0.6,
    },
});
