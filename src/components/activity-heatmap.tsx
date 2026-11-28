import { StyleSheet, View } from 'react-native';

import type { Match } from '@/api/types';
import { ThemedText } from '@/components/themed-text';
import { Brand, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { activityGrid } from '@/utils/activity';

// мапа на активноста: секое квадратче е еден ден, колоната е една недела
export function ActivityHeatmap({ matches, weeks = 12 }: { matches: Match[]; weeks?: number }) {
    const theme = useTheme();
    const grid = activityGrid(matches, weeks);
    const shades = [theme.backgroundSelected, '#9BC9AE', Brand.primary];
    const total = grid.reduce((sum, w) => sum + w.days.reduce((a, b) => a + b, 0), 0);

    // име на месец под колоната каде што почнува нов месец
    const labels = grid.map((w, i) => {
        const month = w.start.toLocaleDateString(undefined, { month: 'short' });
        const previous = i > 0 ? grid[i - 1].start.toLocaleDateString(undefined, { month: 'short' }) : null;
        return month !== previous ? month : '';
    });

    return (
        <View accessible accessibilityLabel={`${total} matches in the last ${weeks} weeks`} style={styles.wrap}>
            <View style={styles.grid}>
                {grid.map((week) => (
                    <View key={week.start.toISOString()} style={styles.column}>
                        {week.days.map((count, d) => (
                            <View key={d} style={[styles.cell, { backgroundColor: shades[Math.min(count, 2)] }]} />
                        ))}
                    </View>
                ))}
            </View>
            <View style={styles.grid}>
                {labels.map((label, i) => (
                    <ThemedText key={i} style={styles.label} themeColor="textSecondary" numberOfLines={1}>
                        {label}
                    </ThemedText>
                ))}
            </View>
        </View>
    );
}

const styles = StyleSheet.create({
    wrap: {
        gap: Spacing.one,
    },
    grid: {
        flexDirection: 'row',
        gap: 4,
    },
    column: {
        flex: 1,
        gap: 4,
    },
    cell: {
        height: 16,
        borderRadius: 4,
    },
    label: {
        flex: 1,
        fontSize: 11,
        lineHeight: 14,
        fontWeight: 700,
        overflow: 'visible',
    },
});
