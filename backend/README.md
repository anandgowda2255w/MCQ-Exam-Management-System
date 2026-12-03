# MCQ Assessment System - Backend

## Setup

```bash
cd backend
npm init -y
npm install express mongoose bcryptjs jsonwebtoken cors dotenv
cp .env.example .env
node server.js
```

Make sure MongoDB is running locally (`mongod`).

## Admin Credentials
- Username: `admin`
- Password: `admin123`

## API Endpoints

### Auth
- `POST /api/auth/login` — `{ email, password }`
- `POST /api/auth/register` — `{ name, email, password, role, inviteToken? }`

### Users (Admin only)
- `GET /api/users`
- `PATCH /api/users/:id/approve`
- `DELETE /api/users/:id`

### Questions (Trainer)
- `GET /api/questions`
- `POST /api/questions`
- `PUT /api/questions/:id`
- `DELETE /api/questions/:id`

### Exams
- `GET /api/exams`
- `POST /api/exams` (Trainer)
- `PATCH /api/exams/:id/approve` (Admin)
- `GET /api/exams/:id`

### Attempts (Student)
- `GET /api/attempts`
- `POST /api/attempts` — `{ examId, answers: { questionId: selectedIndex } }`

### Invites (Admin)
- `GET /api/invites`
- `POST /api/invites`
