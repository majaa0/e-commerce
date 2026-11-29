/* =====================================================================
   TRACKLIST // STUDIO — generator plakatów albumowych (SVG)
   Współdzielony przez sklep (sklep.html) i panel admina (admin.html).
   ===================================================================== */

/** Presety okładek wektorowych dostępne w kreatorze i w panelu admina. */
const COVER_PRESETS = [
    { id: 'riott',    label: 'B&W Street (halftone)' },
    { id: 'latarnie', label: 'Miasto nocą' },
    { id: 'blonde',   label: 'Minimal portrait' },
    { id: 'igor',     label: 'Pastel pink' },
    { id: 'gkmc',     label: 'Van / film' },
    { id: 'astro',    label: 'Night neon' },
    { id: 'retro',    label: 'Analog retro' },
    { id: 'utopia',   label: 'Chrome / circles' }
];

function buildAlbumPosterSVG(data) {
    const {
        title,
        artist,
        releaseDate,
        length,
        tracks,
        palette,
        coverType,
        customImageUrl = null,
        explicit = true,
        graffitiTag = ''
    } = data;

    // Podział tracklisty na 2 kolumny po max 8 utworów
    const cleanTracks = tracks.slice(0, 16);
    const col1 = cleanTracks.slice(0, 8);
    const col2 = cleanTracks.slice(8, 16);

    // Dynamiczne dopasowanie wielkości czcionki tytułu
    const titleFontSize = title.length > 22 ? 15 : (title.length > 14 ? 19 : 24);

    // Różne kompozycje okładek wektorowych dla albumów
    let coverArtwork = '';
    if (customImageUrl) {
        coverArtwork = `
            <image href="${customImageUrl}" x="24" y="24" width="352" height="336" preserveAspectRatio="xMidYMid slice"/>
        `;
    } else if (coverType === 'riott') {
        // Styl RIOTT - Otsochodzi, Lohleq: B&W halftone, sylwetka w pasiastej czapce, pionowe graffiti po lewej, rozstrzelony napis RIOTT
        coverArtwork = `
            <rect x="24" y="24" width="352" height="336" fill="#dcdad5"/>
            <!-- Pionowy tag graffiti po lewej stronie -->
            <g stroke="#111113" stroke-width="3.2" fill="none" stroke-linecap="round" stroke-linejoin="round" transform="translate(38, 36)">
                <path d="M12 10 L38 22 L10 42 L42 54 L14 78 L36 92 L12 115 L44 126 L16 150 L40 165 L12 188 L42 204 L14 228 L38 248 L14 275 L35 292"/>
                <path d="M24 25 C 48 15, 48 55, 22 65 C 48 75, 45 115, 20 125"/>
                <circle cx="8" cy="18" r="3" fill="#111113"/>
            </g>
            <!-- Sylwetka w pasiastej czapce i swetrze -->
            <g transform="translate(88, 28)">
                <!-- Czapka beanie w paski -->
                <path d="M72 88 C 72 15, 198 15, 198 88 Z" fill="#232326"/>
                <path d="M78 36 Q 135 28 192 36 M74 52 Q 135 44 196 52 M72 68 Q 135 60 198 68 M72 82 Q 135 74 198 82" stroke="#dcdad5" stroke-width="5" fill="none"/>
                <!-- Sweter w paski -->
                <path d="M15 332 C 15 215, 65 185, 135 185 C 205 185, 255 215, 255 332 Z" fill="#b8b5ae"/>
                <path d="M35 220 Q 135 205 235 220 M24 248 Q 135 233 246 248 M18 276 Q 135 261 252 276 M16 304 Q 135 289 254 304" stroke="#2c2c30" stroke-width="7" fill="none"/>
                <!-- Dłonie zakrywające twarz -->
                <rect x="82" y="92" width="46" height="105" rx="18" fill="#c9c6bf" stroke="#18181b" stroke-width="2.5"/>
                <rect x="136" y="92" width="46" height="105" rx="18" fill="#c9c6bf" stroke="#18181b" stroke-width="2.5"/>
                <line x1="97" y1="95" x2="97" y2="155" stroke="#18181b" stroke-width="2"/>
                <line x1="112" y1="95" x2="112" y2="155" stroke="#18181b" stroke-width="2"/>
                <line x1="151" y1="95" x2="151" y2="155" stroke="#18181b" stroke-width="2"/>
                <line x1="166" y1="95" x2="166" y2="155" stroke="#18181b" stroke-width="2"/>
            </g>
            <!-- Charakterystyczna typografia RIOT + przesunięte T -->
            <text x="98" y="182" font-family="serif" font-weight="900" font-size="44" fill="#111113" letter-spacing="6">RIOT</text>
            <text x="315" y="218" font-family="serif" font-weight="900" font-size="44" fill="#111113">T</text>
        `;
    } else if (coverType === 'latarnie') {
        coverArtwork = `
            <rect x="24" y="24" width="352" height="336" fill="#0f172a"/>
            <circle cx="200" cy="145" r="78" fill="#f59e0b" opacity="0.18"/>
            <circle cx="200" cy="145" r="42" fill="#fbbf24" opacity="0.85"/>
            <rect x="55" y="195" width="45" height="165" fill="#1e293b"/>
            <rect x="112" y="160" width="60" height="200" fill="#090d16"/>
            <rect x="184" y="180" width="52" height="180" fill="#1e293b"/>
            <rect x="248" y="140" width="68" height="220" fill="#090d16"/>
            <line x1="24" y1="305" x2="376" y2="305" stroke="#f59e0b" stroke-width="1.5" opacity="0.6"/>
            <text x="200" y="84" text-anchor="middle" font-family="monospace" font-size="11" fill="#fde68a" letter-spacing="4">WARSZAWA NOCĄ</text>
        `;
    } else if (coverType === 'blonde') {
        coverArtwork = `
            <rect x="24" y="24" width="352" height="336" fill="#f8fafc"/>
            <rect x="92" y="64" width="216" height="256" fill="#e2e8f0"/>
            <circle cx="200" cy="155" r="44" fill="#10b981"/>
            <path d="M135 320 C 135 235, 265 235, 265 320 Z" fill="#18181b"/>
            <rect x="158" y="146" width="54" height="12" fill="#ffffff"/>
            <text x="200" y="48" text-anchor="middle" font-family="sans-serif" font-weight="700" font-size="16" fill="#18181b" letter-spacing="6">blond</text>
        `;
    } else if (coverType === 'igor') {
        coverArtwork = `
            <rect x="24" y="24" width="352" height="336" fill="#f4a6b8"/>
            <polygon points="200,72 285,325 115,325" fill="#18181b"/>
            <circle cx="200" cy="158" r="46" fill="#e4e4e7"/>
            <rect x="166" y="146" width="68" height="18" fill="#18181b"/>
            <text x="200" y="54" text-anchor="middle" font-family="sans-serif" font-weight="900" font-size="14" fill="#18181b" letter-spacing="5">IGOR // GOLF</text>
        `;
    } else if (coverType === 'gkmc') {
        coverArtwork = `
            <rect x="24" y="24" width="352" height="336" fill="#d6d3d1"/>
            <rect x="44" y="44" width="312" height="296" fill="#292524"/>
            <rect x="78" y="165" width="244" height="82" rx="14" fill="#a8a29e"/>
            <rect x="96" y="178" width="62" height="34" rx="4" fill="#1c1917"/>
            <rect x="170" y="178" width="62" height="34" rx="4" fill="#1c1917"/>
            <rect x="244" y="178" width="58" height="34" rx="4" fill="#1c1917"/>
            <circle cx="122" cy="248" r="22" fill="#0c0a09" stroke="#78716c" stroke-width="4"/>
            <circle cx="276" cy="248" r="22" fill="#0c0a09" stroke="#78716c" stroke-width="4"/>
            <text x="200" y="96" text-anchor="middle" font-family="serif" font-style="italic" font-size="18" fill="#e7e5e4">a short film by Kendrick Lamar</text>
        `;
    } else if (coverType === 'astro') {
        coverArtwork = `
            <rect x="24" y="24" width="352" height="336" fill="#140f24"/>
            <circle cx="200" cy="195" r="105" fill="#f59e0b"/>
            <circle cx="174" cy="175" r="14" fill="#140f24"/>
            <circle cx="226" cy="175" r="14" fill="#140f24"/>
            <path d="M150 228 Q 200 262 250 228" stroke="#140f24" stroke-width="10" fill="none" stroke-linecap="round"/>
            <path d="M90 120 Q 200 65 310 120" stroke="#a855f7" stroke-width="4" fill="none"/>
        `;
    } else if (coverType === 'retro') {
        coverArtwork = `
            <rect x="24" y="24" width="352" height="336" fill="#e5d7c1"/>
            <circle cx="200" cy="175" r="88" fill="#c2593f"/>
            <path d="M24 265 L125 185 L210 250 L290 175 L376 255 L376 360 L24 360 Z" fill="#2d4a43"/>
            <text x="200" y="64" text-anchor="middle" font-family="sans-serif" font-weight="700" font-size="11" fill="#2d4a43" letter-spacing="4">ANALOG EDITION</text>
        `;
    } else {
        // Utopia / Chrome / Domyślny street minimal
        coverArtwork = `
            <rect x="24" y="24" width="352" height="336" fill="#121215"/>
            <circle cx="200" cy="192" r="96" fill="none" stroke="#e4e4e7" stroke-width="2"/>
            <circle cx="200" cy="192" r="64" fill="none" stroke="#71717a" stroke-width="1.5"/>
            <circle cx="200" cy="192" r="24" fill="#10b981"/>
            <line x1="24" y1="192" x2="376" y2="192" stroke="#ffffff" stroke-width="1" opacity="0.25"/>
            <line x1="200" y1="24" x2="200" y2="360" stroke="#ffffff" stroke-width="1" opacity="0.25"/>
        `;
    }

    // Naklejka Parental Advisory
    const explicitBadge = explicit ? `
        <g transform="translate(302, 316)">
            <rect width="64" height="36" fill="#EAE8E3" stroke="#111113" stroke-width="2"/>
            <text x="32" y="11" text-anchor="middle" font-family="sans-serif" font-weight="800" font-size="7.5" fill="#111113" letter-spacing="0.5">PARENTAL</text>
            <rect x="3" y="13.5" width="58" height="12.5" fill="#111113"/>
            <text x="32" y="22.5" text-anchor="middle" font-family="sans-serif" font-weight="900" font-size="9.5" fill="#EAE8E3" letter-spacing="1">ADVISORY</text>
            <text x="32" y="33" text-anchor="middle" font-family="sans-serif" font-weight="700" font-size="6" fill="#111113">EXPLICIT CONTENT</text>
        </g>
    ` : '';

    // Generowanie wierszy tracklisty
    const col1SVG = col1.map((t, idx) => {
        const label = t.length > 27 ? t.slice(0, 26) + '...' : t;
        return `<text x="24" y="${436 + idx * 12.5}" font-family="sans-serif" font-weight="700" font-size="7.3" fill="#18181B">${escapeXML(label)}</text>`;
    }).join('');

    const col2SVG = col2.map((t, idx) => {
        const label = t.length > 27 ? t.slice(0, 26) + '...' : t;
        return `<text x="172" y="${436 + idx * 12.5}" font-family="sans-serif" font-weight="700" font-size="7.3" fill="#18181B">${escapeXML(label)}</text>`;
    }).join('');

    // Paski kodu Spotify
    const barHeights = [6, 12, 18, 9, 15, 22, 11, 8, 19, 24, 14, 9, 17, 11, 20, 13, 7, 16, 10];
    const spotifyBars = barHeights.map((h, i) => {
        const y = 396 - h / 2;
        return `<rect x="${305 + i * 3.8}" y="${y}" width="2" height="${h}" rx="1" fill="#111113"/>`;
    }).join('');

    return `
        <svg viewBox="0 0 400 565" class="w-full h-auto block select-none">
            <!-- Tło papieru archiwalnego -->
            <rect width="400" height="565" fill="#EAE8E3"/>
            
            <!-- Okładka -->
            ${coverArtwork}
            ${explicitBadge}

            <!-- Tytuł albumu i artysta (lewa strona pod okładką) -->
            <text x="24" y="392" font-family="sans-serif" font-weight="900" font-size="${titleFontSize}" fill="#111113" letter-spacing="-0.5">${escapeXML(title.toUpperCase())}</text>
            <text x="24" y="410" font-family="sans-serif" font-weight="800" font-size="11.5" fill="#18181B" letter-spacing="0.2">${escapeXML(artist.toUpperCase())}</text>

            <!-- Ikona Spotify + Fala dźwiękowa (prawa strona) -->
            <g transform="translate(282, 386)">
                <circle cx="10" cy="10" r="9.5" fill="#111113"/>
                <path d="M5.5 7.8 Q 10 6.2 14.8 8.3" stroke="#EAE8E3" stroke-width="1.5" fill="none" stroke-linecap="round"/>
                <path d="M6.3 10.6 Q 10 9.3 13.8 11" stroke="#EAE8E3" stroke-width="1.3" fill="none" stroke-linecap="round"/>
                <path d="M7.2 13.2 Q 10 12.2 12.8 13.5" stroke="#EAE8E3" stroke-width="1.2" fill="none" stroke-linecap="round"/>
            </g>
            ${spotifyBars}

            <!-- Kolumna 1 i 2 Tracklisty -->
            ${col1SVG}
            ${col2SVG}

            <!-- RELEASE DATE & LENGTH (prawa kolumna) -->
            <text x="376" y="436" text-anchor="end" font-family="sans-serif" font-weight="800" font-size="8.2" fill="#111113">RELEASE DATE</text>
            <text x="376" y="447" text-anchor="end" font-family="sans-serif" font-weight="500" font-size="7.5" fill="#3F3F46">${escapeXML(releaseDate)}</text>

            <text x="376" y="466" text-anchor="end" font-family="sans-serif" font-weight="800" font-size="8.2" fill="#111113">LENGTH</text>
            <text x="376" y="477" text-anchor="end" font-family="sans-serif" font-weight="500" font-size="7.5" fill="#3F3F46">${escapeXML(length)}</text>

            <!-- 4-kwadratowa paleta kolorów okładki w prawym dolnym rogu -->
            <rect x="292" y="528" width="17" height="13" fill="${palette[0]}"/>
            <rect x="314" y="528" width="17" height="13" fill="${palette[1]}"/>
            <rect x="336" y="528" width="17" height="13" fill="${palette[2]}"/>
            <rect x="358" y="528" width="17" height="13" fill="${palette[3]}"/>
        ${graffitiTag ? `<text transform="translate(13, 360) rotate(-90)" font-family="monospace" font-weight="700" font-size="6.5" fill="#71717A" letter-spacing="2.2">${escapeXML(String(graffitiTag).toUpperCase().slice(0, 40))}</text>` : ''}
        </svg>
    `;
}

