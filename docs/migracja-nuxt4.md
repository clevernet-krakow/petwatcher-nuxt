# Migracja Petwatchera: Nuxt 2 / Vue 2 / Vuetify 2 → Nuxt 4 / Vue 3 / Vuetify 3

Plan z 2026-12-10, podział na sesje i postęp z 2026-12-15 (sekcja 4). Dokument roboczy – aktualizowany po każdym etapie.

## 1. Cel i założenia

| | Teraz | Po migracji |
|---|---|---|
| Nuxt | 2.18.1 (webpack, bez wsparcia od 06.2024) | 4.x (Vite, Nitro) |
| Vue | 2.7.16 (bez wsparcia od 12.2023) | 3.5.x |
| Vuetify | 2.7.2 | 3.x (+ `vite-plugin-vuetify`) |
| Node | 16.20.2 | 22 (już zainstalowany – `~/.nvm/versions/node/v22.12.0`) |
| HTTP w kliencie | `@nuxtjs/axios` | `$fetch` (ofetch, wbudowany w Nuxt) |
| API | Express jako `serverMiddleware` | Ten sam Express podpięty pod Nitro (etap 1), później opcjonalnie trasy `server/api/*` |

Zasady:

- **Wygląd i funkcje bez zmian** – to migracja techniczna, nie redesign. Każdy ekran ma wyglądać i działać jak obecnie (jasny/ciemny motyw, zakładki, „Cofnij”, plakietki, widok na telefonie).
- **Dane nietknięte.** Struktura kolekcji MongoDB się nie zmienia. `.data/mongo` i wpisy użytkownika – nie ruszamy. Testy wyłącznie na kopii testowej (port 3002, osobna, tymczasowa baza).
- **Obecna wersja działa cały czas** – praca na gałęzi `nuxt4`, `master` zostaje bez zmian, aplikacja na porcie 3001 działa normalnie.
- Tryb SPA zostaje (`ssr: false`) – sesja UI jest w localStorage, a prawdziwa w ciasteczku httpOnly.

## 2. Inwentarz – co jest do przeniesienia

Ok. 10,5 tys. linii, z czego ok. 6,7 tys. w plikach `.vue`.

| Obszar | Pliki | Zakres zmian |
|---|---|---|
| Strony | `index`, `register`, `main`, `pets/_id`, `health-card/_id`, `map`, `expenses`, `contacts`, `account` (9) | Vuetify 3 + Options API zostaje; `pets/_id` → `pets/[id]`, `health-card/_id` → `health-card/[id]`; `head()` → `useHead` |
| Komponenty | 19 w `components/` | głównie Vuetify 3 |
| Layouty | `newlayout`, `default`, `print`, `error` | `<Nuxt />` → `<slot />`; `error.vue` → `app/error.vue` |
| Wtyczki | `api.js`, `icons.js`, `ui.js` | `defineNuxtPlugin`, `provide` zamiast `inject`, `Vue.observable` → `reactive` |
| Middleware | `auth.js`, `guest.js` | `defineNuxtRouteMiddleware` + `navigateTo` |
| Usługi / utils | `services/petwatcher.js`, `utils/*` (12) | `services` – axios → `$fetch`; `utils/session.js` – `Vue.observable` → `reactive`; reszta bez zmian |
| API | `api/` (index, db, auth, 12 tras) | bez zmian w logice; zmiana sposobu podpięcia |
| Skrypty | `scripts/dev-fake-db.js`, `traccar.js`, `gps-simulator.js` | `dev-fake-db` uruchamia `nuxi dev` zamiast `nuxt`; reszta bez zmian |
| Style | `assets/app.css`, `assets/variables.scss`, style scoped | `::v-deep` → `:deep()`; klasy Vuetify 2 (`text--secondary` → `text-medium-emphasis` itd.) |

Dobre wiadomości z przeglądu kodu:

- Wykresy (`WeightChart`, `ExpensesChart`, `ExpensesDonut`) to własne SVG – bez biblioteki do migrowania.
- Mapa to zwykły Leaflet – działa z Vue 3 bez zmian (import tylko po stronie klienta).
- Kalendarz to `v-date-picker` z kropkami wydarzeń, nie `v-calendar` – Vuetify 3 ma `VDatePicker` z `events` / `event-color`. Ryzyko mniejsze niż zakładałem.
- Brak Vuex (pusty `store/`), brak filtrów, brak `$set`/`$listeners`. Tylko 2× `.sync` i 7× `beforeDestroy`.

## 3. Najważniejsze zmiany techniczne

### 3.1 Vuetify 2 → 3 (największa część pracy)

Najczęściej używane komponenty: `v-btn` (88), `v-icon` (70), `v-text-field` (42), `v-card*` (~110), `v-alert` (24), `v-list-item*` (~55), `v-select` (12), `v-dialog` (9).

| Vuetify 2 | Vuetify 3 |
|---|---|
| `text`, `depressed`, `outlined` na `v-btn`/`v-alert`/`v-chip` | `variant="text" / "flat" / "outlined"` |
| `dense` | `density="compact"` |
| `small`, `x-small`, `large` | `size="small"` itd. |
| `<v-icon left>` w przycisku | `prepend-icon` na `v-btn` lub `<v-icon start>` |
| `v-list-item-content`, `-icon`, `-avatar`, `-action` | sloty `prepend` / `append`, `title` / `subtitle` jako właściwości |
| `v-tabs-items` + `v-tab-item` | `v-window` + `v-window-item` (zakładki strony zwierzaka) |
| `v-simple-table` | `v-table` |
| `v-subheader` | `v-list-subheader` |
| `v-dialog` `value` / `@input` | `v-model` (`modelValue` / `update:modelValue`) |
| `v-snackbar` z `action` w slocie | slot `actions` |
| `#activator="{ on, attrs }"` + `v-on="on"` | `#activator="{ props }"` + `v-bind="props"` |
| `v-bottom-navigation` | ta sama nazwa, inne właściwości (`grow`, `v-model`) |
| `$vuetify.theme.dark` | `useTheme().global.name.value = 'dark'` |
| `$vuetify.breakpoint.smAndUp` | `useDisplay().smAndUp` |
| `options.customProperties` → `var(--v-primary-base)` | wbudowane: `rgb(var(--v-theme-primary))` |
| klasy `text--secondary`, `white--text` | `text-medium-emphasis`, `text-white` |
| ikony `mdiSvg` przez `this.$icons.mdiX` | `aliases, mdi` z `vuetify/iconsets/mdi-svg` – `$icons` zostaje jako wtyczka |

Kolory motywu (primary `#00897B` / `#4DB6AC` itd.) i font Nunito przenoszę 1:1 do `vuetify.config`.

### 3.2 Vue 2 → 3

- `Vue.observable(...)` → `reactive(...)` w `plugins/ui.js` i `utils/session.js`.
- `beforeDestroy` → `beforeUnmount` (7 miejsc).
- `:active.sync="x"` → `v-model:active="x"` (2 miejsca) – po stronie komponentu `update:active` już jest.
- `v-model` na własnych komponentach: `value`/`input` → `modelValue`/`update:modelValue`.
- `::v-deep .x` → `:deep(.x)`.
- Komponenty zostają w **Options API** – bez przepisywania na `<script setup>` (mniej zmian, mniejsze ryzyko). Przepisanie można zrobić później, plik po pliku.

### 3.3 Nuxt 2 → 4

