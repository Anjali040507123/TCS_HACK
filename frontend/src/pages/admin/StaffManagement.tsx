import React, { useState, useEffect } from 'react';
import { useAuth } from '../../context/AuthContext';
import { AppShell } from '../../components/AppShell';
import { Employee, Branch } from '../../types';
import { Plus, Award, UserPlus, Loader2 } from 'lucide-react';

export const StaffManagement: React.FC = () => {
  const { apiRequest } = useAuth();
  
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [branches, setBranches] = useState<Branch[]>([]);
  const [loading, setLoading] = useState(true);

  // Form inputs
  const [modalOpen, setModalOpen] = useState(false);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [empCode, setEmpCode] = useState('');
  const [designation, setDesignation] = useState('');
  const [password, setPassword] = useState('password123');
  const [selectedBranchId, setSelectedBranchId] = useState('');

  const fetchStaffData = async () => {
    try {
      const emps = await apiRequest('/employees');
      const brs = await apiRequest('/branches');
      setEmployees(emps);
      setBranches(brs);
      if (brs.length > 0) setSelectedBranchId(brs[0].id.toString());
    } catch (err) {
      console.error('Failed to fetch staff management data:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchStaffData();
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name || !email || !empCode || !designation || !selectedBranchId) {
      alert('Please fill in all required fields');
      return;
    }

    setLoading(true);
    try {
      const payload = {
        name,
        email,
        phone,
        password,
        employee_id: empCode,
        designation,
        branch_id: parseInt(selectedBranchId)
      };

      await apiRequest('/employees', {
        method: 'POST',
        body: JSON.stringify(payload)
      });

      // Reset
      setName('');
      setEmail('');
      setPhone('');
      setEmpCode('');
      setDesignation('');
      setPassword('password123');
      setModalOpen(false);

      alert('Employee onboarded successfully!');
      fetchStaffData();
    } catch (err: any) {
      alert(err.message || 'Onboarding failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <AppShell title="Workforce Management Desk" subtitle="Review employee assignments, status monitoring, and onboarding.">
      
      <div className="flex justify-end mb-6">
        <button
          onClick={() => setModalOpen(true)}
          className="bg-blue-600 hover:bg-blue-500 text-white font-semibold text-xs px-4 py-2.5 rounded shadow-sm flex items-center space-x-1.5"
        >
          <UserPlus className="h-4 w-4" />
          <span>Onboard Employee</span>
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
                  <th className="pb-2">ID</th>
                  <th className="pb-2">Name</th>
                  <th className="pb-2">Designation</th>
                  <th className="pb-2">Branch Assignment</th>
                  <th className="pb-2">Counter Status</th>
                  <th className="pb-2 text-right">Workload</th>
                </tr>
              </thead>
              <tbody>
                {employees.map(emp => (
                  <tr key={emp.id} className="border-b border-slate-50 hover:bg-slate-50/50">
                    <td className="py-3 font-semibold text-slate-800">{emp.employee_id}</td>
                    <td className="py-3 font-bold text-slate-900">
                      {emp.name}
                      <span className="block font-normal text-[10px] text-slate-400">{emp.email}</span>
                    </td>
                    <td className="py-3 text-slate-500">{emp.designation}</td>
                    <td className="py-3 font-semibold text-slate-600">{emp.branch_name || 'Unassigned'}</td>
                    <td className="py-3">
                      <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                        emp.current_status === 'available' 
                          ? 'bg-emerald-50 text-emerald-600' 
                          : (emp.current_status === 'busy' ? 'bg-amber-50 text-amber-600' : 'bg-blue-50 text-blue-600')
                      }`}>
                        {emp.current_status}
                      </span>
                    </td>
                    <td className="py-3 text-right">
                      <span className="font-semibold text-slate-700">{emp.current_queue_count} in queue</span>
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
            <h3 className="font-bold text-sm text-slate-900">Onboard Employee</h3>
            
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1">Full Name *</label>
                <input 
                  type="text" required value={name} onChange={e => setName(e.target.value)}
                  placeholder="e.g. Srikrishna Rao" className="w-full border border-slate-200 rounded p-2 text-xs"
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1">Employee ID *</label>
                <input 
                  type="text" required value={empCode} onChange={e => setEmpCode(e.target.value)}
                  placeholder="e.g. E021" className="w-full border border-slate-200 rounded p-2 text-xs"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1">Corporate Email *</label>
                <input 
                  type="email" required value={email} onChange={e => setEmail(e.target.value)}
                  placeholder="e.g. srikrishna@ease.com" className="w-full border border-slate-200 rounded p-2 text-xs"
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1">Contact Phone</label>
                <input 
                  type="text" value={phone} onChange={e => setPhone(e.target.value)}
                  placeholder="+91 99999 ..." className="w-full border border-slate-200 rounded p-2 text-xs"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1">Designation *</label>
                <input 
                  type="text" required value={designation} onChange={e => setDesignation(e.target.value)}
                  placeholder="e.g. Associate Teller" className="w-full border border-slate-200 rounded p-2 text-xs"
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1">Branch Assignment *</label>
                <select
                  value={selectedBranchId}
                  onChange={(e) => setSelectedBranchId(e.target.value)}
                  className="w-full border border-slate-200 rounded p-2.5 text-xs text-slate-700 bg-white"
                >
                  {branches.map(b => (
                    <option key={b.id} value={b.id}>{b.branch_name}</option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1">Default Password</label>
              <input 
                type="text" value={password} onChange={e => setPassword(e.target.value)}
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
                Onboard Staff
              </button>
            </div>
          </form>
        </div>
      )}

    </AppShell>
  );
};
