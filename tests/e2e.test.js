/* Testy E2E: sklep.html i admin.html ładowane w ukrytym iframe (ten sam origin, wspólny localStorage). */

const resetAll = () => {
    DB.reset();
    localStorage.removeItem('trk_cart_v2');
    localStorage.removeItem('trk_session');
};
const typeInto = (el, value, ev = 'input') => { el.value = value; el.dispatchEvent(new Event(ev, { bubbles: true })); };
const text = (el) => (el ? (el.innerText || el.textContent).replace(/\s+/g, ' ').trim() : '');
const noSpace = (s) => String(s).replace(/\s/g, '');

async function fillCheckout(w, { email = 'e2e.klient@example.pl', paczkomatId = 'KRA01M', code = '' } = {}) {
    const d = w.document;
    w.showCheckoutView();
    typeInto(d.getElementById('co-first'), 'Ewa');
    typeInto(d.getElementById('co-last'), 'Testowa');
    typeInto(d.getElementById('co-email'), email, 'change');
    typeInto(d.getElementById('co-phone'), '600 700 800');
    typeInto(d.getElementById('paczkomat-input'), paczkomatId);
    if (code) { d.getElementById('promo-code-input').value = code; w.applyPromoCode(); }
}

describe('E2E: sklep — katalog i oprawa', () => {
    beforeEach(resetAll);

    it('katalog pokazuje 8 aktywnych plakatów; domyślnie zaznaczony „Bez ramy”', async () => {
        const w = await loadPage('../sklep.html');
        const cards = w.document.querySelectorAll('#products-grid article');
        assert.equal(cards.length, 8);
        cards.forEach(c => assert.match(text(c.querySelector('[role=radio][aria-checked=true]')), /Bez ramy/));
        assert.match(text(cards[0]), /Dodaj do koszyka • 159 zł/, 'RIOTT 50×70 bez ramy = 129 + 30');
    });

    it('plakat ukryty w panelu (isActive=false) nie pojawia się w sklepie', async () => {
        DB.upsertProduct({ id: 4, isActive: false });
        const w = await loadPage('../sklep.html');
        const grid = text(w.document.getElementById('products-grid'));
        assert.equal(w.document.querySelectorAll('#products-grid article').length, 7);
        assert.notMatch(grid, /IGOR/);
    });

    it('wybór czarnej ramy na karcie pokazuje dopłatę i rozbicie ceny', async () => {
        const w = await loadPage('../sklep.html');
        const card = () => w.document.querySelector('#products-grid article');
        const black = [...card().querySelectorAll('[role=radio]')].find(b => /Czarna/.test(b.textContent));
        assert.match(text(black), /\+59 zł/);
        black.click();
        assert.match(text(card()), /plakat 50×70 159 zł \+ rama 59 zł/);
        assert.match(text(card()), /Dodaj do koszyka • 218 zł/);
    });

    it('filtr kategorii i wyszukiwarka zawężają katalog', async () => {
        const w = await loadPage('../sklep.html');
        const d = w.document;
        [...d.querySelectorAll('#category-filters button')].find(b => /Polski Rap/.test(b.textContent)).click();
        assert.equal(d.querySelectorAll('#products-grid article').length, 2);
        w.setCategory('all');
        typeInto(d.getElementById('search-input'), 'travis');
        assert.equal(d.querySelectorAll('#products-grid article').length, 2);
        typeInto(d.getElementById('search-input'), 'nie-ma-takiego-albumu');
        assert.ok(!d.getElementById('empty-search-state').classList.contains('hidden'), 'komunikat braku wyników');
    });

    it('Quick View: lista opraw z cenami i rozbicie ceny', async () => {
        const w = await loadPage('../sklep.html');
        w.openQuickView(5);
        w.selectQvOption('size', '70x100');
        w.eval('selectQvFrame')('white');
        const bd = text(w.document.getElementById('qv-breakdown'));
        assert.match(bd, /Plakat 70×100 cm 209 zł/);
        assert.match(bd, /\+ Biała rama \(dodatek\) \+89 zł/);
        assert.match(bd, /Razem \/ szt\. 298 zł/);
        assert.equal(text(w.document.getElementById('qv-price')), '298 zł');
    });

    it('tytuł z kodem HTML jest escapowany w katalogu (XSS)', async () => {
        DB.upsertProduct({ id: 1, title: '<img src=x onerror="window.__xss=1">' });
        const w = await loadPage('../sklep.html');
        await sleep(100);
        assert.equal(w.document.querySelectorAll('#products-grid img').length, 0);
        assert.equal(w.__xss, undefined);
    });
});