- Struktura: `app/` (`pages`, `components`, `layouts`, `plugins`, `middleware`, `assets`, `utils`, `app.vue`), `public/` zamiast `static/`, `server/` na API.
- `nuxt.config.ts`: `ssr: false`, `modules`, `vite.vue.template.transformAssetUrls`, `build.transpile: ['vuetify']`, `runtimeConfig` dla `MONGODB_URI`, `JWT_SECRET`, `TRACCAR_*`.
- `head` → `app.head` w konfiguracji, `head()` na stronach → `useHead` lub właściwość `head` przez `definePageMeta`; tytuły „%s - Petwatcher” zostają.
- `layout: 'newlayout'`, `middleware: 'auth'` → `definePageMeta({ layout, middleware })`.
- `this.$route` / `this.$router` działają dalej w Options API.
- Autoimport komponentów działa podobnie – nazwy bez zmian.
- ESLint: `@nuxt/eslint` zamiast `@nuxtjs/eslint-config`.

### 3.4 API

Etap 1 (w tej migracji): plik `server/middleware/api.ts`, który przekazuje żądania `/api/*` do istniejącej aplikacji Express (`fromNodeMiddleware`). Cały kod w `api/` zostaje, łącznie z `/api/health`, ciasteczkami i limitem 4 MB na zdjęcia.

Etap 2 (opcjonalnie, później): przepisanie tras na `server/api/*.ts` (h3) – wtedy Express i `cookie-parser` znikają z zależności.

### 3.5 Klient HTTP

`services/petwatcher.js` dostaje `$fetch` zamiast `$axios` (te same metody, inna składnia: `query` zamiast `params`, `body` zamiast drugiego argumentu). Obsługa 401 (wylogowanie i powrót na logowanie) – w `onResponseError` instancji `$fetch.create`. Komunikaty błędów czytane dziś z `e.response.data.error` → `e.data.error` – do poprawienia we wszystkich `catch` (ok. 30 miejsc), najlepiej przez jedną funkcję pomocniczą `errorMessage(e, fallback)`.

### 3.6 Uruchamianie i wdrożenie

- `npm run dev:local` / `dev:local:lan` – bez zmian w obsłudze (ta sama baza `.data/mongo`), tylko pod Node 22.
- `npm run build` → `.output/`; `npm start` → `node .output/server/index.mjs`.
- `render.yaml` (przygotowany wcześniej, niezacommitowany): `NODE_VERSION` 22, start `node .output/server/index.mjs`. Migrację robimy przed wdrożeniem na Render.
- Traccar i symulator GPS – bez zmian.

## 4. Etapy

Ustalenia (2026-12-15):

- **Migracja w JavaScript i Options API.** TypeScript, `<script setup>` i Pinię dodaje później użytkownik sam – jako ćwiczenia z konspektu nauki (etapy 1–3). Migracja jest dzięki temu o ok. 30–40% krótsza.
- **Jeden etap = jedna nowa sesja** (`/clear` lub nowe okno), żeby kontekst nie puchł. Start sesji: „Kontynuuj migrację wg `docs/migracja-nuxt4.md`, etap N”.
- **Testowanie:** po każdym pliku – lint i build (bez przeglądarki); na końcu etapu – jeden przebieg Playwright po scenariuszach etapu i kilka zrzutów; pełny przebieg tylko w etapie 6.
- **Na końcu etapu:** commit na `nuxt4` + wpis w sekcji „Postęp” poniżej (co zrobione, uwagi dla następnej sesji).
- Testy wyłącznie na kopii testowej (port 3002, `dev:fake` – tymczasowa baza). Wersja użytkownika (port 3001, `.data/mongo`) – nie ruszamy.

| # | Sesja | Zakres | Sprawdzenie na końcu |
|---|---|---|---|
| 0 | Przygotowanie | Odłożenie zmian pod Render (`git stash`), gałąź `nuxt4`, zrzuty ekranu „przed” (jasny, ciemny, telefon) w `zrzuty/przed/` | — |
| 1 | Szkielet | Nuxt 4, Vuetify 3, Node 22; konfiguracja, motywy, font, ikony; wtyczki `api` / `ui` / `icons`, sesja, middleware; Express pod Nitro; skrypty `dev:local` / `dev:fake`; layouty `newlayout` / `default` / `print` / `error`, `AppNotifier`; logowanie i rejestracja | logowanie / wylogowanie, `/api/health`, pasek, menu konta, przełącznik motywu, dolna nawigacja na telefonie |
| 2 | Pulpit | `main`, `PetForm`, `PetPhoto`, `UserAvatar`, `UpcomingEvents`, `TodayDoses`, `EventsCalendar` (ryzyko: kropki w kalendarzu) | dodanie / edycja zwierzaka, plakietki, kalendarz z wydarzeniami, usuwanie z „Cofnij” |
| 3 | Strona zwierzaka – zdrowie | `pets/[id]` z zakładkami, `TreatmentsCard`, `MedicationsCard`, `WeightCard` + `WeightChart`, `PetNotes` | zakładki w URL (`?tab=`), zabiegi i przypomnienia, dawki leków, wykres wagi, notatki z „Cofnij” |
| 4 | Strona zwierzaka – reszta + mapa | `PhotoGallery`, `ContactsManager`, `PetTrackingCard`, `PetMap`, strony `map` i `contacts` | upload zdjęć i zdjęcie profilowe, kontakty, mapa (z Traccarem i symulatorem GPS) |
| 5 | Wydatki, konto, karta zdrowia | `expenses` + `ExpensesChart` / `ExpensesDonut` / `ExpensesTotals`; `account` (awatar, kolory); `health-card/[id]` + layout `print` | wykresy, sumy, filtry miesięcy, zmiana awatara, podgląd wydruku |
| 6 | Odbiór | Pełny przebieg Playwright, porównanie ze zrzutami „przed”, lint, build produkcyjny, pomiar RAM, aktualizacja `render.yaml` (Node 22) i dokumentacji | sprawdzenie przez użytkownika → scalenie do `master` tylko za jego zgodą |

Etapy 3 i 4 są największe. Każdy etap powinien zmieścić się w jednym oknie limitu.

### Postęp

- **Etap 0 – gotowy (2026-12-15).**
  - Zmiany pod Render (`render.yaml`, `/api/health`, `PORT`/`HOST` w `nuxt.config.js`, `engines` w `package.json`) odłożone: `git stash list` → „render: przygotowanie do wdrozenia (wstrzymane do czasu migracji)”. Przywrócić po migracji (`git stash pop` na `master` lub ręcznie na `nuxt4`) i zaktualizować pod Nuxt 4 (Node 22, start `node .output/server/index.mjs`).
  - Gałąź `nuxt4` utworzona z `master` (02fa274).
  - Zrzuty „przed”: `zrzuty/przed/` (poza gitem). Spis w `zrzuty/przed/README.md`.

