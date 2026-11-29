/* Testy jednostkowe: js/db.js (Store, cennik, zamówienia, eksport/import) i js/poster.js */

const DB = TRK_DB;
const YEAR = new Date().getFullYear();
const freshDB = () => { DB.reset(); };
const cartLine = (productId, size = '50x70', frameOption = 'none', quantity = 1) => ({ productId, customDesign: null, size, frameOption, quantity });
const guest = (email = 'test.klient@example.pl') => ({ firstName: 'Test', lastName: 'Klient', email, phone: '600100200' });
const paczkomat = { type: 'paczkomat', paczkomatId: 'WAW128M' };
const DESIGN = {
    title: 'TEST ALBUM', artist: 'TEST ARTIST', releaseDate: 'May 1, 2026', duration: '30m 00s', explicit: false,
    coverType: 'astro', customImageUrl: null, graffitiTag: 'TEST', palette: ['#000000', '#111111', '#222222', '#333333'],
    tracklist: ['01. A', '02. B']
};

describe('Dane startowe (seed)', () => {
    beforeEach(freshDB);

    it('zawiera 8 produktów, 6 klientów i 12 zamówień', () => {
        assert.equal(DB.all('products').length, 8);
        assert.equal(DB.all('customers').length, 6);
        assert.equal(DB.all('orders').length, 12);
    });

    it('każde zamówienie wskazuje na istniejącego klienta (FK customerId)', () => {
        DB.all('orders').forEach(o => assert.ok(DB.get('customers', o.customerId), `brak klienta dla ${o.orderNumber}`));
    });

    it('numery zamówień mają format TRK-RRRR-NNNN i są unikalne (0031–0042)', () => {
        const nums = DB.all('orders').map(o => o.orderNumber);
        nums.forEach(n => assert.match(n, /^TRK-\d{4}-\d{4}$/));
        assert.equal(new Set(nums).size, nums.length, 'duplikaty numerów');
        assert.equal(nums[0], `TRK-${YEAR}-0031`);
        assert.equal(nums[11], `TRK-${YEAR}-0042`);
    });

    it('zawiera zamówienia bez ramy, z czarną i z białą ramą oraz własne projekty', () => {
        const items = DB.all('orders').flatMap(o => o.items);
        ['none', 'black', 'white'].forEach(f => assert.ok(items.some(i => i.frameOption === f), `brak pozycji z frameOption=${f}`));
        assert.ok(items.filter(i => i.customDesign).length >= 2, 'mniej niż 2 własne projekty');
    });

    it('obejmuje wszystkie statusy realizacji i płatności', () => {
        const os = new Set(DB.all('orders').map(o => o.orderStatus));
        const ps = new Set(DB.all('orders').map(o => o.paymentStatus));
        DB.ORDER_STATUSES.forEach(s => assert.ok(os.has(s), `brak statusu ${s}`));
        DB.PAYMENT_STATUSES.forEach(s => assert.ok(ps.has(s), `brak płatności ${s}`));
    });

    it('kwoty w zamówieniach są spójne (lineTotal, subtotal, total)', () => {
        DB.all('orders').forEach(o => {
            o.items.forEach(i => {
                assert.equal(i.lineTotal, (i.posterUnitPrice + i.frameAddonPrice) * i.quantity, `${o.orderNumber} lineTotal`);
                if (i.frameOption === 'none') assert.equal(i.frameAddonPrice, 0, `${o.orderNumber}: bez ramy musi mieć dopłatę 0`);
                else assert.ok(i.frameAddonPrice > 0, `${o.orderNumber}: rama musi mieć dopłatę > 0`);
            });
            assert.equal(o.subtotal, o.items.reduce((s, i) => s + i.lineTotal, 0), `${o.orderNumber} subtotal`);
            assert.equal(o.totalAmount, o.subtotal - o.discountAmount + o.shippingCost, `${o.orderNumber} totalAmount`);
        });
    });

    it('salesCount produktów = suma sztuk z nieanulowanych zamówień', () => {
        DB.all('products').forEach(p => {
            const qty = DB.all('orders').filter(o => o.orderStatus !== 'Anulowane')
                .reduce((s, o) => s + o.items.filter(i => i.productId === p.id).reduce((a, i) => a + i.quantity, 0), 0);
            assert.equal(p.salesCount, qty, p.title);
        });
    });

    it('dane są zapisane w localStorage pod kluczem trk_db_v2', () => {
        const raw = JSON.parse(localStorage.getItem(DB.STORAGE_KEY));
        assert.equal(raw.orders.length, 12);
        assert.ok(DB.storageBytes() > 1000);
    });
});

