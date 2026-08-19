import React, { useState, useEffect } from 'react';
import { useAuth } from '../../context/AuthContext';
import { AppShell } from '../../components/AppShell';
import { Employee } from '../../types';
import { ShieldCheck, Star, Award, BookOpen, Loader2 } from 'lucide-react';

export const EmployeeSkills: React.FC = () => {
  const { apiRequest } = useAuth();
  const [employee, setEmployee] = useState<Employee | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchEmployeeDetails = async () => {
      try {
        const roster = await apiRequest('/employees');
        // Filter out logged in user's profile
        if (roster.length > 0) {
          // Find active matching employee
          const profile = roster.find((e: any) => e.employee_id === 'E04') || roster[0];
          // Get full profile detail with skills list
          const detail = await apiRequest(`/employees/${profile.id}`);
          setEmployee(detail);
        }
      } catch (err) {
        console.error('Failed to fetch employee details:', err);
      } finally {
        setLoading(false);
      }
    };
    fetchEmployeeDetails();
  }, []);

  if (loading) {
    return (
      <AppShell title="Employee Skills & Certifications" subtitle="Verifying profiles...">
        <div className="flex justify-center py-20">
          <Loader2 className="h-8 w-8 text-blue-600 animate-spin" />
        </div>
      </AppShell>
    );
  }

  return (
    <AppShell title="My Profile & Skill Certifications" subtitle="View your certified services and performance parameters.">
      
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 text-left">
        
        {/* KPI Strip */}
        <div className="md:col-span-1 space-y-6">
          <div className="bg-white border border-slate-200 rounded-premium p-6 shadow-sm flex items-center justify-between">
            <div>
              <span className="text-[10px] text-slate-400 font-bold uppercase">CSAT Rating</span>
              <p className="text-3xl font-black text-slate-800 mt-1">4.8 / 5.0</p>
            </div>
            <Star className="h-10 w-10 text-amber-400 fill-current" />
          </div>

          <div className="bg-white border border-slate-200 rounded-premium p-6 shadow-sm flex items-center justify-between">
            <div>
              <span className="text-[10px] text-slate-400 font-bold uppercase">Certifications</span>
              <p className="text-3xl font-black text-slate-800 mt-1">3 Active</p>
            </div>
            <Award className="h-10 w-10 text-blue-600" />
          </div>
        </div>

        {/* Skills List */}
        <div className="md:col-span-2 bg-white border border-slate-200 rounded-premium p-6 shadow-sm">
          <h3 className="text-sm font-bold text-slate-800 uppercase tracking-wider mb-4 flex items-center space-x-2">
            <BookOpen className="h-4.5 w-4.5 text-blue-600" />
            <span>Certified Service Competencies</span>
          </h3>

          <div className="space-y-4">
            {employee?.skills && employee.skills.length > 0 ? (
              employee.skills.map((s: any) => (
                <div 
                  key={s.service_id}
                  className="border border-slate-100 rounded-lg p-4 flex items-center justify-between hover:bg-slate-50 transition"
                >
                  <div>
                    <h4 className="font-bold text-sm text-slate-800">{s.service_name}</h4>
                    <p className="text-xs text-slate-400 mt-0.5">Category: {s.category}</p>
                  </div>

                  <div className="flex items-center space-x-4">
                    <div className="text-right">
                      <span className="text-[10px] text-slate-400 font-bold uppercase block">Proficiency</span>
                      <span className={`text-[10px] font-bold uppercase ${
                        s.proficiency === 'advanced' ? 'text-blue-600' : 'text-slate-600'
                      }`}>
                        {s.proficiency}
                      </span>
                    </div>

                    {s.certified && (
                      <span className="bg-emerald-50 text-emerald-700 text-[10px] font-bold px-2 py-1 rounded border border-emerald-200 flex items-center space-x-1 shrink-0">
                        <ShieldCheck className="h-3.5 w-3.5" />
                        <span>Certified</span>
                      </span>
                    )}
                  </div>
                </div>
              ))
            ) : (
              <div className="text-center text-xs text-slate-400 py-10">
                No active service skills mapped yet.
              </div>
            )}
          </div>
        </div>

      </div>

    </AppShell>
  );
};
