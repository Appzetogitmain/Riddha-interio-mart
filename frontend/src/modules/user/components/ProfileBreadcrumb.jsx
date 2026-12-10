import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { FiChevronRight, FiHome } from 'react-icons/fi';

/**
 * Breadcrumb trail for profile and account subpages.
 * Reads `location.state?.from` (a `{ label, path }` object or array of them)
 * so the trail reflects the page the user navigated from.
 */
const ProfileBreadcrumb = ({
  currentLabel,
  defaultParent = { label: 'Profile', path: '/profile' },
  onItemClick,
  variant = 'light',
}) => {
  const isDark = variant === 'dark';
  const location = useLocation();
  const fromState = location.state?.from;

  const trail = [{ label: 'Home', path: '/' }];

  if (Array.isArray(fromState) && fromState.length > 0) {
    fromState.forEach((item) => {
      if (item?.label) trail.push(item);
    });
  } else if (fromState && typeof fromState === 'object' && fromState.label) {
    if (fromState.path !== '/profile' && defaultParent?.path === '/profile') {
      trail.push(defaultParent);
    }
    if (fromState.label !== currentLabel) {
      trail.push(fromState);
    }
  } else if (Array.isArray(defaultParent)) {
    defaultParent.forEach((item) => {
      if (item?.label && item.label !== currentLabel) trail.push(item);
    });
  } else if (defaultParent && defaultParent.label !== currentLabel) {
    trail.push(defaultParent);
  }

  return (
    <nav
      aria-label="Breadcrumb"
      className={`flex items-center gap-1.5 text-xs font-medium overflow-x-auto whitespace-nowrap no-scrollbar py-1 ${
        isDark ? 'text-white/75' : 'text-gray-500'
      }`}
    >
      {trail.map((item, idx) => (
        <React.Fragment key={`${item.label}-${idx}`}>
          {idx > 0 && <FiChevronRight className={`w-3.5 h-3.5 shrink-0 ${isDark ? 'text-white/50' : 'text-gray-400'}`} />}
          {item.path ? (
            <Link
              to={item.path}
              onClick={() => onItemClick?.(item)}
              className={`inline-flex items-center gap-1 transition-colors shrink-0 ${
                isDark ? 'hover:text-white' : 'hover:text-[#189D91]'
              }`}
            >
              {idx === 0 && <FiHome className="w-3.5 h-3.5" />}
              <span>{item.label}</span>
            </Link>
          ) : (
            <button
              type="button"
              onClick={() => onItemClick?.(item)}
              className={`inline-flex items-center gap-1 transition-colors shrink-0 cursor-pointer ${
                isDark ? 'hover:text-white' : 'hover:text-[#189D91]'
              }`}
            >
              {idx === 0 && <FiHome className="w-3.5 h-3.5" />}
              <span>{item.label}</span>
            </button>
          )}
        </React.Fragment>
      ))}
      <FiChevronRight className={`w-3.5 h-3.5 shrink-0 ${isDark ? 'text-white/50' : 'text-gray-400'}`} />
      <span className={`font-bold truncate ${isDark ? 'text-white' : 'text-slate-800'}`}>{currentLabel}</span>
    </nav>
  );
};

export default ProfileBreadcrumb;
