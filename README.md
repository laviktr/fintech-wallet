# 💰 FinTech Digital Wallet & Payments System

A secure digital wallet for peer-to-peer payments built with **React.js**, **Node.js**, **PostgreSQL**, and **Payment Gateway APIs**.

## ✨ Features

| Feature | Description |
|---------|-------------|
| **Wallet Balance & Transaction History** | Real-time balance, full transaction audit trail with filtering, pagination, and reference numbers |
| **Two-Factor Authentication (2FA)** | Email-based OTP verification for login, optional always-on 2FA |
| **Fraud Detection Alerts** | Rule-based engine: high-amount, velocity, night-hour, structuring, balance-anomaly with severity scoring |
| **Payment Analytics** | Spending by category, trends, top recipients, top transactions, balance history (Chart.js) |
| **OTP via Email** | 6-digit time-limited, single-use OTPs via SMTP (Ethereal for dev) |
| **P2P Payments** | Send money to any user by email with atomic balance updates |

## 🏗️ Tech Stack

- **Frontend:** React 18, Vite, React Router, Chart.js, Axios
- **Backend:** Node.js, Express, JWT, bcrypt, Nodemailer
- **Database:** PostgreSQL 16 (schema, indexes, triggers, constraints)
- **Payments:** Stripe-compatible gateway service (simulation mode in dev)

## 📁 Project Structure

```
fintech-wallet/
├── backend/               # Node.js + Express REST API
│   ├── src/
│   │   ├── config/        # Environment configuration
│   │   ├── controllers/   # HTTP request handlers
│   │   ├── database/      # DB pool, seed script
│   │   ├── middleware/    # Auth, validation
│   │   ├── routes/        # API route definitions
│   │   ├── services/      # Business logic (wallet, fraud, analytics, auth, payments)
│   │   └── utils/         # Error handler, logger, helpers
│   └── tests/             # Unit & integration tests (Jest + pg-mem)
├── frontend/              # React SPA
│   └── src/
│       ├── api/           # API clients
│       ├── components/    # Reusable UI components
│       ├── context/       # Auth context
│       ├── pages/         # Page components
│       └── styles/        # CSS
├── database/
│   └── schema.sql         # Complete PostgreSQL schema
└── docker-compose.yml    # PostgreSQL + backend + frontend
```

## 🚀 Quick Start

### Option A: Install PostgreSQL locally (recommended)

1. Set up PostgreSQL 16 and create a database:
   ```sql
   CREATE USER fintech_user WITH PASSWORD 'fintech_secure_pass_2024';
   CREATE DATABASE fintech_wallet OWNER fintech_user;
   ```

2. Apply the schema:
   ```bash
   psql -U fintech_user -d fintech_wallet -f database/schema.sql
   ```

3. Install and start the backend:
   ```bash
   cd backend
   npm install
   npm run db:seed     # optional: seed demo data
   npm run dev         # starts on port 5000
   ```

4. Install and start the frontend (new terminal):
   ```bash
   cd frontend
   npm install
   npm run dev         # starts on port 3000
   ```

5. Open http://localhost:3000

### Option B: In-memory database (no PostgreSQL required)

If you don't have PostgreSQL installed, the backend can run against an
**in-memory pg-mem database**. In `backend/.env` set:

```
DB_PROVIDER=memory   # instead of postgres
```

The server starts instantly and auto-seeds the demo accounts (Alice, Bob,
Charlie). Data is **not persisted** — it resets whenever the server restarts.
No Docker or PostgreSQL is needed.

### Option C: Docker Compose (requires Docker)

```bash
docker-compose up --build
```

## 👤 Demo Accounts (after seeding)

| Email | Password | Balance |
|-------|----------|---------|
| alice@example.com | password123 | $1,500.00 (2FA enabled) |
| bob@example.com | password123 | $500.00 |
| charlie@example.com | password123 | $250.00 |

> **Note on 2FA/OTP:** The email service uses **Ethereal** (free fake SMTP) by default. Emails aren't actually delivered — Ethereal provides a preview URL in the server logs where you can read the OTP. For real email, set production SMTP credentials in `backend/.env`.
> **Note on 2FA/OTP:** The email service uses **Ethereal** (free fake SMTP) by default. Emails aren't actually delivered — Ethereal provides a preview URL in the server logs where you can read the OTP. For real email, set production SMTP credentials in `backend/.env`.

## 🔐 API Overview

All routes are under `/api` and require a `Bearer` JWT token for protected endpoints.

### Authentication (`/api/auth`)
| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/register` | Create account (sends registration OTP) |
| POST | `/verify-otp` | Verify registration OTP |
| POST | `/login` | Login; returns `requires2FA` if 2FA enabled |
| POST | `/verify-login-otp` | Verify login OTP (2FA) |
| POST | `/2fa/enable` | Request OTP to enable 2FA |
| POST | `/2fa/confirm` | Confirm 2FA with OTP |
| POST | `/2fa/disable` | Disable 2FA with OTP |
| POST | `/forgot-password` | Request password reset OTP |
| GET | `/profile` | Get authenticated user's profile |
| GET | `/fraud-stats` | Get fraud alert statistics |

### Wallet (`/api/wallet`)
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/balance` | Get current wallet balance |
| GET | `/transactions` | Paginated transaction history with filters |
| GET | `/transactions/:id` | Transaction details |
| POST | `/transfer` | Send money (P2P) by email or wallet ID |
| POST | `/deposit` | Add funds via payment gateway |
| GET | `/payment-methods` | List saved payment methods |

### Fraud (`/api/fraud`)
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/alerts` | List fraud alerts |
| GET | `/alerts/:id` | Alert details |
| POST | `/alerts/:id/acknowledge` | Review/dismiss/resolve an alert |
| GET | `/stats` | Alert statistics by severity/status |

### Analytics (`/api/analytics`)
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/dashboard` | Balance + transaction summary |
| GET | `/spending-by-category` | Spending by transaction type |
| GET | `/spending-over-time` | Time-series spending data |
| GET | `/top-recipients` | Top money recipients |
| GET | `/top-transactions` | Largest transactions |
| GET | `/balance-history` | Balance over time |
| GET | `/summary` | Combined analytics report |

### Payments (`/api/payments`)
| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/intent` | Create a payment intent for top-up |
| POST | `/refund` | Refund a charge |

## 🛡️ Fraud Detection Rules

The engine evaluates every transaction against these configurable rules:

| Rule | Description | Default |
|------|-------------|---------|
| **High Amount** | Single transaction over threshold | > $1,000 |
| **Velocity** | More than N transactions in window | > 10 in 10 min |
| **Night Hours** | Transactions during 2 AM – 6 AM | flagged |
| **Structuring** | Multiple near-threshold round amounts in 24h | ≥ 3 |
| **Balance Anomaly** | Transaction is large % of balance | > 50% |

Each alert includes a **risk score (0–100)** and **severity** (low/medium/high/critical).

## 🧪 Running Tests

```bash
cd backend
npm install
npm test               # runs all tests
npm run test:unit      # unit tests only
npm run test:integration
```

Tests use **pg-mem** (an in-memory PostgreSQL-compatible database), so no database is required.

## 🔒 Security Features

- Passwords hashed with **bcrypt** (12 salt rounds)
- JWT-based authentication with expiry
- OTPs stored as **SHA-256 hashes**, single-use, time-limited
- Input validation via **express-validator**
- Rate limiting on auth and API endpoints
- **Helmet** security headers, **CORS** protection
- Transaction-level database locking prevents race conditions
- Full **audit log** of sensitive actions
- Fraud alerts surfaced to the UI for review

## 📜 License

MIT

