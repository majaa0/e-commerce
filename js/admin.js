/* =====================================================================
   TRACKLIST // STUDIO — Panel administratora (CMS / OMS / CRM)
   Wszystkie dane: TRK_DB (js/db.js). Zmiany widoczne w sklepie na żywo.
   ===================================================================== */

// ---------- 0. NARZĘDZIA ----------
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const zl = (n) => `${Math.round(n).toLocaleString('pl-PL')} zł`;
const fmtDate = (iso) => iso ? new Date(iso).toLocaleDateString('pl-PL', { day: '2-digit', month: 'short', year: 'numeric' }) : '—';
const fmtDateTime = (iso) => iso ? new Date(iso).toLocaleString('pl-PL', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }) : '—';
const daysSince = (iso) => Math.floor((Date.now() - new Date(iso).getTime()) / 864e5);
const S = () => TRK_DB.settings;
const sizeLabel = (id) => (S().sizes.find(s => s.id === id) || { label: id }).label;
const catLabel = (id) => (S().categories.find(c => c.id === id) || { label: id || '—' }).label;
const customerName = (id) => { const c = TRK_DB.get('customers', id); return c ? `${c.firstName} ${c.lastName}` : '— usunięty —'; };
const FRAME_TXT = { none: 'Sam plakat', black: 'Plakat + czarna rama', white: 'Plakat + biała rama' };

let toastT;
function toast(msg) {
    $('toast-message').textContent = msg;
    $('toast').classList.remove('opacity-0', 'translate-y-4');
    clearTimeout(toastT);
    toastT = setTimeout(() => $('toast').classList.add('opacity-0', 'translate-y-4'), 2600);
}

function download(name, content, type) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([content], { type }));
    a.download = name;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
}

const STATUS_STYLE = {
    'Nowe': 'bg-sky-500/15 text-sky-700 dark:text-sky-300', 'W druku': 'bg-amber-500/15 text-amber-700 dark:text-amber-300',
    'Wysłane': 'bg-violet-500/15 text-violet-700 dark:text-violet-300', 'Dostarczone': 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300',
    'Anulowane': 'bg-rose-500/15 text-rose-700 dark:text-rose-300', 'Oczekuje': 'bg-amber-500/15 text-amber-700 dark:text-amber-300',
    'Opłacone': 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300', 'Zwrot': 'bg-rose-500/15 text-rose-700 dark:text-rose-300'
};
const badge = (s, cls) => `<span class="inline-flex items-center px-2 py-0.5 rounded-full font-mono text-[10px] font-bold whitespace-nowrap ${cls || STATUS_STYLE[s] || 'bg-zinc-500/15'}">${esc(s)}</span>`;
function frameBadge(f) {
    if (f === 'black') return badge('+ CZARNA RAMA', 'bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-950');
    if (f === 'white') return badge('+ BIAŁA RAMA', 'bg-white text-zinc-900 ring-1 ring-zinc-300');
    return badge('SAM PLAKAT', 'bg-zinc-500/15 text-zinc-600 dark:text-zinc-300');
}
function itemPoster(i) {
    if (i.customDesign) return posterFromDesign(i.customDesign);
    const p = TRK_DB.get('products', i.productId);
    return p ? posterFromProduct(p) : '';
}
function framed(svg, frame, w = 'w-16') {
    return `<div class="${w} shrink-0 ${FRAME_STYLES[frame].frameClass.replace('sm:p-2.5', '').replace('p-2', 'p-1')} shadow-poster-light dark:shadow-poster-dark">${svg}</div>`;
}
const kpi = (label, value, sub = '', extra = '') => `
    <div class="card p-5">
        <div class="eyebrow">${label}</div>
        <div class="font-display text-[28px] leading-tight font-bold mt-1.5 tabular-nums">${value}</div>
        <div class="text-[11px] text-zinc-500 mt-1 leading-snug">${sub}</div>${extra}
    </div>`;

// ---------- 1. MOTYW ----------
try { if (localStorage.getItem('trk_theme') === '"light"') document.documentElement.classList.remove('dark'); } catch (e) { }
['theme-toggle', 'theme-toggle-lg'].forEach(id => $(id).addEventListener('click', () => {
    document.documentElement.classList.toggle('dark');
    try { localStorage.setItem('trk_theme', JSON.stringify(document.documentElement.classList.contains('dark') ? 'dark' : 'light')); } catch (e) { }
}));

// ---------- 2. ROUTING / NAWIGACJA ----------
const TABS = {
    dashboard: { label: 'Dashboard', eyebrow: '01 // ANALITYKA', title: 'Dashboard analityczny', icon: 'M3 13h8V3H3v10zm0 8h8v-6H3v6zm10 0h8V11h-8v10zm0-18v6h8V3h-8z', render: renderDashboard },
    produkty: { label: 'Produkty & Cennik', eyebrow: '02 // CMS', title: 'Produkty & cennik opraw', icon: 'M4 5h16v14H4zM8 9h8M8 13h5', render: renderProducts },
    zamowienia: { label: 'Zamówienia', eyebrow: '03 // OMS', title: 'Zamówienia', icon: 'M16 11V7a4 4 0 00-8 0v4M5 9h14l1 12H4L5 9z', render: renderOrders },
    klienci: { label: 'Klienci', eyebrow: '04 // CRM', title: 'Klienci', icon: 'M17 20h5v-2a3 3 0 00-5.4-1.8M9 20H2v-2a3 3 0 015.4-1.8M15 7a3 3 0 11-6 0 3 3 0 016 0z', render: renderCustomers },
    baza: { label: 'Baza danych', eyebrow: '05 // NARZĘDZIA', title: 'Baza danych & narzędzia', icon: 'M4 7c0-1.7 3.6-3 8-3s8 1.3 8 3-3.6 3-8 3-8-1.3-8-3zm0 0v10c0 1.7 3.6 3 8 3s8-1.3 8-3V7M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3', render: renderDatabase }
};
let currentTab = 'dashboard';

function route() {
    const h = location.hash.replace('#', '');
    currentTab = TABS[h] ? h : 'dashboard';
    render();
}
window.addEventListener('hashchange', route);

function renderNav() {
    const newCount = TRK_DB.all('orders').filter(o => o.orderStatus === 'Nowe').length;
    $('nav').innerHTML = Object.entries(TABS).map(([id, t]) => `
        <a href="#${id}" class="shrink-0 flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-colors ${currentTab === id
            ? 'bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-950'
            : 'text-zinc-600 dark:text-zinc-300 hover:bg-gallery-elevated dark:hover:bg-studio-card'}">
            <svg class="w-4 h-4 shrink-0" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="${t.icon}"/></svg>
            <span class="whitespace-nowrap">${t.label}</span>
            ${id === 'zamowienia' && newCount ? `<span class="ml-auto font-mono text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-emerald-500 text-zinc-950">${newCount}</span>` : ''}
        </a>`).join('');
    const bytes = TRK_DB.storageBytes(), pct = Math.min(100, bytes / (5 * 1024 * 1024) * 100);
    $('storage-meter').innerHTML = `
        <div class="flex justify-between font-mono text-[10px] text-zinc-500"><span>localStorage · ${TRK_DB.STORAGE_KEY}</span><span>${(bytes / 1024).toFixed(0)} KB</span></div>
        <div class="mt-1.5 h-1 rounded-full bg-zinc-200 dark:bg-zinc-800 overflow-hidden"><div class="h-full bg-emerald-500" style="width:${Math.max(1, pct)}%"></div></div>`;
}

function render() {
    const t = TABS[currentTab];
    document.title = `${t.label} — TRACKLIST // ADMIN`;
    $('page-eyebrow').textContent = t.eyebrow;
    $('page-title').textContent = t.title;
    $('page-actions').innerHTML = '';
    renderNav();
    t.render();
}

// ---------- 3. DRAWER ----------
let drawerState = null; // { type, id }
function openDrawer({ eyebrow, title, body, actions = '', wide = false }) {
    $('drawer-eyebrow').innerHTML = eyebrow;
    $('drawer-title').innerHTML = title;
    $('drawer-body').innerHTML = body;
    $('drawer-actions').innerHTML = actions;
    $('drawer-panel').classList.toggle('max-w-2xl', !wide);
    $('drawer-panel').classList.toggle('max-w-5xl', wide);
    $('drawer').classList.remove('hidden');
    document.body.style.overflow = 'hidden';
}
function closeDrawer() {
    $('drawer').classList.add('hidden');
    document.body.style.overflow = '';
    drawerState = null;
}
document.addEventListener('keydown', e => { if (e.key === 'Escape') closeDrawer(); });

// =====================================================================
//  ZAKŁADKA 1: DASHBOARD
// =====================================================================
function revenueStats(orders) {
    const valid = orders.filter(TRK_DB.isRevenue);
    let posters = 0, frames = 0, shipping = 0, discounts = 0, withFrame = 0, black = 0, white = 0, none = 0, custom = 0;
    valid.forEach(o => {
        const s = TRK_DB.orderSplit(o);
        posters += s.posters; frames += s.frames; shipping += o.shippingCost; discounts += o.discountAmount;
        if (s.hasFrame) withFrame++;
        o.items.forEach(i => {
            if (i.frameOption === 'black') black += i.quantity;
            else if (i.frameOption === 'white') white += i.quantity;
            else none += i.quantity;
            if (i.customDesign) custom += i.quantity;
        });
    });
    const total = valid.reduce((s, o) => s + o.totalAmount, 0);
    return { valid, total, posters, frames, shipping, discounts, withFrame, black, white, none, custom, aov: valid.length ? total / valid.length : 0, frameShare: valid.length ? withFrame / valid.length * 100 : 0 };
}

function needsAction(o) {
    if (o.orderStatus === 'Anulowane' || o.orderStatus === 'Dostarczone') return null;
    if (o.paymentStatus === 'Oczekuje') return { label: 'Czeka na płatność', tone: 'amber', next: null };
    if (o.orderStatus === 'Nowe') return { label: 'Opłacone — przekaż do druku', tone: 'sky', next: 'W druku' };
    if (o.orderStatus === 'W druku' && daysSince(o.updatedAt) >= 2) return { label: `W druku od ${daysSince(o.updatedAt)} dni`, tone: 'amber', next: 'Wysłane' };
    if (o.orderStatus === 'Wysłane' && !o.trackingNumber) return { label: 'Brak listu przewozowego', tone: 'rose', next: null };
    return null;
}

