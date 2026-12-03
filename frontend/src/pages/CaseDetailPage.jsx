import React, { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import { casesAPI } from '../services/api';
import { BRAND, BRAND_FONT, CHECK_STATUS } from '../constants/theme';
import PageContainer from '../components/ui/PageContainer';
import KeyFlagItem from '../components/KeyFlagItem';
import ResultKpis from '../components/ResultKpis';
import CheckGroupTable from '../components/CheckGroupTable';
import Card from '../components/ui/Card';
import Button from '../components/ui/Button';
import Notice from '../components/ui/Notice';
import CaseStatus from '../components/ui/CaseStatus';
import DecisionLabel from '../components/ui/DecisionLabel';
import { DECISION } from '../constants/theme';
import SectionHeading from '../components/ui/SectionHeading';
import ProgressBar from '../components/ui/ProgressBar';
import { fieldStyle } from '../components/ui/fieldStyle';
import { useAuth } from '../context/AuthContext';

const DecisionText = ({ value }) => DECISION[value]?.label || String(value).replace(/_/g, ' ');

export default function CaseDetailPage() {
  const { id }       = useParams();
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
    }, 2000);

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

  // Each decision keeps its own tint; the chosen one gets a 2px border and aria-pressed.
  const DECISION_BTNS = [
    { value: 'APPROVED',                label: 'Approve',         s: CHECK_STATUS.PASS },
    { value: 'APPROVE_WITH_CONDITIONS', label: 'With conditions', s: { text: BRAND.ink, bg: BRAND.white, border: BRAND.line } },
    { value: 'ESCALATE',                label: 'Escalate',        s: CHECK_STATUS.CAUTION },
    { value: 'DECLINED',                label: 'Decline',         s: CHECK_STATUS.FAIL },
  ];
  const when = (d) => new Date(d).toLocaleString('en-IN');

  if (loading) return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: 200, color: BRAND.muted, fontSize: 14 }}>Loading case…</div>
  );

  if (error) return (
    <PageContainer style={{ paddingTop: 40 }}><Notice tone="fail">{error}</Notice></PageContainer>
  );

  const result  = caseData.full_result_json;
  // Results store the verdict as suggested_disposition; older ones used recommendation.
  const disposition = result?.suggested_disposition || result?.recommendation;
  const isPending = caseData.status === 'pending' || caseData.status === 'processing';
  const groups  = ['Website Checks', 'Public Domain Checks', 'Additional Checks'];
  const showForm = !caseData.analyst_decision && isManager && caseData.status === 'completed';
  const subtle = { fontSize: 13, color: BRAND.muted };

  const sidePanels = (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {caseData.analyst_decision && (
        <Card padding="18px 20px">
          <SectionHeading>Analyst decision</SectionHeading>
          <DecisionLabel value={caseData.analyst_decision} />
          {caseData.analyst_notes && <p style={{ fontSize: 14, color: BRAND.body, marginTop: 10, lineHeight: 1.6 }}>{caseData.analyst_notes}</p>}
        </Card>
      )}

      {showForm && (
        <Card padding="18px 20px">
          <SectionHeading style={{ marginBottom: 6 }}>Record decision</SectionHeading>
          <p style={{ ...subtle, lineHeight: 1.5, marginBottom: 14 }}>Managers record the final decision. It is added to the audit trail.</p>
          <div role="group" aria-label="Decision" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginBottom: 14 }}>
            {DECISION_BTNS.map(btn => (
              <button key={btn.value} aria-pressed={decision === btn.value} onClick={() => setDecision(btn.value)}
                style={{
                  minHeight: 44, borderRadius: 8, cursor: 'pointer', fontSize: 14, fontWeight: 600,
                  border: decision === btn.value ? `2px solid ${btn.s.text}` : `1px solid ${btn.s.border}`,
                  background: btn.s.bg, color: btn.s.text,
                }}>
                {btn.label}
              </button>
            ))}
          </div>
          <label htmlFor="decision-note" style={{ display: 'block', fontSize: 13, fontWeight: 500, color: BRAND.ink, marginBottom: 6 }}>Note</label>
          <textarea id="decision-note" className="mdd-field" value={notes} onChange={e => setNotes(e.target.value)} rows={3} placeholder="Reason for the decision" style={{ ...fieldStyle, minHeight: 80, padding: '10px 12px', resize: 'vertical', marginBottom: 12 }} />
          {decisionError && <Notice tone="fail" style={{ marginBottom: 10, fontSize: 13 }}>{decisionError}</Notice>}
          <Button onClick={handleDecision} disabled={!decision || submitting} style={{ width: '100%' }}>
            {submitting ? 'Saving…' : 'Save decision'}
          </Button>
        </Card>
      )}

      {!isManager && !caseData.analyst_decision && caseData.status === 'completed' && (
        <Card padding="14px 18px" style={{ background: BRAND.paper }}>
          <span style={{ ...subtle, fontStyle: 'italic' }}>Decision pending manager review.</span>
        </Card>
      )}

      {caseData.decisions?.length > 0 && (
        <Card padding="18px 20px">
          <SectionHeading>Decision history</SectionHeading>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            {caseData.decisions.map(d => (
              <div key={d.id} style={{ display: 'flex', flexDirection: 'column', gap: 4, borderLeft: `2px solid ${BRAND.line}`, paddingLeft: 14 }}>
                <b style={{ fontSize: 14, color: BRAND.ink }}><DecisionText value={d.decision} /> by {d.user_name || d.user_email}</b>
                <span style={subtle}>{when(d.created_at)}</span>
                {d.notes && <span style={{ fontSize: 14, lineHeight: 1.5 }}>{d.notes}</span>}
              </div>
            ))}
          </div>
        </Card>
      )}

      {(isManager || caseData.annotations?.length > 0) && (
        <Card padding="18px 20px">
          <SectionHeading>Review notes</SectionHeading>
          {caseData.annotations?.length > 0 ? (
            caseData.annotations.map(a => (
              <div key={a.id} style={{ marginBottom: 12, paddingLeft: 10, borderLeft: `2px solid ${BRAND.line}` }}>
                <div style={{ fontSize: 14, whiteSpace: 'pre-wrap', color: BRAND.body }}>{a.note}</div>
                <div style={subtle}>{a.user_name || a.user_email} · {when(a.created_at)}</div>
              </div>
            ))
          ) : (
            <div style={{ ...subtle, fontStyle: 'italic', marginBottom: 8 }}>No notes yet.</div>
          )}
          {isManager && (
            <div style={{ marginTop: 10 }}>
              <textarea className="mdd-field" value={noteText} onChange={e => setNoteText(e.target.value)} rows={2} maxLength={5000}
                placeholder="Add a review note" aria-label="Review note" style={{ ...fieldStyle, minHeight: 64, padding: '10px 12px', resize: 'vertical', marginBottom: 10 }} />
              {noteError && <Notice tone="fail" style={{ marginBottom: 10, fontSize: 13 }}>{noteError}</Notice>}
              <Button variant="secondary" onClick={handleAddNote} disabled={!noteText.trim() || noteSaving}>
                {noteSaving ? 'Saving…' : 'Add note'}
              </Button>
            </div>
          )}
        </Card>
      )}
    </div>
  );

  return (
    <PageContainer style={{ paddingTop: 32, paddingBottom: 56 }}>
      <Link to="/cases" className="mdd-link" style={{ fontSize: 14 }}>← Case history</Link>

      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 16, flexWrap: 'wrap', margin: '16px 0 24px' }}>
        <div>
          <h1 style={{ fontFamily: BRAND_FONT.heading, fontSize: 32, color: BRAND.ink, lineHeight: 1.2 }}>
            {caseData.merchant_name || caseData.domain}
          </h1>
          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '4px 14px', marginTop: 8, ...subtle }}>
            {caseData.merchant_name && <span style={{ fontFamily: BRAND_FONT.mono }}>{caseData.domain}</span>}
            <span>Case {caseData.id}</span>
            <span>Submitted by {caseData.user_name || caseData.user_email} · {when(caseData.created_at)}</span>
            <CaseStatus status={caseData.status} />
          </div>
        </div>
        {result && <Button variant="secondary" onClick={openPDF}>Download report</Button>}
      </div>

      {isPending && (
        <Card padding="18px 20px" style={{ marginBottom: 16 }}>
          <ProgressBar value={caseData.progress} status={caseData.status} />
          <div style={{ fontSize: 13, color: BRAND.muted, marginTop: 10 }}>This page refreshes automatically.</div>
        </Card>
      )}

      {caseData.status === 'failed' && (
        <Notice tone="fail" style={{ marginBottom: 16 }}>
          <b>Analysis failed.</b> {caseData.error_message || 'Analysis could not be completed. Please try again.'}
        </Notice>
      )}

      {result && (
        <>
          <ResultKpis result={result} disposition={disposition} />
          <div className="mdd-detail-grid">
            <div style={{ display: 'flex', flexDirection: 'column', gap: 16, minWidth: 0 }}>
              <Card padding="18px 20px">
                <SectionHeading>Executive summary</SectionHeading>
                <p style={{ fontSize: 14, color: BRAND.body, lineHeight: 1.7 }}>{result.summary}</p>
              </Card>

              {(result.keyFlags || []).length > 0 && (
                <Card padding="18px 20px">
                  <SectionHeading>Key signals</SectionHeading>
                  <div className="mdd-two-col" style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 10 }}>
                    {result.keyFlags.map((f, i) => <KeyFlagItem key={i} flag={f} />)}
                  </div>
                </Card>
              )}

              {groups.map(group => <CheckGroupTable key={group} group={group} checks={result.checks} />)}

              {(result.conditions || []).length > 0 && (
                <Card padding="18px 20px" style={{ background: CHECK_STATUS.CAUTION.bg, borderColor: CHECK_STATUS.CAUTION.border }}>
                  <SectionHeading>Conditions for onboarding</SectionHeading>
                  <ol style={{ paddingLeft: 20, display: 'flex', flexDirection: 'column', gap: 8, fontSize: 14, color: BRAND.body, lineHeight: 1.6 }}>
                    {result.conditions.map((c, i) => <li key={i}>{c}</li>)}
                  </ol>
                </Card>
              )}
            </div>
            <aside aria-label="Decision">{sidePanels}</aside>
          </div>
        </>
      )}
    </PageContainer>
  );
}
