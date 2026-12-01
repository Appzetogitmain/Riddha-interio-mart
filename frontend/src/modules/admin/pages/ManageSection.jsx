import React, { useEffect, useMemo, useRef, useState } from 'react';
import PageLinkSelect from '../components/PageLinkSelect';
import { sentenceCase } from '../../../shared/utils/textFormat';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { motion as Motion, AnimatePresence } from 'framer-motion';
import PageWrapper from '../components/PageWrapper';
import api from '../../../shared/utils/api';
import { uploadImage } from '../../../shared/utils/upload';
import {
  LuBox,
  LuCheck,
  LuChevronLeft,
  LuChevronRight,
  LuEye,
  LuImage,
  LuImagePlus,
  LuImages,
  LuLayoutGrid,
  LuLoader,
  LuPencil,
  LuRotateCcw,
  LuSave,
  LuSearch,
  LuTrash2,
  LuX,
} from 'react-icons/lu';

const DISPLAY_TYPES = [
  {
    value: 'product',
    label: 'Product',
    description: 'Curate products from one or more categories.',
    icon: LuBox,
  },
  {
    value: 'category',
    label: 'Category',
    description: 'Feature categories in a structured collection grid.',
    icon: LuLayoutGrid,
  },
  {
    value: 'banner',
    label: 'Banner',
    description: 'Show multiple banners in a polished carousel.',
    icon: LuImages,
  },
];

const createEmptySection = () => ({
  title: '',
  subtitle: '',
  displayType: 'product',
  displayOrder: '0',
  isActive: true,
  categoryIds: [],
  productIds: [],
  bannerIds: [],
  bannerItems: [],
});

const createEmptyBannerItem = () => ({
  title: '',
  subtitle: '',
  image: '',
  ctaText: 'Shop Now',
  ctaLink: '',
  alt: '',
});

const getId = (item) => item?._id || item?.id || item;

const normalizeText = (value) => String(value || '').trim().toLowerCase();

// Product.brand can come back as a string or as a populated { name } object
const getBrandName = (product) =>
  typeof product?.brand === 'string' ? product.brand : product?.brand?.name || '';

const toIdArray = (items = []) =>
  Array.isArray(items)
    ? items
        .map((item) => getId(item))
        .filter(Boolean)
    : [];

const normalizeList = (data) => (Array.isArray(data) ? data : []);

const mapBannerItemToForm = (banner) => ({
  title: banner?.title || '',
  subtitle: banner?.subtitle || '',
  image: banner?.image || banner?.bgImage?.src || banner?.bannerImage || '',
  ctaText: banner?.ctaText || 'Shop Now',
  ctaLink: banner?.ctaLink || '',
  alt: banner?.alt || banner?.bgImage?.alt || banner?.title || '',
});

const getProductImage = (product) =>
  product?.image ||
  product?.images?.[0] ||
  'https://images.unsplash.com/photo-1513519245088-0e12902e35ca?w=800&q=80';

const getBannerImage = (banner) =>
  banner?.image ||
  banner?.bgImage?.src ||
  'https://images.unsplash.com/photo-1616486338812-3dadae4b4ace?w=1200&q=80';

const getCategoryImage = (category) =>
  category?.image || 'https://images.unsplash.com/photo-1484154218962-a197022b5858?w=900&q=80';

const getBannerItemKey = (banner, index) => {
  if (!banner) return `banner-${index}`;

  const source = [
    banner._id,
    banner.id,
    banner.title,
    banner.ctaText,
    banner.image,
  ]
    .map((value) => String(value || '').trim())
    .filter(Boolean)
    .join('-');

  return source || `banner-${index}`;
};

const SelectionTile = ({ title, subtitle, image, selected, onClick, badge }) => (
  <button
    type="button"
    onClick={onClick}
    className={`group relative overflow-hidden rounded-2xl border text-left transition-all duration-300 bg-white ${
      selected
        ? 'border-[var(--color-header-red)] shadow-lg shadow-[var(--color-header-red)]/10 ring-2 ring-[var(--color-header-red)]/10'
        : 'border-soft-oatmeal hover:border-warm-sand/40 hover:shadow-md'
    }`}
  >
    <div className="relative aspect-[4/3] bg-soft-oatmeal/10">
      {image ? (
        <img
          src={image}
          alt={title}
          className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
        />
      ) : (
        <div className="h-full w-full flex items-center justify-center text-warm-sand">
          No image
        </div>
      )}

      <div className="absolute inset-0 bg-gradient-to-t from-deep-espresso/40 via-transparent to-transparent" />

      {selected && (
        <div className="absolute top-3 right-3 h-8 w-8 rounded-full bg-[var(--color-header-red)] text-white flex items-center justify-center shadow-lg">
          <LuCheck size={16} />
        </div>
      )}

      {badge && (
        <div className="absolute top-3 left-3 px-2.5 py-1 rounded-full bg-white/90 backdrop-blur text-[10px] font-black uppercase tracking-widest text-deep-espresso">
          {badge}
        </div>
      )}
    </div>

    <div className="p-4 space-y-1.5">
      <h4 className="font-bold text-deep-espresso line-clamp-1">{title}</h4>
      <p className="text-xs text-warm-sand line-clamp-2 min-h-8">{subtitle}</p>
    </div>
  </button>
);

