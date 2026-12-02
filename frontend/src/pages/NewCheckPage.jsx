import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { checksAPI, casesAPI } from '../services/api';
import { THEME, CHECKS, STATUS_MAP, RISK_COLOR, REC_COLOR, GROUP_META } from '../constants/checks';

// NewCheckPage-only extension to THEME palette
const beige = '#EEE8DC';

const SCAN_MSGS = ['Fetching domain signals…','Applying BFSI regulatory ruleset…','Running compliance matrix…','Checking public domain signals…','Generating risk assessment…'];

export default function NewCheckPage() {
  const [url,               setUrl]               = useState('');
  const [loading,           setLoading]           = useState(false);
  const [result,            setResult]            = useState(null);
  const [caseId,            setCaseId]            = useState(null);
  const [error,             setError]             = useState('');
  const [tick,              setTick]              = useState(0);
  const [enableMonitoring,  setEnableMonitoring]  = useState(false);
  const [activeCheck,       setActiveCheck]       = useState(null); // check detail modal
  const navigate                                  = useNavigate();
  const pollRef                                   = useRef(null);

  const groups = ['Website Checks', 'Public Domain Checks', 'Additional Checks'];

  useEffect(() => {
    if (!loading) return;
    const t = setInterval(() => setTick(v => v+1), 700);
    return () => clearInterval(t);
  }, [loading]);

  // Cleanup poll on unmount
  useEffect(() => () => { if (pollRef.current) clearInterval(pollRef.current); }, []);

  async function runCheck() {
    const q = url.trim();
    if (!q || loading) return;
    setLoading(true); setResult(null); setError(''); setCaseId(null);

    try {
      // Submit to backend
      const submitRes = await checksAPI.submit(q, enableMonitoring);
      const { caseId } = submitRes.data;
      setCaseId(caseId);

      // Poll for completion
      await new Promise((resolve, reject) => {
        let attempts = 0;
        const MAX_ATTEMPTS = 60; // 5 min at 5s interval
        pollRef.current = setInterval(async () => {
          attempts++;
          try {
            const res  = await casesAPI.get(caseId);
            const data = res.data;
            if (data.status === 'completed') {
              clearInterval(pollRef.current);
              setResult(data.full_result_json);
              resolve();
            } else if (data.status === 'failed') {
              clearInterval(pollRef.current);
              reject(new Error(data.error_message || 'Analysis failed'));
            } else if (attempts >= MAX_ATTEMPTS) {
              clearInterval(pollRef.current);
              reject(new Error('Analysis timed out'));
            }
          } catch (pollErr) {
            clearInterval(pollRef.current);
            reject(pollErr);
          }
        }, 5000);
      });

    } catch (err) {
      setError(err.response?.data?.error || err.message || 'Something went wrong. Please try again.');
    } finally {
      setLoading(false);
    }
  }

  function exportPDF() {
    if (caseId) window.open(casesAPI.pdfUrl(caseId), '_blank');
  }

  const passes      = result?Object.values(result.checks||{}).filter(c=>c.status==='PASS').length:0;
  const cautions    = result?Object.values(result.checks||{}).filter(c=>c.status==='CAUTION').length:0;
  const fails       = result?Object.values(result.checks||{}).filter(c=>['FAIL','CRITICAL'].includes(c.status)).length:0;
  const resultGroups = ['Website Checks','Public Domain Checks','Additional Checks'];
  // Results store the verdict as suggested_disposition; older ones used recommendation.
  const disposition = result?.suggested_disposition || result?.recommendation;

  return (
    <div style={{color:THEME.charcoal,fontFamily:'Calibri,Arial,sans-serif',display:'flex',flexDirection:'column'}}>
      <style>{`
        *{box-sizing:border-box}
        input::placeholder{color:${THEME.mist}} input:focus{outline:none}
        @keyframes fadeUp{from{opacity:0;transform:translateY(16px)}to{opacity:1;transform:translateY(0)}}
        @keyframes shimmer{0%{background-position:-400px 0}100%{background-position:400px 0}}
        .fade-in{animation:fadeUp .5s cubic-bezier(.22,1,.36,1) both}
        .skel{background:linear-gradient(90deg,${THEME.border} 25%,#E8ECEE 50%,${THEME.border} 75%);background-size:400px 100%;animation:shimmer 1.4s ease infinite;border-radius:4px}
        .run-btn:hover:not([disabled]){background:${THEME.mint}!important;box-shadow:0 4px 20px rgba(0,168,150,.35)!important}
        .run-btn:disabled{opacity:.5;cursor:not-allowed}
        .check-row:hover{background:#EAF5F7!important}
        .export-btn:hover{background:${THEME.teal}!important;color:#fff!important}
        .quick-url:hover{border-color:rgba(255,255,255,.6)!important;background:rgba(255,255,255,.2)!important}
        .kpi-card{transition:box-shadow .2s} .kpi-card:hover{box-shadow:0 4px 20px rgba(2,128,144,.12)}
        .check-tile:hover{border-color:${THEME.teal}!important;box-shadow:0 4px 16px rgba(2,128,144,.14)!important;transform:translateY(-2px)}
      `}</style>

      {/* Hero / search */}
      <div style={{background:`linear-gradient(150deg,${THEME.teal} 0%,${THEME.mint} 100%)`,padding:'44px 40px 40px',position:'relative',overflow:'hidden'}}>
        <div style={{position:'absolute',right:-80,top:-80,width:320,height:320,borderRadius:'50%',background:'rgba(255,255,255,.05)',pointerEvents:'none'}}/>
        <div style={{position:'relative',zIndex:1,maxWidth:920,margin:'0 auto'}}>
          <div style={{fontSize:10,color:'rgba(255,255,255,.55)',letterSpacing:'.22em',textTransform:'uppercase',marginBottom:10,fontFamily:"'Trebuchet MS',sans-serif"}}>
            BFSI Fraud Mitigation · Smart Detection · 360-Degree View
          </div>
          <h1 style={{fontFamily:"'Trebuchet MS','Arial Black',sans-serif",fontSize:38,fontWeight:700,color:'#fff',margin:'0 0 12px',lineHeight:1.15}}>
            Merchant Due Diligence
          </h1>
          <p style={{margin:'0 0 28px',fontSize:15,color:'rgba(255,255,255,.72)',lineHeight:1.65,maxWidth:520}}>
            Risk-based decisions for Visa/Mastercard onboarding. AI-powered compliance check — just a domain name.
          </p>
          <div style={{display:'flex',background:THEME.white,borderRadius:10,boxShadow:'0 8px 40px rgba(0,0,0,.2)',overflow:'hidden',maxWidth:700}}>
            <div style={{padding:'0 18px',display:'flex',alignItems:'center',color:THEME.mist}}>
              <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.35-4.35"/></svg>
            </div>
            <input value={url} onChange={e=>setUrl(e.target.value)} onKeyDown={e=>e.key==='Enter'&&runCheck()}
              placeholder="https://merchant-website.com"
              style={{flex:1,background:'transparent',border:'none',color:THEME.charcoal,fontSize:14,fontFamily:'Calibri,Arial,sans-serif',padding:'18px 0'}}/>
            <button className="run-btn" onClick={runCheck} disabled={loading}
              style={{padding:'0 32px',background:loading?THEME.mist:THEME.teal,color:'#fff',border:'none',cursor:'pointer',fontSize:11,fontFamily:"'Trebuchet MS',sans-serif",fontWeight:700,letterSpacing:'.12em',textTransform:'uppercase',transition:'all .2s',minWidth:160}}>
              {loading?'Scanning…':'Run Check →'}
            </button>
          </div>
          {/* Monitoring toggle */}
          <div style={{marginTop:14,display:'flex',alignItems:'center',gap:14,flexWrap:'wrap'}}>
            <button
              onClick={() => setEnableMonitoring(v => !v)}
              style={{
                display:'flex', alignItems:'center', gap:8,
                padding:'6px 14px',
                background: enableMonitoring ? 'rgba(255,255,255,.22)' : 'rgba(255,255,255,.08)',
                border: enableMonitoring ? '1.5px solid rgba(255,255,255,.7)' : '1.5px solid rgba(255,255,255,.25)',
                borderRadius:6, cursor:'pointer', transition:'all .2s',
              }}
            >
              {/* toggle pill */}
              <div style={{
                width:32, height:17, borderRadius:9,
                background: enableMonitoring ? '#00FFC8' : 'rgba(255,255,255,.25)',
                position:'relative', transition:'background .2s', flexShrink:0,
              }}>
                <div style={{
                  position:'absolute', top:2,
                  left: enableMonitoring ? 17 : 2,
                  width:13, height:13, borderRadius:'50%',
                  background:'#fff', transition:'left .2s',
                  boxShadow:'0 1px 3px rgba(0,0,0,.3)',
                }}/>
              </div>
              <span style={{
                fontSize:11, fontFamily:"'Trebuchet MS',sans-serif", fontWeight:700,
                letterSpacing:'.08em', textTransform:'uppercase',
                color: enableMonitoring ? '#fff' : 'rgba(255,255,255,.55)',
                transition:'color .2s',
              }}>
                Enable Cache for Ongoing Monitoring
              </span>
            </button>
          </div>

          {/* Quick URLs */}
          <div style={{marginTop:10,display:'flex',alignItems:'center',gap:8,flexWrap:'wrap'}}>
            <span style={{fontSize:11,color:'rgba(255,255,255,.45)',fontFamily:"'Trebuchet MS',sans-serif",letterSpacing:'.08em'}}>TRY:</span>
            {['dailyobjects.com','flipkart.com','razorpay.com'].map(d=>(
              <button key={d} className="quick-url" onClick={()=>setUrl('https://'+d)}
                style={{padding:'4px 12px',background:'rgba(255,255,255,.12)',border:'1px solid rgba(255,255,255,.2)',borderRadius:4,fontSize:11,color:'rgba(255,255,255,.75)',cursor:'pointer',transition:'all .2s'}}>
                {d}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Body */}
      <main style={{flex:1,padding:'32px 24px 56px',maxWidth:980,margin:'0 auto',width:'100%'}}>

        {error && (
          <div style={{background:THEME.redBg,border:'1.5px solid #EBA9A7',borderRadius:8,padding:'12px 16px',marginBottom:20,display:'flex',alignItems:'center',gap:10}}>
            <span style={{color:THEME.red,fontWeight:700,fontSize:16}}>✕</span>
            <span style={{fontSize:13,color:THEME.red}}>{error}</span>
          </div>
        )}

        {/* Scanning skeleton */}
        {loading && (
          <div>
            <div style={{display:'flex',alignItems:'center',gap:12,marginBottom:24}}>
              <div style={{display:'flex',gap:5}}>{[0,1,2].map(i=><div key={i} className="skel" style={{width:9,height:9,borderRadius:'50%',animationDelay:`${i*.2}s`}}/>)}</div>
              <span style={{fontSize:13,color:THEME.teal,fontFamily:"'Trebuchet MS',sans-serif",fontWeight:600,letterSpacing:'.06em'}}>{SCAN_MSGS[tick%SCAN_MSGS.length]}</span>
            </div>
            <div style={{display:'grid',gridTemplateColumns:'1fr 1fr 1fr',gap:12,marginBottom:16}}>
              {[0,1,2].map(i=>(
                <div key={i} style={{background:THEME.white,border:`1px solid ${THEME.border}`,borderRadius:8,padding:'16px 18px'}}>
                  <div className="skel" style={{height:9,width:'50%',marginBottom:14}}/><div className="skel" style={{height:22,width:'70%',marginBottom:8}}/><div className="skel" style={{height:10,width:'40%'}}/>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Empty state — check tiles */}
        {!result&&!loading&&(
          <div className="fade-in">
            <div style={{display:'flex',alignItems:'baseline',justifyContent:'space-between',marginBottom:6,flexWrap:'wrap',gap:8}}>
              <h2 style={{fontFamily:"'Trebuchet MS',sans-serif",fontSize:22,fontWeight:700,color:THEME.teal,margin:0}}>16-Point Compliance Framework</h2>
              <div style={{display:'flex',alignItems:'center',gap:16}}>
                {[[THEME.green,'LOW'],[THEME.amber,'MEDIUM'],[THEME.red,'HIGH']].map(([col,label])=>(
                  <div key={label} style={{display:'flex',alignItems:'center',gap:6}}>
                    <div style={{width:9,height:9,borderRadius:'50%',background:col,boxShadow:`0 0 6px ${col}70`}}/>
                    <span style={{fontSize:11,fontWeight:700,color:col,fontFamily:"'Trebuchet MS',sans-serif"}}>{label}</span>
                  </div>
                ))}
              </div>
            </div>
            <p style={{fontSize:13,color:THEME.slate,lineHeight:1.6,marginBottom:22,maxWidth:600}}>
              Click any check to learn what MDD looks for. Every merchant URL runs all 16 parameters simultaneously.
            </p>

            {groups.map(group => {
              const meta   = GROUP_META[group];
              const checks = CHECKS.filter(c => c.group === group);
              return (
                <div key={group} style={{marginBottom:20}}>
                  {/* Group header */}
                  <div style={{display:'flex',alignItems:'center',gap:10,marginBottom:10}}>
                    <div style={{width:8,height:8,borderRadius:'50%',background:meta.color,flexShrink:0}}/>
                    <span style={{fontFamily:"'Trebuchet MS',sans-serif",fontSize:11,fontWeight:700,color:meta.color,letterSpacing:'.14em',textTransform:'uppercase'}}>{meta.label}</span>
                    <div style={{flex:1,height:1,background:THEME.border}}/>
                    <span style={{fontSize:10,color:THEME.mist,fontFamily:"'Trebuchet MS',sans-serif"}}>{meta.count} checks</span>
                  </div>

                  {/* Check tiles */}
                  <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fill,minmax(170px,1fr))',gap:10}}>
                    {checks.map(ch => (
                      <button
                        key={ch.id}
                        className="check-tile"
                        onClick={() => setActiveCheck(ch)}
                        style={{
                          background:THEME.white, border:`1.5px solid ${THEME.border}`,
                          borderRadius:8, padding:'14px 14px 12px',
                          textAlign:'left', cursor:'pointer',
                          transition:'all .18s', position:'relative',
                          borderTop:`3px solid ${meta.color}`,
                        }}
                      >
                        <div style={{fontSize:9,color:meta.color,fontFamily:"'Trebuchet MS',sans-serif",fontWeight:700,letterSpacing:'.12em',textTransform:'uppercase',marginBottom:5}}>
                          {ch.groupCode}
                        </div>
                        <div style={{fontSize:13,fontWeight:700,color:THEME.charcoal,fontFamily:"'Trebuchet MS',sans-serif",marginBottom:5,lineHeight:1.3}}>
                          {ch.label}
                        </div>
                        <div style={{fontSize:11,color:THEME.slate,lineHeight:1.5}}>
                          {ch.shortDesc}
                        </div>
                        <div style={{position:'absolute',bottom:9,right:11,fontSize:10,color:meta.color,opacity:.6}}>↗</div>
                      </button>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Check detail modal */}
        {activeCheck && (
          <div
            onClick={() => setActiveCheck(null)}
            style={{
              position:'fixed',inset:0,background:'rgba(36,54,63,.55)',
              display:'flex',alignItems:'center',justifyContent:'center',
              zIndex:1000,padding:24,backdropFilter:'blur(3px)',
            }}
          >
            <div
              onClick={e => e.stopPropagation()}
              className="fade-in"
              style={{
                background:THEME.white,borderRadius:12,maxWidth:560,width:'100%',
                boxShadow:'0 24px 64px rgba(0,0,0,.25)',overflow:'hidden',
              }}
            >
              {/* Modal header */}
              <div style={{background:`linear-gradient(135deg,${GROUP_META[activeCheck.group].color},${THEME.mint})`,padding:'22px 24px 18px'}}>
                <div style={{fontSize:9,color:'rgba(255,255,255,.65)',fontFamily:"'Trebuchet MS',sans-serif",fontWeight:700,letterSpacing:'.18em',textTransform:'uppercase',marginBottom:6}}>
                  {GROUP_META[activeCheck.group].label} · {activeCheck.groupCode}
                </div>
                <div style={{fontFamily:"'Trebuchet MS','Arial Black',sans-serif",fontSize:20,fontWeight:700,color:'#fff',lineHeight:1.2}}>
                  {activeCheck.label}
                </div>
                <div style={{fontSize:12,color:'rgba(255,255,255,.75)',marginTop:6}}>{activeCheck.shortDesc}</div>
              </div>

              {/* Modal body */}
              <div style={{padding:'22px 24px'}}>
                <div style={{fontSize:10,color:THEME.teal,fontFamily:"'Trebuchet MS',sans-serif",fontWeight:700,letterSpacing:'.14em',textTransform:'uppercase',marginBottom:10}}>
                  What we look for
                </div>
                <p style={{fontSize:13,color:THEME.charcoal,lineHeight:1.85,margin:0}}>
                  {activeCheck.detail}
                </p>
              </div>

              {/* Modal footer */}
              <div style={{padding:'12px 24px 18px',display:'flex',justifyContent:'flex-end',borderTop:`1px solid ${THEME.border}`}}>
                <button
                  onClick={() => setActiveCheck(null)}
                  style={{
                    padding:'8px 22px',background:THEME.teal,color:'#fff',border:'none',
                    borderRadius:6,cursor:'pointer',fontSize:11,fontFamily:"'Trebuchet MS',sans-serif",
                    fontWeight:700,letterSpacing:'.1em',textTransform:'uppercase',
                  }}
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Results */}
        {result&&!loading&&(
          <div className="fade-in">
            <div style={{display:'flex',alignItems:'flex-start',justifyContent:'space-between',marginBottom:18}}>
              <div>
                <div style={{fontSize:10,color:THEME.slate,letterSpacing:'.16em',textTransform:'uppercase',fontFamily:"'Trebuchet MS',sans-serif",marginBottom:4}}>Merchant Under Review</div>
                <h2 style={{fontFamily:"'Trebuchet MS','Arial Black',sans-serif",fontSize:26,fontWeight:700,color:THEME.teal,margin:0,lineHeight:1}}>{result.merchantName}</h2>
                <div style={{fontSize:12,color:THEME.slate,marginTop:4}}>{result.domain}</div>
              </div>
              <button className="export-btn" onClick={exportPDF}
                style={{display:'flex',alignItems:'center',gap:7,padding:'10px 20px',background:THEME.white,border:`1.5px solid ${THEME.teal}`,borderRadius:6,color:THEME.teal,cursor:'pointer',fontSize:11,fontFamily:"'Trebuchet MS',sans-serif",fontWeight:700,letterSpacing:'.1em',textTransform:'uppercase',transition:'all .2s'}}>
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>
                Export PDF
              </button>
            </div>

            {/* KPI cards */}
            <div style={{display:'grid',gridTemplateColumns:'1fr 1fr 1fr',gap:12,marginBottom:14}}>
              {[
                {label:'Overall Risk',    value:result.overallRisk,     col:RISK_COLOR[result.overallRisk]||THEME.teal, large:true,  sub:null},
                {label:'Verdict',         value:disposition,  col:REC_COLOR[disposition]||THEME.teal, large:false, sub:null},
                {label:'Recommended MCC', value:result.mcc?.code||'—',  col:THEME.teal, large:true, sub:result.mcc?.description},
              ].map((k,i)=>(
                <div key={i} className="kpi-card" style={{background:THEME.white,border:`1px solid ${THEME.border}`,borderTop:`3px solid ${k.col}`,borderRadius:8,padding:'16px 18px'}}>
                  <div style={{fontSize:9,color:THEME.slate,letterSpacing:'.16em',textTransform:'uppercase',fontFamily:"'Trebuchet MS',sans-serif",fontWeight:700,marginBottom:10}}>{k.label}</div>
                  <div style={{fontSize:k.large?22:15,fontWeight:700,color:k.col,fontFamily:"'Trebuchet MS',sans-serif",lineHeight:1.2}}>{k.value}</div>
                  {k.sub&&<div style={{fontSize:10,color:THEME.slate,marginTop:5}}>{k.sub}</div>}
                </div>
              ))}
            </div>

            {/* Check score band */}
            <div style={{display:'flex',gap:10,marginBottom:14}}>
              {[{n:passes,l:'Pass',c:THEME.green,bg:THEME.greenBg},{n:cautions,l:'Caution',c:THEME.amber,bg:THEME.amberBg},{n:fails,l:'Fail / Critical',c:THEME.red,bg:THEME.redBg}].map((s,i)=>(
                <div key={i} style={{flex:Math.max(s.n,.4),background:s.bg,border:`1.5px solid ${s.c}40`,borderRadius:8,padding:'10px 16px',display:'flex',alignItems:'center',gap:12}}>
                  <span style={{fontSize:30,fontWeight:700,color:s.c,fontFamily:"'Trebuchet MS',sans-serif",lineHeight:1}}>{s.n}</span>
                  <span style={{fontSize:10,color:s.c,letterSpacing:'.1em',fontFamily:"'Trebuchet MS',sans-serif",fontWeight:700}}>{s.l.toUpperCase()}</span>
                </div>
              ))}
            </div>

            {/* Summary + Flags */}
            <div style={{display:'grid',gridTemplateColumns:'1fr 300px',gap:12,marginBottom:14}}>
              <div style={{background:THEME.white,border:`1px solid ${THEME.border}`,borderLeft:`4px solid ${THEME.teal}`,borderRadius:'0 8px 8px 0',padding:'18px 22px'}}>
                <div style={{fontSize:10,color:THEME.teal,letterSpacing:'.16em',textTransform:'uppercase',fontFamily:"'Trebuchet MS',sans-serif",fontWeight:700,marginBottom:10}}>Executive Summary</div>
                <p style={{margin:0,fontSize:14,color:THEME.charcoal,lineHeight:1.85}}>{result.summary}</p>
              </div>
              <div style={{background:THEME.white,border:`1px solid ${THEME.border}`,borderRadius:8,padding:'18px 20px'}}>
                <div style={{fontSize:10,color:THEME.teal,letterSpacing:'.16em',textTransform:'uppercase',fontFamily:"'Trebuchet MS',sans-serif",fontWeight:700,marginBottom:12}}>Key Signals</div>
                {(result.keyFlags||[]).map((f,i)=>{
                  const isNeg=/ban|illegal|criminal|prohibit|fail|decline|critical|missing|absent|lack|no |unverif/i.test(f);
                  const isPos=/pass|valid|certif|verified|authentic|compliant|approve|low risk|established/i.test(f);
                  const icon=isNeg?'✕':isPos?'✓':'·';
                  const col=isNeg?THEME.red:isPos?THEME.green:THEME.amber;
                  return (
                    <div key={i} style={{display:'flex',gap:10,alignItems:'flex-start',marginBottom:8,padding:'7px 10px',background:THEME.cream,borderRadius:5}}>
                      <span style={{fontWeight:900,color:col,fontSize:13,lineHeight:1.5,flexShrink:0}}>{icon}</span>
                      <span style={{fontSize:12,color:THEME.charcoal,lineHeight:1.6}}>{f}</span>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Check Matrix */}
            {resultGroups.map(group=>(
              <div key={group} style={{marginBottom:14}}>
                <div style={{display:'flex',alignItems:'center',gap:12,marginBottom:10}}>
                  <div style={{width:32,height:32,borderRadius:'50%',background:THEME.teal,display:'flex',alignItems:'center',justifyContent:'center',flexShrink:0}}>
                    {group==='Website Checks'
                      ?<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2"><circle cx="12" cy="12" r="10"/><line x1="2" y1="12" x2="22" y2="12"/><path d="M12 2a15.3 15.3 0 014 10 15.3 15.3 0 01-4 10 15.3 15.3 0 01-4-10 15.3 15.3 0 014-10z"/></svg>
                      :<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.35-4.35"/></svg>
                    }
                  </div>
                  <div>
                    <div style={{fontFamily:"'Trebuchet MS',sans-serif",fontSize:15,fontWeight:700,color:THEME.teal}}>{group}</div>
                    <div style={{fontSize:10,color:THEME.slate}}>{CHECKS.filter(c=>c.group===group).length} parameters evaluated</div>
                  </div>
                  <div style={{flex:1,height:1,background:THEME.border,marginLeft:8}}/>
                </div>
                <div style={{background:THEME.white,border:`1px solid ${THEME.border}`,borderRadius:10,overflow:'hidden'}}>
                  <div style={{display:'grid',gridTemplateColumns:'210px 130px 1fr',background:THEME.teal}}>
                    {['Check Parameter','Status','Finding'].map(h=>(
                      <div key={h} style={{padding:'10px 14px',fontSize:9,color:'#fff',fontFamily:"'Trebuchet MS',sans-serif",fontWeight:700,letterSpacing:'.14em',textTransform:'uppercase'}}>{h}</div>
                    ))}
                  </div>
                  {CHECKS.filter(c=>c.group===group).map((ch,idx,arr)=>{
                    const c=(result.checks||{})[ch.id]||{status:'INFO',finding:'—'};
                    const sm=STATUS_MAP[c.status]||STATUS_MAP.INFO;
                    return (
                      <div key={ch.id} className="check-row" style={{display:'grid',gridTemplateColumns:'210px 130px 1fr',borderBottom:idx<arr.length-1?`1px solid ${THEME.border}`:'none',background:idx%2===0?THEME.white:THEME.cream,transition:'background .15s'}}>
                        <div style={{padding:'12px 14px',fontSize:13,fontWeight:600,color:THEME.charcoal,borderRight:`1px solid ${THEME.border}`,display:'flex',alignItems:'center'}}>{ch.label}</div>
                        <div style={{padding:'12px 14px',borderRight:`1px solid ${THEME.border}`,display:'flex',alignItems:'center'}}>
                          <span style={{display:'inline-flex',alignItems:'center',gap:5,padding:'3px 9px',borderRadius:4,background:sm.bg,color:sm.color,border:`1px solid ${sm.border}`,fontSize:9,fontWeight:700,fontFamily:"'Trebuchet MS',sans-serif"}}>
                            {sm.icon} {sm.label}
                          </span>
                        </div>
                        <div style={{padding:'12px 14px',fontSize:13,color:THEME.charcoal,lineHeight:1.65,display:'flex',alignItems:'center'}}>{c.finding}</div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}

            {/* Conditions */}
            {(result.conditions||[]).length>0&&(
              <div style={{background:THEME.amberBg,border:'1.5px solid #F7CC7A',borderRadius:10,padding:'18px 22px',marginBottom:16}}>
                <div style={{display:'flex',alignItems:'center',gap:10,marginBottom:12}}>
                  <div style={{width:32,height:32,borderRadius:'50%',background:THEME.amber,display:'flex',alignItems:'center',justifyContent:'center'}}>
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2.5"><path d="M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>
                  </div>
                  <div style={{fontFamily:"'Trebuchet MS',sans-serif",fontSize:15,fontWeight:700,color:THEME.amber}}>Conditions for Onboarding</div>
                </div>
                {result.conditions.map((c,i)=>(
                  <div key={i} style={{display:'flex',gap:10,fontSize:13,color:THEME.charcoal,lineHeight:1.7,marginBottom:8,padding:'8px 12px',background:'rgba(255,255,255,.5)',borderRadius:6}}>
                    <span style={{fontWeight:700,color:THEME.amber,fontFamily:"'Trebuchet MS',sans-serif",flexShrink:0}}>{i+1}.</span>
                    <span>{c}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </main>
    </div>
  );
}
