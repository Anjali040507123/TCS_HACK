import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { AppShell } from '../../components/AppShell';
import { Branch } from '../../types';
import { MapPin, Phone, Clock, Loader2, ArrowRight } from 'lucide-react';

export const FindBranch: React.FC = () => {
  const { apiRequest } = useAuth();
  const navigate = useNavigate();
  const [branches, setBranches] = useState<Branch[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchBranches = async () => {
      try {
        const data = await apiRequest('/branches');
        setBranches(data);
      } catch (err) {
        console.error('Failed to fetch branches:', err);
      } finally {
        setLoading(false);
      }
    };
    fetchBranches();
  }, []);

  return (
    <AppShell title="Branches & Operations Network" subtitle="Check current crowd loads and wait times before visiting.">
      {loading ? (
        <div className="flex justify-center py-20">
          <Loader2 className="h-8 w-8 text-blue-600 animate-spin" />
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 text-left">
          {branches.map((b, idx) => {
            // Mock distance
            const distance = (idx * 1.5 + 1.2).toFixed(1);
            let loadColor = 'text-emerald-500 bg-emerald-50 border-emerald-200';
            let loadText = 'Low Load';
            let waitTime = '5 - 10 min wait';

            if (b.id === 1) { // VNR is critical
              loadColor = 'text-red-500 bg-red-50 border-red-200';
              loadText = 'Critical Load';
              waitTime = '35 - 42 min wait';
            } else if (b.id === 4) {
              loadColor = 'text-amber-500 bg-amber-50 border-amber-200';
              loadText = 'High Load';
              waitTime = '20 - 28 min wait';
            }

            return (
              <div 
                key={b.id}
                className="bg-white border border-slate-200 rounded-premium p-6 shadow-sm hover:shadow-md transition flex flex-col justify-between"
              >
                <div>
                  <div className="flex justify-between items-start">
                    <div>
                      <h3 className="font-bold text-base text-slate-900">{b.branch_name}</h3>
                      <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">Code: {b.branch_code}</span>
                    </div>
                    <span className="text-xs text-slate-500 bg-slate-100 font-semibold px-2 py-1 rounded">
                      {distance} km away
                    </span>
                  </div>

                  <div className="mt-4 space-y-2 text-xs text-slate-600">
                    <p className="flex items-center">
                      <MapPin className="h-4 w-4 text-slate-400 mr-2 shrink-0" />
                      <span>{b.address}, {b.city}, {b.state} - {b.pincode}</span>
                    </p>
                    {b.contact_number && (
                      <p className="flex items-center">
                        <Phone className="h-4 w-4 text-slate-400 mr-2 shrink-0" />
                        <span>{b.contact_number}</span>
                      </p>
                    )}
                    <p className="flex items-center">
                      <Clock className="h-4 w-4 text-slate-400 mr-2 shrink-0" />
                      <span>{b.working_hours} (Mon - Fri)</span>
                    </p>
                  </div>
                </div>

                <div className="mt-6 pt-4 border-t border-slate-100 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4">
                  <div className={`border rounded px-3 py-1.5 flex items-center justify-between sm:justify-start gap-4 ${loadColor}`}>
                    <span className="text-xs font-bold uppercase tracking-wider">{loadText}</span>
                    <span className="text-xs font-medium border-l border-slate-200 pl-4">{waitTime}</span>
                  </div>

                  <button
                    onClick={() => navigate('/customer/book-visit')}
                    className="bg-blue-600 hover:bg-blue-500 text-white font-semibold text-xs px-4 py-2.5 rounded transition shadow-sm flex items-center justify-center space-x-2 shrink-0"
                  >
                    <span>Select & Book</span>
                    <ArrowRight className="h-4.5 w-4.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </AppShell>
  );
};
