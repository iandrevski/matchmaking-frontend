import * as Notifications from 'expo-notifications';
import { router } from 'expo-router';
import { useEffect, useRef } from 'react';

import { markNotificationRead } from '@/api/client';
import { useNotifications } from '@/notifications/notifications-context';
import { registerForPush } from '@/notifications/push-token';

// известување додека апликацијата е отворена: сепак покажи банер и пушти звук
Notifications.setNotificationHandler({
    handleNotification: async () => ({
        shouldShowBanner: true,
        shouldShowList: true,
        shouldPlaySound: true,
        shouldSetBadge: false,
    }),
});

type PushData = {
    type?: unknown;
    matchId?: unknown;
    notificationId?: unknown;
};

// пораките водат во чатот, сè друго (и локалните потсетници) во деталите на натпреварот
function openFromNotification(data: PushData) {
    const matchId = Number(data.matchId);
    if (!Number.isFinite(matchId) || matchId <= 0) return;

    if (data.type === 'NEW_MESSAGE') {
        router.push({ pathname: '/matches/chat/[id]', params: { id: matchId } });
    } else {
        router.push({ pathname: '/matches/[id]', params: { id: matchId } });
    }
}

// за најавен корисник (не на web): го пријавува телефонот за push и ги отвора тапнатите известувања
export function PushNotifications({ userId }: { userId: number }) {
    const { refreshUnread } = useNotifications();
    const lastResponse = Notifications.useLastNotificationResponse();
    const handled = useRef<string | null>(null);

    // при секоја најава (и ако се смени корисникот на истиот телефон)
    useEffect(() => {
        registerForPush();
    }, [userId]);

    // стигнал push додека апликацијата е отворена → освежи го бројот на ѕвончето
    useEffect(() => {
        const subscription = Notifications.addNotificationReceivedListener(() => {
            refreshUnread();
        });
        return () => subscription.remove();
    }, [refreshUnread]);

    // тап на известување: работи и кога апликацијата била целосно исклучена
    useEffect(() => {
        if (!lastResponse || lastResponse.actionIdentifier !== Notifications.DEFAULT_ACTION_IDENTIFIER) return;

        const { identifier, content } = lastResponse.notification.request;
        if (handled.current === identifier) return;
        handled.current = identifier;
        // да не се отвори пак истото по следната најава
        Notifications.clearLastNotificationResponse();

        const data = (content.data ?? {}) as PushData;
        const notificationId = Number(data.notificationId);
        if (Number.isFinite(notificationId) && notificationId > 0) {
            markNotificationRead(notificationId).catch(() => {}).finally(refreshUnread);
        }
        openFromNotification(data);
    }, [lastResponse, refreshUnread]);

    return null;
}
