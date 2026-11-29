# Commerce Order Console

A browser-based order management console for store staff who take telephone orders and manage fulfilment. Staff can browse the catalogue, build and place orders against live stock, and move orders through packing, shipping and cancellation. Every inventory and status rule is enforced on the server.

| Dashboard | Order details |
|---|---|
| ![Dashboard](docs/screenshots/01-dashboard.png) | ![Order details](docs/screenshots/03-order-details.png) |
| **New order** | **Inventory** |
| ![New order](docs/screenshots/04-new-order.png) | ![Inventory](docs/screenshots/05-inventory.png) |

More screenshots are in [docs/screenshots](docs/screenshots). For a guided tour of the app, see [WALKTHROUGH.md](WALKTHROUGH.md).

---

## Tech stack

| Layer | Technology |
|---|---|
| Frontend | React 19, Vite, JavaScript, Tailwind CSS v4, Axios, Lucide React |
| Backend | Node.js, Express 5, MongoDB, Mongoose 9 |
| Tests | Vitest, Supertest (run against a real MongoDB replica set) |

No other runtime libraries are used. Routing is a small hash router, and toasts and modals are local components.

---

## Prerequisites

- Windows 10/11 with PowerShell
- Node.js 22 or later (developed on 22.22.3) and npm 10 or later
- MongoDB Community Server 6 or later, installed as the `MongoDB` Windows service (developed on 9.0)
- Git (optional)

---

## Setup on Windows

### 1. MongoDB replica set (required)

Order placement and cancellation use **multi-document transactions**. MongoDB only supports these on a replica set, so a standalone `mongod` is not enough. The API refuses to start on a standalone server instead of quietly falling back to unsafe writes.

To turn the local service into a single-node replica set:

```powershell
# a) Open PowerShell **as Administrator** in the project folder, then:
powershell -ExecutionPolicy Bypass -File .\scripts\setup-replica-set.ps1
#    - finds mongod.cfg from the MongoDB service definition
#    - backs it up to mongod.cfg.bak and adds:  replication: { replSetName: rs0 }
#    - restarts the MongoDB service

# b) In a normal PowerShell window, initiate the replica set (safe to run more than once):
npm run db:init-rs
```

<details>
<summary>Manual alternative</summary>

1. Edit `C:\Program Files\MongoDB\Server\<version>\bin\mongod.cfg` as Administrator and add:
   ```yaml
   replication:
     replSetName: rs0
   ```
2. Restart the service: `Restart-Service MongoDB` (run as Administrator).
3. Initiate it with `npm run db:init-rs`, or in `mongosh` run `rs.initiate({ _id: "rs0", members: [{ _id: 0, host: "127.0.0.1:27017" }] })`.
</details>

To check it worked: `GET http://localhost:4000/api/health` should return `"transactions": true`.

### 2. Environment variables

```powershell
Copy-Item .env.example .env
```

| Variable | Default | Purpose |
|---|---|---|
| `PORT` | `4000` | API port |
| `MONGODB_URI` | `mongodb://127.0.0.1:27017/commerce_order_console?replicaSet=rs0` | Development database |
| `MONGODB_URI_TEST` | `mongodb://127.0.0.1:27017/commerce_order_console_test?replicaSet=rs0` | Isolated test database |
| `CORS_ORIGIN` | `http://localhost:5173` | Allowed browser origin |
| `VITE_API_URL` | `/api` (proxied by Vite) | Optional client override |

The server reads `server/.env` first, then the root `.env`. Every variable has a working default for local development.

### 3. Install dependencies

```powershell
npm run install:all
```

This is the same as running `npm install` in both `server` and `client`.

### 4. Seed the catalogue

```powershell
npm run seed
```

This loads 8 synthetic products across four categories, including one that is out of stock and two with low stock. The seed is **idempotent**: products are upserted by SKU. Catalogue fields (name, description, category, price) are refreshed on each run. Stock is written only when a product is first inserted (`$setOnInsert`), so running the seed again **never resets stock that orders have changed**.

### 5. Run the app

Use two terminals:

```powershell
npm run dev:server    # API on http://localhost:4000  (use start:server to run without watch mode)
npm run dev:client    # UI on http://localhost:5173
```

Open **http://localhost:5173**. Vite proxies `/api` to the API.

### 6. Run the tests

```powershell
npm test
```

The tests run against `MONGODB_URI_TEST`. As a safety guard, the suite **refuses to run unless the database name ends with `_test`**, so it can never clear the development database. The test database is dropped when the run finishes.

---

## Deployment (Render + MongoDB Atlas, free tiers)

In production a single Render web service runs Express. It serves the API at `/api` and the built React app at `/` from the same origin, so no CORS configuration is needed. MongoDB Atlas hosts the database. Atlas clusters are always replica sets, so transactions work with no extra setup.

```
https://<service>.onrender.com ──► Render web service (Express: /api + client/dist) ──► MongoDB Atlas M0
```

