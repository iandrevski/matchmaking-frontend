import { StyleSheet, View } from 'react-native';

import type { ReviewTag } from '@/api/types';
import { ThemedText } from '@/components/themed-text';
import { Avatar } from '@/components/ui/avatar';
import { DisplayText } from '@/components/ui/display-text';
import { Icon } from '@/components/ui/icon';
import { CourtLines } from '@/components/ui/ticket-parts';
import { Brand, Spacing } from '@/constants/theme';

const ATTRIBUTES: { tag: ReviewTag; label: string }[] = [
    { tag: 'GOOD_TEAMMATE', label: 'TEAM PLAYER' },
    { tag: 'ON_TIME', label: 'ON TIME' },
    { tag: 'SKILLED', label: 'SKILLED' },
    { tag: 'FAIR_PLAY', label: 'FAIR PLAY' },
];

type Props = {
    username: string;
    rating: number | null;
    sports: string[];
    streak: number;
    tags: { tag: ReviewTag; count: number }[];
};

// колекционерска картичка на играч: оценка и особини од соиграчите, streak
export function PlayerCard({ username, rating, sports, streak, tags }: Props) {
    const count = (tag: ReviewTag) => tags.find((t) => t.tag === tag)?.count ?? 0;

    return (
        <View style={styles.card} accessible accessibilityLabel={`Player card for ${username}`}>
            <CourtLines />
            <View style={styles.top}>
                <View>
                    <DisplayText style={styles.rating}>{rating === null ? 'NEW' : rating.toFixed(1)}</DisplayText>
                    <ThemedText style={styles.small}>{rating === null ? 'NO RATINGS YET' : 'TEAMMATE RATING'}</ThemedText>
                </View>
                <ThemedText style={[styles.small, styles.sports]}>
                    {sports.length > 0 ? sports.slice(0, 3).join('\n').toUpperCase() : 'ANY SPORT'}
                </ThemedText>
            </View>

            <View style={styles.center}>
                <Avatar username={username} size={96} ring={Brand.accent} />
                <DisplayText style={styles.name} numberOfLines={1}>
                    {username}
                </DisplayText>
                <View style={styles.streak}>
                    <Icon name="zap" size={13} color={Brand.accent} />
                    <ThemedText style={styles.streakText}>
                        {streak > 0 ? `${streak}-week streak` : 'Play this week to start a streak'}
                    </ThemedText>
                </View>
            </View>

            <View style={styles.attributes}>
                {ATTRIBUTES.map((a) => (
                    <View key={a.tag} style={styles.attribute}>
                        <DisplayText style={styles.attrValue}>{count(a.tag)}</DisplayText>
                        <ThemedText style={styles.small}>{a.label}</ThemedText>
                    </View>
                ))}
            </View>
            <ThemedText style={styles.footnote}>Numbers show how many teammates gave you each tag.</ThemedText>
        </View>
    );
}

const styles = StyleSheet.create({
    card: {
        backgroundColor: Brand.forest,
        borderRadius: 30,
        padding: Spacing.four,
        overflow: 'hidden',
        borderWidth: 2,
        borderColor: 'rgba(211,243,107,0.35)',
        boxShadow: '0px 18px 40px rgba(15,53,38,0.3)',
    },
    top: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'flex-start',
    },
    rating: {
        color: Brand.accent,
        fontSize: 52,
        lineHeight: 54,
    },
    small: {
        color: Brand.onDarkMuted,
        fontSize: 11,
        lineHeight: 15,
        fontWeight: 800,
        letterSpacing: 1.2,
    },
    sports: {
        textAlign: 'right',
        lineHeight: 18,
    },
    center: {
        alignItems: 'center',
        gap: Spacing.two,
        marginTop: Spacing.two,
        marginBottom: Spacing.four,
    },
    name: {
        color: Brand.onDark,
        fontSize: 30,
        lineHeight: 36,
    },
    streak: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        height: 26,
        paddingHorizontal: Spacing.three,
        borderRadius: 13,
        backgroundColor: 'rgba(211,243,107,0.16)',
    },
    streakText: {
        color: Brand.accent,
        fontSize: 12,
        lineHeight: 16,
        fontWeight: 800,
    },
    attributes: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        rowGap: Spacing.three,
        paddingTop: Spacing.three,
        borderTopWidth: 1,
        borderTopColor: Brand.onDarkFaint,
    },
    attribute: {
        width: '50%',
        flexDirection: 'row',
        alignItems: 'baseline',
        gap: Spacing.two,
    },
    attrValue: {
        color: Brand.accent,
        fontSize: 24,
        lineHeight: 28,
        minWidth: 28,
    },
    footnote: {
        marginTop: Spacing.three,
        color: 'rgba(255,255,255,0.55)',
        fontSize: 12,
        lineHeight: 16,
    },
});
