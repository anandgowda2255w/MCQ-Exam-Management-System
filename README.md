# Evidence-based MCQ exams | 出典付き適応型テスト

Teachers turn Japanese or English text PDFs into reviewable questions. Students take fixed or adaptive exams. A teacher checks the source and key before a draft joins the question bank, and an administrator approves the exam before publication.

[Two-minute walkthrough and interview guide](docs/interview.md) · [Simulation notebook](notebooks/rasch.ipynb)

## Run the synthetic demo

From the repository root with Docker Compose v2 installed, run

```sh
docker compose -f docker-compose.yml -f docker-compose.demo.yml up --build
```

Open http://localhost:8080 after the API is healthy. No key or model download is required. MongoDB persists in a named volume. Stop with `docker compose -p mcq-demo down`.

| Login | Action |
|---|---|
| trainer@demo.invalid | Open PDF question studio. Generate an English or Japanese sample, compare the highlighted key with the quote and page, then approve or discard. |
| admin | Approve a newly created exam. The seeded adaptive exam is already approved. |
| student@demo.invalid | Open Adaptive field guide, try Exam help, answer ten items, then open Review evidence. |

All three demo passwords are `Practice-225`. The synthetic arithmetic exam expires 30 days after seeding. Each student gets one submission. Newly approved PDF questions must be included in a new exam to appear in student review.

**Local demonstration only.** The demo passwords are public, so keep the loopback binding and use only synthetic material.

## Run it for real

```sh
cp .env.example .env    # then set JWT_SECRET and ADMIN_PASSWORD
docker compose up --build -d
```

- The API refuses to start in production without a `JWT_SECRET` of 32 or more characters, without `ADMIN_PASSWORD` on first start, or with demo mode on. It also shuts out demo accounts left in the database.
- Put an HTTPS reverse proxy in front of `127.0.0.1:8080` and set `TRUST_PROXY=2`, so login limits count each visitor.
- Anyone can register as a student. Set `STUDENT_APPROVAL=1` to have an admin approve each one.
- Back up the `examdata` volume, for example with `docker compose exec db mongodump --archive --db assessment > backup.archive`. It holds source quotes and student responses.
- There is no password reset yet. An admin must remove the account and the user registers again.

## Architecture

```mermaid
flowchart TD
  UI[React and TypeScript] --> N[Nginx on localhost 8080]
  N --> API[Express 5 API]
  API --> PDF[PDF.js page extraction]
  PDF --> C[Local cloze generator]
  PDF -->|Opt-in bundled samples only| G[Configured generator]
  G --> J[Independent judge model]
  C --> V[Evidence checks and duplicate warnings]
  J --> V
  V --> T[Teacher approval]
  T --> B[Question bank and admin approval]
  B --> E[Fixed or Rasch adaptive exam]
  E --> A[Server grading and review]
  API --> DB[(MongoDB 7)]
  API --> H[Attempt-gated tutor]
```

## Design choices

- **Authoring.** PDF.js extracts text by page. Local generation blanks a term and draws distractors from other sentences. The validator checks option uniqueness, page and quote presence, and that only the keyed option occurs in the quote. The draft keeps the source hash, filename, page and excerpt. Editing an approved question clears its provenance. Literal support cannot establish pedagogical quality.
- **Duplicate detection.** Normalize Unicode with NFKC, lowercase and strip punctuation. Check equality first. Sparse character bigram and trigram vectors flag possible matches at cosine ≥ 0.72 in the teacher's bank and earlier items in the batch. Confirmation is required for warnings. Similarity can confuse different weekdays. Scores reflect the bank at draft creation.
- **Adaptive selection.** Fit a one-parameter logistic model with P(correct) = sigmoid(ability − difficulty). A standard normal prior stabilizes early estimates. Prefer uncovered topics, then the unused item nearest estimated ability. Each accepted response advances a server-side step atomically. The exam closes after at most ten items or on the next request after expiry. Teacher labels map to −1.4, 0 and +1.4. These are provisional values. Students receive a raw score.
- **Tutor.** Before submission a server rule returns navigation or a refusal in Japanese or English. No prompt reaches an LLM. After the exam closes, or right after submission in a practice exam, it can show the correct choice and available source evidence. Adaptive review is limited to answered items. Shared items are withheld while another approved exam containing them is open. Separate question copies and previously seen content remain an exam design risk.

## Measurements on synthetic fixtures

