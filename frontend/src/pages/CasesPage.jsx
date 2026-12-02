import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { casesAPI } from '../services/api';
import { THEME, RISK_COLOR, REC_COLOR } from '../constants/checks';

function RiskBadge({ risk }) {
  const col = RISK_COLOR[risk] || THEME.slate;
  return (
    <span style={{display:'inline-flex',alignItems:'center',gap:4,padding:'2px 8px',borderRadius:4,background:`${col}18`,color:col,fontSize:9,fontWeight:700,fontFamily:"'Trebuchet MS',sans-serif",letterSpacing:'.08em'}}>
      {risk || '—'}
    </span>
  );
}

function StatusBadge({ status }) {
  const MAP = {
    pending:    { col:THEME.slate, label:'Pending' },
    processing: { col:THEME.amber, label:'Processing…' },
    completed:  { col:THEME.green, label:'Completed' },
    failed:     { col:THEME.red,   label:'Failed' },
  };
  const { col, label } = MAP[status] || { col:THEME.slate, label:status };
  return (
    <span style={{display:'inline-flex',alignItems:'center',gap:5,padding:'2px 8px',borderRadius:4,background:`${col}18`,color:col,fontSize:9,fontWeight:700,fontFamily:"'Trebuchet MS',sans-serif"}}>
      {status === 'processing' && (
        <span style={{display:'inline-block',width:6,height:6,borderRadius:'50%',background:col,animation:'pulse 1s ease infinite'}}/>
      )}
      {label}
    </span>
  );
}

