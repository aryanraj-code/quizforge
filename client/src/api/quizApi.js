import axios from 'axios';

export const TOKEN_STORAGE_KEY = 'quizforge_token';

function resolveApiBaseUrl() {
  const raw = (import.meta.env.VITE_API_URL || 'http://localhost:5000/api').trim();
  const trimmed = raw.replace(/\/+$/, '');
  return trimmed.endsWith('/api') ? trimmed : `${trimmed}/api`;
}

const api = axios.create({
  baseURL: resolveApiBaseUrl(),
});

let onUnauthorizedCallback = null;

export function setUnauthorizedHandler(fn) {
  onUnauthorizedCallback = fn;
}

api.interceptors.request.use((config) => {
  const token = localStorage.getItem(TOKEN_STORAGE_KEY);
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error?.response?.status;
    const url = error?.config?.url || '';
    const isAuthAttempt =
      url.includes('/auth/login') ||
      url.includes('/auth/register') ||
      url.includes('/auth/guest');

    if (status === 401 && !isAuthAttempt) {
      localStorage.removeItem(TOKEN_STORAGE_KEY);
      if (typeof onUnauthorizedCallback === 'function') {
        onUnauthorizedCallback();
      }
    }

    return Promise.reject(error);
  }
);

function extractErrorMessage(err, fallback) {
  if (err?.response?.data?.error) {
    return err.response.data.error;
  }
  if (err?.message) {
    return err.message;
  }
  return fallback;
}

// --- Auth Endpoints ---
export async function registerUser({ name, email, password }) {
  try {
    const { data } = await api.post('/auth/register', { name, email, password });
    return data;
  } catch (err) {
    throw new Error(extractErrorMessage(err, 'Failed to create account.'));
  }
}

export async function loginUser({ email, password }) {
  try {
    const { data } = await api.post('/auth/login', { email, password });
    return data;
  } catch (err) {
    throw new Error(extractErrorMessage(err, 'Invalid email or password.'));
  }
}

export async function loginGuestDemo() {
  try {
    const { data } = await api.post('/auth/guest');
    return data;
  } catch (err) {
    throw new Error(extractErrorMessage(err, 'Unable to start demo session.'));
  }
}

export async function getCurrentUser() {
  try {
    const { data } = await api.get('/auth/me');
    return data;
  } catch (err) {
    throw new Error(extractErrorMessage(err, 'Could not fetch profile.'));
  }
}

export async function updateUserProfile(payload) {
  try {
    const { data } = await api.put('/auth/profile', payload);
    return data;
  } catch (err) {
    throw new Error(extractErrorMessage(err, 'Failed to update profile.'));
  }
}

// --- Health & Quiz Endpoints ---
export async function checkHealth() {
  try {
    const { data } = await api.get('/health');
    return data;
  } catch (err) {
    throw new Error(extractErrorMessage(err, 'Unable to reach API server.'));
  }
}

