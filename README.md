# TRACKLIST // STUDIO

Sklep internetowy z minimalistycznymi plakatami albumowymi (tracklista, data premiery, paleta barw okładki) wraz z panelem administratora CMS / OMS / CRM.

Projekt działa w całości w przeglądarce — bez backendu i bez kroku budowania. Dane przechowywane są w relacyjnym Store w `localStorage`, a gotowy schemat SQL pozwala przenieść je 1:1 do PostgreSQL / Supabase.

## Zasada biznesowa

- **Produktem jest plakat** — domyślnie bez oprawy, w cenie zależnej od formatu (`basePrice` = cena formatu bazowego 30×40 cm + dopłata za format).
- **Rama to płatny dodatek (add-on)** — wyłącznie **czarna** lub **biała**. Dopłata może być stała albo zależna od formatu i edytuje się ją w panelu admina.

| Format    | Dopłata do plakatu | Czarna rama | Biała rama |
|-----------|-------------------:|------------:|-----------:|
| 30×40 cm  | +0 zł              | +39 zł      | +39 zł     |
| 50×70 cm  | +30 zł             | +59 zł      | +59 zł     |
| 70×100 cm | +70 zł             | +89 zł      | +89 zł     |

*(wartości domyślne z danych startowych)*

## Uruchomienie

Najprościej przez dołączony serwer statyczny (Windows / PowerShell), tak aby sklep i panel na pewno współdzieliły jedną bazę:

```powershell
powershell -ExecutionPolicy Bypass -File serve.ps1
```

- Sklep: <http://localhost:8080/sklep.html>
- Panel admina: <http://localhost:8080/admin.html>

Działa też dowolny inny serwer statyczny (np. `npx serve`, `python -m http.server`) albo GitHub Pages. Pliki można otworzyć bezpośrednio z dysku, ale część przeglądarek nie współdzieli wtedy `localStorage` między stronami.

Przy pierwszym uruchomieniu baza zasila się danymi startowymi: 8 plakatów, 6 klientów z historią i 12 zamówień o różnych statusach (z ramą i bez, w tym 2 własne projekty z kreatora).

## Struktura projektu

```
├── sklep.html        # Frontend klienta (katalog, kreator, koszyk, checkout, konto, śledzenie)
├── admin.html        # Panel administratora (layout + nawigacja)
├── js/
│   ├── poster.js     # Generator plakatów SVG (wspólny dla sklepu i panelu)
│   ├── spotify.js    # Import okładki i tytułu z linku Spotify (oEmbed) + paleta z okładki
│   ├── db.src.js     # Źródło warstwy danych (Store, seed, cennik, eksport/import)
│   ├── db.js         # Wygenerowany plik: db.src.js + osadzony schema.sql
│   └── admin.js      # Logika panelu admina
├── schema.sql        # Schemat PostgreSQL / Supabase
├── build.sh          # Składa js/db.js z db.src.js i schema.sql
├── serve.ps1         # Lokalny serwer statyczny (PowerShell)
└── tests/            # Testy jednostkowe i E2E (tests/index.html)
```

> Edytuj `js/db.src.js` lub `schema.sql`, a następnie uruchom `bash build.sh`, aby odświeżyć `js/db.js`.

## Funkcje

### Sklep (`sklep.html`)

- **Katalog** z filtrami kategorii i wyszukiwarką; na każdej karcie wybór formatu i oprawy z rozbiciem ceny „plakat X zł + rama Y zł”.
- **Quick View** z pełną tracklistą i podglądem ramy na żywo.
- **Kreator własnego plakatu** — import z linku Spotify (okładka, tytuł albumu i automatyczna paleta 4 kolorów z okładki), upload własnej okładki lub preset, tracklista, paleta 4 kolorów, format i oprawa; konfiguracja trafia do zamówienia jako osobna pozycja do druku.
- **Koszyk** zapamiętywany w przeglądarce; ceny zawsze liczone z aktualnego cennika.
- **Checkout** — dopasowanie klienta po e-mailu (utworzenie lub aktualizacja rekordu), Paczkomat InPost lub kurier, kody rabatowe, ekran potwierdzenia z numerem `TRK-RRRR-NNNN`.
- **Konto klienta (logowanie demo po e-mailu)** — „Moje zamówienia” z paskiem postępu realizacji i ponownym zamówieniem (re-order), zapisane adresy i paczkomaty, edycja danych.
- **Śledzenie zamówienia dla gości** — po numerze zamówienia i adresie e-mail.
- Motywy **Studio Dark / Gallery Light**.

### Panel administratora (`admin.html`)

1. **Dashboard** — przychód z podziałem na plakaty i dopłaty za ramy, liczba zamówień, AOV, udział zamówień z ramą, wykres sprzedaży z 14 dni, kolejka zamówień wymagających reakcji, ranking bestsellerów, mix opraw.
2. **Produkty & cennik** — edytor plakatu z podglądem na żywo, przełącznik aktywny/ukryty, statystyki sprzedaży, edycja dopłat za formaty i ramy (stała kwota lub zależna od formatu), dostawa, kody rabatowe.
3. **Zamówienia (OMS)** — filtry po statusie, płatności i oprawie, wyszukiwarka; szczegóły z listą do wydruku (sam plakat vs. plakat + czarna/biała rama), podgląd i eksport SVG własnych projektów, zmiana statusów na żywo, numer listu przewozowego, notatka wewnętrzna, historia statusów, karta produkcyjna do druku.
4. **Klienci (CRM)** — liczba zamówień, LTV i ostatni zakup wyliczane automatycznie; karta klienta z historią zamówień, adresami i notatkami CRM.
5. **Baza danych & narzędzia** — podgląd surowych tabel JSON, eksport całej bazy lub pojedynczych tabel do `.json` / `.csv`, pobranie `schema.sql` i `seed.sql`, import kopii zapasowej z walidacją, reset do danych fabrycznych.

