# Artist Platfom

## Architecture

This is a full-stack application with a separated frontend and backend within a single repository.

- **Frontend**: `apps/` - Next.js + React + TypeScript (App Router)
- **Backend**: `apps/` - Node.js + Express + TypeScript

## Frontend

- Location: `apps/web`
- Framework: Next.js 14 with App Router
- Language: TypeScript
- Build: `npm run build:web`
- Dev: `npm run dev:web`

## Backend

- Location: `apps/api`
- Framework: Express + TypeScript
- Runtime: tsx
- Health endpoint: `GET /api/health`

## Installation

1. Install dependencies:
   ```bash
   npm install
   ```

2. Install frontend dependencies:
   ```bash
   npm run --workspace=apps/web install
   ```

3. Install API dependencies:
   ```bash
   npm run --workspace=apps/api install
   ```

## Running

### Frontend

```bash
npm run dev:web
```

Available at `http://localhost:3000`

### Backend

```bash
npm run dev:api
```

API running at `http://localhost:5000`

## API

### Health Check

- **Endpoint**: `GET /api/health`
- **Response**:
  ```json
  {
    "success": true,
    "message": "API is running"
  }
  ```