function renderDashboard() {
    const orders = TRK_DB.all('orders');
    const st = revenueStats(orders);
    const cancelled = orders.filter(o => !TRK_DB.isRevenue(o)).length;
    $('page-actions').innerHTML = `<a href="sklep.html" target="_blank" class="btn-ghost">Podgląd sklepu ↗</a><a href="#zamowienia" class="btn">Wszystkie zamówienia →</a>`;

    const totalItems = st.black + st.white + st.none || 1;
    const mix = [['Sam plakat', st.none, 'bg-zinc-300 dark:bg-zinc-600'], ['Czarna rama', st.black, 'bg-zinc-900 dark:bg-zinc-100'], ['Biała rama', st.white, 'bg-white ring-1 ring-inset ring-zinc-300']];

    const action = orders.map(o => ({ o, a: needsAction(o) })).filter(x => x.a).sort((a, b) => a.o.createdAt.localeCompare(b.o.createdAt));

    // Ranking bestsellerów (zamówienia nieanulowane)
    const best = TRK_DB.all('products').map(p => ({ p, ...TRK_DB.productStats(p.id) })).filter(x => x.qty > 0).sort((a, b) => b.qty - a.qty || b.revenue - a.revenue).slice(0, 6);
    const maxQty = Math.max(1, ...best.map(b => b.qty));

    $('view').innerHTML = `
        <div class="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            ${kpi('Przychód całkowity', zl(st.total), `plakaty ${zl(st.posters)} · ramy ${zl(st.frames)} · dostawa ${zl(st.shipping)} · rabaty −${zl(st.discounts)}`,
                `<div class="mt-3 flex h-1.5 rounded-full overflow-hidden gap-[2px]"><div style="width:${st.posters / (st.posters + st.frames || 1) * 100}%;background:var(--series-posters)"></div><div style="width:${st.frames / (st.posters + st.frames || 1) * 100}%;background:var(--series-frames)"></div></div>`)}
            ${kpi('Zamówienia', st.valid.length, `opłacone / w realizacji · ${cancelled} anulowane lub zwrócone`)}
            ${kpi('Średnia wartość koszyka (AOV)', zl(st.aov), `${(st.valid.reduce((s, o) => s + o.items.reduce((a, i) => a + i.quantity, 0), 0) / (st.valid.length || 1)).toFixed(1)} plakatu / zamówienie`)}
            ${kpi('Zamówienia z ramą', `${st.frameShare.toFixed(0)}%`, `${st.withFrame} z ${st.valid.length} zamówień · dopłaty ${zl(st.frames)}`,
                `<div class="mt-3 h-1.5 rounded-full bg-zinc-200 dark:bg-zinc-800 overflow-hidden"><div class="h-full" style="width:${st.frameShare}%;background:var(--series-frames)"></div></div>`)}
        </div>

        <div class="grid grid-cols-1 xl:grid-cols-3 gap-4 mt-4">
            <section class="card p-5 xl:col-span-2">
                <div class="flex flex-wrap items-start justify-between gap-3">
                    <div><div class="eyebrow">Sprzedaż — ostatnie 14 dni</div><div class="font-display text-lg font-bold mt-0.5">Przychód z plakatów i dopłat za ramy</div></div>
                    <div class="flex items-center gap-4 text-xs text-zinc-600 dark:text-zinc-300">
                        <span class="flex items-center gap-1.5"><span class="w-2.5 h-2.5 rounded-sm" style="background:var(--series-posters)"></span>Plakaty</span>
                        <span class="flex items-center gap-1.5"><span class="w-2.5 h-2.5 rounded-sm" style="background:var(--series-frames)"></span>Dopłaty za ramy</span>
                    </div>
                </div>
                <div id="sales-chart" class="mt-4"></div>
                <details class="mt-2 text-xs"><summary class="cursor-pointer font-mono text-[11px] text-zinc-500">Pokaż dane w tabeli</summary><div id="sales-table" class="mt-2 overflow-x-auto"></div></details>
            </section>

            <section class="card p-5">
                <div class="eyebrow">Ranking bestsellerów</div>
                <div class="font-display text-lg font-bold mt-0.5 mb-3">Najczęściej kupowane plakaty</div>
                <ol class="space-y-3">${best.map((b, i) => `
                    <li class="flex items-center gap-3">
                        <span class="font-mono text-xs text-zinc-400 w-4">${i + 1}</span>
                        <div class="w-8 shrink-0">${posterFromProduct(b.p)}</div>
                        <div class="flex-1 min-w-0">
                            <div class="flex justify-between gap-2 text-xs"><b class="truncate">${esc(b.p.title)}</b><span class="font-mono tabular-nums">${b.qty} szt.</span></div>
                            <div class="mt-1 h-1 rounded-full bg-zinc-100 dark:bg-zinc-800"><div class="h-full rounded-full" style="width:${b.qty / maxQty * 100}%;background:var(--series-posters)"></div></div>
                            <div class="font-mono text-[10px] text-zinc-500 mt-0.5">${zl(b.revenue)} · ${b.framed} z ramą</div>
                        </div>
                    </li>`).join('') || '<li class="text-xs text-zinc-500">Brak sprzedaży.</li>'}
                </ol>
                ${st.custom ? `<div class="mt-4 pt-3 border-t border-gallery-border dark:border-studio-border text-xs flex justify-between"><span>Własne projekty z kreatora</span><b class="font-mono">${st.custom} szt.</b></div>` : ''}
            </section>
        </div>

        <div class="grid grid-cols-1 xl:grid-cols-3 gap-4 mt-4">
            <section class="card p-5 xl:col-span-2">
                <div class="flex items-center justify-between">
                    <div><div class="eyebrow">Kolejka</div><div class="font-display text-lg font-bold mt-0.5">Wymagają reakcji (${action.length})</div></div>
                </div>
                <div class="mt-3 divide-y divide-gallery-border dark:divide-studio-border">${action.map(({ o, a }) => `
                    <div class="flex flex-wrap items-center gap-3 py-2.5">
                        <button onclick="openOrder('${o.id}')" class="font-mono text-xs font-bold hover:text-emerald-500">${esc(o.orderNumber)}</button>
                        <span class="text-xs text-zinc-500 flex-1 min-w-[120px] truncate">${esc(customerName(o.customerId))} · ${fmtDate(o.createdAt)} · ${zl(o.totalAmount)}</span>
                        ${badge(a.label, { amber: STATUS_STYLE['Oczekuje'], sky: STATUS_STYLE['Nowe'], rose: STATUS_STYLE['Anulowane'] }[a.tone])}
                        ${a.next ? `<button onclick="quickStatus('${o.id}','${a.next}')" class="btn-ghost !py-1 !px-2.5 !text-[11px]">→ ${a.next}</button>` : `<button onclick="openOrder('${o.id}')" class="btn-ghost !py-1 !px-2.5 !text-[11px]">Otwórz</button>`}
                    </div>`).join('') || '<p class="py-6 text-center text-xs text-zinc-500">Wszystko obsłużone 🎉</p>'}
                </div>
            </section>
            <section class="card p-5">
                <div class="eyebrow">Mix opraw (sztuki)</div>
                <div class="font-display text-lg font-bold mt-0.5">Plakat vs. dodatek ramy</div>
                <div class="mt-4 flex h-3 rounded-full overflow-hidden gap-[2px]">${mix.map(([, v, c]) => `<div class="${c}" style="width:${v / totalItems * 100}%"></div>`).join('')}</div>
                <ul class="mt-4 space-y-2 text-xs">${mix.map(([l, v, c]) => `
                    <li class="flex items-center gap-2"><span class="w-3 h-3 rounded-sm ${c}"></span><span class="flex-1">${l}</span><span class="font-mono tabular-nums">${v} szt. · ${(v / totalItems * 100).toFixed(0)}%</span></li>`).join('')}
                </ul>
                <div class="mt-4 pt-3 border-t border-gallery-border dark:border-studio-border text-[11px] text-zinc-500 leading-relaxed">Bieżące dopłaty: czarna ${frameRateText('black')}, biała ${frameRateText('white')}. <a href="#produkty" class="underline">Zmień cennik →</a></div>
            </section>
        </div>`;
    renderSalesChart(st.valid);
}

function frameRateText(id) {
    const f = S().frames[id];
    if (!f || f.active === false) return 'wyłączona';
    return f.mode === 'perSize' ? S().sizes.map(s => zl(f.perSize[s.id] || 0)).join(' / ') : zl(f.fixed);
}

function renderSalesChart(valid) {
    const days = [...Array(14)].map((_, i) => {
        const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - (13 - i));
        const key = d.toDateString();
        const day = valid.filter(o => new Date(o.createdAt).toDateString() === key);
        let posters = 0, frames = 0;
        day.forEach(o => { const s = TRK_DB.orderSplit(o); posters += s.posters; frames += s.frames; });
        return { d, posters, frames, count: day.length };
    });
    const W = 700, H = 220, padL = 44, padB = 24, padT = 8;
    const max = Math.max(100, ...days.map(x => x.posters + x.frames));
    const step = Math.pow(10, Math.floor(Math.log10(max))) / 2;
    const top = Math.ceil(max / step) * step;
    const y = (v) => padT + (H - padT - padB) * (1 - v / top);
    const bw = (W - padL) / days.length;
    const barW = Math.min(26, bw * 0.55);
    const ticks = [0, top / 2, top];
    const r = 3; // zaokrąglenie tylko górnej krawędzi
    const topRounded = (x, y0, w, h) => h <= 0 ? '' : h < r ? `M${x},${y0 + h}V${y0}H${x + w}V${y0 + h}Z`
        : `M${x},${y0 + h}V${y0 + r}Q${x},${y0} ${x + r},${y0}H${x + w - r}Q${x + w},${y0} ${x + w},${y0 + r}V${y0 + h}Z`;

    const bars = days.map((d, i) => {
        const x = padL + i * bw + (bw - barW) / 2;
        const yp = y(d.posters), hp = y(0) - yp;
        const yf = y(d.posters + d.frames), hf = yp - yf - (d.frames ? 2 : 0);
        const postersPath = d.frames ? `<rect x="${x}" y="${yp}" width="${barW}" height="${hp}" fill="var(--series-posters)"/>` : `<path d="${topRounded(x, yp, barW, hp)}" fill="var(--series-posters)"/>`;
        return `<g class="bar" data-i="${i}">
            <rect x="${padL + i * bw}" y="${padT}" width="${bw}" height="${H - padT - padB}" fill="transparent"/>
            ${d.posters ? postersPath : ''}
            ${d.frames ? `<path d="${topRounded(x, yf, barW, hf)}" fill="var(--series-frames)"/>` : ''}
            ${i % 2 === 1 || days.length <= 7 ? `<text x="${x + barW / 2}" y="${H - 6}" text-anchor="middle" font-size="10" font-family="JetBrains Mono, monospace" fill="currentColor" opacity=".55">${d.d.getDate()}.${String(d.d.getMonth() + 1).padStart(2, '0')}</text>` : ''}
        </g>`;
    }).join('');

    $('sales-chart').innerHTML = `
        <svg viewBox="0 0 ${W} ${H}" class="w-full h-auto text-zinc-700 dark:text-zinc-300" role="img" aria-label="Wykres przychodu z ostatnich 14 dni">
            ${ticks.map(t => `<line x1="${padL}" x2="${W}" y1="${y(t)}" y2="${y(t)}" stroke="var(--chart-grid)"/><text x="${padL - 8}" y="${y(t) + 3}" text-anchor="end" font-size="10" font-family="JetBrains Mono, monospace" fill="currentColor" opacity=".55">${Math.round(t)}</text>`).join('')}
            ${bars}
        </svg>`;
    const tip = $('chart-tip');
    $('sales-chart').querySelectorAll('.bar').forEach(g => {
        g.addEventListener('mousemove', (e) => {
            const d = days[+g.dataset.i];
            tip.innerHTML = `<div class="font-bold mb-1">${d.d.toLocaleDateString('pl-PL', { weekday: 'short', day: 'numeric', month: 'short' })}</div>
                <div>Plakaty: ${zl(d.posters)}</div><div>Ramy: ${zl(d.frames)}</div><div class="opacity-70">${d.count} zam.</div>`;
            tip.classList.remove('hidden');
            tip.style.left = Math.min(window.innerWidth - 170, e.clientX + 14) + 'px';
            tip.style.top = (e.clientY - 70) + 'px';
            g.style.opacity = '1';
        });
        g.addEventListener('mouseleave', () => tip.classList.add('hidden'));
    });
    $('sales-table').innerHTML = `<table class="w-full font-mono text-[11px]"><tr><th class="th">Dzień</th><th class="th text-right">Zam.</th><th class="th text-right">Plakaty</th><th class="th text-right">Ramy</th></tr>${days.map(d => `<tr class="border-t border-gallery-border dark:border-studio-border"><td class="td">${d.d.toLocaleDateString('pl-PL')}</td><td class="td text-right">${d.count}</td><td class="td text-right">${zl(d.posters)}</td><td class="td text-right">${zl(d.frames)}</td></tr>`).join('')}</table>`;
}

