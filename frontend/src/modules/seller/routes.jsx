import React from 'react';
import { Routes, Route } from 'react-router-dom';
import SellerLayout from './components/SellerLayout';
import { SellerProvider } from './data/SellerContext';
const Dashboard = React.lazy(() => import('./pages/Dashboard'));
const SalesAnalytics = React.lazy(() => import('./pages/SalesAnalytics'));
const BusinessPerformance = React.lazy(() => import('./pages/BusinessPerformance'));
const UpcomingSettlements = React.lazy(() => import('./pages/UpcomingSettlements'));
const RecentActivity = React.lazy(() => import('./pages/RecentActivity'));
const BrowseCatalog = React.lazy(() => import('./pages/BrowseCatalog'));
const AddProduct = React.lazy(() => import('./pages/AddProduct'));
const MyProducts = React.lazy(() => import('./pages/MyProducts'));
const Orders = React.lazy(() => import('./pages/Orders'));
const DeliveryShippingPage = React.lazy(() => import('./pages/DeliveryShippingPage'));
const AssignDeliveryBoy = React.lazy(() => import('./pages/AssignDeliveryBoy'));
const DeliveryStaffPage = React.lazy(() => import('./pages/DeliveryStaffPage'));
const SellerAccountPage = React.lazy(() => import('./pages/SellerAccountPage'));
const Taxes = React.lazy(() => import('./pages/Taxes'));
const StockManagement = React.lazy(() => import('./pages/StockManagement'));
const Wallet = React.lazy(() => import('./pages/Wallet'));
const SalesReport = React.lazy(() => import('./pages/SalesReport'));
const ReturnOrders = React.lazy(() => import('./pages/ReturnOrders'));
const OrderDetail = React.lazy(() => import('./pages/OrderDetail'));
const SellerLogin = React.lazy(() => import('./pages/SellerLogin'));
const SellerLoginForm = React.lazy(() => import('./pages/SellerLoginForm'));
const SellerSignup = React.lazy(() => import('./pages/SellerSignup'));
const SellerProfile = React.lazy(() => import('./pages/SellerProfile'));
const OrderTracking = React.lazy(() => import('./pages/OrderTracking'));
const Notifications = React.lazy(() => import('./pages/Notifications'));
const BulkProductUpload = React.lazy(() => import('./pages/BulkProductUpload'));
const SellerJoin = React.lazy(() => import('./pages/SellerJoin'));
const SellerReviews = React.lazy(() => import('./pages/Reviews'));
const Recommendation = React.lazy(() => import('./pages/Recommendation'));
const Customers = React.lazy(() => import('./pages/Customers'));
const Marketing = React.lazy(() => import('./pages/Marketing'));
const HelpCenter = React.lazy(() => import('./pages/HelpCenter'));
const SellerModulePlaceholder = React.lazy(() => import('./pages/SellerModulePlaceholder'));
const SellerTerms = React.lazy(() => import('./pages/SellerTerms'));
const SellerBulkOrders = React.lazy(() => import('./pages/SellerBulkOrders'));
const AdvertisementPlans = React.lazy(() => import('./pages/AdvertisementPlans'));
const MyAdvertisements = React.lazy(() => import('./pages/MyAdvertisements'));
const CategoryBannerAds = React.lazy(() => import('./pages/CategoryBannerAds'));
const SellerAIContentGeneratorPage = React.lazy(() => import('../user/pages/SellerAIContentGeneratorPage'));
const OffersListPage = React.lazy(() => import('./pages/OffersListPage'));
const OfferFormPage = React.lazy(() => import('./pages/OfferFormPage'));
// Requirement A — RFQ inbox and sample queue
const SellerRFQs = React.lazy(() => import('./pages/SellerRFQs'));
const SellerSamples = React.lazy(() => import('./pages/SellerSamples'));
const SellerBOQRequests = React.lazy(() => import('./pages/SellerBOQRequests'));

