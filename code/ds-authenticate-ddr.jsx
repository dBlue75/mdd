import { useState, useEffect, useRef } from "react";

// ─── DS AUTHENTICATE BRAND SYSTEM ────────────────────────────────────────────
const DS = {
  teal:    "#028090",
  mint:    "#00A896",
  cream:   "#F5F5F5",
  beige:   "#EEE8DC",
  white:   "#FFFFFF",
  charcoal:"#36454F",
  slate:   "#5C7A83",
  mist:    "#B8CDD1",
  border:  "#D5E4E7",
  red:     "#D9534F",
  amber:   "#F39C12",
  green:   "#27AE60",
  redBg:   "#FDF1F1",
  amberBg: "#FEF8EC",
  greenBg: "#EDF7F2",
};

const CHECKS = [
  { id:"redirect",   label:"URL Redirection",            group:"Website Checks"       },
  { id:"banned",     label:"Banned / Restricted Content", group:"Website Checks"       },
  { id:"bizmodel",   label:"Business Model",             group:"Website Checks"       },
  { id:"mcc",        label:"MCC Alignment",              group:"Website Checks"       },
  { id:"mandatory",  label:"Mandatory Fields",           group:"Website Checks"       },
  { id:"fake",       label:"Fake / Copy Items",          group:"Website Checks"       },
  { id:"multimodel", label:"Business Model Categories",  group:"Website Checks"       },
  { id:"reviews",    label:"Public Reviews",             group:"Public Domain Checks" },
  { id:"traffic",    label:"Search Traffic",             group:"Public Domain Checks" },
  { id:"compliance", label:"Website Compliance",         group:"Public Domain Checks" },
  { id:"negative",   label:"Negative Information",       group:"Public Domain Checks" },
  { id:"ip",         label:"IP / Domain Verification",   group:"Public Domain Checks" },
];

const STATUS_MAP = {
  PASS:     { label:"PASS",          icon:"✓", color:DS.green,   bg:DS.greenBg, border:"#A3D9B8" },
  CAUTION:  { label:"CAUTION",       icon:"!",  color:DS.amber,   bg:DS.amberBg, border:"#F7CC7A" },
  FAIL:     { label:"FAIL",          icon:"✕", color:DS.red,     bg:DS.redBg,   border:"#EBA9A7" },
  CRITICAL: { label:"CRITICAL FAIL", icon:"✕", color:"#B02020",  bg:"#FBEAEA",  border:"#E08080" },
  INFO:     { label:"INFO",          icon:"i",  color:DS.teal,    bg:"#E8F4F6",  border:"#9EC8CE" },
};

const RISK_COLOR = { LOW:DS.green, "MEDIUM-LOW":DS.green, MEDIUM:DS.amber, HIGH:DS.red, CRITICAL:"#B02020" };
const REC_COLOR  = { APPROVE:DS.green, "APPROVE WITH CONDITIONS":DS.amber, DECLINE:DS.red };

function scoreColor(s) {
  if (s <= 300) return DS.red;
  if (s <= 600) return DS.amber;
  return DS.green;
}

const SYSTEM = `You are a senior merchant compliance analyst for DS Authenticate — a BFSI fraud mitigation platform. Perform Visa/Mastercard merchant onboarding due diligence for India.

Respond ONLY with valid JSON matching this exact schema (no markdown, no preamble):

{
  "merchantName": "string",
  "domain": "string",
  "summary": "2-3 sentence executive summary. Confident, data-driven, reassuring tone.",
  "overallRisk": "LOW" | "MEDIUM-LOW" | "MEDIUM" | "HIGH" | "CRITICAL",
  "recommendation": "APPROVE" | "APPROVE WITH CONDITIONS" | "DECLINE",
  "trustScore": <integer 0-1000>,
  "mcc": { "code": "XXXX", "description": "string" },
  "checks": {
    "redirect":   { "status": "PASS"|"CAUTION"|"FAIL"|"CRITICAL"|"INFO", "finding": "one clear sentence" },
    "banned":     { "status": "...", "finding": "..." },
    "bizmodel":   { "status": "...", "finding": "..." },
    "mcc":        { "status": "...", "finding": "..." },
    "mandatory":  { "status": "...", "finding": "..." },
    "fake":       { "status": "...", "finding": "..." },
    "multimodel": { "status": "...", "finding": "..." },
    "reviews":    { "status": "...", "finding": "..." },
    "traffic":    { "status": "...", "finding": "..." },
    "compliance": { "status": "...", "finding": "..." },
    "negative":   { "status": "...", "finding": "..." },
    "ip":         { "status": "...", "finding": "..." }
  },
  "keyFlags": ["3-6 key risk flags or positive signals as short phrases"],
  "conditions": ["onboarding conditions if APPROVE WITH CONDITIONS, else []"]
}

DS Trust Score: 0-300 HIGH RISK (red), 301-600 MEDIUM RISK (amber), 601-1000 LOW RISK (green).
Apply Indian regulatory context: PECA 2019, COTPA 2003, RBI Payment Aggregator Guidelines, Consumer Protection (E-Commerce) Rules 2020, IT Act 2000.`;

