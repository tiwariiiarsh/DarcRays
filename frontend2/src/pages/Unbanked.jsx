import { useState, useEffect } from "react";

// ════════════════════════════════════════════════════════
// CONFIG
// ════════════════════════════════════════════════════════
const TRACK_COLORS = { T1:'#00e5a0', T2:'#f59e0b', T3:'#818cf8', T4:'#f472b6' };
const TRACK_NAMES  = { T1:'Daily Wage Worker', T2:'Self-Dependent Farmer', T3:'Small MSME Owner', T4:'Urban Informal Worker' };
const BAND_CFG = {
  A:{ months:12, rate:0.10, label:'LOW RISK',       desc:'Auto Approve' },
  B:{ months:6,  rate:0.14, label:'MODERATE RISK',  desc:'Approve with Conditions' },
  C:{ months:3,  rate:0.18, label:'HIGH RISK',      desc:'Approve with Collateral' },
  D:{ months:0,  rate:0,    label:'VERY HIGH RISK',  desc:'Rejected' },
};

// ════════════════════════════════════════════════════════
// MOCK API RESPONSE GENERATOR
// ════════════════════════════════════════════════════════
function generateMockData(track, aadhar, stName, dw) {
  const digits = aadhar.replace(/\D/g, '');
  const seed   = digits.length >= 12 ? parseInt(digits.slice(-3)) : 500;
  const quality = seed % 100;

  if (track === 'T1') return {
    aadhar:      { ok:true, name: generateName(seed) },
    eshram:      { ok: quality > 30, category:'Construction Worker' },
    ration:      { ok: quality > 20, familySize: 3 + (seed%3) },
    electricity: {
      months:   quality > 70 ? 6 : quality > 40 ? 4 : quality > 20 ? 2 : 0,
      reg:      quality > 70 ? 'always' : quality > 40 ? 'always' : quality > 20 ? 'sometimes' : 'none',
      provider: stateProvider(stName)
    },
    sim: {
      type:   'prepaid',
      hist:   quality > 70 ? 'consistent' : quality > 45 ? 'some_gaps' : quality > 20 ? 'irregular' : 'none',
      months: quality > 60 ? 24 : quality > 30 ? 12 : 4,
      ontime: quality > 60
    },
    mgnrega: { months: quality > 60 ? 6 : quality > 35 ? 3 : quality > 15 ? 1 : 0 },
    asset:   { value: assetFromQuality(quality, 'T1'), items: assetItems(quality,'T1') },
    _dw: dw, _state: stName
  };

  if (track === 'T2') return {
    aadhar:      { ok:true, name: generateName(seed) },
    bhulekh: {
      ok:       quality > 15,
      acres:    quality > 70 ? 4.5+(seed%3) : quality > 45 ? 2.0+(seed%2) : quality > 20 ? 0.8 : 0,
      value:    quality > 70 ? 900000+seed*1000 : quality > 45 ? 400000+seed*500 : quality > 20 ? 120000 : 0,
      district: stName.split(' ')[0],
      khasra:   `${100+seed%200}/${1+seed%5}`
    },
    ration:      { ok: quality > 25, familySize: 4 + (seed%3) },
    electricity: {
      months:   quality > 65 ? 6 : quality > 40 ? 4 : quality > 20 ? 2 : 0,
      reg:      quality > 65 ? 'always' : quality > 35 ? 'always' : 'sometimes',
      provider: stateProvider(stName) + ' Kisan'
    },
    sim:    { type:'prepaid', hist: quality > 65 ? 'consistent' : quality > 35 ? 'some_gaps' : 'irregular', months: quality > 50 ? 18 : 8 },
    kisan:  { hasKCC: quality > 60, ccLimit: quality > 60 ? 50000+seed*100 : 0 },
    asset:  { value: assetFromQuality(quality,'T2'), items: assetItems(quality,'T2') },
    _dw: dw, _state: stName
  };

  if (track === 'T3') return {
    aadhar:  { ok:true, name: generateName(seed) },
    udyam:   { ok: quality > 35, regNo:`UDYAM-XX-00-${1000000+seed}`, bizType:'Retail / Service', since: quality > 50 ? '2019' : '2022' },
    gst:     { ok: quality > 55, gstin:`XX${seed}A1Z5`, filedMonths: quality > 70 ? 6 : quality > 55 ? 3 : 0 },
    bbps: {
      months:  quality > 65 ? 6 : quality > 40 ? 4 : quality > 20 ? 2 : 0,
      reg:     quality > 65 ? 'always' : quality > 35 ? 'always' : quality > 20 ? 'sometimes' : 'none',
      utility: 'Electricity + Shop'
    },
    sim:     { type: quality > 60 ? 'postpaid' : 'prepaid', hist: quality > 65 ? 'consistent' : quality > 40 ? 'some_gaps' : 'irregular', months: quality > 55 ? 24 : 10, ontime: quality > 60 },
    asset:   { value: assetFromQuality(quality,'T3'), items: assetItems(quality,'T3') },
    revenue: { monthly: quality > 70 ? 40000+seed*20 : quality > 45 ? 22000+seed*10 : 10000, growth:'stable' },
    _dw: dw, _state: stName
  };

  if (track === 'T4') return {
    aadhar:      { ok:true, name: generateName(seed) },
    ration:      { ok: quality > 35, familySize: 2 + (seed%3) },
    electricity: {
      months:   quality > 70 ? 6 : quality > 45 ? 4 : quality > 20 ? 2 : 0,
      reg:      quality > 70 ? 'always' : quality > 45 ? 'always' : quality > 20 ? 'sometimes' : 'none',
      provider: stateProvider(stName)
    },
    sim:   { type: quality > 55 ? 'postpaid' : 'prepaid', hist: quality > 70 ? 'consistent' : quality > 45 ? 'some_gaps' : quality > 20 ? 'irregular' : 'none', months: quality > 60 ? 30 : 12, ontime: quality > 55 },
    upi:   { txnPerMonth: quality > 70 ? 40 : quality > 45 ? 18 : quality > 20 ? 6 : 0, activeMonths: quality > 50 ? 10 : 4 },
    rent:  { paying: quality > 50, months: quality > 65 ? 6 : 3, amount: 4000+seed*5 },
    asset: { value: assetFromQuality(quality,'T4'), items: assetItems(quality,'T4') },
    _dw: dw, _state: stName
  };
}

function generateName(seed) {
  const first = ['Ramesh','Suresh','Manoj','Ravi','Ajay','Deepak','Santosh','Mohan','Rajesh','Anita','Priya','Sunita','Kavita','Pooja','Rekha','Gurpreet','Dinesh','Anil','Vijay','Mukesh'];
  const last  = ['Kumar','Singh','Sharma','Yadav','Patel','Verma','Gupta','Mishra','Tiwari','Joshi','Nair','Reddy','Pillai','Das','Roy','Kaur','Pandey','Shukla','Dubey','Sinha'];
  return first[seed % first.length] + ' ' + last[(seed+7) % last.length];
}

function stateProvider(state) {
  const map = { Punjab:'PSPCL', Delhi:'BSES', Maharashtra:'MSEDCL', 'Uttar Pradesh':'UPPCL', Bihar:'BSPHCL', Karnataka:'BESCOM', Rajasthan:'JVVNL', Gujarat:'DGVCL', 'West Bengal':'WBSEDCL', 'Tamil Nadu':'TNEB', Telangana:'TSSPDCL', Haryana:'UHBVN', 'Madhya Pradesh':'MPPKVVCL', Kerala:'KSEB', Assam:'APDCL' };
  return map[state] || 'State Board';
}

