import React, { useState, useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { FiArrowLeft, FiArrowRight, FiShield, FiAward, FiLayers, FiHeadphones } from 'react-icons/fi';
import api from '../../../shared/utils/api';
import ProductImage from '../../../shared/components/ProductImage';
import useDragScroll from '../../../shared/hooks/useDragScroll';

const TopBrands = ({ title }) => {
  const [brands, setBrands] = useState([]);
  const [loading, setLoading] = useState(true);
  const scrollRef = useRef(null);
  useDragScroll(scrollRef, [brands.length]);

  useEffect(() => {
    const fetchBrands = async () => {
      try {
        const { data } = await api.get('/brands');
        if (data.data && data.data.length > 0) {
          setBrands(data.data);
        }
      } catch (err) {
        console.error('Failed to fetch brands for homepage:', err);
      } finally {
        setLoading(false);
      }
    };
    fetchBrands();
  }, []);

  // Auto-slide the brands carousel
  useEffect(() => {
    if (brands.length <= 4) return;
    const timer = setInterval(() => {
      const el = scrollRef.current;
      if (!el) return;
      const card = el.querySelector('[data-brand-card]');
      const gap = parseFloat(window.getComputedStyle(el).columnGap) || 12;
      const amount = card ? card.offsetWidth + gap : el.clientWidth * 0.5;
      const atEnd = el.scrollLeft + el.clientWidth >= el.scrollWidth - 4;
      if (atEnd) {
        el.scrollTo({ left: 0, behavior: 'smooth' });
      } else {
        el.scrollBy({ left: amount, behavior: 'smooth' });
      }
    }, 3500);
    return () => clearInterval(timer);
  }, [brands.length]);

  if (!loading && brands.length === 0) return null;

  const scrollByDir = (dir) => {
    const el = scrollRef.current;
    if (el) el.scrollBy({ left: dir * Math.max(el.clientWidth * 0.8, 240), behavior: 'smooth' });
  };

  const TRUST_POINTS = [
    { icon: FiShield, label: 'Genuine & Certified Brands' },
    { icon: FiAward, label: 'Premium Quality' },
    { icon: FiLayers, label: 'Wide Range of Solutions' },
    { icon: FiHeadphones, label: 'Expert Guidance' },
  ];

  return (
    <section
      className="w-full py-8 md:py-12 border-y my-0"
      style={{
        background: 'linear-gradient(180deg, #E1F5F0 0%, #EEF9F6 50%, #DDF1EC 100%)',
        borderColor: '#BDE5DC',
      }}
    >
      <div className="max-w-[1700px] mx-auto px-4 sm:px-6 lg:px-12">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 mb-4 md:mb-5">
          <div className="min-w-0">
            <div className="flex items-center gap-2.5 mb-1.5">
              <span className="h-0.5 w-8 md:w-10 rounded-full bg-[#0F766E]" />
              <span className="text-[10px] md:text-xs font-semibold uppercase tracking-[0.14em] text-[#0F766E]">
                Our partner brands
              </span>
              <span className="hidden sm:block h-0.5 w-8 md:w-10 rounded-full bg-[#0F766E]/25" />
            </div>
            <h2 className="text-2xl md:text-3xl font-display font-semibold text-gray-900 tracking-tight leading-tight">
              {title || (<>Trusted global <span className="text-[#0F766E]">brands</span></>)}
            </h2>
            <p className="text-xs md:text-sm text-gray-600 mt-1.5 max-w-2xl leading-relaxed">
              World-class materials, innovative fittings, and reliable solutions for modern spaces.
            </p>
          </div>

          <div className="shrink-0 flex items-center gap-2 md:gap-3">
            <Link to="/brands" className="hidden sm:inline text-xs md:text-sm font-semibold text-[#0F766E] hover:underline mr-1">
              View all
            </Link>
            <button
              type="button"
              onClick={() => scrollByDir(-1)}
              aria-label="Previous brands"
              className="w-9 h-9 md:w-11 md:h-11 rounded-full bg-white text-slate-700 border border-white shadow-md flex items-center justify-center hover:bg-slate-50 transition-all active:scale-95"
            >
              <FiArrowLeft size={18} />
            </button>
            <button
              type="button"
              onClick={() => scrollByDir(1)}
              aria-label="Next brands"
              className="w-9 h-9 md:w-11 md:h-11 rounded-full bg-[#0F766E] text-white shadow-md flex items-center justify-center hover:bg-[#0B5F58] transition-all active:scale-95"
            >
              <FiArrowRight size={18} />
            </button>
          </div>
        </div>

        {/* Trust points */}
        <div className="flex flex-wrap gap-2 md:gap-3 mb-5 md:mb-6">
          {TRUST_POINTS.map(({ icon: Icon, label }) => (
            <span key={label} className="inline-flex items-center gap-2 rounded-full bg-white/70 border border-white px-3 py-1.5 text-[11px] md:text-sm text-slate-700 shadow-xs">
              <Icon size={15} className="text-[#0F766E] shrink-0" />
              {label}
            </span>
          ))}
        </div>

        {/* Brand cards */}
        <div
          ref={scrollRef}
          className="flex gap-3 md:gap-4 lg:gap-5 overflow-x-auto no-scrollbar scroll-smooth snap-x snap-mandatory pb-3 pt-1"
        >
          {brands.slice(0, 12).map((brand) => (
            <Link
              key={brand._id}
              data-brand-card
              to={`/brand/${brand.slug || brand.name.toLowerCase().replace(/\s+/g, '-')}`}
              className="group/brand shrink-0 snap-start basis-[calc((100%-12px)/2)] sm:basis-[calc(50%-8px)] lg:basis-[calc(33.333%-14px)] xl:basis-[calc(25%-15px)] rounded-2xl sm:rounded-3xl bg-white p-1.5 sm:p-2.5 flex flex-col shadow-[0_8px_24px_rgba(15,118,110,0.08)] border border-white transition-all duration-300 hover:-translate-y-1 hover:shadow-[0_18px_40px_rgba(15,118,110,0.16)]"
            >
              <div className="relative aspect-[16/10] w-full overflow-hidden rounded-xl sm:rounded-2xl bg-slate-100">
                <ProductImage
                  src={brand.logo}
                  alt={brand.name}
                  className="h-full w-full object-cover transition-transform duration-500 group-hover/brand:scale-105"
                />
                <span className="absolute top-2 left-2 sm:top-3 sm:left-3 max-w-[85%] truncate rounded-full bg-black/45 backdrop-blur-sm px-2 py-0.5 sm:px-3 sm:py-1 text-[8px] sm:text-[10px] md:text-[11px] font-semibold uppercase tracking-wide text-white">
                  {brand.categories?.[0]?.name || 'Brand'}
                </span>
              </div>

              <div className="flex items-center gap-2 sm:gap-3 px-1 sm:px-2 pt-2 sm:pt-3 pb-1 sm:pb-1.5">
                <span className="self-stretch w-0.5 rounded-full bg-[#0F766E]" />
                <div className="min-w-0 flex-1">
                  <p className="text-sm sm:text-lg md:text-xl font-display font-semibold text-slate-900 leading-tight line-clamp-1">{brand.name}</p>
                  <p className="text-[10px] sm:text-xs md:text-sm text-slate-500 line-clamp-1 mt-0.5">{brand.offer || 'Premium collection'}</p>
                </div>
                <span className="shrink-0 w-7 h-7 sm:w-9 sm:h-9 md:w-10 md:h-10 rounded-full bg-[#DDF3EE] text-[#0F766E] flex items-center justify-center transition-colors group-hover/brand:bg-[#0F766E] group-hover/brand:text-white">
                  <FiArrowRight className="w-3.5 h-3.5 sm:w-[18px] sm:h-[18px]" />
                </span>
              </div>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
};

export default TopBrands;