describe('Cennik: plakat + rama jako płatny dodatek', () => {
    beforeEach(freshDB);

    it('sam plakat 30×40 kosztuje tyle co cena bazowa', () => {
        assert.deepEqual(DB.quote(129, '30x40', 'none'), { posterUnitPrice: 129, frameAddonPrice: 0, unitPrice: 129 });
    });

    it('format doliczany do plakatu, rama doliczana osobno (tryb zależny od formatu)', () => {
        assert.deepEqual(DB.quote(129, '50x70', 'black'), { posterUnitPrice: 159, frameAddonPrice: 59, unitPrice: 218 });
        assert.deepEqual(DB.quote(129, '70x100', 'white'), { posterUnitPrice: 199, frameAddonPrice: 89, unitPrice: 288 });
    });

    it('tryb stałej kwoty daje tę samą dopłatę dla każdego formatu', () => {
        const frames = JSON.parse(JSON.stringify(DB.settings.frames));
        frames.black.mode = 'fixed';
        frames.black.fixed = 49;
        DB.updateSettings({ frames });
        DB.settings.sizes.forEach(s => assert.equal(DB.frameAddon('black', s.id), 49, s.id));
        assert.equal(DB.frameAddon('white', '70x100'), 89, 'biała rama bez zmian');
    });

    it('opcja „none” nigdy nie ma dopłaty', () => {
        DB.settings.sizes.forEach(s => assert.equal(DB.frameAddon('none', s.id), 0));
    });

    it('zmiana dopłaty za format zmienia cenę plakatu, a nie ramy', () => {
        const sizes = DB.settings.sizes.map(s => s.id === '50x70' ? { ...s, addon: 40 } : s);
        DB.updateSettings({ sizes });
        assert.deepEqual(DB.quote(100, '50x70', 'black'), { posterUnitPrice: 140, frameAddonPrice: 59, unitPrice: 199 });
    });

    it('pozycja z kreatora używa ceny customPosterBasePrice', () => {
        const li = DB.buildLineItem({ customDesign: DESIGN, size: '30x40', frameOption: 'white', quantity: 2 });
        assert.equal(li.productId, null);
        assert.equal(li.posterUnitPrice, DB.settings.customPosterBasePrice);
        assert.equal(li.lineTotal, (DB.settings.customPosterBasePrice + 39) * 2);
        assert.match(li.title, /^WŁASNY PROJEKT: TEST ALBUM$/);
    });
});

describe('Sumy koszyka: rabaty i dostawa', () => {
    beforeEach(freshDB);
    const items = (n) => [{ lineTotal: n, posterUnitPrice: n, frameAddonPrice: 0, quantity: 1 }];

    it('DROP15 daje -15% z zaokrągleniem do złotówki', () => {
        const t = DB.computeTotals(items(238), 'DROP15', 'paczkomat');
        assert.equal(t.discountAmount, 36);
        assert.equal(t.shippingCost, 14);
        assert.equal(t.totalAmount, 216);
    });

    it('kod kwotowy TUBA10 odejmuje 10 zł; kod jest nieczuły na wielkość liter', () => {
        assert.equal(DB.computeTotals(items(200), 'tuba10', 'kurier').discountAmount, 10);
    });

    it('nieaktywny (VINYL20) lub nieznany kod nie daje rabatu', () => {
        assert.equal(DB.computeTotals(items(200), 'VINYL20', 'kurier').discountAmount, 0);
        assert.equal(DB.computeTotals(items(200), 'XYZ', 'kurier').discountAmount, 0);
        assert.equal(DB.findDiscount('VINYL20'), null);
    });

    it('darmowa dostawa od progu liczonego po rabacie (granica 250 zł)', () => {
        assert.equal(DB.computeTotals(items(250), '', 'kurier').shippingCost, 0, 'dokładnie 250 zł');
        assert.equal(DB.computeTotals(items(249), '', 'kurier').shippingCost, 19, '249 zł');
        assert.equal(DB.computeTotals(items(280), 'DROP15', 'kurier').shippingCost, 19, '280 - 15% = 238 < 250');
    });

    it('pusty koszyk nie nalicza dostawy', () => {
        assert.equal(DB.computeTotals([], '', 'kurier').totalAmount, 0);
    });

    it('rozbija kwotę na plakaty i dopłaty za ramy', () => {
        const li = [DB.buildLineItem({ product: DB.get('products', 1), size: '50x70', frameOption: 'black', quantity: 2 })];
        const t = DB.computeTotals(li, '', 'paczkomat');
        assert.equal(t.postersAmount, 318);
        assert.equal(t.framesAmount, 118);
    });
});

