# Security Summary

**Reviewed Files**: `/server.ts`, `/src/api/db.ts`, `/src/api/utils/jwt.ts`, `/src/api/middleware/auth.ts`, `/src/api/routes/auth.ts`, `/src/api/routes/users.ts`, `/src/api/routes/products.ts`, `/src/api/routes/orders.ts`, `/src/api/routes/settings.ts`, `/src/api/websocket.ts`, `/src/App.tsx`, `/src/services/api.ts`, `/src/services/useDeliveryWebSocket.ts`, `/src/components/AuthPanel.tsx`, `/src/components/AdminDashboard.tsx`, `/src/components/SellerDashboard.tsx`, `/src/components/DriverDashboard.tsx`, `/src/components/OrderTracker.tsx`, `/src/components/LeaderboardSection.tsx`, `/.env.example`

**Issues Resolved**: 11 security and business-logic issues fixed and verified prior to production deployment.

### Issues Resolved

| Issue | Location | Resolution |
| --- | --- | --- |
| Unverified Google login endpoint & simulated frontend OAuth modal | `src/api/routes/auth.ts`, `src/components/AuthPanel.tsx`, `src/App.tsx` | Removed unverified email-only `POST /api/auth/google` and fake client modal; added `GET /api/auth/google/config`, CSRF `oauth_state` cookie validation, `verified_email === true` check, and origin-checked `postMessage`. |
| Hardcoded demo accounts with predictable passwords & fake preseeded drivers | `src/api/db.ts`, `src/components/AuthPanel.tsx`, `src/components/LeaderboardSection.tsx` | Removed all default `'password123'` seed users and hardcoded driver profiles; implemented a one-time secure bootstrap (`GET /api/auth/admin-status`, `POST /api/auth/claim-admin` with timing-safe optional `ADMIN_PASSCODE`). |
| Unapproved sellers & self-approving drivers bypassing admin validation | `src/api/middleware/auth.ts`, `src/api/routes/users.ts`, `src/api/routes/products.ts`, `src/components/DriverDashboard.tsx`, `src/components/SellerDashboard.tsx`, `src/components/AdminDashboard.tsx` | Enforced `requireApprovedPro` on seller/driver actions; removed driver self-approval toggle and auto-scan QR bypass; added admin `sellerApproved` toggle in `AdminDashboard`. |
| Unauthenticated & cross-user order access / tampering | `src/api/routes/orders.ts`, `src/App.tsx` | Required JWT authentication (`router.use(authenticate)`) on all `/api/orders/*` endpoints, strict role/ownership checks (`canAccessOrder`), and authenticated user requirement on checkout. |
| Client-supplied pricing, totals, and unreserved product stock | `src/api/routes/orders.ts`, `src/App.tsx`, `src/components/OrderTracker.tsx` | Server now computes subtotal, delivery fee, deposit, and total solely from DB product prices & settings, atomically decrements `stock` inside `withDbLock` on order creation, and restores `stock` on cancellation (`status === 'cancelled'`). |
| Unauthenticated WebSocket room join & spoofable sender identity | `src/api/websocket.ts`, `src/services/useDeliveryWebSocket.ts` | WebSocket `join` requires valid JWT (`token` query/cookie/payload) and verifies `canAccessOrder`; sender `userId`, `userName`, and `role` are derived from the verified token rather than client messages. |
| Broad `GET /api/users` personal data exposure & unrestricted user reads | `src/api/routes/users.ts`, `src/components/LeaderboardSection.tsx`, `src/components/SellerDashboard.tsx` | Restricted `GET /api/users` to admins (`requireRole(['admin'])`); created public non-PII `GET /api/users/leaderboard` and seller/admin `GET /api/users/drivers/:driverId` projections without email/documents. |
| Missing authorization on platform settings & system logs | `src/api/routes/settings.ts`, `src/App.tsx` | Persisted settings in SQLite via `GET /api/settings`, restricted `PUT /api/settings` and `GET /api/logs` to admins (`requireRole(['admin'])`), and removed authoritative `localStorage` fallback. |
| Weak JWT fallback secret, permissive CORS, and unescaped HTML error output | `src/api/utils/jwt.ts`, `server.ts`, `src/api/routes/auth.ts` | Required `JWT_SECRET` in production (cryptographically random ephemeral fallback only in dev), enforced explicit origin allowlist + `helmet` CSP + `1mb` JSON limit, and HTML-escaped OAuth error output. |
| Client-side order auto-completion, fake chat replies, and native dialogs | `src/components/OrderTracker.tsx`, `src/App.tsx`, `src/components/AdminDashboard.tsx`, `src/components/SellerDashboard.tsx` | Removed 18s auto-delivery timer, stage-skip bypass, simulated buyer/seller auto-replies, mocked Lyon coordinates fallback, and native `alert`/`confirm`/`prompt` dialogs in favor of persistent API calls and React modals. |
| Cancelled orders counted in revenue metrics & seller closing delivered state | `src/components/AdminDashboard.tsx`, `src/components/SellerDashboard.tsx` | Excluded `'cancelled'` orders from revenue/active counts and aligned `SellerDashboard` UI with server rules (only assigned approved driver or admin can transition `delivering -> delivered`). |

