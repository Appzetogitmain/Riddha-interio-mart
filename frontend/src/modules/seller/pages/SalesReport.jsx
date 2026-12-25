import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { 
  BarChart3, 
  TrendingUp, 
  IndianRupee, 
  Package, 
  ArrowUpRight, 
  ArrowDownRight, 
  ShoppingBag,
  Download,
  Calendar,
  Filter,
  ArrowRight,
  Activity,
  ChevronLeft,
  ChevronRight,
  Search,
  MoreVertical,
  Plus,
  Database,
  ArrowUp,
  FileText,
  Star,
  Eye,
  X
} from 'lucide-react';
import PageWrapper from '../components/PageWrapper';
import { 
  AreaChart, 
  Area, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  LineChart,
  Line,
  Legend
} from 'recharts';
import { useNavigate } from 'react-router-dom';
import api from '../../../shared/utils/api';
import { toast } from 'react-hot-toast';

const COLORS = ['#E36666', '#9333EA', '#4F46E5', '#F59E0B', '#10B981', '#F43F5E', '#3B82F6', '#14B8A6'];

const SalesReport = () => {
  const navigate = useNavigate();
  const [activeMetric, setActiveMetric] = useState('sales');

  // Always open from the top of the page
  useEffect(() => { window.scrollTo({ top: 0, behavior: 'instant' }); }, []);
  
  const [loading, setLoading] = useState(true);
  const [chartData, setChartData] = useState([]);
  const [pieData, setPieData] = useState([]);
  const [bestSellers, setBestSellers] = useState([]);
  const [showReportModal, setShowReportModal] = useState(false);
  const [downloading, setDownloading] = useState(false);

  const handleGenerateReport = async () => {
    try {
      setDownloading(true);
      const xlsxModule = await import('xlsx');
      const XLSX = xlsxModule.default ?? xlsxModule;
      const wb = XLSX.utils.book_new();

      const trendExport = (chartData.length > 0 ? chartData : [{ name: 'No Data', sales: 0, revenue: 0, units: 0 }]).map(item => ({
        'Date Period': item.name,
        'Sales Count': item.sales,
        'Revenue (INR)': item.revenue,
        'Units Sold': item.units
      }));
      const wsTrends = XLSX.utils.json_to_sheet(trendExport);
      XLSX.utils.book_append_sheet(wb, wsTrends, "Sales & Revenue Trends");

      if (bestSellers.length > 0) {
        const productExport = bestSellers.map(item => ({
          'Product Name': item.name,
          'Total Revenue': item.price,
          'Quantity Sold': item.rating
        }));
        const wsProducts = XLSX.utils.json_to_sheet(productExport);
        XLSX.utils.book_append_sheet(wb, wsProducts, "Best Sellers");
      }

      const fileName = `Seller_Sales_Report_${new Date().toISOString().slice(0, 10)}.xlsx`;
      // Use base64 data URI instead of blob: URL so Android/Flutter WebView downloads succeed
      const base64 = XLSX.write(wb, { bookType: 'xlsx', type: 'base64' });
      const dataUri = `data:application/vnd.openxmlformats-officedocument.spreadsheetml.sheet;base64,${base64}`;
      const link = document.createElement('a');
      link.href = dataUri;
      link.download = fileName;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);

      toast.success("Sales report downloaded successfully!");
    } catch (err) {
      console.error('Failed to generate report:', err);
      toast.error('Failed to generate data report.');
    } finally {
      setDownloading(false);
    }
  };

  useEffect(() => {
    const fetchData = async () => {
      try {
        setLoading(true);
        const { data } = await api.get('/seller/analytics?timeRange=monthly');
        
        if (data.success && data.data) {
          const { revenueTrends, topProducts } = data.data;

          // Map revenue trends
          if (revenueTrends) {
            const mappedTrends = revenueTrends.map((t) => ({
              name: new Date(t.date).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
              sales: t.orders,
              revenue: t.revenue,
              units: t.orders
            }));
            setChartData(mappedTrends.length > 0 ? mappedTrends : [
              { name: 'No Data', sales: 0, revenue: 0, units: 0 }
            ]);
          }

          // Map top products for pie chart (Revenue distribution)
          if (topProducts) {
            const mappedPie = topProducts.map((p, idx) => ({
              name: p.name.length > 15 ? p.name.substring(0, 15) + '...' : p.name,
              value: p.totalRevenue,
              color: COLORS[idx % COLORS.length]
            }));
            setPieData(mappedPie);

            // Map best sellers list
            const mappedBest = topProducts.map((p, idx) => ({
              id: p._id || idx,
              name: p.name,
              price: `₹${p.totalRevenue.toLocaleString()}`,
              rating: p.totalQuantity, // Display quantity instead of rating
              image: p.image || 'https://via.placeholder.com/150'
            }));
            setBestSellers(mappedBest);
          }
        }
      } catch (err) {
        console.error('Failed to fetch sales report data:', err);
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, []);

  return (
    <PageWrapper>
      <div className="w-full pb-20 space-y-6">
        
        {/* Professional White Analytics Header */}
        <div className="bg-white p-6 pb-12 rounded-b-[2.5rem] -mx-4 md:-mx-0 md:rounded-[2.5rem] md:mt-4 border border-slate-100 shadow-2xl shadow-slate-200/40 relative overflow-hidden group">
           <div className="absolute top-0 right-0 w-64 h-64 bg-seller-primary/5 rounded-full blur-3xl -mr-32 -mt-32"></div>
           
           <div className="relative z-10 flex items-center justify-between mb-8">
              <button onClick={() => navigate(-1)} className="p-2 hover:bg-slate-50 rounded-full transition-colors text-slate-400">
                 <ChevronLeft size={24} />
              </button>
              <h1 className="text-xl md:text-2xl font-bold text-slate-900 tracking-tight">Merchant <span className="text-seller-primary font-semibold">Analytics</span></h1>
              <div className="w-10" />
           </div>
           
        </div>

        {/* Analytics Content */}
        <div className="px-4 md:px-0 -mt-8 space-y-6">
           
           {/* Line Chart Section */}
           <div className="bg-white rounded-[2.5rem] p-6 md:p-8 shadow-2xl shadow-slate-200/50 border border-slate-100 space-y-8">
              {/* Metric Toggles */}
              <div className="flex items-center gap-4 overflow-x-auto pb-2 no-scrollbar">
                 {[
                   { id: 'sales', label: 'Sales', color: 'bg-seller-primary' },
                   { id: 'revenue', label: 'Revenue', color: 'bg-purple-600' },
                   { id: 'units', label: 'Units Sold', color: 'bg-indigo-600' }
                 ].map(m => (
                   <button 
                     key={m.id}
                     onClick={() => setActiveMetric(m.id)}
                     className={`flex items-center gap-2 whitespace-nowrap transition-all ${activeMetric === m.id ? 'opacity-100 scale-105' : 'opacity-40 grayscale'}`}
                   >
                      <div className={`w-2 h-2 rounded-full ${m.color}`} />
                      <span className="text-[10px] font-black uppercase tracking-widest text-slate-900">{m.label}</span>
                   </button>
                 ))}
              </div>

              {/* Multi-Line Chart */}
              <div className="h-64 w-full">
                 <ResponsiveContainer width="100%" height="100%" minWidth={0} initialDimension={{ width: 320, height: 240 }}>
                    <AreaChart data={chartData}>
                       <defs>
                          <linearGradient id="colorMain" x1="0" y1="0" x2="0" y2="1">
                             <stop offset="5%" stopColor={activeMetric === 'sales' ? '#E36666' : activeMetric === 'revenue' ? '#9333EA' : '#4F46E5'} stopOpacity={0.2}/>
                             <stop offset="95%" stopColor={activeMetric === 'sales' ? '#E36666' : activeMetric === 'revenue' ? '#9333EA' : '#4F46E5'} stopOpacity={0}/>
                          </linearGradient>
                       </defs>
                       <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#F1F5F9" />
                       <XAxis 
                         dataKey="name" 
                         axisLine={false} 
                         tickLine={false} 
                         tick={{fontSize: 9, fontWeight: 800, fill: '#94A3B8'}} 
                         dy={10}
                       />
                       <YAxis 
                         axisLine={false} 
                         tickLine={false} 
                         tick={{fontSize: 9, fontWeight: 800, fill: '#94A3B8'}} 
                       />
                       <Tooltip 
                         contentStyle={{ borderRadius: '16px', border: 'none', boxShadow: '0 20px 25px -5px rgb(0 0 0 / 0.1)', fontWeight: '900', fontSize: '10px', textTransform: 'uppercase' }}
                       />
                       <Area 
                         type="monotone" 
                         dataKey={activeMetric} 
                         stroke={activeMetric === 'sales' ? '#E36666' : activeMetric === 'revenue' ? '#9333EA' : '#4F46E5'} 
                         strokeWidth={4}
                         fillOpacity={1} 
                         fill="url(#colorMain)" 
                         animationDuration={1500}
                       />
                       {/* Ghost lines for context */}
                       <Area type="monotone" dataKey="sales" stroke="#E36666" strokeWidth={2} fill="none" opacity={activeMetric === 'sales' ? 0 : 0.1} />
                       <Area type="monotone" dataKey="revenue" stroke="#9333EA" strokeWidth={2} fill="none" opacity={activeMetric === 'revenue' ? 0 : 0.1} />
                    </AreaChart>
                 </ResponsiveContainer>
              </div>
           </div>

           {/* Category Contribution (Donut Chart) */}
           <div className="bg-white rounded-[2.5rem] p-6 md:p-8 shadow-2xl shadow-slate-200/50 border border-slate-100">
              <h3 className="text-sm font-semibold uppercase tracking-widest text-slate-900 mb-6">Top Products Revenue</h3>
              <div className="flex flex-col md:flex-row items-center justify-between gap-8">
                 <div className="w-full h-48 md:h-56 max-w-[240px]">
                    <ResponsiveContainer width="100%" height="100%" minWidth={0} initialDimension={{ width: 320, height: 240 }}>
                       <PieChart>
                          <Pie
                            data={pieData}
                            cx="50%"
                            cy="50%"
                            innerRadius={60}
                            outerRadius={80}
                            paddingAngle={8}
                            dataKey="value"
                          >
                            {pieData.map((entry, index) => (
                              <Cell key={`cell-${index}`} fill={entry.color} strokeWidth={0} />
                            ))}
                          </Pie>
                          <Tooltip />
                       </PieChart>
                    </ResponsiveContainer>
                 </div>
                 
                 {/* Legend Custom */}
                 <div className="grid grid-cols-2 md:grid-cols-1 gap-4 w-full md:w-auto">
                    {pieData.map((item, i) => (
                       <div key={i} className="flex items-center gap-3">
                          <div className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: item.color }} />
                          <div className="space-y-0.5">
                             <p className="text-[10px] font-black text-slate-900 leading-none">{item.name}</p>
                             <p className="text-[8px] font-semibold text-slate-400 uppercase tracking-widest">₹{item.value.toLocaleString()} Sales</p>
                          </div>
                       </div>
                    ))}
                 </div>
              </div>
           </div>

           {/* Best Selling Products */}
           <div className="bg-white rounded-[2.5rem] p-6 md:p-8 shadow-2xl shadow-slate-200/50 border border-slate-100 space-y-6">
              <h3 className="text-sm font-semibold uppercase tracking-widest text-slate-900">Best-selling products</h3>
              
              <div className="space-y-4">
                 {bestSellers.map((product) => (
                    <motion.div 
                      whileHover={{ x: 5 }}
                      key={product.id} 
                      className="flex items-center justify-between p-3 rounded-3xl bg-slate-50/50 hover:bg-white border border-transparent hover:border-slate-100 transition-all group cursor-pointer"
                    >
                       <div className="flex items-center gap-4">
                          <div className="w-16 h-16 rounded-2xl overflow-hidden border border-slate-100 shadow-sm shrink-0">
                             <img src={product.image} alt="" className="w-full h-full object-cover transition-transform group-hover:scale-110" />
                          </div>
                          <div className="space-y-1">
                             <h4 className="text-sm font-semibold text-slate-900 leading-tight line-clamp-1">{product.name}</h4>
                             <p className="text-[10px] font-semibold text-slate-400 uppercase tracking-widest">Total {product.price}</p>
                             <div className="flex items-center gap-1.5 mt-1">
                                <Package size={10} className="text-amber-500" />
                                <span className="text-[10px] font-black text-slate-900">{product.rating} Sold</span>
                             </div>
                          </div>
                       </div>
                       <ChevronRight size={18} className="text-slate-300 group-hover:text-seller-primary group-hover:translate-x-1 transition-all" />
                    </motion.div>
                 ))}
              </div>
              
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowReportModal(true)}
                  className="w-full py-4 bg-white border-2 border-seller-primary text-seller-primary rounded-2xl font-black text-[10px] uppercase tracking-widest hover:bg-slate-50 transition-all inline-flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Eye size={15} />
                  View Complete Report
                </button>
                <button
                  type="button"
                  onClick={handleGenerateReport}
                  disabled={downloading}
                  className="w-full py-4 bg-seller-primary text-white rounded-2xl font-black text-[10px] uppercase tracking-widest shadow-xl shadow-seller-primary/20 hover:bg-seller-dark transition-all inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                >
                  <Download size={15} />
                  {downloading ? 'Downloading...' : 'Download Report (Excel)'}
                </button>
              </div>
           </div>

        </div>
      </div>

      {/* View Complete Report Modal */}
      {showReportModal && (
        <div
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setShowReportModal(false)}
        >
          <div
            className="bg-white rounded-3xl border border-slate-200 shadow-2xl w-full max-w-4xl max-h-[88vh] flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 py-4 border-b border-slate-100 bg-slate-50/70 flex items-center justify-between gap-4">
              <div>
                <h2 className="text-lg font-bold text-slate-900">Complete Sales Report</h2>
                <p className="text-xs text-slate-500">Monthly sales trends &amp; best-selling product performance</p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleGenerateReport}
                  disabled={downloading}
                  className="px-3.5 py-2 rounded-xl bg-[#189D91] hover:bg-[#14847a] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                >
                  <Download size={14} />
                  {downloading ? 'Downloading...' : 'Download Excel'}
                </button>
                <button
                  type="button"
                  onClick={() => setShowReportModal(false)}
                  className="p-2 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
                >
                  <X size={18} />
                </button>
              </div>
            </div>

            <div className="p-6 overflow-y-auto space-y-6">
              {/* Summary Cards */}
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200">
                  <p className="text-[10px] font-bold uppercase text-slate-400">Total Revenue</p>
                  <p className="text-xl font-black text-slate-900 mt-1">
                    ₹{chartData.reduce((acc, item) => acc + Number(item.revenue || 0), 0).toLocaleString('en-IN')}
                  </p>
                </div>
                <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200">
                  <p className="text-[10px] font-bold uppercase text-slate-400">Total Orders</p>
                  <p className="text-xl font-black text-slate-900 mt-1">
                    {chartData.reduce((acc, item) => acc + Number(item.sales || 0), 0)}
                  </p>
                </div>
                <div className="p-4 rounded-2xl bg-teal-50 border border-teal-200 col-span-2 sm:col-span-1">
                  <p className="text-[10px] font-bold uppercase text-[#0F766E]">Top Products Tracked</p>
                  <p className="text-xl font-black text-[#0F766E] mt-1">{bestSellers.length}</p>
                </div>
              </div>

              {/* Sales & Revenue Trends Table */}
              <div className="rounded-2xl border border-slate-200 overflow-hidden">
                <div className="px-4 py-3 bg-slate-50 border-b border-slate-200">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700">Sales &amp; Revenue Trends</h3>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead className="bg-slate-50 border-b border-slate-200 text-[10px] font-black uppercase text-slate-500">
                      <tr>
                        <th className="px-4 py-2.5">Date Period</th>
                        <th className="px-4 py-2.5 text-right">Sales Count</th>
                        <th className="px-4 py-2.5 text-right">Units Sold</th>
                        <th className="px-4 py-2.5 text-right">Revenue</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {chartData.map((row, idx) => (
                        <tr key={idx} className="hover:bg-slate-50/70">
                          <td className="px-4 py-2.5 font-semibold text-slate-800">{row.name}</td>
                          <td className="px-4 py-2.5 text-right text-slate-700">{row.sales}</td>
                          <td className="px-4 py-2.5 text-right text-slate-700">{row.units}</td>
                          <td className="px-4 py-2.5 text-right font-bold text-slate-900">₹{Number(row.revenue || 0).toLocaleString('en-IN')}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Best-Selling Products Table */}
              <div className="rounded-2xl border border-slate-200 overflow-hidden">
                <div className="px-4 py-3 bg-slate-50 border-b border-slate-200">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700">Best-Selling Products</h3>
                </div>
                {bestSellers.length === 0 ? (
                  <div className="py-8 text-center text-xs text-slate-500">No product sales recorded yet.</div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead className="bg-slate-50 border-b border-slate-200 text-[10px] font-black uppercase text-slate-500">
                        <tr>
                          <th className="px-4 py-2.5">Product</th>
                          <th className="px-4 py-2.5 text-right">Quantity Sold</th>
                          <th className="px-4 py-2.5 text-right">Total Revenue</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {bestSellers.map((p) => (
                          <tr key={p.id} className="hover:bg-slate-50/70">
                            <td className="px-4 py-2.5 font-semibold text-slate-800">{p.name}</td>
                            <td className="px-4 py-2.5 text-right text-slate-700">{p.rating}</td>
                            <td className="px-4 py-2.5 text-right font-bold text-slate-900">{p.price}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </PageWrapper>
  );
};

export default SalesReport;
