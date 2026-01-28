# SafeWalk – Pytania na Obronę Projektu

## Spis treści
1. [Architektura i Ogólny Opis Projektu](#1-architektura-i-ogólny-opis-projektu)
2. [Backend](#2-backend)
3. [Frontend](#3-frontend)
4. [Aplikacja Mobilna](#4-aplikacja-mobilna)
5. [Bezpieczeństwo](#5-bezpieczeństwo)
6. [Komunikacja i API](#6-komunikacja-i-api)
7. [Bazy Danych i Przechowywanie Danych](#7-bazy-danych-i-przechowywanie-danych)
8. [Testowanie i Deployment](#8-testowanie-i-deployment)

---

## 1. Architektura i Ogólny Opis Projektu

### Pytanie 1.1: Jaki jest cel aplikacji SafeWalk?
**Odpowiedź:**
SafeWalk to aplikacja do monitorowania lokalizacji seniorów przez opiekunów. System składa się z trzech komponentów:
- **Aplikacja mobilna** (React Native/Expo) dla seniorów z przyciskiem SOS
- **Panel webowy** (React/Vite) dla opiekunów z mapą i zarządzaniem seniorami
- **Backend API** (Node.js/Express) obsługujący autoryzację, lokalizację i dane

Główne funkcje to:
- Śledzenie lokalizacji GPS seniorów w czasie rzeczywistym
- Przycisk SOS w aplikacji mobilnej z natychmiastowym alarmem
- Panel opiekuna z mapą pokazującą pozycje seniorów
- Zarządzanie profilami seniorów z informacjami medycznymi

### Pytanie 1.2: Jaką architekturę zastosowaliście w projekcie?
**Odpowiedź:**
Zastosowaliśmy architekturę **klient-serwer** typu **full-stack** z separacją warstw:

1. **Warstwa prezentacji:**
   - Frontend webowy (React + Vite) - port 5173/5174
   - Aplikacja mobilna (React Native + Expo)

2. **Warstwa biznesowa:**
   - Backend REST API (Node.js + Express) - port 5003
   - Middleware autoryzacyjny (JWT)
   - Rate limiting i zabezpieczenia

3. **Warstwa danych:**
   - MongoDB (opcjonalnie) lub fallback do in-memory store
   - Mongoose jako ODM

4. **Komunikacja:**
   - REST API z JSON
   - CORS z kredencjałami
   - Polling co 2-3 sekundy dla aktualizacji

### Pytanie 1.3: Dlaczego wybraliście tę technologię stack?
**Odpowiedź:**
Wybór technologii był przemyślany:

- **Node.js/Express:** 
  - Szybki development, jednolity język (JavaScript)
  - Doskonała wydajność dla real-time applications
  - Bogaty ekosystem (npm)

- **React (Frontend):**
  - Component-based architecture
  - Virtual DOM dla wydajności
  - Duża społeczność i biblioteki (react-leaflet dla map)

- **React Native (Mobile):**
  - Code sharing z webem
  - Natywny dostęp do GPS i lokalizacji
  - Cross-platform (iOS i Android)

- **MongoDB:**
  - Flexible schema dla różnych typów danych
  - Dobrze współpracuje z Node.js
  - Opcjonalny fallback na file storage

---

## 2. Backend

### Pytanie 2.1: Jak zaimplementowaliście autoryzację w systemie?
**Odpowiedź:**
Używamy **JWT (JSON Web Tokens)** z dwoma rolami użytkowników:

1. **Caregiver (Opiekun):**
   - Rejestracja/logowanie email+hasło
   - Hasła hashowane bcrypt (12 rounds)
   - Token ważny 90 dni

2. **Senior:**
   - Logowanie kodem dostępu (6-cyfrowy)
   - Kod generowany podczas dodawania seniora przez opiekuna
   - Token również JWT z rolą 'senior'

**Kod middleware autoryzacyjnego (`backend/src/middleware/auth.js`):**
```javascript
// 1. Sprawdzenie obecności tokenu w header Authorization
// 2. Weryfikacja tokenu z JWT_SECRET
// 3. Sprawdzenie czy użytkownik istnieje (MongoDB lub mockStore)
// 4. Dodanie użytkownika do req.user
```

### Pytanie 2.2: Jakie endpointy REST API są dostępne?
**Odpowiedź:**

**Autoryzacja:**
- `POST /api/caregivers/register` - rejestracja opiekuna
- `POST /api/caregivers/login` - logowanie opiekuna
- `POST /api/seniors/auth` - logowanie seniora przez kod

**Zarządzanie seniorami (tylko opiekun):**
- `GET /api/caregiver/seniors` - lista seniorów opiekuna
- `POST /api/caregiver/seniors` - dodanie nowego seniora
- `PUT /api/caregiver/seniors/:id` - aktualizacja danych seniora
- `DELETE /api/caregiver/seniors/:id` - usunięcie seniora
- `POST /api/caregiver/seniors/:id/ack` - potwierdzenie alarmu SOS

**Lokalizacja:**
- `POST /api/locations` - wysłanie lokalizacji (senior, z JWT)
- `GET /api/locations` - pobranie lokalizacji (opiekun, filtrowane do własnych seniorów)

### Pytanie 2.3: Jak działa fallback na in-memory storage gdy MongoDB jest niedostępna?
**Odpowiedź:**
W `backend/src/server.js` podczas startu:

```javascript
try {
    await mongoose.connect(process.env.MONGO_URI, {
        serverSelectionTimeoutMS: 3000 // Szybkie timeout
    });
    console.log('DB connection successful');
} catch (err) {
    console.log('Running in IN-MEMORY MODE');
}
```

Następnie w plikach routów sprawdzamy:
```javascript
if (mongoose.connection.readyState === 1) {
    // Używaj MongoDB
} else {
    // Używaj mockStore (tablice w pamięci)
}
```

Plik `backend/src/data/mockStore.js` zawiera tablice:
- `caregivers = []`
- `seniors = []`
- `locations = []`

Dane można zapisać do pliku JSON dla persistence między restartami.

### Pytanie 2.4: Jakie middleware bezpieczeństwa zastosowaliście?
**Odpowiedź:**

1. **Helmet** - ustawia bezpieczne HTTP headers
2. **XSS Clean** - sanityzacja przeciw atakom XSS
3. **Rate Limiting** - 500 żądań / 15 min na IP
4. **CORS** - tylko localhost:5173 i 5174
5. **Body limit** - maksymalnie 10kb JSON
6. **JWT_SECRET** - wymagany przed startem (process.exit jeśli brak)

---

## 3. Frontend

### Pytanie 3.1: Jakie biblioteki użyliście do mapy w frontendzie?
**Odpowiedź:**
Używamy **Leaflet** z **react-leaflet**:

- `leaflet` - biblioteka map open-source
- `react-leaflet` - React wrapper dla Leaflet

W komponencie `Map.jsx`:
- Wyświetlanie mapy z OpenStreetMap tiles
- Markery dla każdego seniora
- Popup z informacjami (imię, wiek, status SOS)
- Polyline łączący ostatnie 5 pozycji przy wybranym seniorze

### Pytanie 3.2: Jak działa polling lokalizacji w frontendzie?
**Odpowiedź:**
W `App.jsx` używamy `useEffect`:

```javascript
useEffect(() => {
    if(!token) return;
    
    fetchData(); // Pierwsze pobranie
    const interval = setInterval(fetchData, 2000); // Co 2 sekundy
    
    return () => clearInterval(interval); // Cleanup
}, [token]);
```

`fetchData()` wykonuje:
1. `GET /api/caregiver/seniors` - lista seniorów z flagą SOS
2. `GET /api/locations` - wszystkie lokalizacje
3. Sprawdzenie czy jest aktywny SOS
4. Sortowanie lokalizacji (najnowsze pierwsze)

**Częstotliwość:** 2 sekundy dla szybkiej propagacji SOS.

### Pytanie 3.3: Jak zaimplementowaliście zarządzanie stanem aplikacji?
**Odpowiedź:**
Używamy **React Hooks** (bez Redux):

**Główne stany w App.jsx:**
- `token` - JWT token (localStorage)
- `seniors` - lista seniorów
- `locations` - wszystkie lokalizacje GPS
- `selectedSenior` - wybrany senior do szczegółów
- `activeSOS` - senior z aktywnym alarmem
- `view` - aktualny widok (dashboard/profile/map)
- `isEditing` - tryb edycji profilu

**Logika filtrowania:**
```javascript
const getDisplayLocations = () => {
    if (selectedSenior) {
        // Ostatnie 5 lokalizacji dla wybranego seniora
        return locations.filter(l => l.user.id === selectedSenior.id).slice(0, 5);
    } else {
        // Najnowsza lokalizacja dla każdego seniora (mapa overview)
        // Używamy Map() dla unikalności po ID
    }
}
```

### Pytanie 3.4: Jak wygląda przepływ dodawania nowego seniora?
**Odpowiedź:**

1. **Opiekun klika "Add Senior"** → otwiera się modal
2. **Formularz:** imię, nazwisko, wiek, informacje medyczne
3. **Klik "Generate Code"** → `POST /api/caregiver/seniors`
4. **Backend:**
   - Generuje unikalny 6-cyfrowy kod
   - Tworzy obiekt seniora z caregiverId
   - Zwraca kod dostępu
5. **Frontend:** wyświetla kod w dużych cyfrach
6. **Opiekun:** przekazuje kod seniorowi
7. **Senior:** wprowadza kod w aplikacji mobilnej

---

## 4. Aplikacja Mobilna

### Pytanie 4.1: Jak aplikacja mobilna wysyła lokalizację?
**Odpowiedź:**
W `mobile/App.js`:

```javascript
useEffect(() => {
    let intervalId;
    if (token) {
        sendLocation(token, isSOS); // Natychmiast
        intervalId = setInterval(() => {
            sendLocation(token, isSOS);
        }, 3000); // Co 3 sekundy
    }
    return () => clearInterval(intervalId);
}, [token, isSOS]);
```

**Funkcja sendLocation:**
1. Sprawdza uprawnienia do lokalizacji
2. Pobiera GPS współrzędne (`expo-location`)
3. Wysyła `POST /api/locations` z `{latitude, longitude, isSOS}`
4. JWT token w header Authorization

### Pytanie 4.2: Jak działa przycisk SOS w aplikacji mobilnej?
**Odpowiedź:**

**Interakcja użytkownika:**
1. Senior naciska duży czerwony przycisk SOS
2. Telefon wibruje (500ms) dla haptic feedback
3. Stan `isSOS` zmienia się na `true`

**Reakcja systemu:**
4. Natychmiastowe wysłanie lokalizacji z flagą `isSOS: true`
5. Przycisk zmienia kolor na jaśniejszy czerwony
6. Tekst zmienia się: "SOS" → "ALARM WYSŁANY"
7. Pojawiają się przyciski call:
   - "Zadzwoń 999" (emergency)
   - "Zadzwoń do opiekuna"

**Backend:**
8. Lokalizacja zapisana z `isSOS: true`
9. Senior.isSOS ustawione na true

**Frontend opiekuna:**
10. Polling wykrywa SOS
11. Fullscreen alert overlay
12. Opiekun musi kliknąć "ACKNOWLEDGE"

### Pytanie 4.3: Dlaczego używacie Expo zamiast czystego React Native?
**Odpowiedź:**

**Zalety Expo:**
1. **Łatwy dostęp do API:**
   - `expo-location` dla GPS
   - `expo-status-bar`
   - Standardized API

2. **Szybki development:**
   - Expo Go app dla testowania
   - Hot reload
   - Nie trzeba Xcode/Android Studio dla testów

3. **Cross-platform:**
   - Jeden kod dla iOS i Android
   - Managed workflow

**Wady (których świadomi jesteśmy):**
- Większy rozmiar aplikacji
- Mniej kontroli nad natywnymi modułami
- Nie wszystkie native libraries dostępne

Dla MVP i prototypu Expo jest doskonałym wyborem.

### Pytanie 4.4: Jak konfigurujecie API_URL w aplikacji mobilnej?
**Odpowiedź:**
W `mobile/App.js`:

```javascript
const API_URL = 'http://192.168.1.52:5003/api';
```

**Dla różnych środowisk:**
- **Android Emulator:** `http://10.0.2.2:5003/api`
- **iOS Simulator:** `http://localhost:5003/api`
- **Fizyczne urządzenie:** `http://[LOCAL_IP]:5003/api` (np. 192.168.1.52)

**Znajdowanie local IP:**
- Windows: `ipconfig`
- Mac/Linux: `ifconfig` lub `ip addr`

Backend musi być dostępny w tej samej sieci WiFi.

---

## 5. Bezpieczeństwo

### Pytanie 5.1: Jakie zagrożenia bezpieczeństwa zidentyfikowaliście i jak je mitygujecie?
**Odpowiedź:**

| Zagrożenie | Mitygacja |
|------------|-----------|
| **Brute force na logowanie** | Rate limiting (500 req/15min) |
| **XSS (Cross-Site Scripting)** | xss-clean middleware, React auto-escaping |
| **CSRF** | CORS z ograniczonymi origins, JWT w header (nie cookies) |
| **SQL/NoSQL Injection** | Mongoose schema validation, bcrypt dla haseł |
| **Man-in-the-Middle** | HTTPS w produkcji (wymaga certyfikatu) |
| **Token theft** | JWT z expiracją (90 dni), HTTPS only w produkcji |
| **DoS** | Body limit 10kb, rate limiting |
| **Brak JWT_SECRET** | Server refuses to start |

### Pytanie 5.2: Jak są przechowywane hasła?
**Odpowiedź:**
Używamy **bcrypt** z 12 rounds:

```javascript
const hashedPassword = await bcrypt.hash(password, 12);
```

**Proces:**
1. User podaje hasło
2. Backend hashuje z bcrypt (12 salt rounds)
3. Hash zapisany w bazie (NIGDY plain text)
4. Przy logowaniu: `bcrypt.compare(candidate, hash)`

**Dlaczego bcrypt?**
- Slow by design (przeciw brute force)
- Automatyczny salt
- Industry standard
- Rainbow tables bezużyteczne

### Pytanie 5.3: Jak zapewniacie izolację danych między opiekunami?
**Odpowiedź:**

**Backend filtering:**
```javascript
// W GET /api/caregiver/seniors
const mySeniors = seniors.filter(s => s.caregiverId === req.user.id);

// W GET /api/locations
// Backend zwraca tylko lokalizacje seniorów należących do danego opiekuna
```

**Middleware protect:**
- Sprawdza JWT
- Identyfikuje opiekuna (req.user)
- Wszystkie query używają req.user.id

**Niemożliwe scenariusze:**
- Opiekun A nie może zobaczyć seniorów opiekuna B
- Opiekun nie może aktualizować seniorów innych opiekunów
- Frontend dodatkowo filtruje (defense in depth)

### Pytanie 5.4: Co się stanie jeśli JWT_SECRET wycieknie?
**Odpowiedź:**

**Skutki:**
- Atakujący może generować ważne tokeny
- Może się logować jako dowolny użytkownik
- Full compromise systemu

**Reakcja:**
1. **Natychmiastowo zmienić JWT_SECRET**
2. Wszystkie tokeny staną się nieważne
3. Wszyscy użytkownicy muszą się przelogować
4. Audit logs - kto się logował
5. Notify użytkowników o breach

**Prewencja:**
- JWT_SECRET w .env (NIE w repozytorium)
- .env w .gitignore
- Używaj silnych losowych sekretów (>32 znaki)
- Różne sekrety dla dev/staging/production
- Secret rotation co X miesięcy

---

## 6. Komunikacja i API

### Pytanie 6.1: Dlaczego wybraliście REST zamiast WebSockets?
**Odpowiedź:**

**Dlaczego REST:**
1. **Prostota:** łatwiejsze w implementacji dla MVP
2. **Stateless:** każde żądanie niezależne
3. **HTTP standard:** działanie przez firewalle/proxy
4. **Caching:** możliwe w przyszłości
5. **Debugging:** łatwe z curl/Postman

**Wady (które akceptujemy):**
- Polling co 2-3s (nie true real-time)
- Więcej requestów niż WebSocket
- Większe zużycie baterii na mobile

**Kiedy przejdziemy na WebSocket:**
- Więcej użytkowników (>100)
- True real-time wymagane (<1s latency)
- Bidirectional communication potrzebna

### Pytanie 6.2: Jak obsługujecie błędy w komunikacji API?
**Odpowiedź:**

**Backend:**
```javascript
try {
    // Operacja
    res.status(200).json({ status: 'success', data: {...} });
} catch (err) {
    res.status(400).json({ status: 'fail', message: err.message });
}
```

**Frontend:**
```javascript
try {
    const res = await axios.get('/api/...');
} catch (err) {
    if (err.response?.status === 401) {
        logout(); // Token expired/invalid
    } else {
        alert('Error: ' + err.message);
    }
}
```

**Mobile:**
```javascript
catch (err) {
    if(err.response?.status === 401) {
        handleLogout(); // Senior został usunięty
    }
    setLocationMsg('Error sending location');
}
```

**HTTP Status codes:**
- 200 - Success
- 201 - Created
- 400 - Bad Request (validation)
- 401 - Unauthorized (token problem)
- 404 - Not Found
- 500 - Server Error

### Pytanie 6.3: Jak CORS jest skonfigurowane i dlaczego?
**Odpowiedź:**

```javascript
app.use(cors({
    origin: ['http://localhost:5173', 'http://localhost:5174'],
    credentials: true,
}));
```

**Wyjaśnienie:**
- `origin` - tylko te domeny mogą robić requests
- `credentials: true` - pozwala na cookies/auth headers
- Vite domyślnie 5173, ale może użyć 5174 jeśli zajęte

**W produkcji:**
```javascript
origin: ['https://safewalk-app.com', 'https://www.safewalk-app.com']
```

**Dlaczego CORS?**
- Browser security - zapobiega złośliwym witrynom
- Same-origin policy enforcement
- Mobile app nie jest ograniczone przez CORS (native)

---

## 7. Bazy Danych i Przechowywanie Danych

### Pytanie 7.1: Jaką strukturę danych macie w MongoDB?
**Odpowiedź:**

**Collections:**

**1. Users (Mongoose Model):**
```javascript
{
    _id: ObjectId,
    name: String,
    surname: String,
    email: String (unique, sparse),
    phone: String (unique, sparse),
    role: 'caregiver' | 'senior',
    password: String (hashed),
    linkedUsers: [ObjectId] // Referencje
}
```

**2. Locations:**
```javascript
{
    _id: ObjectId,
    user: ObjectId (ref: 'User'),
    latitude: Number,
    longitude: Number,
    timestamp: Date,
    isSOS: Boolean
}
```

**In-Memory Store (fallback):**
```javascript
caregivers = [{ id, name, email, password }]
seniors = [{ id, caregiverId, accessCode, name, surname, age, medicalInfo, isSOS, sosTimestamp, createdAt }]
locations = [{ user, latitude, longitude, timestamp, isSOS }]
```

### Pytanie 7.2: Dlaczego stosujecie sparse index dla email i phone?
**Odpowiedź:**

**Problem:**
- Opiekunowie mają email (do logowania)
- Seniorzy NIE mają email (logują się kodem)
- MongoDB unique constraint wymaga wartości dla wszystkich

**Rozwiązanie - sparse index:**
```javascript
email: {
    type: String,
    unique: true,
    sparse: true // Allows null/undefined to be non-unique
}
```

**Działanie:**
- Jeśli email jest `null` lub `undefined`, nie jest w indexie
- Wielokrotne `null` są dozwolone
- Unikalne tylko dla rzeczywistych wartości

### Pytanie 7.3: Jak zapisujecie dane w in-memory mode?
**Odpowiedź:**

W `backend/src/data/mockStore.js`:

```javascript
const fs = require('fs');
const path = require('path');

let caregivers = [];
let seniors = [];
let locations = [];

// Load from file if exists
const loadData = () => {
    try {
        const data = JSON.parse(fs.readFileSync(path.join(__dirname, 'store.json'), 'utf8'));
        caregivers = data.caregivers || [];
        seniors = data.seniors || [];
        locations = data.locations || [];
    } catch (err) {
        // File doesn't exist, start fresh
    }
};

// Save to file
const saveData = () => {
    fs.writeFileSync(
        path.join(__dirname, 'store.json'),
        JSON.stringify({ caregivers, seniors, locations }, null, 2)
    );
};

loadData(); // Na start

module.exports = { caregivers, seniors, locations, saveData };
```

**Wywołanie saveData():**
- Po dodaniu seniora
- Po update seniora
- Po usunięciu
- Po rejestracji opiekuna

### Pytanie 7.4: Jakie indeksy bazodanowe byłyby przydatne dla skalowania?
**Odpowiedź:**

**Locations Collection:**
```javascript
// Compound index for caregiver queries
{ user: 1, timestamp: -1 }

// Geo-spatial index for radius queries (future)
{ location: '2dsphere' }

// TTL index - auto-delete old locations (>30 days)
{ timestamp: 1 }, { expireAfterSeconds: 2592000 }
```

**Users Collection:**
```javascript
// Already have: email (unique)
// Add: role for filtering
{ role: 1 }

// For seniors: accessCode lookup
{ accessCode: 1 } // If we move accessCode to User model
```

**Dlaczego:**
- Faster queries
- Auto cleanup starych lokalizacji
- Geo queries dla "seniors w promieniu X km"

---

## 8. Testowanie i Deployment

### Pytanie 8.1: Jakie rodzaje testów planujecie/zaimplementowaliście?
**Odpowiedź:**

**Unit Tests (planowane):**
- Funkcje utility
- Middleware auth
- Data validation

**Integration Tests:**
- API endpoints z Supertest
- Mock MongoDB
- Test całego flow (register → login → add senior → location)

**E2E Tests (planowane):**
- Cypress lub Playwright dla frontend
- Selenium dla mobile (Appium)

**Manual Testing (obecnie):**
- Expo Go dla mobile
- Browser dla web
- Postman dla API

**Przykład testu (backend/test.js):**
```javascript
const axios = require('axios');

// Test registration, login, add senior, location posting
```

### Pytanie 8.2: Jak deployujecie aplikację?
**Odpowiedź:**

**Backend:**
1. **Hosting:** Heroku, Railway, DigitalOcean, AWS EC2
2. **Environment:**
   - NODE_ENV=production
   - JWT_SECRET (silny, losowy)
   - MONGO_URI (MongoDB Atlas)
   - PORT (provider ustawi)
3. **Process:**
   ```bash
   npm install --production
   npm start
   ```
4. **HTTPS:** Certyfikat SSL (Let's Encrypt)

**Frontend:**
1. **Build:**
   ```bash
   npm run build
   ```
2. **Static hosting:** Vercel, Netlify, AWS S3+CloudFront
3. **Environment:** Update API URLs w vite.config.js proxy

**Mobile:**
1. **Build APK/IPA:**
   ```bash
   eas build --platform android
   eas build --platform ios
   ```
2. **Stores:** Google Play, Apple App Store
3. **Update API_URL** w App.js do production backend

### Pytanie 8.3: Jakie są requirements dla środowiska produkcyjnego?
**Odpowiedź:**

**Backend Server:**
- Node.js >= 16
- MongoDB >= 4.4 (lub Atlas)
- Minimum 512MB RAM
- SSL Certificate
- Stały adres IP lub domena

**Environment Variables (.env):**
```env
NODE_ENV=production
JWT_SECRET=super-silny-losowy-secret-min-32-znaki
MONGO_URI=mongodb+srv://user:pass@cluster.mongodb.net/safewalk
PORT=443 (lub 80/5003)
CORS_ORIGIN=https://safewalk-app.com
```

**Monitoring:**
- PM2 dla auto-restart
- Logging (Winston, Morgan)
- Error tracking (Sentry)
- Uptime monitoring

**Backup:**
- MongoDB Atlas auto-backup
- Daily backups store.json (fallback mode)

### Pytanie 8.4: Jak monitorujecie wydajność aplikacji?
**Odpowiedź:**

**Metryki do śledzenia:**

1. **Backend:**
   - Response time per endpoint
   - Requests per second
   - Error rate (4xx, 5xx)
   - Database query time
   - Memory usage

2. **Frontend:**
   - Page load time
   - Time to interactive
   - API call latency
   - React render performance

3. **Mobile:**
   - Battery usage
   - GPS accuracy
   - Network requests
   - Crash rate

**Tools:**
- Backend: Morgan logging, custom middleware timers
- Frontend: Chrome DevTools, Lighthouse
- Mobile: Expo dev tools, React Native Debugger
- Production: New Relic, DataDog, Application Insights

**Obecnie (development):**
```javascript
// Backend console logging
app.use((req, res, next) => {
    console.log(`${new Date().toISOString()} - ${req.method} ${req.url}`);
    next();
});
```

---

## Dodatkowe Pytania Techniczne

### Pytanie 9.1: Co się stanie gdy senior straci połączenie internetowe?
**Odpowiedź:**

**Mobile app:**
- `expo-location` nadal zbiera pozycje
- `axios.post()` rzuci error
- Pozycja nie wysłana (brak queue/buffering obecnie)
- Po przywróceniu internetu: wysyła kolejną pozycję (najnowszą)

**Poprawa (future):**
```javascript
// Queue failed locations
const locationQueue = [];
// Retry with exponential backoff
// AsyncStorage dla persistence
```

### Pytanie 9.2: Jak obsługujecie różne strefy czasowe?
**Odpowiedź:**

**Obecnie:**
- Wszystkie timestampy w UTC (ISO 8601)
- `new Date().toISOString()` na backendzie
- Browser/device konwertuje do lokalnego czasu

**Display:**
```javascript
new Date(senior.createdAt).toLocaleDateString() // Automatyczna konwersja
```

**Zalety UTC:**
- Brak DST (Daylight Saving Time) issues
- Łatwe porównywanie czasów
- International compatibility

### Pytanie 9.3: Czy aplikacja działa offline?
**Odpowiedź:**

**Obecnie: NIE**
- Wymagane połączenie dla auth
- Lokalizacja wysyłana real-time
- Brak Service Workers

**Future: Progressive Web App**
- Service Worker dla cache
- IndexedDB dla offline data
- Background Sync API dla queue
- Push Notifications dla SOS

### Pytanie 9.4: Jak testujecie różne scenariusze SOS?
**Odpowiedź:**

**Test Case 1: Senior naciska SOS**
1. Start mobile app
2. Login z kodem
3. Klik SOS button
4. Verify: vibration, color change
5. Check backend: senior.isSOS === true
6. Check web: alert overlay appears

**Test Case 2: Multiple seniors, jeden SOS**
1. Add 3 seniors
2. Login na mobile jako senior #2
3. SOS z senior #2
4. Verify: tylko ten senior ma czerwony border
5. Alert pokazuje poprawne dane

**Test Case 3: SOS acknowledge**
1. Senior wysyła SOS
2. Opiekun widzi overlay
3. Klik "ACKNOWLEDGE"
4. Overlay znika
5. Backend: sosAccepted = true

**Test Case 4: SOS podczas braku internetu**
1. Wyślij SOS
2. Wyłącz WiFi/dane
3. Verify: button nadal czerwony lokalnie
4. Backend nie otrzyma (error w logs)
5. Włącz internet: kolejne wysłanie zawiera SOS flag

---

## Pytania o Przyszły Rozwój

### Pytanie 10.1: Jakie funkcje planujecie dodać w przyszłości?
**Odpowiedź:**

**Phase 2:**
1. **History view:** Trasa seniora z całego dnia
2. **Geofencing:** Alert gdy senior opuszcza bezpieczną strefę
3. **Multiple caregivers:** Jeden senior, wielu opiekunów
4. **Push notifications:** Natychmiastowy alert SOS (bez pollingu)
5. **Voice call:** Bezpośrednia komunikacja w app

**Phase 3:**
1. **Analytics:** Wzorce ruchu, najczęściej odwiedzane miejsca
2. **Health integration:** Apple Health, Google Fit
3. **Medication reminders:** Powiadomienia dla seniora
4. **Family sharing:** Read-only dostęp dla rodziny
5. **Emergency contacts:** Lista z auto-call

### Pytanie 10.2: Jakie są obecne ograniczenia systemu?
**Odpowiedź:**

**Techniczne:**
1. Polling zamiast WebSocket (delay 2-3s)
2. Brak offline support
3. Brak queue dla failed requests
4. Single-point-of-failure (jeden backend server)
5. Brak cache dla map tiles

**Skalowanie:**
1. In-memory store nie skaluje się
2. Brak load balancing
3. Brak CDN dla frontend
4. Single database instance

**UX:**
1. Brak natywnych push notifications
2. Nie ma historii SOS
3. Brak audio/video call
4. Prosta mapa (bez traffic, satellite view)

**Security:**
1. Brak 2FA
2. Brak session management (revoke tokens)
3. Brak audit logs
4. Password reset przez email (nie zaimplementowane)

### Pytanie 10.3: Jak byście zoptymalizowali wydajność dla 1000 użytkowników?
**Odpowiedź:**

**Database:**
1. Indexes (user, timestamp)
2. Sharding dla locations
3. Separate collection per day
4. TTL dla starych lokalizacji
5. Read replicas

**Backend:**
1. Load balancer (Nginx)
2. Multiple instances (PM2 cluster mode)
3. Redis cache dla active seniors
4. WebSocket zamiast polling
5. CDN dla static assets

**Frontend:**
1. Lazy loading components
2. Virtual scrolling dla dużej listy
3. Memoization (React.memo)
4. Code splitting
5. Service Worker cache

**Mobile:**
1. Batch location sends (co 30s zamiast 3s)
2. Compression
3. Adaptive polling based on battery
4. Background location (iOS/Android native)

**Infrastructure:**
1. Auto-scaling (Kubernetes)
2. Database connection pooling
3. API Gateway (rate limiting per user)
4. Monitoring i alerting
5. Multi-region deployment

---

## Podsumowanie

Ten dokument zawiera komprehensywne pytania i odpowiedzi dotyczące projektu SafeWalk. Pytania są pogrupowane tematycznie i pokrywają:

- ✅ Architekturę systemu
- ✅ Implementację backend (Node.js/Express)
- ✅ Frontend (React/Vite)
- ✅ Aplikację mobilną (React Native/Expo)
- ✅ Bezpieczeństwo i autoryzację
- ✅ Komunikację API
- ✅ Bazy danych i storage
- ✅ Testing i deployment
- ✅ Przyszły rozwój

**Przygotowanie do obrony:**
1. Przeczytaj wszystkie odpowiedzi
2. Uruchom aplikację i przetestuj każdą funkcję
3. Przygotuj demo na żywo
4. Znaj kod kluczowych komponentów
5. Przemyśl możliwe pytania dodatkowe

**Powodzenia na obronie! 🎓**
