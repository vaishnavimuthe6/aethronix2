import { useState, useEffect } from 'react'
import Sidebar from '../../components/common/Sidebar'
import Navbar from '../../components/common/Navbar'
import { lodgeAPI } from '../../services/api'
import toast from 'react-hot-toast'
import { Plus, Hotel, RefreshCw, UserPlus, UserMinus } from 'lucide-react'

function AddRoomForm({ onSuccess }) {
  const [form, setForm] = useState({
    room_id: '', room_type: 'ac', sharing_type: 2, capacity: 2,
    food_option: false, features: [],
  })
  const [loading, setLoading] = useState(false)
  const ALL_FEATURES = ['balcony', 'ventilation', 'attached_bathroom']

  const toggleFeature = (f) => setForm(prev => ({
    ...prev,
    features: prev.features.includes(f) ? prev.features.filter(x => x !== f) : [...prev.features, f],
  }))

  const submit = async (e) => {
    e.preventDefault()
    setLoading(true)
    try {
      await lodgeAPI.addRoom({ ...form, capacity: form.sharing_type })
      toast.success('Room added')
      onSuccess()
    } catch (err) { toast.error(err.response?.data?.detail || 'Failed') }
    setLoading(false)
  }

  return (
    <form onSubmit={submit} className="border border-amber-200 bg-amber-50 rounded-xl p-4 space-y-3 mb-4">
      <h3 className="font-semibold text-sm text-amber-900">Add Room</h3>
      <div className="grid grid-cols-3 gap-3">
        <div><label className="label">Room ID</label><input className="input" required value={form.room_id} onChange={e => setForm(f => ({ ...f, room_id: e.target.value }))} /></div>
        <div><label className="label">Type</label>
          <select className="input" value={form.room_type} onChange={e => setForm(f => ({ ...f, room_type: e.target.value }))}>
            <option value="ac">AC</option><option value="non_ac">Non-AC</option>
          </select>
        </div>
        <div><label className="label">Sharing</label>
          <select className="input" value={form.sharing_type} onChange={e => setForm(f => ({ ...f, sharing_type: +e.target.value }))}>
            {[2, 3, 4].map(n => <option key={n} value={n}>{n} Sharing</option>)}
          </select>
        </div>
      </div>
      <div className="flex items-center gap-6">
        <label className="flex items-center gap-2 text-sm cursor-pointer">
          <input type="checkbox" checked={form.food_option} onChange={e => setForm(f => ({ ...f, food_option: e.target.checked }))} />
          Food included
        </label>
        <div className="flex gap-2">
          {ALL_FEATURES.map(f => (
            <button key={f} type="button" onClick={() => toggleFeature(f)}
              className={`text-xs px-2 py-1 rounded-full border ${form.features.includes(f) ? 'bg-amber-600 text-white border-amber-600' : 'bg-white text-gray-600 border-gray-300'}`}>
              {f}
            </button>
          ))}
        </div>
      </div>
      <button type="submit" disabled={loading} className="btn-primary text-sm py-1.5">{loading ? 'Adding...' : 'Add Room'}</button>
    </form>
  )
}

