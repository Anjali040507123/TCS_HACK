import React, { useState, useEffect } from 'react';
import { useAuth } from '../../context/AuthContext';
import { AppShell } from '../../components/AppShell';
import { Service } from '../../types';
import { Plus, Edit3, Loader2 } from 'lucide-react';

export const ServicesConfig: React.FC = () => {
  const { apiRequest } = useAuth();
  
  const [services, setServices] = useState<Service[]>([]);
  const [loading, setLoading] = useState(true);

  // Form inputs
  const [modalOpen, setModalOpen] = useState(false);
  const [name, setName] = useState('');
  const [category, setCategory] = useState('accounts');
  const [description, setDescription] = useState('');
  const [digitalEligible, setDigitalEligible] = useState(false);
  const [apptRequired, setApptRequired] = useState(false);
  const [duration, setDuration] = useState(15);

  const fetchServices = async () => {
    try {
      const data = await apiRequest('/services');
      setServices(data);
    } catch (err) {
      console.error('Failed to fetch services:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchServices();
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name || !category || duration === undefined) {
      alert('Please fill in all required fields');
      return;
    }

    setLoading(true);
    try {
      const payload = {
        name,
        category,
        description,
        digital_eligible: digitalEligible,
        appointment_required: apptRequired,
        walk_in_allowed: true,
        average_service_duration: duration,
        priority: 1,
        required_skills: []
      };

      await apiRequest('/services', {
        method: 'POST',
        body: JSON.stringify(payload)
      });

      // Reset
      setName('');
      setCategory('accounts');
      setDescription('');
      setDigitalEligible(false);
      setApptRequired(false);
      setDuration(15);
      setModalOpen(false);

      alert('Service created successfully!');
      fetchServices();
    } catch (err: any) {
      alert(err.message || 'Creation failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <AppShell title="Service Mappings Desk" subtitle="Configure SLA thresholds, categories, and digital eligibility constraints.">
      
      <div className="flex justify-end mb-6">
        <button
          onClick={() => setModalOpen(true)}
          className="bg-blue-600 hover:bg-blue-500 text-white font-semibold text-xs px-4 py-2.5 rounded shadow-sm flex items-center space-x-1.5"
        >
          <Plus className="h-4 w-4" />
          <span>Add New Service</span>
        </button>
      </div>

      {loading ? (
        <div className="flex justify-center py-20">
          <Loader2 className="h-8 w-8 text-blue-600 animate-spin" />
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded-premium p-6 shadow-sm text-left">
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-slate-100 text-slate-400 uppercase font-semibold text-[10px] text-left">
                  <th className="pb-2">Service Name</th>
                  <th className="pb-2">Category</th>
                  <th className="pb-2">SLA Duration</th>
                  <th className="pb-2">Appointment Needed</th>
                  <th className="pb-2 text-right">Digital Redirection</th>
                </tr>
              </thead>
              <tbody>
                {services.map(svc => (
                  <tr key={svc.id} className="border-b border-slate-50 hover:bg-slate-50/50">
                    <td className="py-3 font-bold text-slate-800">
                      {svc.name}
                      <span className="block font-normal text-[10px] text-slate-400">{svc.description}</span>
                    </td>
                    <td className="py-3 text-slate-500 capitalize">{svc.category}</td>
                    <td className="py-3 text-slate-600 font-semibold">{svc.average_service_duration} minutes</td>
                    <td className="py-3 text-slate-500">{svc.appointment_required ? 'Yes' : 'No'}</td>
                    <td className="py-3 text-right">
                      <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                        svc.digital_eligible 
                          ? 'bg-emerald-50 text-emerald-600' 
                          : 'bg-slate-100 text-slate-400'
                      }`}>
                        {svc.digital_eligible ? 'Eligible' : 'Ineligible'}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* CREATE MODAL */}
      {modalOpen && (
        <div className="fixed inset-0 bg-slate-900/60 z-50 flex items-center justify-center p-4">
          <form onSubmit={handleSubmit} className="bg-white border border-slate-200 rounded-premium max-w-md w-full p-6 shadow-xl text-left space-y-4 max-h-[90vh] overflow-y-auto custom-scrollbar">
            <h3 className="font-bold text-sm text-slate-900">Add New Service</h3>
            
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1">Service Name *</label>
                <input 
                  type="text" required value={name} onChange={e => setName(e.target.value)}
                  placeholder="e.g. Wealth Consultation" className="w-full border border-slate-200 rounded p-2 text-xs"
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1">Category *</label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full border border-slate-200 rounded p-2 text-xs bg-white text-slate-700"
                >
                  <option value="accounts">Accounts</option>
                  <option value="loans">Loans</option>
                  <option value="KYC">KYC</option>
                  <option value="cash">Cash</option>
                  <option value="cards">Cards</option>
                  <option value="investments">Investments</option>
                  <option value="other">Other</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1">Description</label>
              <textarea 
                value={description} onChange={e => setDescription(e.target.value)}
                placeholder="Details of what the service resolves..." className="w-full border border-slate-200 rounded p-2 text-xs"
                rows={2}
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1">SLA Handle Time (Mins) *</label>
                <input 
                  type="number" required value={duration} onChange={e => setDuration(parseInt(e.target.value))}
                  className="w-full border border-slate-200 rounded p-2 text-xs"
                />
              </div>
            </div>

            <div className="space-y-2 pt-2">
              <label className="flex items-center space-x-2 text-xs font-semibold text-slate-700">
                <input 
                  type="checkbox" checked={digitalEligible} onChange={e => setDigitalEligible(e.target.checked)}
                  className="rounded text-blue-600 focus:ring-blue-500 h-4 w-4"
                />
                <span>Digitally Eligible (Suggest Online completion in Kiosk/Assistant)</span>
              </label>

              <label className="flex items-center space-x-2 text-xs font-semibold text-slate-700">
                <input 
                  type="checkbox" checked={apptRequired} onChange={e => setApptRequired(e.target.checked)}
                  className="rounded text-blue-600 focus:ring-blue-500 h-4 w-4"
                />
                <span>Appointment Required (Cannot be accessed via general walk-in)</span>
              </label>
            </div>

            <div className="pt-4 flex space-x-3 justify-end">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="bg-white hover:bg-slate-50 text-slate-600 border border-slate-200 font-semibold text-xs px-4 py-2.5 rounded"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="bg-blue-600 hover:bg-blue-500 text-white font-semibold text-xs px-6 py-2.5 rounded shadow-sm"
              >
                Create Service
              </button>
            </div>
          </form>
        </div>
      )}

    </AppShell>
  );
};
