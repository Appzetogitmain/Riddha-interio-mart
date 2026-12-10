import React from 'react';
import { motion } from 'framer-motion';
import { LuIndianRupee } from 'react-icons/lu';
import { FiArrowLeft } from 'react-icons/fi';
import { Link, useNavigate } from 'react-router-dom';
import ProfileBreadcrumb from '../components/ProfileBreadcrumb';

const sections = [
  {
    title: '1. Refund Eligibility',
    content: 'Refunds are issued for approved cancellations and returns only. Items must meet the criteria outlined in our Cancellation and Returns policies.',
  },
  {
    title: '2. Refund Timeline',
    content: 'Once a cancellation or return is approved, refunds are processed within 5-7 business days. The time for the refund to appear in your account depends on your payment provider.',
  },
  {
    title: '3. Refund Method',
    content: 'Refunds are credited to the original payment method used at checkout. If you paid via UPI, net banking, or card, the amount will be returned to the same source. Cash-on-delivery refunds are processed via bank transfer.',
  },
  {
    title: '4. Partial Refunds',
    content: "In certain cases — such as partial returns from a multi-item order — a partial refund proportional to the returned item's value will be issued. Shipping charges are non-refundable unless the return is due to our error.",
  },
  {
    title: '5. Need Help?',
    content: "If your refund has not been received within the stated timeframe, please contact us at info@riddhainterio.com with your order ID and we'll look into it promptly.",
  },
];

const Refund = () => {
  const navigate = useNavigate();
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.4 }}
      className="py-6 md:py-10 bg-[#F4F6F9] min-h-[calc(100vh-140px)]"
    >
      <div className="w-full max-w-[1700px] mx-auto px-4 sm:px-6 lg:px-8">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <ProfileBreadcrumb currentLabel="Refund Policy" />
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
            <LuIndianRupee className="h-4 w-4" />
            <span className="text-[11px] uppercase tracking-[0.2em] font-bold">Policies</span>
          </div>
          <h1 className="text-2xl md:text-3xl font-display font-bold tracking-tight text-deep-espresso">
            Refund Policy
          </h1>
          <p className="text-deep-espresso/60 text-sm font-normal leading-relaxed max-w-2xl">
            Transparency is key — here is how and when refunds are processed.
          </p>
        </motion.div>

        {/* Content */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {sections.map((section, index) => (
            <motion.div
              key={section.title}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.08 + index * 0.05 }}
              className="bg-white border border-soft-oatmeal/30 rounded-2xl p-5 shadow-xs"
            >
              <h3 className="text-base font-display font-bold text-deep-espresso mb-1.5">{section.title}</h3>
              <p className="text-deep-espresso/70 text-xs sm:text-sm font-normal leading-relaxed">{section.content}</p>
            </motion.div>
          ))}
        </div>

        {/* Back Links */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.35 }}
          className="mt-6 flex flex-wrap gap-4 text-xs sm:text-sm"
        >
          <Link to="/policies/cancellation" className="text-warm-sand font-bold hover:text-dusty-cocoa transition-colors">Cancellation Policy →</Link>
          <Link to="/policies/returns" className="text-warm-sand font-bold hover:text-dusty-cocoa transition-colors">Returns Policy →</Link>
        </motion.div>
      </div>
    </motion.div>
  );
};

export default Refund;
