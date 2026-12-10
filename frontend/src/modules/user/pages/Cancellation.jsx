import React from 'react';
import { motion } from 'framer-motion';
import { FiXCircle, FiArrowLeft } from 'react-icons/fi';
import { Link, useNavigate } from 'react-router-dom';
import ProfileBreadcrumb from '../components/ProfileBreadcrumb';

const sections = [
  {
    title: '1. Cancellation Window',
    content: 'Orders can be cancelled within 24 hours of placement, provided the item has not been shipped. Once an order has been dispatched, cancellation requests cannot be processed.',
  },
  {
    title: '2. How to Cancel',
    content: 'To cancel an order, navigate to "My Orders" and select the order you wish to cancel. Alternatively, reach out to our support team at info@riddhainterio.com with your order ID.',
  },
  {
    title: '3. Custom & Made-to-Order Items',
    content: 'Custom furniture, cut-to-size tiles, and specially mixed paints are non-cancellable once production has begun. Please review your selections carefully before confirming.',
  },
  {
    title: '4. Refund on Cancellation',
    content: 'If your cancellation request is approved, the refund will be initiated within 3–5 business days. The amount will be credited to your original payment method.',
  },
];

const Cancellation = () => {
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
          <ProfileBreadcrumb currentLabel="Cancellation Policy" />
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
            <FiXCircle className="h-4 w-4" />
            <span className="text-[11px] uppercase tracking-[0.2em] font-bold">Policies</span>
          </div>
          <h1 className="text-2xl md:text-3xl font-display font-bold tracking-tight text-deep-espresso">
            Cancellation Policy
          </h1>
          <p className="text-deep-espresso/60 text-sm font-normal leading-relaxed max-w-2xl">
            Please review our cancellation terms before placing your order.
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
          <Link to="/policies/returns" className="text-warm-sand font-bold hover:text-dusty-cocoa transition-colors">Returns Policy →</Link>
          <Link to="/policies/refund" className="text-warm-sand font-bold hover:text-dusty-cocoa transition-colors">Refund Policy →</Link>
        </motion.div>
      </div>
    </motion.div>
  );
};

export default Cancellation;