describe('E2E: sklep — koszyk i checkout', () => {
    beforeEach(resetAll);

    it('koszyk rozbija sumę na plakaty i ramy oraz zapisuje się w localStorage', async () => {
        const w = await loadPage('../sklep.html');
        w.addToCart(1, '50x70', 'black', 2);
        const d = w.document;
        assert.equal(text(d.getElementById('cart-posters')), '318 zł');
        assert.equal(text(d.getElementById('cart-frames')), '118 zł');
        assert.equal(text(d.getElementById('cart-total')), '436 zł', 'powyżej 250 zł dostawa gratis');
        assert.equal(text(d.getElementById('cart-shipping')), 'GRATIS');
        assert.equal(JSON.parse(localStorage.getItem('trk_cart_v2')).length, 1);
    });

    it('koszyk przelicza ceny po zmianie cennika w panelu (synchronizacja kart)', async () => {
        const w = await loadPage('../sklep.html');
        w.addToCart(1, '30x40', 'black');
        assert.equal(text(w.document.getElementById('cart-frames')), '39 zł');
        const frames = JSON.parse(JSON.stringify(DB.settings.frames));
        frames.black = { ...frames.black, mode: 'fixed', fixed: 25 };
        DB.updateSettings({ frames });   // zapis w tej karcie → zdarzenie storage w iframe
        await waitFor(() => text(w.document.getElementById('cart-frames')) === '25 zł', 3000, 'odświeżenie ceny ramy w sklepie');
    });

    it('walidacja: błędny kod paczkomatu blokuje zamówienie', async () => {
        const w = await loadPage('../sklep.html');
        w.addToCart(2, '30x40', 'none');
        await fillCheckout(w, { paczkomatId: 'zły kod' });
        w.document.getElementById('submit-order-btn').click();
        assert.match(text(w.document.getElementById('co-error')), /Paczkomatu/);
        DB.reload();
        assert.equal(DB.all('orders').length, 12, 'zamówienie nie mogło powstać');
    });

    it('checkout tworzy klienta i zamówienie, pokazuje potwierdzenie z rozbiciem', async () => {
        const w = await loadPage('../sklep.html');
        w.addToCart(1, '50x70', 'black');
        w.addToCart(7, '30x40', 'none');
        w.openCart();   // potwierdzenie renderuje się w szufladzie koszyka
        await fillCheckout(w, { code: 'drop15' });
        assert.match(text(w.document.getElementById('promo-msg')), /DROP15 aktywny/);
        w.document.getElementById('submit-order-btn').click();
        const d = w.document;
        await waitFor(() => !d.getElementById('order-success-view').classList.contains('hidden'), 3000, 'ekran potwierdzenia');

        DB.reload();
        const o = DB.all('orders').slice(-1)[0];
        const c = DB.get('customers', o.customerId);
        assert.equal(text(d.getElementById('order-number')), `#${o.orderNumber}`);
        assert.equal(o.orderNumber, `TRK-${YEAR}-0043`);
        assert.equal(c.email, 'e2e.klient@example.pl');
        assert.equal(c.firstName, 'Ewa');
        assert.equal(o.items.length, 2);
        assert.equal(o.items[0].frameOption, 'black');
        assert.equal(o.items[0].frameAddonPrice, 59);
        assert.equal(o.items[1].frameAddonPrice, 0);
        assert.equal(o.discountCode, 'DROP15');
        assert.equal(o.subtotal, 218 + 119);
        assert.equal(o.discountAmount, Math.round(337 * 0.15));
        assert.equal(o.paymentStatus, 'Opłacone', 'BLIK = płatność online (demo)');
        assert.equal(o.shippingAddress.paczkomatId, 'KRA01M');
        const summary = text(d.getElementById('order-summary'));
        assert.match(summary, /plakat 159 zł \+ czarna rama 59 zł/);
        assert.match(summary, /Dopłaty za ramy 59 zł/);
        assert.match(summary, new RegExp(`RAZEM ${o.totalAmount} zł`));
        assert.equal(w.eval('cart').length, 0, 'koszyk wyczyszczony');
        assert.equal(JSON.parse(localStorage.getItem('trk_session')), c.id, 'klient zalogowany po zamówieniu');
    });

    it('przelew tradycyjny zostawia płatność „Oczekuje”', async () => {
        const w = await loadPage('../sklep.html');
        w.addToCart(3, '30x40', 'none');
        await fillCheckout(w);
        w.document.querySelector('input[name=payment_method][value=transfer]').checked = true;
        w.document.getElementById('submit-order-btn').click();
        DB.reload();
        assert.equal(DB.all('orders').slice(-1)[0].paymentStatus, 'Oczekuje');
    });

    it('kurier: wymaga poprawnego kodu pocztowego i zapisuje adres', async () => {
        const w = await loadPage('../sklep.html');
        const d = w.document;
        w.addToCart(3, '30x40', 'none');
        await fillCheckout(w);
        w.setShippingMethod('kurier');
        typeInto(d.getElementById('kurier-street'), 'ul. Testowa 5');
        typeInto(d.getElementById('kurier-city'), 'Łódź');
        typeInto(d.getElementById('kurier-zip'), '90123');
        d.getElementById('submit-order-btn').click();
        assert.match(text(d.getElementById('co-error')), /00-000/);
        typeInto(d.getElementById('kurier-zip'), '90-123');
        d.getElementById('submit-order-btn').click();
        DB.reload();
        const o = DB.all('orders').slice(-1)[0];
        assert.equal(o.shippingMethod, 'kurier');
        assert.equal(o.shippingCost, 19);
        assert.equal(o.shippingAddress.city, 'Łódź');
    });

    it('kreator: własny plakat trafia do zamówienia jako pozycja customDesign', async () => {
        const w = await loadPage('../sklep.html');
        const d = w.document;
        typeInto(d.getElementById('custom-title'), 'MOJA EPKA');
        typeInto(d.getElementById('custom-tracks'), '01. JEDEN\n02. DWA\n03. TRZY');
        w.setCustomOption('size', '70x100');
        w.eval('setCustomFrame')('white');
        assert.equal(text(d.getElementById('custom-total-price')), `${149 + 70 + 89} zł`);
        assert.match(text(d.getElementById('custom-poster-canvas')), /MOJA EPKA/);
        w.addCustomPosterToCart();
        await fillCheckout(w);
        d.getElementById('submit-order-btn').click();
        DB.reload();
        const i = DB.all('orders').slice(-1)[0].items[0];
        assert.equal(i.productId, null);
        assert.equal(i.customDesign.title, 'MOJA EPKA');
        assert.deepEqual(i.customDesign.tracklist, ['01. JEDEN', '02. DWA', '03. TRZY']);
        assert.equal(i.frameOption, 'white');
        assert.equal(i.size, '70x100');
    });
});

