/**
 * 12 original, copyright-free geometric inline SVG cartoon character avatars.
 */
export const CARTOON_AVATARS = [
  {
    id: 'bot-indigo',
    name: 'Astro Bot',
    bg: 'from-indigo-500 to-violet-600',
    renderSvg: () => (
      <svg viewBox="0 0 64 64" className="h-full w-full" aria-hidden="true">
        <line x1="32" y1="8" x2="32" y2="17" stroke="#E0E7FF" strokeWidth="3" strokeLinecap="round" />
        <circle cx="32" cy="7" r="3.5" fill="#FDE047" />
        <rect x="14" y="17" width="36" height="30" rx="9" fill="#EEF2FF" />
        <rect x="19" y="23" width="26" height="12" rx="5" fill="#312E81" />
        <circle cx="26" cy="29" r="3" fill="#38BDF8" />
        <circle cx="38" cy="29" r="3" fill="#38BDF8" />
        <rect x="24" y="39" width="16" height="3.5" rx="1.75" fill="#6366F1" />
        <rect x="9" y="26" width="5" height="10" rx="2.5" fill="#C7D2FE" />
        <rect x="50" y="26" width="5" height="10" rx="2.5" fill="#C7D2FE" />
      </svg>
    ),
  },
  {
    id: 'owl-violet',
    name: 'Cyber Owl',
    bg: 'from-violet-500 to-purple-700',
    renderSvg: () => (
      <svg viewBox="0 0 64 64" className="h-full w-full" aria-hidden="true">
        <polygon points="14,16 23,12 20,24" fill="#DDD6FE" />
        <polygon points="50,16 41,12 44,24" fill="#DDD6FE" />
        <circle cx="32" cy="34" r="19" fill="#F3E8FF" />
        <circle cx="24" cy="31" r="7" fill="#4C1D95" />
        <circle cx="40" cy="31" r="7" fill="#4C1D95" />
        <circle cx="24" cy="31" r="3.5" fill="#A78BFA" />
        <circle cx="40" cy="31" r="3.5" fill="#A78BFA" />
        <circle cx="25" cy="30" r="1.4" fill="#FFFFFF" />
        <circle cx="41" cy="30" r="1.4" fill="#FFFFFF" />
        <polygon points="29,37 35,37 32,43" fill="#F59E0B" />
      </svg>
    ),
  },
  {
    id: 'fox-amber',
    name: 'Pixel Fox',
    bg: 'from-amber-500 to-orange-600',
    renderSvg: () => (
      <svg viewBox="0 0 64 64" className="h-full w-full" aria-hidden="true">
        <polygon points="14,14 26,22 15,31" fill="#FFEDD5" />
        <polygon points="50,14 38,22 49,31" fill="#FFEDD5" />
        <polygon points="14,32 32,18 50,32 42,50 22,50" fill="#FED7AA" />
        <polygon points="20,38 32,49 44,38 32,33" fill="#FFFFFF" />
        <circle cx="24" cy="32" r="2.8" fill="#1E293B" />
        <circle cx="40" cy="32" r="2.8" fill="#1E293B" />
        <circle cx="32" cy="43" r="3" fill="#1E293B" />
      </svg>
    ),
  },
  {
    id: 'bear-emerald',
    name: 'Scholar Bear',
    bg: 'from-emerald-500 to-teal-700',
    renderSvg: () => (
      <svg viewBox="0 0 64 64" className="h-full w-full" aria-hidden="true">
        <circle cx="17" cy="19" r="7" fill="#D1FAE5" />
        <circle cx="47" cy="19" r="7" fill="#D1FAE5" />
        <circle cx="32" cy="34" r="19" fill="#ECFDF5" />
        <ellipse cx="32" cy="39" rx="9" ry="7" fill="#A7F3D0" />
        <rect x="19" y="25" width="11" height="8" rx="3" fill="none" stroke="#065F46" strokeWidth="2.4" />
        <rect x="34" y="25" width="11" height="8" rx="3" fill="none" stroke="#065F46" strokeWidth="2.4" />
        <line x1="30" y1="29" x2="34" y2="29" stroke="#065F46" strokeWidth="2.4" />
        <circle cx="24.5" cy="29" r="2" fill="#064E3B" />
        <circle cx="39.5" cy="29" r="2" fill="#064E3B" />
        <ellipse cx="32" cy="37" rx="3.2" ry="2.2" fill="#064E3B" />
      </svg>
    ),
  },
  {
    id: 'cat-rose',
    name: 'Rocket Cat',
    bg: 'from-rose-500 to-pink-600',
    renderSvg: () => (
      <svg viewBox="0 0 64 64" className="h-full w-full" aria-hidden="true">
        <polygon points="15,15 27,23 16,32" fill="#FFE4E6" />
        <polygon points="49,15 37,23 48,32" fill="#FFE4E6" />
        <circle cx="32" cy="35" r="18" fill="#FFF1F2" />
        <circle cx="25" cy="33" r="2.8" fill="#881337" />
        <circle cx="39" cy="33" r="2.8" fill="#881337" />
        <polygon points="29,38 35,38 32,42" fill="#FB7185" />
        <line x1="12" y1="36" x2="21" y2="37" stroke="#FDA4AF" strokeWidth="2" strokeLinecap="round" />
        <line x1="43" y1="37" x2="52" y2="36" stroke="#FDA4AF" strokeWidth="2" strokeLinecap="round" />
      </svg>
    ),
  },
  {
    id: 'panda-slate',
    name: 'Atom Panda',
    bg: 'from-slate-600 to-slate-800',
    renderSvg: () => (
      <svg viewBox="0 0 64 64" className="h-full w-full" aria-hidden="true">
        <circle cx="17" cy="18" r="7" fill="#0F172A" />
        <circle cx="47" cy="18" r="7" fill="#0F172A" />
        <circle cx="32" cy="35" r="19" fill="#F8FAFC" />
        <ellipse cx="24" cy="32" rx="5.5" ry="6.5" transform="rotate(-15 24 32)" fill="#0F172A" />
        <ellipse cx="40" cy="32" rx="5.5" ry="6.5" transform="rotate(15 40 32)" fill="#0F172A" />
        <circle cx="24" cy="31" r="2" fill="#FFFFFF" />
        <circle cx="40" cy="31" r="2" fill="#FFFFFF" />
        <ellipse cx="32" cy="40" rx="3.5" ry="2.2" fill="#0F172A" />
      </svg>
    ),
  },
  {
    id: 'koala-teal',
    name: 'Neon Koala',
    bg: 'from-teal-500 to-cyan-600',
    renderSvg: () => (
      <svg viewBox="0 0 64 64" className="h-full w-full" aria-hidden="true">
        <circle cx="14" cy="28" r="9" fill="#CCFBF1" />
        <circle cx="50" cy="28" r="9" fill="#CCFBF1" />
        <circle cx="14" cy="28" r="4.5" fill="#5EEAD4" />
        <circle cx="50" cy="28" r="4.5" fill="#5EEAD4" />
        <circle cx="32" cy="35" r="17" fill="#F0FDFA" />
        <circle cx="25" cy="32" r="2.6" fill="#134E4A" />
        <circle cx="39" cy="32" r="2.6" fill="#134E4A" />
        <ellipse cx="32" cy="38" rx="4" ry="5.5" fill="#0F766E" />
      </svg>
    ),
  },
  {
    id: 'frog-lime',
    name: 'Wizard Frog',
    bg: 'from-lime-500 to-green-600',
    renderSvg: () => (
      <svg viewBox="0 0 64 64" className="h-full w-full" aria-hidden="true">
        <circle cx="22" cy="21" r="7" fill="#ECFCCB" />
        <circle cx="42" cy="21" r="7" fill="#ECFCCB" />
        <ellipse cx="32" cy="37" rx="20" ry="15" fill="#D9F99D" />
        <circle cx="22" cy="21" r="3.2" fill="#1A2E05" />
        <circle cx="42" cy="21" r="3.2" fill="#1A2E05" />
        <path d="M22 40 Q32 47 42 40" fill="none" stroke="#365314" strokeWidth="3" strokeLinecap="round" />
      </svg>
    ),
  },
  {
    id: 'penguin-sky',
    name: 'Ninja Penguin',
    bg: 'from-sky-500 to-blue-700',
    renderSvg: () => (
      <svg viewBox="0 0 64 64" className="h-full w-full" aria-hidden="true">
        <circle cx="32" cy="34" r="19" fill="#0F172A" />
        <ellipse cx="32" cy="37" rx="14" ry="13" fill="#F8FAFC" />
        <rect x="14" y="25" width="36" height="8" rx="3" fill="#0284C7" />
        <circle cx="25" cy="29" r="2.5" fill="#FFFFFF" />
        <circle cx="39" cy="29" r="2.5" fill="#FFFFFF" />
        <polygon points="28,36 36,36 32,42" fill="#F59E0B" />
      </svg>
    ),
  },
  {
    id: 'bunny-pink',
    name: 'Mecha Bunny',
    bg: 'from-fuchsia-500 to-pink-600',
    renderSvg: () => (
      <svg viewBox="0 0 64 64" className="h-full w-full" aria-hidden="true">
        <rect x="19" y="8" width="9" height="22" rx="4.5" fill="#FCE7F3" />
        <rect x="36" y="8" width="9" height="22" rx="4.5" fill="#FCE7F3" />
        <circle cx="32" cy="38" r="17" fill="#FDF2F8" />
        <circle cx="25" cy="36" r="2.8" fill="#831843" />
        <circle cx="39" cy="36" r="2.8" fill="#831843" />
        <ellipse cx="32" cy="41" rx="3" ry="2" fill="#EC4899" />
      </svg>
    ),
  },
  {
    id: 'astro-cyan',
    name: 'Cosmos Explorer',
    bg: 'from-cyan-500 to-indigo-600',
    renderSvg: () => (
      <svg viewBox="0 0 64 64" className="h-full w-full" aria-hidden="true">
        <circle cx="32" cy="33" r="20" fill="#ECFEFF" />
        <rect x="17" y="22" width="30" height="20" rx="10" fill="#1E293B" />
        <circle cx="26" cy="32" r="2.8" fill="#67E8F9" />
        <circle cx="38" cy="32" r="2.8" fill="#67E8F9" />
        <path d="M24 27 Q32 24 40 27" fill="none" stroke="#38BDF8" strokeWidth="2" strokeLinecap="round" opacity="0.6" />
      </svg>
    ),
  },
  {
    id: 'tiger-orange',
    name: 'Zen Tiger',
    bg: 'from-orange-500 to-red-600',
    renderSvg: () => (
      <svg viewBox="0 0 64 64" className="h-full w-full" aria-hidden="true">
        <circle cx="17" cy="19" r="6.5" fill="#FFEDD5" />
        <circle cx="47" cy="19" r="6.5" fill="#FFEDD5" />
        <circle cx="32" cy="34" r="19" fill="#FED7AA" />
        <line x1="28" y1="18" x2="36" y2="18" stroke="#9A3412" strokeWidth="3" strokeLinecap="round" />
        <line x1="29" y1="23" x2="35" y2="23" stroke="#9A3412" strokeWidth="2.5" strokeLinecap="round" />
        <circle cx="24" cy="33" r="2.8" fill="#431407" />
        <circle cx="40" cy="33" r="2.8" fill="#431407" />
        <ellipse cx="32" cy="40" rx="7" ry="5" fill="#FFF7ED" />
        <polygon points="29,38 35,38 32,42" fill="#9A3412" />
      </svg>
    ),
  },
];

const SIZE_CLASSES = {
  sm: 'h-8 w-8 rounded-lg',
  md: 'h-10 w-10 rounded-xl',
  lg: 'h-14 w-14 rounded-2xl',
  xl: 'h-20 w-20 rounded-2xl',
};

export function UserAvatar({ user, size = 'md', className = '' }) {
  const sizeCls = SIZE_CLASSES[size] || SIZE_CLASSES.md;

  if (user?.avatarType === 'upload' && user?.avatarImage) {
    return (
      <img
        src={user.avatarImage}
        alt={user?.name || 'User avatar'}
        className={`${sizeCls} shrink-0 object-cover ring-1 ring-black/10 dark:ring-white/15 ${className}`}
      />
    );
  }

  const avatar =
    CARTOON_AVATARS.find((item) => item.id === user?.cartoonId) || CARTOON_AVATARS[0];

  return (
    <span
      className={`${sizeCls} inline-flex shrink-0 items-center justify-center overflow-hidden bg-gradient-to-br ${avatar.bg} p-1 shadow-xs ring-1 ring-black/10 dark:ring-white/15 ${className}`}
      title={avatar.name}
    >
      {avatar.renderSvg()}
    </span>
  );
}
