import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Linking, ScrollView, StyleSheet, Switch, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { getMatch, getVenue } from '@/api/client';
import type { Match, Venue } from '@/api/types';
import { useAuth } from '@/auth/auth-context';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Card } from '@/components/ui/card';
import { DisplayText } from '@/components/ui/display-text';
import { IconBadge, SportIcon } from '@/components/ui/icon';
import { PillButton } from '@/components/ui/pill-button';
import { ScreenHeader } from '@/components/ui/screen-header';
import { ScreenSkeleton } from '@/components/ui/skeleton';
import { CourtLines, Perforation, TicketCode } from '@/components/ui/ticket-parts';
import { BottomTabInset, Brand, MaxContentWidth, Radius, Spacing, TopTabInset } from '@/constants/theme';
import { useToast } from '@/feedback/toast-context';
import { useTheme } from '@/hooks/use-theme';
import { useCountdown } from '@/utils/countdown';
import { formatTime } from '@/utils/format';
import { haptic } from '@/utils/haptics';
import {
    cancelMatchReminder,
    hasMatchReminder,
    reminderTime,
    remindersSupported,
    scheduleMatchReminder,
} from '@/utils/reminders';

export default function TicketScreen() {
    const { id } = useLocalSearchParams<{ id: string }>();
    const matchId = Number(id);
    const { user } = useAuth();
    const theme = useTheme();
    const toast = useToast();
    const [match, setMatch] = useState<Match | null>(null);
    const [venue, setVenue] = useState<Venue | null>(null);
    const [reminder, setReminder] = useState(false);
    const countdown = useCountdown(match?.dateFrom);

    useEffect(() => {
        getMatch(matchId)
            .then((m) => {
                setMatch(m);
                getVenue(m.venueId).then(setVenue).catch(() => {});
            })
            .catch(() => {});
        hasMatchReminder(matchId).then(setReminder).catch(() => {});
    }, [matchId]);

    if (!match) {
        return <ScreenSkeleton />;
    }

    const start = new Date(match.dateFrom);
    const arriveBy = formatTime(new Date(start.getTime() - 15 * 60_000).toISOString());
    const bigDate = start
        .toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' })
        .replace(',', '')
        .toUpperCase();
    const isParticipant = user ? match.participantIds.includes(user.id) : false;
    const hasLocation = venue?.latitude != null && venue?.longitude != null;

    async function toggleReminder(on: boolean) {
        if (!match) return;
        haptic.tap();
        if (!on) {
            await cancelMatchReminder(match.id);
            setReminder(false);
            toast({ message: 'Reminder off', tone: 'info' });
            return;
        }
        const result = await scheduleMatchReminder(match);
        if (result === 'scheduled') {
            setReminder(true);
            toast(`We'll remind you at ${reminderTime(match)}`);
        } else if (result === 'denied') {
            toast({ message: 'Allow notifications in Settings to get reminders', tone: 'error' });
        } else if (result === 'too-late') {
            toast({ message: 'The match starts in less than an hour', tone: 'info' });
        }
    }

    return (
        <ThemedView style={styles.container}>
            <SafeAreaView style={styles.safeArea}>
                <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
                    <ScreenHeader title="Your ticket" fallback="/" />

                    <View style={[styles.ticket, { backgroundColor: theme.backgroundElement }]}>
                        <View style={styles.ticketTop}>
                            <CourtLines />
                            <View style={styles.rowBetween}>
                                <DisplayText style={styles.brand}>sportify</DisplayText>
                                <ThemedText style={styles.admit}>ADMIT ONE</ThemedText>
                            </View>
                            <View style={styles.sportRow}>
                                <SportIcon sport={match.sport.name} size={15} color={Brand.onDarkMuted} />
                                <ThemedText style={styles.sport}>{match.sport.name.toUpperCase()}</ThemedText>
                            </View>
                            <DisplayText style={styles.date}>{bigDate}</DisplayText>
                            <View style={styles.timeRow}>
                                <DisplayText style={styles.time}>{formatTime(match.dateFrom)}</DisplayText>
                                <ThemedText style={styles.until}>
                                    until {formatTime(match.dateTo)} · starts in {countdown}
                                </ThemedText>
                            </View>
                        </View>

                        <View style={{ backgroundColor: Brand.forest }}>
                            <Perforation background={theme.background} />
                        </View>

                        <View style={styles.ticketBottom}>
                            <View style={styles.fields}>
                                <Field label="VENUE" value={match.venueName} wide />
                                <Field label="ARRIVE BY" value={arriveBy} />
                                <Field label="SQUAD" value={`${match.participantsCount} / ${match.sport.numberOfPlayers}`} />
                                <Field label="ORGANIZER" value={match.organizerUsername ?? '—'} />
                                <Field label="CODE" value={`M-${String(match.id).padStart(3, '0')}`} />
                            </View>
                            <TicketCode seed={match.id} />
                        </View>
                    </View>

                    {!isParticipant && (
                        <ThemedText type="small" themeColor="textSecondary" style={styles.center}>
                            You haven&apos;t joined this match yet.
                        </ThemedText>
                    )}

                    <Card style={styles.reminder}>
                        <IconBadge name="bell" size={40} />
                        <View style={styles.flex}>
                            <ThemedText type="smallBold">Remind me 1 hour before</ThemedText>
                            <ThemedText type="small" themeColor="textSecondary">
                                {!remindersSupported
                                    ? 'Available in the phone app'
                                    : reminder
                                      ? `We'll ping you at ${reminderTime(match)}`
                                      : 'Off'}
                            </ThemedText>
                        </View>
                        <Switch
                            value={reminder}
                            onValueChange={toggleReminder}
                            disabled={!remindersSupported}
                            trackColor={{ false: theme.backgroundSelected, true: Brand.primary }}
                            thumbColor="#ffffff"
                            accessibilityLabel="Remind me 1 hour before"
                        />
                    </Card>

                    <View style={styles.actions}>
                        {hasLocation && (
                            <PillButton
                                label="Directions"
                                icon="navigation"
                                variant="outline"
                                style={styles.flex}
                                onPress={() =>
                                    Linking.openURL(
                                        `https://www.google.com/maps/search/?api=1&query=${venue?.latitude},${venue?.longitude}`,
                                    )
                                }
                            />
                        )}
                        {isParticipant ? (
                            <PillButton
                                label="Lobby chat"
                                icon="message-circle"
                                variant="accent"
                                style={styles.flex}
                                onPress={() => router.push({ pathname: '/matches/chat/[id]', params: { id: match.id } })}
                            />
                        ) : (
                            <PillButton
                                label="Match details"
                                variant="accent"
                                style={styles.flex}
                                onPress={() => router.push({ pathname: '/matches/[id]', params: { id: match.id } })}
                            />
                        )}
                    </View>
                </ScrollView>
            </SafeAreaView>
        </ThemedView>
    );
}

