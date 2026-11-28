import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Animated, PanResponder, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { getMatches, getPlayerMatches, getSports } from '@/api/client';
import type { Match, Sport } from '@/api/types';
import { useAuth } from '@/auth/auth-context';
import { Chip } from '@/components/chip';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { DisplayText } from '@/components/ui/display-text';
import { EmptyState } from '@/components/ui/empty-state';
import { Icon, type IconName, SportIcon } from '@/components/ui/icon';
import { PillButton } from '@/components/ui/pill-button';
import { Skeleton } from '@/components/ui/skeleton';
import { CourtLines } from '@/components/ui/ticket-parts';
import { BottomTabInset, Brand, MaxContentWidth, Radius, Spacing, TopTabInset } from '@/constants/theme';
import { useFavorites } from '@/favorites/favorites-context';
import { useToast } from '@/feedback/toast-context';
import { useTheme } from '@/hooks/use-theme';
import { durationMinutes, formatDayTime } from '@/utils/format';
import { haptic } from '@/utils/haptics';
import { fillRatio, inWindow, past, spotsLeft, upcoming, type TimeWindow } from '@/utils/matches';

const SWIPE = 110;
const CARD_COLORS = [Brand.primary, Brand.forest, '#2E6B4A'];
const WINDOWS: { value: TimeWindow | 'any'; label: string }[] = [
    { value: 'any', label: 'Any time' },
    { value: 'now', label: 'Now' },
    { value: 'tonight', label: 'Tonight' },
    { value: 'weekend', label: 'Weekend' },
];

// зошто ти ја нудиме оваа игра (најмногу две причини)
function reasonsFor(match: Match, playedVenues: Set<number>, teammates: Set<string>) {
    const reasons: string[] = [];
    const mate = match.participants.find((p) => teammates.has(p.username));
    if (mate) reasons.push(`You played with ${mate.username}`);
    if (playedVenues.has(match.venueId)) reasons.push('You played here before');
    if (spotsLeft(match) === 1) reasons.push('Last spot!');
    else if (fillRatio(match) >= 0.7) reasons.push('Filling up fast');
    if (new Date(match.dateFrom).getTime() - Date.now() < 3 * 3600_000) reasons.push('Starts soon');
    if (reasons.length === 0) reasons.push(`${spotsLeft(match)} spots open`);
    return reasons.slice(0, 2);
}

