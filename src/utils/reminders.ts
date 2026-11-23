import * as Notifications from 'expo-notifications';
import { router } from 'expo-router';
import { useEffect } from 'react';
import { Platform } from 'react-native';

import type { Match } from '@/api/types';
import { formatTime } from '@/utils/format';

// локални потсетници: ги закажува самиот телефон, па работат и во Expo Go (без push сервер)
const supported = Platform.OS !== 'web';
const BEFORE_MS = 60 * 60 * 1000; // 1 час пред почетокот

if (supported) {
    Notifications.setNotificationHandler({
        handleNotification: async () => ({
            shouldShowBanner: true,
            shouldShowList: true,
            shouldPlaySound: true,
            shouldSetBadge: false,
        }),
    });
    if (Platform.OS === 'android') {
        Notifications.setNotificationChannelAsync('reminders', {
            name: 'Match reminders',
            importance: Notifications.AndroidImportance.HIGH,
        }).catch(() => {});
    }
}

export type ReminderResult = 'scheduled' | 'denied' | 'too-late' | 'unsupported';

export const remindersSupported = supported;

async function findReminder(matchId: number) {
    if (!supported) return null;
    const all = await Notifications.getAllScheduledNotificationsAsync();
    return all.find((n) => n.content.data?.matchId === matchId) ?? null;
}

export async function hasMatchReminder(matchId: number) {
    return (await findReminder(matchId)) !== null;
}

export async function cancelMatchReminder(matchId: number) {
    const existing = await findReminder(matchId);
    if (existing) await Notifications.cancelScheduledNotificationAsync(existing.identifier);
}

export async function scheduleMatchReminder(match: Match): Promise<ReminderResult> {
    if (!supported) return 'unsupported';
    const at = new Date(new Date(match.dateFrom).getTime() - BEFORE_MS);
    if (at.getTime() <= Date.now()) return 'too-late';

    let { granted } = await Notifications.getPermissionsAsync();
    if (!granted) {
        granted = (await Notifications.requestPermissionsAsync()).granted;
    }
    if (!granted) return 'denied';

    await cancelMatchReminder(match.id);
    await Notifications.scheduleNotificationAsync({
        content: {
            title: `${match.sport.name} in 1 hour`,
            body: `${formatTime(match.dateFrom)} at ${match.venueName}. Time to pack your bag!`,
            data: { matchId: match.id },
        },
        trigger: {
            type: Notifications.SchedulableTriggerInputTypes.DATE,
            date: at,
            channelId: 'reminders',
        },
    });
    return 'scheduled';
}

// „17:00“: кога ќе стигне потсетникот
export function reminderTime(match: Match) {
    return formatTime(new Date(new Date(match.dateFrom).getTime() - BEFORE_MS).toISOString());
}

// клик на потсетник → отвори го натпреварот
export function ReminderTaps() {
    useEffect(() => {
        if (!supported) return;
        const subscription = Notifications.addNotificationResponseReceivedListener((response) => {
            const matchId = response.notification.request.content.data?.matchId;
            if (typeof matchId === 'number') {
                router.push({ pathname: '/matches/[id]', params: { id: matchId } });
            }
        });
        return () => subscription.remove();
    }, []);
    return null;
}