describe('Składanie zamówienia (checkout → customers + orders)', () => {
    beforeEach(freshDB);

    it('nowy e-mail tworzy klienta i zamówienie z kolejnym numerem', () => {
        const { order, customer, isNewCustomer } = DB.placeOrder({
            customer: guest(), address: paczkomat, shippingMethod: 'paczkomat', discountCode: '',
            cartLines: [cartLine(1, '50x70', 'black')]
        });
        assert.ok(isNewCustomer);
        assert.equal(DB.all('customers').length, 7);
        assert.equal(order.orderNumber, `TRK-${YEAR}-0043`);
        assert.equal(order.customerId, customer.id);
        assert.equal(order.orderStatus, 'Nowe');
        assert.equal(order.paymentStatus, 'Oczekuje');
        assert.equal(order.totalAmount, 218 + 14);
        assert.equal(order.statusHistory.length, 1);
        assert.equal(order.shippingAddress.paczkomatId, 'WAW128M');
        assert.ok(customer.addresses.some(a => a.paczkomatId === 'WAW128M'), 'adres zapisany na koncie');
    });

    it('istniejący e-mail (inna wielkość liter) aktualizuje klienta zamiast tworzyć duplikat', () => {
        const before = DB.all('customers').length;
        const { customer, isNewCustomer } = DB.placeOrder({
            customer: { ...guest('ANNA.Kowalska@example.pl'), phone: '+48 999 999 999' }, address: paczkomat,
            shippingMethod: 'paczkomat', cartLines: [cartLine(2)]
        });
        assert.ok(!isNewCustomer);
        assert.equal(DB.all('customers').length, before);
        assert.equal(customer.id, 'cus_0001');
        assert.equal(customer.phone, '+48 999 999 999');
    });

    it('ceny są przeliczane z bazy, a nie przyjmowane z koszyka', () => {
        const { order } = DB.placeOrder({
            customer: guest(), address: paczkomat, shippingMethod: 'paczkomat',
            cartLines: [{ ...cartLine(5, '70x100', 'white'), posterUnitPrice: 1, lineTotal: 1 }]
        });
        assert.equal(order.items[0].posterUnitPrice, 139 + 70);
        assert.equal(order.items[0].frameAddonPrice, 89);
    });

    it('własny projekt z kreatora zapisuje pełną konfigurację w pozycji', () => {
        const { order } = DB.placeOrder({
            customer: guest(), address: paczkomat, shippingMethod: 'paczkomat',
            cartLines: [{ productId: null, customDesign: DESIGN, size: '50x70', frameOption: 'none', quantity: 1 }]
        });
        const i = order.items[0];
        assert.equal(i.productId, null);
        assert.deepEqual(i.customDesign.tracklist, DESIGN.tracklist);
        assert.equal(i.customDesign.coverType, 'astro');
    });

    it('zapisuje tylko aktywny kod rabatowy', () => {
        const a = DB.placeOrder({ customer: guest(), address: paczkomat, shippingMethod: 'paczkomat', discountCode: 'drop15', cartLines: [cartLine(1)] }).order;
        const b = DB.placeOrder({ customer: guest(), address: paczkomat, shippingMethod: 'paczkomat', discountCode: 'VINYL20', cartLines: [cartLine(1)] }).order;
        assert.equal(a.discountCode, 'DROP15');
        assert.equal(b.discountCode, '');
        assert.equal(b.discountAmount, 0);
    });

    it('odrzuca pusty koszyk, brak e-maila i nieistniejący produkt', () => {
        assert.throws(() => DB.placeOrder({ customer: guest(), address: paczkomat, shippingMethod: 'paczkomat', cartLines: [] }), /pusty/);
        assert.throws(() => DB.placeOrder({ customer: guest(''), address: paczkomat, shippingMethod: 'paczkomat', cartLines: [cartLine(1)] }), /e-mail/);
        assert.throws(() => DB.placeOrder({ customer: guest(), address: paczkomat, shippingMethod: 'paczkomat', cartLines: [cartLine(999)] }), /niedostępny/);
    });

    it('markPaid zmienia płatność i dopisuje historię', () => {
        const { order } = DB.placeOrder({ customer: guest(), address: paczkomat, shippingMethod: 'paczkomat', cartLines: [cartLine(1)] });
        DB.markPaid(order.id);
        const o = DB.get('orders', order.id);
        assert.equal(o.paymentStatus, 'Opłacone');
        assert.equal(o.statusHistory.length, 2);
    });

    it('zwiększa salesCount zamówionego produktu', () => {
        const before = DB.get('products', 4).salesCount;
        DB.placeOrder({ customer: guest(), address: paczkomat, shippingMethod: 'paczkomat', cartLines: [cartLine(4, '30x40', 'none', 3)] });
        assert.equal(DB.get('products', 4).salesCount, before + 3);
    });
});

