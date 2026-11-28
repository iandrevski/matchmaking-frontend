import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import type { Match } from '@/api/types';
import { ThemedText } from '@/components/themed-text';
import { Avatar } from '@/components/ui/avatar';
import { DisplayText } from '@/components/ui/display-text';
import { Icon } from '@/components/ui/icon';
import { CourtLines, LiveDot, Perforation } from '@/components/ui/ticket-parts';
import { Brand, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useCountdown } from '@/utils/countdown';
import { formatDayTime } from '@/utils/format';
import { spotsLeft } from '@/utils/matches';

// билет за следниот натпревар на Today: живо одбројување до почетокот
export function NextMatchTicket({ match }: { match: Match }) {
    const theme = useTheme();
    const countdown = useCountdown(match.dateFrom);
    const [day, time] = formatDayTime(match.dateFrom).split(' · ');
    const left = spotsLeft(match);
    const max = match.sport.numberOfPlayers;

    return (
        <Pressable
            onPress={() => router.push({ pathname: '/matches/ticket/[id]', params: { id: match.id } })}
            accessibilityRole="button"
            accessibilityLabel={`Next match: ${match.sport.name} ${day} at ${time}. Open ticket`}
            style={({ pressed }) => pressed && styles.pressed}>
            <View style={styles.ticket}>
                <CourtLines />
                <View style={styles.top}>
                    <View style={styles.row}>
                        <ThemedText style={styles.kicker}>NEXT UP · {match.sport.name.toUpperCase()}</ThemedText>
                        <ThemedText style={styles.code}>#M-{String(match.id).padStart(3, '0')}</ThemedText>
                    </View>
                    <View style={[styles.row, styles.bottomAligned]}>
                        <View style={styles.flex}>
                            <DisplayText style={styles.when}>
                                {day}
                                {'\n'}
                                {time}
                            </DisplayText>
                            <ThemedText style={styles.venue} numberOfLines={1}>
                                {match.venueName}
                            </ThemedText>
                        </View>
                        <View style={styles.countdownBox}>
                            <DisplayText style={styles.countdown}>{countdown}</DisplayText>
                            <View style={styles.liveRow}>
                                <LiveDot />
                                <ThemedText style={styles.until}>UNTIL KICKOFF</ThemedText>
                            </View>
                        </View>
                    </View>
                </View>

                <Perforation background={theme.background} />

                <View style={[styles.row, styles.bottom]}>
                    <View style={styles.squad}>
                        <View style={styles.avatars}>
                            {match.participants.slice(0, 4).map((p, i) => (
                                <View key={p.id} style={i > 0 && styles.overlap}>
                                    <Avatar username={p.username} size={30} ring={Brand.forest} />
                                </View>
                            ))}
                        </View>
                        <ThemedText style={styles.squadText}>
                            {match.participantsCount}/{max}
                            {left > 0 && <ThemedText style={styles.spots}> · {left} {left === 1 ? 'spot' : 'spots'} left</ThemedText>}
                        </ThemedText>
                    </View>
                    <View style={styles.arrow}>
                        <Icon name="arrow-right" size={18} color={Brand.onAccent} />
                    </View>
                </View>
            </View>
        </Pressable>
    );
}

const styles = StyleSheet.create({
    pressed: {
        opacity: 0.92,
        transform: [{ scale: 0.99 }],
    },
    ticket: {
        backgroundColor: Brand.forest,
        borderRadius: Radius.xl,
        overflow: 'hidden',
    },
    top: {
        padding: Spacing.four,
        paddingBottom: Spacing.three,
        gap: Spacing.three,
    },
    row: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        gap: Spacing.three,
    },
    bottomAligned: {
        alignItems: 'flex-end',
    },
    flex: {
        flex: 1,
    },
    kicker: {
        color: Brand.accent,
        fontSize: 12,
        lineHeight: 16,
        fontWeight: 800,
        letterSpacing: 1.4,
    },
    code: {
        color: Brand.onDarkMuted,
        fontSize: 12,
        lineHeight: 16,
        fontWeight: 700,
    },
    when: {
        color: Brand.onDark,
        fontSize: 30,
        lineHeight: 33,
    },
    venue: {
        marginTop: Spacing.one,
        color: Brand.onDarkMuted,
        fontSize: 14,
        lineHeight: 20,
        fontWeight: 600,
    },
    countdownBox: {
        alignItems: 'flex-end',
    },
    countdown: {
        color: Brand.accent,
        fontSize: 28,
        lineHeight: 32,
        fontVariant: ['tabular-nums'],
    },
    liveRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
    },
    until: {
        color: Brand.onDarkMuted,
        fontSize: 11,
        lineHeight: 14,
        fontWeight: 700,
        letterSpacing: 1.1,
    },
    bottom: {
        paddingHorizontal: Spacing.four,
        paddingTop: Spacing.two,
        paddingBottom: Spacing.three,
    },
    squad: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: Spacing.two,
        flex: 1,
    },
    avatars: {
        flexDirection: 'row',
    },
    overlap: {
        marginLeft: -9,
    },
    squadText: {
        color: Brand.onDark,
        fontSize: 14,
        lineHeight: 20,
        fontWeight: 700,
    },
    spots: {
        color: Brand.accent,
        fontSize: 14,
        lineHeight: 20,
        fontWeight: 700,
    },
    arrow: {
        width: 38,
        height: 38,
        borderRadius: 19,
        backgroundColor: Brand.accent,
        alignItems: 'center',
        justifyContent: 'center',
    },
});
