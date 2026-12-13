import { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Check,
  ImagePlus,
  Loader2,
  Sparkles,
  User as UserIcon,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { CARTOON_AVATARS, UserAvatar } from './CartoonAvatars.jsx';

export const PRESET_DOMAINS = [
  'Computer Science & Engineering',
  'Artificial Intelligence & Data Science',
  'Electrical & Electronics',
  'Mechanical & Civil',
  'Medical & Life Sciences',
  'Commerce & Finance',
  'Law & Humanities',
  'GATE / UPSC / Competitive Exams',
];

/**
 * Resize an uploaded image file client-side to 256x256 square JPEG (quality 0.85)
 * on an HTML <canvas> and return a lightweight base64 Data URL.
 */
function resizeImageToDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read the selected image file.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Invalid or unsupported image file.'));
      img.onload = () => {
        const size = 256;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas context is unavailable.'));
          return;
        }

        // Center-crop to square
        const minSide = Math.min(img.width, img.height);
        const sx = (img.width - minSide) / 2;
        const sy = (img.height - minSide) / 2;

        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, size, size);
        ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);

        const dataUrl = canvas.toDataURL('image/jpeg', 0.85);
        resolve(dataUrl);
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

export default function ProfileSettingsModal({ isOpen, onClose }) {
  const { user, updateProfile } = useAuth();

  const initialDomain = user?.domain || PRESET_DOMAINS[0];
  const isPreset = PRESET_DOMAINS.includes(initialDomain);

  const [name, setName] = useState(user?.name || '');
  const [selectedDomainOption, setSelectedDomainOption] = useState(
    isPreset ? initialDomain : 'Other / Custom'
  );
  const [customDomain, setCustomDomain] = useState(isPreset ? '' : initialDomain);

  const [avatarTab, setAvatarTab] = useState(user?.avatarType || 'cartoon');
  const [cartoonId, setCartoonId] = useState(user?.cartoonId || 'bot-indigo');
  const [avatarImage, setAvatarImage] = useState(user?.avatarImage || null);

  const [isDragging, setIsDragging] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState('');

  const fileInputRef = useRef(null);

  useEffect(() => {
    if (!isOpen || !user) return;
    const dom = user.domain || PRESET_DOMAINS[0];
    const preset = PRESET_DOMAINS.includes(dom);
    setName(user.name || '');
    setSelectedDomainOption(preset ? dom : 'Other / Custom');
    setCustomDomain(preset ? '' : dom);
    setAvatarTab(user.avatarType || 'cartoon');
    setCartoonId(user.cartoonId || 'bot-indigo');
    setAvatarImage(user.avatarImage || null);
    setError('');
  }, [isOpen, user]);

  if (!isOpen) return null;

  const effectiveDomain =
    selectedDomainOption === 'Other / Custom'
      ? customDomain.trim() || PRESET_DOMAINS[0]
      : selectedDomainOption;

  const previewUser = {
    name: name || user?.name,
    avatarType: avatarTab,
    cartoonId,
    avatarImage,
  };

  async function handlePhotoFile(file) {
    if (!file) return;
    setError('');
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setError('Please upload a JPG, PNG, or WebP image.');
      return;
    }

    try {
      const resizedDataUrl = await resizeImageToDataUrl(file);
      setAvatarImage(resizedDataUrl);
      setAvatarTab('upload');
    } catch (err) {
      setError(err.message || 'Could not process image.');
    }
  }

  async function handleSave(e) {
    e.preventDefault();
    setError('');

    if (!name.trim()) {
      setError('Display name cannot be empty.');
      return;
    }
    if (avatarTab === 'upload' && !avatarImage) {
      setError('Please upload a photo or switch to a Cartoon Avatar.');
      return;
    }

    setIsSaving(true);
    try {
      await updateProfile({
        name: name.trim(),
        domain: effectiveDomain,
        avatarType: avatarTab,
        cartoonId,
        avatarImage: avatarTab === 'upload' ? avatarImage : null,
      });
      onClose();
    } catch (err) {
      setError(err.message || 'Failed to save profile.');
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Profile Customization Studio"
    >
      <div className="max-h-[92vh] w-full max-w-xl overflow-y-auto rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl transition-colors duration-200 dark:border-indigo-500/25 dark:bg-slate-900 sm:p-6">
        <div className="flex items-center justify-between border-b border-slate-200 pb-4 dark:border-slate-800">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 dark:bg-indigo-500/15 dark:text-indigo-300">
              <UserIcon className="h-5 w-5" />
            </span>
            <div>
              <h2 className="text-base font-extrabold text-slate-900 dark:text-white sm:text-lg">
                Profile &amp; Avatar Studio
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Customize your display name, study domain, and avatar
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close profile studio"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200 cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Live Avatar Preview Banner */}
        <div className="mt-4 flex items-center gap-4 rounded-2xl border border-slate-200 bg-slate-50/80 p-4 dark:border-indigo-500/20 dark:bg-slate-950/70">
          <UserAvatar user={previewUser} size="xl" />
          <div className="min-w-0">
            <p className="truncate text-base font-extrabold text-slate-900 dark:text-white">
              {name.trim() || 'Student'}
            </p>
            <p className="truncate text-xs font-semibold text-indigo-600 dark:text-indigo-400">
              {effectiveDomain}
            </p>
            <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
              {avatarTab === 'upload'
                ? 'Custom uploaded photo (256×256 JPEG)'
                : `Cartoon Avatar: ${(CARTOON_AVATARS.find((a) => a.id === cartoonId) || CARTOON_AVATARS[0]).name}`}
            </p>
          </div>
        </div>

        {error && (
          <div
            role="alert"
            className="mt-4 flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-900 dark:border-red-500/30 dark:bg-red-500/15 dark:text-red-200"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600 dark:text-red-400" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSave} className="mt-5 space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="profile-name"
                className="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400"
              >
                Display Name
              </label>
              <input
                id="profile-name"
                type="text"
                maxLength={60}
                value={name}
                onChange={(e) => setName(e.target.value)}
                disabled={isSaving}
                className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-4 focus:ring-indigo-500/15 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              />
            </div>

            <div>
              <label
                htmlFor="profile-domain"
                className="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400"
              >
                Study Domain / Subject
              </label>
              <select
                id="profile-domain"
                value={selectedDomainOption}
                onChange={(e) => setSelectedDomainOption(e.target.value)}
                disabled={isSaving}
                className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-4 focus:ring-indigo-500/15 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              >
                {PRESET_DOMAINS.map((dom) => (
                  <option key={dom} value={dom}>
                    {dom}
                  </option>
                ))}
                <option value="Other / Custom">Other / Custom</option>
              </select>
            </div>
          </div>

          {selectedDomainOption === 'Other / Custom' && (
            <div>
              <label
                htmlFor="custom-domain"
                className="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400"
              >
                Custom Subject / Exam Goal
              </label>
              <input
                id="custom-domain"
                type="text"
                maxLength={80}
                value={customDomain}
                onChange={(e) => setCustomDomain(e.target.value)}
                placeholder="e.g., Astrophysics, USMLE Step 1, Financial Accounting"
                disabled={isSaving}
                className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-4 focus:ring-indigo-500/15 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              />
            </div>
          )}

          {/* Avatar Mode Tabs */}
          <div>
            <div className="inline-flex rounded-xl border border-slate-200 bg-slate-100 p-1 dark:border-slate-800 dark:bg-slate-950">
              <button
                type="button"
                onClick={() => setAvatarTab('cartoon')}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition-all cursor-pointer ${
                  avatarTab === 'cartoon'
                    ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-800 dark:text-white'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                }`}
              >
                <Sparkles className="h-3.5 w-3.5" />
                <span>Cartoon Avatars (12)</span>
              </button>
              <button
                type="button"
                onClick={() => setAvatarTab('upload')}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition-all cursor-pointer ${
                  avatarTab === 'upload'
                    ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-800 dark:text-white'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                }`}
              >
                <ImagePlus className="h-3.5 w-3.5" />
                <span>Upload Photo</span>
              </button>
            </div>

            {avatarTab === 'cartoon' ? (
              <div className="mt-3 grid grid-cols-4 gap-2.5 sm:grid-cols-6">
                {CARTOON_AVATARS.map((item) => {
                  const selected = cartoonId === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setCartoonId(item.id)}
                      title={item.name}
                      className={`group relative flex flex-col items-center gap-1 rounded-xl border p-2 transition-all duration-150 cursor-pointer ${
                        selected
                          ? 'border-indigo-600 bg-indigo-50 ring-2 ring-indigo-500/25 dark:border-indigo-400 dark:bg-indigo-500/15'
                          : 'border-slate-200 bg-white hover:border-indigo-300 dark:border-slate-800 dark:bg-slate-950 dark:hover:border-indigo-500/40'
                      }`}
                    >
                      <span
                        className={`flex h-11 w-11 items-center justify-center overflow-hidden rounded-xl bg-gradient-to-br ${item.bg} p-1`}
                      >
                        {item.renderSvg()}
                      </span>
                      <span className="w-full truncate text-center text-[10px] font-semibold text-slate-600 dark:text-slate-300">
                        {item.name}
                      </span>
                      {selected && (
                        <span className="absolute -right-1 -top-1 flex h-4 w-4 items-center justify-center rounded-full bg-indigo-600 text-white">
                          <Check className="h-2.5 w-2.5" />
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            ) : (
              <div className="mt-3">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  hidden
                  onChange={(e) => handlePhotoFile(e.target.files?.[0])}
                />
                <div
                  role="button"
                  tabIndex={0}
                  onClick={() => fileInputRef.current?.click()}
                  onDragOver={(e) => {
                    e.preventDefault();
                    setIsDragging(true);
                  }}
                  onDragLeave={() => setIsDragging(false)}
                  onDrop={(e) => {
                    e.preventDefault();
                    setIsDragging(false);
                    handlePhotoFile(e.dataTransfer?.files?.[0]);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      fileInputRef.current?.click();
                    }
                  }}
                  className={`flex flex-col items-center justify-center rounded-xl border-2 border-dashed px-4 py-7 text-center transition-colors cursor-pointer ${
                    isDragging
                      ? 'border-indigo-500 bg-indigo-50 dark:bg-indigo-500/15'
                      : 'border-slate-300 bg-slate-50 hover:border-indigo-400 dark:border-slate-700 dark:bg-slate-950'
                  }`}
                >
                  <ImagePlus className="h-7 w-7 text-indigo-600 dark:text-indigo-400" />
                  <p className="mt-2 text-xs font-bold text-slate-800 dark:text-slate-200">
                    Click or drop a photo (.jpg, .png, .webp)
                  </p>
                  <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                    Automatically cropped and resized to 256×256 JPEG in your browser
                  </p>
                </div>
              </div>
            )}
          </div>

          <div className="flex items-center justify-end gap-2.5 border-t border-slate-200 pt-4 dark:border-slate-800">
            <button
              type="button"
              onClick={onClose}
              disabled={isSaving}
              className="rounded-xl border border-slate-300 px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSaving}
              className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 px-5 py-2 text-xs font-bold text-white shadow-sm hover:from-indigo-500 hover:to-violet-500 disabled:opacity-60 cursor-pointer"
            >
              {isSaving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              <span>Save Profile</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
