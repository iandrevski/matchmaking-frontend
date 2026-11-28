import type { Match } from '@/api/types';

// натпревари што уште не почнале и не се откажани, најблиските први
export function upcoming(matches: Match[], limit?: number) {
    const now = Date.now();
    const result = matches
        .filter((m) => new Date(m.dateFrom).getTime() > now && m.status !== 'CANCELLED')
        .sort((a, b) => new Date(a.dateFrom).getTime() - new Date(b.dateFrom).getTime());
    return limit ? result.slice(0, limit) : result;
}
// одиграни натпревари, најновите први
export function past(matches: Match[]) {
    const now = Date.now();
    return matches
        .filter((m) => m.status !== 'CANCELLED' && new Date(m.dateTo).getTime() < now)
        .sort((a, b) => new Date(b.dateFrom).getTime() - new Date(a.dateFrom).getTime());
}

export type TimeWindow = 'now' | 'tonight' | 'weekend';

// Now = следните 3 часа, Tonight = до полноќ, Weekend = најблиската сабота и недела
export function inWindow(match: Match, when: TimeWindow) {
    const start = new Date(match.dateFrom).getTime();
    const now = Date.now();
    if (start <= now) return false;
    if (when === 'now') return start - now <= 3 * 3600_000;
    if (when === 'tonight') {
        const midnight = new Date();
        midnight.setHours(24, 0, 0, 0);
        return start < midnight.getTime();
    }
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const day = today.getDay(); // 0 = недела, 6 = сабота
    const from = new Date(today);
    if (day !== 6 && day !== 0) from.setDate(today.getDate() + (6 - day));
    const to = new Date(from);
    to.setDate(from.getDate() + (from.getDay() === 6 ? 2 : 1));
    return start >= from.getTime() && start < to.getTime();
}

export function spotsLeft(match: Match) {
    return Math.max(match.sport.numberOfPlayers - match.participantsCount, 0);
}

export function fillRatio(match: Match) {
    return Math.min(match.participantsCount / match.sport.numberOfPlayers, 1);
}