- **Etap 1 – gotowy (2026-12-15).**
  - Zakres z planu zrobiony: struktura `app/`/`public/`/`server/`, `package.json`/`nuxt.config.js`/ESLint flat config, wtyczki (`vuetify`, `api`, `icons`, `ui`), middleware auth/guest, `utils/session.js`, Express pod Nitro (`server/middleware/api.js`), layouty (`newlayout`, `default`, `print`, `error`→`app/error.vue`), `AppNotifier`, strony `index`/`register`, `services/petwatcher.js` → `$fetch`.
  - Commity na `nuxt4` (7): `1aed1cf` struktura+zależności, `564c180` API pod Nitro + `/api/health`, `da33e99` wtyczki/middleware/sesja, `7a4d5fd` layouty+AppNotifier, `49bbdf7` logowanie/rejestracja+serwis, `f04a226` `definePageMeta` na pozostałych stronach, `5dbc358` poprawka `v-for :key`, `a68c524` Playwright.
  - Build (`npm run build`) i `npm run lint` przechodzą czysto dla plików tego etapu. `npm run lint` całościowo pokazuje jeszcze 9 błędów/10 ostrzeżeń – wyłącznie w plikach innych etapów (`beforeDestroy`→`beforeUnmount` w `ExpensesChart`/`PetMap`/`PetTrackingCard`/`PhotoGallery`/`TodayDoses`/`WeightChart`/`map.vue`, `.sync` w `expenses.vue`/`ExpensesTotals.vue`, kilka nieaktualnych `// eslint-disable-line no-console` w `api/routes/*`) – do wyczyszczenia przy okazji ich własnych etapów.
  - Playwright: `tests/e2e/stage1.spec.js` (3 scenariusze z listy sprawdzenia), `playwright.config.js` wskazuje na systemowego Google Chrome (`/usr/bin/google-chrome`) zamiast przeglądarki pobieranej przez Playwright – ten komputer (Ubuntu 20.04) nie jest na liście wspieranych przez `npx playwright install`. Uruchomienie: `npm run dev:fake -- --port 3002` w jednym terminalu, `npx playwright test` w drugim.
  - Uwagi dla kolejnych sesji:
    - `pets/_id.vue` i `health-card/_id.vue` zostały przy starej nazwie (`_id.vue`) – zmiana na `[id].vue` zaplanowana na, odpowiednio, etap 3 i 5; do tego czasu `$route.params.id` tam nie zadziała (oczekiwane).
    - `app/pages/account.vue` ma własny, jeszcze nieprzekonwertowany helper `errorText` (stary kształt błędu z axios) – do zmiany na `errorMessage()` w etapie 5 razem z resztą tej strony.
    - Ostrzeżenie `Duplicated imports "STATUS_CHIPS"` (`app/utils/medications.js` / `app/utils/treatments.js` eksportują tę samą nazwę) – pre-istniejące, nie dotyczy tego etapu; do rozwiązania przy etapie 3.
    - `eslint.config.mjs` dostał dwie reguły inne niż domyślne `@nuxt/eslint`: `caughtErrors: 'none'` (projekt ma mnóstwo celowo pustych `catch (e) {}`) i wyłączone `vue/require-explicit-emits` (dynamiczne `$emit` w kilku miejscach) – zgodnie z dotychczasowym stylem kodu, nie restrykcją nowego configu.
    - `scripts/dev-fake-db.js` wskazuje teraz na `node_modules/@nuxt/cli/bin/nuxi.mjs` (Nuxt 4 nie ma już osobnego pakietu `nuxi`).

- **Etap 2 – gotowy (2026-12-16).**
  - Zakres z planu zrobiony: `main.vue` (pulpit), `PetForm`, `PetPhoto` (bez zmian – już kompatybilny), `UserAvatar`, `UpcomingEvents`, `TodayDoses`, `EventsCalendar`.
  - Vuetify 2 → 3 wg tabeli z p. 3.1: `variant`/`size`/`density` zamiast `text`/`small`/`dense`, `v-list-item` ze slotami `#title`/`#subtitle`/`#prepend`/`#append` zamiast `v-list-item-content`/`-title`/`-subtitle`/`-action`, `v-list-subheader` zamiast `v-subheader`, klasy `*--text` → `text-*`, `v-chip`/`v-icon` `dark`/`x-small` → `class="text-white"`/`size="x-small"`, `v-select`/`v-combobox` z `item-title="text"` (dane mają `{value, text}`, domyślny klucz Vuetify 3 to `title`).
  - `v-form.validate()` w `PetForm.submit()` zmieniony na `async`/`await` (w Vuetify 3 zwraca Promise z `{ valid }`, nie `boolean`).
  - `v-file-input` w `PetForm` – model to teraz tablica plików (nawet bez `multiple`); zamiast `@change` jest `watch: { imageFile }`, które samo rozpakowuje `files[0]`.
  - `errorMessage()` (z etapu 1) użyty też w `main.vue` zamiast ręcznego `e.response.data.error`.
  - `UserAvatar`: `<v-icon dark>` (tylko wymuszał biały kolor w Vuetify 2) → `<v-icon color="white">` (prop `dark` w ogóle zniknął z komponentów w Vuetify 3).
  - **`EventsCalendar` – największe ryzyko z planu, zweryfikowane wizualnie (zrzuty w sesji):**
    - `v-date-picker`: model w Vuetify 3 to obiekt `Date`, nie string ISO jak w v2. Reszta kodu (`$api`, `colorsByDate`, porównania dat) zostaje na stringu ISO – dodany computed `pickerDate` (get/set) konwertujący `Date ↔ toIsoDate()` w jedną i drugą stronę, tylko do bindowania na `v-date-picker`.
    - `:events`/`event-color` (kropki pod datami) **działają tak samo jak w Vuetify 2** – potwierdzone zrzutem ekranu, więc nie był potrzebny opisany w ryzykach fallback ze slotem dnia.
    - `full-width`/`no-title` (Vuetify 2) → `width="100%"`/`hide-header` (Vuetify 3) – siatka ma poprawnie 7 kolumn (P–N), sprawdzone zrzutem.
    - Lokalizacja na polski **nie działała** z samym propsem `locale="pl-PL"` na komponencie (miesiąc i dni tygodnia wychodziły po angielsku) – trzeba było dodać globalną konfigurację `locale`/`date.locale` w `plugins/vuetify.js` (`import { pl } from 'vuetify/locale'`, `locale: { locale: 'pl', messages: { pl } }`, `date: { locale: { pl: 'pl-PL' } }`) i zmienić prop na komponencie na `locale="pl"` (krótki klucz, nie `pl-PL`) – to on jest mapowany przez `date.locale` na `pl-PL` dla faktycznego formatowania przez `Intl`.
  - Testy: `tests/e2e/stage2.spec.js` (dodanie zwierzaka + plakietka + usunięcie z potwierdzeniem; dodanie wydarzenia widoczne w dwóch miejscach – widżet „Najbliższe” i lista w kalendarzu). Pełny zestaw (`stage1` + `stage2`, 5 testów) przechodzi na `npm run dev:fake -- --port 3002`.
  - `npm run lint` i `npm run build` przechodzą czysto dla plików tego etapu (te same 8 przedistniejących błędów spoza etapu 2, jak w etapie 1).
  - Uwagi dla kolejnych sesji:
    - Nie weryfikowano jeszcze zachowania `v-date-picker` z wieloma kolorami na jeden dzień (kilka zwierzaków z wydarzeniem tego samego dnia) – warto dorzucić taki scenariusz do testu w etapie 3/4, gdy będzie więcej danych testowych z różnymi `petid`.
    - `plugins/vuetify.js` ma teraz też globalną lokalizację – przy kolejnych komponentach korzystających z formatowania dat przez Vuetify (nie przez własne `utils/date.js`) powinno to już działać od razu, bez dodatkowej konfiguracji.