Zmiany zapisane w panelu (np. nowy cennik) są od razu widoczne w sklepie otwartym w innej karcie.

## Model danych

Store zapisany pod kluczem `trk_db_v2` w `localStorage`:

| Tabela           | Najważniejsze pola |
|------------------|--------------------|
| `products`       | `id`, `slug`, `title`, `artist`, `category`, `badge`, `basePrice`, `coverImage`, `graffitiTag`, `releaseDate`, `duration`, `tracklist[]`, `palette[4]`, `isActive`, `salesCount`, `createdAt` |
| `store_settings` | `sizes[]` (dopłaty za format), `frames` (czarna/biała: `mode` `fixed`/`perSize`), `customPosterBasePrice`, `shippingMethods[]`, `freeShippingThreshold`, `discountCodes[]`, `categories[]` |
| `customers`      | `id`, `firstName`, `lastName`, `email` (unikalny), `phone`, `defaultAddress`, `addresses[]`, `marketingConsent`, `notes`, `createdAt` |
| `orders`         | `id`, `orderNumber`, `customerId` → `customers.id`, `items[]`, `subtotal`, `discountCode`, `discountAmount`, `shippingMethod`, `shippingCost`, `totalAmount`, `paymentStatus`, `orderStatus`, `trackingNumber`, `adminNote`, `shippingAddress`, `statusHistory[]`, `createdAt` |

Pozycja zamówienia (`orders.items[]`, w SQL tabela `order_items`):
`productId` → `products.id` (lub `null` dla własnego projektu) · `customDesign` · `title` · `size` · `frameOption` (`none` | `black` | `white`) · `posterUnitPrice` · `frameAddonPrice` · `quantity` · `lineTotal`.

Statusy:
- **płatność:** `Oczekuje` · `Opłacone` · `Zwrot`
- **realizacja:** `Nowe` · `W druku` · `Wysłane` · `Dostarczone` · `Anulowane`

### Migracja do Supabase / PostgreSQL

1. W panelu admina → **Baza danych** pobierz `schema.sql` (lub użyj pliku z repozytorium) i `seed.sql`.
2. Uruchom oba w Supabase SQL Editor (lub `psql`) — najpierw schemat, potem dane.
3. Schemat zawiera typy wyliczeniowe, klucze obce, kolumnę generowaną `line_total`, widoki `customer_stats` i `revenue_breakdown` oraz przykładowe polityki RLS.

## Dane demo

- Logowanie klienta: np. `anna.kowalska@example.pl` (lista kont demo pokazuje się w oknie logowania).
- Kody rabatowe: `DROP15` (−15%), `TUBA10` (−10 zł); `VINYL20` jest nieaktywny.
- Płatność „BLIK / szybki przelew” jest symulowana — zamówienie od razu otrzymuje status `Opłacone`.

Ścieżka powrotu do danych startowych: panel admina → **Baza danych** → **Reset do danych fabrycznych**.

## Testy

Testy działają w przeglądarce, bez Node i bez instalowania zależności:

- lokalnie: uruchom `serve.ps1` i otwórz <http://localhost:8080/tests/index.html>
- na GitHub Pages: `https://<login>.github.io/<repo>/tests/index.html`

Zestaw obejmuje 100 testów:

- **jednostkowe** (`tests/unit.test.js`): dane startowe, cennik (plakat + rama jako dodatek, tryb stały i zależny od formatu), rabaty i darmowa dostawa, składanie zamówień i dopasowanie klienta po e-mailu, statusy i historia, LTV, eksport/import z walidacją, CSV, `seed.sql`, zgodność osadzonego schematu z `schema.sql`, escapowanie w generatorze plakatów;
- **import ze Spotify** (`tests/spotify.test.js`): rozpoznawanie linków, paleta z okładki, obsługa błędów oraz import w kreatorze aż po zamówienie i panel admina — z podstawionym `fetch`, bez połączenia ze Spotify;
- **E2E** (`tests/e2e.test.js`): sklep i panel ładowane w ukrytych ramkach — katalog i wybór oprawy, Quick View, kreator, koszyk, checkout (paczkomat i kurier), konto klienta, re-order, śledzenie zamówienia, wszystkie zakładki panelu, zmiana statusów, list przewozowy, cennik, edytor produktu, CRM, import i reset bazy.

Przed testami runner zapisuje dane z `localStorage` i przywraca je po zakończeniu, więc testy nie nadpisują Twojej bazy. Wynik jest też dostępny programowo w `window.__TEST_RESULTS__`.

## Technologie

HTML + vanilla JavaScript, [Tailwind CSS](https://tailwindcss.com) (CDN), fonty Space Grotesk, Plus Jakarta Sans i JetBrains Mono (Google Fonts). Brak zależności npm.

## Import ze Spotify — ograniczenia

Strona działa bez serwera, dlatego korzysta wyłącznie z publicznego endpointu oEmbed Spotify, który zwraca **okładkę i tytuł**. Artysty, listy utworów, daty wydania i czasu trwania Spotify nie udostępnia bez klucza API (wymaga to serwera, np. Cloudflare Worker z Spotify Web API) — klient uzupełnia te pola ręcznie. Okładka zapisywana jest w zamówieniu jako obraz JPEG, a w panelu admina widać link do źródłowego albumu.
