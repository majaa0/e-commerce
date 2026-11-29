/* Testy importu z linku Spotify (js/spotify.js) — bez sieci: fetch i okładka są podstawiane. */

const ALBUM_ID = '3mH6qwIy9crq0I9YQbOuDf';
const QUADRANTS = ['#E11D48', '#2563EB', '#16A34A', '#FACC15'];

/** Okładka testowa: 4 jednolite ćwiartki w znanych kolorach (data URL PNG). */
function quadrantCover(colors = QUADRANTS, size = 120) {
    const c = document.createElement('canvas');
    c.width = c.height = size;
    const ctx = c.getContext('2d');
    const h = size / 2;
    [[0, 0], [h, 0], [0, h], [h, h]].forEach(([x, y], i) => { ctx.fillStyle = colors[i]; ctx.fillRect(x, y, h, h); });
    return c.toDataURL('image/png');
}
const loadImg = (src) => new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = src; });
const fakeFetch = (body, status = 200) => async () => ({ ok: status >= 200 && status < 300, status, json: async () => body });

describe('Spotify: rozpoznawanie linków', () => {
    it('akceptuje link albumu, wersję intl-pl, parametr ?si= i URI spotify:', () => {
        const canonical = `https://open.spotify.com/album/${ALBUM_ID}`;
        [
            canonical,
            `https://open.spotify.com/intl-pl/album/${ALBUM_ID}?si=Ab12Cd34`,
            `open.spotify.com/album/${ALBUM_ID}/`,
            `https://open.spotify.com/embed/album/${ALBUM_ID}?utm_source=oembed`,
            `  spotify:album:${ALBUM_ID}  `
        ].forEach(u => {
            const r = SpotifyImport.parseUrl(u);
            assert.ok(r, `nie rozpoznano: ${u}`);
            assert.equal(r.type, 'album');
            assert.equal(r.url, canonical, u);
        });
    });

    it('akceptuje utwory i playlisty', () => {
        assert.equal(SpotifyImport.parseUrl('https://open.spotify.com/track/4cOdK2wGLETKBW3PvgPWqT').type, 'track');
        assert.equal(SpotifyImport.parseUrl('spotify:playlist:37i9dQZF1DXcBWIGoYBM5M').type, 'playlist');
    });

    it('odrzuca inne serwisy, profile artystów i niepełne ID', () => {
        ['', 'https://www.youtube.com/watch?v=abc', `https://open.spotify.com/artist/${ALBUM_ID}`,
            'https://open.spotify.com/album/123', `https://evil.example/open.spotify.com/album/${ALBUM_ID}`]
            .forEach(u => assert.equal(SpotifyImport.parseUrl(u), null, u));
    });

    it('podmienia miniaturę 300 px na okładkę 640 px', () => {
        assert.equal(SpotifyImport.hiResCover('https://i.scdn.co/image/ab67616d00001e02c5649add07ed3720be9d5526'),
            'https://i.scdn.co/image/ab67616d0000b273c5649add07ed3720be9d5526');
        assert.equal(SpotifyImport.hiResCover('data:image/png;base64,AAA'), 'data:image/png;base64,AAA');
    });
});