export default function DiscoverScreen() {
    const params = useLocalSearchParams<{ sportId?: string; when?: string }>();
    const { user } = useAuth();
    const theme = useTheme();
    const toast = useToast();
    const { isFavoriteMatch, toggleMatch } = useFavorites();

    const [all, setAll] = useState<Match[] | null>(null);
    const [mine, setMine] = useState<Match[]>([]);
    const [sports, setSports] = useState<Sport[]>([]);
    const [sportId, setSportId] = useState<number | null>(params.sportId ? Number(params.sportId) : null);
    const [when, setWhen] = useState<TimeWindow | 'any'>(
        params.when === 'now' || params.when === 'tonight' || params.when === 'weekend' ? params.when : 'any',
    );
    const [index, setIndex] = useState(0);

    // Today → Discover со нов филтер (табот можеби е веќе отворен)
    useEffect(() => {
        if (params.sportId) setSportId(Number(params.sportId));
        if (params.when === 'now' || params.when === 'tonight' || params.when === 'weekend') setWhen(params.when);
    }, [params.sportId, params.when]);

    useEffect(() => {
        if (!user) return;
        Promise.all([getMatches({ status: 'OPEN' }), getPlayerMatches(user.id), getSports()])
            .then(([open, my, s]) => {
                setAll(upcoming(open.filter((m) => !m.participantIds.includes(user.id) && spotsLeft(m) > 0)));
                setMine(my);
                setSports(s);
            })
            .catch(() => setAll([]));
    }, [user]);

    const deck = useMemo(
        () => (all ?? []).filter((m) => (sportId === null || m.sport.id === sportId) && (when === 'any' || inWindow(m, when))),
        [all, sportId, when],
    );
    // нов филтер → почни од почеток
    useEffect(() => setIndex(0), [sportId, when]);

    const history = useMemo(() => past(mine), [mine]);
    const playedVenues = useMemo(() => new Set(history.map((m) => m.venueId)), [history]);
    const teammates = useMemo(
        () => new Set(history.flatMap((m) => m.participants.map((p) => p.username)).filter((u) => u !== user?.username)),
        [history, user],
    );

    const current = deck[index];
    const next = deck[index + 1];

    // ---------- swipe ----------
    const position = useRef(new Animated.ValueXY()).current;
    const currentRef = useRef<Match | undefined>(current);
    currentRef.current = current;

    const fling = useCallback(
        (direction: 1 | -1) => {
            const card = currentRef.current;
            if (!card) return;
            haptic.tap();
            if (direction === 1 && !isFavoriteMatch(card.id)) {
                toggleMatch(card.id).catch(() => {});
                toast({ message: `Saved: ${card.sport.name}, ${formatDayTime(card.dateFrom)}`, tone: 'info' });
            }
            Animated.timing(position, { toValue: { x: direction * 520, y: 0 }, duration: 220, useNativeDriver: false }).start(() => {
                position.setValue({ x: 0, y: 0 });
                setIndex((i) => i + 1);
            });
        },
        [isFavoriteMatch, position, toast, toggleMatch],
    );

    const pan = useMemo(
        () =>
            PanResponder.create({
                onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dx) > 8 && Math.abs(g.dx) > Math.abs(g.dy),
                onPanResponderMove: (_, g) => position.setValue({ x: g.dx, y: g.dy * 0.2 }),
                onPanResponderRelease: (_, g) => {
                    if (g.dx > SWIPE) fling(1);
                    else if (g.dx < -SWIPE) fling(-1);
                    else Animated.spring(position, { toValue: { x: 0, y: 0 }, useNativeDriver: false, friction: 6 }).start();
                },
                onPanResponderTerminate: () =>
                    Animated.spring(position, { toValue: { x: 0, y: 0 }, useNativeDriver: false }).start(),
            }),
        [fling, position],
    );

    const rotate = position.x.interpolate({ inputRange: [-220, 0, 220], outputRange: ['-10deg', '0deg', '10deg'] });
    const skipOpacity = position.x.interpolate({ inputRange: [-SWIPE, 0], outputRange: [1, 0], extrapolate: 'clamp' });
    const saveOpacity = position.x.interpolate({ inputRange: [0, SWIPE], outputRange: [0, 1], extrapolate: 'clamp' });
    const behindScale = position.x.interpolate({ inputRange: [-SWIPE, 0, SWIPE], outputRange: [1, 0.94, 1], extrapolate: 'clamp' });

    return (
        <ThemedView style={styles.container}>
            <SafeAreaView style={styles.safeArea}>
                <View style={styles.top}>
                    <View style={styles.header}>
                        <View style={styles.headerText}>
                            <DisplayText style={styles.headerTitle}>Discover</DisplayText>
                            <ThemedText type="small" themeColor="textSecondary">
                                Swipe right to save, left to skip
                            </ThemedText>
                        </View>
                        <HeaderButton icon="calendar" label="All matches by date" onPress={() => router.push('/matches/calendar')} />
                        <HeaderButton icon="plus" label="Create a match" primary onPress={() => router.push('/matches/new')} />
                    </View>
                    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
                        <Chip label="All sports" selected={sportId === null} onPress={() => setSportId(null)} />
                        {sports.map((s) => (
                            <Chip
                                key={s.id}
                                label={s.name}
                                selected={sportId === s.id}
                                onPress={() => setSportId(s.id)}
                                renderIcon={(color) => <SportIcon sport={s.name} size={16} color={color} />}
                            />
                        ))}
                    </ScrollView>
                    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
                        {WINDOWS.map((w) => (
                            <Chip key={w.value} label={w.label} selected={when === w.value} onPress={() => setWhen(w.value)} />
                        ))}
                    </ScrollView>
                </View>

                <View style={styles.deck}>
                    {all === null ? (
                        <Skeleton height={440} radius={30} />
                    ) : !current ? (
                        <EmptyState
                            icon="check-circle"
                            title={deck.length === 0 ? 'No open games for this filter' : "You've seen every game"}
                            text="Try another sport or time, or start your own match.">
                            <View style={styles.emptyActions}>
                                {deck.length > 0 && (
                                    <PillButton label="Start over" variant="outline" size="sm" onPress={() => setIndex(0)} />
                                )}
                                <PillButton label="Create a match" icon="plus" size="sm" onPress={() => router.push('/matches/new')} />
                            </View>
                        </EmptyState>
                    ) : (
                        <>
                            {next && (
                                <Animated.View
                                    pointerEvents="none"
                                    style={[styles.card, styles.behind, { backgroundColor: theme.backgroundElement, transform: [{ scale: behindScale }] }]}>
                                    <View style={[styles.cardHead, { backgroundColor: CARD_COLORS[(index + 1) % CARD_COLORS.length] }]}>
                                        <CourtLines />
                                        <View style={styles.headBottom}>
                                            <ThemedText style={styles.kicker}>{next.sport.name.toUpperCase()}</ThemedText>
                                            <DisplayText style={styles.when}>{formatDayTime(next.dateFrom)}</DisplayText>
                                        </View>
                                    </View>
                                </Animated.View>
                            )}

                            <Animated.View
                                {...pan.panHandlers}
                                style={[
                                    styles.card,
                                    { backgroundColor: theme.backgroundElement },
                                    { transform: [{ translateX: position.x }, { translateY: position.y }, { rotate }] },
                                ]}>
                                <View style={[styles.cardHead, { backgroundColor: CARD_COLORS[index % CARD_COLORS.length] }]}>
                                    <CourtLines />
                                    <View style={styles.headTop}>
                                        <View style={styles.darkChip}>
                                            <SportIcon sport={current.sport.name} size={14} color={Brand.onDark} />
                                            <ThemedText style={styles.darkChipText}>{current.sport.numberOfPlayers} players</ThemedText>
                                        </View>
                                        <View style={styles.limeChip}>
                                            <ThemedText style={styles.limeChipText}>
                                                {spotsLeft(current)} {spotsLeft(current) === 1 ? 'spot' : 'spots'} left
                                            </ThemedText>
                                        </View>
                                    </View>
                                    <View style={styles.headBottom}>
                                        <ThemedText style={styles.kicker}>{current.sport.name.toUpperCase()}</ThemedText>
                                        <DisplayText style={styles.when}>{formatDayTime(current.dateFrom)}</DisplayText>
                                    </View>
                                    <Animated.View style={[styles.stamp, styles.stampSkip, { opacity: skipOpacity }]}>
                                        <DisplayText style={[styles.stampText, { color: '#C23B3B' }]}>SKIP</DisplayText>
                                    </Animated.View>
                                    <Animated.View style={[styles.stamp, styles.stampSave, { opacity: saveOpacity }]}>
                                        <DisplayText style={[styles.stampText, { color: Brand.primary }]}>SAVE</DisplayText>
                                    </Animated.View>
                                </View>

                                <View style={styles.cardBody}>
                                    <View>
                                        <ThemedText style={styles.venue} numberOfLines={1}>
                                            {current.venueName}
                                        </ThemedText>
                                        <ThemedText type="small" themeColor="textSecondary">
                                            organized by {current.organizerUsername ?? '—'}
                                        </ThemedText>
                                    </View>
                                    <View style={styles.facts}>
                                        <Fact label="Players" value={`${current.participantsCount}/${current.sport.numberOfPlayers}`} />
                                        <Fact label="Duration" value={`${durationMinutes(current.dateFrom, current.dateTo)} min`} />
                                    </View>
                                    <View style={styles.reasons}>
                                        {reasonsFor(current, playedVenues, teammates).map((r) => (
                                            <View key={r} style={[styles.reason, { backgroundColor: theme.tintSoft }]}>
                                                <Icon name="check" size={12} tone="tint" />
                                                <ThemedText style={[styles.reasonText, { color: theme.tint }]}>{r}</ThemedText>
                                            </View>
                                        ))}
                                    </View>
                                </View>
                            </Animated.View>
                        </>
                    )}
                </View>

                {current && (
                    <View style={styles.actions}>
                        <RoundButton icon="x" label="Skip" color="#C23B3B" onPress={() => fling(-1)} />
                        <Pressable
                            onPress={() => router.push({ pathname: '/matches/[id]', params: { id: current.id } })}
                            accessibilityRole="button"
                            accessibilityLabel="Open and join this game"
                            style={({ pressed }) => [styles.mainAction, pressed && styles.pressed]}>
                            <Icon name="check" size={32} color={Brand.accent} />
                        </Pressable>
                        <RoundButton icon="bookmark" label="Save" color={Brand.primary} onPress={() => fling(1)} />
                    </View>
                )}
            </SafeAreaView>
        </ThemedView>
    );
}