// ─── TRUST SCORE GAUGE ────────────────────────────────────────────────────────
function TrustGauge({ score = 0, size = 160 }) {
  const [disp, setDisp] = useState(0);
  const raf = useRef();
  useEffect(() => {
    const start = performance.now(), dur = 1400;
    function step(now) {
      const t = Math.min((now - start) / dur, 1);
      const ease = t < .5 ? 2*t*t : -1+(4-2*t)*t;
      setDisp(Math.round(score * ease));
      if (t < 1) raf.current = requestAnimationFrame(step);
    }
    raf.current = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf.current);
  }, [score]);

  const cx = size/2, cy = size/2, R = size*.38, SW = size*.072;
  const circ = 2*Math.PI*R, arcSpan = circ*.75;
  const pct = Math.min(disp/1000,1), filled = pct*arcSpan;
  const col = scoreColor(score);
  const needleRad = ((-135 + pct*270)*Math.PI)/180;
  const nx = cx + Math.cos(needleRad)*R*.82;
  const ny = cy + Math.sin(needleRad)*R*.82;
  let zOff = 0;
  const zones = [{pct:.30,col:DS.red},{pct:.30,col:DS.amber},{pct:.40,col:DS.green}].map((z,i)=>{
    const len = z.pct*arcSpan;
    const el = <circle key={i} cx={cx} cy={cy} r={R} fill="none" stroke={z.col} strokeWidth={SW*.8}
      strokeOpacity={.22} strokeDasharray={`${len} ${circ-len}`} strokeDashoffset={-zOff}
      strokeLinecap="butt" transform={`rotate(135 ${cx} ${cy})`}/>;
    zOff += len; return el;
  });
  const zoneLabel = disp<=300?"HIGH RISK":disp<=600?"MEDIUM RISK":"LOW RISK";
  return (
    <div style={{display:"flex",flexDirection:"column",alignItems:"center"}}>
      <svg width={size} height={size*.88} viewBox={`0 0 ${size} ${size*.88}`} style={{overflow:"visible"}}>
        <circle cx={cx} cy={cy} r={R} fill="none" stroke={DS.border} strokeWidth={SW}
          strokeDasharray={`${arcSpan} ${circ-arcSpan}`} strokeLinecap="round" transform={`rotate(135 ${cx} ${cy})`}/>
        {zones}
        <circle cx={cx} cy={cy} r={R} fill="none" stroke={col} strokeWidth={SW} strokeLinecap="round"
          strokeDasharray={`${filled} ${circ-filled}`} transform={`rotate(135 ${cx} ${cy})`}
          style={{filter:`drop-shadow(0 0 ${SW*.6}px ${col}60)`,transition:"stroke .1s"}}/>
        <line x1={cx} y1={cy} x2={nx} y2={ny} stroke={DS.charcoal} strokeWidth={size*.018} strokeLinecap="round"/>
        <circle cx={cx} cy={cy} r={size*.04} fill={DS.charcoal}/>
        <circle cx={cx} cy={cy} r={size*.022} fill={DS.white}/>
        <text x={cx} y={cy+R*.42} textAnchor="middle"
          style={{fontFamily:"'Trebuchet MS','Arial Black',sans-serif",fontSize:size*.22,fontWeight:700,fill:col}}>{disp}</text>
        <text x={cx} y={cy+R*.65} textAnchor="middle"
          style={{fontFamily:"Calibri,Arial,sans-serif",fontSize:size*.072,fill:DS.slate,letterSpacing:".12em"}}>/1000</text>
        <text x={size*.07} y={size*.86} style={{fontFamily:"Calibri,Arial,sans-serif",fontSize:size*.068,fill:DS.red}}>0</text>
        <text x={cx-size*.06} y={size*.9} style={{fontFamily:"Calibri,Arial,sans-serif",fontSize:size*.068,fill:DS.amber}}>500</text>
        <text x={size*.83} y={size*.86} style={{fontFamily:"Calibri,Arial,sans-serif",fontSize:size*.068,fill:DS.green}}>1000</text>
      </svg>
      <div style={{marginTop:4,fontSize:10,fontWeight:700,color:col,fontFamily:"'Trebuchet MS',sans-serif",letterSpacing:".1em",textAlign:"center"}}>
        DS TRUST SCORE · {zoneLabel}
      </div>
    </div>
  );
}

