import { StyleSheet, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';

import { ThemedText } from '@/components/themed-text';
import { useTheme } from '@/hooks/use-theme';

type Props = {
    progress: number; // 0..1
    label: string;
    color: string;
    size?: number;
    stroke?: number;
};

// круг што покажува колку е полн натпреварот
export function ProgressRing({ progress, label, color, size = 54, stroke = 6 }: Props) {
    const theme = useTheme();
    const radius = (size - stroke) / 2;
    const circumference = 2 * Math.PI * radius;

    return (
        <View style={{ width: size, height: size }} accessibilityLabel={label}>
            <Svg width={size} height={size}>
                <Circle cx={size / 2} cy={size / 2} r={radius} stroke={theme.backgroundSelected} strokeWidth={stroke} fill="none" />
                <Circle
                    cx={size / 2}
                    cy={size / 2}
                    r={radius}
                    stroke={color}
                    strokeWidth={stroke}
                    fill="none"
                    strokeLinecap="round"
                    strokeDasharray={`${circumference * Math.min(Math.max(progress, 0), 1)} ${circumference}`}
                    transform={`rotate(-90 ${size / 2} ${size / 2})`}
                />
            </Svg>
            <View style={[StyleSheet.absoluteFill, styles.center]}>
                <ThemedText style={styles.label}>{label}</ThemedText>
            </View>
        </View>
    );
}

const styles = StyleSheet.create({
    center: {
        alignItems: 'center',
        justifyContent: 'center',
    },
    label: {
        fontSize: 13,
        lineHeight: 16,
        fontWeight: 800,
    },
});
