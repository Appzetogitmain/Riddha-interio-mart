import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { FiFileText, FiArrowLeft } from 'react-icons/fi';
import { useNavigate } from 'react-router-dom';
import api from '../../../shared/utils/api';
import ProfileBreadcrumb from '../components/ProfileBreadcrumb';

const Terms = () => {
  const navigate = useNavigate();
  const [content, setContent] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const fetchTerms = async () => {
      try {
        setIsLoading(true);
        const { data } = await api.get('/terms/user');
        if (data.success && data.data) {
          setContent(data.data.content || '');
        }
      } catch (err) {
        console.error('Failed to fetch user terms:', err);
        setError('Failed to load terms and conditions.');
      } finally {
        setIsLoading(false);
      }
    };

    fetchTerms();
  }, []);

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.4 }}
      className="py-6 md:py-10 bg-[#F4F6F9] min-h-[calc(100vh-140px)]"
    >
      <div className="w-full max-w-[1700px] mx-auto px-4 sm:px-6 lg:px-8">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <ProfileBreadcrumb currentLabel="Terms & Conditions" />
          <button
            type="button"
            onClick={() => navigate(-1)}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-white border border-gray-200 text-xs font-bold text-slate-700 hover:text-[#189D91] shadow-xs cursor-pointer"
          >
            <FiArrowLeft size={14} /> Back
          </button>
        </div>
        {/* Header */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.05 }}
          className="mb-6 space-y-1.5"
        >
          <div className="flex items-center gap-2 text-warm-sand">
            <FiFileText className="h-4 w-4" />
            <span className="text-[11px] uppercase tracking-[0.2em] font-bold">Legal</span>
          </div>
          <h1 className="text-2xl md:text-3xl font-display font-bold tracking-tight text-deep-espresso">
            Terms & Conditions
          </h1>
          <p className="text-deep-espresso/60 text-sm font-normal leading-relaxed max-w-2xl">
            Please review the Terms & Conditions governing our services.
          </p>
        </motion.div>

        {/* Content */}
        <div className="space-y-4">
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
            className="bg-white border border-soft-oatmeal/30 rounded-2xl p-5 md:p-8 shadow-xs"
          >
            {isLoading ? (
              <div className="flex justify-center items-center h-40">
                <div className="w-8 h-8 border-4 border-dusty-cocoa border-t-transparent rounded-full animate-spin"></div>
              </div>
            ) : error ? (
              <div className="bg-red-50 text-red-600 p-5 rounded-2xl text-center border border-red-100 text-sm font-medium">
                {error}
              </div>
            ) : (
              <div className="text-deep-espresso/80 text-xs sm:text-sm font-normal leading-relaxed whitespace-pre-wrap">
                {content}
              </div>
            )}
          </motion.div>
        </div>
      </div>
    </motion.div>
  );
};

export default Terms;
