import { useState, useEffect } from 'react'
import Sidebar from '../../components/common/Sidebar'
import Navbar from '../../components/common/Navbar'
import { hostelAPI } from '../../services/api'
import toast from 'react-hot-toast'
import { Plus, BedDouble, RefreshCw, Minus } from 'lucide-react'

const SHARING_TYPES = [2, 3]
const ROOM_TYPES = ['ac', 'non_ac']

function AddRoomForm({ onSuccess }) {
  const [form, setForm] = useState({ room_id: '', room_type: 'ac', sharing_type: 2, capacity: 2 })
  const [loading, setLoading] = useState(false)

  const submit = async (e) => {
    e.preventDefault()
    setLoading(true)
    try {
      await hostelAPI.addRoom({ ...form, capacity: form.sharing_type })
      toast.success('Room added')
      onSuccess()
      setForm({ room_id: '', room_type: 'ac', sharing_type: 2, capacity: 2 })
    } catch (err) {
      toast.error(err.response?.data?.detail || 'Failed')
    }
    setLoading(false)
  }

  return (
    <form onSubmit={submit} className="border border-green-200 bg-green-50 rounded-xl p-4 space-y-3 mb-4">
      <h3 className="font-semibold text-sm text-green-900">Add New Room</h3>
      <div className="grid grid-cols-3 gap-3">
        <div>
          <label className="label">Room ID</label>
          <input className="input" placeholder="H-101" required value={form.room_id} onChange={e => setForm(f => ({ ...f, room_id: e.target.value }))} />
        </div>
        <div>
          <label className="label">Type</label>
          <select className="input" value={form.room_type} onChange={e => setForm(f => ({ ...f, room_type: e.target.value }))}>
            {ROOM_TYPES.map(t => <option key={t} value={t}>{t.toUpperCase()}</option>)}
          </select>
        </div>
        <div>
          <label className="label">Sharing</label>
          <select className="input" value={form.sharing_type} onChange={e => setForm(f => ({ ...f, sharing_type: +e.target.value, capacity: +e.target.value }))}>
            {SHARING_TYPES.map(t => <option key={t} value={t}>{t} Sharing</option>)}
          </select>
        </div>
      </div>
      <div className="flex gap-2">
        <button type="submit" disabled={loading} className="btn-primary text-sm py-1.5">
          {loading ? 'Adding...' : 'Add Room'}
        </button>
      </div>
    </form>
  )
}

export default function WardenDashboard() {
  const [rooms, setRooms] = useState([])
  const [summary, setSummary] = useState(null)
  const [activeTab, setActiveTab] = useState('rooms')
  const [showAddForm, setShowAddForm] = useState(false)

  const load = async () => {
    hostelAPI.getRooms().then(r => setRooms(r.data)).catch(() => {})
    hostelAPI.summary().then(r => setSummary(r.data)).catch(() => {})
  }

  useEffect(() => { load() }, [])

  const occupy = async (id) => {
    try { await hostelAPI.occupyBed(id, 1); load() } catch (err) { toast.error(err.response?.data?.detail || 'Failed') }
  }
  const vacate = async (id) => {
    try { await hostelAPI.vacateBed(id, 1); load() } catch (err) { toast.error(err.response?.data?.detail || 'Failed') }
  }

  const TABS = [{ id: 'rooms', label: 'Rooms' }, { id: 'summary', label: 'Summary' }]

  return (
    <div className="flex h-screen bg-gray-50">
      <Sidebar />
      <div className="flex-1 flex flex-col overflow-hidden">
        <Navbar title="Hostel Warden Dashboard" />
        <main className="flex-1 overflow-y-auto p-6">
          <div className="flex gap-1 mb-6 bg-gray-100 p-1 rounded-xl w-fit">
            {TABS.map(t => (
              <button key={t.id} onClick={() => setActiveTab(t.id)}
                className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${activeTab === t.id ? 'bg-white text-primary-700 shadow-sm' : 'text-gray-600'}`}>
                {t.label}
              </button>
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
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                {rooms.map(r => (
                  <div key={r.id} className={`border rounded-xl p-4 ${r.is_available ? 'border-green-200 bg-green-50' : 'border-orange-200 bg-orange-50'}`}>
                    <div className="flex items-start justify-between mb-2">
                      <div>
                        <p className="font-semibold text-sm">{r.room_id}</p>
                        <p className="text-xs text-gray-500">{r.room_type?.toUpperCase()} · {r.sharing_type || r.capacity} Sharing</p>
                      </div>
                      <BedDouble className={`w-5 h-5 ${r.is_available ? 'text-green-500' : 'text-orange-500'}`} />
                    </div>
                    <div className="mb-3">
                      <div className="flex justify-between text-xs text-gray-600 mb-1">
                        <span>Occupancy</span>
                        <span>{r.current_occupancy}/{r.capacity}</span>
                      </div>
                      <div className="w-full bg-gray-200 rounded-full h-2">
                        <div className="bg-primary-600 h-2 rounded-full transition-all" style={{ width: `${(r.current_occupancy / r.capacity) * 100}%` }} />
                      </div>
                    </div>
                    <div className="flex gap-2">
                      <button onClick={() => occupy(r.id)} disabled={!r.is_available}
                        className="flex-1 bg-primary-600 hover:bg-primary-700 disabled:opacity-40 text-white text-xs py-1.5 rounded-lg flex items-center justify-center gap-1">
                        <Plus className="w-3 h-3" /> Admit
                      </button>
                      <button onClick={() => vacate(r.id)} disabled={r.current_occupancy === 0}
                        className="flex-1 bg-gray-200 hover:bg-gray-300 disabled:opacity-40 text-gray-700 text-xs py-1.5 rounded-lg flex items-center justify-center gap-1">
                        <Minus className="w-3 h-3" /> Vacate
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
                { label: 'Total Beds', value: summary.total_beds },
                { label: 'Occupied Beds', value: summary.occupied_beds, color: 'text-orange-600' },
                { label: 'Vacant Beds', value: summary.vacant_beds, color: 'text-green-600' },
                { label: 'Occupancy Rate', value: `${summary.occupancy_rate}%`, color: 'text-primary-600' },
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
