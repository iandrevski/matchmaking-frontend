import { useEffect, useState } from 'react';

// „21:43:05“ до 48 часа, „3d 04h“ подалеку, „Live“ кога почнал
export function formatCountdown(ms: number) {
    if (ms <= 0) return 'Live';
    const total = Math.floor(ms / 1000);
    const days = Math.floor(total / 86400);
    const hours = Math.floor((total % 86400) / 3600);
    const minutes = Math.floor((total % 3600) / 60);
    const seconds = total % 60;
    const pad = (n: number) => String(n).padStart(2, '0');
    if (days >= 2) return `${days}d ${pad(hours)}h`;
    return `${pad(days * 24 + hours)}:${pad(minutes)}:${pad(seconds)}`;
}

// се освежува секоја секунда додека е прикажан екранот
export function useCountdown(iso: string | null | undefined) {
    const [now, setNow] = useState(() => Date.now());

    useEffect(() => {
        const timer = setInterval(() => setNow(Date.now()), 1000);
        return () => clearInterval(timer);
    }, []);

    return iso ? formatCountdown(new Date(iso).getTime() - now) : null;
}
