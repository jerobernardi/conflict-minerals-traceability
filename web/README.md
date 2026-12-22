# Web app

Next.js app for the traceability contract. Transactions are signed in the browser
with MetaMask; lists are read from a MongoDB index that `/api/sync` fills with the
contract's events.

```bash
npm ci
cp .env.local.example .env.local   # every variable is explained in the file
npm run dev
```

| Command | Purpose |
|---|---|
| `npm run lint` | ESLint |
| `npm run typecheck` | TypeScript in strict mode |
| `npm test` | Vitest and React Testing Library |
| `npm run build` | Production build |

| Path in `src/` | Content |
|---|---|
| `app/` | Pages and API routes |
| `components/`, `hooks/`, `contexts/` | UI, data loading and wallet state |
| `lib/` | Contract calls, MongoDB, Pinata and graph helpers |
| `models/` | Mongoose models |
| `types/` | Shared types |
| `contracts/` | ABI and network configuration |

The app needs a running node and a deployed contract: the
[main README](../README.md) sets up everything with one script.
