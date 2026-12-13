import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { uiSounds } from '../utils/soundEffects.js';

const STORAGE_KEY = 'quizforge_sound_enabled';

const SoundContext = createContext(null);

export function SoundProvider({ children }) {
  const [soundEnabled, setSoundEnabled] = useState(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      return saved === null ? true : saved === 'true';
    } catch {
      return true;
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, String(soundEnabled));
    } catch {
      // Ignore storage quota issues
    }
  }, [soundEnabled]);

  const toggleSound = useCallback(() => {
    setSoundEnabled((prev) => {
      const next = !prev;
      if (next) {
        uiSounds.toggleOn();
      }
      return next;
    });
  }, []);

  const playClick = useCallback(() => {
    if (soundEnabled) uiSounds.click();
  }, [soundEnabled]);

  const playSelect = useCallback(() => {
    if (soundEnabled) uiSounds.select();
  }, [soundEnabled]);

  const playFlip = useCallback(() => {
    if (soundEnabled) uiSounds.flip();
  }, [soundEnabled]);

  const playCorrect = useCallback(() => {
    if (soundEnabled) uiSounds.correct();
  }, [soundEnabled]);

  const playWrong = useCallback(() => {
    if (soundEnabled) uiSounds.wrong();
  }, [soundEnabled]);

  const playCelebration = useCallback(() => {
    if (soundEnabled) uiSounds.celebration();
  }, [soundEnabled]);

  const playTickWarning = useCallback(() => {
    if (soundEnabled) uiSounds.tickWarning();
  }, [soundEnabled]);

  return (
    <SoundContext.Provider
      value={{
        soundEnabled,
        setSoundEnabled,
        toggleSound,
        playClick,
        playSelect,
        playFlip,
        playCorrect,
        playWrong,
        playCelebration,
        playTickWarning,
      }}
    >
      {children}
    </SoundContext.Provider>
  );
}

export function useSound() {
  const ctx = useContext(SoundContext);
  if (!ctx) {
    throw new Error('useSound must be used inside a SoundProvider');
  }
  return ctx;
}