export async function generateQuiz({
  sourceType,
  content,
  file,
  numQuestions,
  difficulty,
  questionMode = 'mcq',
  timeLimitMinutes = 0,
}) {
  try {
    if (sourceType === 'file' && file) {
      const formData = new FormData();
      formData.append('sourceType', 'file');
      formData.append('file', file);
      formData.append('numQuestions', String(numQuestions));
      formData.append('difficulty', difficulty);
      formData.append('questionMode', questionMode);
      formData.append('timeLimitMinutes', String(timeLimitMinutes));

      const { data } = await api.post('/quizzes/generate', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      return data;
    }

    const { data } = await api.post('/quizzes/generate', {
      sourceType,
      content,
      numQuestions,
      difficulty,
      questionMode,
      timeLimitMinutes,
    });
    return data;
  } catch (err) {
    throw new Error(extractErrorMessage(err, 'Failed to generate quiz. Please try again.'));
  }
}

export async function submitQuizAttempt(
  quizId,
  { answers, confidences = [], timeTakenSeconds = 0 }
) {
  try {
    const { data } = await api.post(`/quizzes/${quizId}/submit`, {
      answers,
      confidences,
      timeTakenSeconds,
    });
    return data;
  } catch (err) {
    throw new Error(extractErrorMessage(err, 'Failed to submit quiz answers.'));
  }
}

export async function getQuizStats() {
  try {
    const { data } = await api.get('/quizzes/stats');
    return data;
  } catch (err) {
    throw new Error(extractErrorMessage(err, 'Failed to load dashboard analytics.'));
  }
}

export async function getQuizHistory({ search = '', difficulty = '', sourceType = '' } = {}) {
  try {
    const params = new URLSearchParams();
    if (search.trim()) params.set('search', search.trim());
    if (difficulty) params.set('difficulty', difficulty);
    if (sourceType) params.set('sourceType', sourceType);
    const qs = params.toString();
    const { data } = await api.get(`/quizzes/history${qs ? `?${qs}` : ''}`);
    return data;
  } catch (err) {
    throw new Error(extractErrorMessage(err, 'Failed to load quiz history.'));
  }
}

export async function retakeQuiz(quizId) {
  try {
    const { data } = await api.get(`/quizzes/${quizId}/retake`);
    return data;
  } catch (err) {
    throw new Error(extractErrorMessage(err, 'Failed to load quiz.'));
  }
}

export async function practiceMissedQuestions(quizId) {
  try {
    const { data } = await api.post(`/quizzes/${quizId}/practice-missed`);
    return data;
  } catch (err) {
    throw new Error(extractErrorMessage(err, 'Failed to create missed-questions quiz.'));
  }
}

export async function getFlashcards(quizId) {
  try {
    const { data } = await api.get(`/quizzes/${quizId}/flashcards`);
    return data;
  } catch (err) {
    throw new Error(extractErrorMessage(err, 'Failed to load flashcards.'));
  }
}

export async function deleteQuiz(quizId) {
  try {
    const { data } = await api.delete(`/quizzes/${quizId}`);
    return data;
  } catch (err) {
    throw new Error(extractErrorMessage(err, 'Failed to delete quiz.'));
  }
}

export async function getSidebarSummary() {
  try {
    const { data } = await api.get('/quizzes/sidebar-summary');
    return data;
  } catch (err) {
    throw new Error(extractErrorMessage(err, 'Failed to load sidebar summary.'));
  }
}

export async function getMisconceptions() {
  try {
    const { data } = await api.get('/quizzes/misconceptions');
    return data;
  } catch (err) {
    throw new Error(extractErrorMessage(err, 'Failed to load misconception bank.'));
  }
}

export async function startMisconceptionDrill() {
  try {
    const { data } = await api.post('/quizzes/misconceptions/drill');
    return data;
  } catch (err) {
    throw new Error(extractErrorMessage(err, 'Failed to start remediation drill.'));
  }
}

export async function getDailyReview() {
  try {
    const { data } = await api.get('/quizzes/daily-review');
    return data;
  } catch (err) {
    throw new Error(extractErrorMessage(err, 'Failed to load daily review queue.'));
  }
}

export async function gradeDailyReview(payload) {
  try {
    const { data } = await api.post('/quizzes/daily-review/grade', payload);
    return data;
  } catch (err) {
    throw new Error(extractErrorMessage(err, 'Failed to grade review answer.'));
  }
}

export async function getTopicAnalytics() {
  try {
    const { data } = await api.get('/quizzes/topic-analytics');
    return data;
  } catch (err) {
    throw new Error(extractErrorMessage(err, 'Failed to load topic analytics.'));
  }
}

export async function toggleQuizShare(quizId, isPublic) {
  try {
    const body = typeof isPublic === 'boolean' ? { isPublic } : {};
    const { data } = await api.patch(`/quizzes/${quizId}/share`, body);
    return data;
  } catch (err) {
    throw new Error(extractErrorMessage(err, 'Failed to update share settings.'));
  }
}

export async function getPublicQuiz(slug) {
  try {
    const { data } = await api.get(`/quizzes/public/${encodeURIComponent(slug)}`);
    return data;
  } catch (err) {
    throw new Error(extractErrorMessage(err, 'Shared quiz not found or is private.'));
  }
}

export async function submitPublicQuiz(slug, payload) {
  try {
    const { data } = await api.post(
      `/quizzes/public/${encodeURIComponent(slug)}/submit`,
      payload
    );
    return data;
  } catch (err) {
    throw new Error(extractErrorMessage(err, 'Failed to submit shared quiz.'));
  }
}

export async function askAiTutor(quizId, payload) {
  try {
    const { data } = await api.post(`/quizzes/${quizId}/tutor`, payload);
    return data;
  } catch (err) {
    throw new Error(extractErrorMessage(err, 'AI Tutor could not respond right now.'));
  }
}

export async function submitSupportTicket(payload) {
  try {
    const { data } = await api.post('/support/tickets', payload);
    return data;
  } catch (err) {
    throw new Error(extractErrorMessage(err, 'Failed to submit support ticket.'));
  }
}

export async function getMySupportTickets() {
  try {
    const { data } = await api.get('/support/my-tickets');
    return data;
  } catch (err) {
    throw new Error(extractErrorMessage(err, 'Failed to load your support tickets.'));
  }
}

export async function replySupportTicket(ticketId, message) {
  try {
    const { data } = await api.post(`/support/tickets/${ticketId}/reply`, { message });
    return data;
  } catch (err) {
    throw new Error(extractErrorMessage(err, 'Failed to send reply.'));
  }
}

export async function resolveSupportTicket(ticketId) {
  try {
    const { data } = await api.patch(`/support/tickets/${ticketId}/resolve`);
    return data;
  } catch (err) {
    throw new Error(extractErrorMessage(err, 'Failed to mark ticket resolved.'));
  }
}

export async function askSupportAssistantApi(payload) {
  try {
    const { data } = await api.post('/support/assistant', payload);
    return data;
  } catch (err) {
    throw new Error(extractErrorMessage(err, 'Support Assistant could not respond right now.'));
  }
}

export async function exportUserData() {
  try {
    const { data } = await api.get('/auth/export-data');
    return data;
  } catch (err) {
    throw new Error(extractErrorMessage(err, 'Failed to export user data.'));
  }
}