- **Etap 3 – gotowy (2026-12-16).**
  - Zakres z planu zrobiony: `pets/_id.vue` → `pets/[id].vue` z zakładkami, `TreatmentsCard`, `MedicationsCard`, `WeightCard` + `WeightChart`, `PetNotes`.
  - Vuetify 2 → 3 wg tabeli z p. 3.1: `v-tabs-items`/`v-tab-item` → `v-window`/`v-window-item` (zakładka trzymana w `?tab=` działa tak samo, indeksowanie bez zmian), `v-simple-table` → `v-table`, `v-list-item-content`/`-action` → sloty `#title`/`#subtitle`/`#append`, `v-subheader` → `v-list-subheader`, `text--secondary`/`grey--text`/`orange--text`/`light-blue--text` → `text-medium-emphasis`/`text-grey`/`text-orange`/`text-light-blue`, `::v-deep` → `:deep()`, `x-small dark` na czipach → `size="x-small" class="text-white"`, `depressed` usunięty (przyciski główne zostają na domyślnym wariancie, zgodnie z etapami 1–2).
  - `v-form.validate()` w `TreatmentsCard`/`MedicationsCard` zmienione na `async`/`await` (jak w etapie 2).
  - `head()` na stronie zwierzaka (tytuł zależny od załadowanych danych) zastąpiony `setup() { useHead(...) }` z `ref` aktualizowanym w `fetchPet()` – pierwszy taki przypadek w migracji (etapy 1–2 miały tylko statyczne tytuły).
  - `this._isDestroyed` (wewnętrzne pole Vue 2) w `TreatmentsCard.remove()` zastąpione własną flagą `unmounted` ustawianą w `beforeUnmount()`.
  - **Znaleziony i naprawiony błąd z etapu 2:** `EventsCalendar.vue` używał `this.$vuetify.theme.currentTheme.secondary` (API Vuetify 2) zamiast Vuetify 3 (`theme.current.colors.secondary`) – nie wysypywało się wcześniej, bo kropki w kalendarzu z kolorem „per zwierzak” (gałąź `petId` prawdziwe) nie były jeszcze testowane; ten sam błąd poprawiony w `WeightChart.vue` (`theme.dark`/`theme.currentTheme.primary` → `theme.current.dark`/`theme.current.colors.primary`) – wykres wagi teraz poprawnie zmienia kolor w trybie ciemnym (zweryfikowane zrzutem ekranu).
  - **Druga naprawiona usterka:** `v-select` w formularzach `TreatmentsCard` (pole „Rodzaj”) i `MedicationsCard` (pole „Jak często”) nie miały `item-title`/`item-value` – dane mają klucze `{value, text}`, a domyślny klucz Vuetify 3 to `title`, więc pole pokazywało `[object Object]`. Wykryte przez test Playwright (accessibility snapshot), nie przez oglądanie – warto to mieć na uwadze w kolejnych etapach: każdy `v-select`/`v-combobox` na danych z kluczem `text` potrzebuje `item-title="text"`.
  - Kolizja nazw `STATUS_CHIPS` (ostrzeżenie ESLint z etapu 1) rozwiązana przez zmianę na `TREATMENT_STATUS_CHIPS` / `MEDICATION_STATUS_CHIPS` w `utils/treatments.js` / `utils/medications.js`.
  - `errorMessage()` (z etapu 1) użyty też w `MedicationsCard.save()` i `pets/[id].vue` `updatePet()`.
  - Testy: `tests/e2e/stage3.spec.js` (zakładki w URL + zabieg widoczny w kalendarzu i na pulpicie; lek z dawką dzisiaj + waga z wykresem + notatka z „Cofnij”). Pełny zestaw (`stage1`+`stage2`+`stage3`, 7 testów) przechodzi na `npm run dev:fake -- --port 3002`.
  - `npm run lint` i `npm run build` przechodzą czysto dla plików tego etapu (te same 7 przedistniejących błędów spoza etapu 3, jak w etapach 1–2).
  - Uwagi dla kolejnych sesji:
    - `docs/migracja-nuxt4-etap1-opis.pdf` zaktualizowany o rozdziały etapów 2 i 3 (brak źródła HTML w repo – PDF zrekonstruowany z `pdftotext`/próbek kolorów i scalony przez `pypdf`; dokument teraz obejmuje etapy 1, 2 i 3, w tej kolejności).
    - Strona `pets/[id].vue` używa jeszcze niemigrowanych komponentów z etapu 4 (`PhotoGallery`, `PetTrackingCard`, `ContactsManager`) – działają (zakładki galeria/lokalizacja/kontakty), ale ich wygląd nadal jest z Vuetify 2 do czasu etapu 4.
    - Ten sam wzorzec `item-title`/`item-value` wart sprawdzenia z góry przy etapach 4–5 (np. `ContactsManager` ma pewnie `v-select` na typie kontaktu).

- **Etap 4 – gotowy (2026-12-17).**
  - Zakres z planu zrobiony: `PhotoGallery`, `ContactsManager`, `PetTrackingCard`, `PetMap`, strony `map` i `contacts`.
  - Vuetify 2 → 3 wg tabeli z p. 3.1: `left`/`small`/`text`/`dense` → `start`/`size="small"`/`variant="text"`/`density="compact"`, `fab small` → `icon size="small"` (w Vuetify 3 nie ma propu `fab` – przycisk `icon` jest już okrągły), `v-list-item-avatar`/`-content`/`-title`/`-subtitle`/`-action` → sloty `#prepend`/`#title`/`#subtitle`/`#append` na `v-list-item` (`ContactsManager`, strona `map`), `v-subheader` → `v-list-subheader`, `grey--text`/`success--text`/`error--text` → `text-grey`/`text-success`/`text-error`, `x-small dark` na czipach → `size="x-small" class="text-white"`, `v-select` wielokrotny (`multiple chips small-chips deletable-chips`) → `multiple chips closable-chips` (Vuetify 3 nie ma `small-chips`) z `item-title="text"`/`item-value="value"` (dane mają klucz `text`, jak w etapie 3).
  - `$vuetify.breakpoint.xsOnly` (pełny ekran lightboxa na telefonie w `PhotoGallery`) → `vuetify.display.xs.value` (ten sam wzorzec co `vuetify.theme`/`vuetify.display.smAndUp` w `newlayout.vue` z etapu 1, zamiast kompozycyjnego `useDisplay()` – komponent zostaje w Options API).
  - `v-form.validate()` w `ContactsManager` zmienione na `async`/`await` (jak w etapach 2–3).
  - `head: { title }` (dwie strony statyczne, `map`/`contacts`) → `setup () { useHead({ title }) }`, jak strony z etapu 1 (`index`/`register`).
  - `ContactsManager.save()` czytał błąd starym sposobem (`e.response.data.error`) – zamienione na `errorMessage()` (helper z etapu 1), tak jak reszta projektu.
  - `PetMap.vue` (czysty Leaflet, bez Vuetify) – jedyna zmiana to `beforeDestroy` → `beforeUnmount`.
  - Testy: `tests/e2e/stage4.spec.js` (dodanie zdjęcia + ustawienie jako główne + usunięcie; dodanie kontaktu na stronie zwierzaka widoczne na `/contacts`; strona `/map` i zakładka „Lokalizacja” bez skonfigurowanego lokalizatora GPS). Pełny zestaw (`stage1`–`stage4`, 10 testów) przechodzi na `npm run dev:fake -- --port 3002`.
  - Scenariusz z prawdziwym Traccarem i symulatorem GPS (ruchoma pozycja, kropki online/offline, trasa) **nie został zautomatyzowany** – wymaga uruchomionych `npm run traccar` i `npm run gps:sim`, do ręcznej weryfikacji przez użytkownika przed scaleniem do `master`.
  - `npm run lint` i `npm run build` przechodzą czysto dla plików tego etapu (te same 3 przedistniejące błędy spoza etapu 4 – `beforeDestroy` w `ExpensesChart.vue` i `.sync` w `ExpensesTotals.vue`/`expenses.vue` – do etapu 5).
  - Uwagi dla kolejnych sesji:
    - Strona zwierzaka (`pets/[id].vue`) już miała gotowy, zgodny z Vuetify 3 fragment dla zakładki „Lokalizacja” (komunikat „brak lokalizatora” z `v-icon size="56"`) – nic nie trzeba było tam zmieniać.
    - Wzorzec `item-title`/`item-value` (znaleziony w etapie 3) potwierdzony też w `ContactsManager` – każdy kolejny `v-select`/`v-combobox` z danymi `{value, text}` (np. etap 5: filtr miesięcy w `expenses.vue`) będzie potrzebował tego samego.