function assetFromQuality(q, t) {
  if (t==='T1') return q>70?75000:q>45?30000:q>20?8000:2000;
  if (t==='T2') return q>70?500000:q>45?200000:q>20?80000:10000;
  if (t==='T3') return q>70?300000:q>45?120000:q>20?40000:5000;
  if (t==='T4') return q>70?60000:q>45?28000:q>20?9000:1000;
}

function assetItems(q, t) {
  if (t==='T1') return q>70?'Motorcycle + Household':'Household goods + Mobile';
  if (t==='T2') return q>70?'Land + Tractor + Livestock':'Land + Livestock';
  if (t==='T3') return q>70?'Shop + Equipment + Vehicle':'Shop inventory + Tools';
  if (t==='T4') return q>70?'Smartphone + Jewellery':'Mobile phone + Basic goods';
}

// ════════════════════════════════════════════════════════
// API STEPS PER TRACK
// ════════════════════════════════════════════════════════
function getSteps(t, d, stName, dw) {
  if (t==='T1') return [
    { icon:'🪪', name:'UIDAI — Aadhar Verification',      ms:1100, detail:`Identity verified — ${d.aadhar.name}`,                                                               stat:'VERIFIED ✓' },
    { icon:'📋', name:'e-Shram — Worker Registration',    ms:950,  detail:d.eshram.ok?`Registered — ${d.eshram.category}`:'Not registered on e-Shram portal',                   stat:d.eshram.ok?'FOUND ✓':'NOT FOUND' },
    { icon:'🏠', name:'NFSA — Ration Card Lookup',        ms:800,  detail:d.ration.ok?`Active ration card — Family of ${d.ration.familySize}`:'No ration card linked to Aadhar', stat:d.ration.ok?'FOUND ✓':'NOT FOUND' },
    { icon:'⚡', name:'BBPS — Electricity Bill History',  ms:1300, detail:d.electricity.reg==='none'?'No electricity bills found':`${d.electricity.months} months — ${d.electricity.provider}`, stat:'FETCHED ✓' },
    { icon:'📱', name:'TRAI — SIM & Recharge History',    ms:900,  detail:`${d.sim.type.toUpperCase()} — Active ${d.sim.months} months`,                                         stat:'FETCHED ✓' },
    { icon:'💰', name:'NREGASoft — MGNREGA Wage Records', ms:1400, detail:d.mgnrega.months>0?`${d.mgnrega.months} months of wage records found`:'No MGNREGA records found',      stat:d.mgnrega.months>0?'FETCHED ✓':'NO DATA' },
    { icon:'🏦', name:'DigiLocker — Asset Verification',  ms:1000, detail:`Assets estimated: ₹${d.asset.value.toLocaleString('en-IN')} — ${d.asset.items}`,                     stat:'VERIFIED ✓' },
    { icon:'🗺️', name:'CLC.gov.in — State Wage Rate',    ms:700,  detail:`${stName}: ₹${dw}/day official unskilled wage rate`,                                                  stat:'FETCHED ✓' },
  ];
  if (t==='T2') return [
    { icon:'🪪', name:'UIDAI — Aadhar Verification',      ms:1100, detail:`Identity verified — ${d.aadhar.name}`,                                                               stat:'VERIFIED ✓' },
    { icon:'🌾', name:'Bhulekh — Land Record Lookup',     ms:1500, detail:d.bhulekh.ok?`${d.bhulekh.acres} acres in ${d.bhulekh.district}, Khasra ${d.bhulekh.khasra}`:'Land not found or disputed', stat:d.bhulekh.ok?'FOUND ✓':'NOT FOUND' },
    { icon:'🏠', name:'NFSA — Ration Card Lookup',        ms:800,  detail:d.ration.ok?`Active — Family of ${d.ration.familySize}`:'Not found',                                   stat:d.ration.ok?'FOUND ✓':'NOT FOUND' },
    { icon:'⚡', name:'BBPS — Electricity (Kisan Line)',  ms:1300, detail:d.electricity.reg==='none'?'No bills':`${d.electricity.months} months — ${d.electricity.provider}`,   stat:'FETCHED ✓' },
    { icon:'📱', name:'TRAI — SIM History',               ms:900,  detail:`Prepaid — Active ${d.sim.months} months`,                                                             stat:'FETCHED ✓' },
    { icon:'🏦', name:'KCC — Kisan Credit Card Check',    ms:1000, detail:d.kisan.hasKCC?`Active KCC — Limit ₹${d.kisan.ccLimit.toLocaleString('en-IN')}`:'No Kisan Credit Card found', stat:d.kisan.hasKCC?'FOUND ✓':'NOT FOUND' },
    { icon:'📊', name:'Parivahan — Other Assets',         ms:800,  detail:`Additional assets: ₹${d.asset.value.toLocaleString('en-IN')} — ${d.asset.items}`,                   stat:'VERIFIED ✓' },
  ];
  if (t==='T3') return [
    { icon:'🪪', name:'UIDAI — Aadhar Verification',      ms:1100, detail:`Identity verified — ${d.aadhar.name}`,                                                               stat:'VERIFIED ✓' },
    { icon:'🏭', name:'Udyam — Business Registration',    ms:1300, detail:d.udyam.ok?`${d.udyam.regNo} — ${d.udyam.bizType} since ${d.udyam.since}`:'Not registered under Udyam', stat:d.udyam.ok?'FOUND ✓':'NOT FOUND' },
    { icon:'📑', name:'GST Portal — Filing History',      ms:1100, detail:d.gst.ok?`${d.gst.gstin} — ${d.gst.filedMonths} months filed`:'No GST registration found',           stat:d.gst.ok?'FOUND ✓':'NOT FOUND' },
    { icon:'⚡', name:'BBPS — Business Utility Bills',    ms:1200, detail:d.bbps.reg==='none'?'No bills':`${d.bbps.months} months — ${d.bbps.utility}`,                        stat:'FETCHED ✓' },
    { icon:'📱', name:'TRAI — SIM & Business Line',       ms:900,  detail:`${d.sim.type.toUpperCase()} — Active ${d.sim.months} months`,                                        stat:'FETCHED ✓' },
    { icon:'🏦', name:'DigiLocker — Business Assets',     ms:1000, detail:`₹${d.asset.value.toLocaleString('en-IN')} — ${d.asset.items}`,                                      stat:'VERIFIED ✓' },
  ];
  if (t==='T4') return [
    { icon:'🪪', name:'UIDAI — Aadhar Verification',      ms:1100, detail:`Identity verified — ${d.aadhar.name}`,                                                               stat:'VERIFIED ✓' },
    { icon:'🏠', name:'NFSA — Ration Card Lookup',        ms:800,  detail:d.ration.ok?`Active — Family of ${d.ration.familySize}`:'Not found',                                   stat:d.ration.ok?'FOUND ✓':'NOT FOUND' },
    { icon:'⚡', name:'BBPS — Electricity Bill History',  ms:1300, detail:d.electricity.reg==='none'?'No bills':`${d.electricity.months} months — ${d.electricity.provider}`,  stat:'FETCHED ✓' },
    { icon:'📱', name:'TRAI — SIM & Recharge History',    ms:900,  detail:`${d.sim.type.toUpperCase()} — Active ${d.sim.months} months`,                                        stat:'FETCHED ✓' },
    { icon:'💳', name:'NPCI — UPI Transaction History',   ms:1100, detail:d.upi.txnPerMonth>0?`${d.upi.txnPerMonth} transactions/month avg`:'No UPI activity found',            stat:d.upi.txnPerMonth>0?'FETCHED ✓':'NO DATA' },
    { icon:'🏘️', name:'Rent Payment Verification',        ms:800,  detail:d.rent.paying?`Regular rent — ${d.rent.months} months on record`:'No rent records found',             stat:d.rent.paying?'FOUND ✓':'NOT FOUND' },
    { icon:'🏦', name:'DigiLocker — Asset Verification',  ms:1000, detail:`₹${d.asset.value.toLocaleString('en-IN')} — ${d.asset.items}`,                                      stat:'VERIFIED ✓' },
    { icon:'🗺️', name:'CLC.gov.in — State Wage Rate',    ms:700,  detail:`${stName}: ₹${dw}/day official minimum wage`,                                                        stat:'FETCHED ✓' },
  ];
}