function quickStatus(orderId, status) {
    TRK_DB.updateOrder(orderId, { orderStatus: status }, 'Szybka akcja z dashboardu');
    toast(`Zmieniono status na „${status}”`);
    render();
}

// =====================================================================
//  ZAKŁADKA 2: PRODUKTY & CENNIK OPRAW
// =====================================================================
const prodFilter = { q: '', cat: '', status: '' };

function renderProducts() {
    $('page-actions').innerHTML = `<button onclick="openProductEditor()" class="btn-accent">+ Nowy plakat</button>`;
    const list = TRK_DB.all('products').filter(p =>
        (!prodFilter.q || `${p.title} ${p.artist} ${p.slug}`.toLowerCase().includes(prodFilter.q.toLowerCase())) &&
        (!prodFilter.cat || p.category === prodFilter.cat) &&
        (!prodFilter.status || (prodFilter.status === 'active') === p.isActive));
    const first = S().sizes[0].id, last = S().sizes[S().sizes.length - 1].id;

    $('view').innerHTML = `
        <div class="grid grid-cols-1 2xl:grid-cols-3 gap-4">
        <section class="card 2xl:col-span-2 overflow-hidden">
            <div class="flex flex-wrap gap-2 p-4 border-b border-gallery-border dark:border-studio-border">
                <input id="pf-q" value="${esc(prodFilter.q)}" placeholder="Szukaj: tytuł, artysta, slug…" class="inp max-w-xs">
                <select id="pf-cat" class="inp !w-auto"><option value="">Wszystkie kategorie</option>${S().categories.map(c => `<option value="${c.id}" ${prodFilter.cat === c.id ? 'selected' : ''}>${esc(c.label)}</option>`).join('')}</select>
                <select id="pf-st" class="inp !w-auto"><option value="">Aktywne i ukryte</option><option value="active" ${prodFilter.status === 'active' ? 'selected' : ''}>Tylko aktywne</option><option value="hidden" ${prodFilter.status === 'hidden' ? 'selected' : ''}>Tylko ukryte</option></select>
                <span class="ml-auto self-center font-mono text-[11px] text-zinc-500">${list.length} / ${TRK_DB.all('products').length} plakatów</span>
            </div>
            <div class="overflow-x-auto">
            <table class="w-full text-xs">
                <thead><tr class="bg-gallery-bg/60 dark:bg-studio-bg/60"><th class="th">Plakat</th><th class="th">Kategoria</th><th class="th text-right">Cena 30×40</th><th class="th text-right">Zakres cen</th><th class="th text-right">Sprzedaż</th><th class="th">Widoczność</th><th class="th"></th></tr></thead>
                <tbody>${list.map(p => {
                    const ps = TRK_DB.productStats(p.id);
                    return `
                    <tr class="border-t border-gallery-border dark:border-studio-border hover:bg-emerald-500/[0.04] ${p.isActive ? '' : 'opacity-60'}">
                        <td class="td"><button onclick="openProductEditor(${p.id})" class="flex items-center gap-3 text-left group">
                            <div class="w-9 shrink-0">${posterFromProduct(p)}</div>
                            <div class="min-w-0"><div class="font-semibold group-hover:text-emerald-500 truncate max-w-[220px]">${esc(p.title)} ${p.badge ? badge(p.badge, 'bg-emerald-500 text-zinc-950 !text-[9px]') : ''}</div><div class="font-mono text-[10px] text-zinc-500 truncate max-w-[220px]">${esc(p.artist)} · /${esc(p.slug)}</div></div>
                        </button></td>
                        <td class="td text-zinc-500">${esc(catLabel(p.category))}</td>
                        <td class="td text-right font-mono font-semibold tabular-nums">${zl(p.basePrice)}</td>
                        <td class="td text-right font-mono text-[11px] text-zinc-500 whitespace-nowrap tabular-nums">${zl(TRK_DB.quote(p.basePrice, first, 'none').unitPrice)} – ${zl(Math.max(TRK_DB.quote(p.basePrice, last, 'black').unitPrice, TRK_DB.quote(p.basePrice, last, 'white').unitPrice))}</td>
                        <td class="td text-right font-mono tabular-nums whitespace-nowrap"><b>${p.salesCount}</b> szt.<div class="text-[10px] text-zinc-500">${zl(ps.revenue)} · ${ps.framed} z ramą</div></td>
                        <td class="td">
                            <label class="inline-flex items-center gap-2 cursor-pointer">
                                <input type="checkbox" class="sr-only peer" ${p.isActive ? 'checked' : ''} onchange="toggleActive(${p.id}, this.checked)">
                                <span class="w-8 h-[18px] rounded-full bg-zinc-300 dark:bg-zinc-700 peer-checked:bg-emerald-500 relative transition-colors after:absolute after:top-[2px] after:left-[2px] after:w-[14px] after:h-[14px] after:rounded-full after:bg-white after:transition-transform peer-checked:after:translate-x-[14px]"></span>
                                <span class="font-mono text-[10px]">${p.isActive ? 'AKTYWNY' : 'UKRYTY'}</span>
                            </label>
                        </td>
                        <td class="td text-right whitespace-nowrap">
                            <button onclick="openProductEditor(${p.id})" class="btn-ghost !px-2.5 !py-1.5">Edytuj</button>
                            <button onclick="dupProduct(${p.id})" class="btn-ghost !px-2.5 !py-1.5" title="Duplikuj">⧉</button>
                            <button onclick="delProduct(${p.id})" class="btn-ghost !px-2.5 !py-1.5 text-rose-500" title="Usuń">✕</button>
                        </td>
                    </tr>`;
                }).join('') || `<tr><td colspan="7" class="td text-center text-zinc-500 py-10">Brak plakatów dla filtrów.</td></tr>`}</tbody>
            </table></div>
        </section>
        <section id="pricing-panel" class="card p-5"></section>
        </div>`;

    $('pf-q').addEventListener('input', e => { prodFilter.q = e.target.value; const pos = e.target.selectionStart; renderProducts(); $('pf-q').focus(); $('pf-q').setSelectionRange(pos, pos); });
    $('pf-cat').addEventListener('change', e => { prodFilter.cat = e.target.value; renderProducts(); });
    $('pf-st').addEventListener('change', e => { prodFilter.status = e.target.value; renderProducts(); });
    renderPricingPanel();
}

function toggleActive(id, v) {
    TRK_DB.upsertProduct({ id, isActive: v });
    toast(v ? 'Plakat widoczny w sklepie' : 'Plakat ukryty w sklepie');
    renderProducts();
}
function dupProduct(id) { const p = TRK_DB.duplicateProduct(id); toast('Utworzono kopię (ukrytą)'); renderProducts(); openProductEditor(p.id); }
function delProduct(id) {
    const p = TRK_DB.get('products', id);
    if (!confirm(`Usunąć plakat „${p.title}”? Tej operacji nie można cofnąć.`)) return;
    const r = TRK_DB.deleteProduct(id);
    if (!r.ok) return alert(r.reason);
    toast('Usunięto plakat');
    renderProducts();
}

// ----- Cennik: formaty, rama (add-on), dostawa, kody -----
let pricingDraft = null;

function renderPricingPanel() {
    pricingDraft = JSON.parse(JSON.stringify(S()));
    drawPricing();
}

function drawPricing() {
    const d = pricingDraft;
    const frameBlock = (id) => {
        const f = d.frames[id];
        return `
        <div class="p-3 rounded-xl border border-gallery-border dark:border-studio-border space-y-2.5">
            <div class="flex items-center justify-between">
                <span class="flex items-center gap-2 text-xs font-semibold"><span class="w-4 h-4 rounded-full border ${FRAME_STYLES[id].swatch}"></span>${esc(f.label)}</span>
                <label class="flex items-center gap-1.5 font-mono text-[10px]"><input type="checkbox" ${f.active !== false ? 'checked' : ''} onchange="pricingDraft.frames.${id}.active=this.checked; drawPricing()" class="accent-emerald-500">w sprzedaży</label>
            </div>
            <div class="grid grid-cols-2 gap-1 p-0.5 rounded-lg bg-gallery-bg dark:bg-studio-bg text-[11px] font-semibold">
                ${[['fixed', 'Stała kwota'], ['perSize', 'Zależna od formatu']].map(([m, l]) => `<button type="button" onclick="pricingDraft.frames.${id}.mode='${m}'; drawPricing()" class="py-1.5 rounded-md ${f.mode === m ? 'bg-white dark:bg-studio-elevated shadow-sm' : 'text-zinc-500'}">${l}</button>`).join('')}
            </div>
            ${f.mode === 'fixed'
                ? `<label class="block"><span class="lbl">Dopłata (każdy format)</span><input type="number" min="0" value="${f.fixed}" oninput="pricingDraft.frames.${id}.fixed=+this.value; drawMatrix()" class="inp font-mono"></label>`
                : `<div class="grid grid-cols-3 gap-2">${d.sizes.map(s => `<label><span class="lbl">${esc(s.label)}</span><input type="number" min="0" value="${f.perSize[s.id] || 0}" oninput="pricingDraft.frames.${id}.perSize['${s.id}']=+this.value; drawMatrix()" class="inp font-mono"></label>`).join('')}</div>`}
        </div>`;
    };
    $('pricing-panel').innerHTML = `
        <div class="eyebrow">Cennik</div>
        <div class="font-display text-lg font-bold mt-0.5">Formaty & dopłaty za oprawę</div>
        <p class="text-[11px] text-zinc-500 mt-1 leading-relaxed">Produktem jest plakat (cena bazowa = 30×40). Rama to płatny dodatek doliczany do ceny plakatu.</p>

        <div class="mt-4 space-y-4">
            <div>
                <div class="lbl">Dopłata za format (do ceny plakatu)</div>
                <div class="grid grid-cols-3 gap-2">${d.sizes.map((s, i) => `<label><span class="font-mono text-[10px] text-zinc-500">${esc(s.label)}</span><input type="number" min="0" value="${s.addon}" oninput="pricingDraft.sizes[${i}].addon=+this.value; drawMatrix()" class="inp font-mono"></label>`).join('')}</div>
            </div>
            <div class="space-y-2">
                <div class="lbl">Rama — płatny dodatek</div>
                <div class="p-3 rounded-xl border border-dashed border-gallery-border dark:border-studio-border flex items-center justify-between text-xs"><span class="flex items-center gap-2"><span class="w-4 h-4 rounded-full border border-dashed border-zinc-400"></span>Sam plakat (bez ramy) — domyślnie</span><span class="font-mono">0 zł</span></div>
                ${frameBlock('black')}
                ${frameBlock('white')}
            </div>
            <div>
                <div class="lbl">Podgląd cen dla plakatu za <input id="mx-base" type="number" value="129" class="inline w-16 px-1.5 py-0.5 rounded border border-gallery-border dark:border-studio-border bg-transparent font-mono" oninput="drawMatrix()"> zł</div>
                <div id="price-matrix"></div>
            </div>
            <div class="grid grid-cols-2 gap-2">
                <label><span class="lbl">Plakat z kreatora (30×40)</span><input type="number" min="0" value="${d.customPosterBasePrice}" oninput="pricingDraft.customPosterBasePrice=+this.value" class="inp font-mono"></label>
                <label><span class="lbl">Darmowa dostawa od</span><input type="number" min="0" value="${d.freeShippingThreshold}" oninput="pricingDraft.freeShippingThreshold=+this.value" class="inp font-mono"></label>
                ${d.shippingMethods.map((m, i) => `<label><span class="lbl">${esc(m.label)}</span><input type="number" min="0" value="${m.cost}" oninput="pricingDraft.shippingMethods[${i}].cost=+this.value" class="inp font-mono"></label>`).join('')}
            </div>
            <div>
                <div class="lbl">Kody rabatowe</div>
                <div class="space-y-1.5">${d.discountCodes.map((c, i) => `
                    <div class="grid grid-cols-[1fr_70px_54px_auto_auto] gap-1.5 items-center">
                        <input value="${esc(c.code)}" oninput="pricingDraft.discountCodes[${i}].code=this.value.toUpperCase().replace(/\\s/g,'')" class="inp font-mono uppercase !px-2">
                        <select onchange="pricingDraft.discountCodes[${i}].type=this.value" class="inp !px-1.5"><option value="percent" ${c.type === 'percent' ? 'selected' : ''}>%</option><option value="amount" ${c.type === 'amount' ? 'selected' : ''}>zł</option></select>
                        <input type="number" min="1" value="${c.value}" oninput="pricingDraft.discountCodes[${i}].value=+this.value" class="inp font-mono !px-2">
                        <input type="checkbox" ${c.active ? 'checked' : ''} onchange="pricingDraft.discountCodes[${i}].active=this.checked" class="accent-emerald-500" title="Aktywny">
                        <button onclick="pricingDraft.discountCodes.splice(${i},1); drawPricing()" class="text-rose-500 text-xs px-1" aria-label="Usuń kod">✕</button>
                    </div>`).join('')}
                </div>
                <button onclick="pricingDraft.discountCodes.push({code:'NOWY'+(pricingDraft.discountCodes.length+1),type:'percent',value:10,active:false,description:''}); drawPricing()" class="mt-2 font-mono text-[11px] underline text-zinc-500">+ dodaj kod</button>
            </div>
        </div>
        <div class="mt-5 flex gap-2 sticky bottom-0">
            <button onclick="savePricing()" class="btn-accent flex-1">Zapisz cennik</button>
            <button onclick="renderPricingPanel()" class="btn-ghost">Cofnij</button>
        </div>`;
    drawMatrix();
}

