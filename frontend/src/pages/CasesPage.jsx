import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { casesAPI } from '../services/api';
import { THEME, REC_COLOR, textColor } from '../constants/checks';
import StatusBadge from '../components/ui/StatusBadge';
import PageContainer from '../components/ui/PageContainer';

// Case status and risk level reuse the shared badge, mapped onto its status looks.
const CASE_STATUS = {
  pending:    { status: 'NOT_ASSESSED', label: 'Pending' },
  processing: { status: 'CAUTION',      label: 'Processing', pulse: true },
  completed:  { status: 'PASS',         label: 'Completed' },
  failed:     { status: 'FAIL',         label: 'Failed' },
};
const RISK_STATUS = { LOW: 'PASS', 'MEDIUM-LOW': 'PASS', MEDIUM: 'CAUTION', HIGH: 'FAIL', CRITICAL: 'CRITICAL' };

function CaseStatusBadge({ status }) {
  const m = CASE_STATUS[status] || { status: 'INFO', label: status };
  return <StatusBadge status={m.status} label={m.label} pulse={m.pulse} />;
}

function RiskBadge({ risk }) {
  return <StatusBadge status={RISK_STATUS[risk] || 'INFO'} label={risk} />;
}

// Long labels get a short form in the table; the full text is the tooltip.
const REC_SHORT = { 'APPROVE WITH CONDITIONS': 'Approve w/ conditions' };

