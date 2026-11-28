import { router, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, Share, StyleSheet, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { getMyProfile, getPlayerMatches, getPlayerReviewSummary, updateMyProfile } from '@/api/client';
import type { Match, Player, PlayerReviewSummary } from '@/api/types';
import { useAuth } from '@/auth/auth-context';
import { ActivityHeatmap } from '@/components/activity-heatmap';
import { PlayerCard } from '@/components/player-card';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Card } from '@/components/ui/card';
import { DisplayText } from '@/components/ui/display-text';
import { ListGroup, ListRow } from '@/components/ui/list-group';
import { PillButton } from '@/components/ui/pill-button';
import { ScreenSkeleton } from '@/components/ui/skeleton';
import { BottomTabInset, Brand, FontFamily, MaxContentWidth, Radius, Spacing, TopTabInset } from '@/constants/theme';
import { useFavorites } from '@/favorites/favorites-context';
import { useToast } from '@/feedback/toast-context';
import { useTheme } from '@/hooks/use-theme';
import { hoursPlayed, weekStreak } from '@/utils/activity';
import { haptic } from '@/utils/haptics';
import { past } from '@/utils/matches';
import { REVIEW_TAG_LABELS } from '@/utils/review-tags';

// "" → null, "180,5" → 180.5, невалиден текст → NaN
function toNumber(text: string) {
    const value = text.trim().replace(',', '.');
    return value === '' ? null : Number(value);
}

function toText(value: number | null) {
    return value === null ? '' : String(value);
}

