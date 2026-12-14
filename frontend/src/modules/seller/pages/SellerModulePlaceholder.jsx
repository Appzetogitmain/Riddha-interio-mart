import React from 'react';
import PageWrapper from '../components/PageWrapper';
import { Clock, ArrowRight } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

const SellerModulePlaceholder = ({ group, title, description, quickLink, quickLabel }) => {
  const navigate = useNavigate();

  return (
    <PageWrapper>
      <div className="w-full space-y-6 pb-12">
        <div className="bg-white p-6 md:p-8 rounded-3xl border border-slate-200 shadow-sm">
          <p className="text-[10px] font-black uppercase tracking-[0.2em] text-seller-primary">
            {group} • {title}
          </p>
          <h1 className="text-2xl font-bold text-slate-900 mt-1">{title}</h1>
          <p className="text-sm text-slate-500 mt-1">
            {description || `View and manage ${title.toLowerCase()} for your seller store.`}
          </p>
        </div>

        <div className="bg-white p-12 rounded-3xl border border-dashed border-slate-200 text-center flex flex-col items-center gap-3">
          <div className="w-14 h-14 rounded-2xl bg-slate-50 text-seller-primary flex items-center justify-center">
            <Clock size={26} />
          </div>
          <h2 className="text-base font-bold text-slate-900">{title}</h2>
          <p className="text-xs text-slate-500 max-w-md">
            This {group.toLowerCase()} section is configured in your seller portal. Detailed metrics and filters will appear here.
          </p>
          {quickLink && (
            <button
              type="button"
              onClick={() => navigate(quickLink)}
              className="mt-2 inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-seller-primary text-white text-xs font-semibold hover:bg-seller-dark transition-colors"
            >
              {quickLabel || 'Open Overview'} <ArrowRight size={14} />
            </button>
          )}
        </div>
      </div>
    </PageWrapper>
  );
};

export default SellerModulePlaceholder;
