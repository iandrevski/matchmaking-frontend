import { router, useFocusEffect } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { getMatches, getPlayerMatches, getSports } from '@/api/client';
import type { Match, Sport } from '@/api/types';
import { useAuth } from '@/auth/auth-context';
import { Chip } from '@/components/chip';
import { NextMatchTicket } from '@/components/match-ticket';
import { NotificationBell } from '@/components/notification-bell';
import { PartnerHome } from '@/components/partner-home';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Avatar } from '@/components/ui/avatar';
import { Card } from '@/components/ui/card';
import { DisplayText } from '@/components/ui/display-text';
import { Icon, SportIcon } from '@/components/ui/icon';
import { ProgressRing } from '@/components/ui/progress-ring';
import { ScreenSkeleton } from '@/components/ui/skeleton';
import { CourtLines } from '@/components/ui/ticket-parts';
import { BottomTabInset, Brand, CardShadow, MaxContentWidth, Radius, Spacing, TopTabInset } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { formatDayTime } from '@/utils/format';
import { fillRatio, inWindow, spotsLeft, upcoming, type TimeWindow } from '@/utils/matches';

// различен Home според улогата
export default function HomeScreen() {
    const { user } = useAuth();
    return user?.role === 'ROLE_OWNER' ? <PartnerHome /> : <TodayScreen />;
}

const WINDOWS: { value: TimeWindow; label: string }[] = [
    { value: 'now', label: 'Now' },
    { value: 'tonight', label: 'Tonight' },
    { value: 'weekend', label: 'Weekend' },
];

function partOfDay() {
    const hour = new Date().getHours();
    if (hour < 12) return 'morning';
    if (hour < 18) return 'afternoon';
    return 'evening';
}

