import React, { useState, useEffect } from 'react';
import { useAuth } from '../../context/AuthContext';
import { useSocket } from '../../context/SocketContext';
import { AppShell } from '../../components/AppShell';
import { Employee, Service } from '../../types';
import { Sliders, Sparkles, AlertCircle, Loader2 } from 'lucide-react';

export const ManagerSimulation: React.FC = () => {
  const { apiRequest } = useAuth();
  const { triggerQueueChange, triggerTransferApproved } = useSocket();

  const [employees, setEmployees] = useState<Employee[]>([]);
  const [services, setServices] = useState<Service[]>([]);
  const [loading, setLoading] = useState(true);

  // Form states
  const [selectedEmpId, setSelectedEmpId] = useState('');
  const [selectedSvcId, setSelectedSvcId] = useState('');
  const [redirectionRate, setRedirectionRate] = useState(0);

  // Simulation output
  const [result, setResult] = useState<any | null>(null);
  const [evaluating, setEvaluating] = useState(false);

  useEffect(() => {
    const fetchData = async () => {
      try {
        const emps = await apiRequest('/employees?branchId=1');
        const svcs = await apiRequest('/services');
        setEmployees(emps);
        setServices(svcs);
        
        // Default select E04 and Loans
        const e04 = emps.find((e: any) => e.employee_id === 'E04');
        if (e04) setSelectedEmpId(e04.id.toString());
        
        const loans = svcs.find((s: any) => s.id === 2);
        if (loans) setSelectedSvcId(loans.id.toString());
      } catch (err) {
        console.error('Failed to fetch simulator inputs:', err);
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, []);

  const handleEvaluate = async () => {
    setEvaluating(true);
    try {
      const scenarios = [];
      if (selectedEmpId && selectedSvcId) {
        scenarios.push({
          action: 'move_employee',
          employeeId: parseInt(selectedEmpId),
          serviceId: parseInt(selectedSvcId)
        });
      }
      if (redirectionRate > 0) {
        scenarios.push({
          action: 'digital_redirection',
          parameterValue: redirectionRate
        });
      }

      const res = await apiRequest('/simulations', {
        method: 'POST',
        body: JSON.stringify({ branchId: 1, scenarios })
      });
      setResult(res);
    } catch (err: any) {
      alert(err.message || 'Evaluation failed');
    } finally {
      setEvaluating(false);
    }
  };

  const handleApplyDecision = async () => {
    if (!selectedEmpId || !selectedSvcId) return;
    setLoading(true);
    try {
      await apiRequest('/simulations/apply', {
        method: 'POST',
        body: JSON.stringify({
          branchId: 1,
          employeeId: parseInt(selectedEmpId),
          targetServiceId: parseInt(selectedSvcId)
        })
      });

      triggerQueueChange(1);
      
      const targetEmp = employees.find(e => e.id === parseInt(selectedEmpId));
      if (targetEmp) {
        triggerTransferApproved(
          targetEmp.id,
          targetEmp.user_id,
          'Your counter assignment was updated via simulator apply command.'
        );
      }

      alert('Simulation scenario applied successfully!');
      setResult(null);
    } catch (err: any) {
      alert(err.message || 'Failed to apply decision');
    } finally {
      setLoading(false);
    }
  };

  return (
    <AppShell title="Operational Simulator" subtitle="Formulate staffing shifts or digital redirection scenarios to test projected queue mitigations.">
      
      {loading ? (
        <div className="flex justify-center py-20">
          <Loader2 className="h-8 w-8 text-blue-600 animate-spin" />
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 text-left">
          
          {/* SIMULATION CONTROLS */}
          <div className="lg:col-span-1 bg-white border border-slate-200 rounded-premium p-6 shadow-sm space-y-6">
            <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-2 flex items-center space-x-1.5">
              <Sliders className="h-4.5 w-4.5 text-blue-600" />
              <span>Configure Scenario</span>
            </h3>

            {/* Relocation Select */}
            <div className="space-y-4">
              <div>
                <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-2">
                  Temporary Relocation Employee
                </label>
                <select
                  value={selectedEmpId}
                  onChange={(e) => setSelectedEmpId(e.target.value)}
                  className="w-full border border-slate-200 rounded p-2.5 text-xs text-slate-700 bg-white"
                >
                  <option value="">-- Choose Employee --</option>
                  {employees.map(e => (
                    <option key={e.id} value={e.id}>{e.name} ({e.employee_id})</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-2">
                  Target Service Counter
                </label>
                <select
                  value={selectedSvcId}
                  onChange={(e) => setSelectedSvcId(e.target.value)}
                  className="w-full border border-slate-200 rounded p-2.5 text-xs text-slate-700 bg-white"
                >
                  <option value="">-- Choose Service --</option>
                  {services.map(s => (
                    <option key={s.id} value={s.id}>{s.name}</option>
                  ))}
                </select>
              </div>

              {/* Digital redirection slider */}
              <div>
                <div className="flex justify-between items-center mb-2">
                  <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                    Digital Redirection Rate
                  </label>
                  <span className="text-xs font-bold text-blue-600">{redirectionRate}%</span>
                </div>
                <input 
                  type="range"
                  min="0"
                  max="80"
                  step="10"
                  value={redirectionRate}
                  onChange={(e) => setRedirectionRate(parseInt(e.target.value))}
                  className="w-full h-1.5 bg-slate-100 rounded-lg appearance-none cursor-pointer accent-blue-600"
                />
              </div>
            </div>

            <button
              onClick={handleEvaluate}
              disabled={evaluating}
              className="w-full bg-blue-600 hover:bg-blue-500 text-white font-semibold text-xs py-3 rounded shadow-sm transition disabled:opacity-50"
            >
              {evaluating ? 'Simulating Operations...' : 'Evaluate Scenario'}
            </button>
          </div>

          {/* SIMULATION OUTPUT DISPLAY */}
          <div className="lg:col-span-2 space-y-6">
            {result ? (
              <div className="bg-white border border-slate-200 rounded-premium p-6 shadow-sm space-y-6">
                <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider flex items-center space-x-1.5">
                  <Sparkles className="h-4.5 w-4.5 text-purple-600" />
                  <span>Projected Queue Mitigation Outcome</span>
                </h3>

                <div className="bg-blue-50/30 rounded p-4 border border-blue-100/40 text-xs text-slate-700 leading-relaxed">
                  {result.explanation}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  
                  {/* Current */}
                  <div className="border border-slate-100 rounded-lg p-5 bg-slate-50/50">
                    <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider block mb-3">current branch state</span>
                    <div className="space-y-2 text-xs">
                      <div className="flex justify-between">
                        <span className="text-slate-500">Predicted Wait Time:</span>
                        <span className="font-bold text-red-500">{result.currentWaitTime} mins</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-500">Queue Length:</span>
                        <span className="font-bold">{result.currentQueueSize} waiting</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-500">Queue Pressure Load:</span>
                        <span className="font-bold text-red-500 uppercase">{result.currentLoad}</span>
                      </div>
                    </div>
                  </div>

                  {/* Simulated */}
                  <div className="border border-blue-200 rounded-lg p-5 bg-blue-50/10">
                    <span className="text-[10px] text-blue-500 font-bold uppercase tracking-wider block mb-3">simulated projection</span>
                    <div className="space-y-2 text-xs">
                      <div className="flex justify-between">
                        <span className="text-slate-500">Projected Wait Time:</span>
                        <span className="font-bold text-emerald-500">{result.simulatedWaitTime} mins</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-500">Queue Length:</span>
                        <span className="font-bold text-emerald-500">{result.simulatedQueueSize} waiting</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-500">Queue Pressure Load:</span>
                        <span className="font-bold text-emerald-500 uppercase">{result.simulatedLoad}</span>
                      </div>
                    </div>
                  </div>

                </div>

                <div className="flex space-x-3 justify-end border-t border-slate-100 pt-4">
                  <button
                    onClick={() => setResult(null)}
                    className="bg-white hover:bg-slate-50 text-slate-600 border border-slate-200 font-semibold text-xs px-4 py-2.5 rounded transition"
                  >
                    Reset
                  </button>
                  <button
                    onClick={handleApplyDecision}
                    className="bg-blue-600 hover:bg-blue-500 text-white font-semibold text-xs px-6 py-2.5 rounded transition shadow-sm"
                  >
                    Apply Decision
                  </button>
                </div>

              </div>
            ) : (
              <div className="bg-white border border-slate-200 rounded-premium p-12 text-center text-xs text-slate-400 shadow-sm flex flex-col justify-center items-center h-full min-h-[300px]">
                <AlertCircle className="h-10 w-10 text-slate-300 mb-3" />
                <p className="max-w-xs leading-relaxed">
                  Configure a scenario on the left panel (e.g. reassigning E04 to Loans) and click "Evaluate Scenario" to view projected results.
                </p>
              </div>
            )}
          </div>

        </div>
      )}

    </AppShell>
  );
};
