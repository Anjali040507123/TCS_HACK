import React, { useState, useEffect } from 'react';
import { useAuth } from '../../context/AuthContext';
import { AppShell } from '../../components/AppShell';
import { 
  BarChart, Bar, XAxis, YAxis, CartesianGrid, 
  Tooltip, ResponsiveContainer, PieChart, Pie, Cell 
} from 'recharts';
import { 
  Network, Users, Clock, AlertTriangle, ArrowUpRight, 
  TrendingUp, Loader2, Search, ArrowUpDown 
} from 'lucide-react';

export const NetworkOverview: React.FC = () => {
  const { apiRequest } = useAuth();
  
  const [kpis, setKpis] = useState<any | null>(null);
  const [comparisons, setComparisons] = useState<any[]>([]);
  const [bottlenecks, setBottlenecks] = useState<any[]>([]);
  const [digitalStats, setDigitalStats] = useState<any | null>(null);
  const [loading, setLoading] = useState(true);

  // Search & sorting
  const [searchTerm, setSearchTerm] = useState('');
  const [sortField, setSortField] = useState('averageWait');
  const [sortAsc, setSortAsc] = useState(false);

  useEffect(() => {
    const fetchAnalytics = async () => {
      try {
        const kRes = await apiRequest('/analytics/network-kpis');
        setKpis(kRes);

        const cRes = await apiRequest('/analytics/branch-comparison');
        setComparisons(cRes);

        const bRes = await apiRequest('/analytics/bottleneck-analytics');
        setBottlenecks(bRes.bottlenecks);

        const dRes = await apiRequest('/analytics/digital-redirection');
        setDigitalStats(dRes);
      } catch (err) {
        console.error('Failed to fetch admin network analytics:', err);
      } finally {
        setLoading(false);
      }
    };
    fetchAnalytics();
  }, []);

  const handleSort = (field: string) => {
    if (sortField === field) {
      setSortAsc(!sortAsc);
    } else {
      setSortField(field);
      setSortAsc(true);
    }
  };

  const sortedComparisons = [...comparisons]
    .filter(b => b.name.toLowerCase().includes(searchTerm.toLowerCase()) || b.code.toLowerCase().includes(searchTerm.toLowerCase()))
    .sort((x, y) => {
      let xVal = x[sortField];
      let yVal = y[sortField];

      if (typeof xVal === 'string') {
        xVal = xVal.toLowerCase();
        yVal = yVal.toLowerCase();
      }

      if (xVal < yVal) return sortAsc ? -1 : 1;
      if (xVal > yVal) return sortAsc ? 1 : -1;
      return 0;
    });

  const COLORS = ['#2563EB', '#3B82F6', '#60A5FA', '#93C5FD', '#BFDBFE'];

  return (
    <AppShell title="Enterprise Operations Dashboard" subtitle="Network-wide analytics dashboard for banking administrators.">
      
      {loading ? (
        <div className="flex justify-center py-20">
          <Loader2 className="h-8 w-8 text-blue-600 animate-spin" />
        </div>
      ) : (
        <div className="space-y-6 text-left animate-fadeIn">
          
          {/* NET KPIs */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="bg-white border border-slate-200 rounded-premium p-5 shadow-sm">
              <span className="text-[10px] text-slate-400 font-bold uppercase">Active Branches</span>
              <p className="text-2xl font-black text-slate-800 mt-1">{kpis?.totalBranches} / 5</p>
            </div>
            
            <div className="bg-white border border-slate-200 rounded-premium p-5 shadow-sm">
              <span className="text-[10px] text-slate-400 font-bold uppercase">Network-wide Wait</span>
              <p className="text-2xl font-black text-blue-600 mt-1">{kpis?.averageWaitTime} mins</p>
            </div>

            <div className="bg-white border border-slate-200 rounded-premium p-5 shadow-sm">
              <span className="text-[10px] text-slate-400 font-bold uppercase">Staff Utilization</span>
              <p className="text-2xl font-black text-slate-800 mt-1">{kpis?.staffUtilization}%</p>
            </div>

            <div className="bg-white border border-slate-200 rounded-premium p-5 shadow-sm">
              <span className="text-[10px] text-slate-400 font-bold uppercase">Critical Branches</span>
              <p className="text-2xl font-black text-red-500 mt-1">{kpis?.criticalBranches} alert</p>
            </div>
          </div>

          {/* TWO COLUMN GRID: CHARTS */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            
            {/* BOTTLENECK FREQUENCY */}
            <div className="bg-white border border-slate-200 rounded-premium p-6 shadow-sm">
              <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-4 flex items-center space-x-1.5">
                <AlertTriangle className="h-4.5 w-4.5 text-amber-500" />
                <span>Service Bottleneck Distribution</span>
              </h3>

              <div className="h-64 text-xs flex flex-col sm:flex-row items-center justify-between">
                <div className="w-full sm:w-1/2 h-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={bottlenecks}
                        cx="50%"
                        cy="50%"
                        innerRadius={60}
                        outerRadius={80}
                        paddingAngle={5}
                        dataKey="value"
                      >
                        {bottlenecks.map((entry, index) => (
                          <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip />
                    </PieChart>
                  </ResponsiveContainer>
                </div>

                <div className="w-full sm:w-1/2 space-y-2 mt-4 sm:mt-0">
                  {bottlenecks.map((item, idx) => (
                    <div key={item.name} className="flex items-center text-[11px] justify-between">
                      <div className="flex items-center space-x-2">
                        <span className="w-3 h-3 rounded-full shrink-0" style={{ backgroundColor: COLORS[idx % COLORS.length] }}></span>
                        <span className="text-slate-600 truncate max-w-[130px]">{item.name}</span>
                      </div>
                      <span className="font-bold text-slate-800">{item.value}%</span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="mt-4 bg-slate-50 border border-slate-100 rounded p-3 text-[11px] text-slate-500 italic">
                <span className="font-bold text-slate-700 block">AI Administrative Insight:</span>
                "Mortgage demand is causing queue delays network-wide. Consider adjusting slot sizes or cross-training retail support officers."
              </div>
            </div>

            {/* DIGITAL REDIRECTION */}
            <div className="bg-white border border-slate-200 rounded-premium p-6 shadow-sm">
              <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-4 flex items-center space-x-1.5">
                <TrendingUp className="h-4.5 w-4.5 text-emerald-500" />
                <span>Digital Redirection Success Rates</span>
              </h3>

              <div className="grid grid-cols-3 gap-4 mb-4">
                <div className="bg-slate-50 border border-slate-100 rounded p-4 text-center">
                  <span className="text-[10px] text-slate-400 font-bold block uppercase">Redirection eligible</span>
                  <span className="text-xl font-bold text-slate-800 mt-1">{digitalStats?.digitalEligibleRequests}</span>
                </div>
                <div className="bg-slate-50 border border-slate-100 rounded p-4 text-center">
                  <span className="text-[10px] text-slate-400 font-bold block uppercase">Successfully solved</span>
                  <span className="text-xl font-bold text-emerald-600 mt-1">{digitalStats?.successfullyRedirected}</span>
                </div>
                <div className="bg-slate-50 border border-slate-100 rounded p-4 text-center">
                  <span className="text-[10px] text-slate-400 font-bold block uppercase">visits avoided</span>
                  <span className="text-xl font-bold text-blue-600 mt-1">{digitalStats?.physicalVisitsAvoided}</span>
                </div>
              </div>

              {digitalStats?.redirectionRates && (
                <div className="h-40 w-full text-xs">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={digitalStats.redirectionRates}
                      margin={{ top: 10, right: 10, left: -20, bottom: 0 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                      <XAxis dataKey="name" stroke="#94a3b8" tickFormatter={t => t.substring(0, 8) + '...'} />
                      <YAxis stroke="#94a3b8" />
                      <Tooltip />
                      <Bar dataKey="rate" name="Redirection Rate %" fill="#10B981" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>

          </div>

          {/* BRANCH COMPARISON ROW */}
          <div className="bg-white border border-slate-200 rounded-premium p-6 shadow-sm">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
              <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider">Branch Performance Grid</h3>
              
              <div className="relative shrink-0 max-w-xs w-full">
                <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                <input 
                  type="text"
                  placeholder="Search branch code/name..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="w-full pl-9 pr-4 py-2 border border-slate-200 rounded-lg text-xs focus:outline-none focus:border-blue-600 bg-slate-50"
                />
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-slate-100 text-slate-400 uppercase font-semibold text-[10px] text-left">
                    <th className="pb-2 cursor-pointer select-none" onClick={() => handleSort('name')}>
                      <div className="flex items-center space-x-1">
                        <span>Branch</span>
                        <ArrowUpDown className="h-3 w-3" />
                      </div>
                    </th>
                    <th className="pb-2 cursor-pointer select-none" onClick={() => handleSort('customers')}>
                      <div className="flex items-center space-x-1">
                        <span>Active Customers</span>
                        <ArrowUpDown className="h-3 w-3" />
                      </div>
                    </th>
                    <th className="pb-2 cursor-pointer select-none" onClick={() => handleSort('averageWait')}>
                      <div className="flex items-center space-x-1">
                        <span>Average Wait</span>
                        <ArrowUpDown className="h-3 w-3" />
                      </div>
                    </th>
                    <th className="pb-2">Queue Load</th>
                    <th className="pb-2 cursor-pointer select-none" onClick={() => handleSort('satisfaction')}>
                      <div className="flex items-center space-x-1">
                        <span>CSAT</span>
                        <ArrowUpDown className="h-3 w-3" />
                      </div>
                    </th>
                    <th className="pb-2 cursor-pointer select-none" onClick={() => handleSort('staffUtilization')}>
                      <div className="flex items-center space-x-1">
                        <span>Utilization</span>
                        <ArrowUpDown className="h-3 w-3" />
                      </div>
                    </th>
                    <th className="pb-2">Digital Redirection</th>
                  </tr>
                </thead>
                <tbody>
                  {sortedComparisons.map((row) => {
                    let loadColor = 'text-emerald-600 bg-emerald-50';
                    if (row.load === 'critical') {
                      loadColor = 'text-red-600 bg-red-50';
                    } else if (row.load === 'high') {
                      loadColor = 'text-red-400 bg-red-50/50';
                    } else if (row.load === 'moderate') {
                      loadColor = 'text-amber-600 bg-amber-50';
                    }

                    return (
                      <tr key={row.id} className="border-b border-slate-50 hover:bg-slate-50/50">
                        <td className="py-3 font-semibold text-slate-800">{row.name} ({row.code})</td>
                        <td className="py-3 text-slate-600">{row.customers} inside</td>
                        <td className="py-3 font-bold text-slate-700">{row.averageWait} mins</td>
                        <td className="py-3">
                          <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${loadColor}`}>
                            {row.load}
                          </span>
                        </td>
                        <td className="py-3 font-bold text-amber-500">★ {row.satisfaction}</td>
                        <td className="py-3 text-slate-600">{row.staffUtilization}%</td>
                        <td className="py-3 font-semibold text-blue-600">{row.digitalRedirection}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

        </div>
      )}
    </AppShell>
  );
};
