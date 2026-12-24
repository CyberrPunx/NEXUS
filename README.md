<div align="center">
  <img src="docs/nexus-banner.png" alt="NEXUS — an academic social networking platform" width="100%">

  <p><strong>Connect. Share. Build your academic community.</strong></p>
  <p>
    <img src="https://img.shields.io/badge/React-19-087FA9?style=flat-square&logo=react&logoColor=white" alt="React 19">
    <img src="https://img.shields.io/badge/Vite-8-087FA9?style=flat-square&logo=vite&logoColor=white" alt="Vite 8">
    <img src="https://img.shields.io/badge/Node.js-24-087FA9?style=flat-square&logo=nodedotjs&logoColor=white" alt="Node.js 24">
    <img src="https://img.shields.io/badge/Express-5-087FA9?style=flat-square&logo=express&logoColor=white" alt="Express 5">
    <img src="https://img.shields.io/badge/Prisma-7-087FA9?style=flat-square&logo=prisma&logoColor=white" alt="Prisma 7">
    <img src="https://img.shields.io/badge/MariaDB-087FA9?style=flat-square&logo=mariadb&logoColor=white" alt="MariaDB">
  </p>
  <p><a href="#features">Features</a> · <a href="#architecture">Architecture</a> · <a href="#local-setup">Setup</a> · <a href="#demo-data">Demo data</a> · <a href="#privacy-and-security">Privacy</a></p>
</div>

## About

**NEXUS** is a full-stack academic social networking platform developed as a course project at SENAI BA. Its goal is to connect students and support communication and interaction in an academic community. This repository contains the public source-code edition of the project; real account data and local credentials are not included.

The client interface is in Brazilian Portuguese. The application separates the React frontend from the Express API and uses MariaDB through Prisma ORM.

## Features

| Community | Account & personalization | Administration |
| --- | --- | --- |
| Posts, comments, likes and saved posts | Sign-up, sign-in and password recovery | Student and administrator management |
| Profiles and following | Profile editing and avatar uploads | Account and post moderation |
| Notices and notifications | Appearance and accessibility settings | Moderation history |
| Search and community rules | Account settings and deactivation | Community rules and notices |

Features are documented from the project source. This public package is not a hosted demo, and a complete end-to-end run has not been performed as part of preparing it.

## Technology stack

- **Frontend:** React 19, Vite 8, React Router, Lucide React, React Icons, CSS.
- **Backend:** Node.js, Express 5, Zod, Multer, cookie-parser, CORS, express-rate-limit.
- **Data:** MariaDB, Prisma 7, Prisma MariaDB adapter.
- **Authentication and privacy-related implementation:** JWT-backed cookie sessions, Argon2 hashing and HMAC-based CPF fingerprinting.
- **Development:** npm lockfiles, ESLint, Node's built-in test runner.

## Architecture

<img src="docs/architecture.png" alt="React frontend connects to Express REST API over HTTP; API connects through Prisma ORM and MariaDB adapter to MariaDB" width="100%">

The frontend calls the backend API, which validates input and applies authentication, authorization and application rules. Controllers and services coordinate database access and local image storage. The database schema defines relationships and constraints. The included demo seeder recreates fictional community content independently of real accounts.

## Repository structure

```text
NEXUS/
├── README.md
├── docs/
├── frontend/
│   ├── .env.example
│   ├── package.json
│   ├── package-lock.json
│   ├── public/
│   └── src/
│       ├── components/
│       ├── contexts/
│       ├── pages/
│       ├── services/
│       └── styles/
└── server/
    ├── .env.example
    ├── package.json
    ├── package-lock.json
    ├── db/
    │   └── dbNexus_script_11.8.9-MariaDB.sql
    ├── prisma/
    │   └── schema.prisma
    ├── scripts/
    │   ├── create-first-admin.js
    │   ├── seed-demo.js
    │   └── demo/
    └── src/
        ├── controllers/
        ├── middlewares/
        ├── routes/
        ├── services/
        └── validators/
```

## Local setup

### Prerequisites

- Node.js **24.x** and npm (recommended for the bundled Vite and Prisma versions).
- A running MariaDB instance and a development database user.
- A terminal such as PowerShell in the project root.

