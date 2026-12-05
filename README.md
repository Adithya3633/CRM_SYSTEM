# CRM System

A full-stack customer relationship management application for sales teams. The React frontend communicates with a Django REST API to manage leads, customers, sales activity, and team performance.

## Demo

[Watch the CRM System demo](https://drive.google.com/file/d/1nR4OZX0_Hgby5D8zITxcACfECWMkUuJg/view?usp=sharing)

## Features

- JWT sign-in and public organization registration
- Admin, sales manager, and sales executive roles
- Lead pipeline with Kanban and table views
- Server-side lead search, stage/assignee filters, and pagination (10, 20, or 50 leads per page)
- Backend duplicate lead checks for organization-scoped email addresses and normalized phone numbers
- Lead activity timeline for creation, stage changes, assignments, and follow-ups, with actor and timestamp
- A seeded TechStart Inc follow-up that demonstrates the activity timeline after setup
- Customer records with contacts, purchase history, and meeting notes
- Dashboard KPIs, revenue charts, monthly sales, and team performance
- Organization and team-member administration
- Responsive layout and light/dark theme

## Technology

| Layer | Technology |
| --- | --- |
| Frontend | React 18, JavaScript/JSX, Vite, Tailwind CSS, React Router, Recharts |
| Backend | Django 5, Django REST Framework |
| Authentication | Simple JWT |
| Local database | SQLite |
| Development integration | Vite API proxy and django-cors-headers |

## Project Structure

```text
.
├── backend_django/
│   ├── manage.py
│   ├── requirements.txt
│   ├── crm_django/             # Django settings and URL configuration
│   └── crm_api/
│       ├── models.py
│       ├── serializers.py
│       ├── views.py
│       ├── urls.py
│       ├── tests.py
│       ├── migrations/
│       └── management/commands/seed_demo.py
└── frontend/
    ├── package.json
    ├── vite.config.js
    └── src/
        ├── App.jsx
        ├── main.jsx
        ├── api.js
        ├── types.js             # Shared JavaScript constants
        ├── utils.js
        ├── components/
        ├── context/
        └── pages/
```

## Requirements

- Python 3.11 or newer
- Node.js 18 or newer
- npm (10 or newer recommended)
- Ports `8000` and `5173` available for local development

## Run Locally

Open two terminals from the project root.

### 1. Start Django

```powershell
cd backend_django
python -m pip install -r requirements.txt
python manage.py migrate
python manage.py seed_demo
python manage.py runserver 127.0.0.1:8000
```

The API is available at `http://127.0.0.1:8000`. Check its status with:

```powershell
Invoke-RestMethod http://127.0.0.1:8000/api/health
```

Expected response:

```json
{"status":"ok"}
```

### 2. Start React

```powershell
cd frontend
npm install
npm run dev
```

Open `http://127.0.0.1:5173`. Vite proxies `/api` requests to Django on port 8000. The app uses hash-based routes, such as `/#/customers`, so direct navigation and reloads work on static hosts without SPA rewrite rules.

## Demo Accounts

`python manage.py seed_demo` creates the Acme Corp demo organization and the following accounts. The password for each account is `password123`.

| Role | Email |
| --- | --- |
| Admin | `admin@crm.com` |
| Sales Manager | `manager@crm.com` |
| Sales Executive | `john@crm.com` |
| Sales Executive | `emily@crm.com` |

The seed also creates a sample follow-up for the TechStart Inc lead. On an existing demo database, rerunning the command ensures this follow-up exists without duplicating it or recreating the other demo records. Run migrations before seeding.

For a clean local demo database, stop Django and remove `backend_django\crm_django.sqlite3`, then run `python manage.py migrate` and `python manage.py seed_demo` again. Do not use demo credentials for real customer data or in production.

## Roles and Permissions

| Role | Access |
| --- | --- |
| Sales Executive | Assigned leads and customers; records they create are assigned to themselves; personal dashboard data |
| Sales Manager | Organization leads and customers, assignment, and team performance |
| Admin | Manager capabilities, organization settings, and team-member administration |

Registration creates a new organization and makes the registering user its admin. Organization and assignment scoping is enforced by the backend, not only by frontend navigation.

## Lead Search, Pagination, and Duplicate Detection

`GET /api/leads` searches and filters on the Django backend before returning the requested page. Supported query parameters are:

| Parameter | Purpose |
| --- | --- |
| `search` | Search lead name, email, company, or phone |
| `stage` | Filter by pipeline stage |
| `source` | Filter by lead source |
| `assigned_to` | Filter by assignee ID |
| `min_value`, `max_value` | Filter by deal value |
| `page` | Requested page number |
| `page_size` | Page size: `10`, `20`, or `50` |

The response contains `count`, `page`, `page_size`, `total_pages`, and `results` for the current page. The current UI exposes search, stage, assignee, page, and page-size controls.

When creating or editing a lead, the backend checks other leads in the same organization for matching email or phone values. Email matching trims whitespace and ignores case; phone matching compares digits only. A duplicate returns HTTP `409` with a field-specific message. The lead being edited is excluded from its own duplicate check.

## Lead Activity Timeline

Opening a lead shows its activity history. The backend records lead creation, stage changes, assignment changes, and follow-ups. Timeline entries include the action details, actor name, and timestamp. Users can add follow-ups from the lead detail screen. The seeded TechStart Inc entry is demo data intended to make this feature visible after initial setup.

## API Overview

Protected endpoints require this header:

```text
Authorization: Bearer <access-token>
```

| Method | Endpoint | Description |
| --- | --- | --- |
| GET | `/api/health` | API health check |
| POST | `/api/auth/register` | Create an organization and its first admin |
| POST | `/api/auth/login` | Authenticate a user |
| GET | `/api/auth/me` | Return the current user |
| GET, POST | `/api/auth/users` | List or create organization users (admin only) |
| PUT, DELETE | `/api/auth/users/:id` | Update or remove a user (admin only) |
| GET, PUT | `/api/organization` | Read or update organization settings (admin only) |
| GET, POST | `/api/leads` | Search/filter/paginate leads, or create one |
| GET, PUT, DELETE | `/api/leads/:id` | Read (including activities), update, or delete a lead |
| PATCH | `/api/leads/:id/stage` | Change a lead's stage |
| POST | `/api/leads/:id/activities` | Log a lead follow-up |
| GET, POST | `/api/customers` | List or create customers |
| GET, PUT, DELETE | `/api/customers/:id` | Read, update, or delete a customer |
| POST | `/api/customers/:id/contacts` | Add a customer contact |
| POST | `/api/customers/:id/purchases` | Add a purchase |
| POST | `/api/customers/:id/notes` | Add a meeting note |
| GET | `/api/dashboard` | Return dashboard metrics and chart data |

## Development and Verification

### Backend

```powershell
cd backend_django
python manage.py check
python manage.py test
python manage.py makemigrations --check --dry-run
```

### Frontend

```powershell
cd frontend
npm run build
npm run preview
```

The backend tests cover login/account-type behavior, allowed and rejected preview origins, lead pagination and filtering, duplicate checks, activity tracking, and repeatable demo seeding. Customer list responses are currently not paginated.

## Deployment Configuration

The project has been configured for a split Vercel frontend and Render API deployment. For this deployment:

- Vercel frontend: set `VITE_API_BASE_URL=https://crm-system-1pxk.onrender.com/api` for the Production environment (and Preview if required), then rebuild/redeploy the frontend.
- Render backend: set `DJANGO_ALLOWED_HOSTS=crm-system-1pxk.onrender.com`.
- Render backend: set `CORS_ALLOWED_ORIGINS=https://crmsystem-gray.vercel.app`.
- If the Vercel preview URL differs, configure `CORS_ALLOWED_ORIGIN_REGEXES` for the correct preview hostname pattern.

Vite embeds `VITE_` variables at build time. Confirm `https://crm-system-1pxk.onrender.com/api/health` returns `{"status":"ok"}` before testing the frontend.

For the Render service, the start command is:

```text
python manage.py migrate --noinput && python manage.py seed_demo && python manage.py collectstatic --noinput && gunicorn crm_django.wsgi:application --bind 0.0.0.0:$PORT
```

## Production Security Notes

The checked-in Django settings still use a development `SECRET_KEY`, `DEBUG = True`, and SQLite. Do not deploy these defaults with real data. Before production use:

1. Use a private secret key and production-safe settings with `DEBUG = False`.
2. Configure allowed hosts and explicit CORS origins.
3. Use HTTPS and a production database such as PostgreSQL.
4. Replace or disable the public demo accounts and sample data.
5. Add rate limiting, structured logging, monitoring, and backups.
6. Expand automated tests for authorization, organization isolation, customer workflows, and dashboard calculations.

## License

No license has been specified for this project yet.