function TodayScreen() {
    const { user } = useAuth();
    const theme = useTheme();
    const [myMatches, setMyMatches] = useState<Match[]>([]);
    const [openMatches, setOpenMatches] = useState<Match[]>([]);
    const [sports, setSports] = useState<Sport[]>([]);
    const [sportId, setSportId] = useState<number | null>(null);
    const [when, setWhen] = useState<TimeWindow>('tonight');
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const load = useCallback(async () => {
        if (!user) return;
        try {
            setError(null);
            const [mine, open, allSports] = await Promise.all([
                getPlayerMatches(user.id),
                getMatches({ status: 'OPEN' }),
                getSports(),
            ]);
            setMyMatches(upcoming(mine));
            // „отворени“ = оние каде што уште не си
            setOpenMatches(upcoming(open.filter((m) => !m.participantIds.includes(user.id))));
            setSports(allSports);
            setSportId((current) => current ?? allSports[0]?.id ?? null);
        } catch (e) {
            setError(e instanceof Error ? e.message : 'Something went wrong');
        }
    }, [user]);

    useFocusEffect(
        useCallback(() => {
            load().finally(() => setLoading(false));
        }, [load]),
    );

    const onRefresh = useCallback(async () => {
        setRefreshing(true);
        await load();
        setRefreshing(false);
    }, [load]);

    // Quick play: колку игри има за избраниот спорт и време
    const quickCount = useMemo(
        () => openMatches.filter((m) => m.sport.id === sportId && inWindow(m, when) && spotsLeft(m) > 0).length,
        [openMatches, sportId, when],
    );

    // натпревари што најбрзо се полнат
    const fillingFast = useMemo(
        () =>
            openMatches
                .filter((m) => spotsLeft(m) > 0)
                .sort((a, b) => fillRatio(b) - fillRatio(a))
                .slice(0, 6),
        [openMatches],
    );

    // следните 7 дена, со точка каде имаш игра
    const week = useMemo(() => {
        const start = new Date();
        start.setHours(0, 0, 0, 0);
        return Array.from({ length: 7 }, (_, i) => {
            const day = new Date(start);
            day.setDate(start.getDate() + i);
            const hasGame = myMatches.some((m) => new Date(m.dateFrom).toDateString() === day.toDateString());
            return { day, hasGame, today: i === 0 };
        });
    }, [myMatches]);

    if (loading || !user) {
        return <ScreenSkeleton variant="home" />;
    }

    const next = myMatches[0];
    const weekday = new Date().toLocaleDateString(undefined, { weekday: 'long' });

    return (
        <ThemedView style={styles.container}>
            <SafeAreaView style={styles.safeArea}>
                <ScrollView
                    contentContainerStyle={styles.content}
                    showsVerticalScrollIndicator={false}
                    refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={theme.tint} />}>
                    <View style={styles.header}>
                        <View style={styles.wordmark}>
                            <DisplayText style={styles.wordmarkText}>sportify</DisplayText>
                            <View style={styles.wordmarkDot} />
                        </View>
                        <View style={styles.headerActions}>
                            <NotificationBell />
                            <Pressable onPress={() => router.push('/profile')} accessibilityRole="button" accessibilityLabel="Profile">
                                <Avatar username={user.username} size={44} />
                            </Pressable>
                        </View>
                    </View>

                    <DisplayText style={styles.headline}>
                        {weekday} {partOfDay()},{'\n'}
                        <DisplayText style={[styles.headline, { color: theme.tint }]}>
                            ready to play, {user.username}?
                        </DisplayText>
                    </DisplayText>

                    {error && <ThemedText type="small" style={styles.error}>{error}</ThemedText>}

                    {next ? (
                        <NextMatchTicket match={next} />
                    ) : (
                        <Card variant="dark" style={styles.noGame}>
                            <CourtLines />
                            <ThemedText style={styles.kicker}>NO GAME BOOKED</ThemedText>
                            <DisplayText style={styles.noGameTitle}>Your next match{'\n'}starts here.</DisplayText>
                            <Pressable
                                onPress={() => router.push({ pathname: '/matches/discover', params: { when } })}
                                style={({ pressed }) => [styles.accentButton, pressed && styles.pressed]}>
                                <ThemedText style={styles.accentButtonText}>Find a game</ThemedText>
                                <Icon name="arrow-right" size={18} color={Brand.onAccent} />
                            </Pressable>
                        </Card>
                    )}

                    {/* Quick play: спорт + време → најдобрите игри */}
                    <Card style={styles.quick}>
                        <View>
                            <DisplayText style={styles.sectionTitle}>Quick play</DisplayText>
                            <ThemedText type="small" themeColor="textSecondary">
                                Pick a sport and a time. We find the best open game.
                            </ThemedText>
                        </View>
                        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
                            {sports.map((sport) => (
                                <Chip
                                    key={sport.id}
                                    label={sport.name}
                                    selected={sportId === sport.id}
                                    onPress={() => setSportId(sport.id)}
                                    renderIcon={(color) => <SportIcon sport={sport.name} size={16} color={color} />}
                                />
                            ))}
                        </ScrollView>
                        <View style={styles.chips}>
                            {WINDOWS.map((w) => (
                                <Chip key={w.value} label={w.label} selected={when === w.value} onPress={() => setWhen(w.value)} />
                            ))}
                        </View>
                        <Pressable
                            onPress={() => router.push({ pathname: '/matches/discover', params: { sportId: sportId ?? undefined, when } })}
                            accessibilityRole="button"
                            style={({ pressed }) => [styles.findButton, pressed && styles.pressed]}>
                            <ThemedText style={styles.findText}>Find me a game</ThemedText>
                            <View style={styles.findCount}>
                                <ThemedText style={styles.findCountText}>
                                    {quickCount} open
                                </ThemedText>
                            </View>
                        </Pressable>
                    </Card>

                    {fillingFast.length > 0 && (
                        <View style={styles.section}>
                            <DisplayText style={styles.sectionTitle}>Filling up fast</DisplayText>
                            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.fastRow}>
                                {fillingFast.map((m) => (
                                    <FastCard key={m.id} match={m} />
                                ))}
                            </ScrollView>
                        </View>
                    )}

                    <View style={styles.section}>
                        <DisplayText style={styles.sectionTitle}>Your week</DisplayText>
                        <View style={[styles.week, { backgroundColor: theme.backgroundElement }, CardShadow]}>
                            {week.map(({ day, hasGame, today }) => (
                                <View key={day.toISOString()} style={[styles.day, today && { backgroundColor: theme.text }]}>
                                    <ThemedText style={[styles.dayName, { color: today ? theme.background : theme.textSecondary }]}>
                                        {day.toLocaleDateString(undefined, { weekday: 'short' }).toUpperCase()}
                                    </ThemedText>
                                    <ThemedText style={[styles.dayNumber, today && { color: theme.background }]}>{day.getDate()}</ThemedText>
                                    <View style={[styles.dayDot, { backgroundColor: hasGame ? (today ? Brand.accent : Brand.primary) : 'transparent' }]} />
                                </View>
                            ))}
                        </View>
                    </View>
                </ScrollView>
            </SafeAreaView>
        </ThemedView>
    );
}

