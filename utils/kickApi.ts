const TIMEOUT_MS = 9000;

const fetchJsonOnce = async (url: string): Promise<any> => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
    try {
        const res = await fetch(url, { headers: { 'Accept': 'application/json' }, signal: controller.signal });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const text = await res.text();
        try {
            return JSON.parse(text);
        } catch {
            throw new Error('Invalid JSON');
        }
    } finally {
        clearTimeout(timer);
    }
};

/**
 * سلسلة محاولات واحدة تخدم كل الاستضافات:
 * 1) بروكسي الموقع (/api/kick) — Vercel Edge وخادم التطوير المحلي.
 * 2) مباشر من المتصفح — كيك يفتح CORS، وتعمل على GitHub Pages بلا خادم.
 * 3) وكلاء CORS عامين (corsfix ثم allorigins ثم codetabs) —
 *    botrix.live و api.creators.sa يمنعون المتصفح مباشرة.
 * ترجع null في النهاية بأمان لو فشل كل شي.
 */
export async function kickFetch(endpoint: string, cacheBust = true): Promise<any> {
    const attempts: Array<() => Promise<any>> = [
        () => fetchJsonOnce(`/api/kick?endpoint=${encodeURIComponent(endpoint)}`),
        () => fetchJsonOnce(endpoint),
        () => fetchJsonOnce(`https://proxy.corsfix.com/?${endpoint}`),
        () => fetchJsonOnce(`https://api.allorigins.win/raw?url=${encodeURIComponent(endpoint)}`),
        () => fetchJsonOnce(`https://api.codetabs.com/v1/proxy?quest=${encodeURIComponent(endpoint)}`),
    ];

    for (const attempt of attempts) {
        try {
            return await attempt();
        } catch {
            // المحاولة التالية
        }
    }
    console.error(`[kickFetch] All attempts failed for ${endpoint}`);
    return null;
}