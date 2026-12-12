# CampusConnect

CampusConnect is a campus event and volunteer management application. It gives organizers a place to publish events and manage participants, while volunteers can discover opportunities, register, and manage their registrations.

## Problem Statement

Campus events often rely on scattered announcements, sign-up lists, and manual follow-up. CampusConnect brings event details, role-based access, volunteer registration, and participant status management into one application. Task assignment is part of the planned product direction, but task APIs and task UI are not implemented yet.

## Features and Roles

**Volunteer**

- Register for a volunteer account and sign in.
- Browse and view public events.
- Register for upcoming events, view personal registrations, and cancel a registration.

**Organizer**

- Sign in to an organizer account provisioned through a controlled process. Public registration always creates a volunteer account.
- Create, view, edit, and delete owned events.
- View participants for owned events and update registration status.

**Shared**

- JWT bearer-token authentication, role authorization, loading and feedback states, and sign out.
- Public event list filtering/pagination and event details.
- Registration capacity enforcement with MongoDB transactions and a unique event/volunteer index.

## Technology Stack

- **MongoDB** stores users, events, registrations, and tasks.
- **Express** and **Node.js** provide the REST API.
- **React** builds the browser interface; **Vite** runs and builds the client.
- **Mongoose** defines schemas, validation, indexes, and database access.
- **jsonwebtoken** signs and verifies access tokens. Passwords are hashed with Node.js `scrypt`.

## Architecture

The repository keeps the frontend and backend in separate packages. The frontend is organized around app-wide UI and feature folders; the backend separates routes, controllers, validation, services, models, and configuration.

```text
CampusConnect/
├── client/
│   ├── public/
│   ├── src/
│   │   ├── app/                 # App-level extension point
│   │   ├── components/          # Shared UI extension point
│   │   ├── features/
│   │   │   ├── auth/AuthPanel.jsx
│   │   │   ├── events/EventEditor.jsx
│   │   │   ├── registrations/  # Registration UI extension point
│   │   │   └── tasks/          # Task UI extension point
│   │   ├── layouts/             # Shared layouts extension point
│   │   ├── lib/api.js           # Fetch helper and API error handling
│   │   ├── pages/               # Route-level page extension point
│   │   ├── App.jsx              # Main role-aware application views
│   │   ├── main.jsx             # React entry point
│   │   └── styles.css
│   ├── vite.config.js           # Local /api proxy to the backend
│   └── package.json
├── server/
│   ├── src/
│   │   ├── config/              # MongoDB and JWT configuration
│   │   ├── controllers/         # Auth, event, and registration handlers
│   │   ├── middleware/          # Authentication, role, and error handling
│   │   ├── models/              # User, Event, Registration, and Task
│   │   ├── routes/              # Auth, event, and registration endpoints
│   │   ├── services/            # Business and database operations
│   │   ├── validators/          # Request validation
│   │   ├── app.js               # Express middleware and route mounting
│   │   └── server.js            # Database-gated HTTP startup
│   ├── tests/                   # Node.js integration tests
│   └── package.json
├── .gitignore
└── README.md
```

## API Overview

All routes are under `/api`. Protected routes use `Authorization: Bearer <token>`. Errors use `{ "error": { "message": "..." } }`.

| Method and path | Access | Purpose |
| --- | --- | --- |
| `POST /api/auth/register` | Public | Create a volunteer account from `{ name, email, password }`. |
| `POST /api/auth/login` | Public | Sign in with `{ email, password }`; returns `{ token, user }`. |
| `GET /api/auth/me` | Authenticated | Get the current safe user profile. |
| `GET /api/events?status=&page=&limit=` | Public | List events with optional status filter and pagination. |
| `GET /api/events/:id` | Public | Get event details. |
| `POST /api/events` | Organizer | Create an event. |
| `PUT /api/events/:id` | Owning organizer | Update an event. |
| `DELETE /api/events/:id` | Owning organizer | Delete an event. |
| `POST /api/events/:id/register` | Volunteer | Register the authenticated volunteer for an event; no user ID is accepted. |
| `GET /api/registrations/me` | Volunteer | List the authenticated volunteer's registrations with event details. |
| `DELETE /api/registrations/:registrationId` | Owning volunteer | Cancel a registration. |
| `GET /api/events/:id/registrations` | Owning organizer | List participants with safe profile fields and registration status. |
| `PATCH /api/registrations/:registrationId/status` | Organizer who owns the event | Update status with `{ "status": "registered" }`, `waitlisted`, or `cancelled`. |

Event creation requires `title`, `description`, `date`, `location`, and `capacity`; `status` defaults to `upcoming`. The server assigns the organizer from the authenticated user. Event list pagination defaults to 20 items and accepts limits up to 100. Registration status changes accept only the values in the existing Registration schema: `registered`, `waitlisted`, and `cancelled`.

## MongoDB and Environment Setup

