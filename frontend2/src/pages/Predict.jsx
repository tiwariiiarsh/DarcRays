import { useState } from 'react'
import axios from 'axios'
import {
  RadarChart, Radar, PolarGrid, PolarAngleAxis, PolarRadiusAxis,
  Tooltip, ResponsiveContainer,
} from 'recharts'

const API = 'http://localhost:8000/api/v1'

const BAND_CFG = {
  A: { color: '#00ffb3', glow: 'rgba(0,255,179,0.15)',  label: 'Excellent' },
  B: { color: '#4da6ff', glow: 'rgba(77,166,255,0.15)', label: 'Good'      },
  C: { color: '#ffb347', glow: 'rgba(255,179,71,0.15)', label: 'Fair'      },
  D: { color: '#ff5555', glow: 'rgba(255,85,85,0.15)',  label: 'Poor'      },
  E: { color: '#ff3333', glow: 'rgba(255,51,51,0.15)',  label: 'Very Poor' },
}
const DEFAULT_CFG = { color: '#4da6ff', glow: 'rgba(77,166,255,0.15)', label: 'Unknown' }
const DEFAULT_DEC = { icon: '◈', label: '—', bg: 'transparent', border: '#4da6ff', text: '#4da6ff' }

const DEC_CFG = {
  AUTO_APPROVE:        { icon: '✦', label: 'Auto Approved',        bg: 'rgba(0,255,179,0.05)',  border: '#00ffb3', text: '#00ffb3' },
  APPROVE_LOWER_LIMIT: { icon: '◈', label: 'Approved · Low Limit', bg: 'rgba(77,166,255,0.05)', border: '#4da6ff', text: '#4da6ff' },
  MANUAL_REVIEW:       { icon: '◉', label: 'Manual Review',        bg: 'rgba(255,179,71,0.05)', border: '#ffb347', text: '#ffb347' },
  REJECT:              { icon: '✕', label: 'Rejected',             bg: 'rgba(255,85,85,0.05)',  border: '#ff5555', text: '#ff5555' },
}

// ── Fonts + Global styles ─────────────────────────────────────────────────────
const FontLink = () => (
  <style>{`
    @import url('https://fonts.googleapis.com/css2?family=Outfit:wght@300;400;500;600;700;900&display=swap');
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body { background: #080808; }

    .fade-in { animation: fadeUp 0.45s ease forwards; opacity: 0; }
    @keyframes fadeUp {
      from { opacity: 0; transform: translateY(10px); }
      to   { opacity: 1; transform: translateY(0); }
    }
    .s1 { animation-delay: 0.04s; }
    .s2 { animation-delay: 0.10s; }
    .s3 { animation-delay: 0.17s; }
    .s4 { animation-delay: 0.24s; }
    .s5 { animation-delay: 0.31s; }

    @keyframes spin { to { transform: rotate(360deg) } }

    .factor-row {
      display: flex; align-items: center; gap: 12px;
      padding: 9px 6px 9px 0;
      border-bottom: 1px solid rgba(255,255,255,0.05);
      transition: background 0.15s, padding-left 0.15s;
      border-radius: 8px;
    }
    .factor-row:last-child { border-bottom: none; }
    .factor-row:hover { background: rgba(255,255,255,0.025); padding-left: 8px; }

    .inp::placeholder { color: rgba(255,255,255,0.22); }
    .inp:focus { outline: none; }

    .dim-track {
      height: 3px; background: rgba(255,255,255,0.08);
      border-radius: 3px; overflow: hidden; margin-top: 5px;
    }
    .dim-fill {
      height: 100%; border-radius: 3px;
      transition: width 0.9s cubic-bezier(0.16,1,0.3,1);
    }

    ::-webkit-scrollbar { width: 4px; }
    ::-webkit-scrollbar-thumb { background: rgba(255,255,255,0.1); border-radius: 2px; }
  `}</style>
)

// ── Radar Tooltip ─────────────────────────────────────────────────────────────
const Tip = ({ active, payload, label }) => {
  if (!active || !payload?.length) return null
  return (
    <div style={{
      background: '#111', border: '1px solid rgba(255,255,255,0.12)', borderRadius: 10,
      padding: '10px 14px', fontSize: 11, fontFamily: "'JetBrains Mono',monospace",
      boxShadow: '0 12px 40px rgba(0,0,0,0.8)',
    }}>
      <div style={{ color: 'rgba(255,255,255,0.35)', marginBottom: 4, fontSize: 10, letterSpacing: '0.1em' }}>{label}</div>
      {payload.map((p, i) => (
        <div key={i} style={{ color: p.color || '#fff', fontWeight: 700 }}>
          {typeof p.value === 'number' ? p.value : p.value}
        </div>
      ))}
    </div>
  )
}