export default function ProfileScreen() {
    const { user, logout } = useAuth();
    const favorites = useFavorites();
    const theme = useTheme();
    const toast = useToast();

    const [profile, setProfile] = useState<Player | null>(null);
    const [pastMatches, setPastMatches] = useState<Match[]>([]);
    const [summary, setSummary] = useState<PlayerReviewSummary | null>(null);
    const [editing, setEditing] = useState(false);
    const [age, setAge] = useState('');
    const [height, setHeight] = useState('');
    const [weight, setWeight] = useState('');
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState<string | null>(null);

    function fillForm(player: Player) {
        setAge(toText(player.age));
        setHeight(toText(player.height));
        setWeight(toText(player.weight));
    }

    useEffect(() => {
        getMyProfile()
            .then((player) => {
                setProfile(player);
                fillForm(player);
            })
            .catch((e) => setError(e instanceof Error ? e.message : 'Something went wrong'))
            .finally(() => setLoading(false));
    }, []);

    // натпреварите и оценките се освежуваат секогаш кога ќе се вратиш на табот
    useFocusEffect(
        useCallback(() => {
            if (!user) return;
            getPlayerMatches(user.id)
                .then((matches) => setPastMatches(past(matches)))
                .catch(() => {});
            getPlayerReviewSummary(user.id)
                .then(setSummary)
                .catch(() => {});
        }, [user]),
    );

    const sports = useMemo(() => {
        // спортови подредени по тоа колку често ги игра
        const counts = new Map<string, number>();
        pastMatches.forEach((m) => counts.set(m.sport.name, (counts.get(m.sport.name) ?? 0) + 1));
        return [...counts.entries()].sort((a, b) => b[1] - a[1]).map(([name]) => name);
    }, [pastMatches]);
    const streak = useMemo(() => weekStreak(pastMatches), [pastMatches]);
    const hours = useMemo(() => hoursPlayed(pastMatches), [pastMatches]);
    const venues = useMemo(() => new Set(pastMatches.map((m) => m.venueId)).size, [pastMatches]);

    function cancelEdit() {
        if (profile) fillForm(profile);
        setError(null);
        setEditing(false);
    }

    async function onSave() {
        if (!profile) return;
        const values = { age: toNumber(age), height: toNumber(height), weight: toNumber(weight) };
        if (Object.values(values).some((v) => v !== null && (Number.isNaN(v) || v <= 0))) {
            setError('Age, height and weight must be positive numbers');
            return;
        }

        setSaving(true);
        setError(null);
        try {
            // PUT ги заменува сите полиња, затоа домашната локација се праќа непроменета
            const updated = await updateMyProfile({
                ...values,
                homeLat: profile.homeLat,
                homeLong: profile.homeLong,
            });
            setProfile(updated);
            setEditing(false);
            haptic.success();
            toast('Profile updated');
        } catch (e) {
            setError(e instanceof Error ? e.message : 'Something went wrong');
        } finally {
            setSaving(false);
        }
    }

    async function shareCard() {
        if (!user) return;
        const rating = summary?.averageStars;
        const parts = [
            `${user.username} on Sportify`,
            rating != null ? `${rating.toFixed(1)} teammate rating` : null,
            `${pastMatches.length} matches`,
            streak > 0 ? `${streak}-week streak` : null,
        ].filter(Boolean);
        try {
            await Share.share({ message: `${parts.join(' · ')}. Come play with me!` });
        } catch {
            // корисникот го затворил менито
        }
    }

    if (loading || !user) {
        return <ScreenSkeleton />;
    }

    const topTags = summary?.tags.slice(0, 2).map((t) => REVIEW_TAG_LABELS[t.tag]) ?? [];
    const inputStyle = [styles.input, { color: theme.text, backgroundColor: theme.background, borderColor: theme.border }];

    return (
        <ThemedView style={styles.container}>
            <SafeAreaView style={styles.safeArea}>
                <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
                    <View style={styles.header}>
                        <DisplayText style={styles.title}>Me</DisplayText>
                        <PillButton label="Share card" icon="share" variant="outline" size="sm" onPress={shareCard} />
                    </View>

                    <PlayerCard
                        username={user.username}
                        rating={summary?.averageStars ?? null}
                        sports={sports}
                        streak={streak}
                        tags={summary?.tags ?? []}
                    />

                    <View style={styles.stats}>
                        <Stat label="Matches" value={pastMatches.length} />
                        <Stat label="Hours" value={hours} />
                        <Stat label="Venues" value={venues} />
                    </View>

                    <Pressable
                        onPress={() => router.push('/profile/past-matches')}
                        accessibilityRole="button"
                        accessibilityLabel="Open your season"
                        style={({ pressed }) => pressed && styles.pressed}>
                        <Card style={styles.season}>
                            <View style={styles.rowBetween}>
                                <DisplayText style={styles.cardTitle}>Your season</DisplayText>
                                <ThemedText type="smallBold" themeColor="tint">
                                    See all ›
                                </ThemedText>
                            </View>
                            <ActivityHeatmap matches={pastMatches} />
                        </Card>
                    </Pressable>

                    {/* лични податоци: преглед, а уредување на клик */}
                    <Card style={styles.details}>
                        <View style={styles.rowBetween}>
                            <ThemedText style={styles.detailsTitle}>Your details</ThemedText>
                            {!editing && (
                                <Pressable onPress={() => setEditing(true)} hitSlop={8}>
                                    <ThemedText type="smallBold" themeColor="tint">
                                        Edit
                                    </ThemedText>
                                </Pressable>
                            )}
                        </View>

                        {editing ? (
                            <>
                                <Field label="Age" value={age} onChange={setAge} style={inputStyle} keyboard="number-pad" />
                                <Field label="Height (cm)" value={height} onChange={setHeight} style={inputStyle} />
                                <Field label="Weight (kg)" value={weight} onChange={setWeight} style={inputStyle} />
                                {error && (
                                    <ThemedText type="small" style={styles.error}>
                                        {error}
                                    </ThemedText>
                                )}
                                <View style={styles.editActions}>
                                    <PillButton label="Cancel" variant="outline" onPress={cancelEdit} style={styles.flex} />
                                    <PillButton label="Save" loading={saving} onPress={onSave} style={styles.flex} />
                                </View>
                            </>
                        ) : (
                            <View style={styles.tiles}>
                                <Tile label="Age" value={profile?.age ? `${profile.age}` : '—'} />
                                <Tile label="Height" value={profile?.height ? `${profile.height} cm` : '—'} />
                                <Tile label="Weight" value={profile?.weight ? `${profile.weight} kg` : '—'} />
                            </View>
                        )}
                    </Card>

                    <ListGroup label="Activity">
                        <ListRow
                            icon="bar-chart-2"
                            title="Season"
                            subtitle={`${pastMatches.length} matches · ${hours} h played`}
                            onPress={() => router.push('/profile/past-matches')}
                        />
                        <ListRow
                            icon="bookmark"
                            title="Saved matches"
                            value={favorites.matches.length}
                            onPress={() => router.push('/profile/saved-matches')}
                        />
                        <ListRow
                            icon="heart"
                            title="Favorite venues"
                            value={favorites.venues.length}
                            onPress={() => router.push('/profile/favorite-venues')}
                        />
                        <ListRow
                            icon="star"
                            title="What teammates say"
                            subtitle={topTags.length > 0 ? topTags.join(' · ') : 'No reviews yet'}
                            onPress={() => router.push({ pathname: '/matches/player/[id]', params: { id: user.id } })}
                        />
                    </ListGroup>

                    <ListGroup label="Account">
                        <ListRow icon="log-out" title="Log out" danger onPress={logout} />
                    </ListGroup>
                </ScrollView>
            </SafeAreaView>
        </ThemedView>
    );
}

