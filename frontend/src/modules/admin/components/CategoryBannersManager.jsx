import React, { useRef } from 'react';
import { FiUploadCloud, FiX, FiPlus } from 'react-icons/fi';

const MAX_BYTES = 5 * 1024 * 1024;

/**
 * Manage several page banners for a category.
 * `banners` is a list of image URLs or freshly picked data URLs (uploaded when the form is saved).
 */
const CategoryBannersManager = ({ banners = [], onChange, onError }) => {
  const inputRef = useRef(null);

  const handleFiles = (e) => {
    const files = Array.from(e.target.files || []);
    e.target.value = '';
    if (!files.length) return;
    const tooBig = files.find((f) => f.size > MAX_BYTES);
    if (tooBig) {
      onError?.(`"${tooBig.name}" is too large (max 5MB).`);
      return;
    }
    onError?.('');
    Promise.all(
      files.map(
        (file) =>
          new Promise((resolve) => {
            const reader = new FileReader();
            reader.onloadend = () => resolve(reader.result);
            reader.readAsDataURL(file);
          })
      )
    ).then((urls) => onChange([...banners, ...urls]));
  };

  const remove = (index) => onChange(banners.filter((_, i) => i !== index));
  const move = (index, dir) => {
    const next = [...banners];
    const j = index + dir;
    if (j < 0 || j >= next.length) return;
    [next[index], next[j]] = [next[j], next[index]];
    onChange(next);
  };

  return (
    <div className="space-y-4 pt-2 border-t border-soft-oatmeal">
      <h3 className="text-base font-black text-deep-espresso pt-4 uppercase tracking-[0.1em]">
        Page banners (optional)
      </h3>
      <input type="file" ref={inputRef} onChange={handleFiles} accept="image/*" multiple className="hidden" />

      {banners.length > 0 && (
        <div className="space-y-3">
          {banners.map((url, i) => (
            <div key={`${i}-${url.slice(-24)}`} className="relative group rounded-2xl overflow-hidden border border-soft-oatmeal bg-soft-oatmeal/10">
              <div className="aspect-[16/3]">
                <img src={url} alt={`Banner ${i + 1}`} className="w-full h-full object-cover" />
              </div>
              <span className="absolute top-2 left-2 text-[10px] font-black bg-white/90 text-deep-espresso rounded-full px-2.5 py-1">
                {i + 1} / {banners.length}
              </span>
              <div className="absolute top-2 right-2 flex gap-1.5">
                {i > 0 && (
                  <button type="button" onClick={() => move(i, -1)} className="px-2 h-7 rounded-full bg-white/90 text-[10px] font-bold text-deep-espresso hover:bg-white">↑</button>
                )}
                {i < banners.length - 1 && (
                  <button type="button" onClick={() => move(i, 1)} className="px-2 h-7 rounded-full bg-white/90 text-[10px] font-bold text-deep-espresso hover:bg-white">↓</button>
                )}
                <button type="button" onClick={() => remove(i)} aria-label="Remove banner" className="w-7 h-7 rounded-full bg-red-500 text-white flex items-center justify-center hover:bg-red-600">
                  <FiX size={14} />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      <button
        type="button"
        onClick={() => inputRef.current?.click()}
        className="w-full flex items-center justify-center gap-2 py-4 rounded-2xl border-2 border-dashed border-soft-oatmeal text-warm-sand hover:border-warm-sand/50 hover:bg-soft-oatmeal/10 transition-all text-[10px] font-black uppercase tracking-[0.2em]"
      >
        {banners.length ? <FiPlus size={16} /> : <FiUploadCloud size={18} />}
        {banners.length ? 'Add more banners' : 'Upload banners'}
      </button>

      <p className="px-4 py-3 bg-soft-oatmeal/10 rounded-xl text-[10px] font-medium text-warm-sand border border-soft-oatmeal/50 leading-relaxed">
        Shown at the top of the category pages as a scrollable carousel, in the order listed. Add as many as you like.
        Use a 16:3 banner (e.g. 1920&times;360) so it fits the frame exactly; keep text and the main subject in the middle band, because other ratios are cropped to fit. JPG, PNG, WEBP, max 5MB each.
        If none are uploaded, the Category Image above is used instead.
      </p>
    </div>
  );
};

export default CategoryBannersManager;
