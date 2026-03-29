import { useNavigate } from 'react-router-dom'
import { useState } from 'react'
import {
  Chart as ChartJS,
  CategoryScale, LinearScale, BarElement, ArcElement,
  PointElement, LineElement, Title, Tooltip, Legend,
} from 'chart.js'
import { Bar, Doughnut } from 'react-chartjs-2'

ChartJS.register(
  CategoryScale, LinearScale, BarElement, ArcElement,
  PointElement, LineElement, Title, Tooltip, Legend
)

/* ─── palette ─────────────────────────────────────────── */
const P = {
  blue:   '#3b82f6',
  cyan:   '#06b6d4',
  green:  '#10b981',
  amber:  '#f59e0b',
  red:    '#ef4444',
  purple: '#8b5cf6',
  pink:   '#ec4899',
  lime:   '#84cc16',
  orange: '#f97316',
  violet: '#a78bfa',
  teal:   '#34d399',
}
const RAINBOW = Object.values(P)

const BAND_C = { A: P.green, B: P.blue, C: P.amber, D: P.red }
const BAND_L = { A: 'Excellent', B: 'Good', C: 'Fair', D: 'Poor' }

/* ─── model metrics ───────────────────────────────────── */
const M = {
  roc_auc: 0.8259, val_auc: 0.937, accuracy: 0.78,
  precision_default: 0.63, recall_default: 0.58, f1_default: 0.61,
  precision_no: 0.83,      recall_no: 0.86,      f1_no: 0.85,
  support_default: 2912,   support_no: 7088,
  cm: { tp: 4632, fp: 1689, fn: 1128, tn: 12551 },
}

/* ─── chart data ──────────────────────────────────────── */
const TXN_LABELS = ['ENTMT','GROCERY','UTILS','TRAVEL','HEALTH','CLOTHING','EDUC','TAX','GAMBLING','HOUSING','FINES']
const TXN_COUNT  = [1310000,1290000,1275000,1190000,415000,405000,300000,185000,175000,160000,70000]
const TXN_SPEND  = [1.52,1.78,0.65,3.1,0.50,0.68,0.42,0.44,0.25,1.12,0.02]

const CHANNEL_LABELS = ['UPI','Debit Card','Net Banking','Credit Card','IMPS','NEFT']
const CHANNEL_VALUES = [45,15,15,15,5,5]
const CHANNEL_COLORS = [P.blue,P.green,P.cyan,P.purple,P.amber,P.pink]

const GAMBLE_LABELS = ['High Gambling','Low Gambling','No Gambling']
const GAMBLE_RATES  = [32,28,26]

const FEAT_LABELS = [
  'SPEND_TRAVEL','SPEND_GROCERIES','SAVINGS','SPEND_HEALTH','TOTAL_SPEND',
  'SPEND_EDUCATION','CAT_GAMBLING_ENC','INCOME','CAT_MORTGAGE','R_DEBT_SAVINGS',
  'DEBT','SPEND_ENTERTAINMENT','CAT_CREDIT_CARD','GMM_COMPONENT','R_DEBT_INCOME',
]
const FEAT_VALS = [
  0.0225,0.0228,0.0235,0.0238,0.0242,0.0245,0.0248,0.0252,0.0258,
  0.0262,0.0268,0.0288,0.0295,0.0415,0.0425,
]

const GMM_LABELS = ['C-0','C-1','C-2','C-3','C-4','C-5','C-6','C-7','C-8','C-9']
const GMM_USERS  = [7600,10100,13300,3800,5100,26000,4100,19300,6100,5400]