- **Etap 5 – gotowy (2026-12-21).**
  - Zakres z planu zrobiony: `expenses.vue` + `ExpensesChart`/`ExpensesDonut`/`ExpensesTotals`; `account.vue` (awatar, kolory); `health-card/_id.vue` → `health-card/[id].vue` + layout `print` (layout był już zgodny z Vuetify 3/Vue 3 od etapu 1 – bez zmian).
  - Vuetify 2 → 3 wg tabeli z p. 3.1: `text`/`dense`/`left`/`small`/`x-small dark`/`x-small outlined` → `variant="text"`/`density="compact"`/`start`/`size="small"`/`size="x-small" class="text-white"`/`size="x-small" variant="outlined"`, `v-simple-table dense` → `v-table density="compact"`, `v-card outlined` → `v-card variant="outlined"` (pierwszy przypadek w migracji – ten sam prop co na `v-btn`/`v-alert`/`v-chip`), `grey--text`/`orange--text`/`green--text`/`error--text`/`primary--text` → `text-grey`/`text-orange`/`text-green`/`text-error`/`text-primary`, `v-alert dense dismissible` → `density="compact" closable` (jak w etapach 2–4), `v-select` na danych `{value, text}` (filtr zwierzaka, kategoria, zwierzak w formularzu wydatku) → `item-title="text"`/`item-value="value"`.
  - **Dwie przedistniejące usterki Vuetify 2→3 z etapów wcześniejszych, odłożone na ten etap (zgodnie z notatką z etapu 4), teraz naprawione:** `:active.sync="..."` na `ExpensesDonut` (w `expenses.vue` i `ExpensesTotals.vue`) → `v-model:active="..."` (Vue 3 nie ma `.sync`; komponent już emitował `update:active`, więc zmiana jest tylko w rodzicu) oraz `beforeDestroy` w `ExpensesChart.vue` → `beforeUnmount`.
  - `$vuetify.theme.dark` (w `ExpensesDonut`/`ExpensesChart`, ten sam błąd co `$vuetify.theme.currentTheme.*` znaleziony w etapie 3) → `$vuetify.theme.current.dark`/`$vuetify.theme.current.colors.error`.
  - `v-progress-linear :value="..."` → `:model-value="..."` (pasek kategorii w donucie; ten sam wzorzec co pasek postępu uploadu w `PhotoGallery` z etapu 4).
  - `v-form.validate()` w `expenses.vue` (dialog wydatku), `account.vue` (e-mail, hasło) zmienione na `async`/`await` (jak w etapach 2–4).
  - `errorText()` (lokalny helper w `account.vue`, stary kształt błędu z axios) zastąpiony `errorMessage()` – ostatnie miejsce w projekcie z własnym odpowiednikiem tego helpera (wzmiankowane jako dług z etapu 1).
  - `this._isDestroyed` (wewnętrzne pole Vue 2, w `expenses.vue remove()`) zastąpione własną flagą `unmounted` ustawianą w `beforeUnmount()` (ten sam wzorzec co `TreatmentsCard` z etapu 3).
  - `v-chip-group @change` (wybór stylu awatara w `account.vue`) → `@update:model-value` (Vuetify 3 nie emituje już osobnego `change` – `v-model` i tak reaguje tylko na realną zmianę wartości, więc zachowanie jest identyczne).
  - `head: { title }` (`expenses.vue`, `account.vue`, statyczne) → `setup () { useHead({ title }) }`; `head() { return {...} }` (`health-card/[id].vue`, tytuł zależny od zwierzaka) → `setup () { const pageTitle = ref(...); useHead({ title: () => pageTitle.value }) }`, ustawiany w `created()` po wczytaniu zwierzaka – ten sam wzorzec co strona zwierzaka z etapu 3.
  - `pets/_id.vue` → `pets/[id].vue` był już zrobiony w etapie 3; tym razem to `health-card/_id.vue` → `health-card/[id].vue` (zapowiedziane w etapie 1). `this.$route.params.id` zadziałał od razu w Options API, bez zmian.
  - Testy: `tests/e2e/stage5.spec.js` (dodanie wydatku widoczne w liście/wykresie/sumach; filtr miesięcy nie wywala błędu; zmiana awatara; karta zdrowia pokazuje dane zwierzaka i przycisk druku). Pełny zestaw (`stage1`–`stage5`, 14 testów) przechodzi na `npm run dev:fake -- --port 3002`.
  - `npm run lint` i `npm run build` przechodzą czysto (0 błędów) – obie przedistniejące usterki z etapu 4 (`.sync`, `beforeDestroy`) naprawione w tym etapie, zostały tylko niezwiązane ostrzeżenia `eslint-disable` w `api/`/`scripts/` (pre-istniejące od etapu 1, nie dotyczą tego etapu).
  - Uwagi dla kolejnych sesji:
    - `node_modules` na tej maszynie trzeba było przeinstalować (`npm install` pod Node 22) przed `lint`/`build` – zostały z gałęzi `master` (Nuxt 2.18.1); po `git checkout nuxt4` `package.json` wskazuje Nuxt 4/Vue 3/Vuetify 3, ale stare `node_modules` z tego nie wiedzą, dopóki się ich nie przeinstaluje. Warto to zrobić na początku etapu 6 (albo przy każdym powrocie do tej gałęzi na nowej sesji), zanim `npx nuxi prepare`/`npm run lint` zwrócą mylące błędy modułów.
    - Test zmiany awatara w `stage5.spec.js` musiał wybierać opcję `.avatar-option:not(.selected)` zamiast zawsze pierwszej – inaczej przy powtórnym uruchomieniu (dane z poprzedniego przebiegu już zapisane) przycisk „Zapisz avatar” zostaje wyłączony, bo nic się nie zmienia. Ten sam problem może dotyczyć innych testów, które coś zapisują i porównują stan „przed/po” – warto o tym pamiętać przy etapie 6 (pełny przebieg Playwright).
    - Scenariusz z realnym Traccarem/GPS z etapu 4 wciąż **nie zautomatyzowany** – zostaje do ręcznej weryfikacji w etapie 6.