describe('E2E: sklep — konto klienta i śledzenie', () => {
    beforeEach(resetAll);

    it('logowanie demo: nieznany e-mail odrzucony, znany loguje', async () => {
        const w = await loadPage('../sklep.html');
        assert.equal(w.login('nikt@example.pl', false, true), false);
        assert.equal(w.login('anna.kowalska@example.pl', false, true), true);
        assert.equal(text(w.document.getElementById('account-btn-label')), 'Anna');
    });

    it('zalogowanemu klientowi checkout uzupełnia się automatycznie', async () => {
        localStorage.setItem('trk_session', JSON.stringify('cus_0001'));
        const w = await loadPage('../sklep.html');
        w.addToCart(1, '30x40', 'none');
        w.showCheckoutView();
        const d = w.document;
        assert.equal(d.getElementById('co-email').value, 'anna.kowalska@example.pl');
        assert.equal(d.getElementById('co-first').value, 'Anna');
        assert.equal(d.getElementById('paczkomat-input').value, 'GDA01M');
        assert.match(text(d.getElementById('checkout-account-banner')), /Zalogowano jako Anna Kowalska/);
        assert.ok(!d.getElementById('co-saved-addresses').classList.contains('hidden'), 'zapisane paczkomaty widoczne');
    });

    it('„Moje zamówienia” pokazuje historię, status i list przewozowy', async () => {
        localStorage.setItem('trk_session', JSON.stringify('cus_0001'));
        const w = await loadPage('../sklep.html');
        w.openAccount('orders');
        const body = w.document.getElementById('account-body');
        assert.equal(body.querySelectorAll('article').length, DB.all('orders').filter(o => o.customerId === 'cus_0001').length);
        assert.match(text(body), /Dostarczone/);
        assert.match(text(body), /List przewozowy: INP-6200/);
    });

    it('zakładka adresów: dodanie paczkomatu zapisuje go na koncie', async () => {
        localStorage.setItem('trk_session', JSON.stringify('cus_0004'));
        const w = await loadPage('../sklep.html');
        w.openAccount('addresses');
        const d = w.document;
        const n = DB.get('customers', 'cus_0004').addresses.length;
        d.getElementById('na-p').value = 'WRO99X';
        w.addAddress();
        DB.reload();
        assert.equal(DB.get('customers', 'cus_0004').addresses.length, n + 1);
        await waitFor(() => /WRO99X/.test(text(d.getElementById('account-body'))), 2000, 'nowy adres na liście');
    });

    it('re-order dodaje pozycje do koszyka z tą samą oprawą', async () => {
        localStorage.setItem('trk_session', JSON.stringify('cus_0002'));
        const w = await loadPage('../sklep.html');
        w.reorder('ord_0002');
        assert.deepEqual(w.eval('cart').map(i => `${i.productId}|${i.size}|${i.frameOption}|${i.qty}`), ['5|70x100|black|1', '3|50x70|black|1']);
    });

    it('re-order pomija plakaty, które zostały ukryte', async () => {
        DB.upsertProduct({ id: 5, isActive: false });
        const w = await loadPage('../sklep.html');
        w.reorder('ord_0002');
        assert.deepEqual(w.eval('cart').map(i => i.productId), [3]);
    });

    it('śledzenie dla gościa: poprawne dane → oś czasu, błędne → komunikat', async () => {
        const w = await loadPage('../sklep.html');
        const d = w.document;
        const o = DB.get('orders', 'ord_0007');
        d.getElementById('track-number').value = o.orderNumber.toLowerCase();
        d.getElementById('track-email').value = DB.get('customers', o.customerId).email;
        d.querySelector('#track-form button[type=submit]').click();
        const res = text(d.getElementById('track-result'));
        assert.match(res, new RegExp(o.orderNumber));
        assert.match(res, /Wysłane/);
        assert.match(res, /DPD-0004 1301 7765/);
        d.getElementById('track-email').value = 'obcy@example.pl';
        d.querySelector('#track-form button[type=submit]').click();
        assert.match(text(d.getElementById('track-result')), /Nie znaleźliśmy zamówienia/);
    });
});

