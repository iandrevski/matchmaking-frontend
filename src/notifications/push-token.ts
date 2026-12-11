import Constants, { ExecutionEnvironment } from 'expo-constants';
import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

import { registerPushToken, unregisterPushToken } from '@/api/client';
import { Brand } from '@/constants/theme';

// push работи само во вистински build (APK): не на web, не на емулатор, не во Expo Go (Android го забранува од SDK 53)
export const pushSupported =
    Platform.OS !== 'web' &&
    Device.isDevice &&
    Constants.executionEnvironment !== ExecutionEnvironment.StoreClient;

// токенот на овој телефон, за да може да се одјави при logout
let currentToken: string | null = null;

async function getExpoPushToken(): Promise<string | null> {
    if (Platform.OS === 'android') {
        // името мора да е исто како channelId што го праќа backend-от ("default")
        await Notifications.setNotificationChannelAsync('default', {
            name: 'Match updates',
            importance: Notifications.AndroidImportance.HIGH,
            vibrationPattern: [0, 200, 120, 200],
            lightColor: Brand.primary,
        });
    }

    let { granted } = await Notifications.getPermissionsAsync();
    if (!granted) {
        granted = (await Notifications.requestPermissionsAsync()).granted;
    }
    if (!granted) return null;

    // projectId го додаде `eas init` во app.json (extra.eas.projectId)
    const projectId = Constants.expoConfig?.extra?.eas?.projectId ?? Constants.easConfig?.projectId;
    if (!projectId) return null;

    const { data } = await Notifications.getExpoPushTokenAsync({ projectId });
    return data;
}

// по најава: побарај дозвола, земи токен, пријави го на backend-от
export async function registerForPush() {
    if (!pushSupported) return;
    try {
        const token = await getExpoPushToken();
        if (!token) return;
        await registerPushToken(token);
        currentToken = token;
    } catch (error) {
        // push не е критичен: апликацијата работи и без него (ѕвончето и понатаму ги покажува)
        console.warn('Push registration failed', error);
    }
}

// при одјава: овој телефон повеќе не добива push за тој корисник.
// Се вика ПРЕД да се избрише токенот за најава: барањето ги зема заглавијата веднаш, синхроно.
export function unregisterPush() {
    const token = currentToken;
    currentToken = null;
    if (!token) return;
    unregisterPushToken(token).catch(() => {
        // ако не успее, backend-от сам ќе го префрли токенот при следната најава на овој телефон
    });
}