function FastCard({ match }: { match: Match }) {
    const theme = useTheme();
    const left = spotsLeft(match);
    const ratio = fillRatio(match);
    const hot = ratio >= 0.7;

    return (
        <Pressable
            onPress={() => router.push({ pathname: '/matches/[id]', params: { id: match.id } })}
            accessibilityRole="button"
            style={({ pressed }) => pressed && styles.pressed}>
            <View style={[styles.fastCard, { backgroundColor: theme.backgroundElement }, CardShadow]}>
                <View style={styles.fastTop}>
                    <ProgressRing
                        progress={ratio}
                        label={`${match.participantsCount}/${match.sport.numberOfPlayers}`}
                        color={hot ? Brand.warning : Brand.primary}
                    />
                    <View style={[styles.leftChip, { backgroundColor: hot ? 'rgba(224,138,46,0.14)' : theme.tintSoft }]}>
                        <ThemedText style={[styles.leftText, { color: hot ? '#A4521A' : theme.tint }]}>{left} left</ThemedText>
                    </View>
                </View>
                <View>
                    <DisplayText style={styles.fastTitle} numberOfLines={1}>
                        {match.sport.name}
                    </DisplayText>
                    <ThemedText type="small" themeColor="textSecondary" numberOfLines={1}>
                        {formatDayTime(match.dateFrom)} · {match.venueName}
                    </ThemedText>
                </View>
            </View>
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
    },
    content: {
        paddingHorizontal: Spacing.three,
        paddingTop: Spacing.three,
        paddingBottom: BottomTabInset + Spacing.five,
        gap: Spacing.four,
    },
    header: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
    },
    wordmark: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
    },
    wordmarkText: {
        fontSize: 24,
        lineHeight: 30,
    },
    wordmarkDot: {
        width: 8,
        height: 8,
        borderRadius: 4,
        backgroundColor: '#9BC33A',
    },
    headerActions: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: Spacing.two,
    },
    headline: {
        fontSize: 32,
        lineHeight: 36,
    },
    error: {
        color: Brand.danger,
    },
    pressed: {
        opacity: 0.85,
        transform: [{ scale: 0.99 }],
    },
    noGame: {
        gap: Spacing.three,
    },
    kicker: {
        color: Brand.accent,
        fontSize: 12,
        lineHeight: 16,
        fontWeight: 800,
        letterSpacing: 1.4,
    },
    noGameTitle: {
        color: Brand.onDark,
        fontSize: 28,
        lineHeight: 31,
    },
    accentButton: {
        alignSelf: 'flex-start',
        flexDirection: 'row',
        alignItems: 'center',
        gap: Spacing.two,
        height: 48,
        paddingHorizontal: Spacing.four,
        borderRadius: Radius.pill,
        backgroundColor: Brand.accent,
    },
    accentButtonText: {
        color: Brand.onAccent,
        fontWeight: 800,
    },
    quick: {
        gap: Spacing.three,
        padding: Spacing.four,
    },
    sectionTitle: {
        fontSize: 22,
        lineHeight: 28,
    },
    chips: {
        flexDirection: 'row',
        gap: Spacing.two,
    },
    findButton: {
        height: 56,
        borderRadius: Radius.pill,
        backgroundColor: Brand.primary,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingLeft: Spacing.four,
        paddingRight: Spacing.two,
    },
    findText: {
        color: Brand.onPrimary,
        fontSize: 16,
        fontWeight: 800,
    },
    findCount: {
        height: 40,
        paddingHorizontal: Spacing.three,
        borderRadius: 20,
        backgroundColor: Brand.accent,
        justifyContent: 'center',
    },
    findCountText: {
        color: Brand.onAccent,
        fontSize: 13,
        fontWeight: 800,
    },
    section: {
        gap: Spacing.three,
    },
    fastRow: {
        gap: Spacing.three,
        paddingBottom: Spacing.two,
        paddingRight: Spacing.three,
    },
    fastCard: {
        width: 212,
        borderRadius: Radius.lg,
        padding: Spacing.three,
        gap: Spacing.three,
    },
    fastTop: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
    },
    leftChip: {
        height: 26,
        paddingHorizontal: Spacing.two,
        borderRadius: 13,
        justifyContent: 'center',
    },
    leftText: {
        fontSize: 12,
        lineHeight: 16,
        fontWeight: 800,
    },
    fastTitle: {
        fontSize: 19,
        lineHeight: 24,
    },
    week: {
        flexDirection: 'row',
        gap: 4,
        padding: 6,
        borderRadius: Radius.lg,
    },
    day: {
        flex: 1,
        alignItems: 'center',
        gap: 4,
        paddingVertical: Spacing.two,
        borderRadius: 16,
    },
    dayName: {
        fontSize: 11,
        lineHeight: 14,
        fontWeight: 700,
    },
    dayNumber: {
        fontSize: 17,
        lineHeight: 22,
        fontWeight: 800,
    },
    dayDot: {
        width: 5,
        height: 5,
        borderRadius: 3,
    },
});