function Field({ label, value, wide }: { label: string; value: string; wide?: boolean }) {
    return (
        <View style={[styles.field, wide && styles.fieldWide]}>
            <ThemedText style={styles.fieldLabel} themeColor="textSecondary">
                {label}
            </ThemedText>
            <ThemedText style={styles.fieldValue} numberOfLines={1}>
                {value}
            </ThemedText>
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
    flex: {
        flex: 1,
    },
    center: {
        textAlign: 'center',
    },
    ticket: {
        borderRadius: 28,
        overflow: 'hidden',
        boxShadow: '0px 18px 40px rgba(16,38,27,0.14)',
    },
    ticketTop: {
        backgroundColor: Brand.forest,
        padding: Spacing.four,
        gap: Spacing.one,
    },
    rowBetween: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: Spacing.three,
    },
    brand: {
        color: Brand.onDark,
        fontSize: 20,
        lineHeight: 26,
    },
    admit: {
        color: Brand.accent,
        fontSize: 12,
        lineHeight: 16,
        fontWeight: 800,
        letterSpacing: 1.2,
    },
    sportRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
    },
    sport: {
        color: Brand.onDarkMuted,
        fontSize: 12,
        lineHeight: 16,
        fontWeight: 800,
        letterSpacing: 1.4,
    },
    date: {
        color: Brand.onDark,
        fontSize: 42,
        lineHeight: 46,
    },
    timeRow: {
        flexDirection: 'row',
        alignItems: 'baseline',
        flexWrap: 'wrap',
        gap: Spacing.two,
    },
    time: {
        color: Brand.accent,
        fontSize: 30,
        lineHeight: 36,
    },
    until: {
        color: Brand.onDarkMuted,
        fontSize: 14,
        lineHeight: 20,
        fontWeight: 600,
    },
    ticketBottom: {
        flexDirection: 'row',
        alignItems: 'flex-end',
        gap: Spacing.three,
        padding: Spacing.four,
        paddingTop: Spacing.two,
    },
    fields: {
        flex: 1,
        flexDirection: 'row',
        flexWrap: 'wrap',
        rowGap: Spacing.three,
    },
    field: {
        width: '50%',
        gap: 2,
    },
    fieldWide: {
        width: '100%',
    },
    fieldLabel: {
        fontSize: 11,
        lineHeight: 14,
        fontWeight: 800,
        letterSpacing: 1,
    },
    fieldValue: {
        fontSize: 16,
        lineHeight: 22,
        fontWeight: 800,
    },
    reminder: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: Spacing.three,
    },
    actions: {
        flexDirection: 'row',
        gap: Spacing.two,
    },
});
