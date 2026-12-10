# MCQ Exam Management System

試験管理システム（MCQ管理プラットフォーム）

An online multiple-choice exam system. Teachers write questions and build exams, an admin approves them, and students take them against a countdown and see their results.

**Stack:** React, TypeScript, Vite and Tailwind CSS · Express 5 · MongoDB

## Run it

You need Node.js 22 or newer and MongoDB running locally.

```sh
# Backend (http://localhost:5000)
cd backend
npm install
cp .env.example .env
npm start
```

```sh
# Frontend (http://localhost:8080), in a second terminal
npm install
npm run dev
```

On the first start the backend creates an `admin` account and prints its password. To choose the password yourself, set `ADMIN_PASSWORD` in `backend/.env` before that first start.

If the API is not on `http://localhost:5000/api`, set `VITE_API_URL` for the frontend.

## Roles

| Role | Can do |
| --- | --- |
| Admin | Approve teachers and exams, create teacher invite links, see all results |
| Teacher | Manage their own questions, create exams, see their students' results |
| Student | Take approved exams once, review their answers afterwards |

Teachers who register without an invite link need admin approval before they can sign in.

In the API and the database the teacher role is called `trainer` (for example `"role": "trainer"` when registering a teacher).

## How exams are protected

- Logins use signed tokens, and the server looks up the user's role on every request.
- Correct answers are not sent to a student until they have submitted, and the server does the grading.
- A database index allows one attempt per student per exam.
- Answers are saved in the browser as the student works, and submitted automatically when time runs out.

## API

All routes start with `/api` and, except for login and register, need an `Authorization: Bearer <token>` header.

| Route | Who |
| --- | --- |
| `POST /auth/login`, `POST /auth/register` | Anyone |
| `GET /users`, `PATCH /users/:id/approve`, `DELETE /users/:id` | Admin |
| `GET /questions` | Teacher, admin |
| `POST /questions`, `PUT /questions/:id`, `DELETE /questions/:id` | Teacher |
| `GET /exams`, `GET /exams/:id` | Signed in |
| `POST /exams` | Teacher |
| `PATCH /exams/:id/approve` | Admin |
| `GET /attempts` | Signed in |
| `POST /attempts` | Student |
| `GET /invites`, `POST /invites` | Admin |

## Tests

```sh
npm test                  # frontend
cd backend && npm test    # API, needs MongoDB running
```

The API tests create their own temporary database and drop it afterwards.
