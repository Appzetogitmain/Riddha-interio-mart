import React, { useState, useEffect, useRef } from 'react';
import { FiChevronDown, FiCheck } from 'react-icons/fi';

const DEFAULT_OPTIONS = [
  { value: 'featured', label: 'Featured Recommendations' },
  { value: 'price-low', label: 'Price: Low to High' },
  { value: 'price-high', label: 'Price: High to Low' },
];

/**
 * Viewport-safe right-aligned sort dropdown that avoids native <select> popup overflow on mobile.
 */
const SortDropdown = ({ value, onChange, options = DEFAULT_OPTIONS, className = '' }) => {
  const [open, setOpen] = useState(false);
  const containerRef = useRef(null);

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') setOpen(false);
    };
    const handlePointerDown = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('touchstart', handlePointerDown);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('touchstart', handlePointerDown);
    };
  }, [open]);

  const activeOption = options.find((opt) => opt.value === value) || options[0];

  return (
    <div ref={containerRef} className={`relative min-w-0 ${className}`}>
      <button
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen((prev) => !prev)}
        className={`w-full md:w-64 flex items-center justify-between gap-2 px-3.5 sm:px-5 py-3 sm:py-3.5 bg-white border rounded-2xl text-xs sm:text-sm font-semibold text-deep-espresso transition-all cursor-pointer ${
          open
            ? 'border-[#189D91] ring-4 ring-[#189D91]/10'
            : 'border-soft-oatmeal hover:border-[#189D91]/50'
        }`}
      >
        <span className="truncate">{activeOption?.label}</span>
        <FiChevronDown
          className={`shrink-0 text-gray-400 transition-transform duration-200 ${open ? 'rotate-180 text-[#189D91]' : ''}`}
          size={16}
        />
      </button>

      {open && (
        <div
          role="listbox"
          className="absolute right-0 top-full mt-2 w-60 max-w-[calc(100vw-2rem)] sm:w-full bg-white rounded-2xl border border-gray-200/90 shadow-xl z-40 py-1.5 overflow-hidden"
        >
          {options.map((opt) => {
            const isSelected = opt.value === value;
            return (
              <button
                key={opt.value}
                type="button"
                role="option"
                aria-selected={isSelected}
                onClick={() => {
                  onChange(opt.value);
                  setOpen(false);
                }}
                className={`w-full flex items-center justify-between gap-2 px-4 py-2.5 text-left text-xs sm:text-sm transition-colors ${
                  isSelected
                    ? 'bg-[#189D91]/10 text-[#189D91] font-bold'
                    : 'text-slate-700 font-medium hover:bg-gray-50'
                }`}
              >
                <span className="truncate">{opt.label}</span>
                {isSelected && <FiCheck size={15} className="shrink-0 text-[#189D91]" />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default SortDropdown;
