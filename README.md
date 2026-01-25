# SafeWalk – caregiver/senior location and SOS

Full stack:
1. **Backend (Node.js/Express)** – REST API, JWT auth, file-based store fallback when MongoDB is unavailable.
2. **Frontend (React/Vite)** – Caregiver dashboard with integrated map and senior detail/edit.
3. **Mobile (React Native/Expo)** – Senior app with SOS button and emergency call shortcuts.

## Prerequisites
- Node.js >= 16
- (Optional) MongoDB if you want persistent storage; otherwise in-memory/file store is used.
- Expo Go app for mobile testing.

## Environment
Create `backend/.env` with at least:
```
JWT_SECRET=your-strong-secret
PORT=5003
MONGO_URI=mongodb://localhost:27017/safewalk   # optional
NODE_ENV=development
```

## Run
### Backend
```bash
cd backend
npm install
npm start
```
Runs on `PORT` (default 5003). Falls back to in-memory store if MongoDB is unreachable.

### Frontend
```bash
cd frontend
npm install
npm run dev
```
Vite on `http://localhost:5173` (auto-switches to 5174 if busy). Proxy points to backend `/api` on the same machine.

### Mobile (Expo)
```bash
cd mobile
npm install
npx expo start
```
Set `API_URL` in `mobile/App.js` to your computer’s LAN IP and backend port (e.g. `http://192.168.1.52:5003/api`). For Android emulator use `http://10.0.2.2:5003/api`.

## Security highlights
- JWT required; server refuses to start without `JWT_SECRET`.
- Helmet, XSS clean, 10kb body limit.
- Rate limiting enabled (`/api`, 500 req / 15m per IP).
- CORS restricted to `http://localhost:5173` and `http://localhost:5174` with credentials.
- Caregiver data isolation: `/api/locations` returns only locations of that caregiver’s seniors.
- Passwords hashed with bcrypt.

## REST endpoints (current)
- Auth (caregiver): `POST /api/caregivers/register`, `POST /api/caregivers/login`
- Auth (senior by access code): `POST /api/seniors/auth`
- Seniors (caregiver): `GET /api/caregiver/seniors`, `POST /api/caregiver/seniors`, `PUT /api/caregiver/seniors/:id`, `DELETE /api/caregiver/seniors/:id`
- SOS ack: `POST /api/caregiver/seniors/:id/ack`
- Locations: `POST /api/locations` (senior, with JWT), `GET /api/locations` (caregiver, filtered to own seniors)

## UX notes
- Web dashboard shows map overview (latest point per senior) and last 5 points when a senior is selected.
- Senior profile has inline edit (name, surname, age, medical info).
- Mobile app sends location every 3s when logged in; web polls every 2s for faster SOS propagation.
