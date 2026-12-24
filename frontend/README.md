# NEXUS frontend

React/Vite client for the NEXUS academic social network. The main setup instructions, database requirements, demo workflow and privacy notes are in the [root README](../README.md).

From this directory on Windows PowerShell:

```powershell
Copy-Item .env.example .env
npm ci
npm run dev
```

The backend must be running and accessible at the URL in `VITE_API_URL`.

Other commands: `npm run lint`, `npm run build`, `npm run preview`.
