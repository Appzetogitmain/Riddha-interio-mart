import React, { useState, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import PageWrapper from '../components/PageWrapper';
import {
  Search,
  AlertCircle,
  RefreshCcw,
  Package,
  ArrowDownCircle,
  CheckCircle2,
  Filter,
  ChevronDown,
  ArrowRight,
  Plus,
  Zap,
  TrendingDown,
  BarChart3,
  X,
  Check,
  Download,
  ShoppingBag,
  TrendingUp,
  Pencil,
  Trash2
} from 'lucide-react';
import api from '../../../shared/utils/api';
import { motion, AnimatePresence } from 'framer-motion';
import toast from 'react-hot-toast';
import Pagination, { usePagination } from '../../../shared/components/Pagination';
import { showConfirmModal } from '../../../shared/components/GlobalDialogProvider';

const StockManagement = ({ alertsOnly = false }) => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const targetProductId = searchParams.get('productId') || '';
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [filter, setFilter] = useState(alertsOnly ? 'alerts' : 'all'); // all, alerts, in, low, out
  const [sortBy, setSortBy] = useState(alertsOnly ? 'low_stock' : 'default'); // default | most_ordered | best_selling | low_stock
  const [activeView, setActiveView] = useState('table'); // 'table' | 'report'
  const [stockEdit, setStockEdit] = useState({ id: null, value: '' }); // inline stock edit

  useEffect(() => {
    setFilter(alertsOnly ? 'alerts' : 'all');
    setSortBy(alertsOnly ? 'low_stock' : 'default');
  }, [alertsOnly]);

  useEffect(() => {
    fetchStockData();
  }, []);

  useEffect(() => {
    if (!targetProductId || products.length === 0) return;
    const target = products.find((p) => String(p._id) === String(targetProductId));
    if (!target) return;
    setActiveView('table');
    setFilter('all');
    setSearchTerm(target.sku || target.name || '');
    setStockEdit({ id: target._id, value: String(target.countInStock ?? '') });
  }, [targetProductId, products]);

  const handleDeleteProduct = async (productId) => {
    const ok = await showConfirmModal('Are you sure you want to delete this product?', {
      title: 'Delete Product',
      confirmText: 'Delete',
      variant: 'danger',
    });
    if (!ok) return;
    try {
      await api.delete(`/products/${productId}`);
      setProducts((prev) => prev.filter((p) => (p._id || p.id) !== productId));
      toast.success('Product deleted successfully!');
    } catch (err) {
      console.error('Delete failed:', err);
      toast.error(err.response?.data?.message || 'Failed to delete product.');
    }
  };

  const handleStockUpdate = async (productId) => {
    const qty = Number(stockEdit.value);
    if (isNaN(qty) || qty < 0) { toast.error('Enter a valid quantity'); return; }
    try {
      await api.patch(`/products/${productId}`, { countInStock: qty });
      setProducts(prev => prev.map(p => p._id === productId ? { ...p, countInStock: qty } : p));
      setStockEdit({ id: null, value: '' });
      toast.success('Stock updated');
    } catch {
      toast.error('Failed to update stock');
    }
  };

  const fetchStockData = async (isManualRefresh = false) => {
    try {
      setLoading(true);
      const response = await api.get('/auth/seller/stock-status');
      setProducts(response.data.data || []);
      if (isManualRefresh) {
        toast.success('Inventory synced successfully', { icon: '🔄' });
      }
    } catch (err) {
      console.error('Failed to fetch stock data:', err);
      if (isManualRefresh) {
        toast.error('Failed to sync inventory');
      }
    } finally {
      setLoading(false);
    }
  };

  const filteredProducts = products
    .filter(p => {
      const matchesSearch = p.name.toLowerCase().includes(searchTerm.toLowerCase()) || 
                           p.sku?.toLowerCase().includes(searchTerm.toLowerCase());
      
      if (filter === 'alerts') return matchesSearch && p.countInStock <= 10;
      if (filter === 'in') return matchesSearch && p.countInStock > 10;
      if (filter === 'low') return matchesSearch && p.countInStock > 0 && p.countInStock <= 10;
      if (filter === 'out') return matchesSearch && p.countInStock === 0;
      return matchesSearch;
    })
    .sort((a, b) => {
      if (sortBy === 'most_ordered') return (b.orderCount || 0) - (a.orderCount || 0);
      if (sortBy === 'best_selling') return (b.unitsSold || 0) - (a.unitsSold || 0) || (b.salesRevenue || 0) - (a.salesRevenue || 0);
      if (sortBy === 'low_stock') return (a.countInStock || 0) - (b.countInStock || 0);
      return 0;
    });

  const stats = {
    totalItems: products.length,
    totalAvailableStock: products.reduce((sum, p) => sum + Number(p.countInStock || 0), 0),
    totalOrdersReceived: products.reduce((sum, p) => sum + Number(p.orderCount || 0), 0),
    totalUnitsSold: products.reduce((sum, p) => sum + Number(p.unitsSold || 0), 0),
    totalSalesRevenue: products.reduce((sum, p) => sum + Number(p.salesRevenue || 0), 0),
    lowStock: products.filter(p => p.countInStock > 0 && p.countInStock <= 10).length,
    outOfStock: products.filter(p => p.countInStock === 0).length,
  };

  const topDemandProducts = React.useMemo(
    () => [...products].sort((a, b) => (b.orderCount || 0) - (a.orderCount || 0) || (b.unitsSold || 0) - (a.unitsSold || 0)).slice(0, 8),
    [products]
  );

  const restockPriorityProducts = React.useMemo(
    () => products
      .filter((p) => (p.countInStock || 0) <= 10)
      .sort((a, b) => (b.orderCount || 0) - (a.orderCount || 0) || (a.countInStock || 0) - (b.countInStock || 0))
      .slice(0, 8),
    [products]
  );

  const handleExportCsv = () => {
    const headers = ['Product Name', 'SKU', 'Category', 'Available Stock', 'Orders Received', 'Sold Quantity', 'Sales Revenue (INR)', 'Status'];
    const rows = filteredProducts.map((p) => {
      const status = p.countInStock === 0 ? 'Out of Stock' : p.countInStock <= 10 ? 'Low Stock' : 'In Stock';
      return [
        `"${String(p.name || '').replace(/"/g, '""')}"`,
        `"${String(p.sku || 'N/A').replace(/"/g, '""')}"`,
        `"${String(p.category || '').replace(/"/g, '""')}"`,
        p.countInStock || 0,
        p.orderCount || 0,
        p.unitsSold || 0,
        p.salesRevenue || 0,
        status,
      ].join(',');
    });
    const csv = [headers.join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `seller-stock-demand-report-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success('Stock & sales report exported');
  };

  const { pageItems: pagedFilteredProducts, paginationProps: pagerFilteredProducts } = usePagination(filteredProducts, 10);
  return (
    <PageWrapper>
      <div className="w-full space-y-8">
        
        {/* Header Section */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-1">
            <p className="text-[10px] font-black uppercase tracking-[0.2em] text-seller-primary">
              Products • {alertsOnly ? 'Stock Alerts' : 'Inventory'}
            </p>
            <h1 className="text-xl md:text-2xl font-bold text-slate-900 tracking-tight">
              {alertsOnly ? 'Stock Alerts' : 'Inventory Management'}
            </h1>
            <p className="text-sm font-medium text-slate-500">
              {alertsOnly
                ? 'Monitor low-stock (1–10 units) and out-of-stock products requiring immediate restock'
                : 'Track available stock, orders received, sold quantities, out-of-stock items, and demand reports'}
            </p>
          </div>
          
          <div className="flex flex-wrap items-center gap-2.5">
             <button
               type="button"
               onClick={handleExportCsv}
               className="flex items-center gap-2 px-4 py-2.5 bg-white border border-slate-200 rounded-xl font-semibold text-xs text-slate-700 hover:bg-slate-50 transition-all shadow-sm cursor-pointer"
             >
               <Download size={16} /> Export CSV
             </button>
             <button
               type="button"
               onClick={() => navigate('/seller/reports/sales')}
               className="flex items-center gap-2 px-4 py-2.5 bg-white border border-slate-200 rounded-xl font-semibold text-xs text-slate-700 hover:bg-slate-50 transition-all shadow-sm cursor-pointer"
             >
               <BarChart3 size={16} className="text-[#189D91]" /> Full Sales Report
             </button>
             <button 
               onClick={() => fetchStockData(true)}
               disabled={loading}
               className={`p-2.5 bg-white border border-slate-200 rounded-xl transition-all shadow-sm ${loading ? 'opacity-50 cursor-not-allowed' : 'text-slate-600 hover:bg-slate-50 hover:text-[#189D91]'}`}
               title="Refresh Inventory"
             >
               <RefreshCcw size={18} className={loading ? 'animate-spin text-[#189D91]' : ''} />
             </button>
             <button 
               onClick={() => navigate('/seller/product/add')}
               className="flex items-center gap-2 px-5 py-2.5 bg-[#189D91] text-white rounded-xl font-semibold text-xs hover:bg-[#138278] transition-all shadow-md cursor-pointer">
               <Plus size={16} />
               Add Product
             </button>
          </div>
        </div>

        {/* Inventory KPI Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <button
            type="button"
            onClick={() => setFilter('all')}
            className="text-left bg-white p-5 rounded-2xl border border-slate-200 shadow-sm flex items-center gap-4 hover:shadow-md transition-all cursor-pointer"
          >
            <div className="w-12 h-12 bg-teal-50 rounded-2xl flex items-center justify-center text-[#189D91] shrink-0">
              <Package size={22} />
            </div>
            <div>
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Available Stock</p>
              <h3 className="text-xl font-bold text-slate-900 mt-0.5">{stats.totalAvailableStock.toLocaleString('en-IN')} Units</h3>
              <p className="text-[11px] text-slate-500">{stats.totalItems} products</p>
            </div>
          </button>

          <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm flex items-center gap-4">
            <div className="w-12 h-12 bg-emerald-50 rounded-2xl flex items-center justify-center text-emerald-600 shrink-0">
              <TrendingUp size={22} />
            </div>
            <div>
              <p className="text-[10px] font-bold uppercase tracking-wider text-emerald-600/80">Sold &amp; Orders</p>
              <h3 className="text-xl font-bold text-slate-900 mt-0.5">{stats.totalUnitsSold.toLocaleString('en-IN')} Sold</h3>
              <p className="text-[11px] text-slate-500">{stats.totalOrdersReceived} orders · ₹{stats.totalSalesRevenue.toLocaleString('en-IN')}</p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setFilter('low')}
            className="text-left bg-white p-5 rounded-2xl border border-slate-200 shadow-sm flex items-center gap-4 hover:shadow-md transition-all border-l-4 border-l-amber-500 cursor-pointer"
          >
            <div className="w-12 h-12 bg-amber-50 rounded-2xl flex items-center justify-center text-amber-600 shrink-0">
              <Zap size={22} />
            </div>
            <div>
              <p className="text-[10px] font-bold uppercase tracking-wider text-amber-600/80">Low Stock Alerts</p>
              <h3 className="text-xl font-bold text-amber-600 mt-0.5">{stats.lowStock}</h3>
              <p className="text-[11px] text-slate-500">1–10 units left</p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => setFilter('out')}
            className="text-left bg-white p-5 rounded-2xl border border-slate-200 shadow-sm flex items-center gap-4 hover:shadow-md transition-all border-l-4 border-l-red-500 cursor-pointer"
          >
            <div className="w-12 h-12 bg-red-50 rounded-2xl flex items-center justify-center text-red-600 shrink-0">
              <TrendingDown size={22} />
            </div>
            <div>
              <p className="text-[10px] font-bold uppercase tracking-wider text-red-600/80">Out of Stock</p>
              <h3 className="text-xl font-bold text-red-600 mt-0.5">{stats.outOfStock}</h3>
              <p className="text-[11px] text-slate-500">0 units available</p>
            </div>
          </button>
        </div>

        {/* View Tabs: Stock & Sales Table vs Demand & Performance Report */}
        <div className="flex items-center gap-2 bg-slate-100 p-1 rounded-xl w-fit border border-slate-200">
          <button
            type="button"
            onClick={() => setActiveView('table')}
            className={`px-4 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer ${
              activeView === 'table' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-800'
            }`}
          >
            Stock &amp; Product Sales
          </button>
          <button
            type="button"
            onClick={() => setActiveView('report')}
            className={`px-4 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer ${
              activeView === 'report' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-800'
            }`}
          >
            Demand &amp; Performance Report
          </button>
        </div>

          {activeView === 'report' ? (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Top Demanded Products */}
              <div className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden">
                <div className="px-6 py-4 border-b border-slate-100 bg-slate-50/60 flex items-center justify-between">
                  <div>
                    <h3 className="text-sm font-bold text-slate-900">Top Demanded Products</h3>
                    <p className="text-[11px] text-slate-500">Ranked by orders received &amp; units sold</p>
                  </div>
                  <TrendingUp size={18} className="text-[#189D91]" />
                </div>
                <div className="divide-y divide-slate-100">
                  {topDemandProducts.length === 0 ? (
                    <div className="py-12 text-center text-xs text-slate-400">No product demand data yet.</div>
                  ) : (
                    topDemandProducts.map((p, idx) => {
                      const maxOrders = Math.max(1, topDemandProducts[0]?.orderCount || 1);
                      const pct = Math.round(((p.orderCount || 0) / maxOrders) * 100);
                      return (
                        <div key={p._id} className="px-6 py-3.5 space-y-2">
                          <div className="flex items-center justify-between gap-3">
                            <div className="min-w-0">
                              <p className="text-xs font-bold text-slate-900 truncate">
                                #{idx + 1} {p.name}
                              </p>
                              <p className="text-[10px] text-slate-500">
                                {p.orderCount || 0} orders · {p.unitsSold || 0} sold · Stock: {p.countInStock || 0}
                              </p>
                            </div>
                            <span className="text-xs font-bold text-[#189D91] shrink-0">
                              ₹{Number(p.salesRevenue || 0).toLocaleString('en-IN')}
                            </span>
                          </div>
                          <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
                            <div className="h-full bg-[#189D91] rounded-full" style={{ width: `${pct}%` }} />
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>

              {/* Restock Priority (Out of Stock & Low Stock) */}
              <div className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden">
                <div className="px-6 py-4 border-b border-slate-100 bg-slate-50/60 flex items-center justify-between">
                  <div>
                    <h3 className="text-sm font-bold text-slate-900">Restock Priority (Low &amp; Out of Stock)</h3>
                    <p className="text-[11px] text-slate-500">High-demand items needing immediate replenishment</p>
                  </div>
                  <AlertCircle size={18} className="text-rose-500" />
                </div>
                <div className="divide-y divide-slate-100">
                  {restockPriorityProducts.length === 0 ? (
                    <div className="py-12 text-center text-xs text-emerald-600 font-semibold">All products are well stocked!</div>
                  ) : (
                    restockPriorityProducts.map((p) => (
                      <div key={p._id} className="px-6 py-3.5 flex items-center justify-between gap-3">
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-slate-900 truncate">{p.name}</p>
                          <p className="text-[10px] text-slate-500">
                            {p.orderCount || 0} orders · {p.unitsSold || 0} sold · SKU: {p.sku || 'N/A'}
                          </p>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <span className={`px-2.5 py-1 rounded-full text-[10px] font-bold ${
                            p.countInStock === 0 ? 'bg-red-50 text-red-600' : 'bg-amber-50 text-amber-600'
                          }`}>
                            {p.countInStock === 0 ? 'Out of Stock' : `${p.countInStock} left`}
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              setActiveView('table');
                              setFilter(p.countInStock === 0 ? 'out' : 'low');
                              setStockEdit({ id: p._id, value: String(p.countInStock || 0) });
                            }}
                            className="px-2.5 py-1 rounded-lg bg-[#189D91] text-white text-[10px] font-bold hover:bg-[#138278] cursor-pointer"
                          >
                            Restock
                          </button>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          ) : (
          <>
          {/* Filters & Search Toolbar */}
        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm flex flex-col md:flex-row gap-4 items-center justify-between">
          <div className="flex items-center gap-2 w-full md:w-auto">
            <div className="relative flex-1 md:w-80">
              <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
              <input 
                type="text" 
                placeholder="Search products by name or SKU..." 
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-12 pr-4 py-3 bg-slate-50 border-none rounded-2xl text-sm font-semibold focus:ring-2 focus:ring-seller-primary/10 transition-all"
              />
            </div>
            <div className="hidden lg:flex items-center gap-1.5 px-4 py-2 bg-slate-50 rounded-xl border border-slate-100">
               <BarChart3 size={14} className="text-slate-400" />
               <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">{filteredProducts.length} results</span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              className="bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs font-semibold text-slate-700"
            >
              <option value="default">Sort: Latest</option>
              <option value="most_ordered">Most Ordered</option>
              <option value="best_selling">Best Selling (Units)</option>
              <option value="low_stock">Lowest Stock First</option>
            </select>

          <div className="flex items-center gap-1 bg-slate-100 p-1.5 rounded-2xl w-full md:w-auto overflow-x-auto no-scrollbar">
            {[
              { id: 'all', label: 'All Items', icon: Package },
              { id: 'in', label: 'In Stock', icon: CheckCircle2 },
              { id: 'low', label: 'Low Stock', icon: Zap },
              { id: 'out', label: 'Out of Stock', icon: TrendingDown },
            ].map((f) => (
              <button
                key={f.id}
                onClick={() => setFilter(f.id)}
                className={`flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-all ${filter === f.id ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
              >
                <f.icon size={14} />
                {f.label}
              </button>
            ))}
          </div>
          </div>
        </div>

        {/* Inventory List */}
        <div className="bg-white rounded-[2.5rem] border border-slate-200 shadow-sm overflow-hidden">
          {loading ? (
            <div className="py-24 text-center space-y-4">
               <div className="w-12 h-12 border-4 border-seller-light border-t-seller-primary rounded-full animate-spin mx-auto"></div>
               <p className="text-sm font-semibold text-slate-400 uppercase tracking-widest">Analyzing Stock Levels...</p>
            </div>
          ) : filteredProducts.length === 0 ? (
            <div className="py-24 text-center space-y-4">
              <div className="w-20 h-20 bg-slate-50 rounded-full flex items-center justify-center mx-auto text-slate-300">
                <Package size={40} />
              </div>
              <div>
                <h3 className="text-lg font-semibold text-slate-900">No inventory matches</h3>
                <p className="text-sm text-slate-500 mt-1 max-w-xs mx-auto">Try adjusting your filters or search terms to find specific stock items.</p>
              </div>
            </div>
          ) : (
            <>
            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead className="bg-slate-50/50 border-b border-slate-100">
                  <tr>
                    <th className="px-5 py-4 text-[11px] font-semibold text-slate-500 uppercase tracking-wider whitespace-nowrap">Product Details</th>
                    <th className="px-4 py-4 text-[11px] font-semibold text-slate-500 uppercase tracking-wider whitespace-nowrap">Category</th>
                    <th className="px-4 py-4 text-[11px] font-semibold text-slate-500 uppercase tracking-wider text-center whitespace-nowrap">Orders</th>
                    <th className="px-4 py-4 text-[11px] font-semibold text-slate-500 uppercase tracking-wider text-center whitespace-nowrap">Sold Qty</th>
                    <th className="px-4 py-4 text-[11px] font-semibold text-slate-500 uppercase tracking-wider text-right whitespace-nowrap">Sales Revenue</th>
                    <th className="px-4 py-4 text-[11px] font-semibold text-slate-500 uppercase tracking-wider text-center whitespace-nowrap">Status</th>
                    <th className="px-4 py-4 text-[11px] font-semibold text-slate-500 uppercase tracking-wider text-right whitespace-nowrap">Available Stock</th>
                    <th className="px-5 py-4 text-[11px] font-semibold text-slate-500 uppercase tracking-wider text-right whitespace-nowrap">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {pagedFilteredProducts.map((product) => {
                    const isLow = product.countInStock > 0 && product.countInStock <= 10;
                    const isOut = product.countInStock === 0;

                    return (
                      <tr key={product._id} className="hover:bg-slate-50/50 transition-colors group">
                        <td className="px-5 py-4">
                          <div className="flex items-center gap-3.5">
                            <div className="w-12 h-12 rounded-xl overflow-hidden border border-slate-200 shadow-sm shrink-0">
                              <img 
                                src={product.images?.[0] || 'https://via.placeholder.com/150'} 
                                alt={product.name} 
                                className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-700"
                              />
                            </div>
                            <div className="min-w-0 max-w-[220px]">
                              <p className="text-sm font-semibold text-slate-900 group-hover:text-seller-primary transition-colors truncate">{product.name}</p>
                              <div className="flex items-center gap-2 mt-1">
                                <span className="text-[11px] font-medium text-slate-500 bg-slate-100 px-2 py-0.5 rounded-md border border-slate-200 whitespace-nowrap">
                                  {product.sku || 'N/A'}
                                </span>
                                <span className="text-[11px] font-medium text-slate-400 truncate">
                                  {product.brand?.name || 'Store Brand'}
                                </span>
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-4 whitespace-nowrap">
                          <span className="text-xs font-medium text-slate-600 bg-slate-50 px-2.5 py-1 rounded-lg">{product.category}</span>
                        </td>
                        <td className="px-4 py-4 text-center whitespace-nowrap">
                          <span className="text-sm font-semibold text-slate-900">{product.orderCount || 0}</span>
                        </td>
                        <td className="px-4 py-4 text-center whitespace-nowrap">
                          <span className="text-sm font-semibold text-slate-800">{product.unitsSold || 0}</span>
                        </td>
                        <td className="px-4 py-4 text-right whitespace-nowrap">
                          <span className="text-sm font-semibold text-[#189D91]">
                            ₹{Number(product.salesRevenue || 0).toLocaleString('en-IN')}
                          </span>
                        </td>
                        <td className="px-4 py-4 text-center whitespace-nowrap">
                          <div className="flex justify-center">
                            {isOut ? (
                              <span className="inline-flex items-center gap-1.5 px-3 py-1 bg-red-50 text-red-600 rounded-full text-xs font-semibold border border-red-100 whitespace-nowrap shrink-0">
                                <span className="w-1.5 h-1.5 rounded-full bg-red-500 animate-pulse shrink-0" />
                                Out of Stock
                              </span>
                            ) : isLow ? (
                              <span className="inline-flex items-center gap-1.5 px-3 py-1 bg-amber-50 text-amber-600 rounded-full text-xs font-semibold border border-amber-100 whitespace-nowrap shrink-0">
                                <span className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-pulse shrink-0" />
                                Low Stock
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1.5 px-3 py-1 bg-emerald-50 text-emerald-600 rounded-full text-xs font-semibold border border-emerald-100 whitespace-nowrap shrink-0">
                                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 shrink-0" />
                                In Stock
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="px-4 py-4 text-right whitespace-nowrap">
                          <div className="inline-flex items-baseline gap-1.5">
                            <span className={`text-base font-bold tracking-tight ${isOut ? 'text-red-600' : isLow ? 'text-amber-600' : 'text-slate-900'}`}>
                              {product.countInStock}
                            </span>
                            <span className="text-xs font-medium text-slate-400">units</span>
                          </div>
                          {isLow && <p className="text-[11px] font-medium text-amber-600 mt-0.5 whitespace-nowrap">Needs Restock</p>}
                          {isOut && <p className="text-[11px] font-medium text-red-600 mt-0.5 whitespace-nowrap">Sold Out</p>}
                        </td>
                        <td className="px-5 py-4 text-right whitespace-nowrap">
                          {stockEdit.id === product._id ? (
                            <div className="flex items-center justify-end gap-1.5">
                              <input
                                type="number"
                                min="0"
                                value={stockEdit.value}
                                onChange={e => setStockEdit(s => ({ ...s, value: e.target.value }))}
                                onKeyDown={e => { if (e.key === 'Enter') handleStockUpdate(product._id); if (e.key === 'Escape') setStockEdit({ id: null, value: '' }); }}
                                autoFocus
                                className="w-20 px-2.5 py-1.5 text-sm font-semibold text-slate-900 bg-slate-50 border border-seller-primary/30 rounded-lg focus:outline-none focus:ring-2 focus:ring-seller-primary/20 text-right"
                              />
                              <button onClick={() => handleStockUpdate(product._id)} className="p-1.5 bg-emerald-500 text-white rounded-lg hover:bg-emerald-600 transition-colors shrink-0">
                                <Check size={14} />
                              </button>
                              <button onClick={() => setStockEdit({ id: null, value: '' })} className="p-1.5 bg-slate-100 text-slate-500 rounded-lg hover:bg-slate-200 transition-colors shrink-0">
                                <X size={14} />
                              </button>
                            </div>
                          ) : (
                            <div className="inline-flex items-center justify-end gap-1.5">
                              <button
                                type="button"
                                onClick={() => setStockEdit({ id: product._id, value: String(product.countInStock) })}
                                className="inline-flex items-center gap-1.5 px-3 py-2 bg-teal-50 text-[#189D91] border border-teal-100 rounded-xl hover:bg-[#189D91] hover:text-white transition-all text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                              >
                                <Plus size={14} className="shrink-0" /> Update Stock
                              </button>
                              <button
                                type="button"
                                onClick={() => navigate(`/seller/edit-product/${product._id || product.id}`)}
                                title="Edit Product"
                                className="p-2 bg-slate-50 text-slate-600 border border-slate-200 rounded-xl hover:bg-slate-800 hover:text-white hover:border-slate-800 transition-all shrink-0 cursor-pointer"
                              >
                                <Pencil size={14} />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteProduct(product._id || product.id)}
                                title="Delete Product"
                                className="p-2 bg-rose-50 text-rose-600 border border-rose-200 rounded-xl hover:bg-rose-600 hover:text-white hover:border-rose-600 transition-all shrink-0 cursor-pointer"
                              >
                                <Trash2 size={14} />
                              </button>
                            </div>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <Pagination {...pagerFilteredProducts} />
            </>
          )}
        </div>
        </>
        )}
        
        {/* Footer info */}
        <div className="flex items-center justify-between px-4 py-2 opacity-50">
           <p className="text-[10px] font-semibold uppercase tracking-widest text-slate-400">Merchant Inventory Management System v1.0</p>
           <div className="flex items-center gap-2">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
              <span className="text-[10px] font-semibold uppercase tracking-widest text-slate-400">Live Sync Active</span>
           </div>
        </div>
      </div>
    </PageWrapper>
  );
};

export default StockManagement;
