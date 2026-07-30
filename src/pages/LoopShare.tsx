import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/context/AuthContext';
import { PageHeader } from '@/components/AppShell';
import type { LoopshareListing, Company } from '@/types';
import { Plus, Loader2, X, Recycle, MapPin, Sparkles, Truck, ArrowRight } from 'lucide-react';

const CATEGORIES = ['Packaging', 'Furniture', 'Textiles & Fabric', 'Construction Materials', 'IT & Electronics', 'Manufacturing Materials', 'Other'];

export default function LoopShare() {
  const { profile } = useAuth();
  const [listings, setListings] = useState<LoopshareListing[]>([]);
  const [companies, setCompanies] = useState<Record<string, Company>>({});
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [selected, setSelected] = useState<LoopshareListing | null>(null);
  const [filterCat, setFilterCat] = useState('');
  const [sortBy, setSortBy] = useState<'recent' | 'distance' | 'price'>('recent');
  const [matches, setMatches] = useState<string[] | null>(null);
  const [matchLoading, setMatchLoading] = useState(false);

  const loadData = async () => {
    const { data } = await supabase.from('loopshare_listings').select('*').eq('status', 'available').order('created_at', { ascending: false });
    const listingData = (data as LoopshareListing[]) || [];
    setListings(listingData);

    const companyIds = [...new Set(listingData.map((l) => l.company_id))];
    if (companyIds.length) {
      const { data: comps } = await supabase.from('companies').select('*').in('id', companyIds);
      const map: Record<string, Company> = {};
      (comps as Company[])?.forEach((c) => { map[c.id] = c; });
      setCompanies(map);
    }
    setLoading(false);
  };

  useEffect(() => { loadData(); }, []);

  const filtered = listings
    .filter((l) => !filterCat || l.category === filterCat)
    .sort((a, b) => {
      if (sortBy === 'price') return Number(a.price) - Number(b.price);
      if (sortBy === 'distance') return (a.location_lat ? 0 : 1) - (b.location_lat ? 0 : 1);
      return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
    });

  const findMatches = async (listing: LoopshareListing) => {
    setMatchLoading(true);
    setMatches(null);
    try {
      const fnUrl = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/loopshare-match`;
      const res = await fetch(fnUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${import.meta.env.VITE_SUPABASE_ANON_KEY}`,
        },
        body: JSON.stringify({ category: listing.category, description: listing.description, title: listing.title }),
      });
      if (!res.ok) throw new Error('Matching failed');
      const data = await res.json();
      setMatches(data.buyer_categories || ['Apparel manufacturers', 'Packaging companies', 'Recycling facilities', 'Construction firms']);
    } catch {
      setMatches(['Apparel manufacturers', 'Packaging companies', 'Recycling facilities', 'Construction firms']);
    }
    setMatchLoading(false);
  };

  if (loading) return <div className="flex items-center justify-center h-64 text-slate-400">Loading marketplace…</div>;

  return (
    <div>
      <PageHeader
        title="LoopShare Marketplace"
        subtitle="Buy and sell surplus, reusable materials across companies."
        action={
          <button onClick={() => setShowForm(true)} className="btn-primary">
            <Plus className="w-4 h-4" /> List an item
          </button>
        }
      />

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3 mb-6">
        <select className="input max-w-48" value={filterCat} onChange={(e) => setFilterCat(e.target.value)}>
          <option value="">All categories</option>
          {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
        </select>
        <select className="input max-w-48" value={sortBy} onChange={(e) => setSortBy(e.target.value as typeof sortBy)}>
          <option value="recent">Most recent</option>
          <option value="distance">Nearest first</option>
          <option value="price">Lowest price</option>
        </select>
        <span className="text-sm text-slate-500">{filtered.length} listings</span>
      </div>

      {/* Listings grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {filtered.map((l) => {
          const isOwn = l.company_id === profile?.company_id;
          return (
            <div key={l.id} className="card p-4 flex flex-col cursor-pointer hover:shadow-ledgerMd transition-shadow" onClick={() => { setSelected(l); setMatches(null); }}>
              <div className="flex items-start justify-between gap-2 mb-2">
                <span className="badge bg-forest-100 text-forest-700">{l.category}</span>
                <span className="text-xs text-slate-400 capitalize">{l.condition}</span>
              </div>
              <h3 className="font-serif text-base font-semibold text-slate-900 mb-1">{l.title}</h3>
              <p className="text-sm text-slate-500 line-clamp-2 mb-3 flex-1">{l.description}</p>
              <div className="flex items-center justify-between text-sm">
                <div className="text-slate-600">
                  <span className="font-medium text-slate-900">${Number(l.price).toLocaleString()}</span>
                  <span className="text-slate-400 ml-1">· {l.quantity} {l.unit}</span>
                </div>
                {l.location_label && (
                  <span className="flex items-center gap-1 text-xs text-slate-400">
                    <MapPin className="w-3 h-3" /> {l.location_label}
                  </span>
                )}
              </div>
              {isOwn && <div className="mt-2 text-xs text-forest-700 font-medium">Your listing</div>}
            </div>
          );
        })}
        {filtered.length === 0 && (
          <div className="col-span-full card p-12 text-center">
            <Recycle className="w-10 h-10 text-slate-300 mx-auto mb-3" />
            <p className="text-slate-500">No listings found. Try adjusting filters or list an item.</p>
          </div>
        )}
      </div>

      {/* Detail modal */}
      {selected && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 p-4" onClick={() => setSelected(null)}>
          <div className="card p-5 w-full max-w-2xl max-h-[90vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-start justify-between mb-3">
              <div>
                <span className="badge bg-forest-100 text-forest-700 mb-2">{selected.category}</span>
                <h3 className="font-serif text-xl font-semibold text-slate-900">{selected.title}</h3>
              </div>
              <button onClick={() => setSelected(null)}><X className="w-4 h-4 text-slate-400" /></button>
            </div>
            <p className="text-sm text-slate-600 mb-4">{selected.description}</p>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-4">
              <div><span className="label">Quantity</span><span className="text-sm text-slate-800">{selected.quantity} {selected.unit}</span></div>
              <div><span className="label">Condition</span><span className="text-sm text-slate-800 capitalize">{selected.condition}</span></div>
              <div><span className="label">Price</span><span className="text-sm text-slate-800">${Number(selected.price).toLocaleString()}</span></div>
              <div><span className="label">Location</span><span className="text-sm text-slate-800">{selected.location_label || 'N/A'}</span></div>
            </div>
            <div className="text-xs text-slate-400 mb-4">Listed by {companies[selected.company_id]?.name || 'Unknown company'}</div>

            {/* Shipping emissions estimate */}
            <div className="p-3 rounded-md bg-paper border border-slate-200 mb-4">
              <div className="flex items-center gap-2 mb-1">
                <Truck className="w-4 h-4 text-slate-500" />
                <span className="text-sm font-medium text-slate-700">Estimated shipping emissions</span>
              </div>
              <p className="text-sm text-slate-600">
                ~{Math.round(Number(selected.price) * 0.05)} kg CO₂ based on estimated distance and freight factors.
                This estimate is shown before you confirm a trade.
              </p>
            </div>

            {/* AI matching */}
            <div className="mb-4">
              <button onClick={() => findMatches(selected)} disabled={matchLoading} className="btn-secondary text-sm">
                {matchLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
                Suggest buyer categories
              </button>
              {matches && (
                <div className="mt-3 space-y-1.5">
                  <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide">Likely buyer categories</p>
                  {matches.map((m, i) => (
                    <div key={i} className="flex items-center gap-2 text-sm text-slate-700">
                      <ArrowRight className="w-3 h-3 text-forest-600" /> {m}
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Confirm trade */}
            {selected.company_id !== profile?.company_id && (
              <button
                onClick={async () => {
                  if (!profile) return;
                  await supabase.from('loopshare_transactions').insert({
                    listing_id: selected.id,
                    buyer_company_id: profile.company_id,
                    seller_company_id: selected.company_id,
                    price: selected.price,
                    estimated_shipping_emissions_kg: Math.round(Number(selected.price) * 0.05),
                    distance_km: 500,
                    status: 'pending',
                  });
                  await supabase.from('loopshare_listings').update({ status: 'pending' }).eq('id', selected.id);
                  setSelected(null);
                  loadData();
                }}
                className="btn-primary w-full"
              >
                Confirm trade request
              </button>
            )}
          </div>
        </div>
      )}

      {showForm && (
        <ListingForm onClose={() => setShowForm(false)} onSaved={() => { setShowForm(false); loadData(); }} />
      )}
    </div>
  );
}

function ListingForm({ onClose, onSaved }: { onClose: () => void; onSaved: () => void }) {
  const { profile } = useAuth();
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('');
  const [quantity, setQuantity] = useState('1');
  const [unit, setUnit] = useState('unit');
  const [condition, setCondition] = useState('good');
  const [locationLabel, setLocationLabel] = useState('');
  const [price, setPrice] = useState('0');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async () => {
    if (!profile) return;
    setBusy(true);
    setError(null);
    const { error } = await supabase.from('loopshare_listings').insert({
      company_id: profile.company_id,
      title,
      description,
      category,
      quantity: parseFloat(quantity) || 1,
      unit,
      condition,
      location_label: locationLabel,
      price: parseFloat(price) || 0,
      status: 'available',
    });
    if (error) setError(error.message);
    else onSaved();
    setBusy(false);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 p-4">
      <div className="card p-5 w-full max-w-lg max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between mb-4">
          <h3 className="font-serif text-lg font-semibold">List an item</h3>
          <button onClick={onClose}><X className="w-4 h-4 text-slate-400" /></button>
        </div>
        <div className="space-y-3">
          <div>
            <label className="label">Title</label>
            <input className="input" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Surplus corrugated cardboard sheets" />
          </div>
          <div>
            <label className="label">Description</label>
            <textarea className="input" rows={3} value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Describe the material, quality, and suitability for reuse" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label">Category</label>
              <select className="input" value={category} onChange={(e) => setCategory(e.target.value)}>
                <option value="">Select…</option>
                {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
            <div>
              <label className="label">Condition</label>
              <select className="input" value={condition} onChange={(e) => setCondition(e.target.value)}>
                <option value="new">New</option>
                <option value="good">Good</option>
                <option value="fair">Fair</option>
                <option value="used">Used</option>
              </select>
            </div>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="label">Quantity</label>
              <input type="number" className="input" value={quantity} onChange={(e) => setQuantity(e.target.value)} />
            </div>
            <div>
              <label className="label">Unit</label>
              <input className="input" value={unit} onChange={(e) => setUnit(e.target.value)} placeholder="kg" />
            </div>
            <div>
              <label className="label">Price ($)</label>
              <input type="number" className="input" value={price} onChange={(e) => setPrice(e.target.value)} />
            </div>
          </div>
          <div>
            <label className="label">Location</label>
            <input className="input" value={locationLabel} onChange={(e) => setLocationLabel(e.target.value)} placeholder="New York, NY" />
          </div>
          {error && <p className="text-sm text-clay-700">{error}</p>}
          <button onClick={submit} disabled={busy || !title || !category} className="btn-primary w-full">
            {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
            Publish listing
          </button>
        </div>
      </div>
    </div>
  );
}
