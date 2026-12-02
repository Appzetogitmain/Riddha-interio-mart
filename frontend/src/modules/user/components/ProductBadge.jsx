import React from 'react';

// Bestseller badge. Place inside the top-left badge column of an image so it stacks with other badges.
// Text and colours come from the admin settings (or the product's own override).
const ProductBadge = ({ badge, className = '' }) => {
  if (!badge || !badge.text) return null;
  return (
    <span
      style={{ backgroundColor: badge.bgColor, color: badge.textColor }}
      className={`pointer-events-none px-2 py-0.5 md:px-2.5 md:py-1 rounded-md text-[8px] md:text-[10px] font-black uppercase tracking-wider shadow-md max-w-full truncate ${className}`}
    >
      {badge.text}
    </span>
  );
};

export default ProductBadge;
