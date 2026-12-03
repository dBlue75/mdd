import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { casesAPI } from '../services/api';
import { BRAND, BRAND_FONT } from '../constants/theme';
import PageContainer from '../components/ui/PageContainer';
import PageHeader from '../components/ui/PageHeader';
import Card from '../components/ui/Card';
import Button from '../components/ui/Button';
import Notice from '../components/ui/Notice';
import CaseStatus from '../components/ui/CaseStatus';
import RiskChip from '../components/ui/RiskChip';
import DecisionLabel from '../components/ui/DecisionLabel';
import { fieldStyle } from '../components/ui/fieldStyle';

const FILTERS = [
  { value: '',           label: 'All' },
  { value: 'completed',  label: 'Completed' },
  { value: 'processing', label: 'Processing' },
  { value: 'pending',    label: 'Pending' },
  { value: 'failed',     label: 'Failed' },
];

// Header and rows share one grid so the columns line up.
const COLUMNS = 'minmax(220px,2.2fr) 130px 130px minmax(190px,1.4fr) minmax(120px,1fr) 110px';
const head = { padding: '10px 16px', fontSize: 12, fontWeight: 600, color: BRAND.muted, letterSpacing: '.12em', textTransform: 'uppercase' };
const cell = { padding: '14px 16px', display: 'flex', alignItems: 'center' };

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
      const res = await casesAPI.list({ limit: LIMIT, offset, search: search || undefined, status: status || undefined });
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
  function handleStatus(s) { setStatus(s); setOffset(0); }

  const totalPages = Math.ceil(total / LIMIT);
  const page       = Math.floor(offset / LIMIT) + 1;

  return (
    <PageContainer style={{ paddingTop: 40, paddingBottom: 56 }}>
      <style>{`
        .case-row:hover { background: ${BRAND.paper}; cursor: pointer; }
        .filter-seg button { min-height: 44px; padding: 0 16px; border: none; background: ${BRAND.white}; color: ${BRAND.body}; font-size: 14px; cursor: pointer; border-right: 1px solid ${BRAND.line}; }
        .filter-seg button:last-child { border-right: none; }
        .filter-seg button[aria-pressed="true"] { background: ${BRAND.tint}; color: ${BRAND.blue}; font-weight: 600; }
        @media (max-width: 640px) {
          .mdd-table-head { display: none !important; }
          .case-row { grid-template-columns: 1fr !important; padding: 8px 0; }
          .case-row > div { padding: 6px 16px !important; justify-content: space-between; gap: 12px; }
          .case-row > div[data-label]::before { content: attr(data-label); font-size: 12px; font-weight: 600; letter-spacing: .12em; text-transform: uppercase; color: ${BRAND.muted}; }
        }
      `}</style>

      {error && (
        <Notice tone="fail" style={{ marginBottom: 20 }} action={<Button variant="secondary" onClick={fetchCases} style={{ minHeight: 36 }}>Retry</Button>}>{error}</Notice>
      )}

      <PageHeader
        title="Case history"
        subtitle={`${total} ${total === 1 ? 'case' : 'cases'}`}
        actions={<Button onClick={() => navigate('/check')}>New check</Button>}
      />

      <div style={{ display: 'flex', gap: 12, marginBottom: 20, flexWrap: 'wrap', alignItems: 'center' }}>
        <input className="mdd-field" type="search" value={search} onChange={handleSearch} placeholder="Search domain or merchant"
          aria-label="Search domain or merchant" style={{ ...fieldStyle, flex: 1, minWidth: 220, width: 'auto' }} />
        <div className="filter-seg" role="group" aria-label="Filter by status" style={{ display: 'flex', border: `1px solid ${BRAND.line}`, borderRadius: 8, overflow: 'hidden', flexWrap: 'wrap' }}>
          {FILTERS.map(f => (
            <button key={f.value || 'all'} aria-pressed={status === f.value} onClick={() => handleStatus(f.value)}>{f.label}</button>
          ))}
        </div>
      </div>

      <Card padding={0} style={{ overflow: 'hidden' }}>
        <div className="mdd-table-head" style={{ display: 'grid', gridTemplateColumns: COLUMNS, background: BRAND.paper, borderBottom: `1px solid ${BRAND.lineSoft}` }}>
          {['Merchant', 'Status', 'Risk', 'Recommendation', 'Submitted by', 'Date'].map((h, i) => (
            <div key={h} style={{ ...head, textAlign: i === 5 ? 'right' : 'left' }}>{h}</div>
          ))}
        </div>

        {loading && <div style={{ padding: '40px 20px', textAlign: 'center', color: BRAND.muted, fontSize: 14 }}>Loading…</div>}

        {!loading && cases.length === 0 && (
          <div style={{ padding: '56px 20px', textAlign: 'center', color: BRAND.muted }}>
            <div style={{ fontFamily: BRAND_FONT.heading, fontSize: 18, fontWeight: 600, color: BRAND.ink, marginBottom: 6 }}>No cases found</div>
            <div style={{ fontSize: 14 }}>Submit a merchant URL to start your first check.</div>
          </div>
        )}

        {cases.map((c, idx) => (
          <div key={c.id} className="case-row" role="link" tabIndex={0}
            onClick={() => navigate(`/cases/${c.id}`)}
            onKeyDown={e => { if (e.key === 'Enter') navigate(`/cases/${c.id}`); }}
            style={{ display: 'grid', gridTemplateColumns: COLUMNS, borderBottom: idx < cases.length - 1 ? `1px solid ${BRAND.lineSoft}` : 'none' }}>
            <div style={{ ...cell, display: 'block' }}>
              <div style={{ fontSize: 14, fontWeight: c.merchant_name ? 600 : 400, color: BRAND.ink, wordBreak: 'break-word' }}>{c.merchant_name || c.domain}</div>
              <div style={{ fontSize: 12, color: BRAND.muted, fontFamily: BRAND_FONT.mono, marginTop: 2 }}>
                {c.merchant_name ? c.domain : (c.status === 'failed' ? 'No result' : 'Awaiting result')}
              </div>
            </div>
            <div data-label="Status" style={cell}><CaseStatus status={c.status} /></div>
            <div data-label="Risk" style={cell}>
              <RiskChip risk={c.overall_risk} />
            </div>
            <div data-label="Recommendation" style={cell}><DecisionLabel value={c.recommendation} /></div>
            <div data-label="Submitted by" style={{ ...cell, fontSize: 13, color: BRAND.muted }}>{c.user_name || c.user_email}</div>
            <div data-label="Date" style={{ ...cell, justifyContent: 'flex-end', fontSize: 13, color: BRAND.muted }}>
              {new Date(c.created_at).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}
            </div>
          </div>
        ))}
      </Card>

      {totalPages > 1 && (
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 12, marginTop: 20 }}>
          <Button variant="secondary" onClick={() => setOffset(Math.max(0, offset - LIMIT))} disabled={page === 1}>Previous</Button>
          <span style={{ fontSize: 13, color: BRAND.muted }}>Page {page} of {totalPages}</span>
          <Button variant="secondary" onClick={() => setOffset(offset + LIMIT)} disabled={page === totalPages}>Next</Button>
        </div>
      )}
    </PageContainer>
  );
}