function escapeXML(str) {
    return String(str).replace(/[<>&'"]/g, c => ({
        '<': '&lt;', '>': '&gt;', '&': '&amp;', "'": '&apos;', '"': '&quot;'
    }[c]));
}

/**
 * Zamienia pole `coverImage` z bazy na parametry generatora.
 *   'preset:riott'       -> okładka wektorowa
 *   'data:image/...' / URL -> własna grafika
 */
function resolveCover(coverImage) {
    const v = String(coverImage || '');
    if (v.startsWith('preset:')) return { coverType: v.slice(7), customImageUrl: null };
    if (v) return { coverType: 'utopia', customImageUrl: v };
    return { coverType: 'utopia', customImageUrl: null };
}

/** Rekord `products` -> SVG plakatu. */
function posterFromProduct(p) {
    return buildAlbumPosterSVG({
        title: p.title || '',
        artist: p.artist || '',
        releaseDate: p.releaseDate || '',
        length: p.duration || '',
        tracks: p.tracklist || [],
        palette: p.palette || ['#000', '#333', '#666', '#999'],
        explicit: p.explicit !== false,
        graffitiTag: p.graffitiTag || '',
        ...resolveCover(p.coverImage)
    });
}

/** Pozycja `customDesign` z zamówienia / kreatora -> SVG plakatu. */
function posterFromDesign(d) {
    return buildAlbumPosterSVG({
        title: d.title || '',
        artist: d.artist || '',
        releaseDate: d.releaseDate || '',
        length: d.duration || '',
        tracks: d.tracklist || [],
        palette: d.palette || ['#000', '#333', '#666', '#999'],
        explicit: d.explicit !== false,
        graffitiTag: d.graffitiTag || '',
        coverType: d.coverType || 'riott',
        customImageUrl: d.customImageUrl || null
    });
}

/** Klasy CSS oprawy (podgląd na żywo). */
const FRAME_STYLES = {
    none:  { frameClass: 'p-0 bg-transparent', swatch: 'border-dashed border-zinc-400 bg-transparent' },
    black: { frameClass: 'p-2 sm:p-2.5 bg-zinc-950 border border-zinc-800', swatch: 'bg-zinc-950 border-zinc-600' },
    white: { frameClass: 'p-2 sm:p-2.5 bg-white border border-zinc-200', swatch: 'bg-white border-zinc-300' }
};
