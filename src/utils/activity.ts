import type { Match } from '@/api/types';
import { durationMinutes } from '@/utils/format';

const DAY = 86_400_000;

// понеделник 00:00 од неделата на датумот
export function startOfWeek(date: Date) {
    const d = new Date(date);
    d.setHours(0, 0, 0, 0);
    const shift = (d.getDay() + 6) % 7; // пон = 0 … нед = 6
    d.setDate(d.getDate() - shift);
    return d;
}

// последните N недели × 7 дена: колку натпревари на секој ден (најстарата недела прва)
export function activityGrid(matches: Match[], weeks = 12) {
    const firstWeek = startOfWeek(new Date());
    firstWeek.setDate(firstWeek.getDate() - (weeks - 1) * 7);
    const grid = Array.from({ length: weeks }, (_, w) => ({
        start: new Date(firstWeek.getTime() + w * 7 * DAY),
        days: [0, 0, 0, 0, 0, 0, 0],
    }));
    for (const m of matches) {
        const index = Math.floor((new Date(m.dateFrom).getTime() - firstWeek.getTime()) / DAY);
        if (index >= 0 && index < weeks * 7) grid[Math.floor(index / 7)].days[index % 7] += 1;
    }
    return grid;
}

// колку недели по ред играш (оваа недела се брои ако веќе играл, инаку се почнува од минатата)
export function weekStreak(matches: Match[]) {
    const weeks = new Set(matches.map((m) => startOfWeek(new Date(m.dateFrom)).getTime()));
    let cursor = startOfWeek(new Date());
    if (!weeks.has(cursor.getTime())) cursor = new Date(cursor.getTime() - 7 * DAY);
    let streak = 0;
    while (weeks.has(cursor.getTime())) {
        streak += 1;
        cursor = new Date(cursor.getTime() - 7 * DAY);
    }
    return streak;
}

export function hoursPlayed(matches: Match[]) {
    return Math.round(matches.reduce((sum, m) => sum + durationMinutes(m.dateFrom, m.dateTo), 0) / 60);
}

// натпревари по месец за последните N месеци (најстариот прв)
export function monthlyCounts(matches: Match[], months = 4) {
    const now = new Date();
    return Array.from({ length: months }, (_, i) => {
        const date = new Date(now.getFullYear(), now.getMonth() - (months - 1 - i), 1);
        const count = matches.filter((m) => {
            const d = new Date(m.dateFrom);
            return d.getFullYear() === date.getFullYear() && d.getMonth() === date.getMonth();
        }).length;
        return {
            label: date.toLocaleDateString(undefined, { month: 'short' }),
            count,
            current: i === months - 1,
        };
    });
}