describe('Obsługa zamówień (OMS) i śledzenie', () => {
    beforeEach(freshDB);

    it('updateOrder dopisuje historię tylko przy faktycznej zmianie statusu', () => {
        const o = DB.all('orders').find(x => x.orderStatus === 'Nowe');
        const len = o.statusHistory.length;
        DB.updateOrder(o.id, { orderStatus: 'Nowe', adminNote: 'x' });
        assert.equal(DB.get('orders', o.id).statusHistory.length, len);
        DB.updateOrder(o.id, { orderStatus: 'W druku' });
        assert.equal(DB.get('orders', o.id).statusHistory.length, len + 1);
        assert.equal(DB.get('orders', o.id).adminNote, 'x');
    });

    it('anulowanie zamówienia zmniejsza salesCount', () => {
        const o = DB.all('orders').find(x => x.orderStatus === 'Nowe');
        const pid = o.items[0].productId;
        const before = DB.get('products', pid).salesCount;
        DB.updateOrder(o.id, { orderStatus: 'Anulowane' });
        assert.equal(DB.get('products', pid).salesCount, before - o.items[0].quantity);
    });

    it('śledzenie dla gościa wymaga zgodnego numeru i e-maila', () => {
        const o = DB.all('orders')[0];
        const email = DB.get('customers', o.customerId).email;
        assert.equal(DB.findOrderForGuest(o.orderNumber, email).id, o.id);
        assert.equal(DB.findOrderForGuest('#' + o.orderNumber.toLowerCase(), email.toUpperCase()).id, o.id, 'prefiks # i wielkość liter');
        assert.equal(DB.findOrderForGuest(o.orderNumber, 'ktos.inny@example.pl'), null);
        assert.equal(DB.findOrderForGuest('TRK-0000-0000', email), null);
    });
});

