import { useNavigate } from "react-router-dom";
import { useEffect, useRef, useState } from "react";

// Particle canvas background
function ParticleCanvas() {
  const ref = useRef(null);
  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas.getContext("2d");
    let raf;
    const resize = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    };
    resize();
    window.addEventListener("resize", resize);

    const pts = Array.from({ length: 55 }, () => ({
      x: Math.random() * window.innerWidth,
      y: Math.random() * window.innerHeight,
      r: Math.random() * 1.2 + 0.4,
      vx: (Math.random() - 0.5) * 0.25,
      vy: (Math.random() - 0.5) * 0.25,
      a: Math.random() * 0.35 + 0.08,
    }));

    const tick = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      pts.forEach((p) => {
        p.x += p.vx;
        p.y += p.vy;
        if (p.x < 0 || p.x > canvas.width) p.vx *= -1;
        if (p.y < 0 || p.y > canvas.height) p.vy *= -1;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(160,130,255,${p.a})`;
        ctx.fill();
      });
      for (let i = 0; i < pts.length; i++) {
        for (let j = i + 1; j < pts.length; j++) {
          const d = Math.hypot(pts[i].x - pts[j].x, pts[i].y - pts[j].y);
          if (d < 110) {
            ctx.beginPath();
            ctx.moveTo(pts[i].x, pts[i].y);
            ctx.lineTo(pts[j].x, pts[j].y);
            ctx.strokeStyle = `rgba(100,70,220,${0.06 * (1 - d / 110)})`;
            ctx.lineWidth = 0.5;
            ctx.stroke();
          }
        }
      }
      raf = requestAnimationFrame(tick);
    };
    tick();
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", resize);
    };
  }, []);
  return (
    <canvas
      ref={ref}
      className="fixed inset-0 w-full h-full pointer-events-none z-0"
    />
  );
}

export default function Landing() {
  const navigate = useNavigate();
  const [vis, setVis] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => setVis(true), 80);
    return () => clearTimeout(t);
  }, []);

  const fadeUp = (delay = 0) => ({
    style: {
      opacity: vis ? 1 : 0,
      transform: vis ? "translateY(0px)" : "translateY(20px)",
      transition: `opacity 0.7s ${delay}s, transform 0.7s ${delay}s`,
    },
  });

  return (
    <div
      className="min-h-screen bg-[#01010d] text-white overflow-x-hidden"
      style={{ fontFamily: "'Outfit', sans-serif" }}
    >
      {/* Load Outfit font */}
      <style>{`@import url('https://fonts.googleapis.com/css2?family=Outfit:wght@300;400;500;600;700;900&display=swap');`}</style>

      <ParticleCanvas />

      {/* Ambient blobs */}
      <div className="fixed top-[-180px] left-[-140px] w-[520px] h-[520px] rounded-full bg-blue-700/10 blur-[110px] pointer-events-none z-0" />
      <div className="fixed bottom-[-120px] right-[-100px] w-[420px] h-[420px] rounded-full bg-emerald-600/[0.07] blur-[100px] pointer-events-none z-0" />

      {/* ────── NAVBAR ────── */}
      <nav className="fixed top-0 left-0 right-0 z-50 flex items-center justify-between px-8 h-16 border-b border-white/[0.05] bg-[#070510]/75 backdrop-blur-md">
        {/* Logo */}
        <span className="text-[17px] font-black tracking-tight">
          <span className="text-blue-400">DARCRAYS</span>
        </span>

        {/* Nav links — hidden on mobile */}
        
        <div className="hidden md:flex items-center gap-8">
          <button
            onClick={() => navigate("/Home")}
            className="text-sm font-medium text-white/40 hover:text-white transition-colors duration-200"
          >
            Home
          </button>
          <button className="text-sm font-medium text-white/40 hover:text-white transition-colors duration-200">
            About
          </button>
          <button className="text-sm font-medium text-white/40 hover:text-white transition-colors duration-200">
            Contact
          </button>
        </div>

        {/* CTA button */}
        <button
          onClick={() => navigate("/Home")}
          className="text-sm font-semibold px-5 py-2 rounded-full bg-blue-600 hover:bg-blue-500 text-white transition-all duration-200 hover:shadow-lg hover:shadow-blue-600/30"
        >
          Get Started
        </button>
      </nav>

      {/* ────── HERO ────── */}
      <main className="relative z-10 flex flex-col items-center justify-center min-h-screen text-center px-6 pt-20">

        {/* Badge */}
        <div {...fadeUp(0.05)} className="mb-7">
          <span className="inline-flex items-center gap-2 text-[11px] font-semibold tracking-[0.18em] uppercase text-blue-400 border border-blue-500/25 bg-blue-500/[0.07] px-4 py-1.5 rounded-full">
            <span className="w-1.5 h-1.5 rounded-full bg-blue-400 animate-pulse" />
            AI-Powered Credit Intelligence
          </span>
        </div>

        {/* Wordmark */}
        <div {...fadeUp(0.15)}>
          <h1
            className="font-black leading-none tracking-tight mb-3"
            style={{
              fontSize: "clamp(52px, 11vw, 108px)",
              background: "linear-gradient(135deg, #f0f8ff 10%, #4da6ff 50%, #0052cc 90%)",
              WebkitBackgroundClip: "text",
              WebkitTextFillColor: "transparent",
            }}
          >
            DARCRAYS
          </h1>
        </div>

        {/* Decorative divider */}
        <div {...fadeUp(0.25)} className="flex items-center gap-3 mb-5">
          <div className="h-px w-10 bg-gradient-to-r from-transparent to-blue-500" />
          <div className="w-1.5 h-1.5 rounded-full bg-blue-400" />
          <div className="h-px w-10 bg-gradient-to-l from-transparent to-blue-500" />
        </div>

        {/* Subtitle */}
        <div {...fadeUp(0.3)}>
          <p className="text-[15px] font-light text-white/35 tracking-wide mb-14 max-w-xs">
            Choose your credit evaluation pathway
          </p>
        </div>

        {/* ────── CARDS ────── */}
        <div {...fadeUp(0.45)} className="grid md:grid-cols-2 gap-5 w-full max-w-2xl">

          {/* Banked card */}
          <button
            onClick={() => navigate("/Home")}
            className="group relative text-left p-8 rounded-2xl border border-blue-500/20 bg-blue-500/[0.05] hover:bg-blue-500/10 hover:border-blue-500/40 transition-all duration-300 hover:-translate-y-1.5 hover:shadow-2xl hover:shadow-blue-900/40"
          >
            {/* Tag */}
            <span className="absolute top-4 right-4 text-[10px] font-semibold tracking-[0.12em] uppercase text-blue-400/60 border border-blue-500/20 bg-blue-500/10 px-2.5 py-1 rounded-full">
              ML-Powered
            </span>

            {/* Icon */}
            <div className="w-11 h-11 rounded-xl bg-blue-500/15 flex items-center justify-center text-xl mb-5">
              🏦
            </div>

            <h2 className="text-[19px] font-bold text-blue-300 mb-2 tracking-tight group-hover:text-blue-200 transition-colors">
              UnderBanked Users
            </h2>
            <p className="text-[13px] font-light text-white/35 leading-relaxed mb-6">
              AI credit scoring driven by bank transactions, ML models & deep financial analytics.
            </p>

            <div className="flex items-center gap-2 text-[11px] font-semibold tracking-[0.1em] uppercase text-blue-500 group-hover:gap-3 transition-all duration-200">
              Evaluate Now
              <svg className="w-3.5 h-3.5" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M3 8h10M9 4l4 4-4 4" />
              </svg>
            </div>
          </button>

          {/* Unbanked card */}
          <button
            onClick={() => navigate("/unbanked")}
            className="group relative text-left p-8 rounded-2xl border border-emerald-500/20 bg-emerald-500/[0.04] hover:bg-emerald-500/[0.08] hover:border-emerald-500/40 transition-all duration-300 hover:-translate-y-1.5 hover:shadow-2xl hover:shadow-emerald-900/40"
          >
            {/* Tag */}
            <span className="absolute top-4 right-4 text-[10px] font-semibold tracking-[0.12em] uppercase text-emerald-400/60 border border-emerald-500/20 bg-emerald-500/10 px-2.5 py-1 rounded-full">
              Alt-Data
            </span>

            {/* Icon */}
            <div className="w-11 h-11 rounded-xl bg-emerald-500/10 flex items-center justify-center text-xl mb-5">
              🌾
            </div>

            <h2 className="text-[19px] font-bold text-emerald-300 mb-2 tracking-tight group-hover:text-emerald-200 transition-colors">
              Unbanked Users
            </h2>
            <p className="text-[13px] font-light text-white/35 leading-relaxed mb-6">
              Alternate credit scoring using govt signals — Aadhaar, UPI history, utility bills & more.
            </p>

            <div className="flex items-center gap-2 text-[11px] font-semibold tracking-[0.1em] uppercase text-emerald-500 group-hover:gap-3 transition-all duration-200">
              Evaluate Now
              <svg className="w-3.5 h-3.5" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M3 8h10M9 4l4 4-4 4" />
              </svg>
            </div>
          </button>
        </div>

        {/* Footer label */}
        <div
          style={{ opacity: vis ? 1 : 0, transition: "opacity 0.8s 0.8s" }}
          className="mt-12 mb-10 flex items-center gap-3 text-[10px] tracking-[0.2em] uppercase text-white/15 font-medium"
        >
          <span>Inclusive</span>
          <span className="w-0.5 h-0.5 rounded-full bg-white/20" />
          <span>Intelligent</span>
          <span className="w-0.5 h-0.5 rounded-full bg-white/20" />
          <span>Transparent</span>
        </div>
      </main>
    </div>
  );
}