function frameAddonDraft(frameId, sizeId) {
    const f = pricingDraft.frames[frameId];
    if (!f || f.active === false) return null;
    return f.mode === 'perSize' ? (f.perSize[sizeId] || 0) : f.fixed;
}

function drawMatrix() {
    const base = +($('mx-base') ? $('mx-base').value : 129) || 0;
    $('price-matrix').innerHTML = `
        <table class="w-full text-[11px] font-mono">
            <tr><th class="th !px-2">Format</th><th class="th !px-2 text-right">Sam plakat</th><th class="th !px-2 text-right">+ Czarna</th><th class="th !px-2 text-right">+ Biała</th></tr>
            ${pricingDraft.sizes.map(s => {
                const poster = base + (+s.addon || 0);
                const cell = (f) => { const a = frameAddonDraft(f, s.id); return a === null ? '<span class="text-zinc-400">—</span>' : `${poster + a} zł<div class="text-[9.5px] text-zinc-500">+${a}</div>`; };
                return `<tr class="border-t border-gallery-border dark:border-studio-border"><td class="td !px-2">${esc(s.label)}</td><td class="td !px-2 text-right font-semibold">${poster} zł</td><td class="td !px-2 text-right">${cell('black')}</td><td class="td !px-2 text-right">${cell('white')}</td></tr>`;
            }).join('')}
        </table>`;
}

function savePricing() {
    const d = pricingDraft;
    const codes = d.discountCodes.map(c => c.code);
    if (codes.some(c => !c) || new Set(codes).size !== codes.length) return toast('Kody rabatowe muszą być unikalne i niepuste');
    if (d.discountCodes.some(c => c.type === 'percent' && (c.value < 1 || c.value > 90))) return toast('Rabat procentowy: 1–90%');
    const clean = (n) => Math.max(0, Math.round(+n || 0));
    d.sizes.forEach(s => { s.addon = clean(s.addon); });
    ['black', 'white'].forEach(id => {
        d.frames[id].fixed = clean(d.frames[id].fixed);
        Object.keys(d.frames[id].perSize).forEach(k => { d.frames[id].perSize[k] = clean(d.frames[id].perSize[k]); });
    });
    TRK_DB.updateSettings({
        sizes: d.sizes, frames: d.frames, customPosterBasePrice: clean(d.customPosterBasePrice),
        freeShippingThreshold: clean(d.freeShippingThreshold), shippingMethods: d.shippingMethods.map(m => ({ ...m, cost: clean(m.cost) })),
        discountCodes: d.discountCodes
    });
    toast('Zapisano cennik — sklep używa nowych stawek');
    renderProducts();
}

// ----- Edytor produktu (drawer z podglądem na żywo) -----
let editDraft = null;
let editFramePreview = 'none';