function Stat({ label, value }: { label: string; value: number }) {
    return (
        <Card style={styles.stat}>
            <ThemedText style={styles.statLabel} themeColor="textSecondary">
                {label}
            </ThemedText>
            <DisplayText style={styles.statValue}>{value}</DisplayText>
        </Card>
    );
}

function Tile({ label, value }: { label: string; value: string }) {
    const theme = useTheme();
    return (
        <View style={[styles.tile, { backgroundColor: theme.background }]}>
            <ThemedText style={styles.tileLabel} themeColor="textSecondary">
                {label}
            </ThemedText>
            <ThemedText style={styles.tileValue}>{value}</ThemedText>
        </View>
    );
}

type FieldProps = {
    label: string;
    value: string;
    onChange: (text: string) => void;
    style: object[];
    keyboard?: 'number-pad' | 'decimal-pad';
};

function Field({ label, value, onChange, style, keyboard = 'decimal-pad' }: FieldProps) {
    const theme = useTheme();
    return (
        <View style={styles.field}>
            <ThemedText type="smallBold">{label}</ThemedText>
            <TextInput
                style={style}
                value={value}
                onChangeText={onChange}
                keyboardType={keyboard}
                placeholder="—"
                placeholderTextColor={theme.textSecondary}
                accessibilityLabel={label}
            />
        </View>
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
    title: {
        fontSize: 34,
        lineHeight: 40,
    },
    flex: {
        flex: 1,
    },
    pressed: {
        opacity: 0.9,
    },
    stats: {
        flexDirection: 'row',
        gap: Spacing.two,
    },
    stat: {
        flex: 1,
        gap: 2,
    },
    statLabel: {
        fontSize: 12,
        lineHeight: 16,
        fontWeight: 700,
    },
    statValue: {
        fontSize: 26,
        lineHeight: 32,
    },
    season: {
        gap: Spacing.three,
    },
    rowBetween: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
    },
    cardTitle: {
        fontSize: 20,
        lineHeight: 26,
    },
    details: {
        gap: Spacing.three,
    },
    detailsTitle: {
        fontSize: 17,
        lineHeight: 24,
        fontWeight: 800,
    },
    tiles: {
        flexDirection: 'row',
        gap: Spacing.two,
    },
    tile: {
        flex: 1,
        padding: Spacing.three,
        borderRadius: Radius.md,
        gap: 2,
    },
    tileLabel: {
        fontSize: 12,
        lineHeight: 16,
        fontWeight: 600,
    },
    tileValue: {
        fontSize: 18,
        lineHeight: 24,
        fontWeight: 800,
    },
    field: {
        gap: Spacing.one,
    },
    input: {
        height: 50,
        paddingHorizontal: Spacing.three,
        borderRadius: Radius.md,
        borderWidth: 1.5,
        fontSize: 16,
        fontFamily: FontFamily.medium,
    },
    editActions: {
        flexDirection: 'row',
        gap: Spacing.two,
    },
    error: {
        color: Brand.danger,
    },
});