export default function ManagerDashboard() {
  const [rooms, setRooms] = useState([])
  const [summary, setSummary] = useState(null)
  const [activeTab, setActiveTab] = useState('rooms')
  const [showAddForm, setShowAddForm] = useState(false)
  const [filters, setFilters] = useState({ room_type: '', food_option: null, sharing_type: null })

  const load = async () => {
    lodgeAPI.getRooms().then(r => setRooms(r.data)).catch(() => {})
    lodgeAPI.summary().then(r => setSummary(r.data)).catch(() => {})
  }

  useEffect(() => { load() }, [])

  const filter = async () => {
    const f = {}
    if (filters.room_type) f.room_type = filters.room_type
    if (filters.food_option !== null) f.food_option = filters.food_option
    if (filters.sharing_type) f.sharing_type = filters.sharing_type
    try {
      const res = await lodgeAPI.filterRooms(f)
      setRooms(res.data)
    } catch {}
  }

  const allocate = async (id) => {
    try { await lodgeAPI.allocate(id, 1); load() } catch (err) { toast.error(err.response?.data?.detail || 'Failed') }
  }
  const release = async (id) => {
    try { await lodgeAPI.release(id, 1); load() } catch (err) { toast.error(err.response?.data?.detail || 'Failed') }
  }

  const TABS = [{ id: 'rooms', label: 'Rooms' }, { id: 'summary', label: 'Summary' }]

  return (
    <div className="flex h-screen bg-gray-50">
      <Sidebar />
      <div className="flex-1 flex flex-col overflow-hidden">
        <Navbar title="Lodge Manager Dashboard" />
        <main className="flex-1 overflow-y-auto p-6">
          <div className="flex gap-1 mb-6 bg-gray-100 p-1 rounded-xl w-fit">
            {TABS.map(t => (
              <button key={t.id} onClick={() => setActiveTab(t.id)}
                className={`px-4 py-2 rounded-lg text-sm font-medium ${activeTab === t.id ? 'bg-white text-primary-700 shadow-sm' : 'text-gray-600'}`}>{t.label}</button>
            ))}
          </div>

          {activeTab === 'rooms' && (
            <div className="card">
              <div className="flex items-center justify-between mb-4">
                <h2 className="font-semibold text-gray-900">Room Management</h2>
                <div className="flex gap-2">
                  <button onClick={load} className="text-gray-400 hover:text-gray-600"><RefreshCw className="w-4 h-4" /></button>
                  <button onClick={() => setShowAddForm(!showAddForm)} className="btn-primary text-sm py-1.5 flex items-center gap-1">
                    <Plus className="w-4 h-4" /> Add Room
                  </button>
                </div>
              </div>

              {showAddForm && <AddRoomForm onSuccess={() => { setShowAddForm(false); load() }} />}

              <div className="flex gap-3 mb-4 p-3 bg-gray-50 rounded-xl">
                <select className="input w-32 text-xs" value={filters.room_type} onChange={e => setFilters(f => ({ ...f, room_type: e.target.value }))}>
                  <option value="">All Types</option><option value="ac">AC</option><option value="non_ac">Non-AC</option>
                </select>
                <select className="input w-32 text-xs" value={filters.sharing_type || ''} onChange={e => setFilters(f => ({ ...f, sharing_type: e.target.value ? +e.target.value : null }))}>
                  <option value="">All Sharing</option>{[2, 3, 4].map(n => <option key={n} value={n}>{n} Sharing</option>)}
                </select>
                <select className="input w-32 text-xs" value={filters.food_option === null ? '' : String(filters.food_option)} onChange={e => setFilters(f => ({ ...f, food_option: e.target.value === '' ? null : e.target.value === 'true' }))}>
                  <option value="">All Food</option><option value="true">With Food</option><option value="false">Without Food</option>
                </select>
                <button onClick={filter} className="btn-secondary text-xs py-1.5">Filter</button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                {rooms.map(r => (
                  <div key={r.id} className={`border rounded-xl p-4 ${r.is_available ? 'border-green-200 bg-green-50' : 'border-red-200 bg-red-50'}`}>
                    <div className="flex items-start justify-between mb-2">
                      <div>
                        <p className="font-semibold text-sm">{r.room_id}</p>
                        <p className="text-xs text-gray-500">
                          {r.room_type?.toUpperCase()} · {r.sharing_type} Sharing
                          {r.food_option ? ' · 🍽 Food' : ''}
                        </p>
                        {r.features?.length > 0 && <p className="text-xs text-gray-400">{r.features.join(', ')}</p>}
                      </div>
                      <Hotel className={`w-5 h-5 ${r.is_available ? 'text-green-500' : 'text-red-500'}`} />
                    </div>
                    <div className="mb-3">
                      <div className="flex justify-between text-xs text-gray-600 mb-1">
                        <span>Occupancy</span><span>{r.current_occupancy}/{r.sharing_type || r.capacity}</span>
                      </div>
                      <div className="w-full bg-gray-200 rounded-full h-2">
                        <div className="bg-amber-500 h-2 rounded-full" style={{ width: `${(r.current_occupancy / (r.sharing_type || r.capacity)) * 100}%` }} />
                      </div>
                    </div>
                    <div className="flex gap-2">
                      <button onClick={() => allocate(r.id)} disabled={!r.is_available} className="flex-1 bg-amber-600 hover:bg-amber-700 disabled:opacity-40 text-white text-xs py-1.5 rounded-lg flex items-center justify-center gap-1">
                        <UserPlus className="w-3 h-3" /> Allocate
                      </button>
                      <button onClick={() => release(r.id)} disabled={r.current_occupancy === 0} className="flex-1 bg-gray-200 hover:bg-gray-300 disabled:opacity-40 text-gray-700 text-xs py-1.5 rounded-lg flex items-center justify-center gap-1">
                        <UserMinus className="w-3 h-3" /> Release
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {activeTab === 'summary' && summary && (
            <div className="grid grid-cols-2 lg:grid-cols-3 gap-4">
              {[
                { label: 'Total Rooms', value: summary.total_rooms },
                { label: 'Available Rooms', value: summary.available_rooms, color: 'text-green-600' },
                { label: 'Occupied Rooms', value: summary.occupied_rooms, color: 'text-red-600' },
                { label: 'AC Rooms', value: summary.ac_rooms, color: 'text-blue-600' },
                { label: 'Non-AC Rooms', value: summary.non_ac_rooms },
                { label: 'With Food', value: summary.with_food, color: 'text-amber-600' },
              ].map(s => (
                <div key={s.label} className="card">
                  <p className="text-xs text-gray-500 mb-1">{s.label}</p>
                  <p className={`text-2xl font-bold ${s.color || 'text-gray-900'}`}>{s.value}</p>
                </div>
              ))}
            </div>
          )}
        </main>
      </div>
    </div>
  )
}
