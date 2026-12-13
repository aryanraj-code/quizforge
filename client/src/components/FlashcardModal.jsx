import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { ArrowLeft, ArrowRight, Layers, RotateCw, X } from 'lucide-react';
import { useSound } from '../context/SoundContext.jsx';
import RichText from './RichText.jsx';

export default function FlashcardModal({ deck, isLoading, onClose }) {
  const cards = deck?.cards || [];
  const { playFlip, playClick } = useSound();
  const [index, setIndex] = useState(0);
  const [isFlipped, setIsFlipped] = useState(false);

  useEffect(() => {
    setIndex(0);
    setIsFlipped(false);
  }, [deck?.quizId]);

  useEffect(() => {
    function handleKeyDown(e) {
      if (e.key === 'Escape') {
        onClose();
      } else if (e.key === ' ' || e.key === 'Enter') {
        e.preventDefault();
        playFlip();
        setIsFlipped((prev) => !prev);
      } else if (e.key === 'ArrowRight' && index < cards.length - 1) {
        playClick();
        setIndex((prev) => prev + 1);
        setIsFlipped(false);
      } else if (e.key === 'ArrowLeft' && index > 0) {
        playClick();
        setIndex((prev) => prev - 1);
        setIsFlipped(false);
      }
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [cards.length, index, onClose, playClick, playFlip]);

  const currentCard = cards[index];

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Flashcard Study Deck"
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.95, y: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ type: 'spring', stiffness: 360, damping: 28 }}
        className="w-full max-w-2xl rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl transition-colors duration-200 dark:border-indigo-500/25 dark:bg-slate-900 sm:p-6"
      >
        <div className="flex items-start justify-between gap-3 border-b border-slate-200 pb-4 dark:border-slate-800">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 dark:bg-indigo-500/15 dark:text-indigo-300">
              <Layers className="h-5 w-5" />
            </span>
            <div>
              <h2 className="text-base font-extrabold text-slate-900 dark:text-white sm:text-lg">
                {deck?.title || 'Flashcard Deck'}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Click card or press Space to flip · ← / → arrows to navigate
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close flashcards"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200 cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {isLoading ? (
          <div className="flex h-72 items-center justify-center text-sm font-medium text-slate-500 dark:text-slate-400">
            Loading flashcard deck...
          </div>
        ) : !currentCard ? (
          <div className="flex h-72 items-center justify-center text-sm text-slate-500 dark:text-slate-400">
            No flashcards available for this quiz.
          </div>
        ) : (
          <div className="mt-5 space-y-5">
            <div className="flex items-center justify-between text-xs font-mono font-bold text-slate-500 dark:text-slate-400">
              <span>
                CARD {index + 1} OF {cards.length}
              </span>
              <span>{isFlipped ? 'BACK — ANSWER & EXPLANATION' : 'FRONT — QUESTION'}</span>
            </div>

            {/* 3D Flip Container */}
            <div
              className="perspective-1000 h-72 w-full cursor-pointer sm:h-80"
              onClick={() => {
                playFlip();
                setIsFlipped((prev) => !prev);
              }}
            >
              <div
                className={`transform-style-3d relative h-full w-full transition-transform duration-500 ${
                  isFlipped ? 'rotate-y-180' : ''
                }`}
              >
                {/* Front Face */}
                <div className="backface-hidden absolute inset-0 flex flex-col justify-between rounded-2xl border-2 border-indigo-100 bg-gradient-to-br from-white to-indigo-50/50 p-6 shadow-sm dark:border-indigo-500/30 dark:from-slate-900 dark:to-slate-950">
                  <span className="inline-flex w-fit items-center rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-bold text-indigo-700 dark:bg-indigo-500/20 dark:text-indigo-300">
                    Question
                  </span>
                  <p className="text-center text-lg font-bold leading-snug text-slate-900 dark:text-white sm:text-xl">
                    <RichText text={currentCard.front} />
                  </p>
                  <span className="text-center text-xs font-medium text-slate-400 dark:text-slate-500">
                    Click card to reveal answer
                  </span>
                </div>

                {/* Back Face */}
                <div className="backface-hidden rotate-y-180 absolute inset-0 flex flex-col justify-between overflow-y-auto rounded-2xl border-2 border-emerald-200 bg-gradient-to-br from-emerald-50/70 to-white p-6 shadow-sm dark:border-emerald-500/30 dark:from-emerald-950/40 dark:to-slate-900">
                  <span className="inline-flex w-fit items-center rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-bold text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-300">
                    Correct Answer
                  </span>
                  <div className="space-y-3 text-center">
                    <p className="text-lg font-extrabold text-emerald-950 dark:text-emerald-200 sm:text-xl">
                      <RichText text={currentCard.back} />
                    </p>
                    <p className="mx-auto max-w-lg rounded-xl border border-slate-200 bg-white/90 p-3 text-xs leading-relaxed text-slate-600 dark:border-slate-800 dark:bg-slate-950/90 dark:text-slate-300 sm:text-sm">
                      <RichText text={currentCard.explanation} />
                    </p>
                  </div>
                  <span className="text-center text-xs font-medium text-slate-400 dark:text-slate-500">
                    Click card to flip back
                  </span>
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between gap-3 pt-1">
              <button
                type="button"
                onClick={() => {
                  playClick();
                  setIndex((prev) => Math.max(0, prev - 1));
                  setIsFlipped(false);
                }}
                disabled={index === 0}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-45 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800 cursor-pointer"
              >
                <ArrowLeft className="h-4 w-4" />
                <span>Previous</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  playFlip();
                  setIsFlipped((prev) => !prev);
                }}
                className="inline-flex items-center gap-2 rounded-xl bg-indigo-50 px-4 py-2 text-sm font-bold text-indigo-700 hover:bg-indigo-100 dark:bg-indigo-500/20 dark:text-indigo-300 dark:hover:bg-indigo-500/30 cursor-pointer"
              >
                <RotateCw className="h-4 w-4" />
                <span>Flip Card</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  playClick();
                  setIndex((prev) => Math.min(cards.length - 1, prev + 1));
                  setIsFlipped(false);
                }}
                disabled={index === cards.length - 1}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-45 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800 cursor-pointer"
              >
                <span>Next</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}
      </motion.div>
    </motion.div>
  );
}
