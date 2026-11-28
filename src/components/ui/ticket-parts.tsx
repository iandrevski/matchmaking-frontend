import { useEffect, useRef } from 'react';
import { Animated, Platform, StyleSheet, View } from 'react-native';
import Svg, { Circle, Line, Rect } from 'react-native-svg';

import { Brand } from '@/constants/theme';

// линии на терен во позадина на темните блокови (само украс)
export function CourtLines() {
    return (
        <View pointerEvents="none" style={StyleSheet.absoluteFill}>
            <Svg width="100%" height="100%" viewBox="0 0 360 220" preserveAspectRatio="xMidYMid slice">
                <Rect x={18} y={18} width={324} height={184} rx={6} stroke="rgba(255,255,255,0.07)" strokeWidth={2} fill="none" />
                <Line x1={180} y1={18} x2={180} y2={202} stroke="rgba(255,255,255,0.07)" strokeWidth={2} />
                <Circle cx={180} cy={110} r={40} stroke="rgba(255,255,255,0.07)" strokeWidth={2} fill="none" />
                <Rect x={18} y={70} width={44} height={80} stroke="rgba(255,255,255,0.07)" strokeWidth={2} fill="none" />
                <Rect x={298} y={70} width={44} height={80} stroke="rgba(255,255,255,0.07)" strokeWidth={2} fill="none" />
            </Svg>
        </View>
    );
}

// перфорација на билет: испрекината линија + два полукруга (во бојата на позадината)
export function Perforation({ background, line = 'rgba(255,255,255,0.18)' }: { background: string; line?: string }) {
    return (
        <View style={styles.perforation}>
            <View style={styles.dashes}>
                {Array.from({ length: 22 }, (_, i) => (
                    <View key={i} style={[styles.dash, { backgroundColor: line }]} />
                ))}
            </View>
            <View style={[styles.notch, styles.notchLeft, { backgroundColor: background }]} />
            <View style={[styles.notch, styles.notchRight, { backgroundColor: background }]} />
        </View>
    );
}

// трепкачка „live“ точка
export function LiveDot() {
    const pulse = useRef(new Animated.Value(1)).current;

    useEffect(() => {
        const useNativeDriver = Platform.OS !== 'web';
        const loop = Animated.loop(
            Animated.sequence([
                Animated.timing(pulse, { toValue: 0.25, duration: 700, useNativeDriver }),
                Animated.timing(pulse, { toValue: 1, duration: 700, useNativeDriver }),
            ]),
        );
        loop.start();
        return () => loop.stop();
    }, [pulse]);

    return <Animated.View style={[styles.live, { opacity: pulse }]} />;
}

// украсна „шифра“ на билетот, секогаш иста за ист натпревар
export function TicketCode({ seed, color = Brand.forest }: { seed: number; color?: string }) {
    const cells = Array.from({ length: 49 }, (_, i) => ((seed * 7919 + i * 104729) >> (i % 7)) % 3 !== 0);
    return (
        <View style={styles.code} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
            {cells.map((on, i) => (
                <View key={i} style={[styles.cell, { backgroundColor: on ? color : 'transparent' }]} />
            ))}
        </View>
    );
}

const styles = StyleSheet.create({
    perforation: {
        height: 24,
        justifyContent: 'center',
    },
    dashes: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        marginHorizontal: 22,
    },
    dash: {
        width: 7,
        height: 2,
        borderRadius: 1,
    },
    notch: {
        position: 'absolute',
        top: 0,
        width: 24,
        height: 24,
        borderRadius: 12,
    },
    notchLeft: {
        left: -12,
    },
    notchRight: {
        right: -12,
    },
    live: {
        width: 7,
        height: 7,
        borderRadius: 4,
        backgroundColor: Brand.accent,
    },
    code: {
        width: 84,
        height: 84,
        padding: 6,
        borderRadius: 12,
        backgroundColor: '#F4F7F5',
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: 2,
    },
    cell: {
        width: 8,
        height: 8,
        borderRadius: 2,
    },
});