- **Etap 6 – gotowy (2026-12-21).**
  - Zakres z planu zrobiony, bez porównania ze zrzutami „przed” piksel-po-pikselu (pominięte na prośbę użytkownika, dla oszczędności kosztu – do ewentualnego ręcznego przejrzenia przez użytkownika przed scaleniem).
  - **Build produkcyjny ujawnił prawdziwy błąd, niewidoczny w dev evie:** `npm run build` + `node .output/server/index.mjs` kończyło się `TypeError: express is not a function`. Przyczyna: Nitro w trybie produkcyjnym bundluje `server/middleware/api.js` razem z całym `api/` (Expressem, Mongo, bcryptjs, jsonwebtoken) przez Rollup; Rollup-owy plugin CommonJS→ESM źle interpretuje `module.exports = funkcja` (dokładnie taki kształt ma eksport paczki `express`) i w efekcie `express` przestaje być wywoływalną funkcją. W trybie dev (`nuxt dev`) tego samego mostka Nitro nie bundluje tym samym mechanizmem, więc błąd nie był widoczny wcześniej – to jedyny powód, czemu dotrwał do etapu „Odbiór”.
  - Naprawa: `server/middleware/api.js` ładuje teraz `api/index.js` przez `createRequire()` (natywny `require` Node.js) zamiast przez `import`, z bazową ścieżką wyliczaną z `process.cwd()` (katalog, z którego uruchamiane jest `npm start`/Render), a nie ze (przeniesionej w `.output/`) własnej lokalizacji pliku. Dzięki temu `api/` w ogóle nie trafia do bundla Nitro – Node wczytuje je dokładnie tak samo jak w dev. Próbowano też prostszego podejścia (`nitro.externals.external: ['express', ...]` w `nuxt.config.js`) – samo to nie wystarczyło, bo Rollup i tak owijał import dla interopu; zostało usunięte na rzecz `createRequire`.
  - Zweryfikowano end-to-end na throwaway bazie (`dev-fake-db.js`, dane tracone po zatrzymaniu): `node .output/server/index.mjs` z realnym `MONGODB_URI` wskazującym na tę bazę, `curl /api/health` → `{"ok":true}` (status 200; wcześniej, bez bazy, poprawnie `{"ok":false}`/503 – health check faktycznie sprawdza połączenie z Mongo, nie tylko czy proces żyje), `curl /api/login` z nieprawidłowymi danymi → `401 Not logged in` (potwierdza, że trasy Express faktycznie routują, a nie np. 500/crash).
  - Pełny przebieg Playwright (`stage1`–`stage5`, 14 testów) na `npm run dev:fake -- --port 3002`: **14/14 zielone**.
  - `npm run lint`: 0 błędów (tylko 10 pre-istniejących ostrzeżeń `eslint-disable` w `api/`/`scripts/`, spoza zakresu migracji – te same, co w etapach 1–5).
  - `npm run build`: bez błędów, ok. 7–10 s; po naprawie `express` bundel Nitro spadł z 4,20 MB do 1,07 MB (api/ i jego zależności nie są już w nim duplikowane).
  - Pomiar RAM: serwer produkcyjny (`node .output/server/index.mjs`), po kilku żądaniach (strona główna + `/api/health`) ustabilizowany RSS ≈ 84 MB (0,2% pamięci maszyny testowej) – bardzo mało, wystarczy na darmowy plan Render.
  - `package.json`: dodano `"engines": { "node": "22.x" }`.
  - `render.yaml` (nowy plik, wcześniej istniał tylko jako niezacommitowany szkic w `git stash` na `master` – zawartość nieaktualna, bo pisana pod Nuxt 2/Node 16): `runtime: node`, `buildCommand: npm ci && npm run build`, `startCommand: node .output/server/index.mjs`, `healthCheckPath: /api/health`, `NODE_VERSION: 22.24.0`.
  - Scenariusz z realnym Traccarem/GPS (z etapu 4) pozostaje **nieautomatyzowany** – do ręcznej weryfikacji przez użytkownika przed scaleniem do `master`.
  - Uwagi dla kolejnych sesji / dla użytkownika przed scaleniem:
    - Scalenie do `master` i jakikolwiek `git push` gałęzi `nuxt4` wymaga wyraźnej zgody użytkownika (zgodnie z zasadą z sekcji 6) – nic z etapu 6 nie zostało wypchnięte ani zmergowane.
    - Przed scaleniem warto: (1) ręcznie przejrzeć wygląd kluczowych stron na żywo (zrzuty „przed” czekają w `zrzuty/przed/`, porównanie piksel-po-pikselu pominięte w tym etapie), (2) ręcznie sprawdzić scenariusz GPS z prawdziwym Traccarem (`npm run traccar` + `npm run gps:sim`).
    - Stary, niezacommitowany `git stash` „render: przygotowanie do wdrozenia” (z etapu 0, na `master`) jest teraz nieaktualny (pisany pod starą składnię `nuxt.config.js` Nuxt 2 i Node 16) – do usunięcia (`git stash drop`) po scaleniu, zamiast odtwarzania.

## 5. Ryzyka

| Ryzyko | Prawdopodobieństwo | Co robimy |
|---|---|---|
| Różnice w wyglądzie Vuetify 3 (odstępy, wysokości pól, typografia) | wysokie | porównanie zrzutów przed / po, poprawki w `app.css` i domyślnych ustawieniach komponentów (`defaults` w Vuetify) |
| Kropki wydarzeń w kalendarzu (kilka kolorów na dzień) | średnie | `VDatePicker` z `events` / `event-color`; jeśli nie wystarczy – slot dnia z własnymi kropkami |
| Formularze: walidacja (`rules`, `v-form.validate()` zwraca Promise) | średnie | przejrzeć 15 formularzy, `await form.validate()` |
| `v-combobox` / `v-select` – inny kształt `items` (`text` → `title`) | średnie | `item-title="text"` lub zmiana danych |
| Express pod Nitro: przesyłanie dużych zdjęć, ciasteczka | niskie | test galerii i logowania na kopii testowej |
| Leaflet przy `ssr: false` | niskie | jak dziś – import w komponencie klienckim |
| `mongodb-memory-server` pod Node 22 | niskie | wersja 10.x działa z Node 22 (używana już w innym projekcie na tym komputerze) |

## 6. Kryteria gotowości

- Wszystkie 9 stron i 19 komponentów przeniesione, `npm run lint` bez błędów, `npm run build` przechodzi.
- Scenariusze sprawdzone na kopii testowej: logowanie / wylogowanie / 401, dodanie / edycja / usunięcie zwierzaka (z potwierdzeniem), zabiegi i przypomnienia w kalendarzu, leki i dawki dziś, waga z wykresem, notatki z „Cofnij”, galeria (dodanie, zdjęcie profilowe), kontakty, wydatki z wykresami, mapa i GPS (z Traccarem i symulatorem), karta zdrowia i druk, konto i awatar, przełącznik motywu, widok na telefonie.
- Ta sama baza `.data/mongo` działa z nową wersją bez żadnej konwersji danych.
- Zgoda użytkownika przed scaleniem do `master` i przed jakimkolwiek `git push`.

## 7. Poza zakresem (na później)

- Przepisanie komponentów na `<script setup>` / Composition API – robi użytkownik w ramach nauki.
- Pinia zamiast `reactive` w `utils/session.js` / `plugins/ui.js` – robi użytkownik w ramach nauki.
- TypeScript w całym projekcie – robi użytkownik w ramach nauki.
- Przeniesienie API z Expressa na trasy Nitro (etap 2 z p. 3.4).
- Przypomnienia e-mailem, wdrożenie na Render – osobne zadania, po migracji.

## 8. Synchronizacja z `master` (po etapie 6)

Po zakończeniu etapu 6 na `master` powstało 16 commitów, których na `nuxt4` jeszcze nie było (gałąź
odgałęziona wcześniej, 02fa274). Przenoszenie podzielone na kategorie, jedna sesja na kategorię.

