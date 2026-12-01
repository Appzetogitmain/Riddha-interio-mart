import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { FiChevronLeft, FiChevronRight } from 'react-icons/fi';
import api from '../../../shared/utils/api';
import ProductImage from '../../../shared/components/ProductImage';
import useDragScroll from '../../../shared/hooks/useDragScroll';

const BrandScroll = ({ title }) => {
  const [brands, setBrands] = useState([]);
  const [loading, setLoading] = useState(true);
  const [canLeft, setCanLeft] = useState(false);
  const [canRight, setCanRight] = useState(false);
  const scrollRef = useRef(null);

  useDragScroll(scrollRef, [brands.length]);

  useEffect(() => {
    const fetchBrands = async () => {
      try {
        const { data } = await api.get('/brands');
        setBrands(data.data || []);
      } catch (err) {
        console.error('Failed to fetch brands for scroll:', err);
      } finally {
        setLoading(false);
      }
    };
    fetchBrands();
  }, []);

  const update = useCallback(() => {
    const el = scrollRef.current;
    if (!el) return;
    setCanLeft(el.scrollLeft > 4);
    setCanRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 4);
  }, []);

  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return undefined;
    update();
    el.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update);
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(update) : null;
    if (ro) ro.observe(el);
    return () => {
      el.removeEventListener('scroll', update);
      window.removeEventListener('resize', update);
      if (ro) ro.disconnect();
    };
  }, [update, brands.length]);

  const scrollByDir = (dir) => {
    const el = scrollRef.current;
    if (el) el.scrollBy({ left: dir * Math.max(el.clientWidth * 0.7, 220), behavior: 'smooth' });
  };

  if (!loading && brands.length === 0) return null;

  const arrow =
    'hidden sm:flex w-8 h-8 rounded-full border border-slate-200 bg-white text-slate-600 hover:bg-[#189D91] hover:border-[#189D91] hover:text-white items-center justify-center shadow-xs transition-all active:scale-95 disabled:opacity-40 disabled:pointer-events-none';

  return (
    <section className="bg-white py-6 md:py-10">
      <div className="max-w-[1700px] mx-auto px-4 sm:px-6 lg:px-12">
        <div className="flex items-center justify-between mb-4 md:mb-6">
          <h2 className="text-xl md:text-2xl font-black text-gray-900 tracking-tight leading-tight">
            {title || 'Brands In Focus'}
          </h2>
          <div className="flex items-center gap-1.5">
            <button type="button" aria-label="Previous brands" disabled={!canLeft} onClick={() => scrollByDir(-1)} className={arrow}>
              <FiChevronLeft size={16} />
            </button>
            <button type="button" aria-label="Next brands" disabled={!canRight} onClick={() => scrollByDir(1)} className={arrow}>
              <FiChevronRight size={16} />
            </button>
          </div>
        </div>

        <div
          ref={scrollRef}
          className="flex gap-3 md:gap-4 lg:gap-5 overflow-x-auto no-scrollbar scroll-smooth pb-2"
        >
          {brands.map((brand, index) => (
            <Link
              key={brand._id || index}
              to={`/brand/${brand.slug || brand.name.toLowerCase().replace(/\s+/g, '-')}`}
              className="group/brand shrink-0 w-36 sm:w-44 md:w-56 rounded-2xl border border-slate-200/80 bg-white p-2 flex flex-col text-center shadow-xs transition-all duration-300 hover:-translate-y-1 hover:shadow-[0_18px_40px_rgba(24,157,145,0.12)] hover:border-[#189D91]/30"
            >
              <div className="aspect-[4/3] w-full overflow-hidden rounded-xl bg-slate-100">
                <ProductImage
                  src={brand.logo}
                  alt={brand.name}
                  className="h-full w-full object-cover transition-transform duration-500 group-hover/brand:scale-105"
                />
              </div>
              <div className="px-1 pt-3 pb-2 space-y-1">
                <p className="text-[8px] md:text-[9px] font-semibold uppercase tracking-[0.2em] text-slate-400">Brand</p>
                <p className="text-[12px] md:text-sm font-semibold text-slate-900 line-clamp-1">{brand.name}</p>
                <p className="text-[9px] md:text-[11px] font-medium text-[#3A93AB]/90 line-clamp-1">
                  {brand.offer || 'Premium collection'}
                </p>
              </div>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
};

export default BrandScroll;