// ── Score Arc ─────────────────────────────────────────────────────────────────
function ScoreArc({ score, band }) {
  const cfg = BAND_CFG[band] || DEFAULT_CFG
  const pct = Math.max(0, Math.min(100, ((score - 300) / 600) * 100))
  const R = 84, cx = 120, cy = 110
  const toXY = a => [cx + R * Math.cos(a), cy + R * Math.sin(a)]
  const sa = Math.PI * 0.75, span = Math.PI * 1.5
  const [sx, sy]   = toXY(sa)
  const [tex, tey] = toXY(sa + span)
  const ae         = sa + (span * pct / 100)
  const [ex, ey]   = toXY(ae)
  const large      = pct > 50 ? 1 : 0

  return (
    <div style={{ textAlign: 'center', position: 'relative' }}>
      <svg width={240} height={180} viewBox="0 0 240 180" style={{ overflow: 'visible' }}>
        <defs>
          <linearGradient id={`sg-${band}`} x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%"   stopColor={cfg.color} stopOpacity="0.2" />
            <stop offset="100%" stopColor={cfg.color} stopOpacity="1" />
          </linearGradient>
        </defs>
        <path d={`M ${sx} ${sy} A ${R} ${R} 0 1 1 ${tex} ${tey}`}
          fill="none" stroke="rgba(255,255,255,0.07)" strokeWidth="7" strokeLinecap="round" />
        {pct > 1 && (
          <path d={`M ${sx} ${sy} A ${R} ${R} 0 ${large} 1 ${ex} ${ey}`}
            fill="none" stroke={`url(#sg-${band})`} strokeWidth="7" strokeLinecap="round" />
        )}
        {pct > 2 && (
          <circle cx={ex} cy={ey} r="5.5" fill={cfg.color}
            style={{ filter: `drop-shadow(0 0 7px ${cfg.color})` }} />
        )}
        <text x="22"  y="168" fill="rgba(255,255,255,0.2)" fontSize="10" fontFamily="'JetBrains Mono',monospace">300</text>
        <text x="192" y="168" fill="rgba(255,255,255,0.2)" fontSize="10" fontFamily="'JetBrains Mono',monospace">900</text>
      </svg>

      <div style={{
        position: 'absolute', top: '36%', left: '50%',
        transform: 'translate(-50%, -50%)', textAlign: 'center', lineHeight: 1,
      }}>
        <div style={{
          fontSize: '3.4rem', fontWeight: 800, letterSpacing: '-3px',
          fontFamily: "'Syne',sans-serif", color: '#fff',
          textShadow: `0 0 50px ${cfg.color}55`,
        }}>
          {score}
        </div>
        <div style={{
          fontSize: '0.58rem', letterSpacing: '0.38em', marginTop: 7,
          color: cfg.color, fontFamily: "'JetBrains Mono',monospace", fontWeight: 700,
        }}>
          {cfg.label.toUpperCase()}
        </div>
      </div>
    </div>
  )
}

// ── Factor Row ────────────────────────────────────────────────────────────────
function FactorRow({ label, shapValue, barPct, color, icon }) {
  const pct = Math.min(100, Math.max(0, Math.round(barPct * 100)))
  return (
    <div className="factor-row">
      <div style={{
        width: 26, height: 26, borderRadius: 7, flexShrink: 0,
        background: `${color}12`, border: `1px solid ${color}30`,
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        fontSize: 12, color, fontWeight: 700,
      }}>{icon}</div>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{
          fontSize: 12, color: 'rgba(255,255,255,0.8)',
          fontFamily: "'JetBrains Mono',monospace", fontWeight: 500,
          overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
        }}>{label}</div>
        <div className="dim-track">
          <div className="dim-fill" style={{ width: `${pct}%`, background: color }} />
        </div>
      </div>
      {shapValue != null && (
        <div style={{
          fontSize: 11, fontFamily: "'JetBrains Mono',monospace",
          fontWeight: 700, color, flexShrink: 0,
        }}>
          {shapValue > 0 ? '+' : ''}{shapValue.toFixed(3)}
        </div>
      )}
    </div>
  )
}