**Synchronizacja zakończona (2026-12-22)** – wszystkie cztery kategorie poniżej zrobione. `nuxt4`
ma teraz pełną treść tamtych 16 commitów z `master` (w migracyjnej, Nuxt 4/Vuetify 3 formie), plus
własne poprawki i testy z etapów 1–6. Pozostaje to, co z sekcji 6 (kryteria gotowości) i uwag etapu
6 jeszcze nie zrobione: ręczne porównanie wyglądu ze zrzutami „przed”, ręczna weryfikacja GPS z
prawdziwym Traccarem, i zgoda użytkownika na scalenie do `master` / `git push`.

- **Poprawki/bugfixy – zrobione (2026-12-21):**
  - Avatar: karta „Avatar” zawijała się na dwie linie zamiast jednego wiersza (`account.vue`, port
    master's `3e72a7b`) – w Vuetify 3 `.v-card-title` jest domyślnie `display: block` (w Vuetify 2
    było `flex`), więc oprócz `align-items: center` z oryginalnej poprawki trzeba było dodać
    `display: flex` – inaczej 64-pikselowy awatar (zwykły `<div>`) wypychał się na nową linię.
  - Mobile layout: zakładki na stronie zwierzaka jako kafelki, nagłówek wydatków w kolumnie (port
    `37288ab`) – `$vuetify.breakpoint.xsOnly` → ustalony w tej gałęzi wzorzec
    `vuetify.display.xs.value` (z `plugins/vuetify.js`), `::v-deep` → `:deep()`, `depressed` →
    `variant="flat"`, `grey lighten-4` → `grey-lighten-4`.
  - PORT/HOST z env (`6c384c8`) – **nie dotyczy tej gałęzi**: Nitro (serwer produkcyjny Nuxt 4) już
    domyślnie czyta `PORT`/`HOST` z env, bez potrzeby zmian w `nuxt.config.js` (ustalone już w
    etapie 6 przy pisaniu `render.yaml`).
  - Przyciski akcji na stronie zwierzaka – zawijanie zamiast obcinania na telefonie (port `74c8ffb`,
    `301c34e`) – w Vuetify 3 `.v-card-actions` ma domyślnie `gap: 0.5rem`, więc nie trzeba (jak w
    Vuetify 2) nadpisywać `margin-left` reguły dla przycisku na początku zawiniętej linii – samo
    `flex-wrap` wystarcza. Na razie tylko 2 przyciski (Edytuj/Karta zdrowia) – trzeci („Karta
    ratunkowa”) doczeka się tej klasy przy okazji portowania funkcji karty ratunkowej.
  - Pozostałe 3 commity mobile CSS z tej samej sesji na `master` (`8020d4c`, `5b5f3b4`, `3777529`)
    dotyczą wyłącznie `RescueCardDialog.vue` – komponentu, który nie istnieje jeszcze na tej gałęzi
    (patrz niżej) – do zrobienia razem z tą funkcją.

- **CI workflow – zrobione (2026-12-21):** `.github/workflows/ci.yml` skopiowany z `master`, Node
  22.24.0 zamiast 16.20.2, triggery rozszerzone o `nuxt4` (oprócz `master`) na czas, gdy gałąź jest
  niezmergowana. Poprawka lintu `b2b4157` (kolejność importów `crypto`/`bcryptjs` w `api/users.js`)
  nie dotyczy – ten plik na `nuxt4` jeszcze nie importuje `crypto` (doda go dopiero funkcja e-mail
  poniżej).

- **Wymiana grafiki powitalnej – zrobione (2026-12-22):** `407c284`, `781d9be`, `54e5e1c`
  (SVG → grafika użytkownika → naturalny rozmiar) przeniesione jako jeden commit – tylko stan
  końcowy był istotny: `app/assets/logo.jpg` nadpisany finalną ilustracją z `master`, `.logo` w
  `app/pages/index.vue` straciło `max-height: 240px` na rzecz `border-radius: 16px` (jak w
  `master`), żeby obraz skalował się naturalnie z szerokością kolumny. Pośredni `logo.svg`
  (nieużywany na `master`) pominięty – nie ma go i nie jest potrzebny na tej gałęzi. `npm run lint`
  i `npm run build` przechodzą czysto (pod Node 22 – trzeba `nvm use 22`, ta maszyna ma `node`
  domyślnie na 14).

- **Publiczna karta ratunkowa (QR/NFC) – zrobione (2026-12-22):** `4b58e7c` plus trzy poprawki
  mobilnego CSS na `RescueCardDialog` z tej samej sesji na `master` (`8020d4c`, `5b5f3b4`,
  `3777529`) przeniesione jako jeden commit – liczył się tylko stan końcowy.
  - `api/routes/pets.js`: `shareToken` (nieodgadywalny, `crypto.randomBytes(15).toString('base64url')`)
    i `status` (`normal`/`missing`) generowane przy tworzeniu, uzupełniane przy pierwszym odczycie
    starszych zwierzaków (backfill), przenoszone przy edycji; nowe pole `contactPhone`; `POST
    /:id/status` do przełączania trybu. Backfill dostosowany do tej gałęzi: `GET /:id` tutaj
    korzysta z agregacji `findPets` (nie z prostego `findOne` jak na `master`), więc sprawdzenie
    i `$set` brakującego `shareToken` wykonane na `pet.pet` z wyniku agregacji.
  - `api/routes/public.js` (nowy) – `GET /api/public/pets/:token` i `.../image`: publiczny
    endpoint bez logowania, zwraca tylko wybrane pola (więcej po przełączeniu na „zgubiony” – w
    tym leki i dane weterynarza), własny rate limit per IP. `api/medications-shared.js` (nowy) –
    kopia `toIsoDate`/`medicationStatus` dla CommonJS (nie może importować `utils/medications.js`,
    ES-modułowego i front-endowego).
  - `app/components/RescueCardDialog.vue` (nowy, na stronie zwierzaka): przełącznik statusu, link
    i QR. Port na Vuetify 3/Vue 3: `v-switch`/`v-text-field` `:input-value`/`@change` →
    `:model-value`/`@update:model-value` (jak `v-chip-group` w `account.vue` z etapu 5),
    `append-icon`+`@click:append` (pole tylko do odczytu) → `append-inner-icon`+`@click:append-inner`,
    `outlined dense` → `variant="outlined" density="compact"`, `::v-deep` → `:deep()`, przyciski
    akcji `text` → `variant="text"`, `left small` → `start size="small"`. Finalny stan z `master`
    (po 3 poprawkach CSS): bez `v-spacer`+„Zamknij” w akcjach (zastąpione krzyżykiem przy
    tytule), `flex-wrap` + `:deep(.v-btn + .v-btn) { margin-left: 0 !important }`, żeby przyciski
    nie rozjeżdżały się po zawinięciu na telefonie.
  - `app/pages/pet/[shareToken]/index.vue` i `.../tag.vue` (nowe, routing Nuxt 4 w nawiasach
    zamiast `pages/pet/_shareToken/` z `master`) – publiczna karta i drukowana zawieszka z QR.
    Strony bez `middleware` (projekt nie ma globalnego middleware – strona jest publiczna przez
    sam brak wpisu), `head()`/`layout: 'print'` → `definePageMeta`/`setup () { useHead(...) }` z
    tytułem aktualizowanym po wczytaniu karty (jak strona zwierzaka z etapu 3). Klasy koloru tła
    (`error white--text`/`primary white--text` w nagłówku karty) → `bg-error text-white`/
    `bg-primary text-white` – pierwszy taki przypadek w migracji (wcześniej tylko `text-*`, nigdy
    `bg-*`, bo nic nie miało koloru tła przez klasę zamiast przez prop komponentu).
  - `app/components/PetForm.vue`: nowe pole `contactPhone` (telefon na kartę ratunkową) + reguła
    walidacji, tym samym wzorcem co pole GPS (`gpsRule`).
  - `app/plugins/icons.js`: `mdiAlertDecagram`, `mdiContentCopy`, `mdiQrcode`.
  - `qrcode` dodany do zależności (`npm install` pod Node 22 – trzeba `nvm use 22`, ta maszyna ma
    `node` domyślnie na 14).
  - Testy: `tests/e2e/rescue-card.spec.js` (nowy) – link+QR w oknie dialogowym, publiczna karta w
    trybie normalnym (bez sekcji medycznej) i „zgubiony” (alergie/leki/chip widoczne), zawieszka do
    druku. Pełny zestaw (`stage1`–`stage5` + ten) – **15/15 zielone** na `npm run dev:fake --
    port 3002`. `npm run lint` i `npm run build` przechodzą czysto (te same pre-istniejące
    ostrzeżenia `eslint-disable`, teraz też w `api/routes/pets.js` – 2 zamiast 1, bo plik urósł o
    nowy kod; nie dotyczą tej funkcji).
  - Uwagi dla kolejnych sesji:
    - Weryfikacja wyłącznie na throwaway bazie (`dev-fake-db.js`) – backfill `shareToken` dla
      istniejących zwierzaków z `.data/mongo` (port 3001) nastąpi automatycznie przy pierwszym
      wejściu na ich stronę po scaleniu, nic ręcznego nie trzeba robić.
    - Rate limit w `api/routes/public.js` jest w pamięci procesu (`Map`) – wystarczające dla
      jednego procesu Node (obecny model wdrożenia na Render), ale zresetuje się przy restarcie i
      nie dzieli się między instancjami, gdyby kiedyś doszło do skalowania poziomego.

