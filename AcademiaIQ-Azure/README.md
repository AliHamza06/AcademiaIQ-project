# AcademiaIQ — Student Performance & Analytics Dashboard

A full-stack React + Express application for managing students, marks, attendance and academic analytics. The backend stores records in SQLite and serves the built frontend from the same Node.js process.

## Features

- Dashboard KPIs: total students, average marks, attendance and pass percentage
- Student CRUD, search by name/roll number, department and semester filters
- Subject marks entry with automatic percentages, grades and rankings
- Daily attendance register with Present, Absent and Late statuses
- Department performance and grade distribution charts
- CSV exports for students, performance and attendance
- Sample records are inserted automatically on the first run
- Responsive desktop, tablet and mobile interface
- SQLite persistence with foreign-key cleanup when a student is deleted

## Requirements

- Node.js 20 or newer
- npm

## Run locally

```bash
npm install
npm run dev
```

Open the Vite URL shown in the terminal. The frontend proxies `/api` requests to the Express server, so start the backend in a second terminal:

```bash
npm run server
```

For a production-like local run:

```bash
npm install
npm run build
npm start
```

Then open `http://localhost:3000`.

## Database

By default the database is created at `data/academiaiq.db`. Set `DB_PATH` to change its location. Do not commit the database file to GitHub.

## Deploy to Microsoft Azure App Service (Linux)

1. Create a GitHub repository and upload the contents of this project (the files inside this folder, not the ZIP itself).
2. In Azure Portal, create **App Service**.
3. Publish: **Code**; Runtime stack: **Node 20 LTS** (or a newer supported Node LTS); Operating System: **Linux**.
4. In Deployment Center, connect the GitHub repository and select the branch (usually `main`).
5. In App Service → Configuration → Application settings, add:
   - `DB_PATH` = `/home/data/academiaiq.db`
   - `SCM_DO_BUILD_DURING_DEPLOYMENT` = `true`
6. Save settings and restart the App Service.
7. Ensure the startup command is `npm start` (App Service may detect the `start` script automatically).
8. Open `https://YOUR-APP-NAME.azurewebsites.net/api/health`; expected response: `{"ok":true,"service":"AcademiaIQ API"}`.
9. Open the root site and test adding a student, recording marks and attendance, then restart the app and confirm records remain.

### Important Azure storage note

The database path `/home/data/academiaiq.db` uses App Service's persistent `/home` storage on Linux. Keep the app on a single instance when using this SQLite setup. If you scale to multiple instances or need high-availability database operations, migrate to Azure Database for PostgreSQL and update the backend.

## Project structure

```text
AcademiaIQ-Azure/
├── server/
│   └── index.mjs
├── src/
│   ├── App.jsx
│   ├── main.jsx
│   └── style.css
├── .env.example
├── .gitignore
├── index.html
├── package.json
├── vite.config.js
└── README.md
```

## API endpoints

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/api/health` | Health check |
| GET | `/api/dashboard` | Students, marks and attendance |
| POST | `/api/students` | Create student |
| PUT | `/api/students/:id` | Update student |
| DELETE | `/api/students/:id` | Delete student and related records |
| POST | `/api/marks` | Add or update a student's subject marks |
| POST | `/api/attendance` | Add or update daily attendance |

## Notes

- Sample data is demonstration data. Replace it with real institutional records before using the dashboard operationally.
- This starter project does not include authentication or role-based access. Add authentication before exposing real student data publicly.
- Use HTTPS and secure Azure configuration for production.