### 1. Create a fresh development database

In a MariaDB client, run the complete SQL file at `server/db/dbNexus_script_11.8.9-MariaDB.sql`. It creates the `dbNexus` schema and tables. Use a fresh local database, not a production database or one with real community members. Configure a local database account with the required access to this database.

The SQL schema is the supplied source of database structure. Do not replace it with a schema-push operation unless you have independently verified compatibility. The original project was developed for a local environment; on case-sensitive MariaDB installations, verify the table naming convention against the Prisma model before use.

### 2. Configure and run the backend

From the root directory, in PowerShell:

```powershell
cd server
Copy-Item .env.example .env
npm ci
```

Open `server/.env` in your editor and configure:

| Setting | Local development value |
| --- | --- |
| DATABASE_URL | MariaDB connection URL using your own local user/password and dbNexus schema |
| PORT | 3000 |
| FRONTEND_URL | http://localhost:5173 |
| JWT_SECRET | Unique, randomly generated secret of at least 32 characters |
| SESSION_HOURS | 8 |
| CPF_PEPPER | Separate, randomly generated secret of at least 32 characters |

Generate two different random values on your own computer using this command twice. Paste one into `JWT_SECRET` and the other into `CPF_PEPPER`:

```powershell
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

Keep the CPF pepper stable for that database. Never put either generated value into the repository or reuse it in another environment. URL-encode special characters in the database username or password when building the connection URL.

Then generate the Prisma client and launch the API:

```powershell
npm run prisma:generate
npm run dev
```

The default API base is `http://localhost:3000/api`.

### 3. Configure and run the frontend

Open a **second** PowerShell terminal in the project root:

```powershell
cd frontend
Copy-Item .env.example .env
npm ci
npm run dev
```

The frontend example points to `http://localhost:3000` (the frontend code adds API paths). With the default Vite port, open `http://localhost:5173`. If Vite chooses another port, align the backend's FRONTEND_URL and restart the server.

For the public-source edition, the two `.env` files and generated Prisma client are intentionally not included.

### 4. Create a local administrator (optional)

For an empty development database, run from `server/`:

```powershell
npm run admin:create
```

This interactive script creates the first administrator. Alternatively, use the fictional demo scenario below in its own fresh development database. Do not mix demo and private user accounts.

## Demo data

The original demo seeder and its fictional profiles and image fixtures are retained. Create a dedicated disposable development database, configure local `.env`, generate the Prisma client, and then run from `server/`:

```powershell
node scripts/seed-demo.js
```

This is the preview/dry-run mode. To populate the local demo:

```powershell
node scripts/seed-demo.js --confirmar
```

The script prints demo login information locally. The demo account credentials are predictable and intentionally part of the demonstration; **never deploy these accounts on a public or real-user service**. The confirmed seed can clear a previous demo scenario. Do not run seeding or the `try-*` scripts on a database with real user records.

The real uploads directory is not bundled. Demo assets are kept in `server/scripts/demo/imagens/`; image metadata was removed from the public copies where present without changing their decoded pixels.

## Development checks

Run from the indicated package directories:

| Package | Command |
| --- | --- |
| frontend | `npm run lint` |
| frontend | `npm run build` |
| server | `npm test` |

Install dependencies and generate the Prisma client first. These are project-provided scripts, not a claim that all checks have already passed in the public-edition preparation environment.

## Privacy and security

- Never commit real `.env` files, passwords, JWT secrets, CPF peppers, API keys or a real database dump.
- The public package contains the SQL schema, not the live MariaDB user records.
- Existing user uploads have been removed; the source recreates upload directories as needed.
- Never expose a Vite development server, demo database or development credentials to the public internet.
- A public-source review is not a production security audit. Review access controls, metadata handling, third-party assets, dependency vulnerabilities and deployment policies before hosting externally.

## Project credit

Developed as a SENAI BA course project. Maintained on GitHub by [CyberrPunx](https://github.com/cyberrpunx). The project name is **NEXUS**. The public edition does not declare a redistribution license; contributors should confirm permissions before adopting one.
