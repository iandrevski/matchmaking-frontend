import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { getPlayerMatches } from '@/api/client';
import type { Match } from '@/api/types';
import { useAuth } from '@/auth/auth-context';
import { NextMatchTicket } from '@/components/match-ticket';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { DisplayText } from '@/components/ui/display-text';
import { EmptyState } from '@/components/ui/empty-state';
import { Icon, SportIcon } from '@/components/ui/icon';
import { PillButton } from '@/components/ui/pill-button';
import { Skeleton } from '@/components/ui/skeleton';
import { BottomTabInset, Brand, CardShadow, MaxContentWidth, Radius, Spacing, TopTabInset } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useCountdown } from '@/utils/countdown';
import { formatTime } from '@/utils/format';
import { spotsLeft, upcoming } from '@/utils/matches';

// билети за сите идни натпревари: следниот голем, останатите како ленти
export default function TicketsScreen() {
    const { user } = useAuth();
    const theme = useTheme();
    const [matches, setMatches] = useState<Match[] | null>(null);
    const [refreshing, setRefreshing] = useState(false);

    const load = useCallback(async () => {
        if (!user) return;
        try {
            setMatches(upcoming(await getPlayerMatches(user.id)));
        } catch {
            setMatches([]);
        }
    }, [user]);

    useFocusEffect(
        useCallback(() => {
            load();
        }, [load]),
    );

    const onRefresh = useCallback(async () => {
        setRefreshing(true);
        await load();
        setRefreshing(false);
    }, [load]);

    const [next, ...later] = matches ?? [];

    return (
        <ThemedView style={styles.container}>
            <SafeAreaView style={styles.safeArea}>
                <ScrollView
                    contentContainerStyle={styles.content}
                    showsVerticalScrollIndicator={false}
                    refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={theme.tint} />}>
                    <View style={styles.header}>
                        <View>
                            <DisplayText style={styles.title}>Tickets</DisplayText>
                            <ThemedText type="small" themeColor="textSecondary">
                                {matches === null
                                    ? ' '
                                    : matches.length === 0
                                      ? 'No upcoming games'
                                      : `${matches.length} upcoming ${matches.length === 1 ? 'game' : 'games'}`}
                            </ThemedText>
                        </View>
                        <PillButton label="Season" icon="bar-chart-2" variant="outline" size="sm" onPress={() => router.push('/profile/past-matches')} />
                    </View>

                    {matches === null ? (
                        <Skeleton height={230} radius={Radius.xl} />
                    ) : !next ? (
                        <EmptyState icon="calendar" title="No tickets yet" text="Join a game and your ticket shows up here.">
                            <PillButton label="Find a game" icon="compass" size="sm" onPress={() => router.push('/matches')} />
                        </EmptyState>
                    ) : (
                        <>
                            <NextMatchTicket match={next} />
                            {later.length > 0 && (
                                <View style={styles.section}>
                                    <DisplayText style={styles.sectionTitle}>Later</DisplayText>
                                    {later.map((m) => (
                                        <TicketRow key={m.id} match={m} />
                                    ))}
                                </View>
                            )}
                        </>
                    )}
                </ScrollView>
            </SafeAreaView>
        </ThemedView>
    );
}

