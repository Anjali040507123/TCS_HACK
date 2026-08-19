import React, { useState, useEffect } from 'react';
import { useAuth } from '../../context/AuthContext';
import { AppShell } from '../../components/AppShell';
import { Branch } from '../../types';
import { Sliders, Plus, Edit2, Loader2 } from 'lucide-react';

export const BranchConfig: React.FC = () => {
  const { apiRequest } = useAuth();
  
  const [branches, setBranches] = useState<Branch[]>([]);
  const [loading, setLoading] = useState(true);

  // Form inputs
  const [modalOpen, setModalOpen] = useState(false);
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [address, setAddress] = useState('');
  const [city, setCity] = useState('');
  const [state, setState] = useState('');
  const [pincode, setPincode] = useState('');
  const [capacity, setCapacity] = useState(100);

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

  useEffect(() => {
    fetchBranches();
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name || !code || !address || !city || !state || !pincode) {
      alert('Please fill in all required fields');
      return;
    }

    setLoading(true);
    try {
      const payload = {
        branch_name: name,
        branch_code: code,
        address,
        city,
        state,
        pincode,
        max_customer_capacity: capacity,
        status: 'active'
      };

      await apiRequest('/branches', {
        method: 'POST',
        body: JSON.stringify(payload)
      });

      // Reset form
      setName('');
      setCode('');
      setAddress('');
      setCity('');
      setState('');
      setPincode('');
      setCapacity(100);
      setModalOpen(false);

      alert('Branch created successfully!');
      fetchBranches();
    } catch (err: any) {
      alert(err.message || 'Creation failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <AppShell title="Branch Config Desk" subtitle="Review operational capacities, address mappings, and status configurations.">
      
      <div className="flex justify-end mb-6">
        <button
          onClick={() => setModalOpen(true)}
          className="bg-blue-600 hover:bg-blue-500 text-white font-semibold text-xs px-4 py-2.5 rounded shadow-sm flex items-center space-x-1.5"
        >
          <Plus className="h-4 w-4" />
          <span>Add New Branch</span>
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
                  <th className="pb-2">Branch Code</th>
                  <th className="pb-2">Branch Name</th>
                  <th className="pb-2">Address</th>
                  <th className="pb-2">Capacity</th>
                  <th className="pb-2">Hours</th>
                  <th className="pb-2 text-right">Status</th>
                </tr>
              </thead>
              <tbody>
                {branches.map(b => (
                  <tr key={b.id} className="border-b border-slate-50 hover:bg-slate-50/50">
                    <td className="py-3 font-semibold text-slate-800">{b.branch_code}</td>
                    <td className="py-3 font-bold text-blue-600">{b.branch_name}</td>
                    <td className="py-3 text-slate-500">{b.address}, {b.city}</td>
                    <td className="py-3 text-slate-600">{b.max_customer_capacity} customers</td>
                    <td className="py-3 text-slate-500">{b.working_hours}</td>
                    <td className="py-3 text-right">
                      <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                        b.status === 'active' 
                          ? 'bg-emerald-50 text-emerald-600' 
                          : 'bg-red-50 text-red-600'
                      }`}>
                        {b.status}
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
            <h3 className="font-bold text-sm text-slate-900">Add New Branch</h3>
            
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1">Branch Name *</label>
                <input 
                  type="text" required value={name} onChange={e => setName(e.target.value)}
                  placeholder="e.g. Kondapur Branch" className="w-full border border-slate-200 rounded p-2 text-xs"
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1">Branch Code *</label>
                <input 
                  type="text" required value={code} onChange={e => setCode(e.target.value)}
                  placeholder="e.g. KON006" className="w-full border border-slate-200 rounded p-2 text-xs"
                />
              </div>
            </div>

            <div>
              <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1">Street Address *</label>
              <input 
                type="text" required value={address} onChange={e => setAddress(e.target.value)}
                placeholder="e.g. Hitech City Main Road" className="w-full border border-slate-200 rounded p-2 text-xs"
              />
            </div>

            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1">City *</label>
                <input 
                  type="text" required value={city} onChange={e => setCity(e.target.value)}
                  placeholder="Hyderabad" className="w-full border border-slate-200 rounded p-2 text-xs"
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1">State *</label>
                <input 
                  type="text" required value={state} onChange={e => setState(e.target.value)}
                  placeholder="Telangana" className="w-full border border-slate-200 rounded p-2 text-xs"
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1">Pincode *</label>
                <input 
                  type="text" required value={pincode} onChange={e => setPincode(e.target.value)}
                  placeholder="500081" className="w-full border border-slate-200 rounded p-2 text-xs"
                />
              </div>
            </div>

            <div>
              <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1">Max Customer Capacity</label>
              <input 
                type="number" value={capacity} onChange={e => setCapacity(parseInt(e.target.value))}
                className="w-full border border-slate-200 rounded p-2 text-xs"
              />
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
                Create Branch
              </button>
            </div>
          </form>
        </div>
      )}

    </AppShell>
  );
};