// ─── PDF EXPORT ───────────────────────────────────────────────────────────────
function exportPDF(result) {
  const win = window.open("","_blank");
  const passes   = Object.values(result.checks).filter(c=>c.status==="PASS").length;
  const cautions = Object.values(result.checks).filter(c=>c.status==="CAUTION").length;
  const fails    = Object.values(result.checks).filter(c=>["FAIL","CRITICAL"].includes(c.status)).length;
  const sCol  = scoreColor(result.trustScore||0);
  const rCol  = RISK_COLOR[result.overallRisk]||DS.teal;
  const recCol= REC_COLOR[result.recommendation]||DS.teal;
  const rows  = CHECKS.map(ch=>{
    const c=result.checks[ch.id]||{status:"INFO",finding:"—"};
    const s=STATUS_MAP[c.status]||STATUS_MAP.INFO;
    return `<tr>
      <td style="color:#8FA8AF;font-size:10px;padding:8px 10px;border-bottom:1px solid #E8ECEE">${ch.group.replace(" Checks","")}</td>
      <td style="font-weight:600;font-size:11px;padding:8px 10px;border-bottom:1px solid #E8ECEE;color:${DS.charcoal}">${ch.label}</td>
      <td style="padding:8px 10px;border-bottom:1px solid #E8ECEE">
        <span style="display:inline-flex;align-items:center;gap:4px;padding:2px 8px;border-radius:3px;background:${s.bg};color:${s.color};font-weight:700;font-size:9px;font-family:'Trebuchet MS',sans-serif;border:1px solid ${s.border}">${s.icon} ${s.label}</span>
      </td>
      <td style="font-size:11px;color:${DS.charcoal};padding:8px 10px;border-bottom:1px solid #E8ECEE;line-height:1.6">${c.finding}</td>
    </tr>`;
  }).join("");
  const flagRows = (result.keyFlags||[]).map(f=>{
    const isNeg=/ban|illegal|criminal|prohibit|fail|decline|critical|missing|absent|lack|no |unverif/i.test(f);
    const isPos=/pass|valid|certif|verified|authentic|compliant|approve|low risk|established/i.test(f);
    const icon=isNeg?`<span style="color:${DS.red};font-weight:900">✕</span>`:isPos?`<span style="color:${DS.green};font-weight:900">✓</span>`:`<span style="color:${DS.amber}">·</span>`;
    return `<li style="display:flex;gap:8px;font-size:11px;color:${DS.charcoal};margin-bottom:6px;line-height:1.6;list-style:none">${icon}<span>${f}</span></li>`;
  }).join("");
  const conds=(result.conditions||[]).length?`<div style="margin-top:20px;background:${DS.amberBg};border:1.5px solid #F7CC7A;border-radius:6px;padding:16px 20px">
    <div style="font-size:9px;text-transform:uppercase;letter-spacing:.16em;color:${DS.amber};font-family:'Trebuchet MS',sans-serif;margin-bottom:10px;font-weight:700">Conditions for Onboarding</div>
    <ol style="padding-left:18px;margin:0">${result.conditions.map(c=>`<li style="font-size:11px;color:${DS.charcoal};margin-bottom:5px;line-height:1.6">${c}</li>`).join("")}</ol></div>`:"";
  win.document.write(`<!DOCTYPE html><html><head><meta charset="UTF-8"><title>DS Authenticate DDR: ${result.merchantName}</title>
  <style>*{box-sizing:border-box;margin:0;padding:0}body{font-family:Calibri,Arial,sans-serif;background:#fff;color:${DS.charcoal};padding:40px 48px;max-width:1020px;margin:0 auto}
  h1,h2,h3{font-family:'Trebuchet MS','Arial Black',sans-serif}
  .header{background:linear-gradient(135deg,${DS.teal} 0%,${DS.mint} 100%);padding:24px 28px;border-radius:10px;margin-bottom:24px;display:flex;justify-content:space-between;align-items:center}
  .kpis{display:grid;grid-template-columns:repeat(4,1fr);gap:12px;margin-bottom:20px}
  .kpi{border:1px solid ${DS.border};border-radius:8px;padding:14px 16px;border-top:3px solid ${DS.teal};background:${DS.cream}}
  .kpi-label{font-size:8px;text-transform:uppercase;letter-spacing:.16em;color:#8FA8AF;margin-bottom:8px;font-family:'Trebuchet MS',sans-serif;font-weight:700}
  table{width:100%;border-collapse:collapse}thead tr{background:${DS.teal}}
  thead th{color:#fff;padding:9px 10px;text-align:left;font-size:8px;text-transform:uppercase;letter-spacing:.12em;font-family:'Trebuchet MS',sans-serif}
  .sec{font-size:8px;text-transform:uppercase;letter-spacing:.18em;color:${DS.teal};font-family:'Trebuchet MS',sans-serif;font-weight:700;margin:16px 0 8px;padding-bottom:4px;border-bottom:2px solid ${DS.teal}}
  footer{border-top:2px solid ${DS.teal};margin-top:28px;padding-top:12px;font-size:9px;color:#8FA8AF;line-height:1.8}
  @media print{body{padding:20px 24px}}</style></head><body>
  <div class="header">
    <div>
      <div style="font-size:9px;color:rgba(255,255,255,.6);letter-spacing:.2em;text-transform:uppercase;font-family:'Trebuchet MS',sans-serif;margin-bottom:6px">DS Authenticate · Merchant Due Diligence Report</div>
      <h1 style="font-size:26px;color:#fff;margin-bottom:4px">${result.merchantName}</h1>
      <div style="font-size:12px;color:rgba(255,255,255,.65)">${result.domain}</div>
    </div>
    <div style="background:rgba(255,255,255,.12);padding:12px 18px;border-radius:8px;text-align:right">
      <div style="font-family:'Trebuchet MS',sans-serif;font-size:42px;font-weight:700;color:${sCol};line-height:1">${result.trustScore||"—"}</div>
      <div style="font-size:9px;color:rgba(255,255,255,.6);letter-spacing:.12em;margin-top:3px">DS TRUST SCORE / 1000</div>
      <div style="font-size:10px;font-weight:700;color:${sCol};font-family:'Trebuchet MS',sans-serif;margin-top:2px">${(result.trustScore||0)<=300?"HIGH RISK":(result.trustScore||0)<=600?"MEDIUM RISK":"LOW RISK"}</div>
    </div>
  </div>
  <div class="kpis">
    <div class="kpi" style="border-top-color:${rCol}"><div class="kpi-label">Overall Risk</div><div style="font-size:20px;font-weight:700;color:${rCol};font-family:'Trebuchet MS',sans-serif">${result.overallRisk}</div></div>
    <div class="kpi" style="border-top-color:${recCol}"><div class="kpi-label">Recommendation</div><div style="font-size:14px;font-weight:700;color:${recCol};font-family:'Trebuchet MS',sans-serif;line-height:1.2">${result.recommendation}</div></div>
    <div class="kpi"><div class="kpi-label">MCC</div><div style="font-size:22px;font-weight:700;color:${DS.teal};font-family:'Trebuchet MS',sans-serif">${result.mcc?.code||"—"}</div><div style="font-size:9px;color:#8FA8AF;margin-top:3px">${result.mcc?.description||""}</div></div>
    <div class="kpi"><div class="kpi-label">Checks</div><div style="font-family:'Trebuchet MS',sans-serif;font-size:12px;font-weight:700;margin-top:4px"><span style="color:${DS.green}">${passes}✓</span> <span style="color:${DS.amber}">${cautions}!</span> <span style="color:${DS.red}">${fails}✕</span></div></div>
  </div>
  <div class="sec">Executive Summary</div>
  <div style="background:${DS.cream};border-left:4px solid ${DS.teal};padding:14px 18px;margin-bottom:18px;border-radius:0 6px 6px 0;font-size:12px;line-height:1.8">${result.summary}</div>
  <div class="sec">Key Signals</div>
  <ul style="padding:0;margin:0 0 4px">${flagRows}</ul>
  <div class="sec">Compliance Check Matrix</div>
  <table><thead><tr><th style="width:80px">Group</th><th style="width:170px">Parameter</th><th style="width:110px">Status</th><th>Finding</th></tr></thead><tbody>${rows}</tbody></table>
  ${conds}
  <footer>Report generated ${new Date().toLocaleDateString("en-IN",{day:"2-digit",month:"long",year:"numeric"})} · DS Authenticate Merchant Intelligence Platform · BFSI India · AI-assisted public domain analysis. Not legal/financial advice. Independent KYC/AML and legal review required before onboarding.</footer>
  <script>window.onload=()=>window.print()</script></body></html>`);
  win.document.close();
}