// мал билет: датум лево, детали десно
function TicketRow({ match }: { match: Match }) {
    const theme = useTheme();
    const countdown = useCountdown(match.dateFrom);
    const date = new Date(match.dateFrom);
    const left = spotsLeft(match);

    return (
        <Pressable
            onPress={() => router.push({ pathname: '/matches/ticket/[id]', params: { id: match.id } })}
            accessibilityRole="button"
            accessibilityLabel={`${match.sport.name} on ${date.toDateString()} at ${formatTime(match.dateFrom)}`}
            style={({ pressed }) => pressed && styles.pressed}>
            <View style={[styles.row, { backgroundColor: theme.backgroundElement }, CardShadow]}>
                <View style={styles.dateBlock}>
                    <ThemedText style={styles.month}>
                        {date.toLocaleDateString(undefined, { month: 'short' }).toUpperCase()}
                    </ThemedText>
                    <DisplayText style={styles.day}>{date.getDate()}</DisplayText>
                    <ThemedText style={styles.weekday}>
                        {date.toLocaleDateString(undefined, { weekday: 'short' }).toUpperCase()}
                    </ThemedText>
                </View>
                <View style={styles.dashes}>
                    {Array.from({ length: 9 }, (_, i) => (
                        <View key={i} style={[styles.dash, { backgroundColor: theme.border }]} />
                    ))}
                </View>
                <View style={styles.rowBody}>
                    <View style={styles.sportRow}>
                        <SportIcon sport={match.sport.name} size={14} color={theme.tint} />
                        <ThemedText style={[styles.sport, { color: theme.tint }]}>{match.sport.name.toUpperCase()}</ThemedText>
                    </View>
                    <ThemedText style={styles.time}>
                        {formatTime(match.dateFrom)} – {formatTime(match.dateTo)}
                    </ThemedText>
                    <ThemedText type="small" themeColor="textSecondary" numberOfLines={1}>
                        {match.venueName}
                    </ThemedText>
                    <View style={styles.meta}>
                        <View style={[styles.metaChip, { backgroundColor: theme.tintSoft }]}>
                            <Icon name="clock" size={12} tone="tint" />
                            <ThemedText style={[styles.metaText, { color: theme.tint }]}>in {countdown}</ThemedText>
                        </View>
                        {left > 0 && (
                            <ThemedText style={styles.spots} themeColor="textSecondary">
                                {left} {left === 1 ? 'spot' : 'spots'} left
                            </ThemedText>
                        )}
                    </View>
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
        alignItems: 'flex-end',
    },
    title: {
        fontSize: 34,
        lineHeight: 40,
    },
    section: {
        gap: Spacing.three,
    },
    sectionTitle: {
        fontSize: 22,
        lineHeight: 28,
    },
    pressed: {
        opacity: 0.88,
        transform: [{ scale: 0.99 }],
    },
    row: {
        flexDirection: 'row',
        borderRadius: Radius.lg,
        overflow: 'hidden',
    },
    dateBlock: {
        width: 84,
        backgroundColor: Brand.forest,
        alignItems: 'center',
        justifyContent: 'center',
        paddingVertical: Spacing.three,
    },
    month: {
        color: Brand.accent,
        fontSize: 12,
        lineHeight: 16,
        fontWeight: 800,
        letterSpacing: 1,
    },
    day: {
        color: Brand.onDark,
        fontSize: 32,
        lineHeight: 36,
    },
    weekday: {
        color: Brand.onDarkMuted,
        fontSize: 11,
        lineHeight: 14,
        fontWeight: 700,
        letterSpacing: 1,
    },
    dashes: {
        justifyContent: 'space-evenly',
        paddingHorizontal: Spacing.two,
    },
    dash: {
        width: 2,
        height: 6,
        borderRadius: 1,
    },
    rowBody: {
        flex: 1,
        paddingVertical: Spacing.three,
        paddingRight: Spacing.three,
        gap: 2,
    },
    sportRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 5,
    },
    sport: {
        fontSize: 11,
        lineHeight: 14,
        fontWeight: 800,
        letterSpacing: 1,
    },
    time: {
        fontSize: 17,
        lineHeight: 22,
        fontWeight: 800,
    },
    meta: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: Spacing.two,
        marginTop: Spacing.one,
    },
    metaChip: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 4,
        height: 24,
        paddingHorizontal: Spacing.two,
        borderRadius: 12,
    },
    metaText: {
        fontSize: 12,
        lineHeight: 16,
        fontWeight: 800,
        fontVariant: ['tabular-nums'],
    },
    spots: {
        fontSize: 12,
        lineHeight: 16,
        fontWeight: 700,
    },
});
