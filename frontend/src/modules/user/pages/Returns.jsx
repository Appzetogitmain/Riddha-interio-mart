import React from "react";
import { motion } from "framer-motion";
import { FiRotateCcw, FiArrowLeft } from "react-icons/fi";
import { Link, useNavigate } from "react-router-dom";
import ProfileBreadcrumb from "../components/ProfileBreadcrumb";

const sections = [
  {
    title: "1. Return Eligibility",
    content:
      "Items may be returned within 7 days of delivery if they arrive damaged, defective, or significantly differ from the product description. Items must be unused and in their original packaging.",
  },
  {
    title: "2. Non-Returnable Items",
    content:
      'Custom-made furniture, cut-to-size tiles, mixed paints, and items marked as "non-returnable" on the product page cannot be returned. Sale or clearance items are also non-returnable.',
  },
  {
    title: "3. How to Initiate a Return",
    content:
      'To request a return, visit "My Orders", select the item, and choose "Return". You may also email us at info@riddhainterio.com with your order ID and photos of the issue. Our team will respond within 24 hours.',
  },
  {
    title: "4. Return Shipping",
    content:
      "For defective or incorrect items, return shipping is covered by Riddha Interior Mart. For change-of-mind returns (where applicable), the customer bears the shipping cost.",
  },
  {
    title: "5. Inspection & Processing",
    content:
      "Returned items are inspected upon receipt. If the return is approved, the refund process will begin within 3 business days. You will be notified via email once the refund has been initiated.",
  },
];

const Returns = () => {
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
          <ProfileBreadcrumb currentLabel="Returns Policy" />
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
            <FiRotateCcw className="h-4 w-4" />
            <span className="text-[11px] uppercase tracking-[0.2em] font-bold">
              Policies
            </span>
          </div>
          <h1 className="text-2xl md:text-3xl font-display font-bold tracking-tight text-deep-espresso">
            Returns Policy
          </h1>
          <p className="text-deep-espresso/60 text-sm font-normal leading-relaxed max-w-2xl">
            We want you to be completely satisfied with your purchase.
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
              <h3 className="text-base font-display font-bold text-deep-espresso mb-1.5">
                {section.title}
              </h3>
              <p className="text-deep-espresso/70 text-xs sm:text-sm font-normal leading-relaxed">
                {section.content}
              </p>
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
          <Link
            to="/policies/cancellation"
            className="text-warm-sand font-bold hover:text-dusty-cocoa transition-colors"
          >
            Cancellation Policy →
          </Link>
          <Link
            to="/policies/refund"
            className="text-warm-sand font-bold hover:text-dusty-cocoa transition-colors"
          >
            Refund Policy →
          </Link>
        </motion.div>
      </div>
    </motion.div>
  );
};

export default Returns;