describe('Spotify: paleta z okładki', () => {
    it('wyciąga 4 kolory dominujące z okładki', async () => {
        const pal = SpotifyImport.extractPalette(await loadImg(quadrantCover()));
        assert.equal(pal.length, 4);
        assert.deepEqual([...pal].sort(), [...QUADRANTS].sort());
    });

    it('dla jednolitej okładki zwraca 4 poprawne kolory HEX', async () => {
        const pal = SpotifyImport.extractPalette(await loadImg(quadrantCover(['#222222', '#222222', '#222222', '#222222'])));
        assert.equal(pal.length, 4);
        pal.forEach(c => assert.match(c, /^#[0-9A-F]{6}$/));
        assert.equal(pal[0], '#222222');
    });

    it('pomija kolory zbyt podobne do siebie', async () => {
        const pal = SpotifyImport.extractPalette(await loadImg(quadrantCover(['#FF0000', '#FA0505', '#0000FF', '#00FF00'])));
        assert.ok(!(pal.includes('#FF0000') && pal.includes('#FA0505')), `prawie identyczne czerwienie: ${pal}`);
    });
});

describe('Spotify: pobieranie danych (oEmbed)', () => {
    it('import zwraca tytuł, okładkę jako JPEG, paletę i kanoniczny link', async () => {
        const r = await SpotifyImport.importFromLink(`https://open.spotify.com/intl-pl/album/${ALBUM_ID}?si=x`, {
            fetchImpl: fakeFetch({ title: 'Blonde', thumbnail_url: quadrantCover() })
        });
        assert.equal(r.title, 'Blonde');
        assert.equal(r.type, 'album');
        assert.equal(r.sourceUrl, `https://open.spotify.com/album/${ALBUM_ID}`);
        assert.match(r.coverDataUrl, /^data:image\/jpeg;base64,/);
        assert.equal(r.palette.length, 4);
    });

    it('wysyła do oEmbed zakodowany, kanoniczny link', async () => {
        let called = '';
        await SpotifyImport.importFromLink(`spotify:album:${ALBUM_ID}`, {
            fetchImpl: async (u) => { called = u; return { ok: true, status: 200, json: async () => ({ title: 'X' }) }; }
        });
        assert.equal(called, 'https://open.spotify.com/oembed?url=' + encodeURIComponent(`https://open.spotify.com/album/${ALBUM_ID}`));
    });

    it('bez miniatury zwraca sam tytuł', async () => {
        const r = await SpotifyImport.importFromLink(`spotify:album:${ALBUM_ID}`, { fetchImpl: fakeFetch({ title: 'Bez okładki' }) });
        assert.equal(r.title, 'Bez okładki');
        assert.equal(r.coverDataUrl, null);
        assert.equal(r.palette, null);
    });

    it('czytelne błędy: zły link, brak albumu, błąd serwera, pusta odpowiedź', async () => {
        const fails = async (input, fetchImpl, re) => {
            try { await SpotifyImport.importFromLink(input, { fetchImpl }); } catch (e) { assert.match(e.message, re); return; }
            throw new Error(`oczekiwano błędu dla ${input}`);
        };
        await fails('https://example.com', fakeFetch({}), /nie wygląda na link Spotify/);
        await fails(`spotify:album:${ALBUM_ID}`, async () => { throw new TypeError('Failed to fetch'); }, /Nie znaleziono albumu/);
        await fails(`spotify:album:${ALBUM_ID}`, fakeFetch({}, 404), /nie zna tego linku/);
        await fails(`spotify:album:${ALBUM_ID}`, fakeFetch({}, 503), /\(503\)/);
        await fails(`spotify:album:${ALBUM_ID}`, fakeFetch({}), /nie zwróciło danych/);
    });
});

describe('E2E: import ze Spotify w kreatorze', () => {
    beforeEach(() => { DB.reset(); localStorage.removeItem('trk_cart_v2'); localStorage.removeItem('trk_session'); });

    async function importInShop(w, response) {
        w.fetch = fakeFetch(response);   // brak ruchu do Spotify w testach
        const d = w.document;
        d.getElementById('spotify-url').value = `https://open.spotify.com/album/${ALBUM_ID}?si=abc`;
        d.getElementById('spotify-form').dispatchEvent(new w.Event('submit', { cancelable: true }));
        await waitFor(() => !d.getElementById('spotify-btn').disabled && /Zaimportowano|Nie|błęd/.test(d.getElementById('spotify-status').textContent), 4000, 'zakończenie importu');
    }

    it('formularz uzupełnia tytuł, okładkę i paletę; czyści przykładową tracklistę', async () => {
        const w = await loadPage('../sklep.html');
        const d = w.document;
        await importInShop(w, { title: 'Test Album', thumbnail_url: quadrantCover() });
        const cs = w.eval('customState');
        assert.match(d.getElementById('spotify-status').textContent, /Zaimportowano „Test Album”/);
        assert.equal(d.getElementById('custom-title').value, 'TEST ALBUM');
        assert.match(cs.customImageUrl, /^data:image\/jpeg/);
        assert.equal(cs.spotifyUrl, `https://open.spotify.com/album/${ALBUM_ID}`);
        assert.deepEqual(['custom-c1', 'custom-c2', 'custom-c3', 'custom-c4'].map(id => d.getElementById(id).value.toUpperCase()).sort(), [...QUADRANTS].sort());
        assert.equal(d.getElementById('custom-tracks').value, '');
        assert.equal(cs.tracklist.length, 0);
        assert.ok(d.querySelector('#custom-poster-canvas image'), 'okładka w podglądzie SVG');
    });

    it('nie nadpisuje tracklisty wpisanej wcześniej przez klienta', async () => {
        const w = await loadPage('../sklep.html');
        const d = w.document;
        const tracks = d.getElementById('custom-tracks');
        tracks.value = '01. MÓJ UTWÓR';
        tracks.dispatchEvent(new w.Event('input'));
        await importInShop(w, { title: 'Inny', thumbnail_url: quadrantCover() });
        assert.equal(tracks.value, '01. MÓJ UTWÓR');
    });

    it('błędny link pokazuje komunikat i nie zmienia projektu', async () => {
        const w = await loadPage('../sklep.html');
        const d = w.document;
        d.getElementById('spotify-url').value = 'https://example.com/album';
        d.getElementById('spotify-form').dispatchEvent(new w.Event('submit', { cancelable: true }));
        await waitFor(() => /nie wygląda na link Spotify/.test(d.getElementById('spotify-status').textContent), 2000, 'komunikat błędu');
        assert.equal(w.eval('customState').title, 'MŁODY WILK');
        assert.equal(w.eval('customState').customImageUrl, null);
    });

    it('zamówienie zapisuje okładkę i źródło Spotify; admin widzi „import ze Spotify”', async () => {
        const w = await loadPage('../sklep.html');
        const d = w.document;
        await importInShop(w, { title: 'Test Album', thumbnail_url: quadrantCover() });
        typeInto(d.getElementById('custom-artist'), 'TEST ARTIST');
        typeInto(d.getElementById('custom-tracks'), '01. A\n02. B');
        w.addCustomPosterToCart();
        await fillCheckout(w);
        d.getElementById('submit-order-btn').click();
        DB.reload();
        const o = DB.all('orders').slice(-1)[0];
        const cd = o.items[0].customDesign;
        assert.equal(cd.spotifyUrl, `https://open.spotify.com/album/${ALBUM_ID}`);
        assert.match(cd.customImageUrl, /^data:image\/jpeg/);
        assert.equal(cd.artist, 'TEST ARTIST');

        const a = await loadPage('../admin.html#zamowienia');
        a.openOrder(o.id);
        const body = text(a.document.getElementById('drawer-body'));
        assert.match(body, /import ze Spotify/);
        assert.ok(a.document.querySelector(`#drawer-body a[href="https://open.spotify.com/album/${ALBUM_ID}"]`), 'link do źródła');
    });

    it('wybór presetu po imporcie usuwa powiązanie ze Spotify', async () => {
        const w = await loadPage('../sklep.html');
        await importInShop(w, { title: 'Test Album', thumbnail_url: quadrantCover() });
        w.setCustomPreset('neon');
        assert.equal(w.eval('customState').spotifyUrl, null);
        assert.equal(w.eval('customState').customImageUrl, null);
    });
});