[Backend evaluation](https://github.com/anandgowda2255w/MCQ-Exam-Management-System/actions/runs/50628648827) · [CPU comparison](https://github.com/anandgowda2255w/MCQ-Exam-Management-System/actions/runs/50628648828)

| Ability estimation | Fixed baseline | Adaptive |
|---|---:|---:|
| RMSE, lower is better | 0.782 | 0.666 |
| Items per student | 10 | 10 |

Seed 225. Simulated responses from 400 known abilities per item calibrate 60 difficulties. A separate 1,000 simulated students take both policies with paired response draws. The simulator and estimator share Rasch assumptions. This does not measure learning gains or real student performance.

| Duplicate classifier | Correct / 14 | Japanese / 6 | CPU batch seconds |
|---|---:|---:|---:|
| Normalized exact baseline | 10 | 5 | unmeasured |
| Character vectors | 8 | 2 | unmeasured |
| [Multilingual E5 small](https://huggingface.co/intfloat/multilingual-e5-small) · MIT | 9 | 3 | 0.0701 |
| [Multilingual MiniLM L12](https://huggingface.co/sentence-transformers/paraphrase-multilingual-MiniLM-L12-v2) · Apache 2.0 | 10 | 3 | 0.0714 |

Japanese means the first text is Japanese. One GitHub runner batch of 28 strings per quantized Xenova ONNX model, excluding loading, with mean pooling and cosine ≥ 0.85. This tiny locked set includes close negatives. Neither neural model improved on exact matching here. Keep the cheaper baseline and show character similarity for review. Reproduce with the pinned tokenizer and commands in [.github/workflows/compare.yml](.github/workflows/compare.yml).

The locked English and Japanese PDF checks produced four drafts per language. A wrong-key mutation tests rejection. These checks exercise evidence consistency, not human ratings. CI verifies SHA-256 fixture hashes in `backend/fixtures`. Keep development and locked PDFs separate.

## Optional one-key model setup

Copy `.env.example` to `.env` at the repository root. Choose one OpenAI-compatible endpoint. Set `LLM_PROVIDER` to openai, groq, gemini or openrouter, or set `LLM_BASE_URL` to an API base ending in /v1. Set one `LLM_API_KEY`, the author ID in `LLM_MODEL` and a distinct reviewer ID in `JUDGE_MODEL`. Recreate the API container after changes. The endpoint must support chat completions and return JSON content. Local servers can use http://host.docker.internal:port/v1 without a key.

Candidate models for bilingual drafting and review include [Qwen3.5 2B](https://huggingface.co/Qwen/Qwen3.5-2B) and [0.8B](https://huggingface.co/Qwen/Qwen3.5-0.8B) under Apache 2.0 and [Gemma 3 1B IT](https://huggingface.co/google/gemma-3-1b-it) under Gemma terms. These are candidates only. The two-call contract uses mocked responses in tests. Live generation accuracy, fees and latency remain unmeasured.

Leave model settings blank for ¥0. Enabling the studio checkbox with a configured provider may incur fees. Only server-owned sample PDFs qualify. Uploaded files always use local extraction. Missing configuration, rejected output and provider failures fall back to local drafting. Never commit credentials.

## Browser screenshots

Captured in Chromium on seeded synthetic data.

![Teacher checks the cited passage](docs/studio.jpg)
![Student exam with navigation help](docs/adaptive.jpg)
![Review after submission](docs/review.jpg)

## Limits

Text PDFs only, up to 3 MB, 30 pages and 20,000 characters per page. Scans need OCR elsewhere. Poor text ordering can damage questions. Up to eight drafts per batch. A teacher should check distractor quality and language. The seeded arithmetic bank illustrates the workflow and has no psychometric calibration. Validate fairness, item exposure and accessibility before consequential use.

## 日本語概要

日本語・英語のPDFから出典ページ付きの選択問題を作成し、教員が確認してから登録します。試験中の支援は操作案内に限定し、提出後に解答と根拠を確認できます。項目反応理論による適応型出題の評価には合成データを使用しています。実際の学習効果は未検証です。

## Local development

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

Set `ADMIN_PASSWORD` in `backend/.env` before the first start. Once the admin account exists, you can remove this bootstrap secret.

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
- Answers and scores stay hidden until the exam closes, even after submitting, so nobody can submit from a second account and pass the answers on. Teachers can mark an exam as practice to show results at once.
- Questions are only sent once a student starts. An optional opening time and time limit per student are enforced by the server.
- Questions can't be changed after an admin approves an exam that uses them.
- Teacher invite links work once and expire after 7 days.
- A database index allows one attempt per student per exam.
- For fixed exams, each answer is saved on the server as it is chosen, and the exam is submitted automatically when time runs out. Tabs and devices share the same saved answers, so an old tab cannot replace newer ones. During a network failure, answers wait in the browser and are sent again.

## API

All routes start with `/api` and, except for health, login and register, need an `Authorization: Bearer <token>` header.

| Route | Who |
| --- | --- |
| `POST /auth/login`, `POST /auth/register` | Anyone |
| `GET /users`, `PATCH /users/:id/approve`, `DELETE /users/:id` | Admin |
| `GET /questions` | Teacher, admin |
| `POST /questions`, `PUT /questions/:id`, `DELETE /questions/:id` | Teacher |
| `GET /exams`, `GET /exams/:id` | Signed in |
| `POST /exams` | Teacher |
| `POST /exams/:id/start` | Student |
| `PATCH /exams/:id/approve` | Admin |
| `GET /attempts` | Signed in |
| `POST /attempts` | Student |
| `GET /invites`, `POST /invites` | Admin |
| `GET /studio`, `POST /studio`, `DELETE /studio/:id`, `POST /studio/:id/approve` | Teacher |
| `POST /adaptive/:id`, `POST /exams/:id/tutor` | Student |

## Tests

```sh
npm test                  # frontend
cd backend && npm test    # API, needs MongoDB running
```

The API tests create their own temporary database and drop it afterwards.
