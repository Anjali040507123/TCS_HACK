import React, { useState, useEffect } from 'react';
import { useAuth } from '../../context/AuthContext';
import { useSocket } from '../../context/SocketContext';
import { AppShell } from '../../components/AppShell';
import { Appointment, WalkInToken } from '../../types';
import { 
  Calendar, Clock, Trash2, CheckCircle2, 
  MapPin, Loader2, RefreshCw 
} from 'lucide-react';

export const MyTokens: React.FC = () => {
  const { apiRequest } = useAuth();
  const { triggerQueueChange } = useSocket();

  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [activeToken, setActiveToken] = useState<WalkInToken | null>(null);
  const [loading, setLoading] = useState(true);

  const fetchData = async () => {
    try {
      // 1. Fetch appointments
      const appts = await apiRequest('/appointments');
      setAppointments(appts);

      // 2. Fetch active token
      const token = await apiRequest('/walk-ins/active');
      setActiveToken(token);
    } catch (err) {
      console.error('Failed to fetch user tokens:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();

    // Listen for queue updates
    const handleQueueUpdate = () => {
      fetchData();
    };
    window.addEventListener('queue_updated_event', handleQueueUpdate);
    return () => {
      window.removeEventListener('queue_updated_event', handleQueueUpdate);
    };
  }, []);

  const handleCancelAppointment = async (apptId: number, branchId: number) => {
    if (!confirm('Are you sure you want to cancel this appointment?')) return;
    try {
      await apiRequest(`/appointments/${apptId}/cancel`, { method: 'PUT' });
      triggerQueueChange(branchId);
      fetchData();
    } catch (err: any) {
      alert(err.message || 'Cancellation failed');
    }
  };

  const handleCheckIn = async (apptId: number) => {
    try {
      const data = await apiRequest(`/appointments/${apptId}/check-in`, { method: 'PUT' });
      triggerQueueChange(data.token.branch_id);
      alert(`Check-in successful! Your ticket number is: ${data.token.token_number}`);
      fetchData();
    } catch (err: any) {
      alert(err.message || 'Check-in failed');
    }
  };

  const handleLeaveQueue = async (tokenId: number, branchId: number) => {
    if (!confirm('Are you sure you want to leave the waiting queue?')) return;
    try {
      await apiRequest(`/walk-ins/${tokenId}/leave`, { method: 'PUT' });
      triggerQueueChange(branchId);
      fetchData();
    } catch (err: any) {
      alert(err.message || 'Leave queue failed');
    }
  };

  return (
    <AppShell title="My Appointments & Tokens" subtitle="Monitor your check-ins, queue positions and wait times.">
      <div className="flex justify-end mb-4">
        <button 
          onClick={fetchData}
          className="flex items-center space-x-1.5 text-xs text-slate-500 hover:text-slate-700 bg-white border border-slate-200 px-3 py-1.5 rounded transition"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          <span>Refresh Live Data</span>
        </button>
      </div>

      {loading ? (
        <div className="flex justify-center py-20">
          <Loader2 className="h-8 w-8 text-blue-600 animate-spin" />
        </div>
      ) : (
        <div className="space-y-8 text-left">
          
          {/* ACTIVE QUEUE TICKET */}
          <div>
            <h3 className="text-sm font-bold text-slate-800 uppercase tracking-wider mb-3">Active Waiting Token</h3>
            {activeToken ? (
              <div className="bg-slate-900 border-l-4 border-blue-600 rounded-premium p-6 shadow-md text-slate-100 flex flex-col sm:flex-row sm:items-center justify-between">
                <div>
                  <div className="flex items-center space-x-2">
                    <span className="bg-blue-600 text-white font-bold text-[10px] uppercase px-2 py-0.5 rounded">Active ticket</span>
                    <span className="text-slate-400 text-xs">Issued {new Date(activeToken.issued_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                  </div>
                  <h4 className="text-2xl font-bold mt-2">Token Number: <span className="text-blue-400">{activeToken.token_number}</span></h4>
                  <p className="text-xs text-slate-400 mt-1">Service: {activeToken.service_name} • Branch: {activeToken.branch_name}</p>
                </div>

                <div className="flex items-center space-x-8 mt-4 sm:mt-0 pt-4 sm:pt-0 border-t border-slate-800 sm:border-0 justify-between">
                  <div className="text-left">
                    <p className="text-[10px] text-slate-400 uppercase font-semibold">Place In Line</p>
                    <p className="text-2xl font-black text-emerald-500 mt-0.5">{activeToken.queue_position}</p>
                  </div>
                  <div className="text-left">
                    <p className="text-[10px] text-slate-400 uppercase font-semibold">Estimated Wait</p>
                    <p className="text-2xl font-black text-amber-500 mt-0.5">~{activeToken.estimated_wait_time} mins</p>
                  </div>
                  <button 
                    onClick={() => handleLeaveQueue(activeToken.id, activeToken.branch_id)}
                    className="p-2 text-red-400 hover:text-red-300 hover:bg-slate-800 rounded transition shrink-0"
                    title="Leave Queue"
                  >
                    <Trash2 className="h-5 w-5" />
                  </button>
                </div>
              </div>
            ) : (
              <div className="bg-white border border-slate-200 rounded-premium p-6 text-center text-xs text-slate-400 shadow-sm">
                You do not have an active walk-in token. Go to a branch or check-in an appointment to enter the queue.
              </div>
            )}
          </div>

          {/* APPOINTMENTS LIST */}
          <div>
            <h3 className="text-sm font-bold text-slate-800 uppercase tracking-wider mb-3">Appointments Registry</h3>
            {appointments.length === 0 ? (
              <div className="bg-white border border-slate-200 rounded-premium p-6 text-center text-xs text-slate-400 shadow-sm">
                No appointments booked yet.
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {appointments.map((appt) => {
                  const isBooked = appt.status === 'booked';
                  const isCheckedIn = appt.status === 'checked_in';
                  const isCompleted = appt.status === 'completed';
                  const isCancelled = appt.status === 'cancelled';
                  
                  return (
                    <div 
                      key={appt.id}
                      className="bg-white border border-slate-200 rounded-premium p-5 shadow-sm flex flex-col justify-between"
                    >
                      <div>
                        <div className="flex justify-between items-start">
                          <span className={`text-[10px] uppercase font-bold px-2 py-0.5 rounded ${
                            isCheckedIn 
                              ? 'bg-blue-50 text-blue-600' 
                              : (isCompleted ? 'bg-emerald-50 text-emerald-600' : (isCancelled ? 'bg-slate-100 text-slate-400' : 'bg-amber-50 text-amber-600'))
                          }`}>
                            {appt.status.replace('_', ' ')}
                          </span>
                          <span className="text-[10px] text-slate-400 font-semibold">{appt.booking_source} booking</span>
                        </div>

                        <h4 className="font-bold text-sm text-slate-900 mt-3">{appt.service_name}</h4>
                        
                        <div className="mt-3 space-y-1.5 text-xs text-slate-500">
                          <p className="flex items-center">
                            <MapPin className="h-3.5 w-3.5 mr-2 text-slate-400" />
                            <span>{appt.branch_name}</span>
                          </p>
                          <p className="flex items-center">
                            <Calendar className="h-3.5 w-3.5 mr-2 text-slate-400" />
                            <span>Date: {appt.date.split('T')[0]}</span>
                          </p>
                          <p className="flex items-center">
                            <Clock className="h-3.5 w-3.5 mr-2 text-slate-400" />
                            <span>Time: {appt.start_time} - {appt.end_time}</span>
                          </p>
                        </div>
                      </div>

                      {isBooked && (
                        <div className="mt-5 pt-4 border-t border-slate-100 flex items-center justify-between">
                          <div className="text-left text-[11px]">
                            <span className="text-slate-400">Predicted Load: </span>
                            <span className="font-bold text-slate-700 uppercase">{appt.predicted_load}</span>
                          </div>

                          <div className="flex space-x-2">
                            <button
                              onClick={() => handleCancelAppointment(appt.id, appt.branch_id)}
                              className="text-red-600 hover:bg-red-50 p-2 rounded text-xs transition"
                            >
                              Cancel
                            </button>
                            <button
                              onClick={() => handleCheckIn(appt.id)}
                              className="bg-blue-600 hover:bg-blue-500 text-white font-semibold text-xs px-3 py-1.5 rounded transition"
                            >
                              Check-In
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

        </div>
      )}
    </AppShell>
  );
};
