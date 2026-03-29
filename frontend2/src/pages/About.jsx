export default function About() {
  const TIMELINE = [
    { phase:'01', title:'Raw Transactions', desc:'60+ behavioral features — UPI flows, EMI patterns, salary credits, category-level spend.', accent:'#3b82f6' },
    { phase:'02', title:'Feature Engineering', desc:'Pivot + aggregate → wide user matrix. Ratio features add domain signal. Saved to feat_train.csv.', accent:'#8b5cf6' },
    { phase:'03', title:'GMM Imputation', desc:'Gaussian Mixture Models fill 15–30% missing features using cluster-aware probabilistic inference.', accent:'#06b6d4' },
    { phase:'04', title:'XGBoost Scoring', desc:'Gradient boosted trees trained on 1 lakh labeled profiles → probability of default → 300–900 score.', accent:'#10b981' },
    { phase:'05', title:'Decision Engine', desc:'Risk bands A–D → AUTO_APPROVE / APPROVE_LOWER_LIMIT / MANUAL_REVIEW / REJECT.', accent:'#f59e0b' },
  ]
  return (
    <div className="text-white max-w-5xl mx-auto px-6">
      <section className="py-24 text-center">
        <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-purple-500/10 border border-purple-500/20 text-purple-400 text-xs font-mono tracking-widest mb-8">
          <span className="w-1.5 h-1.5 rounded-full bg-purple-400"/>ABOUT
        </div>
        <h1 className="text-5xl font-black mb-5" style={{fontFamily:'Syne,sans-serif'}}>
          Credit Scoring <span className="bg-gradient-to-r from-purple-400 to-cyan-400 bg-clip-text text-transparent">Reimagined</span>
        </h1>
        <p className="text-gray-400 text-lg max-w-2xl mx-auto font-mono">GMM imputation + XGBoost on 60+ transaction features. No bureau data required.</p>
      </section>
      <div className="grid sm:grid-cols-4 gap-4 mb-16">
        {[['60+','Feature Columns','#3b82f6'],['1L','Training Users','#10b981'],['10k','Test Users','#8b5cf6'],['300–900','Score Range','#f59e0b']].map(([v,l,c])=>(
          <div key={l} className="bg-gray-900 border border-gray-800 rounded-2xl p-5 text-center hover:border-gray-700 transition">
            <div className="text-3xl font-black mb-1" style={{color:c,fontFamily:'Syne,sans-serif'}}>{v}</div>
            <div className="text-xs font-mono text-gray-500 tracking-widest uppercase">{l}</div>
          </div>
        ))}
      </div>
      <div className="mb-16">
        <div className="text-center mb-10"><h2 className="text-3xl font-black text-white" style={{fontFamily:'Syne,sans-serif'}}>Pipeline</h2></div>
        <div className="space-y-4">
          {TIMELINE.map((s,i)=>(
            <div key={i} className="flex gap-5 group">
              <div className="w-12 h-12 rounded-xl flex items-center justify-center text-xs font-black shrink-0 group-hover:scale-110 transition"
                style={{backgroundColor:s.accent+'18',border:`1px solid ${s.accent}40`,color:s.accent}}>{s.phase}</div>
              <div className="flex-1 bg-gray-900 border border-gray-800 rounded-2xl p-5 group-hover:border-gray-700 transition">
                <h3 className="font-bold text-white mb-1" style={{fontFamily:'Syne,sans-serif'}}>{s.title}</h3>
                <p className="text-gray-400 text-sm font-mono">{s.desc}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}