// ════════════════════════════════════════════════════════
// SCORING
// ════════════════════════════════════════════════════════
function scoreData(t, d) {
  if (t==='T1') {
    let docs=0, elec=0, sim=0, asset=0, wage=0;
    if (d.aadhar.ok) docs+=10; if (d.ration.ok) docs+=8; if (d.eshram.ok) docs+=7;
    const em=d.electricity.months, er=d.electricity.reg;
    if (er==='always'&&em>=6) elec=25; else if (er==='always'&&em>=3) elec=18; else if (er==='sometimes') elec=10; else if (er==='rarely') elec=5;
    const sh=d.sim.hist, st=d.sim.type;
    if (st==='postpaid'&&d.sim.ontime) sim=20; else if (sh==='consistent') sim=20; else if (sh==='some_gaps') sim=14; else if (sh==='irregular') sim=5;
    const av=d.asset.value;
    if (av>=100000) asset=20; else if (av>=50000) asset=15; else if (av>=20000) asset=10; else if (av>=5000) asset=5; else asset=2;
    const wm=d.mgnrega.months;
    if (wm>=6) wage=10; else if (wm>=3) wage=6; else if (wm>=1) wage=3;
    return { vals:[docs,elec,sim,asset,wage], maxes:[25,25,20,20,10], labels:['Documents','Electricity Bills','SIM History','Asset Value','MGNREGA Records'], total:docs+elec+sim+asset+wage };
  }
  if (t==='T2') {
    let land=0, elec=0, docs=0, sim=0, kisan=0;
    const la=d.bhulekh.acres, lv=d.bhulekh.value;
    if (d.bhulekh.ok) { if (la>=5||lv>=1000000) land=35; else if (la>=2||lv>=500000) land=28; else if (la>=1||lv>=200000) land=20; else land=10; }
    const em=d.electricity.months, er=d.electricity.reg;
    if (er==='always'&&em>=6) elec=25; else if (er==='always'&&em>=3) elec=18; else if (er==='sometimes') elec=10;
    if (d.aadhar.ok) docs+=8; if (d.ration.ok) docs+=7;
    const sh=d.sim.hist;
    if (sh==='consistent') sim=15; else if (sh==='some_gaps') sim=10; else if (sh==='irregular') sim=4;
    if (d.kisan.hasKCC) kisan=10;
    return { vals:[land,elec,docs,sim,kisan], maxes:[35,25,15,15,10], labels:['Land Ownership','Electricity Bills','Aadhar + Ration','SIM History','Kisan Credit Card'], total:land+elec+docs+sim+kisan };
  }
  if (t==='T3') {
    let reg=0, gst=0, elec=0, sim=0, asset=0;
    if (d.udyam.ok) reg=30;
    if (d.gst.ok) gst=15+(d.gst.filedMonths>=6?5:0);
    const em=d.bbps.months, er=d.bbps.reg;
    if (er==='always'&&em>=6) elec=20; else if (er==='always'&&em>=3) elec=14; else if (er==='sometimes') elec=8;
    const sh=d.sim.hist, st=d.sim.type;
    if (st==='postpaid'&&d.sim.ontime) sim=15; else if (sh==='consistent') sim=15; else if (sh==='some_gaps') sim=10; else if (sh==='irregular') sim=4;
    const av=d.asset.value;
    if (av>=200000) asset=15; else if (av>=100000) asset=12; else if (av>=50000) asset=8; else if (av>=20000) asset=4; else asset=1;
    return { vals:[reg,gst,elec,sim,asset], maxes:[30,20,20,15,15], labels:['Udyam Registration','GST Filing History','Utility Bills','SIM History','Business Assets'], total:reg+gst+elec+sim+asset };
  }
  if (t==='T4') {
    let docs=0, elec=0, sim=0, upi=0, rent=0, asset=0;
    if (d.aadhar.ok) docs+=10; if (d.ration.ok) docs+=5;
    const em=d.electricity.months, er=d.electricity.reg;
    if (er==='always'&&em>=6) elec=30; else if (er==='always'&&em>=3) elec=22; else if (er==='sometimes') elec=12; else if (er==='rarely') elec=5;
    const sh=d.sim.hist, st=d.sim.type;
    if (st==='postpaid'&&d.sim.ontime) sim=25; else if (sh==='consistent') sim=25; else if (sh==='some_gaps') sim=16; else if (sh==='irregular') sim=6;
    const ut=d.upi.txnPerMonth;
    if (ut>=30) upi=15; else if (ut>=15) upi=10; else if (ut>=5) upi=5;
    if (d.rent.paying&&d.rent.months>=4) rent=10; else if (d.rent.paying) rent=6;
    const av=d.asset.value;
    if (av>=50000) asset=5; else if (av>=20000) asset=3; else asset=1;
    return { vals:[docs,elec,sim,upi,rent,asset], maxes:[15,30,25,15,10,5], labels:['Documents','Electricity Bills','SIM History','UPI Activity','Rent Payments','Asset Value'], total:docs+elec+sim+upi+rent+asset };
  }
}

function getBand(s) { return s>=80?'A':s>=60?'B':s>=40?'C':'D'; }

function getCreditScore(internal) { return Math.round(300 + internal * 6); }

function getCreditRating(cs) {
  if (cs>=780) return { label:'Excellent', color:'#00e5a0', desc:'Low risk — strong eligibility for credit products.' };
  if (cs>=660) return { label:'Good',      color:'#22c55e', desc:'Moderate-low risk — eligible with standard conditions.' };
  if (cs>=540) return { label:'Fair',      color:'#f59e0b', desc:'Moderate risk — eligible with collateral or guarantor.' };
  return              { label:'Poor',      color:'#ef4444', desc:'High risk — below minimum threshold for credit.' };
}

function getIncome(t, d, dw) {
  if (t==='T1') return { monthly:dw*26, label:`₹${dw}/day × 26 days`, basis:'Daily Wage (CLC Official)' };
  if (t==='T2') { const ann=d.bhulekh.acres>0?Math.round(d.bhulekh.acres*25000):8000; return { monthly:Math.round(ann/12), label:`₹${ann.toLocaleString('en-IN')}/yr ÷ 12`, basis:'Estimated Annual Crop Income' }; }
  if (t==='T3') return { monthly:d.revenue.monthly||10000, label:`₹${(d.revenue.monthly).toLocaleString('en-IN')}/month`, basis:'Based on Business Activity' };
  if (t==='T4') return { monthly:dw*26, label:`₹${dw}/day × 26 days`, basis:'State Minimum Wage (CLC)' };
}

function calcLoan(monthly, band) {
  const cfg = BAND_CFG[band];
  if (band==='D') return { eligible:false, ...cfg };
  const r=cfg.rate/12, n=cfg.months, emi=Math.round(monthly*0.40);
  const f=Math.pow(1+r,n), P=Math.round(emi*(f-1)/(r*f));
  return { eligible:true, ...cfg, maxEmi:emi, principal:P, totalRepay:emi*n, totalInterest:(emi*n)-P };
}

function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

