import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { AppShell } from '../../components/AppShell';
import { Branch, Service } from '../../types';
import { Star, CheckCircle2, AlertCircle, Loader2 } from 'lucide-react';

export const Feedback: React.FC = () => {
  const { apiRequest } = useAuth();
  const navigate = useNavigate();

  const [branches, setBranches] = useState<Branch[]>([]);
  const [services, setServices] = useState<Service[]>([]);
  const [loading, setLoading] = useState(true);

  // Form states
  const [selectedBranchId, setSelectedBranchId] = useState('');
  const [selectedServiceId, setSelectedServiceId] = useState('');
  const [rating, setRating] = useState(5);
  const [hoverRating, setHoverRating] = useState<number | null>(null);
  const [comment, setComment] = useState('');
  const [selectedCategories, setSelectedCategories] = useState<string[]>([]);
  const [submitted, setSubmitted] = useState(false);

  const categoriesOptions = [
    'waiting time',
    'staff interaction',
    'service quality',
    'digital experience',
    'overall experience'
  ];

  useEffect(() => {
    const fetchData = async () => {
      try {
        const brs = await apiRequest('/branches');
        const svcs = await apiRequest('/services');
        setBranches(brs);
        setServices(svcs);
        // Pre-select first values if available
        if (brs.length > 0) setSelectedBranchId(brs[0].id.toString());
        if (svcs.length > 0) setSelectedServiceId(svcs[0].id.toString());
      } catch (err) {
        console.error('Failed to fetch data for feedback:', err);
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, []);

  const handleCategoryToggle = (cat: string) => {
    setSelectedCategories(prev => 
      prev.includes(cat) ? prev.filter(c => c !== cat) : [...prev, cat]
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedBranchId || !selectedServiceId) {
      alert('Please select branch and service');
      return;
    }

    setLoading(true);
    try {
      const payload = {
        branchId: selectedBranchId,
        serviceId: selectedServiceId,
        rating,
        comment,
        categories: selectedCategories
      };

      await apiRequest('/feedback', {
        method: 'POST',
        body: JSON.stringify(payload)
      });

      setSubmitted(true);
    } catch (err: any) {
      alert(err.message || 'Failed to submit feedback');
    } finally {
      setLoading(false);
    }
  };

  return (
    <AppShell title="Customer Experience Feedback" subtitle="Your reviews help EASE optimize operations and minimize lines.">
      {submitted ? (
        <div className="bg-white border border-slate-200 rounded-premium max-w-md mx-auto p-8 shadow-md text-center">
          <CheckCircle2 className="h-14 w-14 text-emerald-500 mx-auto mb-4 animate-pulse" />
          <h2 className="text-xl font-bold text-slate-900">Thank You!</h2>
          <p className="text-xs text-slate-400 mt-2 leading-relaxed">
            Your feedback has been logged in the systems. Our Feedback Intelligence Engine uses this to correlate waiting time spikes and recommend staffing transfers.
          </p>
          <button
            onClick={() => navigate('/customer')}
            className="mt-6 bg-blue-600 hover:bg-blue-500 text-white font-semibold text-xs px-6 py-3 rounded transition shadow-sm"
          >
            Back to Dashboard
          </button>
        </div>
      ) : loading ? (
        <div className="flex justify-center py-20">
          <Loader2 className="h-8 w-8 text-blue-600 animate-spin" />
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded-premium max-w-xl mx-auto p-6 shadow-sm text-left">
          <form onSubmit={handleSubmit} className="space-y-6">
            
            {/* Branch / Service selectors */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">
                  Which Branch did you visit?
                </label>
                <select 
                  value={selectedBranchId}
                  onChange={(e) => setSelectedBranchId(e.target.value)}
                  className="w-full border border-slate-200 rounded p-2 text-xs text-slate-700 bg-white"
                >
                  {branches.map(b => (
                    <option key={b.id} value={b.id}>{b.branch_name}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">
                  What service did you receive?
                </label>
                <select 
                  value={selectedServiceId}
                  onChange={(e) => setSelectedServiceId(e.target.value)}
                  className="w-full border border-slate-200 rounded p-2 text-xs text-slate-700 bg-white"
                >
                  {services.map(s => (
                    <option key={s.id} value={s.id}>{s.name}</option>
                  ))}
                </select>
              </div>
            </div>

            {/* Star Rating */}
            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">
                Rate your Overall Experience
              </label>
              <div className="flex items-center space-x-1.5 mt-1">
                {[1, 2, 3, 4, 5].map((star) => (
                  <button
                    key={star}
                    type="button"
                    onClick={() => setRating(star)}
                    onMouseEnter={() => setHoverRating(star)}
                    onMouseLeave={() => setHoverRating(null)}
                    className="p-1 hover:scale-110 transition shrink-0"
                  >
                    <Star 
                      className={`h-8 w-8 ${
                        star <= (hoverRating !== null ? hoverRating : rating)
                          ? 'fill-amber-400 text-amber-400' 
                          : 'text-slate-200'
                      }`} 
                    />
                  </button>
                ))}
              </div>
            </div>

            {/* Categories */}
            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">
                Tag areas matching your visit (Select all that apply)
              </label>
              <div className="flex flex-wrap gap-2">
                {categoriesOptions.map((cat) => {
                  const isChecked = selectedCategories.includes(cat);
                  return (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => handleCategoryToggle(cat)}
                      className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition ${
                        isChecked 
                          ? 'bg-blue-50 border-blue-300 text-blue-700 font-extrabold' 
                          : 'bg-white border-slate-200 text-slate-500 hover:bg-slate-50'
                      }`}
                    >
                      {cat.replace('_', ' ')}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Comment */}
            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">
                Describe your visit experience (Optional)
              </label>
              <textarea
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                placeholder="e.g. Long wait lines between 12-1 PM or fast service by cashier..."
                className="w-full border border-slate-200 rounded p-2.5 text-xs text-slate-800 focus:outline-none focus:border-blue-600"
                rows={3}
              />
            </div>

            {/* Submit */}
            <button
              type="submit"
              className="bg-blue-600 hover:bg-blue-500 text-white font-semibold text-xs px-6 py-3 rounded transition shadow-sm"
            >
              Submit secure feedback
            </button>
          </form>
        </div>
      )}
    </AppShell>
  );
};
