import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useSocket } from '../../context/SocketContext';
import { AppShell } from '../../components/AppShell';
import { Service, Branch } from '../../types';
import { 
  CheckCircle, ArrowLeft, Loader2, Info, 
  MapPin, AlertTriangle, HelpCircle, Calendar 
} from 'lucide-react';

export const BookVisit: React.FC = () => {
  const { apiRequest } = useAuth();
  const { triggerQueueChange } = useSocket();
  const navigate = useNavigate();

  const [step, setStep] = useState(1);
  const [services, setServices] = useState<Service[]>([]);
  const [branches, setBranches] = useState<Branch[]>([]);
  const [loading, setLoading] = useState(true);

  // Selections
  const [selectedService, setSelectedService] = useState<Service | null>(null);
  const [selectedBranch, setSelectedBranch] = useState<Branch | null>(null);
  const [selectedDate, setSelectedDate] = useState('');
  const [selectedTimeSlot, setSelectedTimeSlot] = useState<string | null>(null);
  const [bookingNotes, setBookingNotes] = useState('');
  const [redirectionShow, setRedirectionShow] = useState(false);

  // Time slot forecasts
  const [forecastSlots, setForecastSlots] = useState<any[]>([]);
  const [bookingComplete, setBookingComplete] = useState<any>(null);

  // Mock slot data fallback if forecast API fails
  const baseSlots = [
    { time: '10:00:00', label: '10:00 AM', load: 'low', wait: '5 - 8 mins', recommended: false },
    { time: '11:00:00', label: '11:00 AM', load: 'moderate', wait: '10 - 15 mins', recommended: false },
    { time: '12:00:00', label: '12:00 PM', load: 'high', wait: '25 - 35 mins', recommended: false },
    { time: '13:00:00', label: '01:00 PM', load: 'high', wait: '30 - 42 mins', recommended: false },
    { time: '15:00:00', label: '03:00 PM', load: 'low', wait: '5 - 10 mins', recommended: true }, // Recommended!
  ];

  useEffect(() => {
    const fetchData = async () => {
      try {
        const svcs = await apiRequest('/services');
        const brs = await apiRequest('/branches');
        setServices(svcs);
        setBranches(brs);
      } catch (err) {
        console.error('Error fetching services/branches:', err);
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, []);

  const handleServiceSelect = (svc: Service) => {
    setSelectedService(svc);
    if (svc.digital_eligible) {
      setRedirectionShow(true);
    } else {
      setStep(2);
    }
  };

  const handleBranchSelect = (branch: Branch) => {
    setSelectedBranch(branch);
    // Set default date as today
    const today = new Date().toISOString().split('T')[0];
    setSelectedDate(today);
    fetchForecast(branch.id, today);
    setStep(3);
  };

  const fetchForecast = async (branchId: number, date: string) => {
    try {
      const data = await apiRequest(`/branches/${branchId}/load-forecast?date=${date}`);
      
      // Map API time slots into slot selections
      const formatted = data.map((f: any) => {
        const startH = parseInt(f.timeSlot.split(' - ')[0].split(':')[0]);
        let timeStr = `${startH}:00:00`;
        let label = `${startH > 12 ? startH - 12 : startH}:00 ${startH >= 12 ? 'PM' : 'AM'}`;
        if (startH === 12) label = '12:00 PM';
        
        let waitStr = `${f.predictedWaitTime - 5} - ${f.predictedWaitTime + 5} mins`;
        if (f.predictedWaitTime <= 10) waitStr = '5 - 10 mins';

        return {
          time: timeStr,
          label,
          load: f.predictedLoad,
          wait: waitStr,
          rawWait: f.predictedWaitTime,
          recommended: f.predictedLoad === 'low'
        };
      });

      // Sort by time
      formatted.sort((x: any, y: any) => x.time.localeCompare(y.time));
      setForecastSlots(formatted);
    } catch (err) {
      console.error('Failed to fetch forecasts, falling back:', err);
      setForecastSlots(baseSlots);
    }
  };

  const handleDateChange = (date: string) => {
    setSelectedDate(date);
    if (selectedBranch) {
      fetchForecast(selectedBranch.id, date);
    }
  };

  const handleBookAppointment = async () => {
    if (!selectedBranch || !selectedService || !selectedDate || !selectedTimeSlot) return;
    
    setLoading(true);
    try {
      const payload = {
        branch_id: selectedBranch.id,
        service_id: selectedService.id,
        date: selectedDate,
        start_time: selectedTimeSlot,
        booking_source: 'website'
      };

      const result = await apiRequest('/appointments', {
        method: 'POST',
        body: JSON.stringify(payload)
      });

      // Trigger socket reload
      triggerQueueChange(selectedBranch.id);

      setBookingComplete(result);
      setStep(4);
    } catch (err: any) {
      alert(err.message || 'Failed to submit appointment booking');
    } finally {
      setLoading(false);
    }
  };

  return (
    <AppShell title="Book a Branch Visit" subtitle="Skip the queues by locking in a slot optimized by AI load predictions.">
      
      {/* STEPS BREADCRUMB */}
      {step < 4 && (
        <div className="flex items-center space-x-2 text-xs font-semibold text-slate-400 mb-8 border-b border-slate-200 pb-4">
          <span className={step === 1 ? 'text-blue-600 font-bold' : ''}>1. Select Service</span>
          <span>/</span>
          <span className={step === 2 ? 'text-blue-600 font-bold' : ''}>2. Select Branch</span>
          <span>/</span>
          <span className={step === 3 ? 'text-blue-600 font-bold' : ''}>3. Date & Time Forecast</span>
        </div>
      )}

      {loading && step !== 3 && (
        <div className="flex items-center justify-center py-20">
          <Loader2 className="h-8 w-8 text-blue-600 animate-spin" />
        </div>
      )}

      {/* STEP 1: SERVICE SELECTION */}
      {!loading && step === 1 && (
        <div className="text-left">
          <h3 className="text-base font-bold text-slate-800 mb-4">What service do you need today?</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {services.map((svc) => (
              <button
                key={svc.id}
                onClick={() => handleServiceSelect(svc)}
                className="bg-white border border-slate-200 hover:border-blue-300 hover:bg-blue-50/10 p-5 rounded-premium text-left transition flex items-start justify-between shadow-sm"
              >
                <div className="max-w-[80%]">
                  <span className="text-[10px] bg-slate-100 text-slate-500 uppercase font-semibold px-2 py-0.5 rounded">
                    {svc.category}
                  </span>
                  <h4 className="font-bold text-sm text-slate-900 mt-2">{svc.name}</h4>
                  <p className="text-xs text-slate-400 mt-1">{svc.description}</p>
                </div>
                {svc.digital_eligible && (
                  <span className="text-[9px] bg-emerald-100 text-emerald-800 font-semibold px-2 py-0.5 rounded shrink-0">
                    Digital Available
                  </span>
                )}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* REDIRECTION POPUP IN STEP 1 */}
      {redirectionShow && selectedService && (
        <div className="fixed inset-0 bg-slate-900/60 z-50 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-premium max-w-md w-full p-6 shadow-xl text-left">
            <div className="flex items-center space-x-2 text-emerald-600 mb-4">
              <CheckCircle className="h-6 w-6" />
              <h3 className="font-bold text-base text-slate-900">Digital Service Recommended</h3>
            </div>
            
            <p className="text-xs text-slate-600 leading-relaxed">
              You selected <span className="font-bold text-slate-800">{selectedService.name}</span>. This request can be completed instantly online via digital banking, eliminating your travel and wait times entirely.
            </p>

            <div className="bg-slate-50 rounded p-3 mt-4 text-xs border border-slate-100">
              <span className="font-semibold text-slate-700">Digital Option:</span>
              <p className="text-slate-500 mt-0.5">Instant online confirmation (estimated time: 5 minutes).</p>
            </div>

            <div className="mt-6 flex flex-col space-y-2">
              <button
                onClick={() => {
                  setRedirectionShow(false);
                  alert("Redirecting to online portal... Service session successfully solved digitally.");
                  navigate('/customer');
                }}
                className="w-full bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-xs py-3 rounded shadow-sm transition"
              >
                Complete Online (5 mins)
              </button>
              <button
                onClick={() => {
                  setRedirectionShow(false);
                  setStep(2);
                }}
                className="w-full bg-white hover:bg-slate-50 text-slate-600 font-semibold text-xs py-3 rounded border border-slate-200 transition text-center"
              >
                Visit Branch Instead
              </button>
            </div>
          </div>
        </div>
      )}

      {/* STEP 2: BRANCH SELECTION */}
      {step === 2 && (
        <div className="text-left">
          <button 
            onClick={() => setStep(1)} 
            className="flex items-center space-x-1 text-xs text-slate-400 hover:text-slate-600 mb-6"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Back to services</span>
          </button>
          
          <h3 className="text-base font-bold text-slate-800 mb-4">Select a Branch</h3>
          
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {branches.map((b) => (
              <button
                key={b.id}
                onClick={() => handleBranchSelect(b)}
                className="bg-white border border-slate-200 hover:border-blue-300 hover:bg-blue-50/10 p-5 rounded-premium text-left transition shadow-sm flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between">
                    <h4 className="font-bold text-sm text-slate-900">{b.branch_name}</h4>
                    <span className={`text-[10px] uppercase font-bold px-2 py-0.5 rounded ${
                      b.status === 'active' 
                        ? 'bg-emerald-50 text-emerald-600' 
                        : 'bg-red-50 text-red-600'
                    }`}>
                      {b.status}
                    </span>
                  </div>
                  <p className="text-xs text-slate-400 mt-2 flex items-center">
                    <MapPin className="h-3.5 w-3.5 mr-1 shrink-0" />
                    <span>{b.address}, {b.city}</span>
                  </p>
                  <p className="text-xs text-slate-500 mt-1">Hours: {b.working_hours}</p>
                </div>
                
                {/* Specific load badge */}
                <div className="mt-4 pt-4 border-t border-slate-100 flex justify-between items-center w-full text-[11px]">
                  <span className="text-slate-400">Current Load Pressure:</span>
                  <span className={`font-bold uppercase ${
                    b.id === 1 ? 'text-red-500' : (b.id === 3 ? 'text-emerald-500' : 'text-slate-600')
                  }`}>
                    {b.id === 1 ? 'CRITICAL (High demand)' : (b.id === 3 ? 'LOW (No queue)' : 'MODERATE')}
                  </span>
                </div>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* STEP 3: DATE & TIME FORECAST */}
      {step === 3 && selectedBranch && selectedService && (
        <div className="text-left">
          <button 
            onClick={() => setStep(2)} 
            className="flex items-center space-x-1 text-xs text-slate-400 hover:text-slate-600 mb-6"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Back to branches</span>
          </button>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Left selector */}
            <div className="lg:col-span-1 space-y-4">
              <div className="bg-white border border-slate-200 p-5 rounded-premium shadow-sm">
                <h4 className="font-bold text-xs text-slate-400 uppercase tracking-wider mb-2">Visit Summary</h4>
                <p className="text-sm font-bold text-slate-900">{selectedService.name}</p>
                <p className="text-xs text-slate-500 mt-1">{selectedBranch.branch_name}</p>
              </div>

              <div className="bg-white border border-slate-200 p-5 rounded-premium shadow-sm">
                <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider mb-2">
                  Select Date
                </label>
                <input 
                  type="date"
                  value={selectedDate}
                  onChange={(e) => handleDateChange(e.target.value)}
                  className="w-full border border-slate-200 rounded p-2.5 text-xs text-slate-700 bg-white"
                />
              </div>
            </div>

            {/* Right forecasted slots list */}
            <div className="lg:col-span-2 bg-white border border-slate-200 p-6 rounded-premium shadow-sm">
              <h3 className="font-bold text-sm text-slate-800 mb-2 flex items-center space-x-2">
                <Calendar className="h-4.5 w-4.5 text-blue-600" />
                <span>AI Predicted Branch Load Curve ({selectedDate})</span>
              </h3>
              <p className="text-xs text-slate-400 mb-4">
                Recommended slots are highlighted in green based on predicted footfall dips and available qualified staff.
              </p>

              <div className="space-y-2 max-h-72 overflow-y-auto pr-2 custom-scrollbar">
                {forecastSlots.map((slot) => {
                  const isCritical = slot.load === 'critical';
                  const isHigh = slot.load === 'high';
                  const isMod = slot.load === 'moderate';
                  
                  return (
                    <button
                      key={slot.time}
                      onClick={() => setSelectedTimeSlot(slot.time)}
                      className={`w-full flex items-center justify-between p-3.5 border rounded-lg transition text-left ${
                        selectedTimeSlot === slot.time 
                          ? 'border-blue-600 bg-blue-50/10' 
                          : 'border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      <div className="flex items-center space-x-3">
                        <span className="font-bold text-xs text-slate-800">{slot.label}</span>
                        {slot.recommended && (
                          <span className="bg-emerald-100 text-emerald-800 font-extrabold text-[9px] px-2 py-0.5 rounded">
                            RECOMMENDED
                          </span>
                        )}
                      </div>

                      <div className="flex items-center space-x-6">
                        <div className="text-right">
                          <p className="text-[10px] text-slate-400">Load Level</p>
                          <span className={`text-[10px] font-bold uppercase ${
                            isCritical ? 'text-red-600 font-black' : (isHigh ? 'text-red-500' : (isMod ? 'text-amber-500' : 'text-emerald-500'))
                          }`}>
                            {slot.load}
                          </span>
                        </div>
                        <div className="text-right min-w-[70px]">
                          <p className="text-[10px] text-slate-400">Avg Wait</p>
                          <span className="text-[10px] font-extrabold text-slate-700">{slot.wait}</span>
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>

              {selectedTimeSlot && (
                <div className="mt-6 pt-6 border-t border-slate-100">
                  <label className="block text-xs font-bold text-slate-700 mb-2">
                    Optional Visit Notes / Reason
                  </label>
                  <textarea 
                    value={bookingNotes}
                    onChange={(e) => setBookingNotes(e.target.value)}
                    placeholder="e.g. Mortgage details discussion..."
                    className="w-full border border-slate-200 rounded p-2 text-xs focus:outline-none focus:border-blue-600"
                    rows={2}
                  />

                  <button
                    onClick={handleBookAppointment}
                    className="mt-4 bg-blue-600 hover:bg-blue-500 text-white font-semibold text-xs px-6 py-3 rounded shadow-sm transition"
                  >
                    Confirm Secure Booking
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* STEP 4: BOOKING COMPLETE */}
      {step === 4 && bookingComplete && (
        <div className="bg-white border border-slate-200 rounded-premium max-w-md mx-auto p-8 shadow-md text-center">
          <CheckCircle className="h-14 w-14 text-emerald-500 mx-auto mb-4" />
          <h2 className="text-xl font-bold text-slate-900">Booking Confirmed!</h2>
          <p className="text-xs text-slate-400 mt-2">
            Your appointment has been successfully stored in the EASE system.
          </p>

          <div className="bg-slate-50 border border-slate-100 rounded-lg p-4 mt-6 space-y-2 text-left text-xs">
            <div className="flex justify-between">
              <span className="text-slate-400">Branch:</span>
              <span className="font-bold text-slate-700">{selectedBranch?.branch_name}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">Service:</span>
              <span className="font-bold text-slate-700">{selectedService?.name}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">Date:</span>
              <span className="font-bold text-slate-700">{selectedDate}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">Time:</span>
              <span className="font-bold text-slate-700">{selectedTimeSlot}</span>
            </div>
            <div className="flex justify-between border-t border-slate-200 pt-2 font-bold">
              <span className="text-slate-400">Predicted Load:</span>
              <span className="text-blue-600 uppercase">{bookingComplete.predicted_load}</span>
            </div>
          </div>

          <div className="mt-8 flex space-x-3">
            <button
              onClick={() => navigate('/customer')}
              className="flex-1 bg-blue-600 hover:bg-blue-500 text-white font-semibold text-xs py-3 rounded transition shadow-sm"
            >
              Go to Dashboard
            </button>
            <button
              onClick={() => navigate('/customer/my-tokens')}
              className="flex-1 bg-white hover:bg-slate-50 text-slate-600 border border-slate-200 font-semibold text-xs py-3 rounded transition"
            >
              My Appointments
            </button>
          </div>
        </div>
      )}

    </AppShell>
  );
};