// ════════════════════════════════════════════════════════
// CREDIT BANNER COMPONENT
// ════════════════════════════════════════════════════════
function CreditBanner({ creditScore }) {
  const r = getCreditRating(creditScore);
  return (
    <div className="credit-score-banner" style={{ position:'relative', overflow:'hidden' }}>
      <div className="cs-gauge">
        <svg width="190" height="105" viewBox="0 0 190 105">
          <defs>
            <linearGradient id="csg" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%"   stopColor="#ef4444"/>
              <stop offset="33%"  stopColor="#f59e0b"/>
              <stop offset="66%"  stopColor="#22c55e"/>
              <stop offset="100%" stopColor="#00e5a0"/>
            </linearGradient>
          </defs>
          <path d="M18,90 A77,77 0 1 1 172,90" fill="none" stroke="var(--border)" strokeWidth="9" strokeLinecap="round"/>
          <path d="M18,90 A77,77 0 1 1 172,90" fill="none" stroke="url(#csg)" strokeWidth="9" strokeLinecap="round"
            strokeDasharray="242" strokeDashoffset="242" id="cs-arc" opacity="0"
            style={{ transition:'stroke-dashoffset 1.5s ease, opacity .3s' }}/>
          <text x="95" y="68" textAnchor="middle" fontFamily="Syne,sans-serif" fontSize="36" fontWeight="800" fill={r.color} id="cs-anim-num">300</text>
          <text x="95" y="85" textAnchor="middle" fontFamily="DM Mono,monospace" fontSize="8" fill="#64748b" letterSpacing="2">CREDIT SCORE</text>
          <text x="18"  y="103" textAnchor="middle" fontFamily="DM Mono,monospace" fontSize="8" fill="#64748b">300</text>
          <text x="172" y="103" textAnchor="middle" fontFamily="DM Mono,monospace" fontSize="8" fill="#64748b">900</text>
        </svg>
      </div>
      <div className="cs-meta">
        <div className="cs-title">DARCRAYS Credit Score (DCS)</div>
        <div className="cs-rating" style={{ color:r.color }}>{r.label}</div>
        <div className="cs-desc">{r.desc}</div>
        <div className="cs-range-bar">
          <div className="cs-range-track">
            <div className="cs-range-thumb" id="cs-thumb" style={{ left:'0%', background:r.color }}></div>
          </div>
          <div className="cs-range-labels">
            <span>POOR</span><span>FAIR</span><span>GOOD</span><span>EXCELLENT</span>
          </div>
        </div>
        <div className="cs-badges">
          <span className="cs-badge" style={{ background:`${r.color}22`, border:`1px solid ${r.color}55`, color:r.color }}>DCS {creditScore}</span>
          <span className="cs-badge" style={{ background:'rgba(100,116,139,.1)', border:'1px solid rgba(100,116,139,.3)', color:'#94a3b8' }}>CIBIL EQUIVALENT</span>
          <span className="cs-badge" style={{ background:'rgba(100,116,139,.1)', border:'1px solid rgba(100,116,139,.3)', color:'#94a3b8' }}>RANGE 300–900</span>
        </div>
      </div>
    </div>
  );
}