1. Start a local MongoDB instance or create an Atlas cluster. For Atlas, create a database user and allow the development machine's IP in the Atlas network access settings.
2. Copy `server/.env.example` to `server/.env` locally. Set `MONGODB_URI` to your own local or Atlas connection string and set `JWT_SECRET` to a randomly generated value of at least 32 characters. Keep `.env` files private and untracked; never paste credentials into this README.
3. The server reads `PORT` (defaults to `5000`), `MONGODB_URI`, and `JWT_SECRET`. The client defaults to `VITE_API_URL=/api`; Vite proxies `/api` to `http://localhost:5000` during development.
4. `server/.env.example` and `client/.env.example` are templates only. They do not contain real credentials.

The current MongoDB connection module sets Google and Cloudflare DNS resolvers for SRV lookups as a local network workaround. Review or remove this override in deployment environments where DNS is centrally managed. The local Vite proxy is development-only; production requires a same-origin API reverse proxy or a deployed API origin with appropriate CORS configuration.

## Install and Run

From the repository root, install each package in its own directory:

```bash
cd server
npm install
npm run dev
```

In a second terminal:

```bash
cd client
npm install
npm run dev -- --host 127.0.0.1
```

Open the Vite URL printed in the client terminal (normally `http://127.0.0.1:5173/`). Start the backend first so the frontend proxy can reach port `5000`.

## Build and Tests

Run the backend integration tests, which require a working MongoDB connection:

```bash
npm --prefix server test
```

Build the frontend for production:

```bash
npm --prefix client run build
```

**Latest recorded verification:** the backend suite reported 3 passed and 0 failed, and the Vite production build completed successfully. A browser smoke check verified the public event request returned the expected empty-list envelope and that the login/volunteer registration forms rendered. The browser check did not submit the forms or perform organizer mutations; those operations are covered by backend integration tests, not frontend end-to-end tests.

## Screenshots

No screenshots are currently checked into the repository, so there are no repository-relative screenshot image paths to link here. Add actual captures to the repository before documenting them; no screenshots or image paths have been invented for this assessment.

## Development Activities

| Activity | Code0-assisted work | Independent review or verification | Actual outcome |
| --- | --- | --- | --- |
| **1. Project scaffold** | Set up the Vite/React client, Express server structure, package scripts, environment examples, and starter documentation. | Reviewed and approved the proposed separation of client features and backend layers before scaffolding. | Separate `client/` and `server/` packages are present with runnable development scripts. |
| **2. MongoDB integration** | Added the Mongoose connection module and the User, Event, Registration, and Task schemas, including validation and indexes. | Diagnosed the Atlas SRV resolver discrepancy with Windows `nslookup` and Node DNS checks; later backend integration runs logged a successful database connection. | MongoDB connection is awaited before server startup; DNS override remains a documented local workaround. |
| **3. Authentication and authorization** | Implemented volunteer registration, login, safe user responses, scrypt verification, JWT middleware, and role authorization. | Reviewed the public role assignment and JWT configuration requirement; exercised the auth integration test in the complete backend suite. | Public registration assigns the volunteer role; tested authentication flows pass in the recorded suite. |
| **4. Event management APIs** | Implemented public event listing/detail and organizer-owned event create/update/delete APIs with validation and pagination. | Reviewed owner checks, role gates, invalid/missing IDs, and request field whitelisting through the event integration test. | Event integration coverage passes in the complete backend suite. |
| **5. Registration and frontend** | Implemented transactional registration capacity handling, volunteer cancellation/listing, organizer participant/status APIs, and the React UI for auth, events, and registrations. | Reviewed the unique registration index and ownership rules; tested concurrent capacity-one registration, built the client, and smoke-checked the UI and proxied public event request in a browser. | Registration concurrency and authorization tests pass; frontend build passes. Browser smoke testing verified rendering and the event-list response, not full UI form submissions or mutations. |

## AI-Assisted Development Experience

Code0 was used as a development assistant to scaffold modules, implement API/UI changes, and help diagnose integration issues. I reviewed the generated code against the existing schemas and endpoint contracts, supplied the requirements and DNS evidence, and used actual tests, a production build, and browser checks to verify outcomes. Generated suggestions were treated as changes to review, not as proof that a feature worked.

## Known Limitations and Future Improvements

- Task models exist, but task assignment APIs and task management UI are not implemented.
- Full events return a capacity conflict; there is no automatic waitlist creation or promotion workflow. Organizers can set the existing `waitlisted` status manually.
- Integration tests require MongoDB and transaction support (for example, Atlas or a replica set).
- Frontend browser checks have not exercised real account submissions or organizer mutations; current end-to-end coverage is at the backend API level.
- Add request rate limiting for login/registration, expand frontend end-to-end tests, and add checked-in screenshots after capturing them.
- Review the development DNS override and configure production API routing/CORS for the deployment environment.