### Safeguards Verified

| Area | Mechanism |
| --- | --- |
| Authentication & Session Integrity | `bcryptjs` (cost 12) password hashing, HS256 JWT (`src/api/utils/jwt.ts`), HTTP-only `SameSite=None; Secure; Partitioned` cookie + Bearer header, rate-limited auth endpoints (`authRateLimiter`), banned-user rejection. |
| Role & Ownership Access Control | `authenticate`, `requireRole`, `requireApprovedPro` (`src/api/middleware/auth.ts`), `canAccessOrder` (`src/api/routes/orders.ts`), self-protection & last-admin demotion guards (`src/api/routes/users.ts`), `ALLOWED_TRANSITIONS` state machine. |
| Database Concurrency & Stock Integrity | Serialized write lock (`withDbLock`) and atomic SQLite batch transactions (`src/api/db.ts`) ensuring stock cannot go negative or drift across concurrent orders/cancellations. |
| Transport & Browser Hardening | `helmet` security headers & CSP (`server.ts`), origin-checked CORS (`isOriginAllowed`), Zod request validation across all routes, `X-Requested-With` header on mutating API calls. |

---

## PoC Verification

All checks below were executed live against the running server on `http://127.0.0.1:3000` and WebSocket endpoint `ws://127.0.0.1:3000/ws/delivery` (`adminClaimed=false` clean SQLite state), with synthetic test records purged and state reloaded cleanly afterward.

1. **Unauthenticated order endpoint rejection**
   - Trace: `GET /api/orders` -> `src/api/routes/orders.ts:101` (`router.use(authenticate)`) -> `src/api/middleware/auth.ts`.
   - Result: `HTTP 401` (`PASS`).
2. **Legacy unverified Google endpoint removal**
   - Trace: `POST /api/auth/google` with spoofed email payload -> `server.ts:107` (`app.all('/api/*', ...)`).
   - Result: `HTTP 404` (`PASS`).
3. **Role escalation via registration blocked**
   - Trace: `POST /api/auth/register` with `{ role: "admin" }` -> `src/api/routes/auth.ts:54` (`z.enum(['buyer', 'seller', 'driver'])`) + `152`.
   - Result: `HTTP 400` (`PASS`).
4. **Non-admin full user list access blocked**
   - Trace: Buyer JWT -> `GET /api/users` -> `src/api/routes/users.ts:130` (`requireRole(['admin'])`).
   - Result: `HTTP 403` (`PASS`).
5. **Unapproved seller product creation blocked & unlocked upon admin approval**
   - Trace: Seller registers -> `sellerApproved` defaults to `false` (`src/api/routes/auth.ts:187`) -> `POST /api/products` hits `requireApprovedPro` (`src/api/routes/products.ts:51`) -> `HTTP 403`. After `PATCH /api/users/:id/role` `{ role: "seller", sellerApproved: true }` by admin -> `POST /api/products` succeeds with `HTTP 201` (`stock=10`).
   - Result: `HTTP 403` before approval, `HTTP 201` after approval (`PASS`).
6. **One-time initial admin bootstrap & duplicate claim rejection**
   - Trace: First `POST /api/auth/claim-admin` creates admin and persists `adminClaimed='true'` (`src/api/routes/auth.ts:83-141`) -> `HTTP 201`; second `POST /api/auth/claim-admin` returns conflict (`101-103`) -> `HTTP 409`.
   - Result: `HTTP 201` first call, `HTTP 409` second call (`PASS`).
7. **Server-side pricing calculation, atomic stock decrement, and cancellation stock restoration**
   - Trace: Buyer sends `POST /api/orders` with tampered `{ items: [{ productId, quantity: 3, price: 1 }], subtotal: 1, total: 1 }`. Server ignores client prices, computes `subtotal=7500` (`3 * 2500`) + `deliveryFee=1500` = `total=9000`, and decrements stock `10 -> 7` (`src/api/routes/orders.ts:194-222`). Buyer then calls `PATCH /api/orders/:id/status` `{ status: "cancelled" }` (`419-427`), restoring stock `7 -> 10`.
   - Result: `subtotal=7500`, `total=9000`, `stock=7` after order, `stock=10` after cancellation (`PASS`).
8. **Cross-buyer order access blocked**
   - Trace: Second buyer requests `GET /api/orders/:id` of first buyer's order -> `canAccessOrder` (`src/api/routes/orders.ts:35-41,145`).
   - Result: `HTTP 403` (`PASS`).
9. **Unauthenticated WebSocket room join rejected**
   - Trace: Connect to `ws://127.0.0.1:3000/ws/delivery` without cookie/token and send `{ type: "join", orderId, clientRole: "buyer" }` -> `src/api/websocket.ts`.
   - Result: Server rejects with `code: "UNAUTHENTICATED"` (`PASS`).