// Two-step picker for product sections: 1) categories (become the storefront tabs), 2) products
const ProductSelector = ({
  allCategories,
  selectedCategoryIds,
  onToggleCategory,
  products,
  selectedProductIds,
  onChangeProducts,
  countByCategory,
}) => {
  const [catSearch, setCatSearch] = useState('');
  const [search, setSearch] = useState('');
  const [tab, setTab] = useState('all');

  const selectedCats = allCategories.filter((c) => selectedCategoryIds.includes(getId(c)));
  const selectedCatNames = selectedCats.map((c) => normalizeText(c.name));
  const pool = products.filter((p) => selectedCatNames.includes(normalizeText(p.category)));
  const activeTab = tab === 'all' || selectedCatNames.includes(tab) ? tab : 'all';

  const q = search.trim().toLowerCase();
  const shown = pool.filter(
    (p) =>
      (activeTab === 'all' || normalizeText(p.category) === activeTab) &&
      (!q || `${p.name} ${getBrandName(p)} ${p.sku || ''}`.toLowerCase().includes(q))
  );

  const selectedSet = new Set(selectedProductIds.map(String));
  const allShownSelected = shown.length > 0 && shown.every((p) => selectedSet.has(String(getId(p))));
  const selectedProducts = pool.filter((p) => selectedSet.has(String(getId(p))));

  const toggleOne = (id) => {
    const key = String(id);
    onChangeProducts(
      selectedSet.has(key) ? selectedProductIds.filter((x) => String(x) !== key) : [...selectedProductIds, key]
    );
  };
  const toggleShown = () => {
    const shownIds = shown.map((p) => String(getId(p)));
    if (allShownSelected) {
      const drop = new Set(shownIds);
      onChangeProducts(selectedProductIds.filter((x) => !drop.has(String(x))));
    } else {
      onChangeProducts(Array.from(new Set([...selectedProductIds.map(String), ...shownIds])));
    }
  };

  const cq = catSearch.trim().toLowerCase();
  const visibleCats = allCategories.filter((c) => !cq || c.name.toLowerCase().includes(cq));

  return (
    <div className="space-y-8 bg-white p-6 md:p-8 rounded-[2rem] border border-soft-oatmeal shadow-sm">
      {/* Step 1 */}
      <div className="space-y-4">
        <div className="flex items-start gap-3">
          <span className="h-7 w-7 shrink-0 rounded-full bg-deep-espresso text-white text-xs font-bold flex items-center justify-center">1</span>
          <div className="flex-1">
            <h3 className="text-base font-bold text-deep-espresso">Choose categories</h3>
            <p className="text-sm text-deep-espresso/60">
              Each selected category becomes a tab on the home page. {selectedCats.length} selected.
            </p>
          </div>
          <div className="relative hidden sm:block w-56">
            <LuSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-warm-sand" size={14} />
            <input
              type="text"
              value={catSearch}
              onChange={(e) => setCatSearch(e.target.value)}
              placeholder="Find a category"
              className="w-full bg-soft-oatmeal/20 border border-soft-oatmeal rounded-xl pl-9 pr-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-warm-sand"
            />
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          {visibleCats.map((category) => {
            const id = getId(category);
            const on = selectedCategoryIds.includes(id);
            return (
              <button
                key={id}
                type="button"
                onClick={() => onToggleCategory(id)}
                className={`inline-flex items-center gap-2 rounded-full border px-4 py-2 text-sm font-semibold transition-all cursor-pointer ${
                  on
                    ? 'bg-deep-espresso text-white border-deep-espresso'
                    : 'bg-white text-deep-espresso border-soft-oatmeal hover:border-warm-sand'
                }`}
              >
                {on && <LuCheck size={14} />}
                {category.name}
                <span className={`text-xs ${on ? 'text-white/70' : 'text-deep-espresso/40'}`}>
                  {countByCategory.get(normalizeText(category.name)) ?? 0}
                </span>
              </button>
            );
          })}
          {visibleCats.length === 0 && <p className="text-sm text-deep-espresso/50">No category matches.</p>}
        </div>
      </div>

      {/* Step 2 */}
      <div className="space-y-4 border-t border-soft-oatmeal/50 pt-6">
        <div className="flex items-start gap-3">
          <span className="h-7 w-7 shrink-0 rounded-full bg-deep-espresso text-white text-xs font-bold flex items-center justify-center">2</span>
          <div className="flex-1">
            <h3 className="text-base font-bold text-deep-espresso">Choose products</h3>
            <p className="text-sm text-deep-espresso/60">
              Search by name, brand or SKU, or add a whole category at once. {selectedProducts.length} selected.
            </p>
          </div>
        </div>

        {selectedCats.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-soft-oatmeal p-8 text-center text-sm text-deep-espresso/60">
            Select at least one category in step 1 to see its products.
          </div>
        ) : (
          <>
            <div className="flex flex-wrap gap-2">
              {[{ key: 'all', label: 'All', total: pool.length, picked: selectedProducts.length }, ...selectedCats.map((c) => {
                const key = normalizeText(c.name);
                const inCat = pool.filter((p) => normalizeText(p.category) === key);
                return { key, label: c.name, total: inCat.length, picked: inCat.filter((p) => selectedSet.has(String(getId(p)))).length };
              })].map((t) => (
                <button
                  key={t.key}
                  type="button"
                  onClick={() => setTab(t.key)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-bold transition-all cursor-pointer ${
                    activeTab === t.key ? 'bg-soft-oatmeal text-deep-espresso' : 'text-deep-espresso/55 hover:bg-soft-oatmeal/30'
                  }`}
                >
                  {t.label} <span className="font-semibold text-deep-espresso/40">{t.picked}/{t.total}</span>
                </button>
              ))}
            </div>

            <div className="flex flex-col sm:flex-row gap-3">
              <div className="relative flex-1">
                <LuSearch className="absolute left-4 top-1/2 -translate-y-1/2 text-warm-sand" size={16} />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search products..."
                  className="w-full bg-soft-oatmeal/20 border border-soft-oatmeal rounded-xl pl-11 pr-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-warm-sand"
                />
              </div>
              <button
                type="button"
                onClick={toggleShown}
                disabled={!shown.length}
                className="rounded-xl border border-soft-oatmeal bg-white px-4 py-3 text-sm font-semibold text-deep-espresso hover:border-dusty-cocoa hover:text-dusty-cocoa disabled:opacity-50 cursor-pointer whitespace-nowrap"
              >
                {allShownSelected ? 'Clear shown' : `Select all shown (${shown.length})`}
              </button>
            </div>

            <ul className="max-h-[420px] overflow-y-auto rounded-2xl border border-soft-oatmeal divide-y divide-soft-oatmeal/60">
              {shown.length === 0 ? (
                <li className="p-8 text-center text-sm text-deep-espresso/50">
                  {pool.length === 0 ? 'No products in the selected categories.' : 'No products match your search.'}
                </li>
              ) : (
                shown.map((product) => {
                  const id = getId(product);
                  const on = selectedSet.has(String(id));
                  const image = getProductImage(product);
                  return (
                    <li key={id}>
                      <button
                        type="button"
                        onClick={() => toggleOne(id)}
                        className={`w-full flex items-center gap-3 px-4 py-3 text-left hover:bg-soft-oatmeal/20 cursor-pointer ${on ? 'bg-soft-oatmeal/20' : ''}`}
                      >
                        <span className={`h-5 w-5 shrink-0 rounded border flex items-center justify-center ${on ? 'bg-deep-espresso border-deep-espresso text-white' : 'border-soft-oatmeal bg-white'}`}>
                          {on && <LuCheck size={13} />}
                        </span>
                        <span className="h-11 w-11 shrink-0 overflow-hidden rounded-lg bg-soft-oatmeal/30">
                          {image && <img src={image} alt="" className="h-full w-full object-cover" />}
                        </span>
                        <span className="flex-1 min-w-0">
                          <span className="block truncate text-sm font-semibold text-deep-espresso">{product.name}</span>
                          <span className="block truncate text-xs text-deep-espresso/50">
                            {product.category}{getBrandName(product) ? ` · ${getBrandName(product)}` : ''}
                          </span>
                        </span>
                        {product.price != null && (
                          <span className="shrink-0 text-sm font-semibold text-deep-espresso/70">
                            Rs. {Number(product.discountPrice || product.price).toLocaleString('en-IN')}
                          </span>
                        )}
                      </button>
                    </li>
                  );
                })
              )}
            </ul>

            {selectedProducts.length > 0 && (
              <div className="rounded-2xl bg-soft-oatmeal/15 p-3">
                <div className="flex items-center justify-between mb-2">
                  <p className="text-xs font-bold uppercase tracking-widest text-deep-espresso/60">
                    Selected ({selectedProducts.length})
                  </p>
                  <button type="button" onClick={() => onChangeProducts([])} className="text-xs font-bold text-red-500 hover:underline cursor-pointer">
                    Clear all
                  </button>
                </div>
                <div className="flex flex-wrap gap-2 max-h-28 overflow-y-auto">
                  {selectedProducts.map((p) => (
                    <button
                      key={getId(p)}
                      type="button"
                      onClick={() => toggleOne(getId(p))}
                      className="inline-flex items-center gap-1.5 rounded-full border border-soft-oatmeal bg-white px-3 py-1 text-xs font-medium text-deep-espresso hover:border-red-300 hover:text-red-500 cursor-pointer"
                    >
                      {p.name}
                      <LuX size={12} />
                    </button>
                  ))}
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
};

const SectionBannerCarousel = ({ banners = [] }) => {
  const [index, setIndex] = useState(0);

  useEffect(() => {
    if (banners.length <= 1) return undefined;

    const timer = setInterval(() => {
      setIndex((prev) => (prev + 1) % banners.length);
    }, 5000);

    return () => clearInterval(timer);
  }, [banners.length]);

  if (!banners.length) {
    return (
      <div className="rounded-3xl border border-soft-oatmeal bg-white p-8 text-center text-warm-sand">
        No banners selected yet.
      </div>
    );
  }

  const current = banners[index % banners.length];
  const currentKey = getBannerItemKey(current, index);

  return (
    <div className="relative overflow-hidden rounded-3xl border border-soft-oatmeal bg-white shadow-lg min-h-[280px] md:min-h-[380px]">
      <AnimatePresence mode="wait">
        <Motion.div
          key={currentKey}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.6 }}
          className="absolute inset-0"
        >
          <img
            src={getBannerImage(current)}
            alt={current?.title || 'Banner'}
            className="h-full w-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-deep-espresso/80 via-deep-espresso/45 to-transparent" />
          <div className="relative z-10 h-full p-6 md:p-10 flex items-center">
            <div className="max-w-xl space-y-3 md:space-y-5">
              <span className="inline-flex px-4 py-1.5 rounded-full bg-white/15 border border-white/30 text-white text-[10px] md:text-xs font-black tracking-widest uppercase">
                Promo Carousel
              </span>
              <h3 className="text-3xl md:text-5xl font-display font-bold text-white leading-tight">
                {current?.title}
              </h3>
              <p className="text-sm md:text-xl text-white/90">{current?.subtitle}</p>
              {current?.ctaText && (
                <span className="inline-flex px-6 py-3 rounded-full bg-white text-deep-espresso font-bold text-sm">
                  {current.ctaText}
                </span>
              )}
            </div>
          </div>
        </Motion.div>
      </AnimatePresence>

      {banners.length > 1 && (
        <>
          <button
            type="button"
            onClick={() => setIndex((prev) => (prev - 1 + banners.length) % banners.length)}
            className="absolute left-4 top-1/2 -translate-y-1/2 z-20 h-10 w-10 rounded-full bg-white/20 text-white backdrop-blur border border-white/20 hover:bg-white/30 transition-all"
          >
            <LuChevronLeft className="mx-auto" />
          </button>
          <button
            type="button"
            onClick={() => setIndex((prev) => (prev + 1) % banners.length)}
            className="absolute right-4 top-1/2 -translate-y-1/2 z-20 h-10 w-10 rounded-full bg-white/20 text-white backdrop-blur border border-white/20 hover:bg-white/30 transition-all"
          >
            <LuChevronRight className="mx-auto" />
          </button>
          <div className="absolute bottom-4 left-1/2 -translate-x-1/2 flex gap-2 z-20">
            {banners.map((banner, bannerIndex) => (
              <button
                key={getBannerItemKey(banner, bannerIndex)}
                type="button"
                onClick={() => setIndex(bannerIndex)}
                className={`h-1.5 rounded-full transition-all ${
                  bannerIndex === index ? 'w-10 bg-white' : 'w-4 bg-white/40'
                }`}
              />
            ))}
          </div>
        </>
      )}
    </div>
  );
};

const ManageSection = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const bannerFileInputRefs = useRef([]);

  const [activeTab, setActiveTab] = useState('all');
  const [sectionForm, setSectionForm] = useState(createEmptySection());
  const [sections, setSections] = useState([]);
  const [categories, setCategories] = useState([]);
  const [products, setProducts] = useState([]);
  const [editingId, setEditingId] = useState(null);
  const [statusMessage, setStatusMessage] = useState('');
  const [statusTone, setStatusTone] = useState('info'); // 'success' | 'error' | 'info'
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [deletingId, setDeletingId] = useState(null);
  const [bannerImgFiles, setBannerImgFiles] = useState({});

  const fetchAll = async () => {
    setLoading(true);
    try {
      const [sectionsRes, categoriesRes, productsRes] = await Promise.all([
        api.get('/sections'),
        api.get('/categories'),
        api.get('/products?limit=1000'),
      ]);

      setSections(normalizeList(sectionsRes.data?.data));
      setCategories(normalizeList(categoriesRes.data?.data));
      setProducts(normalizeList(productsRes.data?.data));
    } catch (error) {
      console.error('Failed to load section dependencies:', error);
      setStatusTone('error');
      setStatusMessage(error.response?.data?.error || 'Failed to load section data.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAll();
  }, []);

  useEffect(() => {
    const isCreatePath = location.pathname.includes('/create') || location.pathname.endsWith('/add');
    setActiveTab(isCreatePath ? 'create' : 'all');
  }, [location.pathname]);

  const updateSections = async () => {
    await fetchAll();
  };

  // Live product counts from the loaded catalogue (Category.productCount is a stored counter that can be stale)
  const productCountByCategory = useMemo(() => {
    const map = new Map();
    products.forEach((product) => {
      const key = normalizeText(product.category);
      map.set(key, (map.get(key) || 0) + 1);
    });
    return map;
  }, [products]);

  const selectedCategories = categories.filter((category) =>
    sectionForm.categoryIds.includes(getId(category))
  );

  const selectedProducts = products.filter((product) =>
    sectionForm.productIds.includes(getId(product))
  );
  const selectedBanners = sectionForm.bannerItems;

  const resetForm = () => {
    setSectionForm(createEmptySection());
    setEditingId(null);
    setStatusMessage('');
  };

  const handleDisplayTypeChange = (displayType) => {
    setSectionForm((prev) => ({
      ...prev,
      displayType,
      categoryIds:
        displayType === 'banner' ? [] : prev.categoryIds,
      productIds: displayType === 'product' ? prev.productIds : [],
      bannerIds: displayType === 'banner' ? prev.bannerIds : [],
      bannerItems: displayType === 'banner' ? prev.bannerItems : [],
    }));
  };

  const handleChange = (field, value) => {
    setSectionForm((prev) => ({ ...prev, [field]: value }));
    setStatusMessage('');
  };

  const toggleCategory = (categoryId) => {
    setSectionForm((prev) => {
      const nextCategoryIds = prev.categoryIds.includes(categoryId)
        ? prev.categoryIds.filter((id) => id !== categoryId)
        : [...prev.categoryIds, categoryId];

      const nextCategoryNames = categories
        .filter((category) => nextCategoryIds.includes(getId(category)))
        .map((category) => normalizeText(category.name));

      const allowedProductIds = products
        .filter((product) => nextCategoryNames.includes(normalizeText(product.category)))
        .map((product) => getId(product));

      return {
        ...prev,
        categoryIds: nextCategoryIds,
        productIds:
          prev.displayType === 'product'
            ? prev.productIds.filter((id) => allowedProductIds.includes(id))
            : prev.productIds,
      };
    });
  };

  const addBannerItem = () => {
    setSectionForm((prev) => ({
      ...prev,
      bannerItems: [...prev.bannerItems, createEmptyBannerItem()],
    }));
  };

  const updateBannerItem = (index, field, value) => {
    setSectionForm((prev) => ({
      ...prev,
      bannerItems: prev.bannerItems.map((item, itemIndex) =>
        itemIndex === index ? { ...item, [field]: value } : item
      ),
    }));
    setStatusMessage('');
  };

  const removeBannerItem = (index) => {
    setSectionForm((prev) => ({
      ...prev,
      bannerItems: prev.bannerItems.filter((_, itemIndex) => itemIndex !== index),
    }));
  };

  const handleBannerImageUpload = (index, event) => {
    const file = event.target.files?.[0];
    if (!file) return;

    setBannerImgFiles(prev => ({ ...prev, [index]: file }));
    const reader = new FileReader();
    reader.onloadend = () => {
      updateBannerItem(index, 'image', reader.result);
    };
    reader.readAsDataURL(file);
    event.target.value = '';
  };

  const extractSectionFormFromItem = (section) => ({
    title: section?.title || '',
    subtitle: section?.subtitle || '',
    displayType: section?.displayType || 'product',
    displayOrder: String(section?.displayOrder ?? 0),
    isActive: section?.isActive !== false,
    categoryIds: toIdArray(section?.categoryIds),
    productIds: toIdArray(section?.productIds),
    bannerIds: toIdArray(section?.bannerIds),
    bannerItems:
      Array.isArray(section?.bannerItems) && section.bannerItems.length
        ? section.bannerItems.map(mapBannerItemToForm)
        : Array.isArray(section?.bannerIds)
          ? section.bannerIds.map(mapBannerItemToForm)
          : [],
  });

  const handleEdit = (section) => {
    setSectionForm(extractSectionFormFromItem(section));
    setEditingId(getId(section));
    setActiveTab('create');
    setStatusTone('info');
    setStatusMessage(`Editing: ${section.title}`);
    navigate('/admin/manage-section/create', { replace: true });
  };

  const handleSaveSection = async (event) => {
    event.preventDefault();
    try {
      setSubmitting(true);

      // Upload banner images to Cloudinary
      const finalBannerItems = await Promise.all(
        sectionForm.bannerItems.map(async (item, index) => {
          let finalImg = item.image;
          if (bannerImgFiles[index]) {
            finalImg = await uploadImage(bannerImgFiles[index]);
          }
          return {
            ...item,
            title: String(item.title || '').trim(),
            subtitle: String(item.subtitle || '').trim(),
            image: finalImg,
            ctaText: String(item.ctaText || 'Shop Now').trim() || 'Shop Now',
            ctaLink: String(item.ctaLink || '').trim(),
            alt: String(item.alt || '').trim(),
          };
        })
      );

      const payload = {
        title: sentenceCase(sectionForm.title),
        subtitle: sentenceCase(sectionForm.subtitle),
        displayType: sectionForm.displayType,
        displayOrder: Number(sectionForm.displayOrder) || 0,
        isActive: !!sectionForm.isActive,
        categoryIds: sectionForm.displayType === 'banner' ? [] : sectionForm.categoryIds,
        productIds: sectionForm.displayType === 'product' ? sectionForm.productIds : [],
        bannerIds: [],
        bannerItems: sectionForm.displayType === 'banner' ? finalBannerItems.filter(i => i.title && i.image) : [],
      };

      if (editingId) {
        await api.put(`/sections/${editingId}`, payload);
        setStatusTone('success');
        setStatusMessage('Section updated successfully.');
      } else {
        await api.post('/sections', payload);
        setStatusTone('success');
        setStatusMessage('Section created successfully.');
      }

      await updateSections();
      resetForm();
      setActiveTab('all');
      navigate('/admin/manage-section', { replace: true });
    } catch (error) {
      console.error('Failed to save section:', error);
      setStatusTone('error');
      setStatusMessage(error.response?.data?.error || 'Failed to save section.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (section) => {
    const shouldDelete = window.confirm(`Delete section "${section.title}"?`);
    if (!shouldDelete) return;

    try {
      setDeletingId(getId(section));
      await api.delete(`/sections/${getId(section)}`);
      await updateSections();
      if (editingId === getId(section)) {
        resetForm();
      }
      setStatusTone('success');
        setStatusMessage('Section deleted.');
    } catch (error) {
      console.error('Failed to delete section:', error);
      setStatusTone('error');
      setStatusMessage(error.response?.data?.error || 'Failed to delete section.');
    } finally {
      setDeletingId(null);
    }
  };

  const openAllTab = () => {
    setActiveTab('all');
    navigate('/admin/manage-section');
  };

  const openCreateTab = () => {
    setActiveTab('create');
    navigate('/admin/manage-section/create');
  };

  const selectedCount =
    sectionForm.displayType === 'product'
      ? sectionForm.productIds.length
      : sectionForm.displayType === 'category'
        ? sectionForm.categoryIds.length
        : sectionForm.bannerItems.length;

  return (
    <PageWrapper>
      <div className="w-full px-4 sm:px-6 lg:px-8 py-6 md:py-8 space-y-6 md:space-y-8">
        <div className="rounded-[2rem] border border-soft-oatmeal bg-gradient-to-r from-white via-soft-oatmeal/20 to-white p-6 md:p-8 shadow-sm">
          <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
            <div className="space-y-3">
              <div className="space-y-2">
                <h1 className="text-xl md:text-2xl font-bold text-deep-espresso tracking-tight">
                  Create a Custom Homepage Section
                </h1>
                <p className="max-w-3xl text-sm md:text-base leading-relaxed text-deep-espresso/60">
                  Build a section for the storefront, define the content type, and publish a polished module
                  that fits naturally into the user experience.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 sm:flex sm:flex-nowrap shrink-0">
              <div className="rounded-2xl border border-soft-oatmeal bg-white px-4 py-3 shadow-sm">
                <p className="text-[10px] font-black uppercase tracking-[0.22em] text-warm-sand">Total sections</p>
                <p className="mt-1 text-xl font-bold text-deep-espresso">{sections.length}</p>
              </div>
              <div className="rounded-2xl border border-soft-oatmeal bg-white px-4 py-3 shadow-sm">
                <p className="text-[10px] font-black uppercase tracking-[0.22em] text-warm-sand">Display types</p>
                <p className="mt-1 text-xl font-bold text-deep-espresso">3</p>
              </div>
            </div>
          </div>
        </div>

        <div className="inline-flex p-1.5 rounded-2xl border border-soft-oatmeal bg-white shadow-sm w-full md:w-auto">
          <button
            onClick={openCreateTab}
            className={`flex-1 md:flex-none px-5 py-2.5 rounded-xl text-sm font-bold transition-all flex items-center justify-center gap-2 ${
              activeTab === 'create'
                ? 'bg-deep-espresso text-white'
                : 'text-deep-espresso hover:bg-soft-oatmeal/30'
            }`}
          >
            <LuImagePlus size={16} />
            New Section
          </button>
          <button
            onClick={openAllTab}
            className={`flex-1 md:flex-none px-5 py-2.5 rounded-xl text-sm font-bold transition-all flex items-center justify-center gap-2 ${
              activeTab === 'all'
                ? 'bg-deep-espresso text-white'
                : 'text-deep-espresso hover:bg-soft-oatmeal/30'
            }`}
          >
            <LuImages size={16} />
            All Sections
          </button>
        </div>

        {statusMessage && (
          <div
            className={`px-4 py-3 rounded-2xl border text-sm font-medium shadow-sm ${
              statusTone === 'success'
                ? 'border-green-200 bg-green-50 text-green-700'
                : statusTone === 'error'
                  ? 'border-red-200 bg-red-50 text-red-600'
                  : 'border-soft-oatmeal bg-white text-deep-espresso'
            }`}
          >
            {statusMessage}
          </div>
        )}

        {activeTab === 'create' && (
          <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)] gap-6 xl:gap-8 items-start">
            <div className="space-y-8">
              <form
                onSubmit={handleSaveSection}
                className="bg-white p-6 md:p-8 rounded-[2rem] border border-soft-oatmeal shadow-sm space-y-8"
              >
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-5">
                  <div>
                    <h3 className="text-xl md:text-2xl font-bold text-deep-espresso">
                      {editingId ? 'Edit Section' : 'Create Section'}
                    </h3>
                    <p className="max-w-2xl text-sm md:text-base leading-relaxed text-deep-espresso/60 mt-2">
                      Configure the section title, choose a content type, and select the items that should
                      appear on the storefront.
                    </p>
                  </div>
                  <div className="relative z-20 flex flex-wrap gap-3 pointer-events-auto">
                    <button
                      type="button"
                      onClick={resetForm}
                      className="cursor-pointer flex items-center gap-2 border border-soft-oatmeal text-deep-espresso px-5 py-2.5 rounded-xl font-semibold hover:bg-soft-oatmeal/20 transition-all text-sm"
                    >
                      <LuRotateCcw size={16} /> Clear form
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6 md:gap-7">
                  <div className="space-y-2 md:col-span-2">
                    <label className="text-xs font-bold text-warm-sand uppercase tracking-wider">
                      Section title
                    </label>
                    <input
                      type="text"
                      value={sectionForm.title}
                      onChange={(event) => handleChange('title', event.target.value)}
                      className="w-full bg-soft-oatmeal/20 border border-soft-oatmeal rounded-xl px-4 py-3 focus:outline-none focus:ring-2 focus:ring-warm-sand transition-all text-sm"
                      placeholder="Featured highlights"
                    />
                  </div>

                  <div className="space-y-2 md:col-span-2">
                    <label className="text-xs font-bold text-warm-sand uppercase tracking-wider">
                      Supporting text
                    </label>
                    <textarea
                      rows={3}
                      value={sectionForm.subtitle}
                      onChange={(event) => handleChange('subtitle', event.target.value)}
                      className="w-full bg-soft-oatmeal/20 border border-soft-oatmeal rounded-xl px-4 py-3 focus:outline-none focus:ring-2 focus:ring-warm-sand transition-all text-sm resize-none"
                      placeholder="Add a concise description that supports the section title."
                    />
                  </div>

                  <div className="space-y-2 md:col-span-2">
                    <label className="text-xs font-bold text-warm-sand uppercase tracking-wider">
                      Content type
                    </label>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                      {DISPLAY_TYPES.map((option) => {
                        const Icon = option.icon;
                        const selected = sectionForm.displayType === option.value;
                        return (
                          <button
                            key={option.value}
                            type="button"
                            onClick={() => handleDisplayTypeChange(option.value)}
                            className={`p-4 rounded-2xl border text-left transition-all min-h-[118px] ${
                              selected
                                ? 'bg-deep-espresso text-white border-deep-espresso shadow-lg'
                                : 'bg-white border-soft-oatmeal text-deep-espresso hover:border-warm-sand/40 hover:bg-soft-oatmeal/20'
                            }`}
                          >
                            <div className="flex items-center gap-3">
                              <div className={`h-10 w-10 rounded-xl flex items-center justify-center ${selected ? 'bg-white/10' : 'bg-soft-oatmeal/30'}`}>
                                <Icon size={18} />
                              </div>
                              <div className="min-w-0">
                                <p className="font-bold">{option.label}</p>
                                <p className={`text-xs mt-1 ${selected ? 'text-white/80' : 'text-warm-sand'}`}>
                                  {option.description}
                                </p>
                              </div>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="space-y-2">
                    <label className="text-xs font-bold text-warm-sand uppercase tracking-wider">
                      Display order
                    </label>
                    <input
                      type="number"
                      value={sectionForm.displayOrder}
                      onChange={(event) => handleChange('displayOrder', event.target.value)}
                      className="w-full bg-soft-oatmeal/20 border border-soft-oatmeal rounded-xl px-4 py-3 focus:outline-none focus:ring-2 focus:ring-warm-sand transition-all text-sm"
                      placeholder="0"
                    />
                  </div>

                  <div className="space-y-2">
                    <label className="text-xs font-bold text-warm-sand uppercase tracking-wider">
                      Visibility
                    </label>
                    <button
                      type="button"
                      onClick={() => handleChange('isActive', !sectionForm.isActive)}
                      className={`w-full px-4 py-3 rounded-xl border text-sm font-bold transition-all ${
                        sectionForm.isActive
                          ? 'bg-green-50 text-green-700 border-green-200'
                          : 'bg-soft-oatmeal/10 text-warm-sand border-soft-oatmeal'
                      }`}
                    >
                      {sectionForm.isActive ? 'Visible on storefront' : 'Hidden from storefront'}
                    </button>
                  </div>
                </div>

                {/* Save button — fixed to the bottom of the screen so it is always reachable */}
                <div className="fixed bottom-4 right-28 sm:right-36 z-[60] pointer-events-none">
                  <button
                    type="submit"
                    disabled={submitting}
                    className="pointer-events-auto cursor-pointer flex items-center gap-2 px-7 py-3 rounded-full font-semibold transition-all text-sm shadow-xl bg-green-600 text-white hover:bg-green-700 disabled:opacity-60 disabled:cursor-not-allowed"
                  >
                    {submitting ? <LuLoader className="animate-spin" size={16} /> : <LuSave size={16} />}
                    {submitting ? 'Saving...' : editingId ? 'Update section' : 'Publish section'}
                  </button>
                </div>
              </form>

              {sectionForm.displayType === 'product' && (
                <ProductSelector
                  allCategories={categories}
                  selectedCategoryIds={sectionForm.categoryIds}
                  onToggleCategory={toggleCategory}
                  products={products}
                  selectedProductIds={sectionForm.productIds}
                  onChangeProducts={(ids) => setSectionForm((prev) => ({ ...prev, productIds: ids }))}
                  countByCategory={productCountByCategory}
                />
              )}

              {sectionForm.displayType === 'category' && (
                <div className="space-y-6 bg-white p-6 md:p-8 rounded-[2rem] border border-soft-oatmeal shadow-sm">
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <h3 className="text-lg font-bold text-deep-espresso">Select categories</h3>
                      <p className="text-deep-espresso/60 text-sm mt-1">
                        These categories will appear directly in the storefront section.
                      </p>
                    </div>
                    <div className="text-xs font-bold uppercase tracking-widest text-deep-espresso bg-soft-oatmeal/20 px-3 py-2 rounded-full">
                      {selectedCategories.length} selected
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
                    {categories.map((category) => {
                      const categoryId = getId(category);
                      const selected = sectionForm.categoryIds.includes(categoryId);
                      return (
                        <SelectionTile
                          key={categoryId}
                          title={category.name}
                          subtitle={`${productCountByCategory.get(normalizeText(category.name)) ?? category.productCount ?? 0} products`}
                          image={getCategoryImage(category)}
                          selected={selected}
                          onClick={() => toggleCategory(categoryId)}
                          badge="Category"
                        />
                      );
                    })}
                  </div>
                </div>
              )}

              {sectionForm.displayType === 'banner' && (
                <div className="space-y-6 bg-white p-6 md:p-8 rounded-[2rem] border border-soft-oatmeal shadow-sm">
                  <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                    <div>
                      <h3 className="text-lg font-bold text-deep-espresso">Build custom banners</h3>
                      <p className="text-deep-espresso/60 text-sm mt-1">
                        Add banner cards directly in this section. Each card can have its own image, title, and CTA.
                      </p>
                    </div>
                    <div className="flex items-center gap-3">
                      <div className="text-xs font-bold uppercase tracking-widest text-deep-espresso bg-soft-oatmeal/20 px-3 py-2 rounded-full">
                        {selectedBanners.length} banners
                      </div>
                      <button
                        type="button"
                        onClick={addBannerItem}
                        className="inline-flex items-center gap-2 rounded-xl bg-deep-espresso px-4 py-2.5 text-xs font-bold uppercase tracking-[0.18em] text-white shadow-sm transition-all hover:translate-y-[-1px]"
                      >
                        <LuImagePlus size={15} />
                        Add banner
                      </button>
                    </div>
                  </div>

                  {sectionForm.bannerItems.length > 0 ? (
                    <div className="space-y-4">
                      {sectionForm.bannerItems.map((banner, index) => (
                        <div
                          key={`${index}-${banner.title || 'banner'}`}
                          className="rounded-[1.75rem] border border-soft-oatmeal bg-soft-oatmeal/5 p-4 md:p-5 space-y-4"
                        >
                          <div className="flex items-center justify-between gap-3">
                            <div>
                              <p className="text-sm font-bold text-deep-espresso">Banner {index + 1}</p>
                              <p className="text-xs text-deep-espresso/55">Customize the message and visual for this slot.</p>
                            </div>
                            <button
                              type="button"
                              onClick={() => removeBannerItem(index)}
                              className="text-xs font-bold uppercase tracking-[0.18em] text-red-600 hover:text-red-700"
                            >
                              Remove
                            </button>
                          </div>

                          <div className="grid grid-cols-1 md:grid-cols-[0.95fr_1.05fr] gap-4">
                            <div className="space-y-3">
                              <div className="space-y-2">
                                <label className="text-[10px] font-black uppercase tracking-widest text-warm-sand">
                                  Banner title
                                </label>
                                <input
                                  type="text"
                                  value={banner.title}
                                  onChange={(event) => updateBannerItem(index, 'title', event.target.value)}
                                  className="w-full rounded-xl border border-soft-oatmeal bg-white px-4 py-3 text-sm outline-none focus:ring-2 focus:ring-warm-sand"
                                  placeholder="Mega sale"
                                />
                              </div>

                              <div className="space-y-2">
                                <label className="text-[10px] font-black uppercase tracking-widest text-warm-sand">
                                  Supporting text
                                </label>
                                <textarea
                                  rows={3}
                                  value={banner.subtitle}
                                  onChange={(event) => updateBannerItem(index, 'subtitle', event.target.value)}
                                  className="w-full rounded-xl border border-soft-oatmeal bg-white px-4 py-3 text-sm outline-none focus:ring-2 focus:ring-warm-sand resize-none"
                                  placeholder="Add a short promotional line..."
                                />
                              </div>

                              <div className="space-y-2">
                                <label className="text-[10px] font-black uppercase tracking-widest text-warm-sand">
                                  CTA text
                                </label>
                                <input
                                  type="text"
                                  value={banner.ctaText}
                                  onChange={(event) => updateBannerItem(index, 'ctaText', event.target.value)}
                                  className="w-full rounded-xl border border-soft-oatmeal bg-white px-4 py-3 text-sm outline-none focus:ring-2 focus:ring-warm-sand"
                                  placeholder="Shop now"
                                />
                              </div>

                              <div className="space-y-2">
                                <label className="text-[10px] font-black uppercase tracking-widest text-warm-sand">
                                  CTA link
                                </label>
                                <PageLinkSelect
                                  value={banner.ctaLink}
                                  onChange={(value) => updateBannerItem(index, 'ctaLink', value)}
                                  className="w-full rounded-xl border border-soft-oatmeal bg-white px-4 py-3 text-sm outline-none focus:ring-2 focus:ring-warm-sand"
                                  placeholder="/shop or https://..."
                                />
                              </div>
                            </div>

                            <div className="space-y-3">
                              <div className="rounded-[1.5rem] overflow-hidden border border-soft-oatmeal bg-white">
                                <div className="aspect-[16/9] bg-soft-oatmeal/10">
                                  {banner.image ? (
                                    <img
                                      src={banner.image}
                                      alt={banner.alt || banner.title || 'Banner preview'}
                                      className="h-full w-full object-cover"
                                    />
                                  ) : (
                                    <div className="flex h-full items-center justify-center px-6 text-center text-warm-sand">
                                      Add an image to preview this banner
                                    </div>
                                  )}
                                </div>
                                <div className="border-t border-soft-oatmeal/40 p-4 space-y-3">
                                  <div className="flex flex-wrap gap-2">
                                    <button
                                      type="button"
                                      onClick={() => bannerFileInputRefs.current[index]?.click()}
                                      className="inline-flex items-center gap-2 rounded-xl bg-deep-espresso px-4 py-2 text-xs font-bold uppercase tracking-[0.18em] text-white"
                                    >
                                      <LuImage size={14} />
                                      Upload image
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => updateBannerItem(index, 'image', '')}
                                      className="inline-flex items-center gap-2 rounded-xl border border-soft-oatmeal px-4 py-2 text-xs font-bold uppercase tracking-[0.18em] text-deep-espresso"
                                    >
                                      Clear image
                                    </button>
                                  </div>
                                  <input
                                    ref={(element) => {
                                      bannerFileInputRefs.current[index] = element;
                                    }}
                                    type="file"
                                    accept="image/*"
                                    className="hidden"
                                    onChange={(event) => handleBannerImageUpload(index, event)}
                                  />
                                  <div className="space-y-2">
                                    <label className="text-[10px] font-black uppercase tracking-widest text-warm-sand">
                                      Image URL or uploaded image
                                    </label>
                                    <input
                                      type="text"
                                      value={banner.image}
                                      onChange={(event) => updateBannerItem(index, 'image', event.target.value)}
                                      className="w-full rounded-xl border border-soft-oatmeal bg-soft-oatmeal/10 px-4 py-3 text-sm outline-none focus:ring-2 focus:ring-warm-sand"
                                      placeholder="Paste an image URL or upload a file"
                                    />
                                  </div>

                                  <div className="space-y-2">
                                    <label className="text-[10px] font-black uppercase tracking-widest text-warm-sand">
                                      Alt text
                                    </label>
                                    <input
                                      type="text"
                                      value={banner.alt}
                                      onChange={(event) => updateBannerItem(index, 'alt', event.target.value)}
                                      className="w-full rounded-xl border border-soft-oatmeal bg-white px-4 py-3 text-sm outline-none focus:ring-2 focus:ring-warm-sand"
                                      placeholder="Describe the image"
                                    />
                                  </div>
                                </div>
                              </div>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="rounded-[1.75rem] border border-dashed border-soft-oatmeal bg-white p-8 text-center text-deep-espresso/60">
                      Add your first custom banner to build the carousel.
                    </div>
                  )}

                  <div className="rounded-3xl overflow-hidden">
                    <SectionBannerCarousel banners={selectedBanners} />
                  </div>
                </div>
              )}
            </div>

            <div className="space-y-6 xl:sticky xl:top-4">
              <div className="bg-white p-6 md:p-8 rounded-3xl border border-soft-oatmeal shadow-sm space-y-4">
                <div>
                  <h3 className="text-lg font-bold text-deep-espresso">Live preview</h3>
                  <p className="text-deep-espresso/60 text-sm mt-1">
                    Review the section exactly as the storefront will present it.
                  </p>
                </div>

                <div className="rounded-3xl overflow-hidden border border-soft-oatmeal bg-soft-oatmeal/10">
                  <div className="p-5 md:p-7 border-b border-soft-oatmeal/40 bg-white">
                    <span className="text-xs font-semibold text-warm-sand">
                      {DISPLAY_TYPES.find((item) => item.value === sectionForm.displayType)?.label || 'Section'}
                    </span>
                    <h3 className="text-xl md:text-2xl font-bold text-deep-espresso mt-2">
                      {sentenceCase(sectionForm.title) || 'Section title preview'}
                    </h3>
                    <p className="text-deep-espresso/60 text-sm mt-2">
                      {sentenceCase(sectionForm.subtitle) || 'Your supporting text appears here.'}
                    </p>
                  </div>

                  <div className="p-5 md:p-7 space-y-4">
                    <div className="flex items-center justify-between text-xs font-semibold text-deep-espresso">
                      <span>Items selected</span>
                      <span>{selectedCount}</span>
                    </div>

                    {sectionForm.displayType === 'product' && (
                      <div className="grid grid-cols-2 gap-3">
                        {selectedProducts.slice(0, 4).map((product) => (
                          <div key={getId(product)} className="rounded-2xl overflow-hidden bg-white shadow-sm border border-soft-oatmeal/40">
                            <img
                              src={getProductImage(product)}
                              alt={product.name}
                              className="h-28 w-full object-cover"
                            />
                            <div className="p-3">
                              <p className="text-sm font-bold text-deep-espresso line-clamp-1">{product.name}</p>
                              <p className="text-[10px] uppercase tracking-widest text-warm-sand mt-1 line-clamp-1">
                                {product.category}
                              </p>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}

                    {sectionForm.displayType === 'category' && (
                      <div className="grid grid-cols-2 gap-3">
                        {selectedCategories.slice(0, 4).map((category) => (
                          <div key={getId(category)} className="rounded-2xl overflow-hidden bg-white shadow-sm border border-soft-oatmeal/40">
                            <img
                              src={getCategoryImage(category)}
                              alt={category.name}
                              className="h-28 w-full object-cover"
                            />
                            <div className="p-3">
                              <p className="text-sm font-bold text-deep-espresso line-clamp-1">{category.name}</p>
                              <p className="text-[10px] uppercase tracking-widest text-warm-sand mt-1 line-clamp-1">
                                {productCountByCategory.get(normalizeText(category.name)) ?? category.productCount ?? 0} pieces
                              </p>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}

                    {sectionForm.displayType === 'banner' && (
                      <SectionBannerCarousel banners={selectedBanners} />
                    )}

                    {!selectedCount && (
                      <div className="rounded-2xl border border-dashed border-soft-oatmeal p-6 text-center text-deep-espresso/60">
                        Select content to preview this section.
                      </div>
                    )}
                  </div>
                </div>
              </div>

              <div className="bg-white p-6 md:p-8 rounded-[2rem] border border-soft-oatmeal shadow-sm">
                <h3 className="text-lg font-bold text-deep-espresso mb-4">Publishing guidelines</h3>
                <div className="space-y-3 text-sm leading-relaxed text-deep-espresso/60">
                  <p>1. Use a concise title that clearly describes the section.</p>
                  <p>2. Product sections must start with categories, then select the products within them.</p>
                  <p>3. Category sections display the selected categories directly.</p>
                  <p>4. Banner sections rotate the selected banners in a carousel.</p>
                  <p>5. Display order controls where the section appears on the storefront.</p>
                </div>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'all' && (
          <div className="space-y-6">
            {loading ? (
              <div className="bg-white p-10 rounded-2xl border border-soft-oatmeal text-center text-deep-espresso/60">
                Loading sections...
              </div>
            ) : sections.length === 0 ? (
              <div className="bg-white p-12 rounded-2xl border border-soft-oatmeal text-center">
                <div className="w-16 h-16 bg-soft-oatmeal/20 rounded-full flex items-center justify-center mx-auto mb-4">
                  <LuEye size={30} className="text-warm-sand opacity-50" />
                </div>
                <h3 className="text-lg font-bold text-deep-espresso mb-1">No sections created yet</h3>
                <p className="text-deep-espresso/60 text-sm">Create your first section and it will appear here.</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4 gap-6 items-stretch">
                {sections.map((section) => {
                  const sectionId = getId(section);
                  const sectionCategoryNames = toIdArray(section.categoryIds)
                    .map((id) => categories.find((category) => getId(category) === id)?.name)
                    .filter(Boolean);
                  const sectionProducts = toIdArray(section.productIds)
                    .map((id) => products.find((product) => getId(product) === id))
                    .filter(Boolean);
                  const sectionBanners = Array.isArray(section.bannerItems) && section.bannerItems.length
                    ? section.bannerItems
                    : Array.isArray(section.bannerIds)
                      ? section.bannerIds
                      : [];

                  const typeLabel =
                    DISPLAY_TYPES.find((item) => item.value === section.displayType)?.label || section.displayType;

                  return (
                    <Motion.div
                      key={sectionId}
                      initial={{ opacity: 0, y: 20 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.35 }}
                      className="bg-white rounded-3xl border border-soft-oatmeal shadow-sm overflow-hidden flex flex-col h-full"
                    >
                      <div className="p-5 border-b border-soft-oatmeal/40 bg-soft-oatmeal/5 flex items-start justify-between gap-4">
                        <div>
                          <span className="inline-flex px-2.5 py-1 rounded-full bg-white text-[10px] font-black uppercase tracking-widest text-deep-espresso border border-soft-oatmeal">
                            {typeLabel}
                          </span>
                          <h3 className="text-xl font-display font-bold text-deep-espresso mt-3 line-clamp-1">
                            {section.title}
                          </h3>
                          <p className="text-sm text-warm-sand mt-1 line-clamp-2">
                            {section.subtitle || 'No description added'}
                          </p>
                        </div>
                        <div className="text-right shrink-0">
                          <span
                            className={`inline-flex px-2.5 py-1 rounded-full text-[10px] font-black uppercase tracking-widest ${
                              section.isActive
                                ? 'bg-green-50 text-green-700'
                                : 'bg-soft-oatmeal/20 text-warm-sand'
                            }`}
                          >
                            {section.isActive ? 'Active' : 'Hidden'}
                          </span>
                          <p className="text-xs text-warm-sand mt-2">
                            Order {section.displayOrder ?? 0}
                          </p>
                        </div>
                      </div>

                      <div className="p-5 space-y-4 flex-1 flex flex-col">
                        <div className="flex items-center justify-between text-xs uppercase tracking-widest text-deep-espresso font-bold">
                          <span>Section Items</span>
                          <span>
                            {section.displayType === 'product'
                              ? `${sectionProducts.length} products`
                              : section.displayType === 'category'
                                ? `${sectionCategoryNames.length} categories`
                                : `${sectionBanners.length} banners`}
                          </span>
                        </div>

                        <div className="rounded-2xl border border-soft-oatmeal/40 bg-soft-oatmeal/10 p-4">
                          {section.displayType === 'product' && (
                            <div className="space-y-2">
                              <p className="text-sm font-semibold text-deep-espresso">Categories</p>
                              <p className="text-sm text-warm-sand">
                                {sectionCategoryNames.join(', ') || 'No categories selected'}
                              </p>
                            </div>
                          )}

                          {section.displayType === 'category' && (
                            <div className="space-y-2">
                              <p className="text-sm font-semibold text-deep-espresso">Categories</p>
                              <p className="text-sm text-warm-sand">
                                {sectionCategoryNames.join(', ') || 'No categories selected'}
                              </p>
                            </div>
                          )}

                          {section.displayType === 'banner' && (
                            <div className="space-y-2">
                              <p className="text-sm font-semibold text-deep-espresso">Banners</p>
                              <p className="text-sm text-warm-sand">
                                {sectionBanners.map((banner) => banner?.title || 'Banner').join(', ') || 'No custom banners added'}
                              </p>
                            </div>
                          )}
                        </div>

                        {section.displayType === 'banner' && sectionBanners.length > 0 && (
                          <div className="rounded-3xl overflow-hidden border border-soft-oatmeal/40">
                            <SectionBannerCarousel banners={sectionBanners} />
                          </div>
                        )}

                        <div className="mt-auto pt-3 border-t border-soft-oatmeal/60 flex gap-2">
                          <button
                            onClick={() => handleEdit(section)}
                            className="flex-1 flex items-center justify-center gap-2 text-sm font-semibold px-3 py-2 rounded-xl bg-soft-oatmeal/30 text-deep-espresso hover:bg-soft-oatmeal/50 transition-all"
                          >
                            <LuPencil size={15} />
                            Edit
                          </button>
                          <button
                            onClick={() => handleDelete(section)}
                            disabled={deletingId === sectionId}
                            className="flex-1 flex items-center justify-center gap-2 text-sm font-semibold px-3 py-2 rounded-xl bg-red-50 text-red-600 hover:bg-red-100 transition-all disabled:opacity-60"
                          >
                            {deletingId === sectionId ? (
                              <LuLoader className="animate-spin" size={15} />
                            ) : (
                              <LuTrash2 size={15} />
                            )}
                            Delete
                          </button>
                        </div>
                      </div>
                    </Motion.div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>
    </PageWrapper>
  );
};

export default ManageSection;
