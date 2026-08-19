import React, { useState, useEffect } from 'react';
import { useAuth } from '../../context/AuthContext';
import { useSocket } from '../../context/SocketContext';
import { AppShell } from '../../components/AppShell';
import { Employee, WalkInToken } from '../../types';
import { 
  Users, CheckCircle2, Clock, Loader2, AlertCircle, 
  Play, Check, Coffee, UserMinus, ShieldAlert 
} from 'lucide-react';

export const EmployeeDashboard: React.FC = () => {
  const { user, apiRequest } = useAuth();
  const { triggerQueueChange } = useSocket();

  const [employee, setEmployee] = useState<Employee | null>(null);
  const [activeToken, setActiveToken] = useState<WalkInToken | null>(null);
  const [waitingQueue, setWaitingQueue] = useState<WalkInToken[]>([]);
  const [loading, setLoading] = useState(true);

  // Performance stats mock
  const [servedCount, setServedCount] = useState(8);
  const [avgSvcTime, setAvgSvcTime] = useState(14);

  const fetchQueueData = async () => {
    try {
      const data = await apiRequest('/queues/my-queue');
      setEmployee(data.employee);
      setActiveToken(data.activeToken);
      setWaitingQueue(data.waitingQueue);
    } catch (err) {
      console.error('Failed to fetch employee queue data:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchQueueData();

    // Listen for queue updates (e.g. from websocket events)
    const handleQueueUpdate = () => {
      fetchQueueData();
    };
    window.addEventListener('queue_updated_event', handleQueueUpdate);
    return () => {
      window.removeEventListener('queue_updated_event', handleQueueUpdate);
    };
  }, []);

  const handleStatusChange = async (status: string) => {
    if (!employee) return;
    try {
      const updated = await apiRequest(`/employees/${employee.id}/status`, {
        method: 'PUT',
        body: JSON.stringify({ status })
      });
      setEmployee(prev => prev ? { ...prev, current_status: updated.current_status } : null);
      triggerQueueChange(employee.branch_id || 1);
      fetchQueueData();
    } catch (err: any) {
      alert(err.message || 'Status update failed');
    }
  };

  const handleCallNext = async () => {
    try {
      const data = await apiRequest('/queues/call', { method: 'PUT' });
      setActiveToken(data);
      triggerQueueChange(employee?.branch_id || 1);
      fetchQueueData();
    } catch (err: any) {
      alert(err.message || 'No customers in queue or call failed');
    }
  };

  const handleStartServe = async () => {
    if (!activeToken) return;
    try {
      const data = await apiRequest('/queues/serve', {
        method: 'PUT',
        body: JSON.stringify({ tokenId: activeToken.id })
      });
      setActiveToken(data.token);
      triggerQueueChange(employee?.branch_id || 1);
      fetchQueueData();
    } catch (err: any) {
      alert(err.message || 'Start serving failed');
    }
  };

  const handleCompleteServe = async () => {
    if (!activeToken) return;
    try {
      await apiRequest('/queues/complete', {
        method: 'PUT',
        body: JSON.stringify({ tokenId: activeToken.id })
      });
      setActiveToken(null);
      setServedCount(prev => prev + 1);
      triggerQueueChange(employee?.branch_id || 1);
      fetchQueueData();
    } catch (err: any) {
      alert(err.message || 'Complete serving failed');
    }
  };

  if (loading) {
    return (
      <AppShell title="Employee Workspace" subtitle="Loading secure connection...">
        <div className="flex justify-center py-20">
          <Loader2 className="h-8 w-8 text-blue-600 animate-spin" />
        </div>
      </AppShell>
    );
  }

  const isTransferred = employee?.designation.includes('Support') || employee?.employee_id === 'E04';
  const isAvailable = employee?.current_status === 'available';
  const isBusy = employee?.current_status === 'busy';
  const isBreak = employee?.current_status === 'break';
  const isUnavailable = employee?.current_status === 'unavailable';

  return (
    <AppShell title="Employee Counter Console" subtitle={`Staff ID: ${employee?.employee_id} | Name: ${user?.name}`}>
      
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 text-left">
        
        {/* LEFT COLUMN: STATUS & DESIGNATION */}
        <div className="lg:col-span-1 space-y-6">
          
          {/* ASSIGNMENT CARD */}
          <div className="bg-white border border-slate-200 rounded-premium p-6 shadow-sm">
            <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-2">Assignment details</h3>
            <div className="flex items-center space-x-2">
              <span className="text-sm font-bold text-slate-900">{employee?.designation}</span>
            </div>
            
            <div className="mt-4 pt-4 border-t border-slate-100 space-y-1">
              <span className="text-[10px] text-slate-400 font-bold uppercase">Current Counter</span>
              <p className="text-sm font-bold text-blue-600">
                {employee?.current_service_name || 'General Support (Idle)'}
              </p>
            </div>

            {/* RELOCATION STORY DETAILS IF E04 */}
            {isTransferred && employee?.current_service_id === 2 && (
              <div className="mt-4 bg-blue-50/50 border border-blue-100 rounded p-4">
                <div className="flex items-start space-x-2">
                  <ShieldAlert className="h-4.5 w-4.5 text-blue-600 shrink-0 mt-0.5" />
                  <div className="text-[11px] leading-relaxed text-blue-800">
                    <span className="font-bold">TEMPORARY TRANSFER ACTIVE</span>
                    <p className="mt-1">Relocated from Accounts Support to Home Loans Consultation.</p>
                    <p className="mt-1 text-slate-500 font-medium">Reason: High Loan service demand & wait times. Approved by Branch Manager.</p>
                    <p className="mt-1 font-bold text-slate-600 italic">"AI-assisted recommendation approved by Branch Manager"</p>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* STATUS CONTROLS */}
          <div className="bg-white border border-slate-200 rounded-premium p-6 shadow-sm">
            <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-4">My Status Controls</h3>
            
            <div className="flex flex-col space-y-2">
              <button 
                onClick={() => handleStatusChange('available')}
                className={`w-full flex items-center justify-between p-3 rounded-lg border text-xs font-semibold transition ${
                  isAvailable 
                    ? 'bg-emerald-50 border-emerald-300 text-emerald-700' 
                    : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                }`}
              >
                <div className="flex items-center space-x-2">
                  <CheckCircle2 className="h-4.5 w-4.5 text-emerald-500" />
                  <span>Available (Idle)</span>
                </div>
                {isAvailable && <span className="w-2.5 h-2.5 bg-emerald-500 rounded-full"></span>}
              </button>

              <button 
                onClick={() => handleStatusChange('busy')}
                className={`w-full flex items-center justify-between p-3 rounded-lg border text-xs font-semibold transition ${
                  isBusy 
                    ? 'bg-amber-50 border-amber-300 text-amber-700' 
                    : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                }`}
              >
                <div className="flex items-center space-x-2">
                  <Clock className="h-4.5 w-4.5 text-amber-500" />
                  <span>Busy serving</span>
                </div>
                {isBusy && <span className="w-2.5 h-2.5 bg-amber-500 rounded-full"></span>}
              </button>

              <button 
                onClick={() => handleStatusChange('break')}
                className={`w-full flex items-center justify-between p-3 rounded-lg border text-xs font-semibold transition ${
                  isBreak 
                    ? 'bg-blue-50 border-blue-300 text-blue-700' 
                    : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                }`}
              >
                <div className="flex items-center space-x-2">
                  <Coffee className="h-4.5 w-4.5 text-blue-500" />
                  <span>On Break</span>
                </div>
                {isBreak && <span className="w-2.5 h-2.5 bg-blue-500 rounded-full"></span>}
              </button>

              <button 
                onClick={() => handleStatusChange('unavailable')}
                className={`w-full flex items-center justify-between p-3 rounded-lg border text-xs font-semibold transition ${
                  isUnavailable 
                    ? 'bg-slate-100 border-slate-300 text-slate-700' 
                    : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                }`}
              >
                <div className="flex items-center space-x-2">
                  <UserMinus className="h-4.5 w-4.5 text-slate-400" />
                  <span>Unavailable</span>
                </div>
                {isUnavailable && <span className="w-2.5 h-2.5 bg-slate-500 rounded-full"></span>}
              </button>
            </div>
          </div>

          {/* KPIs */}
          <div className="grid grid-cols-2 gap-4">
            <div className="bg-white border border-slate-200 rounded-premium p-4 shadow-sm">
              <span className="text-[10px] text-slate-400 font-bold uppercase">Served Today</span>
              <p className="text-xl font-bold text-slate-800 mt-1">{servedCount}</p>
            </div>
            <div className="bg-white border border-slate-200 rounded-premium p-4 shadow-sm">
              <span className="text-[10px] text-slate-400 font-bold uppercase">Avg Handle Time</span>
              <p className="text-xl font-bold text-slate-800 mt-1">{avgSvcTime} mins</p>
            </div>
          </div>
        </div>

        {/* RIGHT COLUMN: ACTIVE QUEUE WORKSPACE */}
        <div className="lg:col-span-2 space-y-6">
          
          {/* ACTIVE CALL WORKSPACE */}
          <div className="bg-white border border-slate-200 rounded-premium p-6 shadow-sm">
            <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-4">Active Workspace</h3>
            
            {activeToken ? (
              <div className="space-y-6">
                <div className="bg-slate-50 rounded-lg p-5 border border-slate-100 flex justify-between items-center">
                  <div>
                    <span className="bg-blue-600 text-white font-extrabold text-[9px] px-2 py-0.5 rounded">
                      {activeToken.status.toUpperCase()}
                    </span>
                    <h2 className="text-3xl font-black text-slate-900 mt-2">
                      Token: <span className="text-blue-600">{activeToken.token_number}</span>
                    </h2>
                    <p className="text-xs text-slate-400 mt-1">
                      Customer Tier: Gold • Service: {activeToken.service_name}
                    </p>
                  </div>
                  
                  <div className="text-right">
                    <p className="text-[10px] text-slate-400">Total Wait Time</p>
                    <p className="text-base font-bold text-slate-700">~{activeToken.estimated_wait_time || 15} mins</p>
                  </div>
                </div>

                <div className="bg-blue-50/20 border border-blue-100/40 rounded p-4 text-xs text-slate-600 space-y-2">
                  <span className="font-bold text-blue-700 flex items-center space-x-1">
                    <AlertCircle className="h-4 w-4" />
                    <span>Required Service Verification Documents</span>
                  </span>
                  <ul className="list-disc pl-4 mt-1 space-y-1">
                    <li>Customer Identification (Aadhaar or Passport check)</li>
                    <li>For Loan consultations: Income statements & application draft</li>
                    <li>Verify signature matching profile files</li>
                  </ul>
                </div>

                <div className="flex space-x-3">
                  {activeToken.status === 'called' ? (
                    <button
                      onClick={handleStartServe}
                      className="flex-1 bg-blue-600 hover:bg-blue-500 text-white font-semibold text-xs py-3.5 rounded shadow-sm transition flex items-center justify-center space-x-2"
                    >
                      <Play className="h-4 w-4 fill-current" />
                      <span>Start Serving Customer</span>
                    </button>
                  ) : (
                    <button
                      onClick={handleCompleteServe}
                      className="flex-1 bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-xs py-3.5 rounded shadow-sm transition flex items-center justify-center space-x-2"
                    >
                      <Check className="h-4.5 w-4.5" />
                      <span>Complete Service Session</span>
                    </button>
                  )}
                </div>
              </div>
            ) : (
              <div className="py-12 text-center space-y-4">
                <Users className="h-10 w-10 text-slate-300 mx-auto" />
                <div className="max-w-xs mx-auto">
                  <p className="text-xs text-slate-500 font-medium">
                    No customer is currently called at your counter. Set status to Available and pull the next customer.
                  </p>
                </div>
                <button
                  onClick={handleCallNext}
                  disabled={!isAvailable}
                  className="bg-blue-600 hover:bg-blue-500 text-white font-semibold text-xs px-6 py-3 rounded shadow-sm transition disabled:opacity-40"
                >
                  Call Next Customer
                </button>
              </div>
            )}
          </div>

          {/* QUEUE WAITING LIST */}
          <div className="bg-white border border-slate-200 rounded-premium p-6 shadow-sm">
            <div className="flex justify-between items-center mb-4">
              <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider">Queue Waiting Line</h3>
              <span className="text-[10px] font-bold text-slate-400 uppercase">{waitingQueue.length} customers</span>
            </div>

            {waitingQueue.length === 0 ? (
              <div className="py-10 text-center text-xs text-slate-400">
                No customers currently waiting in this service department queue.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="border-b border-slate-100 text-slate-400 uppercase font-semibold text-[10px] text-left">
                      <th className="pb-2">Token</th>
                      <th className="pb-2">Service</th>
                      <th className="pb-2">Customer</th>
                      <th className="pb-2">Wait Time</th>
                      <th className="pb-2 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {waitingQueue.map((item, idx) => (
                      <tr key={item.id} className="border-b border-slate-50 hover:bg-slate-50/50">
                        <td className="py-3 font-bold text-blue-600">{item.token_number}</td>
                        <td className="py-3 text-slate-500">{item.service_name}</td>
                        <td className="py-3 text-slate-700 font-medium">{item.customer_name || 'Walk-in'}</td>
                        <td className="py-3 text-slate-500">{idx * 5 + 3} mins ago</td>
                        <td className="py-3 text-right">
                          <button
                            onClick={handleCallNext}
                            disabled={!isAvailable || idx > 0}
                            className="bg-blue-50 hover:bg-blue-100 text-blue-600 font-semibold px-2.5 py-1 rounded disabled:opacity-40"
                          >
                            Serve
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

        </div>

      </div>

    </AppShell>
  );
};
