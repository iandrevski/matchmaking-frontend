import { useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Animated, PanResponder, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Icon } from '@/components/ui/icon';
import { Brand, Radius } from '@/constants/theme';
import { haptic } from '@/utils/haptics';

const KNOB = 52;
const PAD = 6;

type Props = {
    label: string;
    onComplete: () => void;
    loading?: boolean;
};

// „лизгај за да се приклучиш“: случаен допир не те приклучува, а влечењето е задоволство
export function SlideToJoin({ label, onComplete, loading }: Props) {
    const [width, setWidth] = useState(0);
    const x = useRef(new Animated.Value(0)).current;
    const maxRef = useRef(0);
    maxRef.current = Math.max(0, width - KNOB - PAD * 2);

    const pan = useMemo(
        () =>
            PanResponder.create({
                onStartShouldSetPanResponder: () => !loading,
                onMoveShouldSetPanResponder: () => !loading,
                onPanResponderGrant: () => haptic.tap(),
                onPanResponderMove: (_, g) => x.setValue(Math.min(maxRef.current, Math.max(0, g.dx))),
                onPanResponderRelease: (_, g) => {
                    const max = maxRef.current;
                    if (g.dx >= max * 0.85) {
                        Animated.timing(x, { toValue: max, duration: 120, useNativeDriver: false }).start(() => {
                            haptic.success();
                            onComplete();
                            // тркалцето се враќа (ако приклучувањето не успее, може повторно)
                            setTimeout(() => x.setValue(0), 800);
                        });
                    } else {
                        Animated.spring(x, { toValue: 0, useNativeDriver: false, friction: 6 }).start();
                    }
                },
                onPanResponderTerminate: () => Animated.spring(x, { toValue: 0, useNativeDriver: false }).start(),
            }),
        [loading, onComplete, x],
    );

    const max = maxRef.current || 1;
    const labelOpacity = x.interpolate({ inputRange: [0, max * 0.7], outputRange: [1, 0], extrapolate: 'clamp' });
    const fillWidth = Animated.add(x, KNOB + PAD * 2);

    return (
        <View
            onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
            accessible
            accessibilityRole="button"
            accessibilityLabel={label}
            accessibilityHint="Slide right to join, or double tap"
            accessibilityActions={[{ name: 'activate' }]}
            onAccessibilityAction={() => onComplete()}
            style={styles.track}>
            <Animated.View style={[styles.fill, { width: fillWidth }]} />
            <Animated.View style={[styles.labelWrap, { opacity: labelOpacity }]}>
                <ThemedText style={styles.label}>{label}</ThemedText>
                <Icon name="chevrons-right" size={18} color={Brand.accent} />
            </Animated.View>
            <Animated.View {...pan.panHandlers} style={[styles.knob, { transform: [{ translateX: x }] }]}>
                {loading ? <ActivityIndicator color={Brand.onAccent} /> : <Icon name="arrow-right" size={22} color={Brand.onAccent} />}
            </Animated.View>
        </View>
    );
}

const styles = StyleSheet.create({
    track: {
        height: KNOB + PAD * 2,
        borderRadius: Radius.pill,
        backgroundColor: Brand.forest,
        justifyContent: 'center',
        overflow: 'hidden',
    },
    fill: {
        position: 'absolute',
        left: 0,
        top: 0,
        bottom: 0,
        borderRadius: Radius.pill,
        backgroundColor: 'rgba(211,243,107,0.24)',
    },
    labelWrap: {
        position: 'absolute',
        left: 0,
        right: 0,
        top: 0,
        bottom: 0,
        paddingLeft: KNOB,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 6,
    },
    label: {
        color: Brand.onDark,
        fontSize: 16,
        lineHeight: 22,
        fontWeight: 800,
    },
    knob: {
        position: 'absolute',
        left: PAD,
        width: KNOB,
        height: KNOB,
        borderRadius: KNOB / 2,
        backgroundColor: Brand.accent,
        alignItems: 'center',
        justifyContent: 'center',
        boxShadow: '0px 4px 14px rgba(0,0,0,0.28)',
    },
});