describe('Produkty i klienci (CMS / CRM)', () => {
    beforeEach(freshDB);

    it('nowy produkt dostaje kolejne ID i unikalny slug', () => {
        const a = DB.upsertProduct({ title: 'RIOTT', artist: 'OTSOCHODZI, LOHLEQ', basePrice: 99 });
        assert.equal(a.id, 9);
        assert.equal(a.slug, 'otsochodzi-lohleq-riott-2', 'slug zajęty przez produkt 1');
    });

    it('slug usuwa polskie znaki', () => {
        assert.equal(DB.slugify('Dawid Podsiadło — Małomiasteczkowy'), 'dawid-podsiadlo-malomiasteczkowy');
    });

    it('ukrycie produktu (isActive=false) zachowuje go w bazie', () => {
        DB.upsertProduct({ id: 3, isActive: false });
        assert.equal(DB.get('products', 3).isActive, false);
        assert.equal(DB.all('products').length, 8);
    });

    it('nie można usunąć produktu użytego w zamówieniach; nieużyty można', () => {
        assert.equal(DB.deleteProduct(1).ok, false);
        const p = DB.upsertProduct({ title: 'DO USUNIĘCIA', artist: 'X' });
        assert.equal(DB.deleteProduct(p.id).ok, true);
        assert.equal(DB.get('products', p.id), null);
    });

    it('duplikat produktu jest ukryty i ma sufiks „(kopia)”', () => {
        const d = DB.duplicateProduct(2);
        assert.equal(d.isActive, false);
        assert.match(d.title, /\(kopia\)$/);
        assert.equal(d.salesCount, 0);
        assert.deepEqual(d.tracklist, DB.get('products', 2).tracklist);
    });

    it('LTV klienta pomija zamówienia anulowane i zwrócone', () => {
        const c = 'cus_0005'; // Julia: 1 anulowane + 1 wysłane
        const st = DB.customerStats(c);
        const valid = DB.all('orders').filter(o => o.customerId === c && o.orderStatus !== 'Anulowane' && o.paymentStatus !== 'Zwrot');
        assert.equal(st.allOrdersCount, 2);
        assert.equal(st.ordersCount, valid.length);
        assert.equal(st.ltv, valid.reduce((s, o) => s + o.totalAmount, 0));
    });

    it('zapis adresu nie tworzy duplikatów; adres domyślny się aktualizuje', () => {
        const n = DB.get('customers', 'cus_0002').addresses.length;
        DB.saveCustomerAddress('cus_0002', { type: 'paczkomat', paczkomatId: 'waw22n' });
        assert.equal(DB.get('customers', 'cus_0002').addresses.length, n, 'WAW22N już zapisany');
        DB.saveCustomerAddress('cus_0002', { type: 'kurier', street: 'ul. Nowa 1', zip: '00-001', city: 'Warszawa' }, true);
        assert.equal(DB.get('customers', 'cus_0002').addresses.length, n + 1);
        assert.equal(DB.get('customers', 'cus_0002').defaultAddress.street, 'ul. Nowa 1');
    });
});