const TOP_RISKY = [
  { id:'USR_00421', score:387, prob:0.947, band:'D', bucket:'Very High Risk', decision:'REJECT' },
  { id:'USR_01823', score:412, prob:0.931, band:'D', bucket:'Very High Risk', decision:'REJECT' },
  { id:'USR_03910', score:428, prob:0.918, band:'D', bucket:'Very High Risk', decision:'REJECT' },
  { id:'USR_07245', score:445, prob:0.905, band:'D', bucket:'High Risk',      decision:'REJECT' },
  { id:'USR_09832', score:461, prob:0.889, band:'D', bucket:'High Risk',      decision:'REJECT' },
  { id:'USR_12047', score:478, prob:0.874, band:'D', bucket:'High Risk',      decision:'REJECT' },
  { id:'USR_15509', score:492, prob:0.861, band:'D', bucket:'High Risk',      decision:'REJECT' },
  { id:'USR_18234', score:508, prob:0.848, band:'C', bucket:'High Risk',      decision:'REVIEW' },
  { id:'USR_21678', score:519, prob:0.836, band:'C', bucket:'High Risk',      decision:'REVIEW' },
  { id:'USR_24901', score:531, prob:0.822, band:'C', bucket:'Medium Risk',    decision:'REVIEW' },
]

/* ─── chart.js shared base ────────────────────────────── */
const TOOLTIP_BASE = {
  backgroundColor: '#0f172a',
  borderColor: '#1e293b',
  borderWidth: 1,
  titleColor: '#94a3b8',
  bodyColor: '#e2e8f0',
  padding: 10,
  cornerRadius: 8,
  titleFont: { family: "'Manrope', sans-serif", size: 15, weight: '600' },
bodyFont:  { family: "'Manrope', sans-serif", size: 13, weight: '400' },
}

const AXIS_STYLE = {
  grid: { color: 'rgba(255,255,255,0.04)', drawBorder: false },
  ticks: { color: '#475569', font: { family: "'JetBrains Mono', monospace", size: 10 } },
  border: { display: false },
}

/* ─── reusable UI pieces ──────────────────────────────── */
function Card({ children, className = '' }) {
  return (
    <div
      className={className}
      style={{
        background: '#0d1526',
        border: '1px solid #1e293b',
        borderRadius: 16,
        overflow: 'hidden',
      }}
    >
      {children}
    </div>
  )
}

function CardHeader({ label, sub }) {
  return (
    <div style={{ padding: '16px 20px 12px', borderBottom: '1px solid #1e293b' }}>
      <p style={{ margin: 0, fontSize: 10, textTransform: 'uppercase', letterSpacing: '0.14em', color: '#64748b', fontFamily: "'JetBrains Mono', monospace" }}>
        {label}
      </p>
      {sub && (
        <p style={{ margin: '2px 0 0', fontSize: 10, color: '#f7f9fc', fontFamily: "'JetBrains Mono', monospace" }}>
          {sub}
        </p>
      )}
    </div>
  )
}

function KPI({ label, value, accent, badge, sub }) {
  return (
    <div
      style={{
        position: 'relative',
        overflow: 'hidden',
        borderRadius: 16,
        padding: 20,
        border: `1px solid ${accent}30`,
        background: '#080e1c',
        display: 'flex',
        flexDirection: 'column',
        gap: 6,
        transition: 'transform 0.15s',
        cursor: 'default',
      }}
      onMouseEnter={e => e.currentTarget.style.transform = 'scale(1.02)'}
      onMouseLeave={e => e.currentTarget.style.transform = 'scale(1)'}
    >
      {/* accent bar */}
      <div style={{ position:'absolute', inset:'0 0 auto', height: 2, background: `linear-gradient(90deg,${accent}ee,${accent}11)` }} />
      {/* glow blob */}
      <div style={{ position:'absolute', top:-28, left:-28, width:80, height:80, borderRadius:'50%', background: accent, opacity:0.07, filter:'blur(24px)', pointerEvents:'none' }} />

      {badge && (
        <span style={{ alignSelf:'flex-start', fontSize:9, fontFamily:"'JetBrains Mono',monospace", padding:'2px 8px', borderRadius:999, border:`1px solid ${accent}44`, background:`${accent}18`, color: accent }}>
          {badge}
        </span>
      )}
      <p style={{ margin:0, fontSize:10, textTransform:'uppercase', letterSpacing:'0.14em', color:'#64748b', fontFamily:"'JetBrains Mono',monospace" }}>{label}</p>
      <p style={{ margin:0, fontSize:30, fontWeight:900, lineHeight:1, color: accent, fontFamily:'Syne,sans-serif' }}>{value}</p>
      {sub && <p style={{ margin:0, fontSize:10, color:'#f7f9fc', fontFamily:"'JetBrains Mono',monospace" }}>{sub}</p>}
    </div>
  )
}

