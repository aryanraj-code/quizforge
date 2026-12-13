import { createContext, useCallback, useContext, useState } from 'react';

const PREFS_STORAGE_KEY = 'quizforge_preferences';
const ALLOWED_MODES = new Set(['mcq', 'true_false', 'fill_blank', 'mixed']);

const DEFAULT_PREFERENCES = {
  questionMode: 'mcq',
  difficulty: 'medium',
  numQuestions: 5,
};

function sanitizeCount(raw) {
  const num = parseInt(raw, 10);
  if (!Number.isFinite(num) || Number.isNaN(num)) return DEFAULT_PREFERENCES.numQuestions;
  return Math.min(Math.max(num, 1), 120);
}

function loadInitialPreferences() {
  try {
    const raw = localStorage.getItem(PREFS_STORAGE_KEY);
    if (!raw) return DEFAULT_PREFERENCES;
    const parsed = JSON.parse(raw);
    return {
      questionMode: ALLOWED_MODES.has(parsed?.questionMode)
        ? parsed.questionMode
        : DEFAULT_PREFERENCES.questionMode,
      difficulty: ['easy', 'medium', 'hard'].includes(parsed?.difficulty)
        ? parsed.difficulty
        : DEFAULT_PREFERENCES.difficulty,
      numQuestions: sanitizeCount(parsed?.numQuestions),
    };
  } catch {
    return DEFAULT_PREFERENCES;
  }
}

const PreferencesContext = createContext(null);

export function PreferencesProvider({ children }) {
  const [preferences, setPreferences] = useState(loadInitialPreferences);

  const updatePreference = useCallback((key, value) => {
    setPreferences((prev) => {
      const sanitizedValue = key === 'numQuestions' ? sanitizeCount(value) : value;
      const next = { ...prev, [key]: sanitizedValue };
      try {
        localStorage.setItem(PREFS_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  }, []);

  return (
    <PreferencesContext.Provider value={{ preferences, updatePreference }}>
      {children}
    </PreferencesContext.Provider>
  );
}

export function usePreferences() {
  const ctx = useContext(PreferencesContext);
  if (!ctx) {
    throw new Error('usePreferences must be used within a PreferencesProvider');
  }
  return ctx;
}
