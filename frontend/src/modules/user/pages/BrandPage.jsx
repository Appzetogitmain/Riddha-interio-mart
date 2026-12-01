import React, { useEffect, useMemo, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { LuChevronRight } from 'react-icons/lu';
import { FiSearch, FiX } from 'react-icons/fi';
import { brandData as staticBrandData } from '../data/brandData';
import api from '../../../shared/utils/api';
import ProductCard from '../components/ProductCard';
import ProductImage from '../../../shared/components/ProductImage';

const brandSlug = (b) => b?.slug || String(b?.name || '').toLowerCase().replace(/\s+/g, '-');
const matchesBrand = (b, key) =>
  (b.slug && b.slug.toLowerCase() === key) || (b.name && b.name.toLowerCase() === key);

const BrandPage = () => {
  const { brandName } = useParams();
  const [brand, setBrand] = useState(null);
  const [allBrands, setAllBrands] = useState([]);
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadingProducts, setLoadingProducts] = useState(false);
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [search, setSearch] = useState('');

  useEffect(() => {
    const key = brandName?.toLowerCase();
    let cancelled = false;

    const load = async () => {
      setLoading(true);
      setCategoryFilter('all');
      setSearch('');
      let found = null;
      let list = [];

      try {
        const { data } = await api.get('/brands');
        list = data.data || [];
        found = list.find((b) => matchesBrand(b, key)) || null;
      } catch (err) {
        console.error('Failed to fetch brands from API:', err);
      }

      if (!found) {
        try {
          const saved = JSON.parse(localStorage.getItem('admin_brands') || '[]');
          found = saved.find((b) => matchesBrand(b, key)) || null;
        } catch { /* ignore bad local data */ }
      }
      if (!found) found = staticBrandData[key] || null;

      if (cancelled) return;
      setAllBrands(list.filter((b) => b.isActive !== false));
      setBrand(found);
      setLoading(false);
      setProducts([]);
      window.scrollTo(0, 0);

      if (found?._id) {
        try {
          setLoadingProducts(true);
          const { data } = await api.get(`/products?brand=${found._id}&limit=100`);
          if (!cancelled) setProducts(data.data || []);
        } catch (err) {
          console.error('Failed to fetch brand products:', err);
        } finally {
          if (!cancelled) setLoadingProducts(false);
        }
      }
    };

    load();
    return () => { cancelled = true; };
  }, [brandName]);

  // Category chips: categories that actually have products from this brand
  const categoryChips = useMemo(() => {
    const counts = new Map();
    products.forEach((p) => {
      const name = typeof p.category === 'string' ? p.category : p.category?.name;
      if (name) counts.set(name, (counts.get(name) || 0) + 1);
    });
    return Array.from(counts.entries()).sort((a, b) => a[0].localeCompare(b[0]));
  }, [products]);

  const visibleProducts = useMemo(
    () => {
      const q = search.trim().toLowerCase();
      return products.filter((p) => {
        const cat = typeof p.category === 'string' ? p.category : p.category?.name;
        if (categoryFilter !== 'all' && cat !== categoryFilter) return false;
        if (q && !`${p.name || ''} ${cat || ''}`.toLowerCase().includes(q)) return false;
        return true;
      });
    },
    [products, categoryFilter, search]
  );

  if (loading) return <div className="min-h-screen bg-[#F5F7F8]" />;

  if (!brand) {
    return (
      <div className="min-h-[60vh] flex flex-col items-center justify-center p-8 text-center bg-white">
        <h1 className="text-3xl font-bold text-deep-espresso">Brand not found</h1>
        <p className="text-warm-sand mt-2">We are currently updating our brand directories.</p>
        <Link to="/brands" className="mt-8 bg-[#189D91] text-white px-10 py-3.5 rounded-full font-semibold text-sm shadow-xl shadow-[#189D91]/20 hover:scale-105 transition-all">All brands</Link>
      </div>
    );
  }

  const currentKey = brandSlug(brand).toLowerCase();

  return (
    <div className="bg-[#F5F7F8] min-h-screen pb-14">
      <div className="max-w-[1700px] mx-auto px-4 sm:px-6 lg:px-8 2xl:px-12 pt-4 md:pt-6">
        {/* Breadcrumb */}
        <nav className="flex items-center gap-1.5 text-[11px] md:text-xs text-gray-400 font-medium mb-3">
          <Link to="/" className="hover:text-[#189D91]">Home</Link>
          <LuChevronRight size={12} />
          <Link to="/brands" className="hover:text-[#189D91]">Brands</Link>
          <LuChevronRight size={12} />
          <span className="text-gray-700">{brand.name}</span>
        </nav>

        {/* Brand intro */}
        <section className="bg-white rounded-2xl md:rounded-3xl border border-gray-100 shadow-xs p-4 md:p-6 flex items-center gap-4 md:gap-6">
          <div className="shrink-0 w-16 h-16 md:w-24 md:h-24 rounded-2xl border border-gray-100 bg-white overflow-hidden flex items-center justify-center p-2">
            <ProductImage src={brand.logo} alt={brand.name} className="max-w-full max-h-full object-contain" />
          </div>
          <div className="min-w-0 flex-1">
            <h1 className="text-xl md:text-3xl font-display font-semibold text-gray-900 tracking-tight leading-tight">
              {brand.name}
            </h1>
            {brand.offer && (
              <p className="text-xs md:text-sm font-medium text-[#189D91] mt-0.5">{brand.offer}</p>
            )}
            <p className="text-xs md:text-sm text-gray-500 mt-1.5 max-w-3xl leading-relaxed line-clamp-3 md:line-clamp-none">
              {brand.description?.trim() || `Shop genuine ${brand.name} products at wholesale prices, delivered fast from our warehouse with guaranteed quality.`}
            </p>
          </div>
          <div className="hidden sm:flex flex-col items-center shrink-0 px-4 md:px-6 border-l border-gray-100">
            <span className="text-2xl md:text-3xl font-bold text-gray-900">{loadingProducts ? '–' : products.length}</span>
            <span className="text-[11px] md:text-xs text-gray-500">{products.length === 1 ? 'Product' : 'Products'}</span>
          </div>
        </section>

        <div className="mt-4 md:mt-6 flex flex-col lg:flex-row gap-4 lg:gap-8 items-start">
          {/* Other brands sidebar (horizontal strip on mobile) */}
          {allBrands.length > 0 && (
            <aside className="w-full lg:w-24 shrink-0 lg:sticky lg:top-24 order-1">
              <p className="hidden lg:block text-[11px] font-semibold uppercase tracking-wider text-gray-400 mb-3 px-1">Brands</p>
              <div className="flex flex-row lg:flex-col overflow-x-auto lg:overflow-x-hidden lg:overflow-y-auto custom-scrollbar lg:max-h-[calc(100vh-170px)] gap-2.5 lg:gap-3 pb-2 lg:pb-4 lg:pr-1">
                {allBrands.map((b) => {
                  const active = brandSlug(b).toLowerCase() === currentKey;
                  return (
                    <Link
                      key={b._id}
                      to={`/brand/${brandSlug(b)}`}
                      className="group shrink-0 w-16 lg:w-full flex flex-col items-center gap-1 text-center"
                    >
                      <div className={`w-full aspect-square rounded-xl bg-white overflow-hidden flex items-center justify-center p-1.5 border-2 transition-all ${active ? 'border-[#189D91] shadow-md' : 'border-gray-200 group-hover:border-[#189D91]/50'}`}>
                        <ProductImage src={b.logo} alt={b.name} className="max-w-full max-h-full object-contain" />
                      </div>
                      <span className={`text-[9px] lg:text-[10px] font-semibold uppercase tracking-wide leading-tight line-clamp-2 ${active ? 'text-[#189D91]' : 'text-gray-500 group-hover:text-gray-800'}`}>
                        {b.name}
                      </span>
                    </Link>
                  );
                })}
              </div>
            </aside>
          )}

          {/* Products */}
          <main className="flex-1 min-w-0 w-full order-2">
            <div className="relative mb-3">
              <FiSearch className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" size={16} />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={`Search ${brand.name} products`}
                className="w-full bg-white border border-gray-200 rounded-xl pl-10 pr-10 py-2.5 text-sm outline-none focus:border-[#189D91] focus:ring-2 focus:ring-[#189D91]/15 transition-all"
              />
              {search && (
                <button type="button" onClick={() => setSearch('')} aria-label="Clear search" className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-700">
                  <FiX size={16} />
                </button>
              )}
            </div>

            {categoryChips.length > 1 && (
              <div className="flex gap-2 overflow-x-auto no-scrollbar pb-3 mb-1">
                {[['all', products.length], ...categoryChips].map(([name, count]) => {
                  const active = categoryFilter === name;
                  return (
                    <button
                      key={name}
                      type="button"
                      onClick={() => setCategoryFilter(name)}
                      className={`shrink-0 px-4 py-1.5 rounded-full text-xs md:text-sm font-medium border transition-all ${active ? 'bg-[#189D91] text-white border-[#189D91]' : 'bg-white text-gray-600 border-gray-200 hover:border-[#189D91]/50'}`}
                    >
                      {name === 'all' ? 'All' : name} <span className={active ? 'text-white/80' : 'text-gray-400'}>({count})</span>
                    </button>
                  );
                })}
              </div>
            )}

            {loadingProducts ? (
              <div className="flex items-center justify-center py-20">
                <div className="h-10 w-10 border-4 border-[#189D91]/20 border-t-[#189D91] rounded-full animate-spin" />
              </div>
            ) : visibleProducts.length > 0 ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4 gap-4 md:gap-5">
                {visibleProducts.map((product, index) => (
                  <ProductCard key={product._id} product={product} index={index} />
                ))}
              </div>
            ) : (
              <div className="py-16 text-center bg-white rounded-3xl border border-gray-100">
                <p className="text-gray-500 font-medium">{search || categoryFilter !== 'all' ? 'No products match your search.' : 'No products found for this brand yet.'}</p>
              </div>
            )}
          </main>
        </div>
      </div>
    </div>
  );
};

export default BrandPage;