- **E-mail transakcyjny (Brevo SMTP): reset hasła + powitalny – zrobione (2026-12-22):** `3267eac`
  przeniesiony – logika w `api/` bez zmian (CommonJS, Vue/Vuetify tego nie dotyczy), dwie nowe
  strony dostosowane do konwencji z etapów 1–6.
  - `api/mailer.js` (nowy) – `nodemailer` nad SMTP, transporter budowany leniwie (dopiero przy
    wysyłce), więc aplikacja startuje normalnie bez skonfigurowanego SMTP – wysyłka wtedy po
    prostu nie udaje się i jest logowana, nie wywala żądania.
  - `api/users.js`: `hashToken`/`createResetToken`/`isResetTokenValid` – token w linku z maila
    jest surowy, w bazie trzyma się tylko jego hash (SHA-256) + czas wygaśnięcia (1h).
  - `api/routes/auth.js`: mail powitalny po `POST /register` (best-effort, błąd wysyłki tylko
    logowany – rejestracja i tak się udaje); `POST /forgot-password` (ta sama odpowiedź
    niezależnie od tego, czy konto istnieje – nie da się tą drogą sprawdzić, czyj login/e-mail
    jest zarejestrowany) i `POST /reset-password` (token jednorazowy, zużywany przy użyciu;
    zmiana hasła ustawia `passwordChangedAt` – **ten mechanizm już istniał na tej gałęzi** przy
    zmianie hasła w `account.vue`, więc reset od razu unieważnia też stare sesje, bez dodatkowej
    pracy w `api/auth.js`).
  - `app/pages/forgot-password.vue`, `app/pages/reset-password.vue` (nowe) – prosty wzorzec
    `v-model="form"` (boolean) + `:disabled="!form"`, jak strona logowania, a nie wzorzec
    `ref="form"` + `await this.$refs.form.validate()` ze strony rejestracji (tu nie jest
    potrzebny, bo nie ma współzależnych pól jak "hasło"/"powtórz hasło"). Reszta jak w innych
    stronach bez auth (`index`/`register`): `definePageMeta`/`setup () { useHead(...) }`,
    `density="compact"` zamiast `dense`, `append-inner-icon`/`@click:append-inner` zamiast
    `append-icon`/`@click:append` dla przełącznika widoczności hasła (ten sam wzorzec co już
    istniejący na stronie logowania), `errorMessage()` zamiast ręcznego czytania
    `e.response.data.error`.
  - `render.yaml`: dodane klucze `SMTP_HOST`/`SMTP_PORT`/`SMTP_USER`/`SMTP_PASS`/`MAIL_FROM`/
    `MAIL_FROM_NAME`/`APP_URL` jako `sync: false` (same wartości – sekrety – ustawia się w panelu
    Render, nie w tym pliku ani w `.env`/`.env.example`).
  - Weryfikacja: ręcznie end-to-end na `dev:fake` (SMTP tam nieskonfigurowany, więc `sendMail`
    nie udaje się i jest tylko logowane – tak samo zachowałoby się przy błędnej prawdziwej
    konfiguracji, więc to nie przeszkadzało w sprawdzeniu reszty): `forgot-password` dla
    istniejącego i nieistniejącego loginu daje tę samą odpowiedź; token zbudowany ręcznie tym
    samym mechanizmem co `createResetToken()` (wstrzyknięty bezpośrednio do throwaway bazy, bo
    prawdziwy token inaczej nie wychodzi poza maila) dał się zużyć dokładnie raz; stare hasło
    przestało działać, nowe zadziałało; **sesja (ciasteczko) sprzed resetu też przestała działać**
    – potwierdza, że `passwordChangedAt` faktycznie chroni przed używaniem starych sesji po
    resecie. `tests/e2e/password-reset.spec.js` (nowy) pokrywa to, co da się przetestować bez
    surowego tokenu (sam komunikat, strona bez tokenu, błędy API) – reszta zweryfikowana
    ręcznie, jak wyżej, bo surowy token normalnie nigdy nie opuszcza serwera poza treścią maila.
  - Przy okazji poprawiony `tests/e2e/rescue-card.spec.js` (z poprzedniej sesji): dodany
    `test.setTimeout(30000)` i `try/finally` wokół przełącznika „zgubiony” – pod 4 równoległymi
    workerami na tej maszynie domyślny budżet 15 s (`playwright.config.js`) potrafił się
    skończyć, zanim zdążył się wykonać przełącznik z powrotem na „normal”, co zostawiało
    współdzielonego zwierzaka z danych startowych w trybie „zgubiony” i psuło kolejne uruchomienie
    tego samego testu.
  - Uwagi dla kolejnych sesji / dla użytkownika:
    - `.env` lokalnie ma już skonfigurowane `SMTP_HOST`/`SMTP_PORT`/`SMTP_USER`/`SMTP_PASS`/
      `MAIL_FROM`/`MAIL_FROM_NAME`/`APP_URL` (zrobione przez użytkownika, 2026-12-22) – wysyłka
      maili (reset hasła, powitalny) powinna więc faktycznie działać na `npm run dev:local`, nie
      tylko się logować jak na `dev:fake` podczas weryfikacji wyżej. Na Render te same klucze
      trzeba ustawić osobno w panelu (sekcja „Environment”) – `render.yaml` ma je tylko jako
      `sync: false` placeholdery, bez wartości.
    - Pełny zestaw testów (`stage1`–`stage5` + `rescue-card` + `password-reset`, **18/18
      zielone**) wymaga uruchomienia z osobna po każdym nieudanym przebiegu, jeśli test
      pozostawił współdzieloną danę testową (np. `anna`) w zmienionym stanie – dev:fake trzeba
      wtedy zrestartować dla świeżego seeda, zanim ponowi się przebieg. `npm run lint` i
      `npm run build` przechodzą czysto.