// ── Dim Bar ───────────────────────────────────────────────────────────────────
function DimBar({ label, value, color }) {
  const pct = Math.min(100, Math.max(0, value))
  const c = color || (pct >= 75 ? '#00ffb3' : pct >= 50 ? '#4da6ff' : pct >= 30 ? '#ffb347' : '#ff5555')
  return (
    <div style={{ marginBottom: 11 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
        <span style={{
          fontSize: 11, fontFamily: "'JetBrains Mono',monospace",
          color: 'rgba(255,255,255,0.6)', letterSpacing: '0.03em',
        }}>{label.replace(/_/g, ' ')}</span>
        <span style={{
          fontSize: 11, fontFamily: "'JetBrains Mono',monospace",
          fontWeight: 700, color: c,
        }}>{Math.round(pct)}</span>
      </div>
      <div className="dim-track">
        <div className="dim-fill" style={{ width: `${pct}%`, background: c }} />
      </div>
    </div>
  )
}

// ── Card ──────────────────────────────────────────────────────────────────────
const Card = ({ children, accent, style = {}, className = '' }) => (
  <div className={className} style={{
    background: 'rgba(255,255,255,0.028)',
    border: `1px solid ${accent ? accent + '25' : 'rgba(255,255,255,0.08)'}`,
    borderRadius: 18, padding: 24,
    backdropFilter: 'blur(20px)',
    position: 'relative', overflow: 'hidden',
    ...style,
  }}>
    {accent && (
      <div style={{
        position: 'absolute', top: 0, left: 0, right: 0, height: 1,
        background: `linear-gradient(90deg, transparent, ${accent}88, transparent)`,
      }} />
    )}
    {children}
  </div>
)

// ── Section Label ─────────────────────────────────────────────────────────────
const SLabel = ({ children, style = {} }) => (
  <div style={{
    fontSize: 10, fontFamily: "'JetBrains Mono',monospace",
    letterSpacing: '0.28em', color: 'rgba(255,255,255,0.32)',
    textTransform: 'uppercase', marginBottom: 14, fontWeight: 500,
    ...style,
  }}>{children}</div>
)

// ── SHAP Callout ──────────────────────────────────────────────────────────────
const ShapCallout = ({ label, shap, color }) => (
  <div style={{
    marginTop: 14, padding: '11px 14px',
    background: `${color}06`, border: `1px solid ${color}18`,
    borderRadius: 10,
  }}>
    <div style={{
      fontSize: 9, color: 'rgba(255,255,255,0.28)',
      letterSpacing: '0.22em', marginBottom: 4, textTransform: 'uppercase',
      fontFamily: "'JetBrains Mono',monospace",
    }}>Top Driver · SHAP</div>
    <div style={{
      fontSize: 13, color, fontWeight: 700,
      fontFamily: "'JetBrains Mono',monospace",
    }}>{label}</div>
    {shap != null && (
      <div style={{
        fontSize: 11, color: `${color}99`, marginTop: 2,
        fontFamily: "'JetBrains Mono',monospace",
      }}>
        value: {shap > 0 ? '+' : ''}{shap.toFixed(4)}
      </div>
    )}
  </div>
)

// ── Main ──────────────────────────────────────────────────────────────────────
export default function Predict() {
  const [userId,  setUserId]  = useState('')
  const [result,  setResult]  = useState(null)
  const [loading, setLoading] = useState(false)
  const [error,   setError]   = useState(null)
  const [focused, setFocused] = useState(false)

  const band   = result?.risk_band ?? null
  const cfg    = BAND_CFG[band]                    ?? DEFAULT_CFG
  const decCfg = DEC_CFG[result?.loan_decision]    ?? DEFAULT_DEC

  const normalizeId = id => id.trim().toUpperCase()

  const fetchUser = async () => {
    const cleanId = normalizeId(userId)
    if (!cleanId) return
    setLoading(true); setError(null); setResult(null)
    try {
      const res = await axios.get(`${API}/predict/user/${encodeURIComponent(cleanId)}`)
      setResult(res.data)
    } catch (err) {
      const msg = err?.response?.data?.detail
      const st  = err?.response?.status
      if (st === 404)      setError(msg || `User '${cleanId}' not found.`)
      else if (st === 503) setError('Models still loading — please retry in a moment.')
      else                 setError(msg || 'Unexpected error — check backend logs.')
    } finally {
      setLoading(false)
    }
  }

  // ── Radar data ────────────────────────────────────────────────────────────
  const radarData = result
    ? Object.entries(result.dimension_scores || {}).map(([k, v]) => ({
        subject: k.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase()),
        value: v,
      }))
    : []

  // ── Strengths / Weaknesses from dimension_scores ──────────────────────────
  const dims        = result?.dimension_scores || {}
  const dimEntries  = Object.entries(dims)
  const strengths   = dimEntries
    .filter(([, v]) => v >= 60)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 4)
  const weaknesses  = dimEntries
    .filter(([, v]) => v < 60)
    .sort((a, b) => a[1] - b[1])
    .slice(0, 4)

  return (
    <div style={{
      minHeight: '100vh', background: '#080808', color: '#fff',
      fontFamily: "'JetBrains Mono',monospace",
    }}>
      <FontLink />

      {/* Ambient glow blob */}
      {result && (
        <div style={{
          position: 'fixed', top: '-12vh', left: '50%', transform: 'translateX(-50%)',
          width: '45vw', height: '30vh', borderRadius: '50%',
          background: `radial-gradient(ellipse, ${cfg.glow} 0%, transparent 70%)`,
          pointerEvents: 'none', zIndex: 0, transition: 'all 1.4s ease',
        }} />
      )}

      <div style={{ position: 'relative', zIndex: 1, maxWidth: 1080, margin: '0 auto', padding: '48px 24px' }}>

        {/* ── Header ── */}
        <div style={{ marginTop: 30, marginBottom: 24 }}>
  <div style={{
    fontSize: 9,
    letterSpacing: '0.45em',
    color: 'rgba(255,255,255,0.2)',
    marginBottom: 7,
  }}></div>

  <h1 style={{
    fontSize: 26,
    fontWeight: 800,
    fontFamily: "'Syne',sans-serif",
    color: '#fff',
    letterSpacing: '-0.5px',
    lineHeight: 1,
  }}>
    Score Engine
  </h1>
</div>

        {/* ── Search bar ── */}
        <div style={{
          display: 'flex', alignItems: 'center', gap: 12,
          background: 'rgba(255,255,255,0.04)',
          border: `1px solid ${focused ? cfg.color + '50' : 'rgba(255,255,255,0.1)'}`,
          borderRadius: 13, padding: '12px 18px', marginBottom: 26,
          transition: 'border-color 0.25s',
        }}>
          <span style={{ color: 'rgba(255,255,255,0.28)', fontSize: 15, flexShrink: 0 }}>#</span>
          <input
            className="inp"
            value={userId}
            onChange={e => setUserId(e.target.value)}
            onKeyDown={e => e.key === 'Enter' && fetchUser()}
            onFocus={() => setFocused(true)}
            onBlur={() => setFocused(false)}
            placeholder="Enter CUST_ID — e.g. CXAJI0Y6DP"
            style={{
              flex: 1, background: 'transparent', border: 'none', outline: 'none',
              color: '#fff', fontSize: 13, fontFamily: "'JetBrains Mono',monospace",
              letterSpacing: '0.05em',
            }}
          />
          <button
            onClick={fetchUser} disabled={loading}
            style={{
              padding: '9px 22px', borderRadius: 10,
              border: `1px solid ${cfg.color}50`, background: `${cfg.color}16`,
              color: cfg.color, fontSize: 11, fontFamily: "'JetBrains Mono',monospace",
              letterSpacing: '0.15em', fontWeight: 700,
              cursor: loading ? 'not-allowed' : 'pointer',
              opacity: loading ? 0.5 : 1, transition: 'all 0.2s', flexShrink: 0,
            }}
          >
            {loading ? 'SCORING…' : 'ANALYZE →'}
          </button>
        </div>

        {/* ── Error ── */}
        {error && (
          <div style={{
            background: 'rgba(255,85,85,0.07)', border: '1px solid rgba(255,85,85,0.22)',
            borderRadius: 11, padding: '12px 18px', color: '#ff7575',
            fontSize: 12, marginBottom: 24,
          }}>✕ {error}</div>
        )}

        {/* ── Loading ── */}
        {loading && (
          <div style={{
            display: 'flex', flexDirection: 'column',
            alignItems: 'center', justifyContent: 'center',
            padding: '90px 0', gap: 14,
          }}>
            <div style={{
              width: 34, height: 34,
              border: '2px solid rgba(77,166,255,0.1)',
              borderTop: '2px solid #4da6ff', borderRadius: '50%',
              animation: 'spin 0.7s linear infinite',
            }} />
            <p style={{ color: 'rgba(255,255,255,0.22)', fontSize: 10, letterSpacing: '0.35em' }}>
              RUNNING GMM + XGBOOST
            </p>
          </div>
        )}

        {/* ── Results ── */}
        {result && !loading && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>

            {/* Row 1: Score + Decision */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>

              {/* Score */}
              <Card accent={cfg.color} className="fade-in s1" style={{
                display: 'flex', flexDirection: 'column', alignItems: 'center',
                padding: '28px 24px',
              }}>
                <SLabel>Credit Score</SLabel>
                <ScoreArc score={result.credit_score} band={band} />

                <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginTop: 6 }}>
                  <span style={{
                    padding: '3px 12px', borderRadius: 20, fontSize: 11,
                    fontFamily: "'JetBrains Mono',monospace", fontWeight: 700,
                    letterSpacing: '0.07em',
                    background: `${cfg.color}18`, border: `1px solid ${cfg.color}40`,
                    color: cfg.color,
                  }}>Band {band}</span>
                  <span style={{ fontSize: 12, color: 'rgba(255,255,255,0.45)' }}>
                    {result.risk_band_label}
                  </span>
                </div>

                {/* Percentile */}
                <div style={{ width: '100%', marginTop: 18 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
                    <span style={{ fontSize: 9, color: 'rgba(255,255,255,0.3)', letterSpacing: '0.2em' }}>
                      SCORE PERCENTILE
                    </span>
                    <span style={{ fontSize: 12, fontWeight: 700, color: cfg.color }}>
                      {result.score_percentile}th
                    </span>
                  </div>
                  <div style={{ height: 4, background: 'rgba(255,255,255,0.07)', borderRadius: 4 }}>
                    <div style={{
                      height: '100%', width: `${result.score_percentile}%`,
                      background: `linear-gradient(90deg, ${cfg.color}55, ${cfg.color})`,
                      borderRadius: 4,
                    }} />
                  </div>
                </div>
              </Card>

              {/* Decision */}
              <Card accent={decCfg.border} className="fade-in s2" style={{
                background: decCfg.bg,
                display: 'flex', flexDirection: 'column', justifyContent: 'space-between',
              }}>
                <div>
                  <SLabel>Loan Decision</SLabel>
                  <div style={{
                    fontSize: 52, color: decCfg.text, lineHeight: 1, marginBottom: 10,
                    textShadow: `0 0 35px ${decCfg.border}44`,
                  }}>
                    {decCfg.icon}
                  </div>
                  <div style={{
                    fontSize: 21, fontWeight: 800, color: '#fff',
                    fontFamily: "'Syne',sans-serif", letterSpacing: '-0.5px',
                    lineHeight: 1.2, marginBottom: 8,
                  }}>{decCfg.label}</div>
                  <div style={{ fontSize: 12, color: 'rgba(255,255,255,0.42)', lineHeight: 1.65 }}>
                    {result.loan_decision_reason}
                  </div>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginTop: 20 }}>
                  {[
                    { lbl: 'Default Prob',  val: `${(result.default_probability * 100).toFixed(1)}%`, col: decCfg.border },
                    { lbl: 'Risk Bucket',   val: result.risk_bucket || '—',                           col: cfg.color     },
                  ].map(({ lbl, val, col }) => (
                    <div key={lbl} style={{
                      padding: '12px 14px', borderRadius: 11,
                      background: `${col}0a`, border: `1px solid ${col}20`,
                    }}>
                      <div style={{
                        fontSize: 9, color: 'rgba(255,255,255,0.3)',
                        letterSpacing: '0.2em', marginBottom: 4, textTransform: 'uppercase',
                      }}>{lbl}</div>
                      <div style={{
                        fontSize: 20, fontWeight: 800, color: '#fff',
                        fontFamily: "'Syne',sans-serif", letterSpacing: '-0.5px',
                      }}>{val}</div>
                    </div>
                  ))}
                </div>
              </Card>
            </div>

            {/* Row 2: Strengths + Weaknesses */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>

              {/* Strengths */}
              <Card accent="#00ffb3" className="fade-in s3">
                <div style={{ display: 'flex', alignItems: 'center', gap: 9, marginBottom: 16 }}>
                  <div style={{
                    width: 7, height: 7, borderRadius: '50%',
                    background: '#00ffb3', boxShadow: '0 0 8px #00ffb3',
                  }} />
                  <SLabel style={{ marginBottom: 0 }}>Top Strengths</SLabel>
                </div>

                {strengths.length > 0 ? (
                  strengths.map(([k, v]) => (
                    <FactorRow
                      key={k}
                      label={k.replace(/_/g, ' ')}
                      shapValue={null}
                      barPct={v / 100}
                      color="#00ffb3"
                      icon="↑"
                    />
                  ))
                ) : (
                  <div style={{ color: 'rgba(255,255,255,0.22)', fontSize: 12, padding: '12px 0' }}>
                    No strong indicators detected.
                  </div>
                )}

                {result.top_protect_driver && (
                  <ShapCallout
                    label={result.top_protect_driver}
                    shap={result.top_protect_driver_shap}
                    color="#00ffb3"
                  />
                )}
              </Card>

              {/* Weaknesses */}
              <Card accent="#ff5555" className="fade-in s4">
                <div style={{ display: 'flex', alignItems: 'center', gap: 9, marginBottom: 16 }}>
                  <div style={{
                    width: 7, height: 7, borderRadius: '50%',
                    background: '#ff5555', boxShadow: '0 0 8px #ff5555',
                  }} />
                  <SLabel style={{ marginBottom: 0 }}>Weak Areas</SLabel>
                </div>

                {weaknesses.length > 0 ? (
                  weaknesses.map(([k, v]) => (
                    <FactorRow
                      key={k}
                      label={k.replace(/_/g, ' ')}
                      shapValue={null}
                      barPct={(100 - v) / 100}
                      color="#ff5555"
                      icon="↓"
                    />
                  ))
                ) : (
                  <div style={{ color: 'rgba(255,255,255,0.22)', fontSize: 12, padding: '12px 0' }}>
                    No weak areas detected.
                  </div>
                )}

                {result.top_risk_driver && (
                  <ShapCallout
                    label={result.top_risk_driver}
                    shap={result.top_risk_driver_shap}
                    color="#ff5555"
                  />
                )}
              </Card>
            </div>

            {/* Row 3: Radar + Dimension bars */}
            <Card className="fade-in s5">
              <SLabel>Financial Dimensions</SLabel>
              <p style={{ fontSize: 12, color: 'rgba(255,255,255,0.35)', marginBottom: 22 }}>
                7-axis behavioural profile · scored 0–100
              </p>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 28, alignItems: 'center' }}>
                <ResponsiveContainer width="100%" height={210}>
                  <RadarChart data={radarData}>
                    <PolarGrid stroke="rgba(255,255,255,0.07)" />
                    <PolarAngleAxis
                      dataKey="subject"
                      tick={{ fill: 'rgba(255,255,255,0.55)', fontSize: 10, fontFamily: "'JetBrains Mono',monospace" }}
                    />
                    <PolarRadiusAxis angle={30} domain={[0, 100]} tick={false} />
                    <Radar
                      dataKey="value" stroke={cfg.color} fill={cfg.color}
                      fillOpacity={0.07} strokeWidth={1.5} dot={{ fill: cfg.color, r: 3 }}
                    />
                    <Tooltip content={<Tip />} />
                  </RadarChart>
                </ResponsiveContainer>

                <div>
                  {Object.entries(result.dimension_scores || {}).map(([k, v]) => (
                    <DimBar key={k} label={k} value={v} color={cfg.color} />
                  ))}
                </div>
              </div>
            </Card>

          </div>
        )}

        {/* ── Empty state ── */}
        {!result && !loading && !error && (
          <div style={{
            display: 'flex', flexDirection: 'column',
            alignItems: 'center', justifyContent: 'center',
            padding: '90px 0', gap: 14,
          }}>
            <div style={{
              width: 50, height: 50, borderRadius: 14,
              background: 'rgba(255,255,255,0.03)',
              border: '1px solid rgba(255,255,255,0.08)',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              fontSize: 20, color: 'rgba(255,255,255,0.12)',
            }}>◈</div>
            <p style={{ color: 'rgba(255,255,255,0.25)', fontSize: 11, letterSpacing: '0.3em' }}>
              ENTER A CUST_ID TO BEGIN
            </p>
            <p style={{ color: 'rgba(255,255,255,0.12)', fontSize: 11 }}>
              e.g. CXAJI0Y6DP · NEW_J12FL1JC
            </p>
          </div>
        )}

      </div>
    </div>
  )
}