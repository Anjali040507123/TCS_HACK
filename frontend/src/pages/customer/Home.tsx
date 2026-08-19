import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useSocket } from '../../context/SocketContext';
import { AppShell } from '../../components/AppShell';
import { Service, Branch } from '../../types';
import { 
  Calendar, CreditCard, Clock, MapPin, 
  MessageSquare, ArrowRight, Sparkles, ExternalLink, X,
  Loader2, CheckCircle, AlertCircle, HelpCircle, Shield, Info, ArrowLeft
} from 'lucide-react';

interface ChatMessage {
  sender: 'user' | 'ai';
  text: string;
  action?: any;
}

interface BookingState {
  step: 'chat' | 'branch_selection' | 'date_selection' | 'slot_selection' | 'collect_info' | 'confirmation' | 'success' | 'walkin_branch_selection' | 'walkin_service_selection' | 'walkin_success';
  intent: 'booking' | 'digital' | 'walkin' | null;
  selectedService: Service | null;
  selectedBranch: Branch | null;
  selectedDate: string;
  selectedSlot: any | null;
  tempPhone: string;
  appointmentResult: any | null;
  walkInResult: any | null;
}

export const CustomerHome: React.FC = () => {
  const { user, apiRequest } = useAuth();
  const { triggerQueueChange } = useSocket();
  const navigate = useNavigate();

  const [activeToken, setActiveToken] = useState<any>(null);
  const [upcomingAppt, setUpcomingAppt] = useState<any>(null);
  const [assistantOpen, setAssistantOpen] = useState(false);
  const [chatText, setChatText] = useState('');
  
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([
    { 
      sender: 'ai', 
      text: `Good morning, ${user?.name}. How can I assist you with your banking operations today? Type your request (e.g. "I want to open a loan" or "get an account statement") and I will check if you can do it online or help you book a branch visit right here.` 
    }
  ]);

  const [loading, setLoading] = useState(true);
  const [profile, setProfile] = useState<any>(null);
  const [services, setServices] = useState<Service[]>([]);
  const [branches, setBranches] = useState<Branch[]>([]);
  const [forecastSlots, setForecastSlots] = useState<any[]>([]);
  const [assistantLoading, setAssistantLoading] = useState(false);

  const [bookingState, setBookingState] = useState<BookingState>({
    step: 'chat',
    intent: null,
    selectedService: null,
    selectedBranch: null,
    selectedDate: '',
    selectedSlot: null,
    tempPhone: '',
    appointmentResult: null,
    walkInResult: null
  });

  const chatBottomRef = useRef<HTMLDivElement>(null);

  // Auto scroll chat to bottom
  useEffect(() => {
    if (chatBottomRef.current) {
      chatBottomRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [chatMessages, bookingState.step]);

  const fetchDashboardData = async () => {
    try {
      // 1. Get active token
      const tokenData = await apiRequest('/walk-ins/active');
      setActiveToken(tokenData);

      // 2. Get appointments
      const appts = await apiRequest('/appointments');
      const pending = appts.filter((a: any) => ['booked', 'confirmed', 'checked_in'].includes(a.status));
      if (pending.length > 0) {
        setUpcomingAppt(pending[0]);
      } else {
        setUpcomingAppt(null);
      }
    } catch (err) {
      console.error('Error fetching customer dashboard data:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDashboardData();
    
    // Listen for queue updates via system events
    const handleQueueUpdate = () => {
      fetchDashboardData();
    };
    window.addEventListener('queue_updated_event', handleQueueUpdate);
    return () => {
      window.removeEventListener('queue_updated_event', handleQueueUpdate);
    };
  }, []);

  // Fetch initial metadata on mount
  useEffect(() => {
    const fetchMetadata = async () => {
      try {
        const [prof, svcs, brs] = await Promise.all([
          apiRequest('/auth/me'),
          apiRequest('/services'),
          apiRequest('/branches')
        ]);
        setProfile(prof);
        setServices(svcs);
        setBranches(brs);
      } catch (err) {
        console.error('Error loading metadata in Home:', err);
      }
    };
    fetchMetadata();
  }, []);

  // Fetch load forecast and slots
  const fetchForecast = async (branchId: number, date: string) => {
    setAssistantLoading(true);
    try {
      const data = await apiRequest(`/branches/${branchId}/load-forecast?date=${date}`);
      
      const baseSlots = [
        { time: '10:00:00', label: '10:00 AM', load: 'low', wait: '5 - 8 mins', recommended: false },
        { time: '11:00:00', label: '11:00 AM', load: 'moderate', wait: '10 - 15 mins', recommended: false },
        { time: '12:00:00', label: '12:00 PM', load: 'high', wait: '25 - 35 mins', recommended: false },
        { time: '13:00:00', label: '01:00 PM', load: 'high', wait: '30 - 42 mins', recommended: false },
        { time: '15:00:00', label: '03:00 PM', load: 'low', wait: '5 - 10 mins', recommended: true },
      ];

      const formatted = data.map((f: any) => {
        const startH = parseInt(f.timeSlot.split(' - ')[0].split(':')[0]);
        const timeStr = `${startH.toString().padStart(2, '0')}:00:00`;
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

      formatted.sort((x: any, y: any) => x.time.localeCompare(y.time));

      // Mark the absolute lowest load slot as recommended if none are marked low
      if (formatted.length > 0 && !formatted.some((s: any) => s.recommended)) {
        let minWaitIdx = 0;
        let minWait = formatted[0].rawWait;
        for (let i = 1; i < formatted.length; i++) {
          if (formatted[i].rawWait < minWait) {
            minWait = formatted[i].rawWait;
            minWaitIdx = i;
          }
        }
        formatted[minWaitIdx].recommended = true;
      }

      setForecastSlots(formatted.length > 0 ? formatted : baseSlots);
    } catch (err) {
      console.error('Failed to fetch forecasts, falling back:', err);
      const baseSlots = [
        { time: '10:00:00', label: '10:00 AM', load: 'low', wait: '5 - 8 mins', recommended: false },
        { time: '11:00:00', label: '11:00 AM', load: 'moderate', wait: '10 - 15 mins', recommended: false },
        { time: '12:00:00', label: '12:00 PM', load: 'high', wait: '25 - 35 mins', recommended: false },
        { time: '13:00:00', label: '01:00 PM', load: 'high', wait: '30 - 42 mins', recommended: false },
        { time: '15:00:00', label: '03:00 PM', load: 'low', wait: '5 - 10 mins', recommended: true },
      ];
      setForecastSlots(baseSlots);
    } finally {
      setAssistantLoading(false);
    }
  };

  const handleSendMessage = (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatText.trim()) return;

    const userMsg = chatText.trim();
    setChatMessages(prev => [...prev, { sender: 'user', text: userMsg }]);
    setChatText('');

    setTimeout(() => {
      processAIMessage(userMsg);
    }, 500);
  };

  const processAIMessage = (msg: string) => {
    const textLower = msg.toLowerCase();

    // 1. Backtracking controls
    if (textLower.includes('change branch') || textLower.includes('another branch') || textLower.includes('different branch')) {
      if (bookingState.selectedService) {
        setBookingState(prev => ({ ...prev, step: 'branch_selection' }));
        setChatMessages(prev => [
          ...prev,
          { sender: 'ai', text: `Sure, let's change the branch. Which branch do you prefer?` }
        ]);
        return;
      }
    }

    if (textLower.includes('change date') || textLower.includes('different date')) {
      if (bookingState.selectedBranch) {
        setBookingState(prev => ({ ...prev, step: 'date_selection' }));
        setChatMessages(prev => [
          ...prev,
          { sender: 'ai', text: `No problem. Please choose a new date for your visit.` }
        ]);
        return;
      }
    }

    if (textLower.includes('change time') || textLower.includes('change slot') || textLower.includes('different time') || textLower.includes('different slot')) {
      if (bookingState.selectedDate) {
        setBookingState(prev => ({ ...prev, step: 'slot_selection' }));
        setChatMessages(prev => [
          ...prev,
          { sender: 'ai', text: `Sure, here are the available time slots again. Which one would you prefer?` }
        ]);
        return;
      }
    }

    if (textLower.includes('start over') || textLower.includes('reset') || textLower.includes('restart')) {
      setBookingState({
        step: 'chat',
        intent: null,
        selectedService: null,
        selectedBranch: null,
        selectedDate: '',
        selectedSlot: null,
        tempPhone: '',
        appointmentResult: null,
        walkInResult: null
      });
      setChatMessages(prev => [
        ...prev,
        { 
          sender: 'ai', 
          text: `Alright, let's start over. What banking service do you need today? You can type something like "I want to take a loan" or "get an account statement".` 
        }
      ]);
      return;
    }

    // 2. Guide user to use the active flow elements if they are in the middle of a process
    if (bookingState.step !== 'chat') {
      let stepGuide = '';
      if (bookingState.step === 'branch_selection') stepGuide = 'Please select a branch from the cards below.';
      else if (bookingState.step === 'date_selection') stepGuide = 'Please choose a date from the options below.';
      else if (bookingState.step === 'slot_selection') stepGuide = 'Please choose an available slot below.';
      else if (bookingState.step === 'collect_info') stepGuide = 'Please enter your mobile number in the form below.';
      else if (bookingState.step === 'confirmation') stepGuide = 'Please confirm or cancel the booking below.';
      else if (bookingState.step === 'success') stepGuide = 'Your appointment is booked successfully. You can use the actions below to manage it.';
      else if (bookingState.step === 'walkin_branch_selection') stepGuide = 'Please select which branch you are currently at.';
      else if (bookingState.step === 'walkin_service_selection') stepGuide = 'Please select a service for your walk-in token below.';
      else if (bookingState.step === 'walkin_success') stepGuide = 'Your walk-in token is active. You can leave the queue using the button below.';

      setChatMessages(prev => [
        ...prev,
        { sender: 'ai', text: `We are currently setting up your request. ${stepGuide} Or type "reset" to start over.` }
      ]);
      return;
    }

    // 3. Normal parsing (in 'chat' step)
    // Walk-in ticket request check
    const isWalkInQuery = textLower.includes('already at') || textLower.includes('at the branch') || textLower.includes('walk-in') || textLower.includes('walk in') || textLower.includes('token') || textLower.includes('queue');
    if (isWalkInQuery) {
      setBookingState(prev => ({
        ...prev,
        step: 'walkin_branch_selection',
        intent: 'walkin'
      }));
      setChatMessages(prev => [
        ...prev,
        { sender: 'ai', text: `👋 Let's generate a walk-in token. Which branch are you currently at?` }
      ]);
      return;
    }

    // Match service
    let matchedSvc: Service | null = null;
    let highestScore = 0;

    for (const svc of services) {
      let score = 0;

      // Check category name
      if (textLower.includes(svc.category.toLowerCase())) {
        score += 3;
      }
      
      // Check service name words
      const svcNameWords = svc.name.toLowerCase().split(/[\s,.-]+/);
      for (const word of svcNameWords) {
        if (word.length > 2 && textLower.includes(word)) {
          score += 5;
        }
      }

      // Check synonyms
      const synonyms: Record<string, string[]> = {
        'loans': ['loan', 'mortgage', 'borrow', 'home loan', 'personal loan', 'finance'],
        'accounts': ['account', 'open account', 'saving', 'checking', 'current', 'deposit'],
        'kyc': ['kyc', 'aadhaar', 'pan', 'verification', 'verify', 'document'],
        'cards': ['card', 'credit card', 'debit card', 'apply card'],
        'cash': ['cash', 'withdraw', 'deposit cash', 'money'],
      };

      for (const [key, words] of Object.entries(synonyms)) {
        if (svc.category.toLowerCase() === key || svc.name.toLowerCase().includes(key)) {
          for (const word of words) {
            if (textLower.includes(word)) {
              score += 10;
            }
          }
        }
      }

      if (score > highestScore) {
        highestScore = score;
        matchedSvc = svc;
      }
    }

    if (matchedSvc && highestScore >= 3) {
      if (matchedSvc.digital_eligible) {
        setBookingState(prev => ({
          ...prev,
          intent: 'digital',
          selectedService: matchedSvc
        }));
        setChatMessages(prev => [
          ...prev,
          { 
            sender: 'ai', 
            text: `💻 Great news! '${matchedSvc!.name}' is digitally eligible. You can complete this transaction online immediately without visiting a physical branch. How would you like to proceed?` 
          }
        ]);
      } else {
        setBookingState(prev => ({
          ...prev,
          intent: 'booking',
          selectedService: matchedSvc,
          step: 'branch_selection'
        }));
        setChatMessages(prev => [
          ...prev,
          { 
            sender: 'ai', 
            text: `🏦 Physical visit required: '${matchedSvc!.name}' requires a physical branch visit. I can book an appointment for you here. Which branch would you prefer?` 
          }
        ]);
      }
    } else {
      setChatMessages(prev => [
        ...prev,
        {
          sender: 'ai',
          text: `I couldn't identify a specific service from your request. We offer services like Home Loan Consultation, Account Statement Download, KYC Status Update, and Credit Card Request.

What service would you like help with? (Or type "walk-in" if you are already at a branch.)`
        }
      ]);
    }
  };

  return (
    <AppShell title={`Good morning, ${user?.name}`} subtitle="Here is your personal banking dashboard today.">
      
      {/* ACTIVE TICKET OR UPCOMING APPOINTMENT HEADER */}
      {loading ? (
        <div className="h-32 bg-white rounded-premium border border-slate-200 animate-pulse mb-6"></div>
      ) : activeToken ? (
        <div className="bg-slate-900 border-l-4 border-blue-600 rounded-premium p-6 shadow-md mb-6 flex flex-col md:flex-row md:items-center justify-between text-slate-100">
          <div>
            <div className="flex items-center space-x-2">
              <span className="bg-blue-600 text-white font-bold text-xs uppercase px-2 py-0.5 rounded">Active Token</span>
              <span className="text-slate-400 text-xs">Issued {new Date(activeToken.issued_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
            </div>
            <h3 className="text-2xl font-bold mt-2">Token Number: <span className="text-blue-400">{activeToken.token_number}</span></h3>
            <p className="text-sm text-slate-400 mt-1">Service: {activeToken.service_name} • Branch: {activeToken.branch_name}</p>
          </div>
          
          <div className="flex space-x-6 mt-4 md:mt-0 pt-4 md:pt-0 border-t border-slate-800 md:border-t-0">
            <div className="text-left">
              <p className="text-xs text-slate-400 uppercase font-semibold">Place In Line</p>
              <p className="text-3xl font-black text-emerald-500 mt-1">{activeToken.queue_position}</p>
            </div>
            <div className="text-left">
              <p className="text-xs text-slate-400 uppercase font-semibold">Estimated Wait</p>
              <p className="text-3xl font-black text-amber-500 mt-1">~{activeToken.estimated_wait_time} mins</p>
            </div>
          </div>
        </div>
      ) : upcomingAppt ? (
        <div className="bg-white border border-slate-200 rounded-premium p-6 shadow-sm mb-6 flex flex-col md:flex-row md:items-center justify-between">
          <div>
            <div className="flex items-center space-x-2 text-blue-600">
              <Calendar className="h-4 w-4" />
              <span className="font-bold text-xs uppercase">Upcoming Appointment</span>
            </div>
            <h3 className="text-lg font-bold text-slate-900 mt-2">
              {upcomingAppt.service_name}
            </h3>
            <p className="text-sm text-slate-500 mt-1">
              Branch: {upcomingAppt.branch_name} • Date: {upcomingAppt.date.split('T')[0]} • Time: {upcomingAppt.start_time}
            </p>
          </div>

          <div className="flex items-center space-x-4 mt-4 md:mt-0">
            <div className="bg-slate-100 px-4 py-2.5 rounded text-left">
              <p className="text-[10px] text-slate-400 font-bold uppercase">Predicted Wait</p>
              <p className="text-sm font-extrabold text-slate-700">{upcomingAppt.predicted_wait_time} mins</p>
            </div>
            <button 
              onClick={async () => {
                try {
                  const checkInData = await apiRequest(`/appointments/${upcomingAppt.id}/check-in`, { method: 'PUT' });
                  alert(`Checked-in successfully! Your token is ${checkInData.token.token_number}`);
                  fetchDashboardData();
                } catch (err: any) {
                  alert(err.message || 'Check-in failed');
                }
              }}
              className="bg-blue-600 hover:bg-blue-500 text-white font-semibold text-xs px-4 py-2.5 rounded transition shadow-sm"
            >
              Check-In Now
            </button>
          </div>
        </div>
      ) : (
        <div className="bg-blue-50/50 border border-blue-100 rounded-premium p-6 mb-6 flex flex-col md:flex-row items-center justify-between">
          <div className="text-left md:max-w-xl">
            <h3 className="font-bold text-slate-800 text-base">Plan your next bank visit</h3>
            <p className="text-xs text-slate-600 mt-1">Book an appointment online to skip waiting. We analyze hourly customer traffic to recommend optimal, low-load slots for your convenience.</p>
          </div>
          <button 
            onClick={() => setAssistantOpen(true)}
            className="mt-4 md:mt-0 shrink-0 bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold px-4 py-2.5 rounded transition shadow-sm flex items-center space-x-2"
          >
            <span>Ask AI Assistant</span>
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* CORE ACTION TILES */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
        <button 
          onClick={() => {
            // Re-route appointment booking directly into the AI Assistant drawer
            setAssistantOpen(true);
            setBookingState({
              step: 'branch_selection',
              intent: 'booking',
              selectedService: services.find(s => s.name.includes('Loan')) || services[0] || null,
              selectedBranch: null,
              selectedDate: '',
              selectedSlot: null,
              tempPhone: '',
              appointmentResult: null,
              walkInResult: null
            });
            setChatMessages(prev => [
              ...prev,
              { sender: 'user', text: 'I want to schedule an appointment.' },
              { sender: 'ai', text: `🏦 Excellent! I can help you schedule an appointment right here. First, which branch would you prefer?` }
            ]);
          }}
          className="bg-white border border-slate-200 p-6 rounded-premium hover-premium text-left flex flex-col justify-between h-40"
        >
          <Calendar className="h-8 w-8 text-blue-600" />
          <div>
            <h4 className="font-bold text-sm text-slate-800">Book Appointment</h4>
            <p className="text-xs text-slate-400 mt-1">Schedule a consultation at your convenience</p>
          </div>
        </button>

        <button 
          onClick={() => navigate('/customer/find-branch')}
          className="bg-white border border-slate-200 p-6 rounded-premium hover-premium text-left flex flex-col justify-between h-40"
        >
          <MapPin className="h-8 w-8 text-emerald-600" />
          <div>
            <h4 className="font-bold text-sm text-slate-800">Find Branch & Loads</h4>
            <p className="text-xs text-slate-400 mt-1">See branch distances and predicted waiting lines</p>
          </div>
        </button>

        <button 
          onClick={() => setAssistantOpen(true)}
          className="bg-white border border-slate-200 p-6 rounded-premium hover-premium text-left flex flex-col justify-between h-40"
        >
          <Sparkles className="h-8 w-8 text-purple-600" />
          <div>
            <h4 className="font-bold text-sm text-slate-800">AI Service Assistant</h4>
            <p className="text-xs text-slate-400 mt-1">Identify digital options or optimal visit slots</p>
          </div>
        </button>

        <button 
          onClick={() => navigate('/customer/feedback')}
          className="bg-white border border-slate-200 p-6 rounded-premium hover-premium text-left flex flex-col justify-between h-40"
        >
          <MessageSquare className="h-8 w-8 text-amber-600" />
          <div>
            <h4 className="font-bold text-sm text-slate-800">Share Feedback</h4>
            <p className="text-xs text-slate-400 mt-1">Rate your service session wait times and staff</p>
          </div>
        </button>
      </div>

      {/* QUICK DIGITAL SERVICES SECTION */}
      <div className="bg-white border border-slate-200 rounded-premium p-6 shadow-sm text-left">
        <h3 className="font-bold text-sm text-slate-800 mb-4 flex items-center space-x-2">
          <CreditCard className="h-5 w-5 text-blue-600" />
          <span>Eligible Digital Services (Complete Online)</span>
        </h3>
        
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div 
            onClick={() => {
              setAssistantOpen(true);
              const matched = services.find(s => s.name.includes('Statement')) || services[0];
              setBookingState({
                step: 'chat',
                intent: 'digital',
                selectedService: matched || null,
                selectedBranch: null,
                selectedDate: '',
                selectedSlot: null,
                tempPhone: '',
                appointmentResult: null,
                walkInResult: null
              });
              setChatMessages(prev => [
                ...prev,
                { sender: 'user', text: `Configure Account Statement Online` },
                { sender: 'ai', text: `💻 Great news! 'Account Statement Download' is digitally eligible. You can complete this transaction online immediately without visiting a physical branch. How would you like to proceed?` }
              ]);
            }}
            className="border border-slate-100 rounded-lg p-4 hover:bg-slate-50 transition cursor-pointer"
          >
            <h4 className="font-bold text-xs text-slate-700">Account Statement Download</h4>
            <p className="text-[10px] text-slate-400 mt-1">Export PDF statement of your balance in 1 minute</p>
            <div className="flex items-center space-x-1 mt-3 text-blue-600 font-semibold text-[10px]">
              <span>Download Online</span>
              <ExternalLink className="h-3 w-3" />
            </div>
          </div>

          <div 
            onClick={() => {
              setAssistantOpen(true);
              const matched = services.find(s => s.name.includes('KYC')) || services[0];
              setBookingState({
                step: 'chat',
                intent: 'digital',
                selectedService: matched || null,
                selectedBranch: null,
                selectedDate: '',
                selectedSlot: null,
                tempPhone: '',
                appointmentResult: null,
                walkInResult: null
              });
              setChatMessages(prev => [
                ...prev,
                { sender: 'user', text: `Configure KYC Status Update Online` },
                { sender: 'ai', text: `💻 Great news! 'KYC Status Update' is digitally eligible. You can complete this transaction online immediately without visiting a physical branch. How would you like to proceed?` }
              ]);
            }}
            className="border border-slate-100 rounded-lg p-4 hover:bg-slate-50 transition cursor-pointer"
          >
            <h4 className="font-bold text-xs text-slate-700">KYC Status Update</h4>
            <p className="text-[10px] text-slate-400 mt-1">Re-verify Aadhaar/PAN parameters online</p>
            <div className="flex items-center space-x-1 mt-3 text-blue-600 font-semibold text-[10px]">
              <span>Update Details</span>
              <ExternalLink className="h-3 w-3" />
            </div>
          </div>

          <div 
            onClick={() => {
              setAssistantOpen(true);
              const matched = services.find(s => s.name.includes('Card')) || services[0];
              setBookingState({
                step: 'chat',
                intent: 'digital',
                selectedService: matched || null,
                selectedBranch: null,
                selectedDate: '',
                selectedSlot: null,
                tempPhone: '',
                appointmentResult: null,
                walkInResult: null
              });
              setChatMessages(prev => [
                ...prev,
                { sender: 'user', text: `Apply for Credit Card Online` },
                { sender: 'ai', text: `💻 Great news! 'Apply for Credit Card' is digitally eligible. You can complete this transaction online immediately without visiting a physical branch. How would you like to proceed?` }
              ]);
            }}
            className="border border-slate-100 rounded-lg p-4 hover:bg-slate-50 transition cursor-pointer"
          >
            <h4 className="font-bold text-xs text-slate-700">Apply for Credit Card</h4>
            <p className="text-[10px] text-slate-400 mt-1">Apply digitally with instant scoring results</p>
            <div className="flex items-center space-x-1 mt-3 text-blue-600 font-semibold text-[10px]">
              <span>Apply Now</span>
              <ExternalLink className="h-3 w-3" />
            </div>
          </div>
        </div>
      </div>

      {/* AI ASSISTANT DRAWER PANEL */}
      {assistantOpen && (
        <>
          <div className="fixed inset-0 bg-slate-900/60 z-40 transition-opacity" onClick={() => setAssistantOpen(false)}></div>
          <div className="fixed inset-y-0 right-0 max-w-md w-full bg-slate-900 text-slate-100 shadow-2xl z-50 flex flex-col justify-between border-l border-slate-800">
            {/* Header */}
            <div className="px-6 py-4 border-b border-slate-800 flex justify-between items-center bg-slate-900 shrink-0">
              <div className="flex items-center space-x-2">
                <Sparkles className="h-5 w-5 text-purple-400" />
                <span className="font-bold text-sm">AI Service Assistant</span>
              </div>
              <button 
                onClick={() => {
                  setAssistantOpen(false);
                  // Trigger reload on close to reflect any dashboard updates
                  fetchDashboardData();
                }} 
                className="text-slate-400 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Chat Body */}
            <div className="flex-1 p-6 overflow-y-auto custom-scrollbar space-y-4">
              {chatMessages.map((m, idx) => (
                <div key={idx} className={`flex flex-col ${m.sender === 'user' ? 'items-end' : 'items-start'}`}>
                  <div 
                    className={`max-w-[85%] rounded-lg p-3 text-xs leading-relaxed ${
                      m.sender === 'user' 
                        ? 'bg-blue-600 text-white' 
                        : 'bg-slate-800 text-slate-200 border border-slate-700'
                    }`}
                  >
                    {m.text}
                  </div>
                  
                  {m.action && m.action.type === 'completed_digitally' && (
                    <div className="mt-3 w-full max-w-[85%]">
                      <button 
                        onClick={() => {
                          alert(`Downloading secure document: ${bookingState.selectedService?.name}_Statement.pdf`);
                          setBookingState({
                            step: 'chat',
                            intent: null,
                            selectedService: null,
                            selectedBranch: null,
                            selectedDate: '',
                            selectedSlot: null,
                            tempPhone: '',
                            appointmentResult: null,
                            walkInResult: null
                          });
                          setChatMessages(prev => [
                            ...prev,
                            { sender: 'ai', text: `Document downloaded successfully! Can I help you with any other service today?` }
                          ]);
                        }}
                        className="w-full bg-emerald-600 hover:bg-emerald-500 font-semibold text-[10px] text-white py-2 rounded text-center flex items-center justify-center space-x-1"
                      >
                        <CheckCircle className="h-3 w-3 shrink-0" />
                        <span>{m.action.title}</span>
                      </button>
                    </div>
                  )}
                </div>
              ))}

              {/* INTERACTIVE COMPONENT LAYER */}
              
              {/* DIGITAL REDIRECT OPTIONS */}
              {bookingState.intent === 'digital' && bookingState.step === 'chat' && bookingState.selectedService && (
                <div className="mt-2 bg-slate-900 border border-blue-900/40 rounded-lg p-4 text-xs w-full text-left space-y-3">
                  <p className="text-[10px] text-slate-400 font-semibold uppercase tracking-wider">Digital Alternative Available</p>
                  <h4 className="font-bold text-slate-100">{bookingState.selectedService.name}</h4>
                  <p className="text-[10px] text-slate-400">This action can be completed fully online, saving you a trip to a physical branch.</p>
                  
                  <div className="flex space-x-2 pt-1">
                    <button
                      onClick={() => {
                        const activeSvc = bookingState.selectedService;
                        setBookingState({
                          step: 'chat',
                          intent: null,
                          selectedService: null,
                          selectedBranch: null,
                          selectedDate: '',
                          selectedSlot: null,
                          tempPhone: '',
                          appointmentResult: null,
                          walkInResult: null
                        });
                        setChatMessages(prev => [
                          ...prev,
                          { sender: 'user', text: `Complete digitally` },
                          { 
                            sender: 'ai', 
                            text: `💻 Initiating secure digital portal... Verification complete. Your documents for '${activeSvc?.name}' are ready!`,
                            action: {
                              type: 'completed_digitally',
                              title: 'Download Output Document'
                            }
                          }
                        ]);
                      }}
                      className="flex-1 bg-emerald-600 hover:bg-emerald-500 text-white font-bold py-2 rounded text-center transition"
                    >
                      Complete Digitally
                    </button>
                    <button
                      onClick={() => {
                        setBookingState(prev => ({
                          ...prev,
                          intent: 'booking',
                          step: 'branch_selection'
                        }));
                        setChatMessages(prev => [
                          ...prev,
                          { sender: 'user', text: `Visit branch instead` },
                          { sender: 'ai', text: `Alright, let's proceed with booking a branch visit. Please select your preferred branch:` }
                        ]);
                      }}
                      className="flex-1 bg-slate-800 hover:bg-slate-700 text-slate-300 font-semibold py-2 rounded text-center transition border border-slate-700"
                    >
                      Visit Branch Instead
                    </button>
                  </div>
                </div>
              )}

              {/* BRANCH SELECTION FOR APPOINTMENT */}
              {bookingState.step === 'branch_selection' && (
                <div className="mt-2 space-y-3 w-full">
                  <p className="text-[10px] uppercase font-bold text-slate-500 tracking-wider">Select a Branch:</p>
                  {branches.map((branch) => {
                    const distance = branch.branch_code === 'VNR001' ? '2.4 km' : branch.branch_code === 'VNR002' ? '4.1 km' : '5.3 km';
                    const currentLoad = branch.branch_code === 'VNR001' ? 'Moderate' : branch.branch_code === 'VNR002' ? 'Low' : 'High';
                    const expectedWait = branch.branch_code === 'VNR001' ? '12-18 min' : branch.branch_code === 'VNR002' ? '5-10 min' : '20-30 min';
                    
                    return (
                      <div key={branch.id} className="bg-slate-850 border border-slate-800 rounded-lg p-3 text-xs flex flex-col justify-between hover:border-slate-700 transition">
                        <div className="flex justify-between items-start">
                          <div>
                            <h4 className="font-bold text-slate-100">{branch.branch_name}</h4>
                            <p className="text-[10px] text-slate-400 mt-0.5">{branch.address}, {branch.city}</p>
                          </div>
                          <span className="bg-slate-905 px-2 py-0.5 rounded text-[10px] text-slate-300 font-medium shrink-0">{distance}</span>
                        </div>
                        
                        <div className="flex items-center justify-between mt-3 pt-3 border-t border-slate-800/80">
                          <div className="flex space-x-3 text-[10px]">
                            <div>
                              <span className="text-slate-500">Load: </span>
                              <span className={`font-semibold ${currentLoad === 'Low' ? 'text-emerald-400' : currentLoad === 'Moderate' ? 'text-amber-400' : 'text-red-400'}`}>
                                {currentLoad}
                              </span>
                            </div>
                            <div>
                              <span className="text-slate-500">Wait: </span>
                              <span className="text-slate-300 font-semibold">{expectedWait}</span>
                            </div>
                          </div>
                          <button
                            onClick={() => {
                              const today = new Date().toISOString().split('T')[0];
                              setBookingState(prev => ({
                                ...prev,
                                selectedBranch: branch,
                                step: 'date_selection',
                                selectedDate: today
                              }));
                              setChatMessages(prev => [
                                ...prev,
                                { sender: 'user', text: `Branch: ${branch.branch_name}` },
                                { sender: 'ai', text: `Branch selected. Please choose a preferred date for your physical visit:` }
                              ]);
                              fetchForecast(branch.id, today);
                            }}
                            className="bg-blue-600 hover:bg-blue-500 text-white font-bold text-[10px] px-3 py-1.5 rounded transition shadow-sm"
                          >
                            Select Branch
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* DATE SELECTION FOR APPOINTMENT */}
              {bookingState.step === 'date_selection' && (
                <div className="mt-2 space-y-3 w-full">
                  <div className="flex justify-between items-center">
                    <p className="text-[10px] uppercase font-bold text-slate-500 tracking-wider">Choose a Date:</p>
                    <button 
                      onClick={() => setBookingState(prev => ({ ...prev, step: 'branch_selection' }))}
                      className="text-[10px] text-blue-400 hover:text-blue-300 flex items-center"
                    >
                      <ArrowLeft className="h-3 w-3 mr-1" /> Change Branch
                    </button>
                  </div>
                  
                  <div className="grid grid-cols-2 gap-2">
                    {Array.from({ length: 5 }).map((_, i) => {
                      const d = new Date();
                      d.setDate(d.getDate() + i);
                      const dateStr = d.toISOString().split('T')[0];
                      
                      let label = '';
                      if (i === 0) label = 'Today';
                      else if (i === 1) label = 'Tomorrow';
                      else {
                        label = d.toLocaleDateString('en-US', { day: 'numeric', month: 'short' });
                      }
                      
                      const isSelected = bookingState.selectedDate === dateStr;
                      return (
                        <button
                          key={dateStr}
                          onClick={() => {
                            setBookingState(prev => ({
                              ...prev,
                              selectedDate: dateStr,
                              step: 'slot_selection'
                            }));
                            setChatMessages(prev => [
                              ...prev,
                              { sender: 'user', text: `Date: ${label} (${dateStr})` },
                              { sender: 'ai', text: `Fetching slots for ${label}. Analyzing branch capacities...` }
                            ]);
                            fetchForecast(bookingState.selectedBranch!.id, dateStr);
                          }}
                          className={`p-2.5 rounded-lg border text-xs font-semibold text-center transition ${
                            isSelected
                              ? 'bg-blue-600 border-blue-500 text-white'
                              : 'bg-slate-800 border-slate-700 text-slate-300 hover:border-slate-600'
                          }`}
                        >
                          {label}
                          <span className="block text-[9px] text-slate-400 font-normal mt-0.5">{dateStr}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* SLOT SELECTION FOR APPOINTMENT */}
              {bookingState.step === 'slot_selection' && (
                <div className="mt-2 space-y-3 w-full">
                  <div className="flex justify-between items-center">
                    <p className="text-[10px] uppercase font-bold text-slate-500 tracking-wider">Available Slots:</p>
                    <button 
                      onClick={() => setBookingState(prev => ({ ...prev, step: 'date_selection' }))}
                      className="text-[10px] text-blue-400 hover:text-blue-300 flex items-center"
                    >
                      <ArrowLeft className="h-3 w-3 mr-1" /> Change Date
                    </button>
                  </div>
                  
                  {assistantLoading ? (
                    <div className="flex items-center justify-center py-6 text-slate-400 text-xs">
                      <Loader2 className="animate-spin h-4 w-4 mr-2" />
                      Loading forecast slots...
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {forecastSlots.map((slot, idx) => (
                        <button
                          key={idx}
                          onClick={() => {
                            const userPhone = profile?.phone || '';
                            if (!userPhone) {
                              setBookingState(prev => ({
                                ...prev,
                                selectedSlot: slot,
                                step: 'collect_info'
                              }));
                              setChatMessages(prev => [
                                ...prev,
                                { sender: 'user', text: `Time Slot: ${slot.label}` },
                                { sender: 'ai', text: `Mobile verification needed: We require your contact phone number to finalize booking SMS templates. Please fill it out:` }
                              ]);
                            } else {
                              setBookingState(prev => ({
                                ...prev,
                                selectedSlot: slot,
                                step: 'confirmation'
                              }));
                              setChatMessages(prev => [
                                ...prev,
                                { sender: 'user', text: `Time Slot: ${slot.label}` },
                                { sender: 'ai', text: `Perfect. Review and confirm the details to complete booking:` }
                              ]);
                            }
                          }}
                          className={`w-full text-left p-3 rounded-lg border transition flex items-center justify-between ${
                            slot.recommended
                              ? 'bg-blue-950/20 border-blue-900/60 hover:border-blue-700/80 shadow shadow-blue-900/10'
                              : 'bg-slate-800 border-slate-700 hover:border-slate-600'
                          }`}
                        >
                          <div>
                            <div className="flex items-center space-x-2">
                              <span className="font-bold text-slate-200 text-xs">{slot.label}</span>
                              {slot.recommended && (
                                <span className="bg-emerald-950 text-emerald-400 font-bold text-[9px] px-1.5 py-0.5 rounded border border-emerald-900/50 flex items-center">
                                  ★ RECOMMENDED
                                </span>
                              )}
                            </div>
                            <div className="flex space-x-3 mt-1 text-[10px] text-slate-400">
                              <span>Load: <span className={`font-semibold ${slot.load === 'low' ? 'text-emerald-400' : slot.load === 'moderate' ? 'text-amber-400' : 'text-red-400'}`}>{slot.load}</span></span>
                              <span>Wait: <span className="text-slate-300 font-medium">{slot.wait}</span></span>
                            </div>
                          </div>
                          {slot.recommended && (
                            <span className="text-[9px] text-slate-500 max-w-[120px] text-right leading-tight hidden sm:block">
                              Lowest predicted queues
                            </span>
                          )}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* COLLECT MISSING INFO FOR APPOINTMENT */}
              {bookingState.step === 'collect_info' && (
                <div className="mt-2 space-y-3 w-full text-left">
                  <p className="text-[10px] uppercase font-bold text-slate-500 tracking-wider">Contact Details Required:</p>
                  <div className="bg-slate-805 border border-slate-800 rounded-lg p-3 space-y-3">
                    <div>
                      <label className="block text-[10px] uppercase font-bold text-slate-400 mb-1.5">Mobile Number</label>
                      <input 
                        type="tel"
                        value={bookingState.tempPhone}
                        onChange={(e) => setBookingState(prev => ({ ...prev, tempPhone: e.target.value }))}
                        placeholder="e.g. +91 9876543210"
                        className="w-full bg-slate-950 border border-slate-900 rounded px-3 py-2 text-xs focus:outline-none focus:border-blue-600 text-white"
                      />
                    </div>
                    
                    {assistantLoading ? (
                      <div className="flex items-center justify-center text-slate-400 text-xs py-2">
                        <Loader2 className="animate-spin h-3.5 w-3.5 mr-2" />
                        Saving to profile...
                      </div>
                    ) : (
                      <button
                        onClick={async () => {
                          if (!bookingState.tempPhone.trim()) return;
                          setAssistantLoading(true);
                          try {
                            await apiRequest('/auth/profile', {
                              method: 'PUT',
                              body: JSON.stringify({ phone: bookingState.tempPhone })
                            });
                            setProfile(prev => ({ ...prev, phone: bookingState.tempPhone }));
                            setBookingState(prev => ({ ...prev, step: 'confirmation' }));
                            setChatMessages(prev => [
                              ...prev,
                              { sender: 'user', text: `Phone: ${bookingState.tempPhone}` },
                              { sender: 'ai', text: `Phone number updated successfully. Please verify your details below:` }
                            ]);
                          } catch (err: any) {
                            alert(err.message || 'Failed to update phone number');
                          } finally {
                            setAssistantLoading(false);
                          }
                        }}
                        className="w-full bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs py-2 rounded text-center transition"
                      >
                        Save & Continue
                      </button>
                    )}
                  </div>
                </div>
              )}

              {/* APPOINTMENT CONFIRMATION CARD */}
              {bookingState.step === 'confirmation' && (
                <div className="mt-2 bg-slate-900 border border-blue-900/40 rounded-lg p-4 text-xs w-full text-left space-y-4 shadow-xl">
                  <div className="border-b border-slate-800 pb-2 flex justify-between items-center">
                    <h4 className="font-bold text-slate-200 uppercase tracking-wide">Confirm Appointment</h4>
                    <span className="text-[9px] text-slate-500">Secure Checkout</span>
                  </div>

                  <div className="space-y-2 text-slate-350">
                    <div className="flex justify-between">
                      <span className="text-slate-500 font-medium">Service:</span>
                      <span className="font-bold text-slate-200">{bookingState.selectedService?.name}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500 font-medium">Branch:</span>
                      <span className="font-bold text-slate-200">{bookingState.selectedBranch?.branch_name}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500 font-medium">Date:</span>
                      <span className="font-bold text-slate-200">{bookingState.selectedDate}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500 font-medium">Time Slot:</span>
                      <span className="font-bold text-slate-200">{bookingState.selectedSlot?.label}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500 font-medium">Expected Wait:</span>
                      <span className="font-bold text-emerald-400">{bookingState.selectedSlot?.wait}</span>
                    </div>
                    <div className="flex justify-between border-t border-slate-800 pt-2">
                      <span className="text-slate-500 font-medium">Customer:</span>
                      <span className="font-bold text-slate-200">{profile?.name}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500 font-medium">Mobile:</span>
                      <span className="font-bold text-slate-200">{profile?.phone}</span>
                    </div>
                  </div>

                  {assistantLoading ? (
                    <div className="flex items-center justify-center py-2 text-slate-400 text-xs">
                      <Loader2 className="animate-spin h-4 w-4 mr-2" />
                      Creating appointment in database...
                    </div>
                  ) : (
                    <div className="flex space-x-2 pt-2">
                      <button
                        onClick={() => {
                          setBookingState({
                            step: 'chat',
                            intent: null,
                            selectedService: null,
                            selectedBranch: null,
                            selectedDate: '',
                            selectedSlot: null,
                            tempPhone: '',
                            appointmentResult: null,
                            walkInResult: null
                          });
                          setChatMessages(prev => [
                            ...prev,
                            { sender: 'user', text: `Cancel booking` },
                            { sender: 'ai', text: `Booking cancelled. What else can I assist you with?` }
                          ]);
                        }}
                        className="flex-1 bg-slate-850 hover:bg-slate-800 text-slate-300 font-semibold py-2 rounded text-center transition border border-slate-800"
                      >
                        Cancel
                      </button>
                      <button
                        onClick={async () => {
                          setAssistantLoading(true);
                          try {
                            const payload = {
                              branch_id: bookingState.selectedBranch!.id,
                              service_id: bookingState.selectedService!.id,
                              date: bookingState.selectedDate,
                              start_time: bookingState.selectedSlot!.time,
                              booking_source: 'assistant'
                            };

                            const result = await apiRequest('/appointments', {
                              method: 'POST',
                              body: JSON.stringify(payload)
                            });

                            // Socket trigger
                            triggerQueueChange(bookingState.selectedBranch!.id);

                            setBookingState(prev => ({
                              ...prev,
                              appointmentResult: result,
                              step: 'success'
                            }));
                            setChatMessages(prev => [
                              ...prev,
                              { sender: 'user', text: `Confirm & Book` },
                              { sender: 'ai', text: `🎉 Appointment successfully booked! Here are your ticket parameters:` }
                            ]);

                            // Dispatch local reload
                            if (window.dispatchEvent) {
                              window.dispatchEvent(new Event('queue_updated_event'));
                            }
                          } catch (err: any) {
                            setChatMessages(prev => [
                              ...prev,
                              { sender: 'ai', text: `❌ Booking failed: ${err.message || 'Unknown error'}` }
                            ]);
                          } finally {
                            setAssistantLoading(false);
                          }
                        }}
                        className="flex-1 bg-blue-600 hover:bg-blue-500 text-white font-bold py-2 rounded text-center transition shadow-md shadow-blue-900/35"
                      >
                        Confirm & Book
                      </button>
                    </div>
                  )}
                </div>
              )}

              {/* APPOINTMENT SUCCESS CARD */}
              {bookingState.step === 'success' && bookingState.appointmentResult && (
                <div className="mt-2 bg-slate-900 border border-emerald-900/50 rounded-lg p-4 text-xs w-full text-left space-y-4 shadow-xl">
                  <div className="flex items-center space-x-2 text-emerald-400">
                    <CheckCircle className="h-5 w-5 shrink-0" />
                    <span className="font-bold uppercase tracking-wider text-[9px]">APPOINTMENT BOOKED SUCCESSFULLY</span>
                  </div>

                  <div className="space-y-1.5 text-slate-300">
                    <div className="flex justify-between border-b border-slate-805/50 pb-1.5">
                      <span className="text-slate-500">Appointment ID:</span>
                      <span className="font-bold text-slate-200">AP-{(10000 + bookingState.appointmentResult.id)}</span>
                    </div>
                    <div className="font-bold text-slate-200 mt-2 text-sm">
                      {bookingState.selectedService?.name}
                    </div>
                    <p className="text-[10px] text-slate-400 leading-normal">
                      Branch: {bookingState.selectedBranch?.branch_name} <br />
                      Date: {bookingState.selectedDate} • Time: {bookingState.selectedSlot?.label}
                    </p>
                    
                    <div className="grid grid-cols-2 gap-3 bg-slate-950 p-2.5 rounded-lg border border-slate-800 mt-3">
                      <div>
                        <p className="text-[9px] text-slate-500 uppercase font-semibold">Expected Load</p>
                        <p className="text-sm font-bold text-emerald-400 mt-0.5 capitalize">{bookingState.selectedSlot?.load}</p>
                      </div>
                      <div>
                        <p className="text-[9px] text-slate-500 uppercase font-semibold">Expected Wait</p>
                        <p className="text-sm font-bold text-amber-400 mt-0.5">{bookingState.selectedSlot?.wait}</p>
                      </div>
                    </div>
                  </div>

                  {assistantLoading ? (
                    <div className="flex items-center justify-center text-slate-400 text-xs py-2">
                      <Loader2 className="animate-spin h-4 w-4 mr-2" />
                      Processing action...
                    </div>
                  ) : (
                    <div className="grid grid-cols-2 gap-2 pt-2 border-t border-slate-800">
                      <button
                        onClick={() => {
                          alert(`Calendar event added for ${bookingState.selectedDate} at ${bookingState.selectedSlot?.label}`);
                        }}
                        className="bg-slate-850 hover:bg-slate-800 text-slate-300 font-semibold py-1.5 rounded text-center transition"
                      >
                        Add to Calendar
                      </button>
                      <button
                        onClick={() => {
                          const lat = bookingState.selectedBranch?.latitude || 17.44;
                          const lng = bookingState.selectedBranch?.longitude || 78.38;
                          window.open(`https://www.google.com/maps/search/?api=1&query=${lat},${lng}`, '_blank');
                        }}
                        className="bg-slate-850 hover:bg-slate-800 text-slate-300 font-semibold py-1.5 rounded text-center transition"
                      >
                        Get Directions
                      </button>
                      <button
                        onClick={async () => {
                          setAssistantLoading(true);
                          try {
                            await apiRequest(`/appointments/${bookingState.appointmentResult.id}/cancel`, {
                              method: 'PUT'
                            });
                            
                            triggerQueueChange(bookingState.selectedBranch!.id);

                            setBookingState(prev => ({
                              ...prev,
                              appointmentResult: null,
                              selectedSlot: null,
                              step: 'date_selection'
                            }));
                            setChatMessages(prev => [
                              ...prev,
                              { sender: 'user', text: `Reschedule appointment` },
                              { sender: 'ai', text: `Original appointment was successfully cancelled. Please select a new date below:` }
                            ]);

                            if (window.dispatchEvent) {
                              window.dispatchEvent(new Event('queue_updated_event'));
                            }
                          } catch (err: any) {
                            alert(err.message || 'Failed to initiate reschedule');
                          } finally {
                            setAssistantLoading(false);
                          }
                        }}
                        className="bg-slate-850 hover:bg-slate-800 text-slate-300 border border-slate-800 font-semibold py-1.5 rounded text-center transition"
                      >
                        Reschedule
                      </button>
                      <button
                        onClick={async () => {
                          setAssistantLoading(true);
                          try {
                            await apiRequest(`/appointments/${bookingState.appointmentResult.id}/cancel`, {
                              method: 'PUT'
                            });
                            
                            triggerQueueChange(bookingState.selectedBranch!.id);

                            setBookingState({
                              step: 'chat',
                              intent: null,
                              selectedService: null,
                              selectedBranch: null,
                              selectedDate: '',
                              selectedSlot: null,
                              tempPhone: '',
                              appointmentResult: null,
                              walkInResult: null
                            });
                            setChatMessages(prev => [
                              ...prev,
                              { sender: 'user', text: `Cancel appointment` },
                              { sender: 'ai', text: `Your appointment was successfully cancelled. How else can I assist you?` }
                            ]);

                            if (window.dispatchEvent) {
                              window.dispatchEvent(new Event('queue_updated_event'));
                            }
                          } catch (err: any) {
                            alert(err.message || 'Failed to cancel appointment');
                          } finally {
                            setAssistantLoading(false);
                          }
                        }}
                        className="bg-red-950/40 hover:bg-red-900/40 text-red-400 border border-red-900/50 font-semibold py-1.5 rounded text-center transition"
                      >
                        Cancel Booking
                      </button>
                    </div>
                  )}
                </div>
              )}

              {/* BRANCH SELECTION FOR WALK-IN */}
              {bookingState.step === 'walkin_branch_selection' && (
                <div className="mt-2 space-y-3 w-full">
                  <p className="text-[10px] uppercase font-bold text-slate-500 tracking-wider">Select Your Current Branch:</p>
                  {branches.map((branch) => {
                    const distance = branch.branch_code === 'VNR001' ? '2.4 km' : branch.branch_code === 'VNR002' ? '4.1 km' : '5.3 km';
                    return (
                      <div key={branch.id} className="bg-slate-850 border border-slate-800 rounded-lg p-3 text-xs flex justify-between items-center hover:border-slate-700 transition">
                        <div>
                          <h4 className="font-bold text-slate-100">{branch.branch_name}</h4>
                          <p className="text-[10px] text-slate-400 mt-0.5">{branch.address}</p>
                        </div>
                        <button
                          onClick={() => {
                            setBookingState(prev => ({
                              ...prev,
                              selectedBranch: branch,
                              step: 'walkin_service_selection'
                            }));
                            setChatMessages(prev => [
                              ...prev,
                              { sender: 'user', text: `At: ${branch.branch_name}` },
                              { sender: 'ai', text: `Got it. Which service do you need a walk-in token for?` }
                            ]);
                          }}
                          className="bg-blue-600 hover:bg-blue-500 text-white font-bold text-[10px] px-3 py-1.5 rounded transition shrink-0 ml-2 shadow-sm"
                        >
                          I'm Here
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* SERVICE SELECTION FOR WALK-IN */}
              {bookingState.step === 'walkin_service_selection' && (
                <div className="mt-2 space-y-2 w-full">
                  <p className="text-[10px] uppercase font-bold text-slate-500 tracking-wider">Select a Service:</p>
                  {services.filter(s => s.walk_in_allowed).map((svc) => (
                    <button
                      key={svc.id}
                      onClick={async () => {
                        setAssistantLoading(true);
                        try {
                          const tokenData = await apiRequest('/walk-ins', {
                            method: 'POST',
                            body: JSON.stringify({
                              branch_id: bookingState.selectedBranch!.id,
                              service_id: svc.id
                            })
                          });
                          
                          // Socket trigger
                          triggerQueueChange(bookingState.selectedBranch!.id);

                          setBookingState(prev => ({
                            ...prev,
                            selectedService: svc,
                            walkInResult: tokenData,
                            step: 'walkin_success'
                          }));
                          setChatMessages(prev => [
                            ...prev,
                            { sender: 'user', text: `Service: ${svc.name}` },
                            { sender: 'ai', text: `Token generated successfully! You have been checked into the queue.` }
                          ]);
                          
                          if (window.dispatchEvent) {
                            window.dispatchEvent(new Event('queue_updated_event'));
                          }
                        } catch (err: any) {
                          setChatMessages(prev => [
                            ...prev,
                            { sender: 'ai', text: `❌ Failed to generate token: ${err.message || 'Unknown error'}` }
                          ]);
                        } finally {
                          setAssistantLoading(false);
                        }
                      }}
                      className="w-full text-left bg-slate-850 border border-slate-800 hover:border-slate-700 rounded-lg p-2.5 text-xs text-slate-200 hover:text-white transition flex flex-col"
                    >
                      <span className="font-bold">{svc.name}</span>
                      <span className="text-[10px] text-slate-400 mt-0.5">{svc.description}</span>
                    </button>
                  ))}
                </div>
              )}

              {/* WALK-IN SUCCESS CARD */}
              {bookingState.step === 'walkin_success' && bookingState.walkInResult && (
                <div className="mt-2 bg-slate-900 border border-blue-900/50 rounded-lg p-4 text-xs w-full text-left space-y-3 shadow-xl animate-fade-in">
                  <div className="flex justify-between items-center">
                    <span className="bg-blue-600 text-white font-bold text-[9px] uppercase px-2 py-0.5 rounded">Live Walk-in Token</span>
                    <span className="text-[10px] text-slate-400">Issued just now</span>
                  </div>
                  <div>
                    <h3 className="text-xl font-bold text-slate-100">Token: <span className="text-blue-400">{bookingState.walkInResult.token_number}</span></h3>
                    <p className="text-[10px] text-slate-400 mt-1">Service: {bookingState.selectedService?.name} • Branch: {bookingState.selectedBranch?.branch_name}</p>
                  </div>
                  
                  <div className="grid grid-cols-2 gap-4 bg-slate-950 p-3 rounded-lg border border-slate-800">
                    <div>
                      <p className="text-[9px] text-slate-500 uppercase font-semibold">Place In Line</p>
                      <p className="text-2xl font-black text-emerald-400 mt-0.5">{bookingState.walkInResult.queue_position}</p>
                    </div>
                    <div>
                      <p className="text-[9px] text-slate-500 uppercase font-semibold">Estimated Wait</p>
                      <p className="text-2xl font-black text-amber-400 mt-0.5">~{bookingState.walkInResult.estimated_wait_time} min</p>
                    </div>
                  </div>

                  {assistantLoading ? (
                    <div className="flex items-center justify-center text-slate-400 text-xs py-2">
                      <Loader2 className="animate-spin h-3.5 w-3.5 mr-2" />
                      Leaving queue...
                    </div>
                  ) : (
                    <button
                      onClick={async () => {
                        setAssistantLoading(true);
                        try {
                          await apiRequest(`/walk-ins/${bookingState.walkInResult.id}/leave`, {
                            method: 'PUT'
                          });
                          
                          triggerQueueChange(bookingState.selectedBranch!.id);

                          setBookingState({
                            step: 'chat',
                            intent: null,
                            selectedService: null,
                            selectedBranch: null,
                            selectedDate: '',
                            selectedSlot: null,
                            tempPhone: '',
                            appointmentResult: null,
                            walkInResult: null
                          });
                          setChatMessages(prev => [
                            ...prev,
                            { sender: 'user', text: `Leave queue` },
                            { sender: 'ai', text: `You have left the queue. The token ${bookingState.walkInResult.token_number} has been cancelled.` }
                          ]);
                          
                          if (window.dispatchEvent) {
                            window.dispatchEvent(new Event('queue_updated_event'));
                          }
                        } catch (err: any) {
                          alert(err.message || 'Failed to leave queue');
                        } finally {
                          setAssistantLoading(false);
                        }
                      }}
                      className="w-full bg-red-950/40 hover:bg-red-900/40 text-red-400 border border-red-900/50 font-semibold py-2 rounded text-center transition"
                    >
                      Leave Queue
                    </button>
                  )}
                </div>
              )}

              <div ref={chatBottomRef} />
            </div>

            {/* Input area */}
            <form onSubmit={handleSendMessage} className="p-4 border-t border-slate-800 bg-slate-950 shrink-0 flex items-center space-x-2">
              <input 
                type="text"
                value={chatText}
                onChange={(e) => setChatText(e.target.value)}
                placeholder={bookingState.step === 'chat' ? "Ask e.g. 'I want to open a loan'" : "Type 'reset' to start over..."}
                className="flex-1 bg-slate-900 border border-slate-800 rounded px-3 py-2 text-xs focus:outline-none focus:border-blue-600 text-white placeholder-slate-650"
              />
              <button 
                type="submit"
                className="bg-blue-600 hover:bg-blue-500 text-white px-4 py-2 rounded text-xs font-semibold shrink-0"
              >
                Ask
              </button>
            </form>
          </div>
        </>
      )}

    </AppShell>
  );
};