// Merchant column, date column and the rest share one grid so headers line up with rows.
const COLUMNS = 'minmax(220px,2.2fr) 130px 150px minmax(170px,1.3fr) minmax(120px,1fr) 120px';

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
    <PageContainer style={{paddingTop:32,paddingBottom:56}}>
      <style>{`
        .case-row:hover{background:#EAF5F7!important;cursor:pointer}
        @media (max-width: 640px){
          .mdd-table-head{display:none!important}
          .case-row{grid-template-columns:1fr!important;min-height:0!important;padding:8px 0}
          .case-row > div{border-right:none!important;padding:6px 14px!important;display:flex!important;justify-content:space-between;align-items:center;gap:12px}
          .case-row > div:first-child{display:block!important}
          .case-row > div[data-label]::before{content:attr(data-label);font-size:11px;font-weight:700;letter-spacing:.12em;text-transform:uppercase;color:${THEME.slateText}}
        }
        input:focus{outline:none;border-color:${THEME.teal}!important}
        .filter-btn{padding:5px 14px;border-radius:20px;border:1.5px solid ${THEME.border};background:${THEME.white};font-size:12px;color:${THEME.slateText};cursor:pointer;transition:all .2s}
        .filter-btn.active,.filter-btn:hover{border-color:${THEME.teal};color:${THEME.tealText};background:rgba(2,128,144,.06)}
      `}</style>

      {/* Error banner */}
      {error && (
        <div style={{background:'#FEF2F2',border:'1px solid #FECACA',borderRadius:8,padding:'12px 16px',marginBottom:20,display:'flex',alignItems:'center',gap:10,color:'#DC2626',fontSize:14}}>
          <span>⚠</span> {error}
          <button onClick={fetchCases} style={{marginLeft:'auto',background:'none',border:'1px solid #DC2626',borderRadius:6,padding:'4px 12px',color:'#DC2626',cursor:'pointer',fontSize:12}}>Retry</button>
        </div>
      )}

      {/* Header */}
      <div style={{display:'flex',alignItems:'center',justifyContent:'space-between',marginBottom:24}}>
        <div>
          <h1 style={{fontSize:26,fontWeight:700,color:THEME.tealText,marginBottom:4}}>Case History</h1>
          <div style={{fontSize:14,color:THEME.slateText}}>{total} total cases</div>
        </div>
        <button onClick={() => navigate('/check')}
          style={{padding:'10px 22px',background:THEME.teal,color:'#fff',border:'none',borderRadius:8,cursor:'pointer',fontSize:11,fontWeight:700,letterSpacing:'.12em',textTransform:'uppercase'}}>
          + New Check
        </button>
      </div>

      {/* Filters */}
      <div style={{display:'flex',gap:10,marginBottom:20,flexWrap:'wrap',alignItems:'center'}}>
        <div style={{display:'flex',background:THEME.white,border:`1.5px solid ${THEME.border}`,borderRadius:8,overflow:'hidden',flex:'1',minWidth:200}}>
          <div style={{padding:'0 12px',display:'flex',alignItems:'center',color:THEME.slateText}}>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.35-4.35"/></svg>
          </div>
          <input value={search} onChange={handleSearch} placeholder="Search domain or merchant…"
            style={{flex:1,border:'none',background:'transparent',padding:'10px 0',fontSize:14,color:THEME.charcoal}}/>
        </div>
        <div style={{display:'flex',gap:6,flexWrap:'wrap'}}>
          {['completed','processing','pending','failed'].map(s => (
            <button key={s} onClick={() => handleStatus(s)}
              style={{padding:'8px 14px',borderRadius:20,border:`1.5px solid ${status===s?THEME.teal:THEME.border}`,background:status===s?`rgba(2,128,144,.08)`:THEME.white,fontSize:12,color:status===s?THEME.teal:THEME.slate,cursor:'pointer',fontWeight:status===s?700:400,transition:'all .2s',textTransform:'capitalize'}}>
              {s}
            </button>
          ))}
        </div>
      </div>

      {/* Table */}
      <div style={{background:THEME.white,border:`1px solid ${THEME.border}`,borderRadius:12,overflow:'hidden'}}>
        {/* Header row */}
        <div className="mdd-table-head" style={{display:'grid',gridTemplateColumns:COLUMNS,background:THEME.teal}}>
          {['Domain / Merchant','Status','Overall Risk','Recommendation','Submitted By','Date'].map(h=>(
            <div key={h} style={{padding:'10px 14px',fontSize:11,color:'#fff',fontWeight:700,letterSpacing:'.12em',textTransform:'uppercase'}}>{h}</div>
          ))}
        </div>

        {loading && (
          <div style={{padding:'40px 20px',textAlign:'center',color:THEME.slateText,fontSize:14}}>Loading…</div>
        )}

        {!loading && cases.length === 0 && (
          <div style={{padding:'60px 20px',textAlign:'center',color:THEME.slateText}}>
            <div style={{fontSize:36,marginBottom:12}}>🔍</div>
            <div style={{fontSize:16,fontWeight:700,color:THEME.tealText,marginBottom:6}}>No cases found</div>
            <div style={{fontSize:14}}>Submit a merchant URL to start your first EDD check.</div>
          </div>
        )}

        {cases.map((c, idx) => (
          <div key={c.id} className="case-row"
            onClick={() => navigate(`/cases/${c.id}`)}
            style={{display:'grid',gridTemplateColumns:COLUMNS,minHeight:64,borderBottom:idx<cases.length-1?`1px solid ${THEME.border}`:'none',background:idx%2===0?THEME.white:THEME.cream,transition:'background .15s'}}>
            <div style={{padding:'12px 14px',borderRight:`1px solid ${THEME.border}`}}>
              <div style={{fontSize:14,fontWeight:c.merchant_name?600:400,color:THEME.charcoal,marginBottom:2,wordBreak:'break-word'}}>{c.merchant_name || c.domain}</div>
              <div style={{fontSize:12,color:THEME.slateText}}>{c.merchant_name ? c.domain : (c.status==='failed' ? 'No result' : 'Awaiting result')}</div>
            </div>
            <div data-label="Status" style={{padding:'12px 14px',borderRight:`1px solid ${THEME.border}`,display:'flex',alignItems:'center'}}>
              <CaseStatusBadge status={c.status}/>
            </div>
            <div data-label="Risk" style={{padding:'12px 14px',borderRight:`1px solid ${THEME.border}`,display:'flex',alignItems:'center'}}>
              {c.overall_risk ? <RiskBadge risk={c.overall_risk}/> : <span style={{color:THEME.slateText,fontSize:12}}>—</span>}
            </div>
            <div data-label="Recommendation" style={{padding:'12px 14px',borderRight:`1px solid ${THEME.border}`,display:'flex',alignItems:'center'}}>
              {c.recommendation ? (
                <span title={c.recommendation} style={{fontSize:12,fontWeight:700,whiteSpace:'nowrap',color:textColor(REC_COLOR[c.recommendation]||THEME.slate)}}>{REC_SHORT[c.recommendation]||c.recommendation}</span>
              ) : <span style={{color:THEME.slateText,fontSize:12}}>—</span>}
            </div>
            <div data-label="Submitted by" style={{padding:'12px 14px',borderRight:`1px solid ${THEME.border}`,display:'flex',alignItems:'center'}}>
              <span style={{fontSize:12,color:THEME.slateText}}>{c.user_name || c.user_email}</span>
            </div>
            <div data-label="Date" style={{padding:'12px 14px',display:'flex',alignItems:'center'}}>
              <span style={{fontSize:12,color:THEME.slateText}}>{new Date(c.created_at).toLocaleDateString('en-IN',{day:'2-digit',month:'short',year:'numeric'})}</span>
            </div>
          </div>
        ))}
      </div>

      {/* Pagination */}
      {totalPages > 1 && (
        <div style={{display:'flex',alignItems:'center',justifyContent:'center',gap:8,marginTop:20}}>
          <button onClick={()=>setOffset(Math.max(0,offset-LIMIT))} disabled={page===1}
            style={{padding:'8px 16px',border:`1.5px solid ${THEME.border}`,borderRadius:6,background:THEME.white,color:page===1?THEME.slate:THEME.teal,cursor:page===1?'default':'pointer',fontSize:12,opacity:page===1?.4:1}}>
            ← Prev
          </button>
          <span style={{fontSize:12,color:THEME.slateText}}>Page {page} of {totalPages}</span>
          <button onClick={()=>setOffset(offset+LIMIT)} disabled={page===totalPages}
            style={{padding:'8px 16px',border:`1.5px solid ${THEME.border}`,borderRadius:6,background:THEME.white,color:page===totalPages?THEME.slate:THEME.teal,cursor:page===totalPages?'default':'pointer',fontSize:12,opacity:page===totalPages?.4:1}}>
            Next →
          </button>
        </div>
      )}
    </PageContainer>
  );
}
