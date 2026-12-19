# Getting Started with ORBIT

## Prerequisites

- **Node.js** `>= 22.5.0` (uses built-in `node:sqlite` — verified on `v24.22.1`, zero native compilation required)
- **Git** (optional, required for live commit resolution and `orbit skills import-github`)
- **Edge or Chrome** (optional, for standalone `npm run desktop` window mode)

## First Run

```bash
node ./bin/orbit.mjs setup
node ./bin/orbit.mjs status
npm start
```

Open `http://127.0.0.1:4177` (or run `npm run desktop`).
Setup initializes `%LOCALAPPDATA%\ORBIT\orbit.db` and indexes local catalogs without modifying any external AI agent configuration.
