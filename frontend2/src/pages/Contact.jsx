import { useState } from 'react'

const FAQS = [
  { q: 'What data does DARCRAYS use?', a: '60+ behavioral features from bank transaction history — salary credits, EMI patterns, UPI flows, utility payments, savings rate. No traditional credit bureau data required.' },
  { q: 'What happens with missing data?', a: 'Missing features are imputed using Gaussian Mixture Models — the system scores users based on their behavioral cluster, not gaps in their data.' },
  { q: 'Can I score multiple users at once?', a: 'Yes. The batch endpoint supports up to 500 users per JSON call, or 1000 rows via CSV upload at /api/v1/batch/predict-csv.' },
  { q: 'How do I get User IDs?', a: 'After running the notebook, test.csv in backend/data/ contains all 10k test user CUST_IDs. You can also browse them at /users.' },
]

export default function Contact() {
  const [openFaq, setOpenFaq] = useState(null)
  const [form, setForm]       = useState({ name: '', email: '', message: '' })
  const [sent, setSent]       = useState(false)

  const submit = () => {
    if (!form.name || !form.email || !form.message) return
    setSent(true)
    setForm({ name: '', email: '', message: '' })
    setTimeout(() => setSent(false), 4000)
  }

  return (
    <div className="text-white overflow-hidden max-w-5xl mx-auto px-6">
      <section className="py-20 text-center">
        <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-xs font-mono tracking-widest mb-8">
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
          GET IN TOUCH
        </div>
        <h1 className="text-5xl font-black mb-4" style={{ fontFamily: 'Syne,sans-serif' }}>
          Let's{' '}
          <span className="bg-gradient-to-r from-emerald-400 to-cyan-400 bg-clip-text text-transparent">
            Connect
          </span>
        </h1>
        <p className="text-gray-400 text-lg font-mono">
          Questions about the API, model, or integration? We're here.
        </p>
      </section>

      {/* Contact cards */}
      <section className="grid sm:grid-cols-2 md:grid-cols-4 gap-4 mb-16">
        {[
          { icon: '✉', label: 'Email',    value: 'support@darcrays.com', sub: '24h response',     color: '#3b82f6', href: 'mailto:support@darcrays.com' },
          { icon: '◎', label: 'Phone',    value: '+91 98765 43210',      sub: 'Mon–Fri 10AM–6PM', color: '#10b981' },
          { icon: '⬡', label: 'Location', value: 'India',               sub: 'Remote-first',      color: '#8b5cf6' },
          { icon: '◈', label: 'API Docs', value: 'localhost:8000/docs',  sub: 'FastAPI Swagger',  color: '#f59e0b', href: 'http://localhost:8000/docs' },
        ].map(c => (
          <a key={c.label} href={c.href} target={c.href?.startsWith('http') ? '_blank' : undefined} rel="noreferrer"
            className="block bg-gray-900 border border-gray-800 rounded-2xl p-5 hover:border-gray-700 transition group relative overflow-hidden"
            style={{ cursor: c.href ? 'pointer' : 'default' }}>
            <div className="absolute top-0 left-0 right-0 h-px"
              style={{ background: `linear-gradient(90deg,transparent,${c.color}55,transparent)` }} />
            <div className="text-lg w-9 h-9 rounded-xl flex items-center justify-center mb-4 group-hover:scale-110 transition"
              style={{ backgroundColor: c.color + '15', border: `1px solid ${c.color}30`, color: c.color }}>
              {c.icon}
            </div>
            <div className="text-xs font-mono text-gray-500 tracking-widest uppercase mb-1">{c.label}</div>
            <div className="text-sm font-bold text-white break-all">{c.value}</div>
            <div className="text-xs text-gray-600 mt-1 font-mono">{c.sub}</div>
          </a>
        ))}
      </section>

      {/* Form + FAQ */}
      <section className="grid md:grid-cols-2 gap-10 pb-20">
        <div>
          <div className="text-xs font-mono tracking-widest text-gray-500 uppercase mb-6">Send a Message</div>
          {sent ? (
            <div className="flex flex-col items-center justify-center h-64 bg-emerald-950/30 border border-emerald-800/40 rounded-2xl gap-3">
              <div className="text-3xl text-emerald-400">✦</div>
              <p className="font-bold text-emerald-400 font-mono">Message Sent!</p>
              <p className="text-gray-500 text-sm font-mono">We'll get back to you within 24 hours.</p>
            </div>
          ) : (
            <div className="space-y-4">
              {[
                ['NAME', 'name', 'Your name', 'text'],
                ['EMAIL', 'email', 'you@example.com', 'email'],
              ].map(([label, key, placeholder, type]) => (
                <div key={key}>
                  <div className="text-xs font-mono text-gray-600 mb-1.5 tracking-wide">{label}</div>
                  <input value={form[key]} onChange={e => setForm({ ...form, [key]: e.target.value })}
                    placeholder={placeholder} type={type}
                    className="w-full bg-gray-900 border border-gray-800 rounded-xl px-4 py-3 text-sm text-white placeholder-gray-600 outline-none focus:border-emerald-500/50 transition font-mono" />
                </div>
              ))}
              <div>
                <div className="text-xs font-mono text-gray-600 mb-1.5 tracking-wide">MESSAGE</div>
                <textarea value={form.message} onChange={e => setForm({ ...form, message: e.target.value })}
                  rows={5} placeholder="Tell us what you're building or what you need help with…"
                  className="w-full bg-gray-900 border border-gray-800 rounded-xl px-4 py-3 text-sm text-white placeholder-gray-600 outline-none focus:border-emerald-500/50 transition resize-none font-mono" />
              </div>
              <button onClick={submit}
                className="w-full py-3 rounded-xl font-bold text-sm tracking-wider text-black transition hover:scale-[1.02]"
                style={{ background: 'linear-gradient(135deg,#10b981,#06b6d4)', boxShadow: '0 0 24px rgba(16,185,129,0.25)' }}>
                Send Message →
              </button>
            </div>
          )}
        </div>

        <div>
          <div className="text-xs font-mono tracking-widest text-gray-500 uppercase mb-6">Frequently Asked</div>
          <div className="space-y-3">
            {FAQS.map((faq, i) => (
              <div key={i} className="bg-gray-900 border border-gray-800 rounded-2xl overflow-hidden hover:border-gray-700 transition">
                <button className="w-full text-left px-5 py-4 flex items-center justify-between gap-4"
                  onClick={() => setOpenFaq(openFaq === i ? null : i)}>
                  <span className="text-sm font-semibold text-white leading-snug" style={{ fontFamily: 'Syne,sans-serif' }}>
                    {faq.q}
                  </span>
                  <span className="text-gray-500 text-lg shrink-0 transition-transform duration-300"
                    style={{ transform: openFaq === i ? 'rotate(45deg)' : 'none' }}>+</span>
                </button>
                <div className="overflow-hidden transition-all duration-300" style={{ maxHeight: openFaq === i ? 200 : 0 }}>
                  <div className="px-5 pb-4 text-sm text-gray-400 leading-relaxed border-t border-gray-800 pt-3 font-mono">
                    {faq.a}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  )
}