### 1. MongoDB Atlas
1. Create a free **M0** cluster at https://cloud.mongodb.com. Pick an AWS region close to your Render region; see the comment in `render.yaml`.
2. Under **Database Access**, add a database user and give it a strong generated password.
3. Under **Network Access**, allow `0.0.0.0/0`. Render's free tier has no fixed outbound IP addresses, so the strong password is what protects the database.
4. Choose **Connect**, then **Drivers**, and copy the connection string. Add the database name after the host:
   `mongodb+srv://<user>:<password>@<cluster-host>/commerce_order_console?retryWrites=true&w=majority`

### 2. Render
1. Push the repository to GitHub.
2. In Render, choose **New**, then **Blueprint**, and select the repository. Render reads [`render.yaml`](render.yaml).
3. When prompted, paste the Atlas connection string into **`MONGODB_URI`**. It is stored as a secret in Render and never committed.
4. Deploy. The settings come from `render.yaml`:

   | Setting | Value |
   |---|---|
   | Build | `npm ci --prefix server --omit=dev && npm ci --prefix client --include=dev && npm run build --prefix client` |
   | Start | `npm start --prefix server` |
   | Health check | `/api/health` |
   | Environment | `NODE_ENV=production`, `NODE_VERSION=22`, `SEED_ON_START=true` |

5. Open `https://<service>.onrender.com/api/health`. It should return `"transactions": true`.

### Production behaviour
- **Seeding is automatic.** `SEED_ON_START=true` runs the idempotent seed on every boot. It adds missing products and never resets stock. To restock the demo fully, delete the `products` collection in Atlas and restart the service.
- **The server fails fast.** With `NODE_ENV=production`, the server refuses to start without `MONGODB_URI` instead of falling back to localhost. It also refuses a database that doesn't support transactions.
- **Free-tier sleep.** The service sleeps after 15 minutes without traffic, and the first request then takes about 30–60 seconds. Open the URL shortly before a demo, or point a free uptime monitor (for example UptimeRobot) at `/api/health` every 10 minutes.
- **No login.** Anyone with the URL can place and change orders. Use synthetic data only.

---

## API

All responses share one envelope:

```jsonc
// success
{ "success": true, "data": { ... }, "meta": { ... } }   // meta only on paginated lists
// error
{ "success": false, "error": { "code": "INSUFFICIENT_STOCK", "message": "...", "details": [ ... ] } }
```

| Method | Path | Description |
|---|---|---|
| GET | `/api/health` | API, database and transaction support status |
| GET | `/api/products` | All products, each with a computed `stockStatus` (`in_stock`, `low_stock` or `out_of_stock`) |
| GET | `/api/products/:id` | Single product |
| GET | `/api/orders` | Paginated orders. Query params: `search` (case-insensitive match on reference), `status`, `page` (default 1), `limit` (default 10, max 100) |
| GET | `/api/orders/stats` | Order counts by status, plus order value excluding cancelled orders |
| GET | `/api/orders/:id` | Order with item snapshots, status history and `allowedTransitions` |
| POST | `/api/orders` | Place an order. Body: `{ "items": [{ "productId": "...", "quantity": 2 }] }` |
| PATCH | `/api/orders/:id/status` | Change status. Body: `{ "status": "Packed" \| "Shipped" \| "Cancelled" }` |

**Status codes:** `200` OK · `201` created · `400` validation error (`VALIDATION_ERROR`, `PRODUCT_NOT_FOUND`) · `404` not found · `409` business rule conflict (`INSUFFICIENT_STOCK`, `INVALID_STATUS_TRANSITION`, `CONCURRENT_UPDATE`) · `500` unexpected error. A 500 response returns a generic message; stack traces are logged on the server and never sent to the client.

---

## Architecture

```
├── server/
│   ├── src/
│   │   ├── app.js                 Express app factory (used by server and tests)
│   │   ├── server.js              Bootstraps DB, checks transactions, optional seed, listens
│   │   ├── config/                env loading, Mongo connection
│   │   ├── routes/                URL → controller mapping
│   │   ├── controllers/           HTTP layer: parse request, shape response
│   │   ├── services/              Business logic: pricing, stock, state machine, transactions
│   │   ├── models/                Product, Order (with item snapshots), Counter
│   │   ├── middleware/            404 and centralised error handler
│   │   ├── utils/                 AppError, validation, transaction helper
│   │   └── seed/                  Synthetic catalogue + idempotent seeder
│   ├── scripts/                   seed.js, init-replica-set.js
│   └── tests/                     Vitest + Supertest suites
├── client/
│   └── src/
│       ├── pages/                 Dashboard, Orders, CreateOrder, Products
│       ├── components/            ui.jsx (Button, Modal, badges, …), Layout, Toast, OrderDetailsModal
│       ├── hooks/                 useAsync (stale-safe fetching), useDebounced
│       └── lib/                   api client, formatting, router
├── scripts/setup-replica-set.ps1  Windows replica set configuration
├── render.yaml                    Render Blueprint (production deploy)
└── docs/screenshots/
```