// ─── MAIN APP ─────────────────────────────────────────────────────────────────
export default function App() {
  const [url,     setUrl]     = useState("");
  const [loading, setLoading] = useState(false);
  const [result,  setResult]  = useState(null);
  const [error,   setError]   = useState("");
  const [tick,    setTick]    = useState(0);

  useEffect(()=>{
    if (!loading) return;
    const t = setInterval(()=>setTick(v=>v+1),700);
    return ()=>clearInterval(t);
  },[loading]);

  const runCheck = async () => {
    const q = url.trim();
    if (!q||loading) return;
    setLoading(true); setResult(null); setError("");
    try {
      const res  = await fetch("https://api.anthropic.com/v1/messages",{
        method:"POST", headers:{"Content-Type":"application/json"},
        body:JSON.stringify({ model:"claude-sonnet-4-20250514", max_tokens:1000, system:SYSTEM,
          messages:[{role:"user",content:`Run full merchant due diligence on: ${q}`}] }),
      });
      const data  = await res.json();
      const raw   = data.content?.find(b=>b.type==="text")?.text||"";
      setResult(JSON.parse(raw.replace(/```json|```/g,"").trim()));
    } catch { setError("Analysis failed — verify the URL and try again."); }
    finally  { setLoading(false); }
  };

  const passes   = result?Object.values(result.checks).filter(c=>c.status==="PASS").length:0;
  const cautions = result?Object.values(result.checks).filter(c=>c.status==="CAUTION").length:0;
  const fails    = result?Object.values(result.checks).filter(c=>["FAIL","CRITICAL"].includes(c.status)).length:0;
  const SCAN_MSGS=["Fetching domain signals…","Applying BFSI regulatory ruleset…","Running 12-point compliance matrix…","Checking public domain signals…","Computing DS Trust Score…","Generating risk assessment…"];
  const groups   =["Website Checks","Public Domain Checks"];

  return (
    <div style={{minHeight:"100vh",background:DS.cream,color:DS.charcoal,fontFamily:"Calibri,Arial,sans-serif",display:"flex",flexDirection:"column"}}>
      <style>{`
        *{box-sizing:border-box} html,body{margin:0;padding:0}
        ::-webkit-scrollbar{width:5px} ::-webkit-scrollbar-thumb{background:${DS.border};border-radius:3px}
        input::placeholder{color:${DS.mist}} input:focus{outline:none}
        @keyframes fadeUp{from{opacity:0;transform:translateY(16px)}to{opacity:1;transform:translateY(0)}}
        @keyframes shimmer{0%{background-position:-400px 0}100%{background-position:400px 0}}
        .fade-in{animation:fadeUp .5s cubic-bezier(.22,1,.36,1) both}
        .skel{background:linear-gradient(90deg,${DS.border} 25%,#E8ECEE 50%,${DS.border} 75%);background-size:400px 100%;animation:shimmer 1.4s ease infinite;border-radius:4px}
        .run-btn:hover:not([disabled]){background:${DS.mint}!important;box-shadow:0 4px 20px rgba(0,168,150,.35)!important}
        .run-btn:disabled{opacity:.5;cursor:not-allowed}
        .check-row:hover{background:#EAF5F7!important}
        .export-btn:hover{background:${DS.teal}!important;color:#fff!important}
        .quick-url:hover{border-color:rgba(255,255,255,.6)!important;background:rgba(255,255,255,.2)!important}
        .kpi-card{transition:box-shadow .2s} .kpi-card:hover{box-shadow:0 4px 20px rgba(2,128,144,.12)}
        .feature-card:hover{border-color:${DS.teal}!important;box-shadow:0 4px 16px rgba(2,128,144,.12)}
      `}</style>

      {/* TOPBAR */}
      <header style={{background:DS.teal,padding:"0 32px",height:58,display:"flex",alignItems:"center",position:"sticky",top:0,zIndex:100,boxShadow:"0 2px 16px rgba(2,128,144,.3)"}}>
        <div style={{display:"flex",alignItems:"center",gap:12}}>
          <div style={{width:36,height:36,borderRadius:"50%",background:"rgba(255,255,255,.14)",display:"flex",alignItems:"center",justifyContent:"center"}}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2.2"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>
          </div>
          <div>
            <div style={{fontFamily:"'Trebuchet MS','Arial Black',sans-serif",fontSize:16,fontWeight:700,color:"#fff",lineHeight:1}}>DS Authenticate</div>
            <div style={{fontSize:9,color:"rgba(255,255,255,.5)",letterSpacing:".2em",textTransform:"uppercase",marginTop:2}}>Merchant Intelligence Platform</div>
          </div>
        </div>
        <div style={{marginLeft:36,display:"flex",gap:4}}>
          {["Due Diligence","Trust Score","Risk Intel"].map((n,i)=>(
            <div key={n} style={{padding:"5px 14px",borderRadius:20,background:i===0?"rgba(255,255,255,.18)":"transparent",fontSize:11,color:i===0?"#fff":"rgba(255,255,255,.5)",fontFamily:"'Trebuchet MS',sans-serif",fontWeight:i===0?700:400,cursor:"pointer"}}>
              {n}
            </div>
          ))}
        </div>
        <div style={{marginLeft:"auto",display:"flex",alignItems:"center",gap:6,padding:"4px 12px",background:"rgba(255,255,255,.1)",borderRadius:20}}>
          <div style={{width:6,height:6,borderRadius:"50%",background:DS.mint,boxShadow:`0 0 8px ${DS.mint}`}}/>
          <span style={{fontSize:9,color:"rgba(255,255,255,.6)",letterSpacing:".14em",textTransform:"uppercase",fontFamily:"'Trebuchet MS',sans-serif"}}>Live · India BFSI</span>
        </div>
      </header>

      {/* HERO */}
      <div style={{background:`linear-gradient(150deg,${DS.teal} 0%,${DS.mint} 100%)`,padding:"44px 40px 40px",position:"relative",overflow:"hidden"}}>
        <div style={{position:"absolute",right:-80,top:-80,width:320,height:320,borderRadius:"50%",background:"rgba(255,255,255,.05)",pointerEvents:"none"}}/>
        <div style={{position:"absolute",right:80,bottom:-100,width:200,height:200,borderRadius:"50%",background:"rgba(255,255,255,.04)",pointerEvents:"none"}}/>
        <div style={{position:"relative",zIndex:1,maxWidth:920,margin:"0 auto"}}>
          <div style={{fontSize:10,color:"rgba(255,255,255,.55)",letterSpacing:".22em",textTransform:"uppercase",marginBottom:10,fontFamily:"'Trebuchet MS',sans-serif"}}>
            BFSI Fraud Mitigation · Smart Detection · 360-Degree View
          </div>
          <h1 style={{fontFamily:"'Trebuchet MS','Arial Black',sans-serif",fontSize:38,fontWeight:700,color:"#fff",margin:"0 0 12px",letterSpacing:"-.02em",lineHeight:1.15}}>
            Merchant Due Diligence
          </h1>
          <p style={{margin:"0 0 28px",fontSize:15,color:"rgba(255,255,255,.72)",lineHeight:1.65,maxWidth:520}}>
            Risk-based decisions for Visa/Mastercard onboarding. Powered by DS Trust Score — just a domain name.
          </p>
          {/* Search */}
          <div style={{display:"flex",background:DS.white,borderRadius:10,boxShadow:"0 8px 40px rgba(0,0,0,.2)",overflow:"hidden",maxWidth:700}}>
            <div style={{padding:"0 18px",display:"flex",alignItems:"center",color:DS.mist}}>
              <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <circle cx="11" cy="11" r="8"/><path d="m21 21-4.35-4.35"/>
              </svg>
            </div>
            <input value={url} onChange={e=>setUrl(e.target.value)} onKeyDown={e=>e.key==="Enter"&&runCheck()}
              placeholder="https://merchant-website.com"
              style={{flex:1,background:"transparent",border:"none",color:DS.charcoal,fontSize:14,fontFamily:"Calibri,Arial,sans-serif",padding:"18px 0",letterSpacing:".01em"}}/>
            <button className="run-btn" onClick={runCheck} disabled={loading}
              style={{padding:"0 32px",background:loading?DS.mist:DS.teal,color:"#fff",border:"none",cursor:"pointer",fontSize:11,fontFamily:"'Trebuchet MS',sans-serif",fontWeight:700,letterSpacing:".12em",textTransform:"uppercase",transition:"all .2s",minWidth:160}}>
              {loading?"Scanning…":"Run Check →"}
            </button>
          </div>
          {/* Quick URLs */}
          <div style={{marginTop:14,display:"flex",alignItems:"center",gap:8,flexWrap:"wrap"}}>
            <span style={{fontSize:11,color:"rgba(255,255,255,.45)",fontFamily:"'Trebuchet MS',sans-serif",letterSpacing:".08em"}}>TRY:</span>
            {["dailyobjects.com","vapemaster.in","flipkart.com","razorpay.com"].map(d=>(
              <button key={d} className="quick-url" onClick={()=>setUrl("https://"+d)}
                style={{padding:"4px 12px",background:"rgba(255,255,255,.12)",border:"1px solid rgba(255,255,255,.2)",borderRadius:4,fontSize:11,color:"rgba(255,255,255,.75)",cursor:"pointer",fontFamily:"Calibri,Arial,sans-serif",transition:"all .2s"}}>
                {d}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* BODY */}
      <main style={{flex:1,padding:"32px 24px 56px",maxWidth:980,margin:"0 auto",width:"100%"}}>

        {error&&(
          <div style={{background:DS.redBg,border:`1.5px solid #EBA9A7`,borderRadius:8,padding:"12px 16px",marginBottom:20,display:"flex",alignItems:"center",gap:10}}>
            <span style={{color:DS.red,fontWeight:700,fontSize:16}}>✕</span>
            <span style={{fontSize:13,color:DS.red}}>{error}</span>
          </div>
        )}

        {/* SCANNING */}
        {loading&&(
          <div>
            <div style={{display:"flex",alignItems:"center",gap:12,marginBottom:24}}>
              <div style={{display:"flex",gap:5}}>
                {[0,1,2].map(i=><div key={i} className="skel" style={{width:9,height:9,borderRadius:"50%",animationDelay:`${i*.2}s`}}/>)}
              </div>
              <span style={{fontSize:13,color:DS.teal,fontFamily:"'Trebuchet MS',sans-serif",fontWeight:600,letterSpacing:".06em"}}>
                {SCAN_MSGS[tick%SCAN_MSGS.length]}
              </span>
            </div>
            <div style={{display:"grid",gridTemplateColumns:"1fr 1fr 1fr auto",gap:12,marginBottom:16}}>
              {[1,1,1].map((_,i)=>(
                <div key={i} style={{background:DS.white,border:`1px solid ${DS.border}`,borderRadius:8,padding:"16px 18px"}}>
                  <div className="skel" style={{height:9,width:"50%",marginBottom:14}}/><div className="skel" style={{height:22,width:"70%",marginBottom:8}}/><div className="skel" style={{height:10,width:"40%"}}/>
                </div>
              ))}
              <div style={{background:DS.white,border:`1px solid ${DS.border}`,borderRadius:8,padding:16,display:"flex",alignItems:"center",justifyContent:"center",minWidth:170}}>
                <div className="skel" style={{width:120,height:120,borderRadius:"50%"}}/>
              </div>
            </div>
            <div style={{display:"flex",flexDirection:"column",gap:10}}>
              {[85,70,90,60,78,65,80].map((w,i)=><div key={i} className="skel" style={{height:13,width:`${w}%`,animationDelay:`${i*.08}s`}}/>)}
            </div>
          </div>
        )}

        {/* EMPTY STATE */}
        {!result&&!loading&&(
          <div className="fade-in">
            <h2 style={{fontFamily:"'Trebuchet MS',sans-serif",fontSize:22,fontWeight:700,color:DS.teal,marginBottom:6}}>360-Degree Merchant Intelligence</h2>
            <p style={{fontSize:14,color:DS.slate,lineHeight:1.7,marginBottom:28,maxWidth:560}}>
              Paste any merchant URL above to run a comprehensive 12-point due diligence check. DS Authenticate delivers smart detection and risk-based decisions for your BFSI onboarding pipeline.
            </p>
            <div style={{display:"grid",gridTemplateColumns:"repeat(4,1fr)",gap:14,marginBottom:24}}>
              {[
                {icon:<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>,title:"Legal Screening",body:"PECA 2019 · COTPA · RBI Payment Guidelines"},
                {icon:<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2"><path d="M9 11l3 3L22 4"/><path d="M21 12v7a2 2 0 01-2 2H5a2 2 0 01-2-2V5a2 2 0 012-2h11"/></svg>,title:"12-Point Check",body:"Website + Public Domain full coverage"},
                {icon:<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2"><circle cx="12" cy="12" r="10"/><path d="M12 8v4l3 3"/></svg>,title:"DS Trust Score",body:"0–1000 gauge with Red · Amber · Green zones"},
                {icon:<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2"><path d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8z"/><polyline points="14 2 14 8 20 8"/></svg>,title:"PDF DDR Report",body:"Print-ready due diligence report export"},
              ].map((x,i)=>(
                <div key={i} className="feature-card" style={{background:DS.white,border:`1px solid ${DS.border}`,borderRadius:10,padding:"20px 18px",borderTop:`3px solid ${DS.teal}`,transition:"all .2s",cursor:"default"}}>
                  <div style={{width:38,height:38,borderRadius:"50%",background:DS.teal,display:"flex",alignItems:"center",justifyContent:"center",marginBottom:14}}>{x.icon}</div>
                  <div style={{fontFamily:"'Trebuchet MS',sans-serif",fontSize:14,fontWeight:700,color:DS.teal,marginBottom:6}}>{x.title}</div>
                  <div style={{fontSize:12,color:DS.slate,lineHeight:1.6}}>{x.body}</div>
                </div>
              ))}
            </div>
            {/* Score zone legend */}
            <div style={{background:DS.white,border:`1px solid ${DS.border}`,borderRadius:10,padding:"18px 22px",display:"flex",alignItems:"center",gap:0,flexWrap:"wrap"}}>
              <div style={{fontSize:10,color:DS.slate,letterSpacing:".14em",textTransform:"uppercase",fontFamily:"'Trebuchet MS',sans-serif",fontWeight:700,marginRight:20}}>DS Trust Score Zones</div>
              {[[DS.red,"0–300","HIGH RISK"],[DS.amber,"301–600","MEDIUM RISK"],[DS.green,"601–1000","LOW RISK"]].map(([col,range,label])=>(
                <div key={label} style={{display:"flex",alignItems:"center",gap:8,marginRight:24,padding:"4px 0"}}>
                  <div style={{width:11,height:11,borderRadius:"50%",background:col,boxShadow:`0 0 8px ${col}60`}}/>
                  <span style={{fontSize:13,fontWeight:700,color:col,fontFamily:"'Trebuchet MS',sans-serif"}}>{range}</span>
                  <span style={{fontSize:11,color:DS.slate}}>{label}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* RESULTS */}
        {result&&!loading&&(
          <div className="fade-in">
            {/* Merchant header */}
            <div style={{display:"flex",alignItems:"flex-start",justifyContent:"space-between",marginBottom:18}}>
              <div>
                <div style={{fontSize:10,color:DS.slate,letterSpacing:".16em",textTransform:"uppercase",fontFamily:"'Trebuchet MS',sans-serif",marginBottom:4}}>Merchant Under Review</div>
                <h2 style={{fontFamily:"'Trebuchet MS','Arial Black',sans-serif",fontSize:26,fontWeight:700,color:DS.teal,margin:0,lineHeight:1}}>{result.merchantName}</h2>
                <div style={{fontSize:12,color:DS.slate,marginTop:4}}>{result.domain}</div>
              </div>
              <button className="export-btn" onClick={()=>exportPDF(result)}
                style={{display:"flex",alignItems:"center",gap:7,padding:"10px 20px",background:DS.white,border:`1.5px solid ${DS.teal}`,borderRadius:6,color:DS.teal,cursor:"pointer",fontSize:11,fontFamily:"'Trebuchet MS',sans-serif",fontWeight:700,letterSpacing:".1em",textTransform:"uppercase",transition:"all .2s"}}>
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>
                Export PDF
              </button>
            </div>

            {/* KPI + Gauge */}
            <div style={{display:"grid",gridTemplateColumns:"1fr 1fr 1fr 190px",gap:12,marginBottom:14}}>
              {[
                {label:"Overall Risk",    value:result.overallRisk,     col:RISK_COLOR[result.overallRisk]||DS.teal, large:true, sub:null},
                {label:"Verdict",         value:result.recommendation,  col:REC_COLOR[result.recommendation]||DS.teal, large:false, sub:null},
                {label:"Recommended MCC", value:result.mcc?.code||"—",  col:DS.teal, large:true, sub:result.mcc?.description},
              ].map((k,i)=>(
                <div key={i} className="kpi-card" style={{background:DS.white,border:`1px solid ${DS.border}`,borderTop:`3px solid ${k.col}`,borderRadius:8,padding:"16px 18px"}}>
                  <div style={{fontSize:9,color:DS.slate,letterSpacing:".16em",textTransform:"uppercase",fontFamily:"'Trebuchet MS',sans-serif",fontWeight:700,marginBottom:10}}>{k.label}</div>
                  <div style={{fontSize:k.large?22:15,fontWeight:700,color:k.col,fontFamily:"'Trebuchet MS',sans-serif",lineHeight:1.2}}>{k.value}</div>
                  {k.sub&&<div style={{fontSize:10,color:DS.slate,marginTop:5}}>{k.sub}</div>}
                </div>
              ))}
              <div className="kpi-card" style={{background:DS.white,border:`1px solid ${DS.border}`,borderTop:`3px solid ${scoreColor(result.trustScore||0)}`,borderRadius:8,padding:"12px",display:"flex",alignItems:"center",justifyContent:"center"}}>
                <TrustGauge score={result.trustScore||0} size={158}/>
              </div>
            </div>

            {/* Score band */}
            <div style={{display:"flex",gap:10,marginBottom:14}}>
              {[{n:passes,l:"Pass",c:DS.green,bg:DS.greenBg},{n:cautions,l:"Caution",c:DS.amber,bg:DS.amberBg},{n:fails,l:"Fail / Critical",c:DS.red,bg:DS.redBg}].map((s,i)=>(
                <div key={i} style={{flex:Math.max(s.n,.4),background:s.bg,border:`1.5px solid ${s.c}40`,borderRadius:8,padding:"10px 16px",display:"flex",alignItems:"center",gap:12}}>
                  <span style={{fontSize:30,fontWeight:700,color:s.c,fontFamily:"'Trebuchet MS',sans-serif",lineHeight:1}}>{s.n}</span>
                  <span style={{fontSize:10,color:s.c,letterSpacing:".1em",fontFamily:"'Trebuchet MS',sans-serif",fontWeight:700}}>{s.l.toUpperCase()}</span>
                </div>
              ))}
            </div>

            {/* Summary + Flags */}
            <div style={{display:"grid",gridTemplateColumns:"1fr 300px",gap:12,marginBottom:14}}>
              <div style={{background:DS.white,border:`1px solid ${DS.border}`,borderLeft:`4px solid ${DS.teal}`,borderRadius:"0 8px 8px 0",padding:"18px 22px"}}>
                <div style={{fontSize:10,color:DS.teal,letterSpacing:".16em",textTransform:"uppercase",fontFamily:"'Trebuchet MS',sans-serif",fontWeight:700,marginBottom:10}}>Executive Summary</div>
                <p style={{margin:0,fontSize:14,color:DS.charcoal,lineHeight:1.85}}>{result.summary}</p>
              </div>
              <div style={{background:DS.white,border:`1px solid ${DS.border}`,borderRadius:8,padding:"18px 20px"}}>
                <div style={{fontSize:10,color:DS.teal,letterSpacing:".16em",textTransform:"uppercase",fontFamily:"'Trebuchet MS',sans-serif",fontWeight:700,marginBottom:12}}>Key Signals</div>
                {(result.keyFlags||[]).map((f,i)=>{
                  const isNeg=/ban|illegal|criminal|prohibit|fail|decline|critical|missing|absent|lack|no |unverif/i.test(f);
                  const isPos=/pass|valid|certif|verified|authentic|compliant|approve|low risk|established/i.test(f);
                  const icon=isNeg?"✕":isPos?"✓":"·";
                  const col=isNeg?DS.red:isPos?DS.green:DS.amber;
                  return (
                    <div key={i} style={{display:"flex",gap:10,alignItems:"flex-start",marginBottom:8,padding:"7px 10px",background:DS.cream,borderRadius:5}}>
                      <span style={{fontWeight:900,color:col,fontSize:13,lineHeight:1.5,flexShrink:0}}>{icon}</span>
                      <span style={{fontSize:12,color:DS.charcoal,lineHeight:1.6}}>{f}</span>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Check Matrix */}
            {groups.map(group=>(
              <div key={group} style={{marginBottom:14}}>
                <div style={{display:"flex",alignItems:"center",gap:12,marginBottom:10}}>
                  <div style={{width:32,height:32,borderRadius:"50%",background:DS.teal,display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0}}>
                    {group==="Website Checks"
                      ?<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2"><circle cx="12" cy="12" r="10"/><line x1="2" y1="12" x2="22" y2="12"/><path d="M12 2a15.3 15.3 0 014 10 15.3 15.3 0 01-4 10 15.3 15.3 0 01-4-10 15.3 15.3 0 014-10z"/></svg>
                      :<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.35-4.35"/></svg>
                    }
                  </div>
                  <div>
                    <div style={{fontFamily:"'Trebuchet MS',sans-serif",fontSize:15,fontWeight:700,color:DS.teal}}>{group}</div>
                    <div style={{fontSize:10,color:DS.slate}}>{CHECKS.filter(c=>c.group===group).length} parameters evaluated</div>
                  </div>
                  <div style={{flex:1,height:1,background:DS.border,marginLeft:8}}/>
                </div>
                <div style={{background:DS.white,border:`1px solid ${DS.border}`,borderRadius:10,overflow:"hidden"}}>
                  <div style={{display:"grid",gridTemplateColumns:"210px 130px 1fr",background:DS.teal}}>
                    {["Check Parameter","Status","Finding"].map(h=>(
                      <div key={h} style={{padding:"10px 14px",fontSize:9,color:"#fff",fontFamily:"'Trebuchet MS',sans-serif",fontWeight:700,letterSpacing:".14em",textTransform:"uppercase"}}>{h}</div>
                    ))}
                  </div>
                  {CHECKS.filter(c=>c.group===group).map((ch,idx,arr)=>{
                    const c=result.checks[ch.id]||{status:"INFO",finding:"—"};
                    const sm=STATUS_MAP[c.status]||STATUS_MAP.INFO;
                    return (
                      <div key={ch.id} className="check-row" style={{display:"grid",gridTemplateColumns:"210px 130px 1fr",borderBottom:idx<arr.length-1?`1px solid ${DS.border}`:"none",background:idx%2===0?DS.white:DS.cream,transition:"background .15s"}}>
                        <div style={{padding:"12px 14px",fontSize:13,fontWeight:600,color:DS.charcoal,borderRight:`1px solid ${DS.border}`,display:"flex",alignItems:"center"}}>{ch.label}</div>
                        <div style={{padding:"12px 14px",borderRight:`1px solid ${DS.border}`,display:"flex",alignItems:"center"}}>
                          <span style={{display:"inline-flex",alignItems:"center",gap:5,padding:"3px 9px",borderRadius:4,background:sm.bg,color:sm.color,border:`1px solid ${sm.border}`,fontSize:9,fontWeight:700,fontFamily:"'Trebuchet MS',sans-serif",letterSpacing:".08em"}}>
                            {sm.icon} {sm.label}
                          </span>
                        </div>
                        <div style={{padding:"12px 14px",fontSize:13,color:DS.charcoal,lineHeight:1.65,display:"flex",alignItems:"center"}}>{c.finding}</div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}

            {/* Conditions */}
            {(result.conditions||[]).length>0&&(
              <div style={{background:DS.amberBg,border:`1.5px solid #F7CC7A`,borderRadius:10,padding:"18px 22px",marginBottom:16}}>
                <div style={{display:"flex",alignItems:"center",gap:10,marginBottom:12}}>
                  <div style={{width:32,height:32,borderRadius:"50%",background:DS.amber,display:"flex",alignItems:"center",justifyContent:"center"}}>
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2.5"><path d="M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>
                  </div>
                  <div style={{fontFamily:"'Trebuchet MS',sans-serif",fontSize:15,fontWeight:700,color:DS.amber}}>Conditions for Onboarding</div>
                </div>
                {result.conditions.map((c,i)=>(
                  <div key={i} style={{display:"flex",gap:10,fontSize:13,color:DS.charcoal,lineHeight:1.7,marginBottom:8,padding:"8px 12px",background:"rgba(255,255,255,.5)",borderRadius:6}}>
                    <span style={{fontWeight:700,color:DS.amber,fontFamily:"'Trebuchet MS',sans-serif",flexShrink:0}}>{i+1}.</span>
                    <span>{c}</span>
                  </div>
                ))}
              </div>
            )}

            <div style={{display:"flex",justifyContent:"flex-end",paddingTop:4}}>
              <button className="export-btn" onClick={()=>exportPDF(result)}
                style={{display:"flex",alignItems:"center",gap:8,padding:"12px 28px",background:DS.white,border:`1.5px solid ${DS.teal}`,borderRadius:8,color:DS.teal,cursor:"pointer",fontSize:11,fontFamily:"'Trebuchet MS',sans-serif",fontWeight:700,letterSpacing:".12em",textTransform:"uppercase",transition:"all .2s",boxShadow:"0 2px 12px rgba(2,128,144,.1)"}}>
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>
                Export PDF Report
              </button>
            </div>
          </div>
        )}
      </main>

      {/* FOOTER */}
      <footer style={{background:DS.teal,padding:"16px 32px",display:"flex",justifyContent:"space-between",alignItems:"center"}}>
        <div style={{display:"flex",alignItems:"center",gap:10}}>
          <div style={{width:24,height:24,borderRadius:"50%",background:"rgba(255,255,255,.14)",display:"flex",alignItems:"center",justifyContent:"center"}}>
            <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2.5"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>
          </div>
          <span style={{fontSize:10,color:"rgba(255,255,255,.5)",letterSpacing:".14em",textTransform:"uppercase",fontFamily:"'Trebuchet MS',sans-serif"}}>
            DS Authenticate · Merchant Intelligence Platform · BFSI India
          </span>
        </div>
        <span style={{fontSize:9,color:"rgba(255,255,255,.3)",fontFamily:"'Trebuchet MS',sans-serif",letterSpacing:".1em"}}>
          DS TRUST SCORE™ · Smart Detection · Risk-Based Decisions
        </span>
      </footer>
    </div>
  );
}
