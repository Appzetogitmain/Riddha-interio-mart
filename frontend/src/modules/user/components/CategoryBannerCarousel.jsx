import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { FiChevronLeft, FiChevronRight } from 'react-icons/fi';
import { trackAd } from './useSponsoredAds';

// A slide is an image URL, or { id, src, type, link, alt, sponsored }.
const normalize = (b) => (typeof b === 'string' ? { src: b } : b);

/**
 * One scrollable banner carousel for category pages: the category's own banners and any live
 * sponsored ads share the same frame. Every slide sits in one fixed 16:4 shape (a 16:4 upload fills
 * it exactly on desktop), swipes/drags/scrolls horizontally, has arrows + dots, and auto-advances.
 */
const CategoryBannerCarousel = ({ banners = [], alt = 'Category banner', autoPlay = true, children = null }) => {
  const list = banners.map(normalize).filter((b) => b && b.src);
  const ref = useRef(null);
  const pausedUntil = useRef(0);
  const seen = useRef(new Set());
  const [index, setIndex] = useState(0);

  const goTo = useCallback((i) => {
    const el = ref.current;
    if (!el) return;
    const target = (i + list.length) % list.length;
    el.scrollTo({ left: target * el.clientWidth, behavior: 'smooth' });
    setIndex(target);
  }, [list.length]);

  // Keep the dot in sync when the user scrolls/drags/swipes
  const onScroll = () => {
    const el = ref.current;
    if (!el || !el.clientWidth) return;
    const i = Math.round(el.scrollLeft / el.clientWidth);
    setIndex((prev) => (prev === i ? prev : i));
  };

  // Count one view per sponsored ad per visit, when its slide is shown
  const current = list[index];
  useEffect(() => {
    if (current?.sponsored && current.id && !seen.current.has(current.id)) {
      seen.current.add(current.id);
      trackAd(current.id, 'impression');
    }
  }, [current]);

  useEffect(() => {
    if (!autoPlay || list.length < 2) return undefined;
    const t = setInterval(() => {
      if (Date.now() < pausedUntil.current) return;
      const el = ref.current;
      if (!el) return;
      goTo(Math.round(el.scrollLeft / el.clientWidth) + 1);
    }, 5000);
    return () => clearInterval(t);
  }, [autoPlay, list.length, goTo]);

  if (!list.length) return null;
  const pause = () => { pausedUntil.current = Date.now() + 10000; };

  const renderSlide = (b, i) => {
    const media = b.type === 'video' ? (
      <video src={b.src} className="block w-full h-full object-cover" autoPlay muted loop playsInline />
    ) : (
      <img
        src={b.src}
        alt={b.alt || `${alt} ${i + 1}`}
        loading={i === 0 ? 'eager' : 'lazy'}
        className="block w-full h-full object-cover object-center select-none"
        draggable={false}
      />
    );
    const badge = b.sponsored && (
      <span className="absolute top-2 left-2 px-2 py-0.5 rounded bg-black/55 text-white text-[10px] font-bold tracking-wider uppercase pointer-events-none">
        Sponsored
      </span>
    );
    const cls = 'relative block w-full h-full';
    const onClick = () => b.sponsored && b.id && trackAd(b.id, 'click');
    if (b.link) {
      return /^https?:\/\//i.test(b.link)
        ? <a href={b.link} target="_blank" rel="noopener noreferrer sponsored" onClick={onClick} className={cls}>{media}{badge}</a>
        : <Link to={b.link} onClick={onClick} className={cls}>{media}{badge}</Link>;
    }
    return <div className={cls}>{media}{badge}</div>;
  };

  return (
    <div className="relative group/banner w-full aspect-[16/4] max-md:min-h-[130px] overflow-hidden bg-gray-100" onMouseEnter={pause} onTouchStart={pause}>
      <div
        ref={ref}
        onScroll={onScroll}
        className="absolute inset-0 flex overflow-x-auto overflow-y-hidden no-scrollbar snap-x snap-mandatory"
      >
        {list.map((b, i) => (
          <div key={`${b.id || i}-${b.src.slice(-20)}`} className="shrink-0 w-full h-full snap-center overflow-hidden">
            {renderSlide(b, i)}
          </div>
        ))}
      </div>

      {list.length > 1 && (
        <>
          <button
            type="button"
            aria-label="Previous banner"
            onClick={() => { pause(); goTo(index - 1); }}
            className="hidden md:flex absolute left-3 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-white/85 hover:bg-white text-gray-700 shadow-md items-center justify-center opacity-0 group-hover/banner:opacity-100 transition-opacity"
          >
            <FiChevronLeft size={18} />
          </button>
          <button
            type="button"
            aria-label="Next banner"
            onClick={() => { pause(); goTo(index + 1); }}
            className="hidden md:flex absolute right-3 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-white/85 hover:bg-white text-gray-700 shadow-md items-center justify-center opacity-0 group-hover/banner:opacity-100 transition-opacity"
          >
            <FiChevronRight size={18} />
          </button>
          <div className="absolute bottom-2 left-1/2 -translate-x-1/2 flex gap-1.5">
            {list.map((_, i) => (
              <button
                key={i}
                type="button"
                aria-label={`Show banner ${i + 1}`}
                onClick={() => { pause(); goTo(i); }}
                className={`h-1.5 rounded-full transition-all ${i === index ? 'w-5 bg-white' : 'w-1.5 bg-white/60'}`}
              />
            ))}
          </div>
        </>
      )}
      {/* Overlay content (e.g. category name) can be a function of the visible slide; hidden on sponsored ads */}
      {typeof children === 'function' ? children(current) : children}
    </div>
  );
};

export default CategoryBannerCarousel;