function openProductEditor(id) {
    const p = id != null ? TRK_DB.get('products', id) : null;
    editDraft = p ? JSON.parse(JSON.stringify(p)) : {
        id: null, slug: '', title: 'NOWY ALBUM', artist: 'ARTYSTA', category: S().categories[0].id, badge: 'NOWOŚĆ', basePrice: 129,
        coverImage: 'preset:utopia', graffitiTag: '', releaseDate: new Date().toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' }),
        duration: '40m 00s', explicit: true, tracklist: ['01. INTRO', '02. SINGIEL', '03. OUTRO'], palette: ['#18181B', '#71717A', '#E4E4E7', '#10B981'], isActive: false
    };
    editFramePreview = 'none';
    const isPreset = String(editDraft.coverImage).startsWith('preset:');
    const field = (key, label, attrs = '') => `<label class="block"><span class="lbl">${label}</span><input data-k="${key}" value="${esc(editDraft[key])}" ${attrs} class="inp"></label>`;
    openDrawer({
        eyebrow: p ? `Edycja · ID ${p.id} · utworzono ${fmtDate(p.createdAt)}` : 'Nowy produkt',
        title: p ? esc(p.title) : 'Nowy plakat',
        wide: true,
        actions: `<button onclick="saveProduct()" class="btn-accent">Zapisz</button>`,
        body: `
        <div class="grid grid-cols-1 md:grid-cols-5 gap-6">
            <div id="pe-form" class="md:col-span-3 space-y-3">
                <div class="grid grid-cols-2 gap-3">${field('title', 'Tytuł albumu *', 'maxlength="40"')}${field('artist', 'Artysta *', 'maxlength="40"')}</div>
                <div class="grid grid-cols-3 gap-3">
                    ${field('slug', 'Slug (URL)', 'placeholder="auto"')}
                    <label class="block"><span class="lbl">Kategoria</span><select data-k="category" class="inp">${S().categories.map(c => `<option value="${c.id}" ${editDraft.category === c.id ? 'selected' : ''}>${esc(c.label)}</option>`).join('')}</select></label>
                    <label class="block"><span class="lbl">Badge</span><input data-k="badge" list="badges" value="${esc(editDraft.badge)}" class="inp"><datalist id="badges"><option>BESTSELLER</option><option>NOWOŚĆ</option><option>LIMITED</option><option>KLASYK</option></datalist></label>
                </div>
                <div class="grid grid-cols-3 gap-3">
                    ${field('basePrice', 'Cena plakatu 30×40 (zł) *', 'type="number" min="0"')}
                    ${field('releaseDate', 'Data wydania')}
                    ${field('duration', 'Czas trwania')}
                </div>
                <div class="grid grid-cols-2 gap-3">
                    <label class="block"><span class="lbl">Okładka</span>
                        <select id="pe-cover" class="inp">${COVER_PRESETS.map(c => `<option value="preset:${c.id}" ${editDraft.coverImage === 'preset:' + c.id ? 'selected' : ''}>Preset: ${esc(c.label)}</option>`).join('')}<option value="custom" ${!isPreset ? 'selected' : ''}>Własny obraz (upload / URL)</option></select>
                    </label>
                    ${field('graffitiTag', 'Graffiti tag (bok plakatu)', 'maxlength="40"')}
                </div>
                <div id="pe-cover-custom" class="${isPreset ? 'hidden' : ''} grid grid-cols-[1fr_auto] gap-2">
                    <input id="pe-cover-url" value="${isPreset ? '' : esc(String(editDraft.coverImage).startsWith('data:') ? '' : editDraft.coverImage)}" placeholder="https://… URL obrazu" class="inp">
                    <label class="btn-ghost cursor-pointer">Wgraj plik<input id="pe-cover-file" type="file" accept="image/*" class="hidden"></label>
                </div>
                <div>
                    <span class="lbl">Paleta okładki (4 × HEX)</span>
                    <div class="flex gap-3">${editDraft.palette.map((c, i) => `<label class="flex items-center gap-1.5 font-mono text-[10px]"><input type="color" data-pal="${i}" value="${c}" class="w-9 h-8 rounded cursor-pointer bg-transparent">${c}</label>`).join('')}</div>
                </div>
                <label class="block"><span class="lbl">Tracklista (1 utwór / linia, max 16 na plakacie)</span><textarea data-k="tracklist" rows="8" class="inp font-mono leading-relaxed">${esc(editDraft.tracklist.join('\n'))}</textarea></label>
                <div class="flex flex-wrap gap-5 text-xs">
                    <label class="flex items-center gap-2"><input type="checkbox" data-k="explicit" ${editDraft.explicit ? 'checked' : ''} class="accent-emerald-500">Naklejka Parental Advisory</label>
                    <label class="flex items-center gap-2"><input type="checkbox" data-k="isActive" ${editDraft.isActive ? 'checked' : ''} class="accent-emerald-500">Aktywny (widoczny w sklepie)</label>
                </div>
                <p id="pe-error" class="hidden text-xs text-rose-500 font-mono"></p>
            </div>
            <div class="md:col-span-2">
                <div class="md:sticky md:top-0 space-y-3">
                    <div class="rounded-2xl bg-gallery-elevated dark:bg-studio-bg p-6 flex items-center justify-center">
                        <div id="pe-preview" class="w-full max-w-[240px] transition-all"></div>
                    </div>
                    <div class="grid grid-cols-3 gap-1.5" id="pe-frame-switch"></div>
                    <div id="pe-prices" class="text-[11px] font-mono"></div>
                    ${p ? `<div class="p-3 rounded-xl bg-gallery-bg dark:bg-studio-bg text-[11px] font-mono">Sprzedano: <b>${p.salesCount} szt.</b> · przychód ${zl(TRK_DB.productStats(p.id).revenue)}</div>` : ''}
                </div>
            </div>
        </div>`
    });

    const form = $('pe-form');
    form.addEventListener('input', readEditor);
    form.addEventListener('change', readEditor);
    $('pe-cover').addEventListener('change', (e) => {
        const custom = e.target.value === 'custom';
        $('pe-cover-custom').classList.toggle('hidden', !custom);
        if (!custom) editDraft.coverImage = e.target.value;
        drawEditorPreview();
    });
    $('pe-cover-url').addEventListener('input', (e) => { if (e.target.value) { editDraft.coverImage = e.target.value.trim(); drawEditorPreview(); } });
    $('pe-cover-file').addEventListener('change', (e) => {
        const file = e.target.files[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = ev => {
            const img = new Image();
            img.onload = () => {
                const scale = Math.min(1, 700 / Math.max(img.width, img.height));
                const c = document.createElement('canvas');
                c.width = Math.round(img.width * scale); c.height = Math.round(img.height * scale);
                c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
                editDraft.coverImage = c.toDataURL('image/jpeg', 0.82);
                drawEditorPreview();
                toast('Wgrano okładkę');
            };
            img.src = ev.target.result;
        };
        reader.readAsDataURL(file);
    });
    drawEditorPreview();
}

function readEditor(e) {
    const el = e.target;
    if (el.dataset.k) {
        const k = el.dataset.k;
        if (el.type === 'checkbox') editDraft[k] = el.checked;
        else if (k === 'tracklist') editDraft[k] = el.value.split('\n').map(l => l.trim()).filter(Boolean);
        else if (k === 'basePrice') editDraft[k] = +el.value;
        else editDraft[k] = el.value;
    }
    if (el.dataset.pal !== undefined) {
        editDraft.palette[+el.dataset.pal] = el.value;
        el.parentElement.lastChild.textContent = el.value;
    }
    drawEditorPreview();
}

function setEditFrame(f) { editFramePreview = f; drawEditorPreview(); }

function drawEditorPreview() {
    $('pe-preview').className = `w-full max-w-[240px] transition-all shadow-poster-light dark:shadow-poster-dark ${FRAME_STYLES[editFramePreview].frameClass}`;
    $('pe-preview').innerHTML = posterFromProduct(editDraft);
    $('pe-frame-switch').innerHTML = ['none', 'black', 'white'].map(f => `
        <button onclick="setEditFrame('${f}')" class="flex items-center justify-center gap-1.5 py-1.5 rounded-lg border text-[11px] font-semibold ${editFramePreview === f ? 'border-emerald-500 bg-emerald-500/10' : 'border-gallery-border dark:border-studio-border'}">
            <span class="w-3 h-3 rounded-full border ${FRAME_STYLES[f].swatch}"></span>${f === 'none' ? 'Bez ramy' : f === 'black' ? 'Czarna' : 'Biała'}</button>`).join('');
    const base = +editDraft.basePrice || 0;
    $('pe-prices').innerHTML = `<table class="w-full"><tr class="text-zinc-500"><td class="py-1">Format</td><td class="text-right">Plakat</td><td class="text-right">+ Czarna</td><td class="text-right">+ Biała</td></tr>${S().sizes.map(s => {
        const q = (f) => TRK_DB.quote(base, s.id, f);
        return `<tr class="border-t border-gallery-border dark:border-studio-border"><td class="py-1">${esc(s.label)}</td><td class="text-right font-semibold">${zl(q('none').unitPrice)}</td><td class="text-right">${zl(q('black').unitPrice)}</td><td class="text-right">${zl(q('white').unitPrice)}</td></tr>`;
    }).join('')}</table>`;
}

function saveProduct() {
    const err = (m) => { $('pe-error').textContent = m; $('pe-error').classList.remove('hidden'); };
    if (!editDraft.title.trim() || !editDraft.artist.trim()) return err('Tytuł i artysta są wymagane.');
    if (!(editDraft.basePrice >= 0)) return err('Podaj poprawną cenę bazową.');
    if (!editDraft.tracklist.length) return err('Dodaj co najmniej jeden utwór.');
    if (editDraft.coverImage === 'custom' || !editDraft.coverImage) return err('Wybierz preset okładki lub wgraj obraz.');
    const isNew = editDraft.id == null;
    const data = { ...editDraft };
    if (isNew) delete data.id;
    if (!data.slug) data.slug = TRK_DB.slugify(`${data.artist}-${data.title}`);
    const saved = TRK_DB.upsertProduct(data);
    toast(isNew ? `Dodano plakat „${saved.title}”` : 'Zapisano zmiany');
    closeDrawer();
    renderProducts();
}

// =====================================================================
//  ZAKŁADKA 3: ZAMÓWIENIA (OMS)
// =====================================================================
const ordFilter = { status: '', payment: '', frame: '', q: '' };

function renderOrders() {
    const all = TRK_DB.all('orders');
    $('page-actions').innerHTML = `<button onclick="exportOrdersCSV()" class="btn-ghost">Eksport widoku .csv</button>`;
    const counts = Object.fromEntries(TRK_DB.ORDER_STATUSES.map(s => [s, all.filter(o => o.orderStatus === s).length]));
    $('view').innerHTML = `
        <div class="flex flex-wrap gap-2 mb-3">
            ${[['', `Wszystkie · ${all.length}`], ...TRK_DB.ORDER_STATUSES.map(s => [s, `${s} · ${counts[s]}`])].map(([s, l]) => `
                <button onclick="ordFilter.status='${s}'; renderOrders()" class="px-3.5 py-2 rounded-full text-xs font-semibold transition-colors ${ordFilter.status === s ? 'bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-950' : 'bg-white dark:bg-studio-card border border-gallery-border dark:border-studio-border hover:border-zinc-400'}">${l}</button>`).join('')}
        </div>
        <div class="card overflow-hidden">
            <div class="flex flex-wrap gap-2 p-4 border-b border-gallery-border dark:border-studio-border">
                <input id="of-q" value="${esc(ordFilter.q)}" placeholder="Szukaj: nr zamówienia, klient, e-mail…" class="inp max-w-sm">
                <select id="of-pay" class="inp !w-auto"><option value="">Każda płatność</option>${TRK_DB.PAYMENT_STATUSES.map(s => `<option ${ordFilter.payment === s ? 'selected' : ''}>${s}</option>`).join('')}</select>
                <select id="of-frame" class="inp !w-auto"><option value="">Każda oprawa</option><option value="none" ${ordFilter.frame === 'none' ? 'selected' : ''}>Tylko same plakaty</option><option value="frame" ${ordFilter.frame === 'frame' ? 'selected' : ''}>Z ramą (dowolną)</option><option value="black" ${ordFilter.frame === 'black' ? 'selected' : ''}>Z czarną ramą</option><option value="white" ${ordFilter.frame === 'white' ? 'selected' : ''}>Z białą ramą</option><option value="custom" ${ordFilter.frame === 'custom' ? 'selected' : ''}>Z własnym projektem</option></select>
                <span id="of-count" class="ml-auto self-center font-mono text-[11px] text-zinc-500"></span>
            </div>
            <div class="overflow-x-auto"><table class="w-full text-xs">
                <thead><tr class="bg-gallery-bg/60 dark:bg-studio-bg/60"><th class="th">Nr</th><th class="th">Data</th><th class="th">Klient</th><th class="th">Pozycje</th><th class="th">Realizacja</th><th class="th">Płatność</th><th class="th text-right">Razem</th></tr></thead>
                <tbody id="of-body"></tbody>
            </table></div>
        </div>`;
    $('of-q').addEventListener('input', e => { ordFilter.q = e.target.value; drawOrderRows(); });
    $('of-pay').addEventListener('change', e => { ordFilter.payment = e.target.value; drawOrderRows(); });
    $('of-frame').addEventListener('change', e => { ordFilter.frame = e.target.value; drawOrderRows(); });
    drawOrderRows();
}

function filteredOrders() {
    const q = ordFilter.q.trim().toLowerCase();
    return TRK_DB.all('orders').filter(o => {
        if (ordFilter.status && o.orderStatus !== ordFilter.status) return false;
        if (ordFilter.payment && o.paymentStatus !== ordFilter.payment) return false;
        const f = ordFilter.frame;
        if (f === 'none' && o.items.some(i => i.frameOption !== 'none')) return false;
        if (f === 'frame' && !o.items.some(i => i.frameOption !== 'none')) return false;
        if ((f === 'black' || f === 'white') && !o.items.some(i => i.frameOption === f)) return false;
        if (f === 'custom' && !o.items.some(i => i.customDesign)) return false;
        if (q) {
            const c = TRK_DB.get('customers', o.customerId) || {};
            if (!`${o.orderNumber} ${c.firstName} ${c.lastName} ${c.email} ${o.trackingNumber}`.toLowerCase().includes(q)) return false;
        }
        return true;
    }).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

function drawOrderRows() {
    const list = filteredOrders();
    $('of-count').textContent = `${list.length} zamówień · ${zl(list.reduce((s, o) => s + o.totalAmount, 0))}`;
    $('of-body').innerHTML = list.map(o => {
        const c = TRK_DB.get('customers', o.customerId) || {};
        const qty = o.items.reduce((s, i) => s + i.quantity, 0);
        const frames = [...new Set(o.items.map(i => i.frameOption))];
        return `
        <tr onclick="openOrder('${o.id}')" class="border-t border-gallery-border dark:border-studio-border hover:bg-emerald-500/[0.04] cursor-pointer">
            <td class="td font-mono font-bold whitespace-nowrap">${esc(o.orderNumber)}</td>
            <td class="td font-mono text-[11px] text-zinc-500 whitespace-nowrap">${fmtDateTime(o.createdAt)}</td>
            <td class="td"><div class="font-semibold">${esc(c.firstName)} ${esc(c.lastName)}</div><div class="font-mono text-[10px] text-zinc-500">${esc(c.email)}</div></td>
            <td class="td"><div class="flex items-center gap-1.5 flex-wrap"><span class="font-mono">${qty} szt.</span>${frames.map(f => `<span title="${FRAME_TXT[f]}" class="w-3 h-3 rounded-full border ${FRAME_STYLES[f].swatch}"></span>`).join('')}${o.items.some(i => i.customDesign) ? badge('CUSTOM', 'bg-violet-500/15 text-violet-600 dark:text-violet-300 !text-[9px]') : ''}</div></td>
            <td class="td" onclick="event.stopPropagation()"><select onchange="setOrderField('${o.id}','orderStatus',this.value)" class="rounded-full px-2 py-1 font-mono text-[10px] font-bold border-0 cursor-pointer ${STATUS_STYLE[o.orderStatus]}">${TRK_DB.ORDER_STATUSES.map(s => `<option ${s === o.orderStatus ? 'selected' : ''} class="text-zinc-900">${s}</option>`).join('')}</select></td>
            <td class="td" onclick="event.stopPropagation()"><select onchange="setOrderField('${o.id}','paymentStatus',this.value)" class="rounded-full px-2 py-1 font-mono text-[10px] font-bold border-0 cursor-pointer ${STATUS_STYLE[o.paymentStatus]}">${TRK_DB.PAYMENT_STATUSES.map(s => `<option ${s === o.paymentStatus ? 'selected' : ''} class="text-zinc-900">${s}</option>`).join('')}</select></td>
            <td class="td text-right font-mono font-bold tabular-nums whitespace-nowrap">${zl(o.totalAmount)}</td>
        </tr>`;
    }).join('') || `<tr><td colspan="7" class="td text-center py-10 text-zinc-500">Brak zamówień dla wybranych filtrów.</td></tr>`;
}

function setOrderField(id, field, value) {
    TRK_DB.updateOrder(id, { [field]: value }, 'Zmiana w panelu admina');
    toast(`${field === 'orderStatus' ? 'Realizacja' : 'Płatność'}: ${value}`);
    if (currentTab === 'zamowienia') renderOrders(); else render();
    if (drawerState && drawerState.type === 'order' && drawerState.id === id) openOrder(id);
    renderNav();
}

function exportOrdersCSV() {
    const rows = filteredOrders().map(o => {
        const c = TRK_DB.get('customers', o.customerId) || {};
        const s = TRK_DB.orderSplit(o);
        return { orderNumber: o.orderNumber, createdAt: o.createdAt, customer: `${c.firstName} ${c.lastName}`, email: c.email, items: o.items.map(i => `${i.title} ${i.size} ${FRAME_TXT[i.frameOption]} x${i.quantity}`).join(' | '), postersAmount: s.posters, framesAmount: s.frames, discountCode: o.discountCode, discountAmount: o.discountAmount, shippingMethod: o.shippingMethod, shippingCost: o.shippingCost, totalAmount: o.totalAmount, orderStatus: o.orderStatus, paymentStatus: o.paymentStatus, trackingNumber: o.trackingNumber };
    });
    download(`zamowienia-${new Date().toISOString().slice(0, 10)}.csv`, TRK_DB.toCSV(rows), 'text/csv;charset=utf-8');
}

function openOrder(id) {
    const o = TRK_DB.get('orders', id);
    if (!o) return;
    drawerState = { type: 'order', id };
    const c = TRK_DB.get('customers', o.customerId) || {};
    const a = o.shippingAddress || {};
    const split = TRK_DB.orderSplit(o);
    openDrawer({
        eyebrow: `Zamówienie · ${fmtDateTime(o.createdAt)}`,
        title: `${esc(o.orderNumber)} <span class="align-middle">${badge(o.orderStatus)} ${badge(o.paymentStatus)}</span>`,
        actions: `<button onclick="printProductionSheet('${o.id}')" class="btn-ghost">🖨 Karta produkcyjna</button>`,
        body: `
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div class="p-4 rounded-xl bg-gallery-bg dark:bg-studio-bg text-xs space-y-1">
                <div class="eyebrow mb-1">Klient</div>
                <button onclick="openCustomer('${c.id}')" class="font-semibold hover:text-emerald-500">${esc(c.firstName)} ${esc(c.lastName)} →</button>
                <div class="font-mono text-zinc-500">${esc(c.email)}<br>${esc(a.phone || c.phone)}</div>
                <div class="font-mono text-[10px] text-zinc-500 pt-1">${TRK_DB.customerStats(c.id).ordersCount} zamówień · LTV ${zl(TRK_DB.customerStats(c.id).ltv)}</div>
            </div>
            <div class="p-4 rounded-xl bg-gallery-bg dark:bg-studio-bg text-xs space-y-1">
                <div class="eyebrow mb-1">Dostawa · ${o.shippingMethod === 'paczkomat' ? 'Paczkomat InPost' : 'Kurier DPD / DHL'}</div>
                <div class="font-mono">${esc(a.firstName)} ${esc(a.lastName)}<br>${o.shippingMethod === 'paczkomat' ? `Paczkomat <b>${esc(a.paczkomatId)}</b>` : `${esc(a.street)}<br>${esc(a.zip)} ${esc(a.city)}`}</div>
            </div>
        </div>

        <div class="mt-5 flex items-center justify-between"><div class="eyebrow">Lista do wydruku · ${o.items.reduce((s, i) => s + i.quantity, 0)} szt.</div></div>
        <div class="mt-2 space-y-3">${o.items.map((i, idx) => `
            <div class="p-3 rounded-xl border ${i.frameOption === 'none' ? 'border-gallery-border dark:border-studio-border' : 'border-emerald-500/40'} flex gap-4">
                ${framed(itemPoster(i), i.frameOption, i.customDesign ? 'w-28' : 'w-20')}
                <div class="flex-1 min-w-0 text-xs space-y-1.5">
                    <div class="flex items-start justify-between gap-2">
                        <div><span class="font-mono text-zinc-400">#${idx + 1}</span> <b class="font-display text-sm">${esc(i.title)}</b><div class="font-mono text-[10px] text-zinc-500">${esc(i.artist)}</div></div>
                        <span class="font-mono font-bold text-sm whitespace-nowrap">×${i.quantity}</span>
                    </div>
                    <div class="flex flex-wrap gap-1.5">${badge(sizeLabel(i.size), 'bg-zinc-500/15')}${frameBadge(i.frameOption)}${i.customDesign ? badge('WŁASNY PROJEKT', 'bg-violet-500/15 text-violet-600 dark:text-violet-300') : ''}</div>
                    <div class="font-mono text-[11px] text-zinc-600 dark:text-zinc-300">plakat ${zl(i.posterUnitPrice)}${i.frameOption !== 'none' ? ` + rama ${zl(i.frameAddonPrice)}` : ''} = ${zl(i.posterUnitPrice + i.frameAddonPrice)}/szt. · <b>${zl(i.lineTotal)}</b></div>
                    ${i.customDesign ? `
                        <div class="mt-2 p-2.5 rounded-lg bg-violet-500/[0.06] font-mono text-[10.5px] space-y-1">
                            <div>Okładka: ${i.customDesign.spotifyUrl ? '<b>import ze Spotify</b>' : i.customDesign.customImageUrl ? '<b>własny plik klienta</b> (osadzony)' : 'preset ' + esc(i.customDesign.coverType)} · ${i.customDesign.explicit ? 'Parental Advisory' : 'Clean'}</div>
                            ${i.customDesign.spotifyUrl && /^https:\/\/open\.spotify\.com\//.test(i.customDesign.spotifyUrl) ? `<div>Źródło: <a href="${esc(i.customDesign.spotifyUrl)}" target="_blank" rel="noopener noreferrer" class="underline">${esc(i.customDesign.spotifyUrl.replace('https://', ''))} ↗</a></div>` : ''}
                            <div>Wydanie: ${esc(i.customDesign.releaseDate)} · ${esc(i.customDesign.duration)}</div>
                            <div class="flex items-center gap-1">Paleta: ${i.customDesign.palette.map(c => `<span class="w-3.5 h-3.5 rounded-sm ring-1 ring-black/10" style="background:${esc(c)}" title="${esc(c)}"></span>`).join('')}</div>
                            <div>Tracklista (${i.customDesign.tracklist.length}): <span class="text-zinc-500">${esc(i.customDesign.tracklist.slice(0, 6).join(' · '))}${i.customDesign.tracklist.length > 6 ? ' …' : ''}</span></div>
                            <button onclick="downloadDesignSVG('${o.id}', ${idx})" class="underline">⬇ Pobierz plik SVG do druku</button>
                        </div>` : ''}
                </div>
            </div>`).join('')}
        </div>

        <div class="mt-4 p-4 rounded-xl bg-gallery-bg dark:bg-studio-bg font-mono text-xs space-y-1">
            <div class="flex justify-between text-zinc-500"><span>Plakaty</span><span>${zl(split.posters)}</span></div>
            <div class="flex justify-between text-zinc-500"><span>Dopłaty za ramy (${split.black}× czarna, ${split.white}× biała)</span><span>${zl(split.frames)}</span></div>
            ${o.discountAmount ? `<div class="flex justify-between text-emerald-600 dark:text-emerald-400"><span>Rabat ${esc(o.discountCode)}</span><span>−${zl(o.discountAmount)}</span></div>` : ''}
            <div class="flex justify-between text-zinc-500"><span>Dostawa</span><span>${o.shippingCost ? zl(o.shippingCost) : 'gratis'}</span></div>
            <div class="flex justify-between text-sm font-bold pt-1.5 border-t border-gallery-border dark:border-studio-border"><span>RAZEM</span><span>${zl(o.totalAmount)}</span></div>
        </div>

        <div class="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label><span class="lbl">Status realizacji</span><select onchange="setOrderField('${o.id}','orderStatus',this.value)" class="inp font-semibold">${TRK_DB.ORDER_STATUSES.map(s => `<option ${s === o.orderStatus ? 'selected' : ''}>${s}</option>`).join('')}</select></label>
            <label><span class="lbl">Status płatności</span><select onchange="setOrderField('${o.id}','paymentStatus',this.value)" class="inp font-semibold">${TRK_DB.PAYMENT_STATUSES.map(s => `<option ${s === o.paymentStatus ? 'selected' : ''}>${s}</option>`).join('')}</select></label>
            <label class="sm:col-span-2"><span class="lbl">Numer listu przewozowego</span>
                <div class="flex gap-2"><input id="od-tracking" value="${esc(o.trackingNumber)}" placeholder="np. INP-6200 1834 9921" class="inp font-mono"><button onclick="saveTracking('${o.id}')" class="btn">Zapisz</button></div>
            </label>
            <label class="sm:col-span-2"><span class="lbl">Notatka wewnętrzna (niewidoczna dla klienta)</span>
                <textarea id="od-note" rows="3" class="inp">${esc(o.adminNote)}</textarea>
                <button onclick="saveNote('${o.id}')" class="btn-ghost mt-2">Zapisz notatkę</button>
            </label>
        </div>

        <div class="mt-6">
            <div class="eyebrow mb-2">Historia statusów</div>
            <ol class="relative border-l border-gallery-border dark:border-studio-border ml-1.5 space-y-2.5">${o.statusHistory.slice().reverse().map(h => `
                <li class="pl-4 relative text-xs"><span class="absolute -left-[5px] top-1 w-2.5 h-2.5 rounded-full ${h.field === 'paymentStatus' ? 'bg-amber-400' : 'bg-emerald-500'}"></span>
                    <span class="font-mono text-[10px] text-zinc-500">${fmtDateTime(h.at)}</span> · ${h.field === 'paymentStatus' ? 'Płatność' : 'Realizacja'}: <b>${esc(h.value)}</b>${h.note ? ` <span class="text-zinc-500">— ${esc(h.note)}</span>` : ''}</li>`).join('')}
            </ol>
        </div>`
    });
}

function saveTracking(id) {
    const v = $('od-tracking').value.trim();
    const o = TRK_DB.get('orders', id);
    const patch = { trackingNumber: v };
    if (v && (o.orderStatus === 'Nowe' || o.orderStatus === 'W druku') && confirm('Zmienić status na „Wysłane”?')) patch.orderStatus = 'Wysłane';
    TRK_DB.updateOrder(id, patch, v ? `List przewozowy: ${v}` : '');
    toast('Zapisano numer listu przewozowego');
    openOrder(id);
    if (currentTab === 'zamowienia') drawOrderRows(); else render();
}
function saveNote(id) {
    TRK_DB.updateOrder(id, { adminNote: $('od-note').value });
    toast('Zapisano notatkę');
}

function downloadDesignSVG(orderId, idx) {
    const o = TRK_DB.get('orders', orderId);
    const i = o.items[idx];
    const svg = posterFromDesign(i.customDesign).replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" ');
    download(`${o.orderNumber}-poz${idx + 1}-${TRK_DB.slugify(i.customDesign.title)}-${i.size}.svg`, svg, 'image/svg+xml');
}

/** Karta produkcyjna do druku (osobne okno). */
function printProductionSheet(id) {
    const o = TRK_DB.get('orders', id);
    const c = TRK_DB.get('customers', o.customerId) || {};
    const a = o.shippingAddress || {};
    const w = window.open('', '_blank', 'width=820,height=1000');
    if (!w) return toast('Przeglądarka zablokowała okno wydruku');
    w.document.write(`<!doctype html><html lang="pl"><head><meta charset="utf-8"><title>${o.orderNumber} — karta produkcyjna</title>
        <style>body{font:12px/1.45 'JetBrains Mono',monospace;margin:28px;color:#111}h1{font:700 22px 'Space Grotesk',sans-serif;margin:0}table{width:100%;border-collapse:collapse;margin-top:14px}td,th{border-bottom:1px solid #ddd;padding:8px 6px;text-align:left;vertical-align:top}.poster{width:90px}.tag{display:inline-block;padding:2px 7px;border:1.5px solid #111;border-radius:99px;font-weight:700;font-size:10px}.tag.black{background:#111;color:#fff}.muted{color:#666}.box{border:1px solid #ccc;padding:10px;border-radius:8px}</style></head><body>
        <div style="display:flex;justify-content:space-between;align-items:flex-end"><div><div class="muted">TRACKLIST // STUDIO — KARTA PRODUKCYJNA</div><h1>${esc(o.orderNumber)}</h1></div><div class="muted">${fmtDateTime(o.createdAt)}<br>Status: ${esc(o.orderStatus)} · ${esc(o.paymentStatus)}</div></div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-top:14px"><div class="box"><b>Odbiorca</b><br>${esc(a.firstName)} ${esc(a.lastName)}<br>${esc(a.phone || c.phone)}<br>${esc(c.email)}</div>
        <div class="box"><b>${o.shippingMethod === 'paczkomat' ? 'Paczkomat InPost' : 'Kurier'}</b><br>${o.shippingMethod === 'paczkomat' ? esc(a.paczkomatId) : esc(a.street) + '<br>' + esc(a.zip) + ' ' + esc(a.city)}<br>List: ${esc(o.trackingNumber || '—')}</div></div>
        <table><tr><th>#</th><th>Podgląd</th><th>Pozycja</th><th>Format</th><th>Oprawa</th><th>Szt.</th><th>✓</th></tr>
        ${o.items.map((i, idx) => `<tr><td>${idx + 1}</td><td><div class="poster">${itemPoster(i)}</div></td><td><b>${esc(i.title)}</b><br><span class="muted">${esc(i.artist)}</span>${i.customDesign ? '<br><span class="tag">WŁASNY PROJEKT</span>' : ''}</td><td><b>${esc(sizeLabel(i.size))}</b></td><td><span class="tag ${i.frameOption === 'black' ? 'black' : ''}">${i.frameOption === 'none' ? 'SAM PLAKAT — TUBA' : i.frameOption === 'black' ? '+ CZARNA RAMA' : '+ BIAŁA RAMA'}</span></td><td><b>${i.quantity}</b></td><td>☐</td></tr>`).join('')}
        </table>${o.adminNote ? `<p class="box" style="margin-top:14px"><b>Notatka:</b> ${esc(o.adminNote)}</p>` : ''}
        <script>window.onload=()=>setTimeout(()=>window.print(),300)<\/script></body></html>`);
    w.document.close();
}

// =====================================================================
//  ZAKŁADKA 4: KLIENCI (CRM)
// =====================================================================
const custFilter = { q: '', sort: 'ltv', dir: -1, consent: '' };

function renderCustomers() {
    $('page-actions').innerHTML = `<button onclick="download('klienci.csv', TRK_DB.toCSV(customerRows().map(r => ({ ...r.c, ordersCount: r.ordersCount, ltv: r.ltv, lastOrderAt: r.lastOrderAt }))), 'text/csv;charset=utf-8')" class="btn-ghost">Eksport .csv</button>`;
    $('view').innerHTML = `
        <div id="crm-kpis" class="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-4"></div>
        <div class="card overflow-hidden">
            <div class="flex flex-wrap gap-2 p-4 border-b border-gallery-border dark:border-studio-border">
                <input id="cf-q" value="${esc(custFilter.q)}" placeholder="Szukaj: imię, nazwisko, e-mail, miasto…" class="inp max-w-sm">
                <select id="cf-consent" class="inp !w-auto"><option value="">Wszyscy</option><option value="yes" ${custFilter.consent === 'yes' ? 'selected' : ''}>Ze zgodą marketingową</option><option value="no" ${custFilter.consent === 'no' ? 'selected' : ''}>Bez zgody</option></select>
            </div>
            <div class="overflow-x-auto"><table class="w-full text-xs"><thead id="cf-head"></thead><tbody id="cf-body"></tbody></table></div>
        </div>`;
    $('cf-q').addEventListener('input', e => { custFilter.q = e.target.value; drawCustomerRows(); });
    $('cf-consent').addEventListener('change', e => { custFilter.consent = e.target.value; drawCustomerRows(); });
    const rows = customerRows();
    const ltvAll = rows.reduce((s, r) => s + r.ltv, 0);
    const repeat = rows.filter(r => r.ordersCount > 1).length;
    $('crm-kpis').innerHTML = kpi('Klienci', rows.length, `${rows.filter(r => r.c.marketingConsent).length} ze zgodą marketingową`)
        + kpi('Łączne LTV', zl(ltvAll), 'suma opłaconych zamówień')
        + kpi('Średnie LTV', zl(rows.length ? ltvAll / rows.length : 0), 'na klienta')
        + kpi('Powracający', `${rows.length ? Math.round(repeat / rows.length * 100) : 0}%`, `${repeat} klientów z 2+ zamówieniami`);
    drawCustomerRows();
}

function customerRows() {
    return TRK_DB.all('customers').map(c => ({ c, ...TRK_DB.customerStats(c.id) }));
}

function sortCustomers(key) {
    if (custFilter.sort === key) custFilter.dir *= -1; else { custFilter.sort = key; custFilter.dir = key === 'name' ? 1 : -1; }
    drawCustomerRows();
}

function drawCustomerRows() {
    const q = custFilter.q.trim().toLowerCase();
    const rows = customerRows().filter(r =>
        (!q || `${r.c.firstName} ${r.c.lastName} ${r.c.email} ${r.c.phone} ${(r.c.defaultAddress || {}).city}`.toLowerCase().includes(q)) &&
        (!custFilter.consent || (custFilter.consent === 'yes') === !!r.c.marketingConsent));
    const val = { name: r => `${r.c.lastName} ${r.c.firstName}`, orders: r => r.ordersCount, ltv: r => r.ltv, last: r => r.lastOrderAt || '', since: r => r.c.createdAt };
    rows.sort((a, b) => { const x = val[custFilter.sort](a), y = val[custFilter.sort](b); return (x > y ? 1 : x < y ? -1 : 0) * custFilter.dir; });
    const th = (k, l, cls = '') => `<th class="th ${cls}"><button onclick="sortCustomers('${k}')" class="uppercase hover:text-zinc-900 dark:hover:text-white">${l}${custFilter.sort === k ? (custFilter.dir > 0 ? ' ↑' : ' ↓') : ''}</button></th>`;
    $('cf-head').innerHTML = `<tr class="bg-gallery-bg/60 dark:bg-studio-bg/60">${th('name', 'Klient')}<th class="th">Kontakt</th><th class="th">Miasto</th>${th('orders', 'Zamówienia', 'text-right')}${th('ltv', 'LTV', 'text-right')}${th('last', 'Ostatni zakup')}${th('since', 'Klient od')}<th class="th">Zgoda</th></tr>`;
    $('cf-body').innerHTML = rows.map(r => `
        <tr onclick="openCustomer('${r.c.id}')" class="border-t border-gallery-border dark:border-studio-border hover:bg-emerald-500/[0.04] cursor-pointer">
            <td class="td"><div class="flex items-center gap-2.5"><span class="w-8 h-8 rounded-full bg-gallery-elevated dark:bg-studio-elevated flex items-center justify-center font-display font-bold text-[11px]">${esc((r.c.firstName[0] || '') + (r.c.lastName[0] || ''))}</span><div><div class="font-semibold">${esc(r.c.firstName)} ${esc(r.c.lastName)}</div>${r.c.notes ? `<div class="text-[10px] text-zinc-500 truncate max-w-[200px]">📝 ${esc(r.c.notes)}</div>` : ''}</div></div></td>
            <td class="td font-mono text-[11px]"><div>${esc(r.c.email)}</div><div class="text-zinc-500">${esc(r.c.phone)}</div></td>
            <td class="td text-zinc-500">${esc((r.c.defaultAddress || {}).city || '—')}</td>
            <td class="td text-right font-mono tabular-nums">${r.ordersCount}${r.allOrdersCount > r.ordersCount ? `<span class="text-zinc-400"> (+${r.allOrdersCount - r.ordersCount})</span>` : ''}</td>
            <td class="td text-right font-mono font-bold tabular-nums">${zl(r.ltv)}</td>
            <td class="td font-mono text-[11px] text-zinc-500">${fmtDate(r.lastOrderAt)}</td>
            <td class="td font-mono text-[11px] text-zinc-500">${fmtDate(r.c.createdAt)}</td>
            <td class="td">${r.c.marketingConsent ? badge('TAK', STATUS_STYLE['Opłacone']) : badge('NIE', 'bg-zinc-500/15 text-zinc-500')}</td>
        </tr>`).join('') || `<tr><td colspan="8" class="td text-center py-10 text-zinc-500">Brak klientów.</td></tr>`;
}

function openCustomer(id) {
    const c = TRK_DB.get('customers', id);
    if (!c) return;
    drawerState = { type: 'customer', id };
    const st = TRK_DB.customerStats(id);
    const orders = TRK_DB.all('orders').filter(o => o.customerId === id).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    const valid = orders.filter(TRK_DB.isRevenue);
    const framedCount = valid.filter(o => TRK_DB.orderSplit(o).hasFrame).length;
    const d = c.defaultAddress || {};
    openDrawer({
        eyebrow: `Karta klienta · ${esc(c.id)} · od ${fmtDate(c.createdAt)}`,
        title: `${esc(c.firstName)} ${esc(c.lastName)}`,
        actions: `<a href="mailto:${esc(c.email)}" class="btn-ghost">✉ E-mail</a>`,
        body: `
        <div class="grid grid-cols-2 sm:grid-cols-4 gap-2">
            ${[['Zamówienia', st.ordersCount], ['LTV', zl(st.ltv)], ['AOV', zl(st.ordersCount ? st.ltv / st.ordersCount : 0)], ['Z ramą', `${valid.length ? Math.round(framedCount / valid.length * 100) : 0}%`]].map(([l, v]) => `<div class="p-3 rounded-xl bg-gallery-bg dark:bg-studio-bg"><div class="eyebrow !text-[9px]">${l}</div><div class="font-display text-lg font-bold">${v}</div></div>`).join('')}
        </div>

        <div class="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div class="space-y-2">
                <div class="eyebrow">Dane kontaktowe</div>
                <div class="grid grid-cols-2 gap-2"><input id="cu-first" value="${esc(c.firstName)}" class="inp"><input id="cu-last" value="${esc(c.lastName)}" class="inp"></div>
                <input value="${esc(c.email)}" disabled class="inp opacity-60" title="E-mail = klucz dopasowania przy zamówieniach">
                <input id="cu-phone" value="${esc(c.phone)}" class="inp font-mono">
                <label class="flex items-center gap-2 text-xs"><input id="cu-consent" type="checkbox" ${c.marketingConsent ? 'checked' : ''} class="accent-emerald-500">Zgoda marketingowa</label>
                <button onclick="saveCustomer('${id}')" class="btn-ghost">Zapisz dane</button>
            </div>
            <div class="space-y-2">
                <div class="eyebrow">Adresy</div>
                <div class="p-3 rounded-xl bg-emerald-500/10 text-xs font-mono"><b class="text-[10px]">DOMYŚLNY</b><br>${esc(d.street || '—')}, ${esc(d.zip || '')} ${esc(d.city || '')}<br>Paczkomat: ${esc(d.paczkomatId || '—')}</div>
                ${c.addresses.map(a => `<div class="p-2.5 rounded-lg border border-gallery-border dark:border-studio-border text-[11px] font-mono">${a.type === 'paczkomat' ? '📦' : '🏠'} <b>${esc(a.label)}</b> — ${a.type === 'paczkomat' ? esc(a.paczkomatId) : esc(a.street) + ', ' + esc(a.zip) + ' ' + esc(a.city)}</div>`).join('')}
            </div>
        </div>

        <div class="mt-5">
            <div class="eyebrow mb-1.5">Notatki CRM</div>
            <textarea id="cu-notes" rows="4" class="inp" placeholder="np. preferencje, reklamacje, prośby o fakturę…">${esc(c.notes)}</textarea>
            <button onclick="saveCustomerNotes('${id}')" class="btn mt-2">Zapisz notatkę</button>
        </div>

        <div class="mt-6">
            <div class="eyebrow mb-2">Historia zamówień (${orders.length})</div>
            <div class="space-y-2">${orders.map(o => `
                <button onclick="openOrder('${o.id}')" class="w-full text-left p-3 rounded-xl border border-gallery-border dark:border-studio-border hover:border-emerald-500 transition-colors">
                    <div class="flex items-center justify-between gap-2 text-xs"><b class="font-mono">${esc(o.orderNumber)}</b><span class="space-x-1">${badge(o.orderStatus)} ${badge(o.paymentStatus)}</span></div>
                    <div class="mt-1.5 flex items-center gap-2">${o.items.map(i => framed(itemPoster(i), i.frameOption, 'w-7')).join('')}<span class="ml-auto font-mono text-xs font-bold">${zl(o.totalAmount)}</span></div>
                    <div class="font-mono text-[10px] text-zinc-500 mt-1">${fmtDate(o.createdAt)} · ${o.items.map(i => `${esc(i.title)} ${esc(sizeLabel(i.size))} (${FRAME_TXT[i.frameOption].toLowerCase()})`).join(', ')}</div>
                </button>`).join('') || '<p class="text-xs text-zinc-500">Brak zamówień.</p>'}
            </div>
        </div>`
    });
}

function saveCustomer(id) {
    TRK_DB.updateCustomer(id, { firstName: $('cu-first').value.trim(), lastName: $('cu-last').value.trim(), phone: $('cu-phone').value.trim(), marketingConsent: $('cu-consent').checked });
    toast('Zapisano dane klienta');
    if (currentTab === 'klienci') renderCustomers();
    openCustomer(id);
}
function saveCustomerNotes(id) {
    TRK_DB.updateCustomer(id, { notes: $('cu-notes').value });
    toast('Zapisano notatkę CRM');
    if (currentTab === 'klienci') drawCustomerRows();
}

// =====================================================================
//  ZAKŁADKA 5: BAZA DANYCH & NARZĘDZIA
// =====================================================================
let dbTable = 'orders';
let pendingImport = null;

function tableData(name) {
    if (name === 'order_items') return TRK_DB.orderItemsTable();
    const t = TRK_DB.all(name);
    return Array.isArray(t) ? t : [t];
}

function renderDatabase() {
    const tables = [...TRK_DB.TABLE_NAMES, 'order_items'];
    const rows = tableData(dbTable);
    const json = JSON.stringify(dbTable === 'store_settings' ? TRK_DB.settings : rows, null, 2);
    const cols = TRK_DB.TABLES[dbTable] ? TRK_DB.TABLES[dbTable].columns : Object.keys(rows[0] || {});
    $('view').innerHTML = `
        <div class="grid grid-cols-2 md:grid-cols-5 gap-3">
            ${tables.map(t => {
                const n = tableData(t).length;
                const size = new Blob([JSON.stringify(t === 'order_items' ? tableData(t) : TRK_DB.all(t))]).size;
                return `<button onclick="dbTable='${t}'; renderDatabase()" class="card p-4 text-left transition-colors ${dbTable === t ? '!border-emerald-500 ring-1 ring-emerald-500' : 'hover:border-zinc-400'}">
                    <div class="font-mono text-xs font-bold">${t}${t === 'order_items' ? ' <span class="text-zinc-400 font-normal">(widok)</span>' : ''}</div>
                    <div class="font-display text-2xl font-bold mt-1">${n}</div>
                    <div class="font-mono text-[10px] text-zinc-500">${n === 1 ? 'rekord' : 'rekordów'} · ${(size / 1024).toFixed(1)} KB</div>
                </button>`;
            }).join('')}
        </div>

        <div class="grid grid-cols-1 xl:grid-cols-3 gap-4 mt-4">
            <section class="card xl:col-span-2 overflow-hidden flex flex-col">
                <div class="flex flex-wrap items-center gap-2 p-4 border-b border-gallery-border dark:border-studio-border">
                    <div class="font-mono text-sm font-bold mr-auto">${dbTable} <span class="text-zinc-500 font-normal text-xs">· PK: ${TRK_DB.TABLES[dbTable] ? TRK_DB.TABLES[dbTable].pk : 'orderId + position'}</span></div>
                    <button onclick="exportTable('json')" class="btn-ghost">⬇ ${dbTable}.json</button>
                    <button onclick="exportTable('csv')" class="btn-ghost">⬇ ${dbTable}.csv</button>
                    <button onclick="navigator.clipboard && navigator.clipboard.writeText($('db-json').textContent).then(() => toast('Skopiowano JSON'))" class="btn-ghost">Kopiuj</button>
                </div>
                <div class="px-4 py-2.5 border-b border-gallery-border dark:border-studio-border flex flex-wrap gap-1">${cols.map(c => `<span class="px-1.5 py-0.5 rounded bg-gallery-bg dark:bg-studio-bg font-mono text-[10px] text-zinc-500">${c}</span>`).join('')}</div>
                <pre id="db-json" class="p-4 text-[11px] leading-relaxed font-mono overflow-auto max-h-[560px] text-zinc-700 dark:text-zinc-300">${highlightJSON(json.length > 120000 ? json.slice(0, 120000) + '\n… (podgląd skrócony — pełne dane w eksporcie)' : json)}</pre>
            </section>

            <div class="space-y-4">
                <section class="card p-5 space-y-3">
                    <div class="eyebrow">Eksport</div>
                    <button onclick="exportAll()" class="btn-accent w-full">⬇ Cała baza (.json — kopia zapasowa)</button>
                    <div class="grid grid-cols-2 gap-2">
                        <button onclick="download('schema.sql', TRK_DB.SQL_SCHEMA, 'text/plain;charset=utf-8')" class="btn-ghost">schema.sql</button>
                        <button onclick="download('seed.sql', TRK_DB.toSQLInserts(), 'text/plain;charset=utf-8')" class="btn-ghost">seed.sql (INSERT)</button>
                    </div>
                    <p class="text-[11px] text-zinc-500 leading-relaxed">schema.sql + seed.sql można uruchomić w Supabase SQL Editor / psql — tabele, enumy, widoki LTV i przychodu oraz polityki RLS.</p>
                </section>

                <section class="card p-5 space-y-3">
                    <div class="eyebrow">Import kopii zapasowej</div>
                    <label class="btn-ghost w-full cursor-pointer">Wybierz plik .json<input type="file" accept=".json,application/json" class="hidden" onchange="readImport(this)"></label>
                    <div id="import-preview"></div>
                </section>

                <section class="card p-5 space-y-3 !border-rose-500/40">
                    <div class="eyebrow !text-rose-500">Strefa niebezpieczna</div>
                    <p class="text-[11px] text-zinc-500 leading-relaxed">Reset przywraca dane fabryczne: 8 plakatów, 6 klientów, 12 zamówień i domyślny cennik. Wszystkie zmiany zostaną nadpisane — zrób wcześniej eksport.</p>
                    <button onclick="resetDB()" class="w-full px-3.5 py-2 rounded-lg text-xs font-bold bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/40 hover:bg-rose-500/20">Reset do danych fabrycznych</button>
                </section>

                <section class="card p-5 text-[11px] font-mono text-zinc-500 space-y-1">
                    <div>Klucz: <b class="text-zinc-800 dark:text-zinc-200">${TRK_DB.STORAGE_KEY}</b> · schemat v${TRK_DB.SCHEMA_VERSION}</div>
                    <div>Rozmiar: ${(TRK_DB.storageBytes() / 1024).toFixed(1)} KB / ~5 120 KB</div>
                    <div>Relacje: orders.customerId → customers.id · orders.items[].productId → products.id</div>
                </section>
            </div>
        </div>`;
    renderImportPreview();
}

function highlightJSON(s) {
    return esc(s).replace(/(&quot;(?:[^&]|&(?!quot;))*?&quot;)(\s*:)?|\b(true|false|null)\b|(-?\d+(?:\.\d+)?)/g, (m, str, colon, lit, num) => {
        if (str) return colon ? `<span class="text-sky-600 dark:text-sky-400">${str}</span>${colon}` : `<span class="text-emerald-700 dark:text-emerald-400">${str}</span>`;
        if (lit) return `<span class="text-violet-600 dark:text-violet-400">${lit}</span>`;
        return `<span class="text-amber-600 dark:text-amber-400">${num}</span>`;
    });
}

function exportTable(fmt) {
    const data = dbTable === 'store_settings' ? TRK_DB.settings : tableData(dbTable);
    if (fmt === 'json') download(`${dbTable}.json`, JSON.stringify(data, null, 2), 'application/json');
    else download(`${dbTable}.csv`, TRK_DB.toCSV(tableData(dbTable)), 'text/csv;charset=utf-8');
}
function exportAll() {
    download(`tracklist-db-${new Date().toISOString().slice(0, 10)}.json`, JSON.stringify(TRK_DB.exportAll(), null, 2), 'application/json');
    toast('Wyeksportowano całą bazę');
}

function readImport(input) {
    const file = input.files[0];
    if (!file) return;
    const r = new FileReader();
    r.onload = () => {
        try {
            const data = JSON.parse(r.result);
            pendingImport = { name: file.name, data, check: TRK_DB.validate(data) };
        } catch (e) {
            pendingImport = { name: file.name, data: null, check: { ok: false, errors: ['Plik nie jest poprawnym JSON-em'] } };
        }
        input.value = '';
        renderImportPreview();
    };
    r.readAsText(file);
}

function renderImportPreview() {
    const box = $('import-preview');
    if (!box || !pendingImport) return;
    const { name, data, check } = pendingImport;
    box.innerHTML = check.ok ? `
        <div class="p-3 rounded-xl bg-emerald-500/10 text-xs space-y-1.5">
            <div class="font-mono font-bold">${esc(name)}</div>
            <div class="font-mono text-[11px]">${data.products.length} produktów · ${data.customers.length} klientów · ${data.orders.length} zamówień${data.meta && data.meta.exportedAt ? '<br>eksport: ' + fmtDateTime(data.meta.exportedAt) : ''}</div>
            <div class="flex gap-2 pt-1"><button onclick="confirmImport()" class="btn-accent">Zastąp bazę</button><button onclick="pendingImport=null; renderImportPreview(); $('import-preview').innerHTML=''" class="btn-ghost">Anuluj</button></div>
        </div>` : `
        <div class="p-3 rounded-xl bg-rose-500/10 text-xs text-rose-600 dark:text-rose-400 font-mono space-y-1"><b>${esc(name)}</b>${check.errors.map(e => `<div>✕ ${esc(e)}</div>`).join('')}</div>`;
}

function confirmImport() {
    if (!pendingImport || !pendingImport.check.ok) return;
    if (!confirm('Zastąpić bieżącą bazę danymi z pliku? Obecne dane zostaną nadpisane.')) return;
    const r = TRK_DB.importAll(pendingImport.data);
    pendingImport = null;
    if (!r.ok) return toast('Import nieudany');
    toast('Zaimportowano kopię zapasową');
    render();
}

function resetDB() {
    if (!confirm('Przywrócić dane fabryczne? Wszystkie produkty, klienci, zamówienia i cennik zostaną nadpisane danymi startowymi.')) return;
    TRK_DB.reset();
    pendingImport = null;
    toast('Przywrócono dane fabryczne');
    render();
}

// ---------- START + SYNCHRONIZACJA ----------
// Zmiany z innej karty (np. nowe zamówienie w sklepie) -> odśwież widok
TRK_DB.subscribe((reason) => {
    if (reason !== 'external') return;
    renderNav();
    const typing = document.activeElement && /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName);
    if (!typing && $('drawer').classList.contains('hidden')) { render(); toast('Baza zaktualizowana (zmiana ze sklepu)'); }
});
route();
