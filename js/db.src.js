/* =====================================================================
   TRACKLIST // STUDIO — warstwa danych (relacyjny Store w localStorage)
   ---------------------------------------------------------------------
   Tabele:  products · store_settings · customers · orders
   Relacje: orders.customerId -> customers.id
            orders.items[].productId -> products.id (null = własny projekt)
   Schemat SQL (PostgreSQL / Supabase): plik schema.sql  (TRK_DB.SQL_SCHEMA)
   Plik generowany: db.js = db.src.js + schema.sql (build.sh)
   ===================================================================== */

const TRK_DB = (() => {
    const STORAGE_KEY = 'trk_db_v2';
    const SCHEMA_VERSION = 2;
    const TABLE_NAMES = ['products', 'store_settings', 'customers', 'orders'];

    const ORDER_STATUSES = ['Nowe', 'W druku', 'Wysłane', 'Dostarczone', 'Anulowane'];
    const PAYMENT_STATUSES = ['Oczekuje', 'Opłacone', 'Zwrot'];
    const FRAME_OPTIONS = ['none', 'black', 'white'];

    /** Opis kolumn — używany do walidacji importu i w zakładce „Baza danych”. */
    const TABLES = {
        products: {
            pk: 'id',
            columns: ['id', 'slug', 'title', 'artist', 'category', 'badge', 'basePrice', 'coverImage', 'graffitiTag',
                'releaseDate', 'duration', 'explicit', 'tracklist', 'palette', 'isActive', 'salesCount', 'createdAt']
        },
        store_settings: {
            pk: 'id',
            columns: ['id', 'currency', 'sizes', 'frames', 'customPosterBasePrice', 'shippingMethods',
                'freeShippingThreshold', 'discountCodes', 'categories', 'updatedAt']
        },
        customers: {
            pk: 'id',
            columns: ['id', 'firstName', 'lastName', 'email', 'phone', 'defaultAddress', 'addresses',
                'marketingConsent', 'notes', 'createdAt']
        },
        orders: {
            pk: 'id',
            columns: ['id', 'orderNumber', 'customerId', 'items', 'subtotal', 'discountCode', 'discountAmount',
                'shippingMethod', 'shippingCost', 'totalAmount', 'paymentStatus', 'orderStatus', 'trackingNumber',
                'adminNote', 'shippingAddress', 'statusHistory', 'createdAt', 'updatedAt']
        }
    };

    const SQL_SCHEMA = /*__SQL_SCHEMA__*/'';

    // ------------------------------------------------------------------
    //  Narzędzia
    // ------------------------------------------------------------------
    const clone = (o) => JSON.parse(JSON.stringify(o));
    const nowISO = () => new Date().toISOString();
    const daysAgo = (d, h = 12, m = 0) => {
        const t = new Date();
        t.setDate(t.getDate() - d);
        t.setHours(h, m, 0, 0);
        return t.toISOString();
    };
    const uid = (prefix) => `${prefix}_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
    const slugify = (s) => String(s || '')
        .toLowerCase()
        .normalize('NFD').replace(/[̀-ͯ]/g, '')
        .replace(/ł/g, 'l')
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '') || 'plakat';
    const normEmail = (e) => String(e || '').trim().toLowerCase();

    // ------------------------------------------------------------------
    //  DANE STARTOWE (SEED)
    // ------------------------------------------------------------------
    function seedSettings() {
        return {
            id: 1,
            currency: 'PLN',
            sizes: [
                { id: '30x40', label: '30×40 cm', addon: 0 },
                { id: '50x70', label: '50×70 cm', addon: 30 },
                { id: '70x100', label: '70×100 cm', addon: 70 }
            ],
            // Rama = płatny dodatek doliczany do ceny plakatu.
            // mode: 'fixed' (stała kwota) | 'perSize' (dopłata zależna od formatu)
            frames: {
                black: { label: 'Czarna rama', mode: 'perSize', fixed: 49, perSize: { '30x40': 39, '50x70': 59, '70x100': 89 }, active: true },
                white: { label: 'Biała rama', mode: 'perSize', fixed: 49, perSize: { '30x40': 39, '50x70': 59, '70x100': 89 }, active: true }
            },
            customPosterBasePrice: 149,
            shippingMethods: [
                { id: 'paczkomat', label: 'Paczkomat InPost', cost: 14 },
                { id: 'kurier', label: 'Kurier DPD / DHL', cost: 19 }
            ],
            freeShippingThreshold: 250,
            discountCodes: [
                { code: 'DROP15', type: 'percent', value: 15, active: true, description: 'Pierwsze zamówienie (-15%)' },
                { code: 'VINYL20', type: 'percent', value: 20, active: false, description: 'Black Week (nieaktywny)' },
                { code: 'TUBA10', type: 'amount', value: 10, active: true, description: '-10 zł na dowolne zamówienie' }
            ],
            categories: [
                { id: 'polski-rap', label: 'Polski Rap' },
                { id: 'us-hip-hop', label: 'US Hip-Hop' },
                { id: 'rnb-soul', label: 'R&B / Soul' },
                { id: 'klasyki', label: 'Klasyki' }
            ],
            updatedAt: nowISO()
        };
    }

    function seedProducts() {
        const P = (id, title, artist, category, badge, basePrice, cover, tag, releaseDate, duration, explicit, palette, tracklist, created) => ({
            id, slug: slugify(`${artist}-${title}`), title, artist, category, badge, basePrice,
            coverImage: `preset:${cover}`, graffitiTag: tag, releaseDate, duration, explicit,
            tracklist, palette, isActive: true, salesCount: 0, createdAt: daysAgo(created)
        });
        return [
            P(1, 'RIOTT', 'OTSOCHODZI, LOHLEQ', 'polski-rap', 'BESTSELLER', 129, 'riott', 'TRK-001 // WAW', 'September 17, 2026', '40m 36s', true,
                ['#71717A', '#111113', '#15803D', '#1D4ED8'],
                ['01. INTTRO', '02. WIĘCEJ NIEBA', '03. za tten rap', '04. CHCĘ CIĘ CAŁOWAĆ I SŁUCHAĆ KING...',
                    '05. juttro zaczyna się tu sezon', '06. RIOTT', '07. NIENAWIDZĘ WARSZAWY', '08. OBJEŻDŻAMY BLOK',
                    '09. ceha joint 3 (skitt)', '10. SŁOWA BOLĄ', '11. HALO?', '12. rozkołysz się',
                    '13. wszysttko co mam zawdzięczam sobie...', '14. GIŃ ZA MNIE', '15. cla', '16. NIC NIE MIJA'], 70),
            P(2, 'LATARNIE WSZĘDZIE DAWNO ZGASŁY', 'TACO HEMINGWAY', 'polski-rap', 'BESTSELLER', 129, 'latarnie', 'TRK-002 // NOC', 'July 14, 2024', '48m 12s', true,
                ['#0F172A', '#1E293B', '#F59E0B', '#D97706'],
                ['01. NOCNY EXPRESS', '02. ŻOLIBORZ 03:40', '03. LATARNIE', '04. CAFE BELGA II',
                    '05. DESZCZ NA BETONIE', '06. OSTATNI TRAMWAJ', '07. WISŁOSTRADA', '08. ŚWIT',
                    '09. BEZSENNOŚĆ', '10. LIST Z PARYŻA', '11. POWRÓT', '12. EPILOG'], 68),
            P(3, 'BLONDE', 'FRANK OCEAN', 'rnb-soul', 'BESTSELLER', 129, 'blonde', 'TRK-003 // BLND', 'August 20, 2016', '60m 08s', true,
                ['#10B981', '#18181B', '#E2E8F0', '#F97316'],
                ['01. Nikes', '02. Ivy', '03. Pink + White', '04. Be Yourself', '05. Solo', '06. Skyline To',
                    '07. Self Control', '08. Good Guy', '09. Nights', '10. Solo (Reprise)', '11. Pretty Sweet',
                    '12. Facebook Story', '13. Close to You', '14. White Ferrari', '15. Seigfried', '16. Godspeed'], 66),
            P(4, 'IGOR', 'TYLER, THE CREATOR', 'us-hip-hop', '', 129, 'igor', 'TRK-004 // GOLF', 'May 17, 2019', '39m 43s', true,
                ['#F4A6B8', '#18181B', '#E4E4E7', '#71717A'],
                ["01. IGOR'S THEME", '02. EARFQUAKE', '03. I THINK', '04. BOYFRIEND', '05. RUNNING OUT OF TIME',
                    '06. NEW MAGIC WAND', '07. A BOY IS A GUN*', '08. PUPPET', "09. WHAT'S GOOD",
                    '10. GONE, GONE / THANK YOU', "11. I DON'T LOVE YOU ANYMORE", '12. ARE WE STILL FRIENDS?'], 60),
            P(5, 'GOOD KID, M.A.A.D CITY', 'KENDRICK LAMAR', 'klasyki', 'KLASYK', 139, 'gkmc', 'TRK-005 // CPT', 'October 22, 2012', '68m 23s', true,
                ['#292524', '#78716C', '#A8A29E', '#D6D3D1'],
                ['01. Sherane a.k.a Master Splinter', "02. Bitch, Don't Kill My Vibe", '03. Backseat Freestyle',
                    '04. The Art of Peer Pressure', '05. Money Trees', '06. Poetic Justice', '07. good kid', '08. m.A.A.d city',
                    '09. Swimming Pools (Drank)', '10. Sing About Me, I’m Dying of Thirst', '11. Real', '12. Compton'], 58),
            P(6, 'ASTROWORLD', 'TRAVIS SCOTT', 'us-hip-hop', '', 129, 'astro', 'TRK-006 // HTX', 'August 3, 2018', '58m 42s', true,
                ['#140F24', '#F59E0B', '#A855F7', '#EF4444'],
                ['01. STARGAZING', '02. CAROUSEL', '03. SICKO MODE', '04. R.I.P. SCREW', '05. STOP TRYING TO BE GOD',
                    '06. NO BYSTANDERS', '07. SKELETONS', '08. WAKE UP', '09. 5% TINT', '10. NC-17', '11. ASTROTHUNDER',
                    '12. YOSEMITE', '13. CAN’T SAY', '14. WHO? WHAT!', '15. BUTTERFLY EFFECT', '16. COFFEE BEAN'], 45),
            P(7, 'MAŁOMIASTECZKOWY', 'DAWID PODSIADŁO', 'klasyki', '', 119, 'retro', 'TRK-007 // DBR', 'October 19, 2018', '41m 15s', false,
                ['#2D4A43', '#C2593F', '#E5D7C1', '#18181B'],
                ['01. Cantate Tutti', '02. Dżins', '03. Małomiasteczkowy', '04. Najnowszy klip', '05. Trofea',
                    '06. Nie ma fal', '07. Lis', '08. Co mówimy?', '09. Nie kłami', '10. Matylda'], 40),
            P(8, 'UTOPIA', 'TRAVIS SCOTT', 'us-hip-hop', 'NOWOŚĆ', 129, 'utopia', 'TRK-008 // CIRCUS', 'July 28, 2023', '73m 27s', true,
                ['#121215', '#E4E4E7', '#71717A', '#10B981'],
                ['01. HYAENA', '02. THANK GOD', '03. MODERN JAM', '04. MY EYES', '05. GOD’S COUNTRY', '06. SIRENS',
                    '07. MELTDOWN', '08. FE!N', '09. DELRESTO (ECHOES)', '10. I KNOW ?', '11. TOPIA TWINS',
                    '12. CIRCUS MAXIMUS', '13. PARASAIL', '14. SKITZO', '15. LOST FOREVER', '16. TELEKINESIS'], 20)
        ];
    }

    function seedCustomers() {
        const C = (n, firstName, lastName, email, phone, street, zip, city, paczkomatId, consent, notes, created, extra = []) => ({
            id: `cus_${String(n).padStart(4, '0')}`, firstName, lastName, email, phone,
            defaultAddress: { street, zip, city, paczkomatId },
            addresses: [
                { id: `adr_${n}a`, label: 'Paczkomat', type: 'paczkomat', street: '', zip: '', city, paczkomatId },
                { id: `adr_${n}b`, label: 'Dom', type: 'kurier', street, zip, city, paczkomatId: '' },
                ...extra
            ],
            marketingConsent: consent, notes, createdAt: daysAgo(created)
        });
        return [
            C(1, 'Anna', 'Kowalska', 'anna.kowalska@example.pl', '+48 500 100 200', 'ul. Długa 12/4', '80-827', 'Gdańsk', 'GDA01M', true,
                'Stała klientka — polski rap, zawsze czarna rama. Wysłać próbnik papieru przy kolejnym zamówieniu.', 62,
                [{ id: 'adr_1c', label: 'Biuro', type: 'kurier', street: 'al. Grunwaldzka 472', zip: '80-309', city: 'Gdańsk', paczkomatId: '' }]),
            C(2, 'Piotr', 'Nowak', 'piotr.nowak@example.pl', '+48 501 200 300', 'ul. Marszałkowska 10/22', '00-590', 'Warszawa', 'WAW22N', false,
                'Zamawia na prezenty firmowe — pytał o fakturę zbiorczą.', 55),
            C(3, 'Karolina', 'Wiśniewska', 'karolina.w@example.pl', '+48 502 300 400', 'ul. Floriańska 5', '31-019', 'Kraków', 'KRA10A', true,
                'Projekt własny z kreatora — bardzo zadowolona, zostawiła opinię.', 48),
            C(4, 'Michał', 'Zieliński', 'm.zielinski@example.pl', '+48 503 400 500', 'ul. Świdnicka 3/1', '50-066', 'Wrocław', 'WRO05B', false, '', 40),
            C(5, 'Julia', 'Lewandowska', 'julia.lew@example.pl', '+48 504 500 600', 'ul. Półwiejska 8', '61-888', 'Poznań', 'POZ12C', true,
                'Reklamacja (porysowana plexi) — wymieniona rama, zwrot dopłaty.', 30),
            C(6, 'Bartek', 'Mazur', 'bartek.mazur@example.pl', '+48 505 600 700', 'ul. Świętojańska 21', '81-372', 'Gdynia', 'GDY03D', false, '', 12)
        ];
    }

    function seedOrders(products, settings, customers) {
        const custom1 = {
            title: 'NOCNE NAGRANIA', artist: 'KAROLINA W. & PRZYJACIELE', releaseDate: 'June 21, 2026', duration: '38m 04s',
            explicit: false, coverType: 'latarnie', customImageUrl: null, graffitiTag: 'CUSTOM // KRK',
            palette: ['#0F172A', '#F59E0B', '#FDE68A', '#1E293B'],
            tracklist: ['01. WSTĘP', '02. TRAMWAJ 52', '03. KAZIMIERZ 2AM', '04. WISŁA', '05. ŚWIATŁA', '06. OUTRO']
        };
        const custom2 = {
            title: 'MŁODY WILK', artist: 'BARTEK M.', releaseDate: 'November 1, 2026', duration: '42m 18s',
            explicit: true, coverType: 'astro', customImageUrl: null, graffitiTag: 'CUSTOM // GDY',
            palette: ['#140F24', '#F59E0B', '#A855F7', '#EF4444'],
            tracklist: ['01. INTRO (NOCNY LOT)', '02. ŚWIATŁA MIASTA', '03. BETON I CHROM', '04. BEZ SNU', '05. 808 HEARTBEAT', '06. OUTRO // 2026']
        };
        // [customerIdx, dni temu, godzina, pozycje[[productId|'custom1'|'custom2', size, frame, qty]], status, płatność, kod, metoda, tracking, notatka]
        const rows = [
            [0, 26, 10, [[1, '50x70', 'black', 1]], 'Dostarczone', 'Opłacone', '', 'paczkomat', 'INP-6200 1834 9921', ''],
            [1, 22, 15, [[5, '70x100', 'black', 1], [3, '50x70', 'black', 1]], 'Dostarczone', 'Opłacone', '', 'kurier', 'DPD-0004 1290 3381', 'Prezent firmowy — bez paragonu w paczce.'],
            [2, 19, 18, [['custom1', '50x70', 'white', 1]], 'Dostarczone', 'Opłacone', 'DROP15', 'paczkomat', 'INP-6200 1835 1042', 'Projekt własny — sprawdzić rozdzielczość okładki.'],
            [4, 15, 9, [[3, '30x40', 'white', 2]], 'Anulowane', 'Zwrot', '', 'kurier', '', 'Klientka anulowała przed drukiem — zwrot środków.'],
            [3, 13, 20, [[6, '50x70', 'none', 1], [8, '50x70', 'none', 1]], 'Dostarczone', 'Opłacone', '', 'paczkomat', 'INP-6200 1840 7714', ''],
            [0, 10, 11, [[2, '30x40', 'none', 1], [7, '30x40', 'none', 1]], 'Dostarczone', 'Opłacone', '', 'paczkomat', 'INP-6200 1843 0057', ''],
            [4, 8, 13, [[4, '70x100', 'white', 1]], 'Wysłane', 'Opłacone', 'TUBA10', 'kurier', 'DPD-0004 1301 7765', ''],
            [1, 6, 16, [[1, '30x40', 'none', 3]], 'Wysłane', 'Opłacone', '', 'kurier', 'DPD-0004 1302 1180', ''],
            [5, 4, 19, [['custom2', '70x100', 'black', 1]], 'W druku', 'Opłacone', '', 'paczkomat', '', 'Własny projekt — druk 70×100, rama czarna.'],
            [2, 3, 12, [[8, '50x70', 'white', 1], [6, '30x40', 'none', 1]], 'W druku', 'Opłacone', 'DROP15', 'paczkomat', '', ''],
            [3, 1, 21, [[2, '70x100', 'none', 1]], 'Nowe', 'Oczekuje', '', 'kurier', '', 'Czeka na przelew tradycyjny.'],
            [5, 0, 9, [[5, '50x70', 'black', 1], [1, '50x70', 'none', 1]], 'Nowe', 'Opłacone', '', 'paczkomat', '', '']
        ];
        const year = new Date().getFullYear();
        return rows.map((r, idx) => {
            const [ci, ago, hour, lines, status, pay, code, method, tracking, note] = r;
            const customer = customers[ci];
            const items = lines.map(([pid, size, frame, qty]) => {
                const isCustom = typeof pid === 'string';
                const product = isCustom ? null : products.find(p => p.id === pid);
                const design = pid === 'custom1' ? custom1 : pid === 'custom2' ? custom2 : null;
                return buildLineItem({ product, customDesign: design, size, frameOption: frame, quantity: qty }, settings);
            });
            const totals = computeTotals(items, code, method, settings);
            const createdAt = daysAgo(ago, hour, 15);
            const flow = ['Nowe', 'W druku', 'Wysłane', 'Dostarczone'];
            const history = [{ at: createdAt, field: 'orderStatus', value: 'Nowe', note: 'Zamówienie złożone w sklepie' }];
            if (pay === 'Opłacone' || pay === 'Zwrot') history.push({ at: shiftHours(createdAt, 0.2), field: 'paymentStatus', value: 'Opłacone', note: '' });
            if (status === 'Anulowane') {
                history.push({ at: shiftHours(createdAt, 20), field: 'orderStatus', value: 'Anulowane', note: '' });
                history.push({ at: shiftHours(createdAt, 22), field: 'paymentStatus', value: 'Zwrot', note: '' });
            } else {
                flow.slice(1, flow.indexOf(status) + 1).forEach((s, i) =>
                    history.push({ at: shiftHours(createdAt, 18 + i * 30), field: 'orderStatus', value: s, note: '' }));
            }
            const a = customer.defaultAddress;
            return {
                id: `ord_${String(idx + 1).padStart(4, '0')}`,
                orderNumber: `TRK-${year}-${String(31 + idx).padStart(4, '0')}`,
                customerId: customer.id,
                items,
                ...totals,
                discountCode: code,
                shippingMethod: method,
                paymentStatus: pay,
                orderStatus: status,
                trackingNumber: tracking,
                adminNote: note,
                shippingAddress: {
                    firstName: customer.firstName, lastName: customer.lastName, email: customer.email, phone: customer.phone,
                    street: method === 'kurier' ? a.street : '', zip: method === 'kurier' ? a.zip : '', city: a.city,
                    paczkomatId: method === 'paczkomat' ? a.paczkomatId : ''
                },
                statusHistory: history,
                createdAt,
                updatedAt: history[history.length - 1].at
            };
        });
    }

    function shiftHours(iso, h) {
        const t = new Date(new Date(iso).getTime() + h * 3600e3);
        const cap = Date.now();
        return new Date(Math.min(t.getTime(), cap)).toISOString();
    }

    function buildSeed() {
        const store_settings = seedSettings();
        const products = seedProducts();
        const customers = seedCustomers();
        const orders = seedOrders(products, store_settings, customers);
        const data = { meta: { schemaVersion: SCHEMA_VERSION, seededAt: nowISO() }, products, store_settings, customers, orders };
        recomputeSalesCounts(data);
        return data;
    }

    // ------------------------------------------------------------------
    //  CENNIK: plakat (produkt główny) + rama (płatny add-on)
    // ------------------------------------------------------------------
    function sizeAddon(sizeId, settings) {
        const s = (settings.sizes || []).find(x => x.id === sizeId);
        return s ? Number(s.addon) || 0 : 0;
    }

    function frameAddon(frameOption, sizeId, settings) {
        if (!frameOption || frameOption === 'none') return 0;
        const f = settings.frames && settings.frames[frameOption];
        if (!f) return 0;
        if (f.mode === 'perSize') return Number((f.perSize || {})[sizeId]) || 0;
        return Number(f.fixed) || 0;
    }

    /** Zwraca rozbicie ceny jednej sztuki. */
    function quote(basePrice, sizeId, frameOption, settings) {
        const posterUnitPrice = (Number(basePrice) || 0) + sizeAddon(sizeId, settings);
        const frameAddonPrice = frameAddon(frameOption, sizeId, settings);
        return { posterUnitPrice, frameAddonPrice, unitPrice: posterUnitPrice + frameAddonPrice };
    }

    function buildLineItem({ product = null, customDesign = null, size, frameOption = 'none', quantity = 1 }, settings) {
        const base = product ? product.basePrice : settings.customPosterBasePrice;
        const q = quote(base, size, frameOption, settings);
        return {
            productId: product ? product.id : null,
            customDesign: product ? null : clone(customDesign),
            title: product ? product.title : `WŁASNY PROJEKT: ${String(customDesign.title || '').toUpperCase()}`,
            artist: product ? product.artist : String(customDesign.artist || '').toUpperCase(),
            size,
            frameOption,
            posterUnitPrice: q.posterUnitPrice,
            frameAddonPrice: q.frameAddonPrice,
            quantity,
            lineTotal: q.unitPrice * quantity
        };
    }

    function findDiscount(code, settings) {
        const c = String(code || '').trim().toUpperCase();
        if (!c) return null;
        return (settings.discountCodes || []).find(d => d.code.toUpperCase() === c && d.active) || null;
    }

    function computeTotals(items, discountCode, shippingMethod, settings) {
        const subtotal = items.reduce((s, i) => s + i.lineTotal, 0);
        const d = findDiscount(discountCode, settings);
        let discountAmount = 0;
        if (d) discountAmount = d.type === 'amount' ? Math.min(subtotal, d.value) : Math.round(subtotal * d.value / 100);
        const afterDiscount = subtotal - discountAmount;
        const method = (settings.shippingMethods || []).find(m => m.id === shippingMethod) || settings.shippingMethods[0];
        const shippingCost = subtotal === 0 || afterDiscount >= settings.freeShippingThreshold ? 0 : Number(method.cost) || 0;
        return {
            subtotal,
            discountAmount,
            shippingCost,
            totalAmount: afterDiscount + shippingCost,
            postersAmount: items.reduce((s, i) => s + i.posterUnitPrice * i.quantity, 0),
            framesAmount: items.reduce((s, i) => s + i.frameAddonPrice * i.quantity, 0),
            discountValid: !!d
        };
    }

    // ------------------------------------------------------------------
    //  STAN, ZAPIS, SUBSKRYPCJE
    // ------------------------------------------------------------------
    let db = null;
    const listeners = new Set();

    function migrate(data) {
        // Uzupełnienie brakujących pól (np. po imporcie starszej kopii)
        const def = seedSettings();
        data.store_settings = { ...def, ...(data.store_settings || {}) };
        data.store_settings.frames = { ...def.frames, ...(data.store_settings.frames || {}) };
        data.customers.forEach(c => {
            c.addresses = c.addresses || [];
            c.defaultAddress = c.defaultAddress || { street: '', zip: '', city: '', paczkomatId: '' };
        });
        data.orders.forEach(o => {
            o.statusHistory = o.statusHistory || [{ at: o.createdAt, field: 'orderStatus', value: o.orderStatus, note: '' }];
            o.shippingAddress = o.shippingAddress || null;
            o.updatedAt = o.updatedAt || o.createdAt;
        });
        data.products.forEach(p => { if (p.explicit === undefined) p.explicit = true; });
        data.meta = { ...(data.meta || {}), schemaVersion: SCHEMA_VERSION };
        return data;
    }

    function load() {
        try {
            const raw = localStorage.getItem(STORAGE_KEY);
            if (raw) {
                const parsed = JSON.parse(raw);
                if (validate(parsed).ok) { db = migrate(parsed); return; }
            }
        } catch (e) { /* uszkodzone dane -> seed */ }
        db = buildSeed();
        persist();
    }

    function persist() {
        try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
            return true;
        } catch (e) {
            console.error('[TRK_DB] Nie udało się zapisać bazy (limit localStorage?)', e);
            return false;
        }
    }

    function commit(reason) {
        recomputeSalesCounts(db);
        const ok = persist();
        listeners.forEach(fn => { try { fn(reason); } catch (e) { console.error(e); } });
        return ok;
    }

    function subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); }

    // Synchronizacja między kartami (sklep <-> admin)
    window.addEventListener('storage', (e) => {
        if (e.key !== STORAGE_KEY) return;
        load();
        listeners.forEach(fn => { try { fn('external'); } catch (err) { console.error(err); } });
    });

    function recomputeSalesCounts(data) {
        data.products.forEach(p => { p.salesCount = 0; });
        data.orders.filter(o => o.orderStatus !== 'Anulowane').forEach(o => o.items.forEach(i => {
            const p = data.products.find(x => x.id === i.productId);
            if (p) p.salesCount += i.quantity;
        }));
    }

    // ------------------------------------------------------------------
    //  CRUD: generyczne + domenowe
    // ------------------------------------------------------------------
    const all = (table) => db[table];
    const get = (table, id) => (db[table] || []).find(r => r[TABLES[table].pk] === id) || null;

    function upsertProduct(data) {
        let p = data.id != null ? get('products', data.id) : null;
        if (!p) {
            p = {
                id: Math.max(0, ...db.products.map(x => x.id)) + 1, slug: '', title: '', artist: '', category: db.store_settings.categories[0].id,
                badge: '', basePrice: 129, coverImage: 'preset:utopia', graffitiTag: '', releaseDate: '', duration: '', explicit: true,
                tracklist: [], palette: ['#18181B', '#71717A', '#E4E4E7', '#10B981'], isActive: true, salesCount: 0, createdAt: nowISO()
            };
            db.products.push(p);
        }
        Object.assign(p, data, { id: p.id });
        p.basePrice = Math.max(0, Math.round(Number(p.basePrice) || 0));
        p.slug = uniqueSlug(p.slug || slugify(`${p.artist}-${p.title}`), p.id);
        commit('products');
        return p;
    }

    function uniqueSlug(slug, id) {
        let s = slugify(slug), n = 2;
        while (db.products.some(p => p.slug === s && p.id !== id)) s = `${slugify(slug)}-${n++}`;
        return s;
    }

    function duplicateProduct(id) {
        const src = get('products', id);
        if (!src) return null;
        const copy = clone(src);
        delete copy.id;
        copy.title = `${src.title} (kopia)`;
        copy.slug = '';
        copy.isActive = false;
        copy.createdAt = nowISO();
        return upsertProduct(copy);
    }

    function deleteProduct(id) {
        const used = db.orders.some(o => o.items.some(i => i.productId === id));
        if (used) return { ok: false, reason: 'Plakat występuje w zamówieniach — możesz go tylko ukryć (isActive = false).' };
        db.products = db.products.filter(p => p.id !== id);
        commit('products');
        return { ok: true };
    }

    function updateSettings(patch) {
        Object.assign(db.store_settings, patch, { updatedAt: nowISO() });
        commit('store_settings');
        return db.store_settings;
    }

    function findCustomerByEmail(email) {
        const e = normEmail(email);
        return db.customers.find(c => normEmail(c.email) === e) || null;
    }

    function updateCustomer(id, patch) {
        const c = get('customers', id);
        if (!c) return null;
        Object.assign(c, patch, { id: c.id });
        commit('customers');
        return c;
    }

    function addressKey(a) {
        return a.type === 'paczkomat'
            ? `p|${String(a.paczkomatId || '').toUpperCase()}`
            : `k|${String(a.street || '').toLowerCase()}|${String(a.zip || '')}|${String(a.city || '').toLowerCase()}`;
    }

    function saveCustomerAddress(customerId, address, makeDefault = false) {
        const c = get('customers', customerId);
        if (!c) return null;
        const key = addressKey(address);
        let existing = c.addresses.find(a => addressKey(a) === key);
        if (!existing) {
            existing = { id: uid('adr'), label: address.label || (address.type === 'paczkomat' ? `Paczkomat ${address.paczkomatId}` : 'Adres'), ...address };
            c.addresses.push(existing);
        }
        if (makeDefault) {
            c.defaultAddress = address.type === 'paczkomat'
                ? { ...c.defaultAddress, paczkomatId: address.paczkomatId, city: c.defaultAddress.city || address.city || '' }
                : { ...c.defaultAddress, street: address.street, zip: address.zip, city: address.city };
        }
        commit('customers');
        return existing;
    }

    function removeCustomerAddress(customerId, addressId) {
        const c = get('customers', customerId);
        if (!c) return;
        c.addresses = c.addresses.filter(a => a.id !== addressId);
        commit('customers');
    }

    function nextOrderNumber() {
        const year = new Date().getFullYear();
        const max = db.orders
            .filter(o => o.orderNumber.startsWith(`TRK-${year}-`))
            .reduce((m, o) => Math.max(m, parseInt(o.orderNumber.split('-')[2], 10) || 0), 0);
        return `TRK-${year}-${String(max + 1).padStart(4, '0')}`;
    }

    /**
     * Składa zamówienie: dopasowuje/tworzy klienta po e-mailu, przelicza ceny po stronie Store'a
     * (nie ufamy cenom z koszyka) i zapisuje rekord w `orders`.
     * cartLines: [{ productId | customDesign, size, frameOption, quantity }]
     */
    function placeOrder({ customer, address, shippingMethod, discountCode, cartLines, saveAddress = true, marketingConsent }) {
        const S = db.store_settings;
        const email = normEmail(customer.email);
        if (!email) throw new Error('Brak adresu e-mail');
        if (!cartLines.length) throw new Error('Koszyk jest pusty');

        // 1. CUSTOMERS — dopasowanie po e-mailu (create or update)
        let c = findCustomerByEmail(email);
        const isNew = !c;
        if (!c) {
            const n = db.customers.length + 1;
            c = {
                id: `cus_${String(n).padStart(4, '0')}_${Math.random().toString(36).slice(2, 5)}`,
                firstName: '', lastName: '', email, phone: '',
                defaultAddress: { street: '', zip: '', city: '', paczkomatId: '' },
                addresses: [], marketingConsent: false, notes: '', createdAt: nowISO()
            };
            db.customers.push(c);
        }
        c.firstName = customer.firstName || c.firstName;
        c.lastName = customer.lastName || c.lastName;
        c.phone = customer.phone || c.phone;
        if (typeof marketingConsent === 'boolean') c.marketingConsent = marketingConsent || c.marketingConsent;

        const addr = { type: shippingMethod, street: '', zip: '', city: '', paczkomatId: '', ...address };
        if (saveAddress || isNew) {
            const key = addressKey(addr);
            if (!c.addresses.some(a => addressKey(a) === key)) {
                c.addresses.push({ id: uid('adr'), label: addr.type === 'paczkomat' ? `Paczkomat ${addr.paczkomatId}` : 'Adres dostawy', ...addr });
            }
            if (addr.type === 'paczkomat') c.defaultAddress = { ...c.defaultAddress, paczkomatId: addr.paczkomatId };
            else c.defaultAddress = { ...c.defaultAddress, street: addr.street, zip: addr.zip, city: addr.city };
        }

        // 2. ORDERS — przeliczenie pozycji
        const items = cartLines.map(l => {
            const product = l.productId != null ? get('products', l.productId) : null;
            if (l.productId != null && !product) throw new Error('Produkt niedostępny');
            return buildLineItem({ product, customDesign: l.customDesign, size: l.size, frameOption: l.frameOption, quantity: l.quantity }, S);
        });
        const code = findDiscount(discountCode, S) ? String(discountCode).toUpperCase() : '';
        const t = computeTotals(items, code, shippingMethod, S);
        const createdAt = nowISO();
        const order = {
            id: uid('ord'),
            orderNumber: nextOrderNumber(),
            customerId: c.id,
            items,
            subtotal: t.subtotal,
            discountCode: code,
            discountAmount: t.discountAmount,
            shippingMethod,
            shippingCost: t.shippingCost,
            totalAmount: t.totalAmount,
            paymentStatus: 'Oczekuje',
            orderStatus: 'Nowe',
            trackingNumber: '',
            adminNote: '',
            shippingAddress: { firstName: c.firstName, lastName: c.lastName, email: c.email, phone: c.phone, ...addr },
            statusHistory: [{ at: createdAt, field: 'orderStatus', value: 'Nowe', note: 'Zamówienie złożone w sklepie' }],
            createdAt,
            updatedAt: createdAt
        };
        db.orders.push(order);
        commit('orders');
        return { order, customer: c, isNewCustomer: isNew };
    }

    /** Symulacja płatności online (demo): Oczekuje -> Opłacone */
    function markPaid(orderId) {
        return updateOrder(orderId, { paymentStatus: 'Opłacone' }, 'Płatność online potwierdzona');
    }

    function updateOrder(id, patch, note = '') {
        const o = get('orders', id);
        if (!o) return null;
        const at = nowISO();
        ['orderStatus', 'paymentStatus'].forEach(f => {
            if (patch[f] && patch[f] !== o[f]) o.statusHistory.push({ at, field: f, value: patch[f], note });
        });
        Object.assign(o, patch, { id: o.id, updatedAt: at });
        commit('orders');
        return o;
    }

    function findOrderForGuest(orderNumber, email) {
        const n = String(orderNumber || '').trim().toUpperCase().replace(/^#/, '');
        const o = db.orders.find(x => x.orderNumber.toUpperCase() === n);
        if (!o) return null;
        const c = get('customers', o.customerId);
        return c && normEmail(c.email) === normEmail(email) ? o : null;
    }

    // ------------------------------------------------------------------
    //  ANALITYKA
    // ------------------------------------------------------------------
    const isRevenue = (o) => o.orderStatus !== 'Anulowane' && o.paymentStatus !== 'Zwrot';

    function orderSplit(o) {
        let posters = 0, frames = 0, black = 0, white = 0;
        o.items.forEach(i => {
            posters += i.posterUnitPrice * i.quantity;
            frames += i.frameAddonPrice * i.quantity;
            if (i.frameOption === 'black') black += i.quantity;
            if (i.frameOption === 'white') white += i.quantity;
        });
        return { posters, frames, black, white, hasFrame: black + white > 0 };
    }

    function customerStats(customerId) {
        const orders = db.orders.filter(o => o.customerId === customerId);
        const valid = orders.filter(isRevenue);
        return {
            ordersCount: valid.length,
            allOrdersCount: orders.length,
            ltv: valid.reduce((s, o) => s + o.totalAmount, 0),
            lastOrderAt: orders.map(o => o.createdAt).sort().pop() || null
        };
    }

    function productStats(productId) {
        let qty = 0, revenue = 0, framed = 0;
        db.orders.filter(isRevenue).forEach(o => o.items.forEach(i => {
            if (i.productId !== productId) return;
            qty += i.quantity;
            revenue += i.lineTotal;
            if (i.frameOption !== 'none') framed += i.quantity;
        }));
        return { qty, revenue, framed };
    }

    // ------------------------------------------------------------------
    //  EKSPORT / IMPORT
    // ------------------------------------------------------------------
    function exportAll() {
        return { meta: { app: 'TRACKLIST // STUDIO', schemaVersion: SCHEMA_VERSION, exportedAt: nowISO() }, ...clone(stripMeta(db)) };
    }
    function stripMeta(d) { const { meta, ...rest } = d; return rest; }

    /** Spłaszcza `orders.items` do tabeli `order_items` (relacja 1:N). */
    function orderItemsTable() {
        const rows = [];
        db.orders.forEach(o => o.items.forEach((i, idx) => rows.push({
            orderId: o.id, orderNumber: o.orderNumber, position: idx + 1, productId: i.productId,
            isCustomDesign: !!i.customDesign, title: i.title, size: i.size, frameOption: i.frameOption,
            posterUnitPrice: i.posterUnitPrice, frameAddonPrice: i.frameAddonPrice, quantity: i.quantity, lineTotal: i.lineTotal
        })));
        return rows;
    }

    function toCSV(rows) {
        rows = Array.isArray(rows) ? rows : [rows];
        const headers = [...new Set(rows.flatMap(r => Object.keys(r)))];
        const cell = (v) => {
            const s = v === null || v === undefined ? '' : typeof v === 'object' ? JSON.stringify(v) : String(v);
            return /[",;\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
        };
        return '﻿' + [headers.join(','), ...rows.map(r => headers.map(h => cell(r[h])).join(','))].join('\r\n');
    }

    const snake = (k) => k.replace(/[A-Z]/g, m => '_' + m.toLowerCase());
    function sqlVal(v) {
        if (v === null || v === undefined || v === '') return 'null';
        if (typeof v === 'number') return String(v);
        if (typeof v === 'boolean') return v ? 'true' : 'false';
        if (typeof v === 'object') return `'${JSON.stringify(v).replace(/'/g, "''")}'::jsonb`;
        return `'${String(v).replace(/'/g, "''")}'`;
    }
    function insert(table, row) {
        const keys = Object.keys(row);
        return `insert into ${table} (${keys.map(snake).join(', ')}) values (${keys.map(k => sqlVal(row[k])).join(', ')});`;
    }

    /** Dane bieżącej bazy jako INSERT-y zgodne ze schema.sql. */
    function toSQLInserts() {
        const S = db.store_settings;
        const out = ['-- TRACKLIST // STUDIO — seed / zrzut danych (' + nowISO() + ')', 'begin;'];
        S.categories.forEach((c, i) => out.push(insert('categories', { id: c.id, label: c.label, sortOrder: i })));
        out.push(insert('store_settings', {
            id: 1, currency: S.currency, sizes: S.sizes, frames: S.frames, customPosterBasePrice: S.customPosterBasePrice,
            shippingMethods: S.shippingMethods, freeShippingThreshold: S.freeShippingThreshold
        }));
        S.discountCodes.forEach(d => out.push(insert('discount_codes', d)));
        db.products.forEach(p => out.push(insert('products', p)));
        db.customers.forEach(c => {
            const { addresses, ...row } = c;
            out.push(insert('customers', row));
            addresses.forEach(a => {
                const { id, label, type, street, zip, city, paczkomatId } = a;
                out.push(insert('customer_addresses', { id, customerId: c.id, label, type, street, zip, city, paczkomatId }));
            });
        });
        db.orders.forEach(o => {
            const { items, statusHistory, ...row } = o;
            out.push(insert('orders', row));
            items.forEach(i => {
                const { lineTotal, artist, ...it } = i; // line_total = kolumna generowana
                out.push(insert('order_items', { orderId: o.id, ...it }));
            });
            statusHistory.forEach(h => out.push(insert('order_status_history', { orderId: o.id, ...h })));
        });
        out.push("select setval(pg_get_serial_sequence('products','id'), (select max(id) from products));", 'commit;');
        return out.join('\n');
    }

    function validate(data) {
        const errors = [];
        if (!data || typeof data !== 'object') return { ok: false, errors: ['Plik nie zawiera obiektu JSON'] };
        ['products', 'customers', 'orders'].forEach(t => { if (!Array.isArray(data[t])) errors.push(`Brak tabeli „${t}” (tablica)`); });
        if (!data.store_settings || typeof data.store_settings !== 'object') errors.push('Brak tabeli „store_settings”');
        if (!errors.length) {
            const custIds = new Set(data.customers.map(c => c.id));
            const orphan = data.orders.filter(o => !custIds.has(o.customerId));
            if (orphan.length) errors.push(`${orphan.length} zamówień wskazuje na nieistniejącego klienta (FK customerId)`);
            const badFrame = data.orders.some(o => (o.items || []).some(i => !FRAME_OPTIONS.includes(i.frameOption)));
            if (badFrame) errors.push('Nieprawidłowa wartość frameOption (dozwolone: none | black | white)');
        }
        return { ok: errors.length === 0, errors };
    }

    function importAll(data) {
        const v = validate(data);
        if (!v.ok) return v;
        db = migrate(clone(data));
        commit('import');
        return { ok: true, errors: [] };
    }

    function reset() {
        db = buildSeed();
        commit('reset');
    }

    function storageBytes() {
        try { return new Blob([localStorage.getItem(STORAGE_KEY) || '']).size; } catch (e) { return 0; }
    }

    load();

    return {
        STORAGE_KEY, SCHEMA_VERSION, TABLES, TABLE_NAMES, SQL_SCHEMA,
        ORDER_STATUSES, PAYMENT_STATUSES, FRAME_OPTIONS,
        get settings() { return db.store_settings; },
        all, get, subscribe, reload: load,
        // cennik
        quote: (base, size, frame) => quote(base, size, frame, db.store_settings),
        frameAddon: (frame, size) => frameAddon(frame, size, db.store_settings),
        sizeAddon: (size) => sizeAddon(size, db.store_settings),
        buildLineItem: (args) => buildLineItem(args, db.store_settings),
        computeTotals: (items, code, method) => computeTotals(items, code, method, db.store_settings),
        findDiscount: (code) => findDiscount(code, db.store_settings),
        // produkty / ustawienia
        upsertProduct, duplicateProduct, deleteProduct, updateSettings, slugify,
        // klienci
        findCustomerByEmail, updateCustomer, saveCustomerAddress, removeCustomerAddress,
        // zamówienia
        placeOrder, updateOrder, markPaid, findOrderForGuest, nextOrderNumber,
        // analityka
        isRevenue, orderSplit, customerStats, productStats,
        // narzędzia
        exportAll, orderItemsTable, toCSV, toSQLInserts, validate, importAll, reset, storageBytes
    };
})();