function SectionDivider({ num, title }) {
  return (
    <div style={{ display:'flex', alignItems:'center', gap:12, marginBottom:20 }}>
      <span style={{ fontSize:9, fontFamily:"'JetBrains Mono',monospace", color:'#475569', border:'1px solid #1e293b', borderRadius:4, padding:'2px 8px' }}>
        {num}
      </span>
      <span style={{ fontSize:12, fontWeight:700, textTransform:'uppercase', letterSpacing:'0.1em', color:'#94a3b8', fontFamily:'Syne,sans-serif' }}>
        {title}
      </span>
      <div style={{ flex:1, height:1, background:'#1e293b' }} />
    </div>
  )
}

/* ─── main ────────────────────────────────────────────── */
export default function Home() {
  const navigate = useNavigate()
  const [tab, setTab] = useState('count')

  /* ── chart.js datasets ── */
  const txnData = {
    labels: TXN_LABELS,
    datasets: [{
      label: tab === 'count' ? 'Transactions' : 'Spend (₹B)',
      data: tab === 'count' ? TXN_COUNT : TXN_SPEND,
      backgroundColor: RAINBOW.map(c => c + 'cc'),
      hoverBackgroundColor: RAINBOW,
      borderRadius: 4,
      borderSkipped: false,
    }],
  }
  const txnOpts = {
    responsive: true,
    maintainAspectRatio: false,
    animation: { duration: 500 },
    plugins: {
      legend: { display: false },
      tooltip: {
        ...TOOLTIP_BASE,
        callbacks: {
          label: ctx => tab === 'count'
            ? ` ${(ctx.raw / 1e6).toFixed(2)}M transactions`
            : ` ₹${ctx.raw}B total spend`,
        },
      },
    },
    scales: {
      x: { ...AXIS_STYLE },
      y: {
        ...AXIS_STYLE,
        ticks: {
          ...AXIS_STYLE.ticks,
          callback: v => tab === 'count' ? (v / 1e6).toFixed(1) + 'M' : '₹' + v + 'B',
        },
      },
    },
  }

  const channelData = {
    labels: CHANNEL_LABELS,
    datasets: [{
      data: CHANNEL_VALUES,
      backgroundColor: CHANNEL_COLORS.map(c => c + 'dd'),
      hoverBackgroundColor: CHANNEL_COLORS,
      borderColor: '#060c18',
      borderWidth: 2,
      hoverOffset: 8,
    }],
  }
  const channelOpts = {
    responsive: true,
    maintainAspectRatio: false,
    cutout: '60%',
    animation: { duration: 600 },
    plugins: {
      legend: {
        display: true,
        position: 'right',
        labels: {
          color: '#64748b',
          font: { family: "'JetBrains Mono', monospace", size: 10 },
          boxWidth: 10,
          boxHeight: 10,
          padding: 14,
        },
      },
      tooltip: {
        ...TOOLTIP_BASE,
        callbacks: { label: ctx => ` ${ctx.label}: ${ctx.raw}%` },
      },
    },
  }

  const gambleData = {
    labels: GAMBLE_LABELS,
    datasets: [{
      label: 'Default Rate',
      data: GAMBLE_RATES,
      backgroundColor: [P.red + 'cc', P.amber + 'cc', P.blue + 'cc'],
      hoverBackgroundColor: [P.red, P.amber, P.blue],
      borderRadius: 6,
      borderSkipped: false,
    }],
  }
  const gambleOpts = {
    responsive: true,
    maintainAspectRatio: false,
    animation: { duration: 500 },
    plugins: {
      legend: { display: false },
      tooltip: {
        ...TOOLTIP_BASE,
        callbacks: { label: ctx => ` Default Rate: ${ctx.raw}%` },
      },
    },
    scales: {
      x: { ...AXIS_STYLE },
      y: {
        ...AXIS_STYLE,
        min: 0, max: 40,
        ticks: {
          ...AXIS_STYLE.ticks,
          callback: v => v + '%',
        },
      },
    },
  }

  const featData = {
    labels: FEAT_LABELS,
    datasets: [{
      label: 'Importance',
      data: FEAT_VALS,
      backgroundColor: FEAT_VALS.map((_, i) => `hsla(${215 - i * 11}, 75%, 62%, 0.82)`),
      hoverBackgroundColor: FEAT_VALS.map((_, i) => `hsl(${215 - i * 11}, 75%, 68%)`),
      borderRadius: [0, 4, 4, 0],
      borderSkipped: false,
    }],
  }
  const featOpts = {
    indexAxis: 'y',
    responsive: true,
    maintainAspectRatio: false,
    animation: { duration: 600 },
    plugins: {
      legend: { display: false },
      tooltip: {
        ...TOOLTIP_BASE,
        callbacks: { label: ctx => ` Importance: ${ctx.raw.toFixed(4)}` },
      },
    },
    scales: {
      x: {
        ...AXIS_STYLE,
        ticks: {
          ...AXIS_STYLE.ticks,
          callback: v => v.toFixed(2),
        },
      },
      y: {
        ...AXIS_STYLE,
        ticks: {
          ...AXIS_STYLE.ticks,
          font: { family: "'JetBrains Mono', monospace", size: 9 },
        },
      },
    },
  }

  const gmmData = {
    labels: GMM_LABELS,
    datasets: [{
      label: 'Users',
      data: GMM_USERS,
      backgroundColor: RAINBOW.map(c => c + 'cc'),
      hoverBackgroundColor: RAINBOW,
      borderRadius: 4,
      borderSkipped: false,
    }],
  }
  const gmmOpts = {
    responsive: true,
    maintainAspectRatio: false,
    animation: { duration: 500 },
    plugins: {
      legend: { display: false },
      tooltip: {
        ...TOOLTIP_BASE,
        callbacks: { label: ctx => ` ${ctx.raw.toLocaleString()} users` },
      },
    },
    scales: {
      x: { ...AXIS_STYLE },
      y: {
        ...AXIS_STYLE,
        ticks: {
          ...AXIS_STYLE.ticks,
          callback: v => (v / 1000).toFixed(0) + 'k',
        },
      },
    },
  }

  /* ── per-class metric tiles ── */
  const perClass = [
    { label:'Precision · Default', value:`${(M.precision_default*100).toFixed(0)}%`, color:P.red },
    { label:'Recall · Default',    value:`${(M.recall_default*100).toFixed(0)}%`,    color:P.red },
    { label:'F1 · Default',        value:`${(M.f1_default*100).toFixed(0)}%`,        color:P.red },
    { label:'Precision · No Def',  value:`${(M.precision_no*100).toFixed(0)}%`,      color:P.green },
    { label:'Recall · No Default', value:`${(M.recall_no*100).toFixed(0)}%`,         color:P.green },
    { label:'F1 · No Default',     value:`${(M.f1_no*100).toFixed(0)}%`,             color:P.green },
  ]

  const cmCells = [
    { abbr:'TN', label:'True Negative',  value:M.cm.tn, color:P.green, sub:'Correct → No Default' },
    { abbr:'FP', label:'False Positive', value:M.cm.fp, color:P.amber, sub:'Wrongly flagged'       },
    { abbr:'FN', label:'False Negative', value:M.cm.fn, color:P.red,   sub:'Missed defaults'       },
    { abbr:'TP', label:'True Positive',  value:M.cm.tp, color:P.blue,  sub:'Correct → Default'     },
  ]

  /* ── inline styles for layout ── */
  const page = {
    minHeight: '100vh',
    background: '#060c18',
    color: '##f0f2f5',
    fontFamily: "'JetBrains Mono', monospace",
  }
  const wrap = {
    maxWidth: 1280,
    margin: '0 auto',
    padding: '40px 24px 60px',
  }
  const grid4 = {
    display: 'grid',
    gridTemplateColumns: 'repeat(4, 1fr)',
    gap: 16,
    marginBottom: 16,
  }
  const grid2 = {
    display: 'grid',
    gridTemplateColumns: 'repeat(2, 1fr)',
    gap: 16,
    marginBottom: 16,
  }

  return (
    <div style={page}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Outfit:wght@300;400;500;600;700;900&display=swap');
        * { box-sizing: border-box; }
        ::-webkit-scrollbar { width: 5px; background: #060c18; }
        ::-webkit-scrollbar-thumb { background: #1e293b; border-radius: 3px; }
        @media(max-width:900px){
          .grid4 { grid-template-columns: repeat(2,1fr) !important; }
          .grid2 { grid-template-columns: 1fr !important; }
          .grid32 { grid-template-columns: 1fr !important; }
        }
        @media(max-width:540px){
          .grid4 { grid-template-columns: 1fr 1fr !important; }
        }
      `}</style>

<div style={wrap}>

        {/* ══ HEADER ════════════════════════════════════════ */}
        {/* <div style={{ display:'flex', alignItems:'flex-end', justifyContent:'space-between', marginBottom:40, flexWrap:'wrap', gap:16 }}>
          <div>
            <div style={{ display:'flex', alignItems:'center', gap:8, marginBottom:8 }}>
              <span style={{ width:8, height:8, borderRadius:'50%', background:P.green, boxShadow:`0 0 8px ${P.green}`, display:'inline-block' }} />
              <span style={{ fontSize:10, color:'#475569', textTransform:'uppercase', letterSpacing:'0.15em' }}>Credit Risk Intelligence</span>
            </div>
            <h1 style={{ margin:0, fontSize:36, fontWeight:900, color:'#f1f5f9', fontFamily:'Syne,sans-serif', lineHeight:1.1 }}>
              Risk Dashboard
            </h1>
            <p style={{ margin:'6px 0 0', fontSize:11, color:'#475569' }}>
              XGBoost · GMM-augmented features · 10k test users · India payments data
            </p>
          </div>
          <button
            onClick={() => navigate('/predict')}
            style={{
              padding:'10px 22px', borderRadius:12, fontSize:12, fontWeight:700,
              color:'#000', border:'none', cursor:'pointer',
              background:`linear-gradient(135deg,${P.blue},${P.cyan})`,
              boxShadow:`0 0 24px ${P.blue}44`,
              transition:'transform 0.15s, opacity 0.15s',
              fontFamily:"'JetBrains Mono',monospace",
            }}
            onMouseEnter={e => { e.currentTarget.style.transform='scale(1.04)'; e.currentTarget.style.opacity='0.92' }}
            onMouseLeave={e => { e.currentTarget.style.transform='scale(1)';    e.currentTarget.style.opacity='1' }}
          >
            Open Score Engine →
          </button>
        </div> */}

        {/* ══ S1 — MODEL PERFORMANCE ════════════════════════ */}
        <div className='mt-15'>
          <SectionDivider num="01" title="Model Performance" />

          {/* primary KPIs */}
          <div className="grid4" style={grid4}>
            <KPI label="ROC-AUC · Test" value={`${(M.roc_auc*100).toFixed(2)}%`} accent={P.blue}  badge="PRIMARY" sub="10,000 held-out users" />
            <KPI label="Val AUC · OOF"  value={`${(M.val_auc*100).toFixed(1)}%`}  accent={P.cyan}  badge="BEST"    sub="Out-of-fold validation" />
            <KPI label="Overall Accuracy" value={`${(M.accuracy*100).toFixed(0)}%`} accent={P.green}              sub="Weighted across classes" />
            <KPI label="Default Recall"  value={`${(M.recall_default*100).toFixed(0)}%`} accent={P.amber} badge="RECALL" sub={`${M.cm.tp.toLocaleString()} / ${M.support_default.toLocaleString()} caught`} />
          </div>

          {/* per-class + confusion matrix */}
          <div className="grid32" style={{ display:'grid', gridTemplateColumns:'2fr 1fr', gap:16, marginTop:16 }}>

            {/* per-class tiles */}
            <div style={{ display:'grid', gridTemplateColumns:'repeat(3,1fr)', gap:12 }}>
              {perClass.map(c => (
                <Card key={c.label}>
                  <div style={{ padding:16 }}>
                    <p style={{ margin:'0 0 8px', fontSize:9, textTransform:'uppercase', letterSpacing:'0.13em', color:'#f0f2f5', lineHeight:1.4 }}>{c.label}</p>
                    <p style={{ margin:0, fontSize:26, fontWeight:900, color:c.color, fontFamily:'Syne,sans-serif' }}>{c.value}</p>
                  </div>
                </Card>
              ))}
            </div>

            {/* confusion matrix */}
            <Card>
              <CardHeader label="Confusion Matrix" sub="10k test set" />
              <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:10, padding:14 }}>
                {cmCells.map(c => (
                  <div key={c.abbr} style={{ borderRadius:12, padding:14, background:`${c.color}0e`, border:`1px solid ${c.color}33` }}>
                    <div style={{ display:'flex', justifyContent:'space-between', marginBottom:4 }}>
                      <span style={{ fontSize:9, color:`${c.color}bb`, fontWeight:700 }}>{c.abbr}</span>
                      <span style={{ fontSize:8, color:'#f7f9fc' }}>{c.label}</span>
                    </div>
                    <p style={{ margin:0, fontSize:22, fontWeight:900, color:c.color, fontFamily:'Syne,sans-serif' }}>
                      {c.value.toLocaleString()}
                    </p>
                    <p style={{ margin:'3px 0 0', fontSize:9, color:'#f7f9fc' }}>{c.sub}</p>
                  </div>
                ))}
              </div>
            </Card>
          </div>
        </div>

        {/* ══ S2 — TRANSACTION ANALYTICS ═══════════════════ */}
        <div style={{ marginBottom:28 }}>
          <SectionDivider num="02" title="Transaction Analytics" />

          {/* tab toggle */}
          <div style={{ display:'flex', gap:8, marginBottom:14 }}>
            {[['count','Transaction Count'],['spend','Total Spend (₹B)']].map(([k,l]) => (
              <button
                key={k}
                onClick={() => setTab(k)}
                style={{
                  padding:'5px 14px', borderRadius:8, fontSize:10,
                  fontFamily:"'JetBrains Mono',monospace", cursor:'pointer',
                  background:   tab===k ? P.blue : '#1e293b',
                  color:        tab===k ? '#fff' : '#64748b',
                  border:       tab===k ? `1px solid ${P.blue}` : '1px solid #f7f9fc',
                  transition: 'all 0.15s',
                }}
              >
                {l}
              </button>
            ))}
          </div>

          {/* bar chart */}
          <Card style={{ marginBottom:16 }}>
            <CardHeader
              label={tab === 'count' ? 'Transactions by Category' : 'Total Spend by Category'}
              sub="Mar 2024 – Feb 2025 · 11 categories"
            />
            <div style={{ padding:'16px 20px 20px', height:240 }}>
              <Bar data={txnData} options={txnOpts} />
            </div>
          </Card>

          {/* payment channel + default by gambling */}
          <div className="grid2" style={grid2}>
            <Card>
              <CardHeader label="Payment Channel Mix" sub="% share of all transactions" />
              <div style={{ padding:'16px 20px 20px', height:220 }}>
                <Doughnut data={channelData} options={channelOpts} />
              </div>
            </Card>
            <Card>
              <CardHeader label="Default Rate by Gambling Category" sub="Observed default rate %" />
              <div style={{ padding:'16px 20px 20px', height:220 }}>
                <Bar data={gambleData} options={gambleOpts} />
              </div>
            </Card>
          </div>
        </div>

        {/* ══ S3 — MODEL INSIGHTS ═══════════════════════════ */}
        <div style={{ marginBottom:28 }}>
          <SectionDivider num="03" title="Model Insights" />

          <div className="grid2" style={grid2}>
            <Card>
              <CardHeader label="Top 15 Feature Importances" sub="XGBoost gain-based · ascending" />
              <div style={{ padding:'16px 20px 20px', height:400 }}>
                <Bar data={featData} options={featOpts} />
              </div>
            </Card>

            <Card>
              <CardHeader label="GMM Cluster Distribution" sub="BIC-optimal n=10 · ~100k users" />
              <div style={{ padding:'16px 20px 12px', height:350 }}>
                <Bar data={gmmData} options={gmmOpts} />
              </div>
              {/* legend strip */}
              <div style={{ display:'flex', flexWrap:'wrap', gap:8, padding:'0 20px 16px' }}>
                {GMM_LABELS.map((l, i) => (
                  <span key={l} style={{ display:'flex', alignItems:'center', gap:5, fontSize:9, color:'#475569' }}>
                    <span style={{ width:8, height:8, borderRadius:2, background:RAINBOW[i % RAINBOW.length], display:'inline-block' }} />
                    {l}: {(GMM_USERS[i]/1000).toFixed(1)}k
                  </span>
                ))}
              </div>
            </Card>
          </div>
        </div>

        {/* ══ S4 — TOP RISKY USERS ══════════════════════════ */}
        <div style={{ marginBottom:32 }}>
          <SectionDivider num="04" title="Highest Risk Users" />

          <Card>
            <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between', padding:'16px 20px 12px', borderBottom:'1px solid #1e293b' }}>
              <div style={{ display:'flex', alignItems:'center', gap:8 }}>
                <span style={{ width:6, height:6, borderRadius:'50%', background:P.red, boxShadow:`0 0 6px ${P.red}`, display:'inline-block', animation:'pulse 2s infinite' }} />
                <p style={{ margin:0, fontSize:10, textTransform:'uppercase', letterSpacing:'0.14em', color:'#64748b' }}>
                  Top 10 · Highest Default Probability
                </p>
              </div>
              <button
                onClick={() => navigate('/users')}
                style={{ fontSize:10, color:P.blue, background:'none', border:'none', cursor:'pointer', fontFamily:"'JetBrains Mono',monospace" }}
                onMouseEnter={e => e.currentTarget.style.color='#93c5fd'}
                onMouseLeave={e => e.currentTarget.style.color=P.blue}
              >
                View All →
              </button>
            </div>

            <div style={{ overflowX:'auto' }}>
              <table style={{ width:'100%', borderCollapse:'collapse', fontSize:11, fontFamily:"'JetBrains Mono',monospace" }}>
                <thead>
                  <tr style={{ borderBottom:'1px solid #1e293b' }}>
                    {['#','Customer ID','Credit Score','P(Default)','Risk Band','Bucket','Decision'].map(h => (
                      <th key={h} style={{ padding:'10px 16px', textAlign:'left', fontSize:9, textTransform:'uppercase', letterSpacing:'0.13em', color:'#475569', fontWeight:500, whiteSpace:'nowrap' }}>
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {TOP_RISKY.map((u, i) => (
                    <tr
                      key={i}
                      style={{ borderBottom:'1px solid rgba(30,41,59,0.5)', transition:'background 0.1s', cursor:'default' }}
                      onMouseEnter={e => e.currentTarget.style.background='rgba(30,41,59,0.4)'}
                      onMouseLeave={e => e.currentTarget.style.background='transparent'}
                    >
                      <td style={{ padding:'11px 16px', color:'#f7f9fc' }}>#{i+1}</td>
                      <td style={{ padding:'11px 16px', color:P.blue }}>{u.id}</td>
                      <td style={{ padding:'11px 16px', fontWeight:900, fontSize:14, fontFamily:'Syne,sans-serif',
                        color: u.score < 450 ? P.red : u.score < 550 ? P.amber : P.green }}>
                        {u.score}
                      </td>
                      <td style={{ padding:'11px 16px', color:P.red }}>{(u.prob*100).toFixed(1)}%</td>
                      <td style={{ padding:'11px 16px' }}>
                        <span style={{ padding:'3px 8px', borderRadius:6, fontSize:9,
                          background:`${BAND_C[u.band]}20`, color:BAND_C[u.band], border:`1px solid ${BAND_C[u.band]}44` }}>
                          {u.band} — {BAND_L[u.band]}
                        </span>
                      </td>
                      <td style={{ padding:'11px 16px', color:P.purple, fontSize:10 }}>{u.bucket}</td>
                      <td style={{ padding:'11px 16px' }}>
                        <span style={{
                          padding:'3px 10px', borderRadius:999, fontSize:9, fontWeight:700,
                          background: u.decision==='REJECT' ? `${P.red}1e` : u.decision==='REVIEW' ? `${P.amber}1e` : `${P.green}1e`,
                          color:      u.decision==='REJECT' ? P.red        : u.decision==='REVIEW' ? P.amber        : P.green,
                          border:     `1px solid ${u.decision==='REJECT' ? P.red : u.decision==='REVIEW' ? P.amber : P.green}44`,
                        }}>
                          {u.decision}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </div>

        {/* ══ CTA ═══════════════════════════════════════════ */}
        <div style={{
          borderRadius:20, padding:'48px 40px', textAlign:'center', position:'relative', overflow:'hidden',
          background:'linear-gradient(135deg,rgba(59,130,246,0.08),rgba(6,182,212,0.05))',
          border:'1px solid rgba(59,130,246,0.2)',
        }}>
          <div style={{ position:'absolute', inset:0, background:`radial-gradient(ellipse at 50% 0%,${P.blue},transparent 70%)`, opacity:0.04, pointerEvents:'none' }} />
          <h2 style={{ margin:'0 0 8px', fontSize:24, fontWeight:900, color:'#f1f5f9', fontFamily:'Syne,sans-serif', position:'relative', zIndex:1 }}>
            Score any user instantly
          </h2>
          <p style={{ margin:'0 0 24px', fontSize:12, color:'#64748b', position:'relative', zIndex:1 }}>
            Enter a User ID → credit score · dimension breakdown · cluster analysis
          </p>
          <button
            onClick={() => navigate('/predict')}
            style={{
              position:'relative', zIndex:1, padding:'12px 32px', borderRadius:12,
              fontSize:13, fontWeight:700, color:'#000', border:'none', cursor:'pointer',
              background:`linear-gradient(135deg,${P.blue},${P.cyan})`,
              boxShadow:`0 0 30px ${P.blue}44`,
              fontFamily:"'JetBrains Mono',monospace",
              transition:'transform 0.15s',
            }}
            onMouseEnter={e => e.currentTarget.style.transform='scale(1.04)'}
            onMouseLeave={e => e.currentTarget.style.transform='scale(1)'}
          >
            Open Score Engine →
          </button>
        </div>

      </div>
    </div>
  )
}