// ════════════════════════════════════════════════════════
// MAIN APP
// ════════════════════════════════════════════════════════
export default function App() {
  const [currentTrack, setCurrentTrack]   = useState(null);
  const [step, setStep]                   = useState('track'); // 'track' | 'form' | 'api' | 'result'
  const [themeColor, setThemeColor]       = useState('#00e5a0');
  const [headerSub, setHeaderSub]         = useState('Alternate Credit Scoring');

  // Form fields
  const [fAadhar,    setFAadhar]    = useState('');
  const [fState,     setFState]     = useState('');
  const [fOtp,       setFOtp]       = useState('');
  const [fAsset,     setFAsset]     = useState('');
  const [fAssetDesc, setFAssetDesc] = useState('');
  const [consent,    setConsent]    = useState(true);

  // OTP UI
  const [otpHint,        setOtpHint]        = useState('Enter Aadhar number first, then click Send OTP');
  const [otpHintColor,   setOtpHintColor]   = useState('var(--muted)');
  const [sendOtpText,    setSendOtpText]    = useState('SEND OTP');
  const [sendOtpDisabled,setSendOtpDisabled]= useState(false);

  // API panel
  const [apiStepsData, setApiStepsData] = useState([]);
  const [showRawData,  setShowRawData]  = useState(false);
  const [rawDataHtml,  setRawDataHtml]  = useState('');

  // Result
  const [resultData,         setResultData]         = useState(null);
  const [creditScoreAnimate, setCreditScoreAnimate] = useState(null);

  // Apply theme color CSS variable
  useEffect(() => {
    document.documentElement.style.setProperty('--tc', themeColor);
  }, [themeColor]);

  // Animate credit banner after result renders
  useEffect(() => {
    if (step === 'result' && creditScoreAnimate !== null) {
      animateCreditBanner(creditScoreAnimate);
      setTimeout(() => {
        document.querySelectorAll('.bfill').forEach(b => { b.style.width = b.dataset.pct + '%'; });
      }, 300);
    }
  }, [step, creditScoreAnimate]);

  function animateCreditBanner(creditScore) {
    const pct = Math.round((creditScore - 300) / 600 * 100);
    const numEl = document.getElementById('cs-anim-num');
    if (numEl) {
      let v = 300;
      const target = creditScore;
      const stepVal = Math.ceil((target - 300) / 70);
      const t = setInterval(() => {
        v = Math.min(v + stepVal, target);
        numEl.textContent = v;
        if (v >= target) clearInterval(t);
      }, 16);
    }
    setTimeout(() => {
      const th  = document.getElementById('cs-thumb');
      if (th) th.style.left = pct + '%';
      const arc = document.getElementById('cs-arc');
      if (arc) { arc.style.opacity = '1'; arc.style.strokeDashoffset = String(242 - Math.round(242 * pct / 100)); }
    }, 250);
  }

  function selectTrack(t) {
    const tc = TRACK_COLORS[t];
    setCurrentTrack(t);
    setThemeColor(tc);
    setHeaderSub(TRACK_NAMES[t]);
    setStep('form');
  }

  function sendOTP() {
    if (!fAadhar || fAadhar.replace(/\D/g,'').length < 12) {
      setOtpHint('⚠ Please enter a valid 12-digit Aadhar number first.');
      setOtpHintColor('#ef4444');
      return;
    }
    setSendOtpDisabled(true);
    setSendOtpText('SENDING...');
    setOtpHintColor('var(--muted)');
    setOtpHint('Sending OTP to Aadhar-linked mobile...');
    setTimeout(() => {
      setOtpHint('✓ OTP sent successfully to your registered mobile number');
      setOtpHintColor('var(--tc)');
      setSendOtpText('RESEND OTP');
      setSendOtpDisabled(false);
      let secs = 30;
      const iv = setInterval(() => {
        setSendOtpDisabled(true);
        setSendOtpText(`RESEND (${secs}s)`);
        secs--;
        if (secs < 0) { clearInterval(iv); setSendOtpDisabled(false); setSendOtpText('RESEND OTP'); }
      }, 1000);
    }, 1500);
  }

  async function startFlow() {
    if (!fAadhar || !fState || !fOtp) { alert('Please fill Aadhar number, State and OTP.'); return; }
    if (!consent) { alert('User must provide consent before proceeding.'); return; }
    if (fOtp.length < 4) { alert('Please enter a valid OTP.'); return; }

    const sv = fState.split('|');
    const stName = sv[0], dw = parseInt(sv[1]) || 400;
    const t  = currentTrack;
    const tc = TRACK_COLORS[t];

    const d = generateMockData(t, fAadhar, stName, dw);
    const manualAsset     = parseInt(fAsset) || null;
    const manualAssetDesc = fAssetDesc.trim();
    if (manualAsset !== null) d.asset.value = manualAsset;
    if (manualAssetDesc)      d.asset.items = manualAssetDesc;

    const steps = getSteps(t, d, stName, dw);
    setApiStepsData(steps.map(s => ({ ...s, status:'pending', displayDetail:'Connecting to government server...', displayStat:'PENDING' })));
    setShowRawData(false);
    setRawDataHtml('');
    setStep('api');

    for (let i = 0; i < steps.length; i++) {
      setApiStepsData(prev => prev.map((s, idx) => idx === i ? { ...s, status:'active', displayStat:'FETCHING...' } : s));
      await sleep(steps[i].ms);
      setApiStepsData(prev => prev.map((s, idx) => idx === i ? { ...s, status:'done', displayDetail:steps[i].detail, displayStat:steps[i].stat } : s));
    }

    buildRawData(t, d, stName, dw, tc);
    setShowRawData(true);
    await sleep(600);
    buildResult(t, d, stName, dw, tc);
  }

  function buildRawData(t, d, stName, dw, tc) {
    let h = `<div style="font-family:'Syne',sans-serif;font-size:10px;letter-spacing:2px;color:${tc};margin-bottom:12px;">DATA FETCHED FROM GOVERNMENT PORTALS</div>`;
    h += `<span class="rk">verified_name   </span><span class="rv">${d.aadhar.name}</span><br>`;
    h += `<span class="rk">state           </span><span class="rv">${stName}</span><br>`;
    h += `<span class="rk">track           </span><span class="rv">${TRACK_NAMES[t]}</span><br>`;
    if (t==='T1') {
      h += `<span class="rk">daily_wage      </span><span class="rv">₹${dw}/day (CLC Official)</span><br>`;
      h += `<span class="rk">eshram_card     </span><span class="rv ${!d.eshram.ok?'bad':''}">${d.eshram.ok}</span><br>`;
      h += `<span class="rk">ration_card     </span><span class="rv ${!d.ration.ok?'bad':''}">${d.ration.ok}</span><br>`;
      h += `<span class="rk">elec_months     </span><span class="rv">${d.electricity.months}</span><br>`;
      h += `<span class="rk">elec_regularity </span><span class="rv">${d.electricity.reg}</span><br>`;
      h += `<span class="rk">sim_history     </span><span class="rv">${d.sim.hist}</span><br>`;
      h += `<span class="rk">mgnrega_months  </span><span class="rv">${d.mgnrega.months}</span><br>`;
      h += `<span class="rk">asset_value     </span><span class="rv">₹${d.asset.value.toLocaleString('en-IN')}</span><br>`;
    } else if (t==='T2') {
      h += `<span class="rk">land_found      </span><span class="rv ${!d.bhulekh.ok?'bad':''}">${d.bhulekh.ok}</span><br>`;
      h += `<span class="rk">land_acres      </span><span class="rv">${d.bhulekh.acres} acres</span><br>`;
      h += `<span class="rk">land_value      </span><span class="rv">₹${d.bhulekh.value.toLocaleString('en-IN')}</span><br>`;
      h += `<span class="rk">kisan_cc        </span><span class="rv ${!d.kisan.hasKCC?'bad':''}">${d.kisan.hasKCC}</span><br>`;
      h += `<span class="rk">elec_months     </span><span class="rv">${d.electricity.months}</span><br>`;
      h += `<span class="rk">sim_history     </span><span class="rv">${d.sim.hist}</span><br>`;
      h += `<span class="rk">other_assets    </span><span class="rv">₹${d.asset.value.toLocaleString('en-IN')}</span><br>`;
    } else if (t==='T3') {
      h += `<span class="rk">udyam_reg       </span><span class="rv ${!d.udyam.ok?'bad':''}">${d.udyam.ok}</span><br>`;
      h += `<span class="rk">gst_reg         </span><span class="rv ${!d.gst.ok?'bad':''}">${d.gst.ok}</span><br>`;
      h += `<span class="rk">gst_months      </span><span class="rv">${d.gst.filedMonths}</span><br>`;
      h += `<span class="rk">monthly_revenue </span><span class="rv">₹${d.revenue.monthly.toLocaleString('en-IN')}</span><br>`;
      h += `<span class="rk">elec_months     </span><span class="rv">${d.bbps.months}</span><br>`;
      h += `<span class="rk">asset_value     </span><span class="rv">₹${d.asset.value.toLocaleString('en-IN')}</span><br>`;
    } else {
      h += `<span class="rk">daily_wage      </span><span class="rv">₹${dw}/day (State Min. Wage)</span><br>`;
      h += `<span class="rk">ration_card     </span><span class="rv ${!d.ration.ok?'bad':''}">${d.ration.ok}</span><br>`;
      h += `<span class="rk">elec_months     </span><span class="rv">${d.electricity.months}</span><br>`;
      h += `<span class="rk">sim_history     </span><span class="rv">${d.sim.hist}</span><br>`;
      h += `<span class="rk">upi_txn_month   </span><span class="rv">${d.upi.txnPerMonth}</span><br>`;
      h += `<span class="rk">rent_paying     </span><span class="rv ${!d.rent.paying?'bad':''}">${d.rent.paying}</span><br>`;
      h += `<span class="rk">asset_value     </span><span class="rv">₹${d.asset.value.toLocaleString('en-IN')}</span><br>`;
    }
    setRawDataHtml(h);
  }

  function buildResult(t, d, stName, dw, tc) {
    const sc          = scoreData(t, d);
    const band        = getBand(sc.total);
    const inc         = getIncome(t, d, dw);
    const loan        = calcLoan(inc.monthly, band);
    const creditScore = getCreditScore(sc.total);
    setResultData({ t, d, stName, dw, tc, sc, band, inc, loan, creditScore });
    setCreditScoreAnimate(creditScore);
    setStep('result');
  }

  function resetAll() {
    setCurrentTrack(null);
    setStep('track');
    setThemeColor('#00e5a0');
    setHeaderSub('Alternate Credit Scoring');
    setFAadhar(''); setFState(''); setFOtp(''); setFAsset(''); setFAssetDesc('');
    setConsent(true);
    setOtpHint('Enter Aadhar number first, then click Send OTP');
    setOtpHintColor('var(--muted)');
    setSendOtpText('SEND OTP');
    setSendOtpDisabled(false);
    setApiStepsData([]);
    setShowRawData(false);
    setRawDataHtml('');
    setResultData(null);
    setCreditScoreAnimate(null);
  }

  const tips = {
    T1:'Recommend: Register on e-Shram + build 3 months of bill payment history.',
    T2:'Recommend: Resolve land ownership dispute + apply for Kisan Credit Card.',
    T3:'Recommend: Register under Udyam Aayog + maintain 3 months of utility bills.',
    T4:'Recommend: Maintain 3+ months electricity bills + increase UPI activity.'
  };

  return (
    <>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Syne:wght@400;600;700;800&family=DM+Mono:wght@300;400;500&display=swap');
        :root { --bg:#080a0e; --surface:#0f1117; --surface2:#171923; --border:#252836; --text:#e2e8f0; --muted:#64748b; --c1:#00e5a0; --c2:#f59e0b; --c3:#818cf8; --c4:#f472b6; --danger:#ef4444; --tc:#00e5a0; }
        *{ margin:0; padding:0; box-sizing:border-box; }
        body{ background:var(--bg); color:var(--text); font-family:'DM Mono',monospace; min-height:100vh; }
        body::before{ content:''; position:fixed; inset:0; background-image:linear-gradient(rgba(255,255,255,.015) 1px,transparent 1px), linear-gradient(90deg,rgba(255,255,255,.015) 1px,transparent 1px); background-size:48px 48px; pointer-events:none; z-index:0; }
        .wrap{ max-width:860px; margin:0 auto; padding:40px 20px 80px; position:relative; z-index:1; }
        .hdr{ text-align:center; margin-bottom:48px; }
        .hdr-tag{ display:inline-block; font-family:'Syne',sans-serif; font-size:10px; font-weight:700; letter-spacing:4px; color:#64748b; border:1px solid #252836; padding:5px 14px; margin-bottom:18px; border-radius:2px; }
        .hdr h1{ font-family:'Syne',sans-serif; font-size:clamp(26px,5vw,44px); font-weight:800; line-height:1.05; }
        .hdr h1 em{ font-style:normal; }
        .hdr p{ color:var(--muted); font-size:12px; margin-top:10px; letter-spacing:.5px; }
        .track-grid{ display:grid; grid-template-columns:repeat(2,1fr); gap:14px; margin-bottom:28px; }
        @media(max-width:600px){ .track-grid{ grid-template-columns:1fr; } }
        .track-card{ background:var(--surface); border:2px solid var(--border); border-radius:14px; padding:20px; cursor:pointer; transition:all .25s; position:relative; overflow:hidden; }
        .track-card::before{ content:''; position:absolute; top:0; left:0; right:0; height:3px; border-radius:14px 14px 0 0; opacity:.4; transition:opacity .25s; }
        .track-card.t1::before{ background:var(--c1); }
        .track-card.t2::before{ background:var(--c2); }
        .track-card.t3::before{ background:var(--c3); }
        .track-card.t4::before{ background:var(--c4); }
        .track-card:hover{ border-color:#3a3f52; transform:translateY(-2px); }
        .track-card:hover::before,.track-card.selected::before{ opacity:1; }
        .track-card.selected{ border-color:var(--tc); }
        .track-icon{ font-size:28px; margin-bottom:10px; display:block; }
        .track-name{ font-family:'Syne',sans-serif; font-size:14px; font-weight:700; margin-bottom:4px; }
        .track-desc{ font-size:11px; color:var(--muted); line-height:1.5; }
        .track-badge{ display:inline-block; font-size:10px; letter-spacing:1.5px; padding:3px 8px; border-radius:4px; margin-top:8px; font-weight:600; }
        .card{ background:var(--surface); border:1px solid var(--border); border-radius:14px; padding:28px; margin-bottom:18px; }
        .card-title{ font-family:'Syne',sans-serif; font-size:10px; font-weight:700; letter-spacing:3px; text-transform:uppercase; display:flex; align-items:center; gap:10px; margin-bottom:22px; }
        .card-title::after{ content:''; flex:1; height:1px; background:var(--border); }
        .fg{ margin-bottom:16px; }
        .fg label{ display:block; font-size:10px; letter-spacing:1px; color:var(--muted); text-transform:uppercase; margin-bottom:7px; }
        .fg input,.fg select{ width:100%; background:var(--surface2); border:1px solid var(--border); color:var(--text); font-family:'DM Mono',monospace; font-size:14px; padding:13px 16px; border-radius:8px; outline:none; transition:border-color .2s; }
        .fg input:focus,.fg select:focus{ border-color:var(--tc); }
        .fg input::placeholder{ color:var(--muted); }
        .fg .hint{ font-size:10px; color:var(--muted); margin-top:6px; }
        .frow{ display:grid; grid-template-columns:1fr 1fr; gap:14px; }
        @media(max-width:560px){ .frow{ grid-template-columns:1fr; } }
        .consent-box{ background:rgba(255,255,255,.02); border:1px dashed var(--border); border-radius:10px; padding:16px; display:flex; align-items:flex-start; gap:12px; margin-top:4px; }
        .consent-box input[type=checkbox]{ accent-color:var(--tc); width:16px; height:16px; margin-top:1px; flex-shrink:0; cursor:pointer; }
        .consent-box p{ font-size:11px; color:var(--muted); line-height:1.7; }
        .consent-box p span{ color:var(--tc); }
        .btn-go{ width:100%; padding:16px; border:none; border-radius:10px; font-family:'Syne',sans-serif; font-size:13px; font-weight:700; letter-spacing:2px; text-transform:uppercase; cursor:pointer; transition:all .2s; color:#000; margin-top:4px; }
        .btn-go:hover{ filter:brightness(1.1); transform:translateY(-1px); }
        .btn-go:disabled{ opacity:.4; cursor:not-allowed; transform:none; }
        .api-list{ display:flex; flex-direction:column; gap:3px; }
        .astep{ display:flex; align-items:center; gap:14px; padding:14px 18px; border-radius:10px; background:var(--surface2); border:1px solid transparent; opacity:.3; transition:all .3s; }
        .astep.active{ opacity:1; border-color:var(--tc); background:var(--surface); }
        .astep.done{ opacity:1; border-color:var(--border); }
        .astep.done .aicon{ background:var(--tc); color:#000; }
        .aicon{ width:36px; height:36px; border-radius:50%; border:1px solid var(--border); display:flex; align-items:center; justify-content:center; font-size:15px; flex-shrink:0; transition:all .3s; }
        .astep.active .aicon{ border-color:var(--tc); }
        .ainfo{ flex:1; }
        .aname{ font-family:'Syne',sans-serif; font-size:12px; font-weight:600; }
        .adetail{ font-size:11px; color:var(--muted); margin-top:3px; }
        .astep.done .adetail{ color:var(--tc); }
        .asp-spin{ width:14px; height:14px; border:2px solid transparent; border-top-color:var(--tc); border-radius:50%; animation:sp .6s linear infinite; display:none; }
        .astep.active .asp-spin{ display:block; }
        @keyframes sp{ to{ transform:rotate(360deg); } }
        .asp-stat{ font-size:10px; letter-spacing:1px; color:var(--muted); width:90px; text-align:right; flex-shrink:0; }
        .astep.active .asp-stat,.astep.done .asp-stat{ color:var(--tc); }
        .raw-data{ background:var(--surface2); border:1px solid var(--border); border-radius:10px; padding:18px; font-size:11px; line-height:2.1; margin-top:16px; }
        .rk{ color:var(--muted); }
        .rv{ color:var(--tc); }
        .rv.bad{ color:var(--danger); }
        .reveal{ animation:fu .45s ease forwards; }
        @keyframes fu{ from{opacity:0;transform:translateY(14px)} to{opacity:1;transform:translateY(0)} }
        .score-wrap{ display:flex; gap:24px; align-items:center; margin-bottom:28px; flex-wrap:wrap; }
        .score-ring{ width:120px; height:120px; border-radius:50%; border:2px solid var(--tc); display:flex; flex-direction:column; align-items:center; justify-content:center; flex-shrink:0; background:rgba(255,255,255,.02); }
        .score-num{ font-family:'Syne',sans-serif; font-size:34px; font-weight:800; color:var(--tc); line-height:1; }
        .score-sub{ font-size:9px; color:var(--muted); margin-top:4px; letter-spacing:1px; }
        .bars{ flex:1; min-width:220px; }
        .brow{ display:flex; align-items:center; gap:10px; margin-bottom:10px; }
        .blbl{ font-size:10px; color:var(--muted); width:140px; flex-shrink:0; }
        .btrack{ flex:1; height:3px; background:var(--border); border-radius:2px; overflow:hidden; }
        .bfill{ height:100%; border-radius:2px; width:0; transition:width 1.2s ease; }
        .bpts{ font-size:10px; color:var(--text); width:38px; text-align:right; }
        .band-pill{ display:inline-flex; align-items:center; gap:8px; padding:9px 24px; border-radius:100px; margin-bottom:22px; font-family:'Syne',sans-serif; font-weight:700; font-size:12px; letter-spacing:2px; }
        .bA{ background:rgba(0,229,160,.1); border:1px solid rgba(0,229,160,.4); color:#00e5a0; }
        .bB{ background:rgba(245,158,11,.1); border:1px solid rgba(245,158,11,.4); color:#f59e0b; }
        .bC{ background:rgba(249,115,22,.1); border:1px solid rgba(249,115,22,.4); color:#f97316; }
        .bD{ background:rgba(239,68,68,.1);  border:1px solid rgba(239,68,68,.4);  color:#ef4444; }
        .loan-grid{ display:grid; grid-template-columns:repeat(auto-fit,minmax(170px,1fr)); gap:12px; margin-bottom:18px; }
        .lbox{ background:var(--surface2); border:1px solid var(--border); border-radius:10px; padding:16px; }
        .lbox-lbl{ font-size:10px; letter-spacing:1.5px; color:var(--muted); text-transform:uppercase; margin-bottom:8px; }
        .lbox-val{ font-family:'Syne',sans-serif; font-size:20px; font-weight:700; }
        .lbox-val.hi{ color:var(--tc); }
        .lbox-sub{ font-size:10px; color:var(--muted); margin-top:4px; }
        .reject-box{ background:rgba(239,68,68,.05); border:1px solid rgba(239,68,68,.25); border-radius:10px; padding:24px; text-align:center; }
        .reject-box h3{ font-family:'Syne',sans-serif; color:var(--danger); margin-bottom:10px; font-size:16px; }
        .reject-box p{ color:var(--muted); font-size:12px; line-height:1.8; }
        .note-box{ background:var(--surface2); border:1px solid var(--border); border-radius:8px; padding:14px; font-size:11px; color:var(--muted); line-height:1.7; }
        .note-box span{ color:var(--text); }
        .btn-back{ background:transparent; border:1px solid var(--border); color:var(--muted); font-family:'DM Mono',monospace; font-size:11px; padding:10px 20px; border-radius:8px; cursor:pointer; transition:all .2s; margin-top:16px; }
        .btn-back:hover{ border-color:var(--tc); color:var(--tc); }
        .credit-score-banner{ background:linear-gradient(135deg,rgba(255,255,255,.03) 0%,rgba(255,255,255,.01) 100%); border:1px solid var(--border); border-radius:14px; padding:28px 32px; margin-bottom:22px; display:flex; align-items:center; gap:28px; flex-wrap:wrap; }
        .cs-gauge{ position:relative; flex-shrink:0; }
        .cs-gauge svg{ display:block; }
        .cs-num-group{ position:absolute; inset:0; display:flex; flex-direction:column; align-items:center; justify-content:center; }
        .cs-num{ font-family:'Syne',sans-serif; font-size:40px; font-weight:800; line-height:1; }
        .cs-label-sm{ font-size:9px; letter-spacing:2px; color:var(--muted); margin-top:3px; }
        .cs-meta{ flex:1; min-width:200px; }
        .cs-title{ font-family:'Syne',sans-serif; font-size:11px; font-weight:700; letter-spacing:3px; color:var(--muted); text-transform:uppercase; margin-bottom:10px; }
        .cs-rating{ font-family:'Syne',sans-serif; font-size:26px; font-weight:800; margin-bottom:6px; }
        .cs-desc{ font-size:11px; color:var(--muted); line-height:1.7; }
        .cs-range-bar{ margin-top:16px; }
        .cs-range-track{ height:6px; border-radius:3px; background:linear-gradient(to right,#ef4444 0%,#f97316 25%,#f59e0b 50%,#22c55e 75%,#00e5a0 100%); position:relative; }
        .cs-range-thumb{ position:absolute; top:50%; transform:translate(-50%,-50%); width:14px; height:14px; border-radius:50%; border:2px solid #fff; box-shadow:0 0 8px rgba(0,0,0,.5); transition:left 1.4s ease; }
        .cs-range-labels{ display:flex; justify-content:space-between; margin-top:6px; }
        .cs-range-labels span{ font-size:9px; color:var(--muted); letter-spacing:.5px; }
        .cs-badges{ display:flex; gap:8px; flex-wrap:wrap; margin-top:14px; }
        .cs-badge{ font-size:9px; letter-spacing:1.5px; padding:4px 10px; border-radius:20px; font-weight:600; }
        .step-lbl{ font-family:'Syne',sans-serif; font-size:10px; letter-spacing:3px; color:var(--muted); text-transform:uppercase; margin-bottom:14px; }
      `}</style>

      <div className="wrap">

        {/* HEADER */}
        <div className="hdr">
          <div className="hdr-tag">BARCLAYS HACKATHON 2026</div>
          <h1>DARCRAYS<br /><em style={{ color: themeColor }}>{headerSub}</em></h1>
          <p>Consent-based loan eligibility for unbanked India — 4 user tracks</p>
        </div>

        {/* STEP 1: SELECT TRACK */}
        {step === 'track' && (
          <div id="step-track">
            <div className="step-lbl">Step 1 — Select User Type</div>
            <div className="track-grid">
              <div className="track-card t1" onClick={() => selectTrack('T1')}>
                <span className="track-icon">👷</span>
                <div className="track-name">Daily Wage Worker</div>
                <div className="track-desc">Construction, factory, domestic, agricultural labor. Earns daily/weekly. Linked to MGNREGA or e-Shram.</div>
                <span className="track-badge" style={{ background:'rgba(0,229,160,.1)', color:'var(--c1)', border:'1px solid rgba(0,229,160,.3)' }}>MGNREGA / e-Shram</span>
              </div>
              <div className="track-card t2" onClick={() => selectTrack('T2')}>
                <span className="track-icon">🌾</span>
                <div className="track-name">Self-Dependent Farmer</div>
                <div className="track-desc">Owns agricultural land. Seasonal crop income. No MGNREGA. Primary asset is land.</div>
                <span className="track-badge" style={{ background:'rgba(245,158,11,.1)', color:'var(--c2)', border:'1px solid rgba(245,158,11,.3)' }}>Land Records / Kisan</span>
              </div>
              <div className="track-card t3" onClick={() => selectTrack('T3')}>
                <span className="track-icon">🏪</span>
                <div className="track-name">Small MSME Owner</div>
                <div className="track-desc">Runs small shop, workshop or service business. May have Udyam / GST registration.</div>
                <span className="track-badge" style={{ background:'rgba(129,140,248,.1)', color:'var(--c3)', border:'1px solid rgba(129,140,248,.3)' }}>Udyam / GST</span>
              </div>
              <div className="track-card t4" onClick={() => selectTrack('T4')}>
                <span className="track-icon">🏙️</span>
                <div className="track-name">Urban Informal Worker</div>
                <div className="track-desc">City-based, no formal records. Security guard, peon, household worker, small retailer.</div>
                <span className="track-badge" style={{ background:'rgba(244,114,182,.1)', color:'var(--c4)', border:'1px solid rgba(244,114,182,.3)' }}>Behavior Signals Only</span>
              </div>
            </div>
          </div>
        )}

        {/* STEP 2: INPUT FORM */}
        {step === 'form' && (
          <div id="step-form">
            <div className="step-lbl">Step 2 — User Consent &amp; Identity</div>
            <div className="card">
              <div className="card-title" style={{ color: themeColor }}>Identity Verification</div>

              <div className="frow">
                <div className="fg">
                  <label>Aadhar Number</label>
                  <input type="text" value={fAadhar} onChange={e => setFAadhar(e.target.value)} placeholder="XXXX-XXXX-XXXX" maxLength="14" />
                  <div className="hint">12-digit Aadhar number of the applicant</div>
                </div>
                <div className="fg">
                  <label>State</label>
                  <select value={fState} onChange={e => setFState(e.target.value)}>
                    <option value="">Select State</option>
                    <option value="Punjab|438">Punjab — ₹438/day</option>
                    <option value="Delhi|710">Delhi — ₹710/day</option>
                    <option value="Maharashtra|524">Maharashtra — ₹524/day</option>
                    <option value="Uttar Pradesh|424">Uttar Pradesh — ₹424/day</option>
                    <option value="Bihar|428">Bihar — ₹428/day</option>
                    <option value="Karnataka|680">Karnataka — ₹680/day</option>
                    <option value="Rajasthan|285">Rajasthan — ₹285/day</option>
                    <option value="Gujarat|500">Gujarat — ₹500/day</option>
                    <option value="West Bengal|397">West Bengal — ₹397/day</option>
                    <option value="Tamil Nadu|500">Tamil Nadu — ₹500/day</option>
                    <option value="Telangana|543">Telangana — ₹543/day</option>
                    <option value="Haryana|434">Haryana — ₹434/day</option>
                    <option value="Madhya Pradesh|467">Madhya Pradesh — ₹467/day</option>
                    <option value="Kerala|700">Kerala — ₹700/day</option>
                    <option value="Assam|377">Assam — ₹377/day</option>
                  </select>
                </div>
              </div>

              <div className="fg">
                <label>OTP (Sent to Aadhar-linked mobile)</label>
                <div style={{ display:'flex', gap:'10px', alignItems:'center' }}>
                  <input type="text" value={fOtp} onChange={e => setFOtp(e.target.value)} placeholder="Enter 6-digit OTP" maxLength="6" style={{ letterSpacing:'6px', fontSize:'18px', flex:1 }} />
                  <button
                    onClick={sendOTP}
                    disabled={sendOtpDisabled}
                    style={{ whiteSpace:'nowrap', padding:'13px 18px', background:'transparent', border:'1px solid var(--tc)', color:'var(--tc)', fontFamily:"'Syne',sans-serif", fontSize:'11px', fontWeight:700, letterSpacing:'1.5px', borderRadius:'8px', cursor:'pointer', transition:'all .2s', flexShrink:0 }}
                  >{sendOtpText}</button>
                </div>
                <div className="hint" style={{ color: otpHintColor }}>{otpHint}</div>
              </div>

              <div className="frow">
                <div className="fg">
                  <label>Asset Value (₹)</label>
                  <input type="number" value={fAsset} onChange={e => setFAsset(e.target.value)} placeholder="e.g. 50000" min="0" />
                  <div className="hint">Estimated value of property, vehicle, jewellery, etc.</div>
                </div>
                <div className="fg">
                  <label>Asset Description</label>
                  <input type="text" value={fAssetDesc} onChange={e => setFAssetDesc(e.target.value)} placeholder="e.g. Motorcycle + Household" />
                  <div className="hint">Brief description of assets owned</div>
                </div>
              </div>

              <div className="consent-box">
                <input type="checkbox" checked={consent} onChange={e => setConsent(e.target.checked)} />
                <p>I, the applicant, hereby give my consent to <span>DARCRAYS / Barclays</span> to fetch and verify my data from <span>UIDAI, e-Shram, NFSA, BBPS, TRAI, MGNREGA, DigiLocker</span> and other government portals for the purpose of credit assessment. Data will not be stored beyond this session.</p>
              </div>
            </div>

            <button className="btn-go" onClick={startFlow} style={{ background: themeColor }}>
              FETCH DATA &amp; CHECK ELIGIBILITY
            </button>
          </div>
        )}

        {/* STEP 3: API PROGRESS */}
        {step === 'api' && (
          <div id="api-panel">
            <div className="card">
              <div className="card-title" style={{ color: themeColor }}>
                Fetching Data — {TRACK_NAMES[currentTrack]}
              </div>
              <div className="api-list">
                {apiStepsData.map((s, i) => (
                  <div key={i} className={`astep${s.status==='active'?' active':''}${s.status==='done'?' done':''}`}>
                    <div className="aicon">{s.status === 'done' ? '✓' : s.icon}</div>
                    <div className="ainfo">
                      <div className="aname">{s.name}</div>
                      <div className="adetail">{s.displayDetail}</div>
                    </div>
                    <div className="asp-spin"></div>
                    <div className="asp-stat">{s.displayStat}</div>
                  </div>
                ))}
              </div>
              {showRawData && (
                <div className="raw-data" dangerouslySetInnerHTML={{ __html: rawDataHtml }} />
              )}
            </div>
          </div>
        )}

        {/* STEP 4: RESULT */}
        {step === 'result' && resultData && (() => {
          const { t, sc, band, inc, loan, creditScore, tc, stName } = resultData;
          return (
            <div id="result-panel">
              <div className="card reveal" style={{ borderColor: tc + '33' }}>
                <div className="card-title" style={{ color: tc }}>{TRACK_NAMES[t]} — Eligibility Result</div>

                <CreditBanner creditScore={creditScore} />

                <div className="score-wrap">
                  <div className="bars">
                    {sc.labels.map((lbl, i) => {
                      const pct = Math.round(sc.vals[i] / sc.maxes[i] * 100);
                      return (
                        <div key={i} className="brow">
                          <div className="blbl">{lbl}</div>
                          <div className="btrack">
                            <div className="bfill" data-pct={pct} style={{ background: tc }}></div>
                          </div>
                          <div className="bpts">{sc.vals[i]}/{sc.maxes[i]}</div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div className={`band-pill b${band}`}>BAND {band} &nbsp;—&nbsp; {BAND_CFG[band].label} &nbsp;|&nbsp; DCS {creditScore}</div>

                {!loan.eligible ? (
                  <div className="reject-box">
                    <h3>❌ LOAN APPLICATION REJECTED</h3>
                    <p>Score is <strong>{sc.total}/100</strong> — below minimum threshold of 40 points.<br /><br />
                    <strong>Next Steps:</strong> {tips[t]}</p>
                  </div>
                ) : (
                  <>
                    <div className="loan-grid">
                      <div className="lbox"><div className="lbox-lbl">Max Loan Amount</div><div className="lbox-val hi">₹{loan.principal.toLocaleString('en-IN')}</div><div className="lbox-sub">After interest deduction</div></div>
                      <div className="lbox"><div className="lbox-lbl">Monthly EMI</div><div className="lbox-val">₹{loan.maxEmi.toLocaleString('en-IN')}</div><div className="lbox-sub">40% of monthly income</div></div>
                      <div className="lbox"><div className="lbox-lbl">Loan Duration</div><div className="lbox-val">{loan.months} months</div><div className="lbox-sub">Band {band} tenure</div></div>
                      <div className="lbox"><div className="lbox-lbl">Interest Rate</div><div className="lbox-val">{(loan.rate*100).toFixed(0)}% p.a.</div><div className="lbox-sub">Reducing balance method</div></div>
                      <div className="lbox"><div className="lbox-lbl">Total Interest</div><div className="lbox-val">₹{loan.totalInterest.toLocaleString('en-IN')}</div><div className="lbox-sub">Over full tenure</div></div>
                      <div className="lbox"><div className="lbox-lbl">Total Repayment</div><div className="lbox-val">₹{loan.totalRepay.toLocaleString('en-IN')}</div><div className="lbox-sub">Principal + interest</div></div>
                    </div>
                    <div className="note-box">
                      <span>Income Basis:</span> {inc.basis} &nbsp;|&nbsp; <span>Monthly:</span> {inc.label} &nbsp;|&nbsp; <span>State:</span> {stName}
                    </div>
                    {t === 'T2' && (
                      <div className="note-box" style={{ marginTop:'10px' }}>
                        ⚠️ <span>Farmer Note:</span> Repayment can be structured as harvest-based — 50% after Kharif (Oct), 50% after Rabi (Apr).
                      </div>
                    )}
                  </>
                )}
              </div>
              <button className="btn-back" onClick={resetAll}>← New Application</button>
            </div>
          );
        })()}

      </div>
    </>
  );
}