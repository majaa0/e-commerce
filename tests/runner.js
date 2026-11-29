/* Minimalny runner testów (bez zależności): describe / it / beforeEach + asercje.
   Wynik trafia do window.__TEST_RESULTS__ (do odczytu przez automatyzację). */

const __suites = [];
let __current = null;

function describe(name, fn) {
    __current = { name, tests: [], beforeEach: null };
    __suites.push(__current);
    fn();
    __current = null;
}
function it(name, fn) { __current.tests.push({ name, fn }); }
function beforeEach(fn) { __current.beforeEach = fn; }

class AssertionError extends Error { }
const fmt = (v) => { try { return JSON.stringify(v); } catch (e) { return String(v); } };
const assert = {
    ok(v, msg = 'oczekiwano wartości prawdziwej') { if (!v) throw new AssertionError(`${msg} (otrzymano ${fmt(v)})`); },
    equal(a, b, msg = '') { if (a !== b) throw new AssertionError(`${msg ? msg + ': ' : ''}oczekiwano ${fmt(b)}, otrzymano ${fmt(a)}`); },
    deepEqual(a, b, msg = '') { if (fmt(a) !== fmt(b)) throw new AssertionError(`${msg ? msg + ': ' : ''}oczekiwano ${fmt(b)}, otrzymano ${fmt(a)}`); },
    match(s, re, msg = '') { if (!re.test(String(s))) throw new AssertionError(`${msg ? msg + ': ' : ''}${fmt(String(s).slice(0, 200))} nie pasuje do ${re}`); },
    notMatch(s, re, msg = '') { if (re.test(String(s))) throw new AssertionError(`${msg ? msg + ': ' : ''}${fmt(String(s).slice(0, 200))} nie powinno pasować do ${re}`); },
    throws(fn, re, msg = 'oczekiwano wyjątku') {
        try { fn(); } catch (e) { if (re && !re.test(e.message)) throw new AssertionError(`zły komunikat wyjątku: ${e.message}`); return; }
        throw new AssertionError(msg);
    }
};

const sleep = (ms) => new Promise(r => setTimeout(r, ms));
async function waitFor(cond, timeout = 4000, what = 'warunek') {
    const t0 = Date.now();
    while (Date.now() - t0 < timeout) {
        try { const v = cond(); if (v) return v; } catch (e) { /* jeszcze nie gotowe */ }
        await sleep(25);
    }
    throw new AssertionError(`Przekroczono czas oczekiwania na: ${what}`);
}

/** Ładuje stronę projektu w ukrytym iframe (ten sam origin → dostęp do window i DOM). */
async function loadPage(path) {
    const host = document.getElementById('frames');
    host.innerHTML = '';
    const f = document.createElement('iframe');
    host.appendChild(f);
    await new Promise((res, rej) => { f.onload = res; f.onerror = rej; f.src = path; });
    const win = f.contentWindow;
    // Zmienne `const`/`let` z najwyższego poziomu skryptów nie są właściwościami window — czytamy je przez eval w ramce.
    await waitFor(() => win.document.readyState === 'complete' && win.eval("typeof TRK_DB === 'object'"), 8000, `załadowanie ${path}`);
    win.confirm = () => true;   // akcje admina pytają o potwierdzenie
    win.alert = () => { };
    win.print = () => { };
    win.open = () => null;
    return win;
}

const esc = (s) => String(s).replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));

async function run() {
    const report = document.getElementById('report');
    let passed = 0, failed = 0;
    const failures = [];
    const t0 = performance.now();
    for (const suite of __suites) {
        const sec = document.createElement('section');
        sec.innerHTML = `<h2>${esc(suite.name)}</h2>`;
        report.appendChild(sec);
        for (const t of suite.tests) {
            const row = document.createElement('div');
            const start = performance.now();
            try {
                if (suite.beforeEach) await suite.beforeEach();
                await t.fn();
                passed++;
                row.className = 't ok';
                row.innerHTML = `${esc(t.name)} <span class="ms">${Math.round(performance.now() - start)} ms</span>`;
            } catch (e) {
                failed++;
                failures.push({ suite: suite.name, test: t.name, error: e.message });
                row.className = 't fail';
                row.innerHTML = `${esc(t.name)}<div class="err">${esc(e.message)}${e instanceof AssertionError ? '' : '\n' + esc((e.stack || '').split('\n').slice(1, 3).join('\n'))}</div>`;
            }
            sec.appendChild(row);
        }
    }
    document.getElementById('frames').innerHTML = '';
    window.__restoreUserData();
    const total = passed + failed;
    const s = document.getElementById('summary');
    s.className = failed ? 'fail' : 'ok';
    s.textContent = `${failed ? '✕' : '✓'} ${passed}/${total} testów zaliczonych${failed ? ` · ${failed} nieudanych` : ''} · ${Math.round(performance.now() - t0)} ms · dane użytkownika przywrócone`;
    document.title = `${failed ? '✕' : '✓'} ${passed}/${total} — testy TRACKLIST`;
    window.__TEST_RESULTS__ = { passed, failed, total, failures, done: true };
}