function Fact({ label, value }: { label: string; value: string }) {
    const theme = useTheme();
    return (
        <View style={[styles.fact, { backgroundColor: theme.background }]}>
            <ThemedText style={styles.factLabel} themeColor="textSecondary">
                {label}
            </ThemedText>
            <ThemedText style={styles.factValue}>{value}</ThemedText>
        </View>
    );
}

function HeaderButton({ icon, label, primary, onPress }: { icon: IconName; label: string; primary?: boolean; onPress: () => void }) {
    const theme = useTheme();
    return (
        <Pressable
            onPress={onPress}
            accessibilityRole="button"
            accessibilityLabel={label}
            hitSlop={6}
            style={({ pressed }) => [
                styles.headerButton,
                primary ? { backgroundColor: Brand.primary } : { backgroundColor: theme.backgroundElement, borderColor: theme.border, borderWidth: 1 },
                pressed && styles.pressed,
            ]}>
            <Icon name={icon} size={20} color={primary ? Brand.onPrimary : theme.text} />
        </Pressable>
    );
}

function RoundButton({ icon, label, color, onPress }: { icon: 'x' | 'bookmark'; label: string; color: string; onPress: () => void }) {
    const theme = useTheme();
    return (
        <Pressable
            onPress={onPress}
            accessibilityRole="button"
            accessibilityLabel={label}
            style={({ pressed }) => [styles.round, { backgroundColor: theme.backgroundElement }, pressed && styles.pressed]}>
            <Icon name={icon} size={24} color={color} />
        </Pressable>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        flexDirection: 'row',
        justifyContent: 'center',
    },
    safeArea: {
        flex: 1,
        maxWidth: MaxContentWidth,
        paddingTop: TopTabInset,
        paddingBottom: BottomTabInset + Spacing.three,
    },
    top: {
        paddingHorizontal: Spacing.three,
        paddingTop: Spacing.three,
        gap: Spacing.three,
    },
    chips: {
        gap: Spacing.two,
    },
    header: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: Spacing.two,
    },
    headerText: {
        flex: 1,
    },
    headerTitle: {
        fontSize: 34,
        lineHeight: 40,
    },
    headerButton: {
        width: 44,
        height: 44,
        borderRadius: 22,
        alignItems: 'center',
        justifyContent: 'center',
    },
    deck: {
        flex: 1,
        margin: Spacing.three,
        justifyContent: 'center',
    },
    card: {
        position: 'absolute',
        left: 0,
        right: 0,
        top: 0,
        bottom: 0,
        borderRadius: 30,
        overflow: 'hidden',
        boxShadow: '0px 18px 40px rgba(16,38,27,0.16)',
        userSelect: 'none', // web: влечењето не селектира текст
    },
    behind: {
        top: 16,
        bottom: -16,
    },
    cardHead: {
        height: '45%',
        minHeight: 170,
        justifyContent: 'space-between',
        padding: Spacing.four,
    },
    headTop: {
        flexDirection: 'row',
        justifyContent: 'space-between',
    },
    headBottom: {
        marginTop: 'auto',
    },
    darkChip: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        height: 28,
        paddingHorizontal: Spacing.three,
        borderRadius: 14,
        backgroundColor: 'rgba(255,255,255,0.18)',
    },
    darkChipText: {
        color: Brand.onDark,
        fontSize: 12,
        lineHeight: 16,
        fontWeight: 800,
    },
    limeChip: {
        height: 28,
        paddingHorizontal: Spacing.three,
        borderRadius: 14,
        backgroundColor: Brand.accent,
        justifyContent: 'center',
    },
    limeChipText: {
        color: Brand.onAccent,
        fontSize: 12,
        lineHeight: 16,
        fontWeight: 800,
    },
    kicker: {
        color: Brand.accent,
        fontSize: 13,
        lineHeight: 18,
        fontWeight: 800,
        letterSpacing: 1.3,
    },
    when: {
        color: Brand.onDark,
        fontSize: 30,
        lineHeight: 34,
    },
    stamp: {
        position: 'absolute',
        top: Spacing.four + 36,
        height: 44,
        paddingHorizontal: Spacing.three,
        borderRadius: 12,
        borderWidth: 3,
        backgroundColor: 'rgba(255,255,255,0.92)',
        justifyContent: 'center',
    },
    stampSkip: {
        left: Spacing.four,
        borderColor: '#C23B3B',
        transform: [{ rotate: '-12deg' }],
    },
    stampSave: {
        right: Spacing.four,
        borderColor: Brand.primary,
        transform: [{ rotate: '12deg' }],
    },
    stampText: {
        fontSize: 24,
        lineHeight: 30,
        letterSpacing: 1.5,
    },
    cardBody: {
        flex: 1,
        padding: Spacing.four,
        gap: Spacing.three,
    },
    venue: {
        fontSize: 18,
        lineHeight: 24,
        fontWeight: 800,
    },
    facts: {
        flexDirection: 'row',
        gap: Spacing.two,
    },
    fact: {
        flex: 1,
        borderRadius: 14,
        paddingHorizontal: Spacing.three,
        paddingVertical: 10,
        gap: 2,
    },
    factLabel: {
        fontSize: 12,
        lineHeight: 16,
        fontWeight: 700,
    },
    factValue: {
        fontSize: 17,
        lineHeight: 22,
        fontWeight: 800,
    },
    reasons: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: 6,
    },
    reason: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 5,
        height: 28,
        paddingHorizontal: 10,
        borderRadius: 14,
    },
    reasonText: {
        fontSize: 12,
        lineHeight: 16,
        fontWeight: 800,
    },
    emptyActions: {
        flexDirection: 'row',
        gap: Spacing.two,
        marginTop: Spacing.two,
    },
    actions: {
        flexDirection: 'row',
        justifyContent: 'center',
        alignItems: 'center',
        gap: Spacing.four,
        paddingTop: Spacing.two,
    },
    round: {
        width: 62,
        height: 62,
        borderRadius: 31,
        alignItems: 'center',
        justifyContent: 'center',
        boxShadow: '0px 8px 20px rgba(16,38,27,0.10)',
    },
    mainAction: {
        width: 82,
        height: 82,
        borderRadius: 41,
        backgroundColor: Brand.primary,
        alignItems: 'center',
        justifyContent: 'center',
        boxShadow: '0px 14px 30px rgba(30,91,63,0.35)',
    },
    pressed: {
        opacity: 0.85,
        transform: [{ scale: 0.97 }],
    },
});