describe('Eksport, import i SQL', () => {
    beforeEach(freshDB);

    it('eksport → import odtwarza bazę 1:1', () => {
        const dump = DB.exportAll();
        DB.upsertProduct({ title: 'ZMIANA', artist: 'X' });
        const r = DB.importAll(JSON.parse(JSON.stringify(dump)));
        assert.ok(r.ok, r.errors.join(', '));
        assert.equal(DB.all('products').length, 8);
        assert.deepEqual(DB.all('orders').map(o => o.totalAmount), dump.orders.map(o => o.totalAmount));
    });

    it('walidacja odrzuca brak tabel, złe FK i nieprawidłowe frameOption', () => {
        assert.equal(DB.validate(null).ok, false);
        assert.equal(DB.validate({ products: [] }).ok, false);
        const bad = DB.exportAll();
        bad.orders[0].customerId = 'nie_ma';
        bad.orders[1].items[0].frameOption = 'oak';
        const v = DB.validate(bad);
        assert.equal(v.ok, false);
        assert.equal(v.errors.length, 2);
        assert.equal(DB.importAll(bad).ok, false);
        assert.equal(DB.all('orders').length, 12, 'baza nietknięta po nieudanym imporcie');
    });

    it('import starszej kopii uzupełnia brakujące pola (migracja)', () => {
        const old = DB.exportAll();
        old.customers.forEach(c => { delete c.addresses; });
        old.orders.forEach(o => { delete o.statusHistory; delete o.shippingAddress; });
        delete old.store_settings.discountCodes;
        assert.ok(DB.importAll(old).ok);
        assert.ok(Array.isArray(DB.get('customers', 'cus_0001').addresses));
        assert.equal(DB.all('orders')[0].statusHistory.length, 1);
        assert.ok(DB.findDiscount('DROP15'), 'domyślne kody przywrócone');
    });

    it('reset przywraca dane fabryczne', () => {
        DB.upsertProduct({ title: 'X', artist: 'Y' });
        DB.reset();
        assert.equal(DB.all('products').length, 8);
    });

    it('CSV: BOM, nagłówki, cudzysłowy i przecinki są escapowane', () => {
        const csv = DB.toCSV([{ a: 'x, "y"', b: 1 }, { a: 'z', c: { k: 1 } }]);
        assert.equal(csv.charCodeAt(0), 0xFEFF);
        const lines = csv.slice(1).split('\r\n');
        assert.equal(lines[0], 'a,b,c');
        assert.equal(lines[1], '"x, ""y""",1,');
        assert.equal(lines[2], 'z,,"{""k"":1}"');
    });

    it('order_items spłaszcza wszystkie pozycje zamówień', () => {
        const rows = DB.orderItemsTable();
        assert.equal(rows.length, DB.all('orders').reduce((s, o) => s + o.items.length, 0));
        assert.ok(rows.every(r => r.orderId && r.position >= 1));
    });

    it('seed.sql zawiera INSERT-y dla każdej tabeli i escapuje apostrofy', () => {
        const sql = DB.toSQLInserts();
        ['categories', 'store_settings', 'discount_codes', 'products', 'customers', 'customer_addresses', 'orders', 'order_items', 'order_status_history']
            .forEach(t => assert.match(sql, new RegExp(`insert into ${t} \\(`), t));
        assert.match(sql, /IGOR''S THEME/, 'apostrof w tracklistcie');
        assert.notMatch(sql, /line_total/, 'line_total to kolumna generowana');
        assert.match(sql, /^begin;$/m);
        assert.match(sql, /^commit;$/m);
    });

    it('schemat osadzony w db.js jest zgodny z plikiem schema.sql (build.sh aktualny)', async () => {
        const res = await fetch('../schema.sql', { cache: 'no-store' });
        const file = (await res.text()).replace(/\r\n/g, '\n').trim();
        assert.equal(DB.SQL_SCHEMA.replace(/\r\n/g, '\n').trim(), file, 'uruchom: bash build.sh');
    });

    it('schemat SQL definiuje wszystkie tabele i ograniczenia ramy', () => {
        ['products', 'store_settings', 'customers', 'orders', 'order_items', 'discount_codes']
            .forEach(t => assert.match(DB.SQL_SCHEMA, new RegExp(`create table ${t} \\(`), t));
        assert.match(DB.SQL_SCHEMA, /create type frame_option\s+as enum \('none', 'black', 'white'\)/);
    });
});

describe('Generator plakatów (poster.js)', () => {
    beforeEach(freshDB);

    it('renderuje SVG z tytułem, artystą i paletą', () => {
        const svg = posterFromProduct(DB.get('products', 3));
        assert.match(svg, /<svg viewBox="0 0 400 565"/);
        assert.match(svg, /BLONDE/);
        assert.match(svg, /FRANK OCEAN/);
        assert.match(svg, /fill="#10B981"/);
    });

    it('escapuje znaki specjalne (brak wstrzyknięcia HTML)', () => {
        const svg = posterFromProduct({ ...DB.get('products', 1), title: '<img src=x onerror=alert(1)>', graffitiTag: '"><script>' });
        assert.notMatch(svg, /<img/);
        assert.notMatch(svg, /<script>/);
        assert.match(svg, /&lt;IMG SRC=X/);
    });

    it('resolveCover rozróżnia preset i własny obraz', () => {
        assert.deepEqual(resolveCover('preset:igor'), { coverType: 'igor', customImageUrl: null });
        assert.equal(resolveCover('data:image/png;base64,AAA').customImageUrl, 'data:image/png;base64,AAA');
    });

    it('własny projekt z obrazem osadza <image>', () => {
        assert.match(posterFromDesign({ ...DESIGN, customImageUrl: 'data:image/jpeg;base64,AAA' }), /<image href="data:image\/jpeg/);
    });
});
