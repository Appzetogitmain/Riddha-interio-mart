import { useEffect, useState } from 'react';
import api from '../../../shared/utils/api';

// Live paid banner ads for a category, shaped as carousel slides.
export const useSponsoredAds = (categoryId) => {
  const [ads, setAds] = useState([]);

  useEffect(() => {
    let alive = true;
    if (!categoryId) return undefined;
    api.get('/category-banners/public', { params: { category: categoryId } })
      .then((r) => {
        if (!alive) return;
        setAds((r.data.data || []).map((a) => ({
          id: a._id,
          src: a.media?.url,
          type: a.media?.type === 'video' ? 'video' : 'image',
          link: a.linkUrl || '',
          alt: a.altText || 'Sponsored banner',
          sponsored: true,
        })).filter((a) => a.src));
      })
      .catch(() => {});
    return () => { alive = false; };
  }, [categoryId]);

  // Ads from a previous category are ignored until the new ones arrive
  return categoryId ? ads : [];
};

export const trackAd = (id, event) => {
  api.post(`/category-banners/${id}/track`, { event }).catch(() => {});
};
