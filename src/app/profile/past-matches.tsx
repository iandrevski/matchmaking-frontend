import { router, useFocusEffect } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { getPlayerMatches } from '@/api/client';
import type { Match } from '@/api/types';
import { useAuth } from '@/auth/auth-context';
import { Chip } from '@/components/chip';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Card } from '@/components/ui/card';
import { DisplayText } from '@/components/ui/display-text';
import { EmptyState } from '@/components/ui/empty-state';
import { Icon, SportIcon } from '@/components/ui/icon';
import { ScreenHeader } from '@/components/ui/screen-header';
import { ListSkeleton } from '@/components/ui/skeleton';
import { BottomTabInset, Brand, MaxContentWidth, Radius, Spacing, TopTabInset } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { hoursPlayed, monthlyCounts } from '@/utils/activity';
import { durationMinutes, formatDayTime } from '@/utils/format';
import { past } from '@/utils/matches';

const SPORT_COLORS: Record<string, string> = {
    football: Brand.primary,
    basketball: '#C4632B',
    tennis: '#6B7F12',
    volleyball: '#3478F6',
};

function monthOf(match: Match) {
    return new Date(match.dateFrom).toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
}

// сезона: графикон по месеци + временска линија на одиграните натпревари
export default function SeasonScreen() {
    const { user } = useAuth();
    const theme = useTheme();
    const [matches, setMatches] = useState<Match[] | null>(null);
    const [sport, setSport] = useState<string | null>(null);

    useFocusEffect(
        useCallback(() => {
            if (!user) return;
            getPlayerMatches(user.id)
                .then((all) => setMatches(past(all)))
                .catch(() => setMatches([]));
        }, [user]),
    );

    const list = matches ?? [];
    const sports = useMemo(() => [...new Set(list.map((m) => m.sport.name))], [list]);
    const visible = useMemo(() => list.filter((m) => sport === null || m.sport.name === sport), [list, sport]);
    const months = useMemo(() => monthlyCounts(list), [list]);
    const maxMonth = Math.max(1, ...months.map((m) => m.count));
    const best = months.reduce((a, b) => (b.count > a.count ? b : a), months[0]);

    return (
        <ThemedView style={styles.container}>
            <SafeAreaView style={styles.safeArea}>
                <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
                    <ScreenHeader
                        title={`Season ${new Date().getFullYear()}`}
                        subtitle={matches ? `${list.length} matches · ${hoursPlayed(list)} h played` : undefined}
                        fallback="/profile"
                    />

                    {matches === null ? (
                        <ListSkeleton rows={4} />
                    ) : list.length === 0 ? (
                        <EmptyState icon="activity" title="Your season starts with one game" text="Finished matches show up here." />
                    ) : (
                        <>
                            <Card variant="dark" style={styles.chart}>
                                <View style={styles.rowBetween}>
                                    <ThemedText style={styles.kicker}>MATCHES PER MONTH</ThemedText>
                                    {best && best.count > 0 && <ThemedText style={styles.best}>Best: {best.label}</ThemedText>}
                                </View>
                                <View
                                    style={styles.bars}
                                    accessible
                                    accessibilityLabel={months.map((m) => `${m.label} ${m.count}`).join(', ')}>
                                    {months.map((m) => (
                                        <View key={m.label} style={styles.barColumn}>
                                            <ThemedText style={styles.barValue}>{m.count}</ThemedText>
                                            <View
                                                style={[
                                                    styles.bar,
                                                    { height: 8 + (m.count / maxMonth) * 80 },
                                                    m === best && m.count > 0 ? styles.barBest : null,
                                                    m.current ? styles.barCurrent : null,
                                                ]}
                                            />
                                            <ThemedText style={styles.barLabel}>{m.label}</ThemedText>
                                        </View>
                                    ))}
                                </View>
                            </Card>

                            {sports.length > 1 && (
                                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
                                    <Chip label="All" selected={sport === null} onPress={() => setSport(null)} />
                                    {sports.map((name) => (
                                        <Chip
                                            key={name}
                                            label={name}
                                            selected={sport === name}
                                            onPress={() => setSport(name)}
                                            renderIcon={(color) => <SportIcon sport={name} size={16} color={color} />}
                                        />
                                    ))}
                                </ScrollView>
                            )}

                            <View>
                                {visible.map((m, i) => {
                                    const newMonth = i === 0 || monthOf(visible[i - 1]) !== monthOf(m);
                                    const color = SPORT_COLORS[m.sport.name.toLowerCase()] ?? Brand.primary;
                                    const last = i === visible.length - 1;
                                    return (
                                        <View key={m.id}>
                                            {newMonth && (
                                                <ThemedText style={styles.month} themeColor="textSecondary">
                                                    {monthOf(m).toUpperCase()}
                                                </ThemedText>
                                            )}
                                            <View style={styles.item}>
                                                <View style={styles.rail}>
                                                    <View style={[styles.node, { backgroundColor: color }]}>
                                                        <SportIcon sport={m.sport.name} size={20} color="#ffffff" />
                                                    </View>
                                                    {!last && <View style={[styles.line, { backgroundColor: theme.border }]} />}
                                                </View>
                                                <Pressable
                                                    onPress={() => router.push({ pathname: '/matches/[id]', params: { id: m.id } })}
                                                    accessibilityRole="button"
                                                    style={({ pressed }) => [styles.flex, pressed && styles.pressed]}>
                                                    <Card style={styles.body}>
                                                        <View style={styles.flex}>
                                                            <ThemedText style={styles.date} themeColor="textSecondary">
                                                                {formatDayTime(m.dateFrom).toUpperCase()}
                                                            </ThemedText>
                                                            <ThemedText style={styles.titleText} numberOfLines={1}>
                                                                {m.sport.name} · {m.venueName}
                                                            </ThemedText>
                                                            <ThemedText type="small" themeColor="textSecondary">
                                                                {m.participantsCount} {m.participantsCount === 1 ? 'player' : 'players'} ·{' '}
                                                                {durationMinutes(m.dateFrom, m.dateTo)} min
                                                            </ThemedText>
                                                        </View>
                                                        <Icon name="chevron-right" size={18} tone="textSecondary" />
                                                    </Card>
                                                </Pressable>
                                            </View>
                                        </View>
                                    );
                                })}
                            </View>
                        </>
                    )}
                </ScrollView>
            </SafeAreaView>
        </ThemedView>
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
    flex: {
        flex: 1,
    },
    pressed: {
        opacity: 0.85,
    },
    rowBetween: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
    },
    chart: {
        gap: Spacing.three,
    },
    kicker: {
        color: Brand.accent,
        fontSize: 12,
        lineHeight: 16,
        fontWeight: 800,
        letterSpacing: 1.3,
    },
    best: {
        color: Brand.onDarkMuted,
        fontSize: 13,
        lineHeight: 18,
        fontWeight: 700,
    },
    bars: {
        flexDirection: 'row',
        alignItems: 'flex-end',
        gap: Spacing.three,
    },
    barColumn: {
        flex: 1,
        alignItems: 'center',
        gap: 6,
    },
    barValue: {
        color: Brand.onDark,
        fontSize: 13,
        lineHeight: 16,
        fontWeight: 800,
    },
    bar: {
        alignSelf: 'stretch',
        borderRadius: 10,
        backgroundColor: 'rgba(255,255,255,0.22)',
    },
    barBest: {
        backgroundColor: Brand.accent,
    },
    barCurrent: {
        borderWidth: 2,
        borderStyle: 'dashed',
        borderColor: 'rgba(211,243,107,0.6)',
    },
    barLabel: {
        color: Brand.onDarkMuted,
        fontSize: 12,
        lineHeight: 16,
        fontWeight: 700,
    },
    chips: {
        gap: Spacing.two,
    },
    month: {
        fontSize: 12,
        lineHeight: 16,
        fontWeight: 800,
        letterSpacing: 0.8,
        marginBottom: Spacing.two,
        marginLeft: 56,
    },
    item: {
        flexDirection: 'row',
        gap: Spacing.three,
    },
    rail: {
        width: 40,
        alignItems: 'center',
    },
    node: {
        width: 40,
        height: 40,
        borderRadius: 14,
        alignItems: 'center',
        justifyContent: 'center',
    },
    line: {
        flex: 1,
        width: 2,
        marginVertical: 4,
    },
    body: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: Spacing.two,
        marginBottom: Spacing.three,
        borderRadius: Radius.md,
    },
    date: {
        fontSize: 11,
        lineHeight: 14,
        fontWeight: 800,
        letterSpacing: 0.6,
    },
    titleText: {
        fontSize: 16,
        lineHeight: 22,
        fontWeight: 800,
    },
});
