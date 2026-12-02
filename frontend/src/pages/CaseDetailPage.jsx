import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { casesAPI } from '../services/api';
import { THEME, CHECKS, RISK_COLOR, REC_COLOR, textColor } from '../constants/checks';
import KeyFlagItem from '../components/KeyFlagItem';
import StatusBadge from '../components/ui/StatusBadge';
import Card from '../components/ui/Card';
import SectionHeading from '../components/ui/SectionHeading';
import { useAuth } from '../context/AuthContext';

export default function CaseDetailPage() {
  const { id }       = useParams();
  const navigate     = useNavigate();
  const { isManager } = useAuth();
  const [caseData,      setCaseData]      = useState(null);
  const [loading,       setLoading]       = useState(true);
  const [error,         setError]         = useState('');
  const [decision,      setDecision]      = useState('');
  const [notes,         setNotes]         = useState('');
  const [submitting,    setSubmitting]    = useState(false);
  const [decisionError, setDecisionError] = useState('');
  const [noteText,      setNoteText]      = useState('');
  const [noteSaving,    setNoteSaving]    = useState(false);
  const [noteError,     setNoteError]     = useState('');

  useEffect(() => {
    let active = true;
    async function fetchCase() {
      try {
        const res = await casesAPI.get(id);
        if (active) setCaseData(res.data);
      } catch (err) {
        if (active) setError(err.response?.data?.error || 'Failed to load case');
      } finally {
        if (active) setLoading(false);
      }
    }
    fetchCase();

    // Poll while processing; surface error after 3 consecutive failures
    let failCount = 0;
    const poll = setInterval(async () => {
      if (!active) return;
      try {
        const res = await casesAPI.get(id);
        failCount = 0;
        if (active) setCaseData(res.data);
        if (res.data.status === 'completed' || res.data.status === 'failed') {
          clearInterval(poll);
        }
      } catch (pollErr) {
        failCount++;
        if (failCount >= 3 && active) {
          setError('Lost connection to server. Please refresh the page.');
          clearInterval(poll);
        }
      }
    }, 5000);

    return () => { active = false; clearInterval(poll); };
  }, [id]);

  async function handleDecision() {
    if (!decision) return;
    setSubmitting(true); setDecisionError('');
    try {
      await casesAPI.decision(id, decision, notes.trim() || undefined);
      const res = await casesAPI.get(id);
      setCaseData(res.data);
      setDecision(''); setNotes('');
    } catch (err) {
      setDecisionError(err.response?.data?.error || 'Failed to record decision');
    } finally { setSubmitting(false); }
  }

  async function handleAddNote() {
    const text = noteText.trim();
    if (!text) return;
    setNoteSaving(true); setNoteError('');
    try {
      await casesAPI.annotate(id, text);
      const res = await casesAPI.get(id);
      setCaseData(res.data);
      setNoteText('');
    } catch (err) {
      setNoteError(err.response?.data?.error || 'Failed to save note');
    } finally { setNoteSaving(false); }
  }

  function openPDF() {
    window.open(casesAPI.pdfUrl(id), '_blank');
  }

  const DECISION_MAP = {
    APPROVED:                { label: 'Approved',                color: THEME.greenText,  bg: THEME.greenBg,  border: '#A8D5A2' },
    DECLINED:                { label: 'Declined',                color: THEME.redText,    bg: THEME.redBg,    border: '#EBA9A7' },
    ESCALATE:                { label: 'Escalated',               color: THEME.amberText,  bg: THEME.amberBg,  border: '#F7CC7A' },
    APPROVE_WITH_CONDITIONS: { label: 'Approve with Conditions', color: THEME.tealText,   bg: THEME.cream,    border: THEME.border },
  };

  const DECISION_BTNS = [
    { value: 'APPROVED',                label: 'Approve',                color: THEME.greenText },
    { value: 'DECLINED',                label: 'Decline',                color: THEME.redText   },
    { value: 'ESCALATE',                label: 'Escalate',               color: THEME.amberText },
    { value: 'APPROVE_WITH_CONDITIONS', label: 'Approve with Conditions', color: THEME.tealText  },
  ];

  if (loading) return (
    <div style={{display:'flex',alignItems:'center',justifyContent:'center',height:200,color:THEME.slateText,fontSize:14}}>Loading case…</div>
  );

  if (error) return (
    <div style={{padding:32}}>
      <div style={{background:THEME.redBg,border:'1px solid #EBA9A7',borderRadius:8,padding:'14px 18px',color:THEME.redText,fontSize:14}}>{error}</div>
    </div>
  );

  const result  = caseData.full_result_json;
  // Results store the verdict as suggested_disposition; older ones used recommendation.
  const disposition = result?.suggested_disposition || result?.recommendation;
  const isPending = caseData.status === 'pending' || caseData.status === 'processing';
  const groups  = ['Website Checks','Public Domain Checks','Additional Checks'];

  return (
    <div style={{padding:'32px 32px 56px',maxWidth:1100,margin:'0 auto'}}>
      <style>{`@keyframes pulse{0%,100%{opacity:1}50%{opacity:.4}} .check-row:hover{background:#EAF5F7!important}`}</style>

      {/* Back + header */}
      <div style={{display:'flex',alignItems:'center',gap:12,marginBottom:24}}>
        <button onClick={() => navigate('/cases')}
          style={{display:'flex',alignItems:'center',gap:6,padding:'8px 14px',background:THEME.white,border:`1.5px solid ${THEME.border}`,borderRadius:6,color:THEME.slateText,cursor:'pointer',fontSize:12,fontWeight:700}}>
          ← Back
        </button>
        <div>
          <div style={{fontSize:11,color:THEME.slateText,letterSpacing:'.14em',textTransform:'uppercase',marginBottom:2}}>Case Detail</div>
          <h1 style={{fontSize:20,fontWeight:700,color:THEME.tealText,lineHeight:1}}>
            {caseData.merchant_name || caseData.domain}
          </h1>
          {caseData.merchant_name && <div style={{fontSize:12,color:THEME.slateText}}>{caseData.domain}</div>}
        </div>
        {result && (
          <div style={{marginLeft:'auto',display:'flex',gap:10}}>
            <button onClick={openPDF}
              style={{display:'flex',alignItems:'center',gap:7,padding:'10px 20px',background:THEME.white,border:`1.5px solid ${THEME.teal}`,borderRadius:6,color:THEME.tealText,cursor:'pointer',fontSize:11,fontWeight:700,letterSpacing:'.1em',textTransform:'uppercase'}}>
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>
              Export PDF
            </button>
          </div>
        )}
      </div>

      {/* Processing state */}
      {isPending && (
        <div style={{background:THEME.white,border:`1px solid ${THEME.border}`,borderRadius:12,padding:'40px 20px',textAlign:'center'}}>
          <div style={{display:'flex',alignItems:'center',justifyContent:'center',gap:8,marginBottom:16}}>
            {[0,1,2].map(i=>(
              <div key={i} style={{width:10,height:10,borderRadius:'50%',background:THEME.teal,animation:'pulse 1s ease infinite',animationDelay:`${i*.2}s`}}/>
            ))}
          </div>
          <div style={{fontSize:16,fontWeight:700,color:THEME.tealText,marginBottom:6}}>
            {caseData.status === 'processing' ? 'Analysis in progress…' : 'Queued for analysis…'}
          </div>
          <div style={{fontSize:14,color:THEME.slateText}}>This page refreshes automatically every 5 seconds.</div>
        </div>
      )}

      {/* Failed state */}
      {caseData.status === 'failed' && (
        <div style={{background:THEME.redBg,border:'1.5px solid #EBA9A7',borderRadius:10,padding:'20px 24px'}}>
          <div style={{fontSize:15,fontWeight:700,color:THEME.redText,marginBottom:6}}>Analysis Failed</div>
          <div style={{fontSize:14,color:THEME.redText}}>{caseData.error_message || 'Analysis could not be completed. Please try again.'}</div>
        </div>
      )}

      {/* Completed result */}
      {result && (
        <div>
          {/* KPI cards */}
          <div style={{display:'grid',gridTemplateColumns:'repeat(3,1fr)',gap:12,marginBottom:14}}>
            {[
              {label:'Overall Risk',    value:result.overallRisk,    col:RISK_COLOR[result.overallRisk]||THEME.teal, large:true},
              {label:'Recommendation',  value:disposition, col:REC_COLOR[disposition]||THEME.teal, large:false},
              {label:'MCC Code',        value:result.mcc?.code||'—', col:THEME.teal, large:true, sub:result.mcc?.description},
            ].map((k,i)=>(
              <div key={i} style={{background:THEME.white,border:`1px solid ${THEME.border}`,borderTop:`3px solid ${k.col}`,borderRadius:8,padding:'16px 18px'}}>
                <div style={{fontSize:11,color:THEME.slateText,letterSpacing:'.16em',textTransform:'uppercase',fontWeight:700,marginBottom:8}}>{k.label}</div>
                <div style={{fontSize:k.large?20:15,fontWeight:700,color:textColor(k.col),lineHeight:1.2}}>{k.value}</div>
                {k.sub&&<div style={{fontSize:12,color:THEME.slateText,marginTop:4}}>{k.sub}</div>}
              </div>
            ))}
          </div>

          {/* Summary */}
          <Card accent={THEME.teal} accentSide="left" padding="18px 22px" style={{marginBottom:14}}>
            <SectionHeading>Executive Summary</SectionHeading>
            <p style={{margin:0,fontSize:14,color:THEME.charcoal,lineHeight:1.85}}>{result.summary}</p>
          </Card>

          {/* Key flags */}
          {(result.keyFlags||[]).length > 0 && (
            <div style={{background:THEME.white,border:`1px solid ${THEME.border}`,borderRadius:8,padding:'18px 20px',marginBottom:14}}>
              <SectionHeading>Key Signals</SectionHeading>
              <div style={{display:'grid',gridTemplateColumns:'repeat(2,1fr)',gap:8}}>
                {(result.keyFlags||[]).map((f,i)=>(
                  <KeyFlagItem key={i} flag={f} style={{padding:'8px 12px'}} />
                ))}
              </div>
            </div>
          )}

          {/* Check matrix */}
          {groups.map(group=>(
            <div key={group} style={{marginBottom:14}}>
              <div style={{display:'flex',alignItems:'center',gap:12,marginBottom:10}}>
                <div style={{fontSize:14,fontWeight:700,color:THEME.tealText}}>{group}</div>
                <div style={{flex:1,height:1,background:THEME.border}}/>
              </div>
              <div style={{background:THEME.white,border:`1px solid ${THEME.border}`,borderRadius:10,overflow:'hidden'}}>
                <div style={{display:'grid',gridTemplateColumns:'200px 120px 1fr',background:THEME.teal}}>
                  {['Check Parameter','Status','Finding'].map(h=>(
                    <div key={h} style={{padding:'10px 14px',fontSize:11,color:'#fff',fontWeight:700,letterSpacing:'.14em',textTransform:'uppercase'}}>{h}</div>
                  ))}
                </div>
                {CHECKS.filter(c=>c.group===group).map((ch,idx,arr)=>{
                  const c=(result.checks||{})[ch.id]||{status:'INFO',finding:'—'};
                  return (
                    <div key={ch.id} className="check-row" style={{display:'grid',gridTemplateColumns:'200px 120px 1fr',borderBottom:idx<arr.length-1?`1px solid ${THEME.border}`:'none',background:idx%2===0?THEME.white:THEME.cream,transition:'background .15s'}}>
                      <div style={{padding:'12px 14px',fontSize:14,fontWeight:600,color:THEME.charcoal,borderRight:`1px solid ${THEME.border}`,display:'flex',alignItems:'center'}}>{ch.label}</div>
                      <div style={{padding:'12px 14px',borderRight:`1px solid ${THEME.border}`,display:'flex',alignItems:'center'}}>
                        <StatusBadge check={c} />
                      </div>
                      <div style={{padding:'12px 14px',fontSize:14,color:THEME.charcoal,lineHeight:1.65,display:'flex',alignItems:'center'}}>{c.finding}</div>
                    </div>
                  );
                })}
              </div>
            </div>
          ))}

          {/* Conditions */}
          {(result.conditions||[]).length>0&&(
            <div style={{background:THEME.amberBg,border:'1.5px solid #F7CC7A',borderRadius:10,padding:'18px 22px',marginBottom:14}}>
              <div style={{fontSize:15,fontWeight:700,color:THEME.amberText,marginBottom:12}}>Conditions for Onboarding</div>
              {result.conditions.map((c,i)=>(
                <div key={i} style={{display:'flex',gap:10,fontSize:14,color:THEME.charcoal,lineHeight:1.7,marginBottom:8,padding:'8px 12px',background:'rgba(255,255,255,.5)',borderRadius:6}}>
                  <span style={{fontWeight:700,color:THEME.amberText,flexShrink:0}}>{i+1}.</span><span>{c}</span>
                </div>
              ))}
            </div>
          )}

          {/* Metadata */}
          <div style={{background:THEME.cream,border:`1px solid ${THEME.border}`,borderRadius:8,padding:'14px 18px',fontSize:12,color:THEME.slateText}}>
            <span>Case ID: {caseData.id}</span>
            <span style={{margin:'0 16px'}}>·</span>
            <span>Submitted by: {caseData.user_name || caseData.user_email}</span>
            <span style={{margin:'0 16px'}}>·</span>
            <span>Created: {new Date(caseData.created_at).toLocaleString('en-IN')}</span>
            {caseData.completed_at && (
              <><span style={{margin:'0 16px'}}>·</span><span>Completed: {new Date(caseData.completed_at).toLocaleString('en-IN')}</span></>
            )}
          </div>

          {/* ── Analyst Decision Panel ─────────────────────────────────────── */}
          {caseData.analyst_decision ? (
            /* Read-only: decision already recorded */
            (() => {
              const dm = DECISION_MAP[caseData.analyst_decision] || { label: caseData.analyst_decision, color: THEME.tealText, bg: THEME.cream, border: THEME.border };
              return (
                <div style={{marginTop:14,background:dm.bg,border:`1.5px solid ${dm.border}`,borderRadius:10,padding:'18px 22px'}}>
                  <div style={{fontSize:11,color:textColor(dm.color),letterSpacing:'.16em',textTransform:'uppercase',fontWeight:700,marginBottom:8}}>Analyst Decision</div>
                  <div style={{display:'flex',alignItems:'center',gap:12,flexWrap:'wrap'}}>
                    <span style={{fontSize:15,fontWeight:700,color:textColor(dm.color)}}>{dm.label}</span>
                    {caseData.analyst_notes && (
                      <span style={{fontSize:14,color:THEME.charcoal,borderLeft:`2px solid ${dm.border}`,paddingLeft:12}}>{caseData.analyst_notes}</span>
                    )}
                  </div>
                  {caseData.decisions?.length > 0 && (
                    <div style={{marginTop:12,paddingTop:10,borderTop:`1px solid ${dm.border}`}}>
                      <div style={{fontSize:11,color:THEME.slateText,letterSpacing:'.14em',textTransform:'uppercase',fontWeight:700,marginBottom:6}}>Decision history</div>
                      {caseData.decisions.map(d => (
                        <div key={d.id} style={{fontSize:12,color:THEME.charcoal,marginBottom:4}}>
                          <strong>{(DECISION_MAP[d.decision] || {label:d.decision}).label}</strong>
                          {' '}by {d.user_name || d.user_email} on {new Date(d.created_at).toLocaleString('en-IN')}
                          {d.notes ? ` — ${d.notes}` : ''}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })()
          ) : isManager && caseData.status === 'completed' ? (
            /* Action form: manager, completed, no prior decision */
            <div style={{marginTop:14,background:THEME.white,border:`1px solid ${THEME.border}`,borderRadius:10,padding:'18px 22px'}}>
              <div style={{fontSize:11,color:THEME.tealText,letterSpacing:'.16em',textTransform:'uppercase',fontWeight:700,marginBottom:14}}>Record Decision</div>
              <div style={{display:'flex',gap:8,marginBottom:14,flexWrap:'wrap'}}>
                {DECISION_BTNS.map(btn=>(
                  <button key={btn.value} onClick={()=>setDecision(btn.value)}
                    style={{padding:'9px 16px',borderRadius:6,border:`1.5px solid ${btn.color}`,cursor:'pointer',fontSize:12,fontWeight:700,letterSpacing:'.06em',transition:'all .15s',
                      background: decision===btn.value ? btn.color : THEME.white,
                      color:      decision===btn.value ? '#fff'     : textColor(btn.color),
                    }}>
                    {btn.label}
                  </button>
                ))}
              </div>
              <textarea value={notes} onChange={e=>setNotes(e.target.value)} rows={3} placeholder="Optional analyst notes…"
                style={{width:'100%',border:`1.5px solid ${THEME.border}`,borderRadius:6,padding:'10px 12px',fontSize:14,color:THEME.charcoal,resize:'vertical',marginBottom:12,boxSizing:'border-box'}}/>
              {decisionError && (
                <div style={{background:THEME.redBg,border:'1.5px solid #EBA9A7',borderRadius:6,padding:'8px 12px',fontSize:12,color:THEME.redText,marginBottom:10}}>{decisionError}</div>
              )}
              <button onClick={handleDecision} disabled={!decision||submitting}
                style={{padding:'10px 28px',background:(!decision||submitting)?THEME.slate:THEME.teal,color:'#fff',border:'none',borderRadius:6,cursor:(!decision||submitting)?'not-allowed':'pointer',fontSize:11,fontWeight:700,letterSpacing:'.1em',textTransform:'uppercase',transition:'background .2s'}}>
                {submitting ? 'Saving…' : 'Submit Decision'}
              </button>
            </div>
          ) : !isManager && !caseData.analyst_decision && caseData.status === 'completed' ? (
            <div style={{marginTop:14,padding:'12px 16px',background:THEME.cream,border:`1px solid ${THEME.border}`,borderRadius:8,fontSize:12,color:THEME.slateText,fontStyle:'italic'}}>
              Decision pending manager review.
            </div>
          ) : null}

          {/* ── Review Notes (annotations) ─────────────────────────────────── */}
          {(isManager || caseData.annotations?.length > 0) && (
            <div style={{marginTop:14,background:THEME.white,border:`1px solid ${THEME.border}`,borderRadius:10,padding:'18px 22px'}}>
              <div style={{fontSize:11,color:THEME.tealText,letterSpacing:'.16em',textTransform:'uppercase',fontWeight:700,marginBottom:10}}>Review Notes</div>
              {caseData.annotations?.length > 0 ? (
                caseData.annotations.map(a => (
                  <div key={a.id} style={{fontSize:12,color:THEME.charcoal,marginBottom:8,paddingLeft:10,borderLeft:`2px solid ${THEME.border}`}}>
                    <div style={{whiteSpace:'pre-wrap'}}>{a.note}</div>
                    <div style={{fontSize:12,color:THEME.slateText,marginTop:2}}>
                      {a.user_name || a.user_email} · {new Date(a.created_at).toLocaleString('en-IN')}
                    </div>
                  </div>
                ))
              ) : (
                <div style={{fontSize:12,color:THEME.slateText,fontStyle:'italic',marginBottom:8}}>No notes yet.</div>
              )}
              {isManager && (
                <div style={{marginTop:10}}>
                  <textarea value={noteText} onChange={e=>setNoteText(e.target.value)} rows={2} maxLength={5000} placeholder="Add a review note…"
                    style={{width:'100%',border:`1.5px solid ${THEME.border}`,borderRadius:6,padding:'10px 12px',fontSize:14,color:THEME.charcoal,resize:'vertical',marginBottom:10,boxSizing:'border-box'}}/>
                  {noteError && (
                    <div style={{background:THEME.redBg,border:'1.5px solid #EBA9A7',borderRadius:6,padding:'8px 12px',fontSize:12,color:THEME.redText,marginBottom:10}}>{noteError}</div>
                  )}
                  <button onClick={handleAddNote} disabled={!noteText.trim()||noteSaving}
                    style={{padding:'8px 22px',background:(!noteText.trim()||noteSaving)?THEME.slate:THEME.teal,color:'#fff',border:'none',borderRadius:6,cursor:(!noteText.trim()||noteSaving)?'not-allowed':'pointer',fontSize:11,fontWeight:700,letterSpacing:'.1em',textTransform:'uppercase'}}>
                    {noteSaving ? 'Saving…' : 'Add Note'}
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