Requests flow as **route → controller → service → model**. Controllers contain no business rules. Services hold all pricing, stock and state machine logic, and they own the transaction boundaries.

### Data model

- **Product**: `name`, `sku` (unique index), `description`, `category`, `priceCents` (integer), `stock` (integer, ≥ 0), `lowStockThreshold` (default 5).
- **Order**: `reference` (unique index), `items[]` snapshot (`product`, `sku`, `name`, `unitPriceCents`, `quantity`, `lineTotalCents`), `itemCount`, `totalCents`, `status`, `statusHistory[]`, `stockRestored`, timestamps. Indexes: `{reference}` unique, `{status, createdAt}`, `{createdAt}`.
- **Counter**: atomic sequence used to generate order references.

Money is stored as **integer minor units (pence)** so it never suffers floating-point rounding errors. The UI formats amounts as GBP.

---

## Business rules and how they are enforced

### Order placement (`POST /api/orders`)
1. **Validation:** `items` must be a non-empty array of at most 50 lines. Each `productId` must be a valid ObjectId. Each `quantity` must be an integer ≥ 1 and ≤ 1000. Duplicate product lines are merged.
2. **Client values are ignored:** only `productId` and `quantity` are read from the request. Prices, line totals and the order total come from the current product documents in the database.
3. **All-or-nothing, inside one transaction:**
   - The order reads products, checks that every line has enough stock, and lists every shortage in the error response.
   - Each line is decremented with a conditional update, `updateOne({ _id, stock: { $gte: qty } }, { $inc: { stock: -qty } })`.
   - The order document and its reference number are written in the same transaction.
   - If any line fails, the transaction aborts. **No order is created and no product loses stock.** There is no manual "deduct, then undo" compensation logic.
4. **Concurrency:** two requests that touch the same product conflict at the storage layer. The driver retries the losing transaction against fresh data, where the `$gte` guard then rejects it if stock has run out. Stock can never go negative and the console never oversells.
5. **References:** human-readable and gapless (`ORD-100001`, `ORD-100002`, …), generated from an atomic counter inside the transaction, so rejected orders do not use up a number. A unique index guarantees no duplicates.

### Status machine (`PATCH /api/orders/:id/status`)

```
Placed ──► Packed ──► Shipped (terminal)
   │          │
   └──────────┴──► Cancelled (terminal)
```

- The allowed transitions are defined once (`STATUS_TRANSITIONS` in `server/src/models/Order.js`) and checked on the server. Anything else returns `409 INVALID_STATUS_TRANSITION`, whoever calls the API. Rejected examples include Placed→Shipped, Shipped→Cancelled and any change from Cancelled.
- The UI only shows the actions the server allows (`allowedTransitions` in the API response). The server still enforces every rule itself.
- **Cancellation** restores stock for every item **in the same transaction** as the status change. The update is a compare-and-set on the current status, and the order is marked `stockRestored: true`. A repeated or concurrent cancellation therefore finds the order already `Cancelled`, is rejected, and restores no stock.
- Concurrent status updates are serialised by the transaction and the compare-and-set. Exactly one request wins and the others get `409`.

### Order history
Each order line keeps a snapshot of the product's SKU, name and unit price at the time of the order. Later catalogue edits do not change past orders.

---

## Test coverage

Running `npm test` executes 32 tests in `server/tests/`:

| Required scenario | Test |
|---|---|
| Successful placement: order created, stock decreases, total correct | `creates an order, deducts stock and computes the total on the server` |
| Insufficient stock: whole order rejected, no order created, no stock deducted from any product | `rejects the whole order on insufficient stock…` |
| Invalid transition Placed→Shipped rejected, status unchanged | `rejects Placed -> Shipped and leaves status unchanged` |
| Successful cancellation restores stock | `cancels a Placed order…` / `cancels a Packed order…` |
| Duplicate cancellation restores stock once | `restores stock only once on duplicate cancellation` + concurrent variant |
| Placed→Packed→Shipped succeeds | `allows Placed -> Packed -> Shipped…` |
| Concurrent orders cannot oversell or go negative | `never oversells…` (10 parallel requests for 3 units) + multi-item contention test |

The suite also covers: client prices being ignored, payload validation (empty items, zero, negative, fractional and string quantities, bad IDs), unknown products, malformed JSON, Cancelled as a terminal status, item snapshots, search/filter/pagination, stats, gapless and unique references under concurrency, seed idempotency, the products API and the health endpoint.

---

## Notes and trade-offs

- **No authentication.** The console is assumed to run on a trusted internal network. Authentication and roles would be the next step before production use.
- **Prices in the cart are estimates.** The server recalculates every price when the order is submitted, and the confirmed total is shown after placement.
- **Delivery is free and there is no tax line.** The grand total equals the sum of the line totals.
