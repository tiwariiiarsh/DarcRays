import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import axios from 'axios'

const API = 'http://localhost:8000/api/v1'
const BAND_C = { A:'#10b981', B:'#3b82f6', C:'#f59e0b', D:'#ef4444' }
const BAND_L = { A:'Excellent', B:'Good', C:'Fair', D:'Poor' }
const BUCKETS = ['', 'Very Low', 'Low', 'Medium', 'High', 'Very High']
const BKT_C   = { 'Very Low':'#10b981', Low:'#3b82f6', Medium:'#f59e0b', High:'#ef4444', 'Very High':'#8b5cf6' }

export default function Users() {
  const navigate  = useNavigate()
  const [data,    setData]    = useState(null)
  const [page,    setPage]    = useState(1)
  const [band,    setBand]    = useState('')
  const [search,  setSearch]  = useState('')
  const [loading, setLoading] = useState(true)
  const PAGE = 50

  const load = async (p=page, b=band) => {
    setLoading(true)
    try {
      const params = { page:p, limit:PAGE, sort_by:'CREDIT_SCORE', sort_dir:'desc' }
      if (b) params.risk_band = b
      const r = await axios.get(`${API}/users/`, { params })
      setData(r.data)
    } catch {}
    setLoading(false)
  }

  useEffect(() => { load() }, [])

  const changePage = p => { setPage(p); load(p, band) }
  const changeBand = b => { setBand(b); setPage(1); load(1, b) }

  const handleSearch = async () => {
    if (!search.trim()) { load(); return }
    setLoading(true)
    try {
      const r = await axios.get(`${API}/users/search?q=${encodeURIComponent(search.trim())}`)
      setData({ ...r.data, page:1, pages:1 })
    } catch {}
    setLoading(false)
  }

  const rows = data?.results || []

  return (
    <div className="max-w-7xl mx-auto px-6 py-10 text-white">
      <div className="mb-1 text-xs text-gray-500 font-mono tracking-widest uppercase">Users</div>
      <h1 className="text-4xl font-black mb-1 text-white" style={{ fontFamily:'Syne,sans-serif' }}>All Scored Users</h1>
      <p className="text-gray-500 text-sm font-mono mb-8">
        {data ? `${data.total?.toLocaleString()} users · Page ${data.page} of ${data.pages}` : 'Loading…'}
      </p>

      {/* Filters */}
      <div className="flex flex-wrap gap-3 mb-6 items-center">
        <div className="flex gap-2">
          <input value={search} onChange={e=>setSearch(e.target.value)} onKeyDown={e=>e.key==='Enter'&&handleSearch()}
            placeholder="Search CUST_ID…"
            className="bg-gray-900 border border-gray-800 rounded-lg px-4 py-2 text-sm text-white font-mono outline-none focus:border-blue-500/50 transition w-56"/>
          <button onClick={handleSearch}
            className="px-4 py-2 bg-blue-600/20 border border-blue-600/40 rounded-lg text-blue-400 text-xs font-mono hover:bg-blue-600/30 transition">
            Search
          </button>
        </div>
        <div className="flex gap-2 flex-wrap">
          {['','A','B','C','D'].map(b=>(
            <button key={b} onClick={()=>changeBand(b)}
              className="px-3 py-1.5 rounded-lg text-xs font-mono transition"
              style={{ background:band===b?`${BAND_C[b]||'rgba(59,130,246,1)'}22`:'rgba(255,255,255,0.03)', border:`1px solid ${band===b?(BAND_C[b]||'rgba(59,130,246,0.4)'):'rgba(255,255,255,0.08)'}`, color:band===b?(BAND_C[b]||'#3b82f6'):'#6b7280' }}>
              {b || 'All Bands'}
            </button>
          ))}
        </div>
      </div>

      {/* Table */}
      <div className="bg-gray-900 border border-gray-800 rounded-2xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs font-mono border-collapse">
            <thead>
              <tr className="bg-gray-950 border-b-2 border-gray-800">
                {['#','Customer ID','Credit Score','P(Default)','Risk Band','Loan Decision'].map(h=>(
                  <th key={h} className="py-3 px-4 text-left text-gray-500 uppercase tracking-widest text-[10px]">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={6} className="py-16 text-center text-gray-600">⟳ Loading…</td></tr>
              ) : rows.length === 0 ? (
                <tr><td colSpan={6} className="py-16 text-center text-gray-600">No users found</td></tr>
              ) : rows.map((r,i)=>{
                const sc   = r.credit_score
                const sc_c = sc>=750?'#10b981':sc>=650?'#3b82f6':sc>=550?'#f59e0b':'#ef4444'
                return (
                  <tr key={i} className="border-b border-gray-800/50 hover:bg-blue-500/5 transition-colors cursor-pointer"
                    onClick={()=>navigate(`/predict?id=${r.cust_id}`)}>
                    <td className="py-3 px-4 text-gray-600">{(page-1)*PAGE+i+1}</td>
                    <td className="py-3 px-4 text-blue-400">{r.cust_id}</td>
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-2">
                        <div className="h-1 w-20 bg-gray-800 rounded-full overflow-hidden">
                          <div className="h-full rounded-full" style={{ width:`${((sc-300)/600)*100}%`, background:sc_c }}/>
                        </div>
                        <span className="font-black text-base" style={{ color:sc_c, fontFamily:'Syne,sans-serif' }}>{sc}</span>
                      </div>
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-2">
                        <div className="w-12 h-1.5 bg-gray-800 rounded-full overflow-hidden">
                          <div className="h-full" style={{ width:`${r.default_proba*100}%`, background:r.default_proba>0.5?'#ef4444':r.default_proba>0.3?'#f59e0b':'#10b981' }}/>
                        </div>
                        <span style={{ color:r.default_proba>0.5?'#ef4444':'#e2e8f0' }}>{(r.default_proba*100).toFixed(1)}%</span>
                      </div>
                    </td>
                    <td className="py-3 px-4">
                      <span className="px-2 py-1 rounded-md text-[10px]" style={{ background:`${BAND_C[r.risk_band]}22`, color:BAND_C[r.risk_band], border:`1px solid ${BAND_C[r.risk_band]}44` }}>
                        {r.risk_band} — {BAND_L[r.risk_band]}
                      </span>
                    </td>
                    <td className="py-3 px-4">
                      <span className={`text-[10px] ${r.loan_decision==='REJECT'?'text-red-400':r.loan_decision==='AUTO_APPROVE'?'text-green-400':'text-amber-400'}`}>
                        {r.loan_decision}
                      </span>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        {data && data.pages > 1 && (
          <div className="flex justify-center items-center gap-2 p-4 border-t border-gray-800">
            <button onClick={()=>changePage(1)} disabled={page===1} className="px-2 py-1 rounded text-xs font-mono text-gray-500 hover:text-white disabled:opacity-30">«</button>
            <button onClick={()=>changePage(page-1)} disabled={page===1} className="px-2 py-1 rounded text-xs font-mono text-gray-500 hover:text-white disabled:opacity-30">‹</button>
            {Array.from({length:Math.min(7,data.pages)},(_,i)=>{
              const p = Math.max(1,Math.min(data.pages-6,page-3))+i
              return p<=data.pages ? (
                <button key={p} onClick={()=>changePage(p)}
                  className="px-3 py-1 rounded text-xs font-mono transition"
                  style={{ background:p===page?'rgba(59,130,246,0.2)':'transparent', border:`1px solid ${p===page?'rgba(59,130,246,0.4)':'rgba(255,255,255,0.08)'}`, color:p===page?'#3b82f6':'#6b7280' }}>
                  {p}
                </button>
              ) : null
            })}
            <button onClick={()=>changePage(page+1)} disabled={page===data.pages} className="px-2 py-1 rounded text-xs font-mono text-gray-500 hover:text-white disabled:opacity-30">›</button>
            <button onClick={()=>changePage(data.pages)} disabled={page===data.pages} className="px-2 py-1 rounded text-xs font-mono text-gray-500 hover:text-white disabled:opacity-30">»</button>
            <span className="text-xs text-gray-600 font-mono ml-2">{data.total?.toLocaleString()} total</span>
          </div>
        )}
      </div>
    </div>
  )
}