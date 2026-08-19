import React, { useState, useEffect } from 'react';
import { useAuth } from '../../context/AuthContext';
import { useSocket } from '../../context/SocketContext';
import { AppShell } from '../../components/AppShell';
import { 
  Users, Clock, AlertTriangle, Play, HelpCircle, 
  ArrowRight, ShieldAlert, Sparkles, Loader2, RefreshCw 
} from 'lucide-react';

export const ManagerOverview: React.FC = () => {
  const { user, apiRequest } = useAuth();
  const { triggerQueueChange, triggerTransferApproved } = useSocket();

  const [bottlenecks, setBottlenecks] = useState<any[]>([]);
  const [recommendations, setRecommendations] = useState<any[]>([]);
  const [employees, setEmployees] = useState<any[]>([]);
  const [services, setServices] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  // Modal / Simulation states
  const [simulationResult, setSimulationResult] = useState<any | null>(null);
  const [simulating, setSimulating] = useState(false);
  const [activeRecomForSim, setActiveRecomForSim] = useState<any | null>(null);

  // Manual Transfer states
  const [manualModalOpen, setManualModalOpen] = useState(false);
  const [selectedEmpId, setSelectedEmpId] = useState('');
  const [selectedSvcId, setSelectedSvcId] = useState('');

  const branchId = user?.branchId || 1;

  const fetchManagerData = async () => {
    try {
      const bRes = await apiRequest(`/branches/${branchId}/bottlenecks`);
      setBottlenecks(bRes);

      const rRes = await apiRequest(`/recommendations?branchId=${branchId}`);
      setRecommendations(rRes);

      const eRes = await apiRequest(`/employees?branchId=${branchId}`);
      setEmployees(eRes);

      const sRes = await apiRequest('/services');
      setServices(sRes);
    } catch (err) {
      console.error('Error fetching manager dashboard data:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchManagerData();

    // Listen for queue updates
    const handleQueueUpdate = () => {
      fetchManagerData();
    };
    window.addEventListener('queue_updated_event', handleQueueUpdate);
    return () => {
      window.removeEventListener('queue_updated_event', handleQueueUpdate);
    };
  }, []);

  const handleSimulate = async (recom: any) => {
    setSimulating(true);
    setActiveRecomForSim(recom);
    try {
      const payload = {
        branchId,
        scenarios: [
          {
            action: 'move_employee',
            employeeId: recom.relatedEmployeeId,
            serviceId: recom.relatedServiceId
          }
        ]
      };
      const res = await apiRequest('/simulations', {
        method: 'POST',
        body: JSON.stringify(payload)
      });
      setSimulationResult(res);
    } catch (err: any) {
      alert(err.message || 'Simulation failed');
    } finally {
      setSimulating(false);
    }
  };

  const handleAcceptRecommendation = async (recom: any) => {
    if (!confirm(`Relocate ${recom.relatedEmployeeName} (${recom.relatedEmployeeCode}) to ${recom.relatedServiceName}?`)) return;
    setLoading(true);
    try {
      // 1. Hit Apply simulation API
      await apiRequest('/simulations/apply', {
        method: 'POST',
        body: JSON.stringify({
          branchId,
          employeeId: recom.relatedEmployeeId,
          targetServiceId: recom.relatedServiceId
        })
      });

      // 2. Trigger websocket emits
      triggerQueueChange(branchId);
      triggerTransferApproved(
        recom.relatedEmployeeId,
        recom.relatedEmployeeUserId || 6, // default user id in seed if missing
        `You have been relocated to ${recom.relatedServiceName} by the Branch Manager to relieve queue bottlenecks.`
      );

      setSimulationResult(null);
      setActiveRecomForSim(null);
      alert('Relocation approved. Operational database state updated and employee notified.');
      fetchManagerData();
    } catch (err: any) {
      alert(err.message || 'Relocation failed');
    } finally {
      setLoading(false);
    }
  };

  const handleManualTransfer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedEmpId || !selectedSvcId) {
      alert('Please select employee and service counter');
      return;
    }

    setLoading(true);
    try {
      await apiRequest('/simulations/apply', {
        method: 'POST',
        body: JSON.stringify({
          branchId,
          employeeId: parseInt(selectedEmpId),
          targetServiceId: parseInt(selectedSvcId)
        })
      });

      triggerQueueChange(branchId);
      // Fetch target user id
      const targetEmp = employees.find(emp => emp.id === parseInt(selectedEmpId));
      if (targetEmp) {
        triggerTransferApproved(
          targetEmp.id,
          targetEmp.user_id,
          `You have been manually relocated to target counter by the Branch Manager.`
        );
      }

      setManualModalOpen(false);
      alert('Manual transfer completed successfully!');
      fetchManagerData();
    } catch (err: any) {
      alert(err.message || 'Manual relocation failed');
    } finally {
      setLoading(false);
    }
  };

  // Branch statistics calculations
  const totalCustomers = 57; // seeded standard for the story
  const waitingCustomers = bottlenecks.reduce((sum, b) => sum + b.queueSize, 0) || 34;
  const beingServed = totalCustomers - waitingCustomers;
  const activeStaff = employees.filter(e => ['available', 'busy'].includes(e.current_status)).length;
  const maxStaff = employees.length;

  return (
    <AppShell title="Branch Manager Control Center" subtitle="Manage staffing assignments, analyze queues, and run simulator workflows.">
      
      <div className="flex justify-end space-x-2 mb-6">
        <button 
          onClick={() => setManualModalOpen(true)}
          className="bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 font-semibold text-xs px-4 py-2 rounded shadow-sm"
        >
          Manual Relocation
        </button>
        <button 
          onClick={fetchManagerData}
          className="flex items-center space-x-1.5 text-xs text-slate-500 hover:text-slate-700 bg-white border border-slate-200 px-3 py-1.5 rounded transition"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          <span>Refresh Console</span>
        </button>
      </div>

      {loading ? (
        <div className="flex justify-center py-20">
          <Loader2 className="h-8 w-8 text-blue-600 animate-spin" />
        </div>
      ) : (
        <div className="space-y-6 text-left">
          
          {/* KPI METRIC STRIP */}
          <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
            <div className="bg-white border border-slate-200 rounded-premium p-5 shadow-sm">
              <span className="text-[10px] text-slate-400 font-bold uppercase">Inside Branch</span>
              <p className="text-2xl font-black text-slate-800 mt-1">{totalCustomers}</p>
            </div>
            
            <div className="bg-white border border-slate-200 rounded-premium p-5 shadow-sm">
              <span className="text-[10px] text-slate-400 font-bold uppercase">Waiting in Queue</span>
              <p className="text-2xl font-black text-blue-600 mt-1">{waitingCustomers}</p>
            </div>

            <div className="bg-white border border-slate-200 rounded-premium p-5 shadow-sm">
              <span className="text-[10px] text-slate-400 font-bold uppercase">Being Served</span>
              <p className="text-2xl font-black text-emerald-500 mt-1">{beingServed}</p>
            </div>

            <div className="bg-white border border-slate-200 rounded-premium p-5 shadow-sm">
              <span className="text-[10px] text-slate-400 font-bold uppercase">Average Wait Range</span>
              <p className="text-2xl font-black text-slate-800 mt-1">24 mins</p>
            </div>

            <div className="bg-white border border-slate-200 rounded-premium p-5 shadow-sm">
              <span className="text-[10px] text-slate-400 font-bold uppercase">Active Staff</span>
              <p className="text-2xl font-black text-slate-800 mt-1">{activeStaff} / {maxStaff}</p>
            </div>
          </div>

          {/* TWO COLUMN GRID: AI ACTIONS & BOTTLENECK LOGS */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            
            {/* AI ACTION CENTER (2 Columns wide) */}
            <div className="lg:col-span-2 space-y-6">
              <div className="bg-slate-900 border border-slate-800 rounded-premium p-6 shadow-md text-slate-100 relative overflow-hidden">
                <div className="absolute top-0 right-0 w-64 h-64 bg-blue-900/10 rounded-full filter blur-2xl pointer-events-none"></div>
                
                <h3 className="text-sm font-bold text-slate-400 uppercase tracking-wider mb-4 flex items-center space-x-2">
                  <Sparkles className="h-4.5 w-4.5 text-blue-400 animate-pulse" />
                  <span>AI Staff Optimization recommendations</span>
                </h3>

                {recommendations.length === 0 ? (
                  <p className="text-xs text-slate-400 py-6">No pending relocation recommendations. Queues are currently optimized.</p>
                ) : (
                  <div className="space-y-4">
                    {recommendations.map((recom) => (
                      <div 
                        key={recom.id}
                        className="bg-slate-950 border border-slate-800 rounded-lg p-5 flex flex-col justify-between"
                      >
                        <div>
                          <div className="flex justify-between items-start">
                            <h4 className="font-bold text-sm text-slate-200">{recom.title}</h4>
                            <span className="text-[9px] bg-red-950/60 border border-red-900/40 text-red-400 font-bold uppercase px-2 py-0.5 rounded">
                              {recom.priority} Alert
                            </span>
                          </div>

                          <p className="text-xs text-slate-400 mt-2 leading-relaxed">{recom.description}</p>
                          
                          <div className="mt-4 bg-slate-900/50 rounded p-4 border border-slate-800/40">
                            <span className="text-[10px] text-slate-500 font-bold uppercase block mb-2">relocation metrics context</span>
                            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs text-slate-300">
                              <div>
                                <span className="text-slate-500 block text-[10px]">Wait before</span>
                                <span className="font-bold text-red-400">{recom.expectedImpact.wait_before} mins</span>
                              </div>
                              <div>
                                <span className="text-slate-500 block text-[10px]">Wait after</span>
                                <span className="font-bold text-emerald-400">{recom.expectedImpact.wait_after} mins</span>
                              </div>
                              <div>
                                <span className="text-slate-500 block text-[10px]">Queue before</span>
                                <span className="font-bold text-red-400">{recom.expectedImpact.queue_before} waiting</span>
                              </div>
                              <div>
                                <span className="text-slate-500 block text-[10px]">Queue after</span>
                                <span className="font-bold text-emerald-400">{recom.expectedImpact.queue_after} waiting</span>
                              </div>
                            </div>
                          </div>

                          <div className="mt-4 whitespace-pre-line text-[11px] text-slate-400 leading-relaxed border-t border-slate-800 pt-3">
                            <span className="font-bold text-slate-300">Explainable AI Evidence:</span>
                            {"\n"}{recom.reason}
                          </div>
                        </div>

                        <div className="mt-6 flex space-x-3 pt-4 border-t border-slate-800 justify-end">
                          <button
                            onClick={() => handleSimulate(recom)}
                            className="bg-slate-900 hover:bg-slate-800 text-slate-300 border border-slate-800 text-xs font-semibold px-4 py-2 rounded"
                          >
                            Simulate Impact
                          </button>
                          <button
                            onClick={() => handleAcceptRecommendation(recom)}
                            className="bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold px-4 py-2 rounded shadow-md"
                          >
                            Accept & Relocate
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* SIMULATION DIALOG OUTFLOW PANEL */}
              {simulationResult && activeRecomForSim && (
                <div className="bg-white border-2 border-blue-600 rounded-premium p-6 shadow-xl text-left animate-fadeIn">
                  <div className="flex items-center space-x-2 text-blue-600 mb-4">
                    <Sparkles className="h-5 w-5 animate-spin" />
                    <h3 className="font-bold text-sm text-slate-900">Simulation Output Comparison</h3>
                  </div>

                  <p className="text-xs text-slate-600 leading-relaxed">{simulationResult.explanation}</p>

                  <div className="grid grid-cols-2 gap-4 mt-6 text-xs bg-slate-50 rounded p-4 border border-slate-100">
                    <div className="text-left border-r border-slate-200 pr-4">
                      <span className="font-bold text-slate-500 uppercase text-[9px] block mb-2">Current state</span>
                      <p className="text-slate-800">Wait: <span className="font-extrabold text-red-500">{simulationResult.currentWaitTime} mins</span></p>
                      <p className="text-slate-800 mt-1">Queue: <span className="font-bold">{simulationResult.currentQueueSize} waiting</span></p>
                      <p className="text-slate-800 mt-1">Pressure: <span className="font-bold text-red-500 uppercase">{simulationResult.currentLoad}</span></p>
                    </div>

                    <div className="text-left pl-4">
                      <span className="font-bold text-slate-500 uppercase text-[9px] block mb-2">Simulated projection</span>
                      <p className="text-slate-800">Wait: <span className="font-extrabold text-emerald-500">{simulationResult.simulatedWaitTime} mins</span></p>
                      <p className="text-slate-800 mt-1">Queue: <span className="font-bold text-emerald-500">{simulationResult.simulatedQueueSize} waiting</span></p>
                      <p className="text-slate-800 mt-1">Pressure: <span className="font-bold text-emerald-500 uppercase">{simulationResult.simulatedLoad}</span></p>
                    </div>
                  </div>

                  <div className="mt-6 flex justify-end space-x-3">
                    <button
                      onClick={() => setSimulationResult(null)}
                      className="bg-white hover:bg-slate-50 text-slate-600 border border-slate-200 font-semibold text-xs px-4 py-2 rounded"
                    >
                      Reset Simulator
                    </button>
                    <button
                      onClick={() => handleAcceptRecommendation(activeRecomForSim)}
                      className="bg-blue-600 hover:bg-blue-500 text-white font-semibold text-xs px-4 py-2 rounded shadow-sm"
                    >
                      Apply Simulated Relocation
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* QUEUE BOTTLENECK DETECTOR PANEL (1 Column wide) */}
            <div className="lg:col-span-1 space-y-6">
              <div className="bg-white border border-slate-200 rounded-premium p-6 shadow-sm">
                <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-4 flex items-center space-x-1.5">
                  <AlertTriangle className="h-4.5 w-4.5 text-amber-500 shrink-0" />
                  <span>Active Queue Bottlenecks</span>
                </h3>

                {bottlenecks.length === 0 ? (
                  <p className="text-xs text-slate-400 py-6">All services lines operating within baseline SLA limits.</p>
                ) : (
                  <div className="space-y-4">
                    {bottlenecks.map((b) => (
                      <div 
                        key={b.serviceId}
                        className="border border-slate-100 rounded-lg p-4 bg-slate-50/50 hover:bg-slate-50 transition text-left"
                      >
                        <div className="flex justify-between items-center">
                          <span className="font-bold text-xs text-slate-800">{b.serviceName}</span>
                          <span className={`text-[9px] uppercase font-bold px-2 py-0.5 rounded ${
                            b.severity === 'critical' ? 'bg-red-100 text-red-800' : 'bg-amber-100 text-amber-800'
                          }`}>
                            {b.severity}
                          </span>
                        </div>

                        <div className="grid grid-cols-2 gap-2 text-xs mt-3 text-slate-500">
                          <div>
                            <span>Queue: </span>
                            <span className="font-bold text-slate-700">{b.queueSize} waiting</span>
                          </div>
                          <div>
                            <span>Wait time: </span>
                            <span className="font-bold text-red-500">{b.estimatedWaitTime} mins</span>
                          </div>
                        </div>

                        <div className="mt-3 text-[11px] text-slate-600 bg-white border border-slate-100 rounded p-2">
                          <span className="font-bold text-slate-700">Diagnosis:</span>
                          <p className="mt-0.5">{b.explanation}</p>
                          <p className="mt-1.5 text-blue-600 font-semibold uppercase text-[9px]">Root Cause: {b.rootCause}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* STAFF ROSTER MANAGEMENT VIEW */}
          <div className="bg-white border border-slate-200 rounded-premium p-6 shadow-sm">
            <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-4">Branch Staff Roster & Workload</h3>
            
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-slate-100 text-slate-400 uppercase font-semibold text-[10px] text-left">
                    <th className="pb-2">Employee</th>
                    <th className="pb-2">Designation</th>
                    <th className="pb-2">Active Department</th>
                    <th className="pb-2">Status</th>
                    <th className="pb-2">Current Queue</th>
                    <th className="pb-2 text-right">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {employees.map((emp) => {
                    const isAvailable = emp.current_status === 'available';
                    const isBusy = emp.current_status === 'busy';
                    const isBreak = emp.current_status === 'break';
                    const isOverloaded = emp.current_queue_count > 7;

                    let workloadLabel = 'Normal';
                    let workloadColor = 'text-slate-600';
                    if (isOverloaded) {
                      workloadLabel = 'Overloaded';
                      workloadColor = 'text-red-500 font-bold';
                    } else if (emp.current_queue_count === 0 && isAvailable) {
                      workloadLabel = 'Available';
                      workloadColor = 'text-emerald-500 font-bold';
                    } else if (emp.current_queue_count > 0 && emp.current_queue_count <= 4) {
                      workloadLabel = 'Low';
                      workloadColor = 'text-blue-500';
                    }

                    return (
                      <tr key={emp.id} className="border-b border-slate-50 hover:bg-slate-50/50">
                        <td className="py-3 font-semibold text-slate-800">{emp.name} ({emp.employee_id})</td>
                        <td className="py-3 text-slate-500">{emp.designation}</td>
                        <td className="py-3 font-bold text-blue-600">{emp.current_service_name || 'General Support / Desk'}</td>
                        <td className="py-3">
                          <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                            isAvailable 
                              ? 'bg-emerald-50 text-emerald-600' 
                              : (isBusy ? 'bg-amber-50 text-amber-600' : 'bg-blue-50 text-blue-600')
                          }`}>
                            {emp.current_status}
                          </span>
                        </td>
                        <td className="py-3">
                          <span className={workloadColor}>{emp.current_queue_count} ({workloadLabel})</span>
                        </td>
                        <td className="py-3 text-right">
                          <button
                            onClick={() => {
                              setSelectedEmpId(emp.id.toString());
                              setManualModalOpen(true);
                            }}
                            className="text-blue-600 hover:bg-blue-50 px-2 py-1 rounded"
                          >
                            Relocate
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* MANUAL RELOCATION MODAL */}
          {manualModalOpen && (
            <div className="fixed inset-0 bg-slate-900/60 z-50 flex items-center justify-center p-4">
              <form onSubmit={handleManualTransfer} className="bg-white border border-slate-200 rounded-premium max-w-sm w-full p-6 shadow-xl text-left space-y-4">
                <h3 className="font-bold text-sm text-slate-900">Relocate Staff Counter</h3>
                
                <div>
                  <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-2">
                    Select Employee
                  </label>
                  <select
                    value={selectedEmpId}
                    onChange={(e) => setSelectedEmpId(e.target.value)}
                    className="w-full border border-slate-200 rounded p-2.5 text-xs text-slate-700 bg-white"
                  >
                    <option value="">-- Choose Employee --</option>
                    {employees.map(emp => (
                      <option key={emp.id} value={emp.id}>{emp.name} ({emp.employee_id})</option>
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
                    {services.map(svc => (
                      <option key={svc.id} value={svc.id}>{svc.name}</option>
                    ))}
                  </select>
                </div>

                <div className="pt-4 flex space-x-3 justify-end">
                  <button
                    type="button"
                    onClick={() => setManualModalOpen(false)}
                    className="bg-white hover:bg-slate-50 text-slate-600 border border-slate-200 font-semibold text-xs px-4 py-2 rounded"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="bg-blue-600 hover:bg-blue-500 text-white font-semibold text-xs px-4 py-2 rounded shadow-sm"
                  >
                    Confirm Relocation
                  </button>
                </div>
              </form>
            </div>
          )}

        </div>
      )}
    </AppShell>
  );
};