export default function CasesPage() {
  const [cases,   setCases]   = useState([]);
  const [total,   setTotal]   = useState(0);
  const [loading, setLoading] = useState(true);
  const [error,   setError]   = useState(null);
  const [search,  setSearch]  = useState('');
  const [status,  setStatus]  = useState('');
  const [offset,  setOffset]  = useState(0);
  const LIMIT = 20;
  const navigate = useNavigate();

  const fetchCases = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await casesAPI.list({ limit:LIMIT, offset, search:search||undefined, status:status||undefined });
      setCases(res.data.items);
      setTotal(res.data.total);
    } catch (err) {
      if (err.response?.status !== 401) {
        setError('Failed to load cases. Please refresh the page.');
      }
    } finally { setLoading(false); }
  }, [offset, search, status]);

  useEffect(() => { fetchCases(); }, [fetchCases]);

  // Auto-refresh if any case is still processing
  useEffect(() => {
    const hasActive = cases.some(c => c.status === 'pending' || c.status === 'processing');
    if (!hasActive) return;
    const t = setTimeout(fetchCases, 5000);
    return () => clearTimeout(t);
  }, [cases, fetchCases]);

  function handleSearch(e) { setSearch(e.target.value); setOffset(0); }
  function handleStatus(s) { setStatus(s === status ? '' : s); setOffset(0); }

  const totalPages = Math.ceil(total / LIMIT);
  const page       = Math.floor(offset / LIMIT) + 1;

  return (
    <div style={{padding:'32px 32px 56px',maxWidth:1100,margin:'0 auto'}}>
      <style>{`
        @keyframes pulse{0%,100%{opacity:1}50%{opacity:.4}}
        .case-row:hover{background:#EAF5F7!important;cursor:pointer}
        input:focus{outline:none;border-color:${THEME.teal}!important}
        .filter-btn{padding:'5px 14px';border-radius:20px;border:'1.5px solid ${THEME.border}';background:${THEME.white};font-size:11px;color:${THEME.slate};cursor:pointer;transition:all .2s;font-family:'Trebuchet MS',sans-serif}
        .filter-btn.active,.filter-btn:hover{border-color:${THEME.teal};color:${THEME.teal};background:rgba(2,128,144,.06)}
      `}</style>

      {/* Error banner */}
      {error && (
        <div style={{background:'#FEF2F2',border:'1px solid #FECACA',borderRadius:8,padding:'12px 16px',marginBottom:20,display:'flex',alignItems:'center',gap:10,color:'#DC2626',fontSize:13,fontFamily:"'Trebuchet MS',sans-serif"}}>
          <span>⚠</span> {error}
          <button onClick={fetchCases} style={{marginLeft:'auto',background:'none',border:'1px solid #DC2626',borderRadius:6,padding:'4px 12px',color:'#DC2626',cursor:'pointer',fontSize:12,fontFamily:"'Trebuchet MS',sans-serif"}}>Retry</button>
        </div>
      )}

      {/* Header */}
      <div style={{display:'flex',alignItems:'center',justifyContent:'space-between',marginBottom:24}}>
        <div>
          <h1 style={{fontFamily:"'Trebuchet MS',sans-serif",fontSize:24,fontWeight:700,color:THEME.teal,marginBottom:4}}>Case History</h1>
          <div style={{fontSize:13,color:THEME.slate}}>{total} total cases</div>
        </div>
        <button onClick={() => navigate('/check')}
          style={{padding:'10px 22px',background:THEME.teal,color:'#fff',border:'none',borderRadius:8,cursor:'pointer',fontSize:11,fontFamily:"'Trebuchet MS',sans-serif",fontWeight:700,letterSpacing:'.12em',textTransform:'uppercase'}}>
          + New Check
        </button>
      </div>

      {/* Filters */}
      <div style={{display:'flex',gap:10,marginBottom:20,flexWrap:'wrap',alignItems:'center'}}>
        <div style={{display:'flex',background:THEME.white,border:`1.5px solid ${THEME.border}`,borderRadius:8,overflow:'hidden',flex:'1',minWidth:200}}>
          <div style={{padding:'0 12px',display:'flex',alignItems:'center',color:THEME.slate}}>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.35-4.35"/></svg>
          </div>
          <input value={search} onChange={handleSearch} placeholder="Search domain or merchant…"
            style={{flex:1,border:'none',background:'transparent',padding:'10px 0',fontSize:13,color:THEME.charcoal,fontFamily:'Calibri,Arial,sans-serif'}}/>
        </div>
        <div style={{display:'flex',gap:6}}>
          {['completed','processing','pending','failed'].map(s => (
            <button key={s} onClick={() => handleStatus(s)}
              style={{padding:'8px 14px',borderRadius:20,border:`1.5px solid ${status===s?THEME.teal:THEME.border}`,background:status===s?`rgba(2,128,144,.08)`:THEME.white,fontSize:11,color:status===s?THEME.teal:THEME.slate,cursor:'pointer',fontFamily:"'Trebuchet MS',sans-serif",fontWeight:status===s?700:400,transition:'all .2s',textTransform:'capitalize'}}>
              {s}
            </button>
          ))}
        </div>
      </div>

      {/* Table */}
      <div style={{background:THEME.white,border:`1px solid ${THEME.border}`,borderRadius:12,overflow:'hidden'}}>
        {/* Header row */}
        <div style={{display:'grid',gridTemplateColumns:'2fr 1fr 1fr 1fr 1fr 80px',background:THEME.teal}}>
          {['Domain / Merchant','Status','Overall Risk','Recommendation','Submitted By','Date'].map(h=>(
            <div key={h} style={{padding:'10px 14px',fontSize:9,color:'#fff',fontFamily:"'Trebuchet MS',sans-serif",fontWeight:700,letterSpacing:'.12em',textTransform:'uppercase'}}>{h}</div>
          ))}
        </div>

        {loading && (
          <div style={{padding:'40px 20px',textAlign:'center',color:THEME.slate,fontSize:13}}>Loading…</div>
        )}

        {!loading && cases.length === 0 && (
          <div style={{padding:'60px 20px',textAlign:'center',color:THEME.slate}}>
            <div style={{fontSize:32,marginBottom:12}}>🔍</div>
            <div style={{fontFamily:"'Trebuchet MS',sans-serif",fontSize:16,fontWeight:700,color:THEME.teal,marginBottom:6}}>No cases found</div>
            <div style={{fontSize:13}}>Submit a merchant URL to start your first EDD check.</div>
          </div>
        )}

        {cases.map((c, idx) => (
          <div key={c.id} className="case-row"
            onClick={() => navigate(`/cases/${c.id}`)}
            style={{display:'grid',gridTemplateColumns:'2fr 1fr 1fr 1fr 1fr 80px',borderBottom:idx<cases.length-1?`1px solid ${THEME.border}`:'none',background:idx%2===0?THEME.white:THEME.cream,transition:'background .15s'}}>
            <div style={{padding:'12px 14px',borderRight:`1px solid ${THEME.border}`}}>
              <div style={{fontSize:13,fontWeight:600,color:THEME.charcoal,marginBottom:2}}>{c.merchant_name || c.domain}</div>
              {c.merchant_name && <div style={{fontSize:11,color:THEME.slate}}>{c.domain}</div>}
            </div>
            <div style={{padding:'12px 14px',borderRight:`1px solid ${THEME.border}`,display:'flex',alignItems:'center'}}>
              <StatusBadge status={c.status}/>
            </div>
            <div style={{padding:'12px 14px',borderRight:`1px solid ${THEME.border}`,display:'flex',alignItems:'center'}}>
              {c.overall_risk ? <RiskBadge risk={c.overall_risk}/> : <span style={{color:THEME.slate,fontSize:12}}>—</span>}
            </div>
            <div style={{padding:'12px 14px',borderRight:`1px solid ${THEME.border}`,display:'flex',alignItems:'center'}}>
              {c.recommendation ? (
                <span style={{fontSize:11,fontWeight:700,color:REC_COLOR[c.recommendation]||THEME.slate,fontFamily:"'Trebuchet MS',sans-serif"}}>{c.recommendation}</span>
              ) : <span style={{color:THEME.slate,fontSize:12}}>—</span>}
            </div>
            <div style={{padding:'12px 14px',borderRight:`1px solid ${THEME.border}`,display:'flex',alignItems:'center'}}>
              <span style={{fontSize:12,color:THEME.slate}}>{c.user_name || c.user_email}</span>
            </div>
            <div style={{padding:'12px 14px',display:'flex',alignItems:'center'}}>
              <span style={{fontSize:11,color:THEME.slate}}>{new Date(c.created_at).toLocaleDateString('en-IN',{day:'2-digit',month:'short'})}</span>
            </div>
          </div>
        ))}
      </div>

      {/* Pagination */}
      {totalPages > 1 && (
        <div style={{display:'flex',alignItems:'center',justifyContent:'center',gap:8,marginTop:20}}>
          <button onClick={()=>setOffset(Math.max(0,offset-LIMIT))} disabled={page===1}
            style={{padding:'8px 16px',border:`1.5px solid ${THEME.border}`,borderRadius:6,background:THEME.white,color:page===1?THEME.slate:THEME.teal,cursor:page===1?'default':'pointer',fontSize:12,fontFamily:"'Trebuchet MS',sans-serif",opacity:page===1?.4:1}}>
            ← Prev
          </button>
          <span style={{fontSize:12,color:THEME.slate,fontFamily:"'Trebuchet MS',sans-serif"}}>Page {page} of {totalPages}</span>
          <button onClick={()=>setOffset(offset+LIMIT)} disabled={page===totalPages}
            style={{padding:'8px 16px',border:`1.5px solid ${THEME.border}`,borderRadius:6,background:THEME.white,color:page===totalPages?THEME.slate:THEME.teal,cursor:page===totalPages?'default':'pointer',fontSize:12,fontFamily:"'Trebuchet MS',sans-serif",opacity:page===totalPages?.4:1}}>
            Next →
          </button>
        </div>
      )}
    </div>
  );
}