const SellerRoutes = () => {
  return (
    <SellerProvider>
      <Routes>
      <Route path="/join" element={<SellerJoin />} />
      <Route path="/login" element={<SellerLogin />} />
      <Route path="/login-form" element={<SellerLoginForm />} />
      <Route path="/signup" element={<SellerSignup />} />
      <Route path="/terms" element={<SellerTerms />} />
      <Route element={<SellerLayout />}>
        <Route index element={<Dashboard />} />
        <Route path="/dashboard" element={<Dashboard />} />
        <Route path="/dashboard/sales-analytics" element={<SalesAnalytics />} />
        <Route path="/dashboard/business-performance" element={<BusinessPerformance />} />
        <Route path="/dashboard/upcoming-settlements" element={<UpcomingSettlements />} />
        <Route path="/dashboard/recent-activity" element={<RecentActivity />} />
        <Route path="/orders" element={<Orders statusFilter="All" />} />
        <Route path="/orders/new" element={<Orders statusFilter="Pending" />} />
        <Route path="/orders/processing" element={<Orders statusFilter="Processing" />} />
        <Route path="/orders/ready-for-dispatch" element={<Orders statusFilter="Packed" />} />
        <Route path="/orders/shipped" element={<Orders statusFilter="Shipped" />} />
        <Route path="/orders/delivered" element={<Orders statusFilter="Delivered" />} />
        <Route path="/orders/cancelled" element={<Orders statusFilter="Cancelled" />} />
        <Route path="/orders/details" element={<Orders statusFilter="All" isDetailsHub />} />
        <Route path="/orders/track" element={<OrderTracking />} />
        <Route path="/delivery/pending-dispatch" element={<DeliveryShippingPage mode="pending-dispatch" />} />
        <Route path="/delivery/shipping-details" element={<DeliveryShippingPage mode="shipping-details" />} />
        <Route path="/delivery/history" element={<DeliveryShippingPage mode="delivery-history" />} />
        <Route path="/delivery/failed" element={<DeliveryShippingPage mode="failed-delivery" />} />
        <Route path="/delivery/proof-of-delivery" element={<DeliveryShippingPage mode="proof-of-delivery" />} />
        <Route path="/assign-delivery" element={<AssignDeliveryBoy />} />
        <Route path="/delivery-staff" element={<DeliveryStaffPage />} />
        <Route path="/account" element={<SellerAccountPage />} />
        <Route path="/orders/:id" element={<OrderDetail />} />
        <Route path="product/add" element={<AddProduct />} />
        <Route path="add-product" element={<AddProduct />} />
        <Route path="edit-product/:id" element={<AddProduct />} />
        <Route path="product/list" element={<MyProducts statusFilter="all" />} />
        <Route path="my-products" element={<MyProducts statusFilter="all" />} />
        <Route path="/products/pending" element={<MyProducts statusFilter="pending" />} />
        <Route path="/products/approved" element={<MyProducts statusFilter="approved" />} />
        <Route path="/products/rejected" element={<MyProducts statusFilter="rejected" />} />
        <Route path="product/taxes" element={<Taxes />} />
        <Route path="/product/stock" element={<StockManagement />} />
        <Route path="/stock-management" element={<StockManagement />} />
        <Route path="/products/stock-alerts" element={<StockManagement alertsOnly />} />
        <Route path="/wallet" element={<Wallet />} />
        <Route path="/reports/sales" element={<SalesReport />} />
        {/* 06. My Earnings & Payments */}
        <Route path="/earnings/overview" element={<SellerModulePlaceholder group="My Earnings & Payments" title="Earnings Overview" quickLink="/seller/wallet" quickLabel="Open Wallet" />} />
        <Route path="/earnings/orders" element={<SellerModulePlaceholder group="My Earnings & Payments" title="Order-wise Earnings" quickLink="/seller/orders" quickLabel="View Orders" />} />
        <Route path="/earnings/pending" element={<SellerModulePlaceholder group="My Earnings & Payments" title="Pending Earnings" quickLink="/seller/wallet" quickLabel="Open Wallet" />} />
        <Route path="/earnings/eligible" element={<SellerModulePlaceholder group="My Earnings & Payments" title="Eligible Earnings" quickLink="/seller/wallet" quickLabel="Open Wallet" />} />
        <Route path="/earnings/on-hold" element={<SellerModulePlaceholder group="My Earnings & Payments" title="On Hold" quickLink="/seller/wallet" quickLabel="Open Wallet" />} />
        <Route path="/earnings/commission" element={<SellerModulePlaceholder group="My Earnings & Payments" title="Commission & Fees" quickLink="/seller/account" quickLabel="Account & P&L" />} />
        <Route path="/earnings/return-deductions" element={<SellerModulePlaceholder group="My Earnings & Payments" title="Return Deductions" quickLink="/seller/returns/charges" quickLabel="Return Charges" />} />
        <Route path="/earnings/loss-recovery" element={<SellerModulePlaceholder group="My Earnings & Payments" title="Loss Recovery" />} />
        <Route path="/earnings/adjustments" element={<SellerModulePlaceholder group="My Earnings & Payments" title="Adjustments" />} />
        <Route path="/earnings/payment-history" element={<SellerModulePlaceholder group="My Earnings & Payments" title="Payment History" quickLink="/seller/wallet" quickLabel="Open Wallet" />} />
        {/* 07. Settlement & Payouts */}
        <Route path="/settlements/overview" element={<SellerModulePlaceholder group="Settlement & Payouts" title="Settlement Overview" quickLink="/seller/dashboard/upcoming-settlements" quickLabel="Upcoming Settlements" />} />
        <Route path="/settlements/upcoming" element={<SellerModulePlaceholder group="Settlement & Payouts" title="Upcoming Settlements" quickLink="/seller/dashboard/upcoming-settlements" quickLabel="View Upcoming" />} />
        <Route path="/settlements/history" element={<SellerModulePlaceholder group="Settlement & Payouts" title="Settlement History" quickLink="/seller/wallet" quickLabel="Open Wallet" />} />
        <Route path="/settlements/details" element={<SellerModulePlaceholder group="Settlement & Payouts" title="Settlement Details" />} />
        <Route path="/settlements/payout-history" element={<SellerModulePlaceholder group="Settlement & Payouts" title="Payout History" quickLink="/seller/wallet" quickLabel="Open Wallet" />} />
        <Route path="/settlements/receipts" element={<SellerModulePlaceholder group="Settlement & Payouts" title="Receipts" />} />
        <Route path="/settlements/failed" element={<SellerModulePlaceholder group="Settlement & Payouts" title="Failed Payments" />} />
        <Route path="/settlements/bank-details" element={<SellerModulePlaceholder group="Settlement & Payouts" title="Bank Details" quickLink="/seller/store/kyc" quickLabel="Manage Bank KYC" />} />
        {/* 08. Profit & Loss */}
        <Route path="/pnl/gross-sales" element={<SellerModulePlaceholder group="Profit & Loss" title="Gross Sales" quickLink="/seller/account" quickLabel="Account & P&L" />} />
        <Route path="/pnl/net-sales" element={<SellerModulePlaceholder group="Profit & Loss" title="Net Sales" quickLink="/seller/account" quickLabel="Account & P&L" />} />
        <Route path="/pnl/commission" element={<SellerModulePlaceholder group="Profit & Loss" title="Commission" quickLink="/seller/account" quickLabel="Account & P&L" />} />
        <Route path="/pnl/returns-losses" element={<SellerModulePlaceholder group="Profit & Loss" title="Returns & Losses" />} />
        <Route path="/pnl/product-cost" element={<SellerModulePlaceholder group="Profit & Loss" title="Product Cost" />} />
        <Route path="/pnl/expenses" element={<SellerModulePlaceholder group="Profit & Loss" title="Expenses" />} />
        <Route path="/pnl/net-profit" element={<SellerModulePlaceholder group="Profit & Loss" title="Net Profit" quickLink="/seller/account" quickLabel="Account & P&L" />} />
        <Route path="/pnl/monthly" element={<SellerModulePlaceholder group="Profit & Loss" title="Monthly P&L" quickLink="/seller/account" quickLabel="Account & P&L" />} />
        {/* 09. Reports & Documents */}
        <Route path="/reports/earnings" element={<SellerModulePlaceholder group="Reports & Documents" title="Earnings Reports" />} />
        <Route path="/reports/settlements" element={<SellerModulePlaceholder group="Reports & Documents" title="Settlement Reports" />} />
        <Route path="/reports/deductions" element={<SellerModulePlaceholder group="Reports & Documents" title="Deduction Reports" />} />
        <Route path="/reports/returns" element={<SellerModulePlaceholder group="Reports & Documents" title="Return Reports" />} />
        <Route path="/reports/tax" element={<SellerModulePlaceholder group="Reports & Documents" title="Tax Reports" quickLink="/seller/product/taxes" quickLabel="Tax Settings" />} />
        <Route path="/reports/invoices" element={<SellerModulePlaceholder group="Reports & Documents" title="Invoices" quickLink="/seller/orders" quickLabel="View Orders" />} />
        <Route path="/reports/statements" element={<SellerModulePlaceholder group="Reports & Documents" title="Download Statements" />} />
        <Route path="/return" element={<ReturnOrders mode="requests" />} />
        <Route path="/returns/approved" element={<ReturnOrders mode="approved" />} />
        <Route path="/returns/in-transit" element={<ReturnOrders mode="in-transit" />} />
        <Route path="/returns/returned" element={<ReturnOrders mode="returned" />} />
        <Route path="/returns/inspection" element={<ReturnOrders mode="inspection" />} />
        <Route path="/returns/charges" element={<ReturnOrders mode="charges" />} />
        <Route path="/returns/refund-history" element={<ReturnOrders mode="refund-history" />} />
        <Route path="/returns/replacement" element={<ReturnOrders mode="replacement" />} />
        <Route path="/returns/disputes" element={<ReturnOrders mode="disputes" />} />
        <Route path="/catalog" element={<BrowseCatalog />} />
        <Route path="/profile" element={<SellerProfile activeSection="store-profile" />} />
        <Route path="/store/business-info" element={<SellerProfile activeSection="business-info" />} />
        <Route path="/store/kyc" element={<SellerProfile activeSection="kyc" />} />
        <Route path="/store/gst-pan" element={<SellerProfile activeSection="gst-pan" />} />
        <Route path="/store/policies" element={<SellerProfile activeSection="policies" />} />
        <Route path="/notifications" element={<Notifications />} />
        <Route path="/reviews" element={<SellerReviews />} />
        <Route path="/bulk-upload" element={<BulkProductUpload />} />
        <Route path="/recommendations" element={<Recommendation />} />
        <Route path="/customers" element={<Customers />} />
        <Route path="/marketing" element={<Marketing />} />
        <Route path="/help" element={<HelpCenter mode="help-center" />} />
        <Route path="/support/raise-ticket" element={<HelpCenter mode="raise-ticket" />} />
        <Route path="/support/payment-complaints" element={<HelpCenter mode="payment-complaints" />} />
        <Route path="/support/return-complaints" element={<HelpCenter mode="return-complaints" />} />
        <Route path="/support/financial-disputes" element={<HelpCenter mode="financial-disputes" />} />
        <Route path="/support/account-security" element={<HelpCenter mode="account-security" />} />
        <Route path="/bulk-orders" element={<SellerBulkOrders />} />
        <Route path="/rfqs" element={<SellerRFQs />} />
        <Route path="/boq-requests" element={<SellerBOQRequests />} />
        <Route path="/samples" element={<SellerSamples />} />
        <Route path="/advertisement-plans" element={<AdvertisementPlans />} />
        <Route path="/my-advertisements" element={<MyAdvertisements />} />
        <Route path="/category-banner-ads" element={<CategoryBannerAds />} />
        <Route path="/content-generator" element={<SellerAIContentGeneratorPage />} />
        <Route path="/offers" element={<OffersListPage />} />
        <Route path="/offers/type/:typeSlug" element={<OffersListPage />} />
        <Route path="/offers/add" element={<OfferFormPage />} />
        <Route path="/offers/edit/:id" element={<OfferFormPage />} />
      </Route>
    </Routes>
  </SellerProvider>
  );
};

export default SellerRoutes;
