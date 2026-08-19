import React, { useState, useEffect } from 'react';
import { useAuth } from '../../context/AuthContext';
import { AppShell } from '../../components/AppShell';
import { 
  AreaChart, Area, XAxis, YAxis, CartesianGrid, 
  Tooltip, ResponsiveContainer, Legend 
} from 'recharts';
import { Calendar, BarChart3, AlertTriangle, Loader2 } from 'lucide-react';

export const ManagerForecast: React.FC = () => {
  const { apiRequest } = useAuth();
  const [forecastData, setForecastData] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchForecasts = async () => {
      try {
        const data = await apiRequest('/branches/1/load-forecast');
        
        // Map data to chart format
        const chartData = data.map((f: any) => {
          const hour = f.timeSlot.split(' - ')[0];
          // Mock actual count slightly below prediction for illustration
          let actualCount = Math.round(f.predictedCustomerCount * 0.9);
          // Only show actuals for past/current hours (mock up to 13:00)
          const hourNum = parseInt(hour.split(':')[0]);
          if (hourNum > 13) {
            actualCount = 0;
          }

          return {
            time: hour,
            predicted: f.predictedCustomerCount,
            actual: actualCount || null,
            staffRequired: f.predictedEmployeeRequirement,
            waitMinutes: f.predictedWaitTime
          };
        });

        setForecastData(chartData);
      } catch (err) {
        console.error('Failed to fetch forecast details:', err);
      } finally {
        setLoading(false);
      }
    };
    fetchForecasts();
  }, []);

  return (
    <AppShell title="Queue Load Forecast" subtitle="Inspect predicted customer arrivals and staffing requirements.">
      
      {loading ? (
        <div className="flex justify-center py-20">
          <Loader2 className="h-8 w-8 text-blue-600 animate-spin" />
        </div>
      ) : (
        <div className="space-y-6 text-left">
          
          {/* CRITICAL HOUR WARN BLOCK */}
          <div className="bg-amber-50 border border-amber-200 rounded-premium p-4 flex items-start space-x-3">
            <AlertTriangle className="h-5 w-5 text-amber-500 shrink-0 mt-0.5" />
            <div className="text-xs text-amber-800 leading-relaxed">
              <span className="font-bold">PEAK LOAD SPIKE WARNING: 12:00 PM - 01:30 PM</span>
              <p className="mt-1">
                Loan Services footfalls are projected to spike to 68 customers. Current staff capacity (2 active employees) will cause waiting times to swell to 42 minutes. System recommends accepting the active staff relocation proposal.
              </p>
            </div>
          </div>

          {/* RECHARTS PLOT CARD */}
          <div className="bg-white border border-slate-200 rounded-premium p-6 shadow-sm">
            <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-4 flex items-center space-x-1.5">
              <BarChart3 className="h-4.5 w-4.5 text-blue-600" />
              <span>Predicted vs Actual Footfalls (9:00 AM - 4:00 PM)</span>
            </h3>

            <div className="h-80 w-full text-xs">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart
                  data={forecastData}
                  margin={{ top: 10, right: 30, left: 0, bottom: 0 }}
                >
                  <defs>
                    <linearGradient id="colorPred" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#2563EB" stopOpacity={0.2}/>
                      <stop offset="95%" stopColor="#2563EB" stopOpacity={0}/>
                    </linearGradient>
                    <linearGradient id="colorAct" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#10B981" stopOpacity={0.2}/>
                      <stop offset="95%" stopColor="#10B981" stopOpacity={0}/>
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                  <XAxis dataKey="time" stroke="#94a3b8" />
                  <YAxis stroke="#94a3b8" />
                  <Tooltip 
                    contentStyle={{ backgroundColor: '#1e293b', border: 'none', borderRadius: '8px', color: '#f8fafc' }}
                    labelStyle={{ fontWeight: 'bold' }}
                  />
                  <Legend />
                  <Area 
                    type="monotone" 
                    dataKey="predicted" 
                    name="Predicted Footfall" 
                    stroke="#2563EB" 
                    strokeWidth={2}
                    fillOpacity={1} 
                    fill="url(#colorPred)" 
                  />
                  <Area 
                    type="monotone" 
                    dataKey="actual" 
                    name="Actual Footfall" 
                    stroke="#10B981" 
                    strokeWidth={2}
                    fillOpacity={1} 
                    fill="url(#colorAct)" 
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* HOURLY DETAILS TABULAR MATRIX */}
          <div className="bg-white border border-slate-200 rounded-premium p-6 shadow-sm">
            <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-4">Hourly Demand Details</h3>
            
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-slate-100 text-slate-400 uppercase font-semibold text-[10px] text-left">
                    <th className="pb-2">Time Slot</th>
                    <th className="pb-2">Predicted Customers</th>
                    <th className="pb-2">Staff Required</th>
                    <th className="pb-2">Estimated Wait</th>
                    <th className="pb-2">Projected Load Level</th>
                  </tr>
                </thead>
                <tbody>
                  {forecastData.map((row) => {
                    let levelColor = 'text-emerald-500';
                    let levelLabel = 'LOW';
                    if (row.waitMinutes >= 35) {
                      levelColor = 'text-red-500 font-bold';
                      levelLabel = 'CRITICAL';
                    } else if (row.waitMinutes >= 20) {
                      levelColor = 'text-red-400 font-bold';
                      levelLabel = 'HIGH';
                    } else if (row.waitMinutes >= 10) {
                      levelColor = 'text-amber-500';
                      levelLabel = 'MODERATE';
                    }

                    return (
                      <tr key={row.time} className="border-b border-slate-50 hover:bg-slate-50/50">
                        <td className="py-3 font-semibold text-slate-800">{row.time}</td>
                        <td className="py-3 font-medium text-slate-700">{row.predicted} customers</td>
                        <td className="py-3 text-slate-500">{row.staffRequired} officers</td>
                        <td className="py-3 text-slate-500">{row.waitMinutes} minutes</td>
                        <td className={`py-3 ${levelColor}`}>{levelLabel}</td>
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
