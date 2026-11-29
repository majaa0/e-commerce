/* =====================================================================
   TRACKLIST // STUDIO — import z linku Spotify (bez backendu)
   ---------------------------------------------------------------------
   Publiczne oEmbed Spotify (https://open.spotify.com/oembed) zwraca z CORS:
   tytuł albumu i okładkę. Artysty ani listy utworów nie udostępnia —
   te dane wymagają Spotify Web API z kluczem (serwer), więc klient
   wpisuje je ręcznie w kreatorze.
   Okładka jest pobierana jako obraz CORS, zmniejszana do JPEG (data URL),
   a z jej pikseli wyliczana jest 4-kolorowa paleta plakatu.
   ===================================================================== */

const SpotifyImport = (() => {
    const OEMBED = 'https://open.spotify.com/oembed?url=';
    const TYPES = ['album', 'track', 'playlist'];

    /**
     * Rozpoznaje link / URI Spotify.
     * Obsługuje: https://open.spotify.com/album/ID, /intl-pl/album/ID, ?si=…, spotify:album:ID
     */
    function parseUrl(input) {
        const s = String(input || '').trim();
        let m = s.match(/^spotify:(album|track|playlist):([A-Za-z0-9]{22})$/);
        if (!m) m = s.match(/^(?:https?:\/\/)?open\.spotify\.com\/(?:intl-[a-z]{2}(?:-[a-z]{2})?\/)?(?:embed\/)?(album|track|playlist)\/([A-Za-z0-9]{22})(?:[/?#].*)?$/i);
        if (!m || !TYPES.includes(m[1].toLowerCase())) return null;
        const type = m[1].toLowerCase();
        return { type, id: m[2], url: `https://open.spotify.com/${type}/${m[2]}` };
    }

    /** Miniatura 300 px → okładka 640 px (ten sam obraz w CDN Spotify, inny prefiks rozmiaru). */
    function hiResCover(url) {
        return String(url || '').replace('ab67616d00001e02', 'ab67616d0000b273');
    }

    async function fetchOEmbed(url, fetchImpl = fetch) {
        let res;
        try {
            res = await fetchImpl(OEMBED + encodeURIComponent(url));
        } catch (e) {
            // Spotify odpowiada na nieistniejące ID kodem 404 bez nagłówków CORS — przeglądarka widzi to jak błąd sieci
            throw new Error(navigator.onLine === false
                ? 'Brak połączenia z internetem.'
                : 'Nie znaleziono albumu — sprawdź, czy link jest pełny i album jest publiczny.');
        }
        if (res.status === 404 || res.status === 400) throw new Error('Spotify nie zna tego linku — sprawdź, czy album jest publiczny.');
        if (!res.ok) throw new Error(`Spotify odpowiedziało błędem (${res.status}). Spróbuj za chwilę.`);
        const data = await res.json();
        if (!data || !data.title) throw new Error('Spotify nie zwróciło danych albumu.');
        return data;
    }

    function loadImage(src) {
        return new Promise((resolve, reject) => {
            const img = new Image();
            img.crossOrigin = 'anonymous';
            img.onload = () => resolve(img);
            img.onerror = () => reject(new Error('Nie udało się pobrać okładki.'));
            img.src = src;
        });
    }

    /** Zmniejsza obraz do max `size` px i zwraca JPEG jako data URL (trwały, działa offline i w eksporcie SVG). */
    function imageToDataURL(img, size = 700) {
        const scale = Math.min(1, size / Math.max(img.naturalWidth || img.width, img.naturalHeight || img.height));
        const c = document.createElement('canvas');
        c.width = Math.max(1, Math.round((img.naturalWidth || img.width) * scale));
        c.height = Math.max(1, Math.round((img.naturalHeight || img.height) * scale));
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        return c.toDataURL('image/jpeg', 0.85);
    }

    const toHex = (r, g, b) => '#' + [r, g, b].map(v => Math.round(v).toString(16).padStart(2, '0')).join('').toUpperCase();
    const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

    /**
     * Paleta `n` dominujących, wyraźnie różnych kolorów okładki.
     * Kwantyzacja do 4096 kubełków (4 bity / kanał), sortowanie po liczności,
     * wybór kolorów oddalonych od siebie (próg maleje, jeśli okładka jest jednolita).
     */
    function extractPalette(img, n = 4) {
        const S = 64;
        const c = document.createElement('canvas');
        c.width = S; c.height = S;
        const ctx = c.getContext('2d', { willReadFrequently: true });
        ctx.drawImage(img, 0, 0, S, S);
        const px = ctx.getImageData(0, 0, S, S).data;
        const buckets = new Map();
        for (let i = 0; i < px.length; i += 4) {
            if (px[i + 3] < 128) continue;
            const key = ((px[i] >> 4) << 8) | ((px[i + 1] >> 4) << 4) | (px[i + 2] >> 4);
            const b = buckets.get(key) || { n: 0, r: 0, g: 0, b: 0 };
            b.n++; b.r += px[i]; b.g += px[i + 1]; b.b += px[i + 2];
            buckets.set(key, b);
        }
        const colors = [...buckets.values()].sort((a, b) => b.n - a.n).map(b => [b.r / b.n, b.g / b.n, b.b / b.n]);
        const picked = [];
        for (const threshold of [72, 48, 28, 12, 0]) {
            for (const col of colors) {
                if (picked.length >= n) break;
                if (picked.every(p => dist(p, col) > threshold)) picked.push(col);
            }
            if (picked.length >= n) break;
        }
        while (picked.length < n) picked.push(picked.length % 2 ? [17, 17, 19] : [234, 232, 227]);
        return picked.slice(0, n).map(c => toHex(...c));
    }

    /**
     * Pełny import: link → { title, coverDataUrl, palette, sourceUrl, type }.
     * Jeśli okładki nie da się przetworzyć (np. brak CORS), zwraca jej URL bez palety.
     */
    async function importFromLink(input, { fetchImpl = fetch } = {}) {
        const parsed = parseUrl(input);
        if (!parsed) throw new Error('To nie wygląda na link Spotify. Wklej link w stylu https://open.spotify.com/album/…');
        const meta = await fetchOEmbed(parsed.url, fetchImpl);
        const result = { type: parsed.type, sourceUrl: parsed.url, title: meta.title, coverDataUrl: null, coverUrl: meta.thumbnail_url || null, palette: null };
        if (!meta.thumbnail_url) return result;
        let img;
        try { img = await loadImage(hiResCover(meta.thumbnail_url)); } catch (e) {
            try { img = await loadImage(meta.thumbnail_url); } catch (e2) { return result; }
        }
        try {
            result.coverDataUrl = imageToDataURL(img);
            result.palette = extractPalette(img);
        } catch (e) { /* canvas „skażony” (brak CORS) — zostaje sam URL okładki */ }
        return result;
    }

    return { parseUrl, hiResCover, fetchOEmbed, extractPalette, imageToDataURL, importFromLink };
})();