describe('E2E: panel administratora', () => {
    beforeEach(resetAll);
    const go = async (w, hash, title) => {
        w.location.hash = hash;
        await waitFor(() => text(w.document.getElementById('page-title')) === title, 3000, `zakładka ${hash}`);
    };

    it('wszystkie 5 zakładek renderuje się bez błędów', async () => {
        const w = await loadPage('../admin.html');
        const errors = [];
        w.addEventListener('error', e => errors.push(e.message));
        for (const [h, t] of [['dashboard', 'Dashboard analityczny'], ['produkty', 'Produkty & cennik opraw'], ['zamowienia', 'Zamówienia'], ['klienci', 'Klienci'], ['baza', 'Baza danych & narzędzia']]) {
            await go(w, h, t);
            assert.ok(w.document.getElementById('view').children.length > 0, `pusty widok ${h}`);
        }
        assert.deepEqual(errors, []);
    });

    it('dashboard: KPI przychodu i podział plakaty/ramy zgodne z bazą', async () => {
        const w = await loadPage('../admin.html#dashboard');
        const valid = DB.all('orders').filter(DB.isRevenue);
        const total = valid.reduce((s, o) => s + o.totalAmount, 0);
        const frames = valid.reduce((s, o) => s + DB.orderSplit(o).frames, 0);
        const view = noSpace(text(w.document.getElementById('view')));
        assert.ok(view.includes(noSpace(`${total.toLocaleString('pl-PL')} zł`)), `brak przychodu ${total}`);
        assert.ok(view.includes(noSpace(`ramy ${frames.toLocaleString('pl-PL')} zł`)), `brak dopłat za ramy ${frames}`);
        assert.equal(w.document.querySelectorAll('#sales-chart .bar').length, 14, '14 słupków wykresu');
    });

    it('nawigacja pokazuje liczbę nowych zamówień', async () => {
        const w = await loadPage('../admin.html');
        const nowe = DB.all('orders').filter(o => o.orderStatus === 'Nowe').length;
        assert.match(text([...w.document.querySelectorAll('#nav a')].find(a => /Zamówienia/.test(a.textContent))), new RegExp(`Zamówienia ${nowe}$`));
    });

    it('zamówienia: filtr statusu, oprawy i wyszukiwarka', async () => {
        const w = await loadPage('../admin.html#zamowienia');
        const d = w.document;
        const rows = () => d.querySelectorAll('#of-body tr[onclick]').length;
        assert.equal(rows(), 12);
        [...d.querySelectorAll('#view button')].find(b => /^Anulowane/.test(text(b))).click();
        assert.equal(rows(), 1);
        [...d.querySelectorAll('#view button')].find(b => /^Wszystkie/.test(text(b))).click();
        typeInto(d.getElementById('of-frame'), 'custom', 'change');
        assert.equal(rows(), 2, 'zamówienia z własnym projektem');
        typeInto(d.getElementById('of-frame'), '', 'change');
        typeInto(d.getElementById('of-q'), 'kowalska');
        assert.equal(rows(), DB.all('orders').filter(o => o.customerId === 'cus_0001').length);
    });

    it('zmiana statusu w tabeli zapisuje się w bazie i historii', async () => {
        const w = await loadPage('../admin.html#zamowienia');
        const row = [...w.document.querySelectorAll('#of-body tr')].find(r => r.textContent.includes(DB.get('orders', 'ord_0012').orderNumber));
        typeInto(row.querySelector('select'), 'W druku', 'change');
        DB.reload();
        const o = DB.get('orders', 'ord_0012');
        assert.equal(o.orderStatus, 'W druku');
        assert.equal(o.statusHistory.slice(-1)[0].value, 'W druku');
    });

    it('szczegóły zamówienia: lista do wydruku oznacza oprawę i własny projekt', async () => {
        const w = await loadPage('../admin.html#zamowienia');
        w.openOrder('ord_0009');
        let body = text(w.document.getElementById('drawer-body'));
        assert.match(body, /\+ CZARNA RAMA/);
        assert.match(body, /WŁASNY PROJEKT/);
        assert.match(body, /plakat 219 zł \+ rama 89 zł/);
        assert.match(body, /Pobierz plik SVG do druku/);
        w.openOrder('ord_0005');
        body = text(w.document.getElementById('drawer-body'));
        assert.match(body, /SAM PLAKAT/);
        assert.notMatch(body, /\+ (CZARNA|BIAŁA) RAMA/);
    });

    it('numer listu przewozowego zmienia status na „Wysłane”; notatka się zapisuje', async () => {
        const w = await loadPage('../admin.html#zamowienia');
        w.openOrder('ord_0010');
        w.document.getElementById('od-tracking').value = 'INP-TEST-123';
        w.saveTracking('ord_0010');
        w.document.getElementById('od-note').value = 'Notatka E2E';
        w.saveNote('ord_0010');
        DB.reload();
        const o = DB.get('orders', 'ord_0010');
        assert.equal(o.trackingNumber, 'INP-TEST-123');
        assert.equal(o.orderStatus, 'Wysłane');
        assert.equal(o.adminNote, 'Notatka E2E');
    });

    it('cennik: zmiana czarnej ramy na stałą kwotę zapisuje się i działa w wycenie', async () => {
        const w = await loadPage('../admin.html#produkty');
        const d = w.document;
        const panel = d.getElementById('pricing-panel');
        const blackBlock = [...panel.querySelectorAll('div.rounded-xl')].find(b => /Czarna rama/.test(b.textContent) && b.querySelector('button'));
        [...blackBlock.querySelectorAll('button')].find(b => /Stała kwota/.test(b.textContent)).click();
        typeInto(d.querySelector('input[oninput*="frames.black.fixed"]'), '55');
        assert.match(text(d.getElementById('price-matrix')), /70×100 cm 199 zł 254 zł/, 'podgląd macierzy cen');
        [...d.querySelectorAll('button')].find(b => /Zapisz cennik/.test(b.textContent)).click();
        DB.reload();
        assert.equal(DB.settings.frames.black.mode, 'fixed');
        assert.equal(DB.frameAddon('black', '30x40'), 55);
        assert.equal(DB.frameAddon('black', '70x100'), 55);
    });

    it('produkty: przełącznik widoczności ukrywa plakat', async () => {
        const w = await loadPage('../admin.html#produkty');
        const row = [...w.document.querySelectorAll('#view tbody tr')].find(r => /BLONDE/.test(r.textContent));
        const toggle = row.querySelector('input[type=checkbox]');
        toggle.checked = false;
        toggle.dispatchEvent(new Event('change', { bubbles: true }));
        DB.reload();
        assert.equal(DB.get('products', 3).isActive, false);
    });

    it('edytor produktu: walidacja i dodanie nowego plakatu', async () => {
        const w = await loadPage('../admin.html#produkty');
        const d = w.document;
        w.openProductEditor();
        typeInto(d.querySelector('[data-k=title]'), '   ');
        w.saveProduct();
        assert.match(text(d.getElementById('pe-error')), /wymagane/);
        typeInto(d.querySelector('[data-k=title]'), 'NOWY TEST');
        typeInto(d.querySelector('[data-k=basePrice]'), '99');
        assert.match(text(d.getElementById('pe-preview')), /NOWY TEST/, 'podgląd na żywo');
        w.saveProduct();
        DB.reload();
        const p = DB.all('products').find(x => x.title === 'NOWY TEST');
        assert.ok(p, 'produkt zapisany');
        assert.equal(p.basePrice, 99);
        assert.equal(p.id, 9);
    });

    it('klienci: liczba zamówień i LTV wyliczone z bazy; notatka CRM', async () => {
        const w = await loadPage('../admin.html#klienci');
        const st = DB.customerStats('cus_0002');
        const row = [...w.document.querySelectorAll('#cf-body tr')].find(r => /Piotr Nowak/.test(r.textContent));
        assert.ok(noSpace(text(row)).includes(noSpace(`${st.ltv.toLocaleString('pl-PL')} zł`)), 'LTV w wierszu');
        w.openCustomer('cus_0002');
        assert.match(text(w.document.getElementById('drawer-body')), /Historia zamówień \(2\)/i);
        w.document.getElementById('cu-notes').value = 'VIP — testy E2E';
        w.saveCustomerNotes('cus_0002');
        DB.reload();
        assert.equal(DB.get('customers', 'cus_0002').notes, 'VIP — testy E2E');
    });

    it('baza: podgląd tabel i odrzucenie nieprawidłowego importu', async () => {
        const w = await loadPage('../admin.html#baza');
        const d = w.document;
        assert.match(text(d.getElementById('db-json')), /"orderNumber"/);
        const input = d.querySelector('input[type=file]');
        const dt = new w.DataTransfer();
        dt.items.add(new w.File(['{"products": []}'], 'zly.json', { type: 'application/json' }));
        input.files = dt.files;
        w.readImport(input);
        await waitFor(() => /Brak tabeli/.test(text(d.getElementById('import-preview'))), 3000, 'komunikat walidacji importu');
        DB.reload();
        assert.equal(DB.all('orders').length, 12, 'baza nietknięta');
    });

    it('baza: poprawny import i reset do danych fabrycznych', async () => {
        const dump = DB.exportAll();
        dump.products[0].title = 'Z KOPII';
        const w = await loadPage('../admin.html#baza');
        const d = w.document;
        const input = d.querySelector('input[type=file]');
        const dt = new w.DataTransfer();
        dt.items.add(new w.File([JSON.stringify(dump)], 'kopia.json', { type: 'application/json' }));
        input.files = dt.files;
        w.readImport(input);
        await waitFor(() => /Zastąp bazę/.test(text(d.getElementById('import-preview'))), 3000, 'podgląd importu');
        [...d.querySelectorAll('#import-preview button')].find(b => /Zastąp bazę/.test(b.textContent)).click();
        DB.reload();
        assert.equal(DB.get('products', 1).title, 'Z KOPII');
        w.resetDB();
        DB.reload();
        assert.equal(DB.get('products', 1).title, 'RIOTT');
    });
});
