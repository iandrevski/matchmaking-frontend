import type { ConfigContext, ExpoConfig } from 'expo/config';

// app.json е главната конфигурација; овде се додава само google-services.json за Firebase (push на Android).
// На EAS build фајлот доаѓа од тајната променлива GOOGLE_SERVICES_JSON (repo-то е јавно, фајлот не е во git),
// а локално се користи ./google-services.json.
export default ({ config }: ConfigContext): ExpoConfig =>
    ({
        ...config,
        android: {
            ...config.android,
            googleServicesFile: process.env.GOOGLE_SERVICES_JSON ?? './google-services.json',
        },
    }) as ExpoConfig;
