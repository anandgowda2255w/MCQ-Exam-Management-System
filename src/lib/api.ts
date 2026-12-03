const API_BASE = 'http://localhost:5000/api';

interface UserSession {
  id: string;
  name: string;
  role: string;
}

let currentUser: UserSession | null = null;

export const setApiUser = (user: UserSession | null) => {
  currentUser = user;
};

const headers = (): Record<string, string> => {
  const h: Record<string, string> = { 'Content-Type': 'application/json' };
  if (currentUser) {
    h['x-user-id'] = currentUser.id;
    h['x-user-role'] = currentUser.role;
    h['x-user-name'] = currentUser.name;
  }
  return h;
};

export const api = {
  // Auth
  login: (email: string, password: string) =>
    fetch(`${API_BASE}/auth/login`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email, password }) }),

  register: (name: string, email: string, password: string, role: string) =>
    fetch(`${API_BASE}/auth/register`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name, email, password, role }) }),

  // Users
  getUsers: () =>
    fetch(`${API_BASE}/users`, { headers: headers() }),

  approveUser: (id: string) =>
    fetch(`${API_BASE}/users/${id}/approve`, { method: 'PATCH', headers: headers() }),

  deleteUser: (id: string) =>
    fetch(`${API_BASE}/users/${id}`, { method: 'DELETE', headers: headers() }),

  // Questions
  getQuestions: () =>
    fetch(`${API_BASE}/questions`, { headers: headers() }),

  createQuestion: (data: any) =>
    fetch(`${API_BASE}/questions`, { method: 'POST', headers: headers(), body: JSON.stringify(data) }),

  updateQuestion: (id: string, data: any) =>
    fetch(`${API_BASE}/questions/${id}`, { method: 'PUT', headers: headers(), body: JSON.stringify(data) }),

  deleteQuestion: (id: string) =>
    fetch(`${API_BASE}/questions/${id}`, { method: 'DELETE', headers: headers() }),

  // Exams
  getExams: () =>
    fetch(`${API_BASE}/exams`, { headers: headers() }),

  getExam: (id: string) =>
    fetch(`${API_BASE}/exams/${id}`, { headers: headers() }),

  createExam: (data: any) =>
    fetch(`${API_BASE}/exams`, { method: 'POST', headers: headers(), body: JSON.stringify(data) }),

  approveExam: (id: string) =>
    fetch(`${API_BASE}/exams/${id}/approve`, { method: 'PATCH', headers: headers() }),

  // Attempts
  getAttempts: () =>
    fetch(`${API_BASE}/attempts`, { headers: headers() }),

  submitAttempt: (data: any) =>
    fetch(`${API_BASE}/attempts`, { method: 'POST', headers: headers(), body: JSON.stringify(data) }),
};
