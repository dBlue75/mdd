import { useState, useEffect, useRef } from 'react';
import { checksAPI, casesAPI } from '../services/api';
import { CHECKS, GROUP_META } from '../constants/checks';
import { FRAMEWORK_GROUPS } from '../constants/frameworkChecks';
import { BRAND, BRAND_FONT, CHECK_STATUS } from '../constants/theme';
import PageContainer from '../components/ui/PageContainer';
import KeyFlagItem from '../components/KeyFlagItem';
import ResultKpis from '../components/ResultKpis';
import CheckGroupTable from '../components/CheckGroupTable';
import Card from '../components/ui/Card';
import Button from '../components/ui/Button';
import Notice from '../components/ui/Notice';
import SectionHeading from '../components/ui/SectionHeading';
import { fieldStyle } from '../components/ui/fieldStyle';

const SCAN_MSGS = ['Fetching domain signals…', 'Applying BFSI regulatory ruleset…', 'Running compliance matrix…', 'Checking public domain signals…', 'Generating risk assessment…'];
const EXAMPLES = ['dailyobjects.com', 'flipkart.com', 'razorpay.com'];
const GROUPS = ['Website Checks', 'Public Domain Checks', 'Additional Checks'];

// The field has a fixed "https://" prefix, so strip any scheme the user types or pastes.
const domainOf = (v) => v.trim().replace(/^https?:\/\//i, '');

// Whether a check is automated today, read from frameworkChecks.js (same order as CHECKS).
function isAutomated(check) {
  const gi = GROUPS.indexOf(check.group);
  const idx = CHECKS.filter(c => c.group === check.group).indexOf(check);
  return !!FRAMEWORK_GROUPS[gi]?.items[idx]?.automated;
}

const Tag = ({ automated }) => (
  <span style={{
    fontSize: 12, fontWeight: 600, padding: '2px 8px', borderRadius: 6, whiteSpace: 'nowrap',
    background: automated ? CHECK_STATUS.INFO.bg : CHECK_STATUS.NOT_ASSESSED.bg,
    color: automated ? CHECK_STATUS.INFO.text : CHECK_STATUS.NOT_ASSESSED.text,
  }}>
    {automated ? 'Automated' : 'Not assessed yet'}
  </span>
);

export default function NewCheckPage() {
  const [url,               setUrl]               = useState('');
  const [loading,           setLoading]           = useState(false);
  const [result,            setResult]            = useState(null);
  const [caseId,            setCaseId]            = useState(null);
  const [error,             setError]             = useState('');
  const [tick,              setTick]              = useState(0);
  const [enableMonitoring,  setEnableMonitoring]  = useState(false);
  const [activeCheck,       setActiveCheck]       = useState(null); // check shown in the detail panel
  const pollRef                                   = useRef(null);

  useEffect(() => {
    if (!loading) return;
    const t = setInterval(() => setTick(v => v+1), 700);
    return () => clearInterval(t);
  }, [loading]);

  // Cleanup poll on unmount
  useEffect(() => () => { if (pollRef.current) clearInterval(pollRef.current); }, []);

  async function runCheck() {
    const q = domainOf(url);
    if (!q || loading) return;
    setLoading(true); setResult(null); setError(''); setCaseId(null);

    try {
      // Submit to backend
      const submitRes = await checksAPI.submit(`https://${q}`, enableMonitoring);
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

  const all         = Object.values(result?.checks || {});
  const passes      = all.filter(c => c.status === 'PASS').length;
  const cautions    = all.filter(c => c.status === 'CAUTION').length;
  const fails       = all.filter(c => ['FAIL', 'CRITICAL'].includes(c.status)).length;
  // Results store the verdict as suggested_disposition; older ones used recommendation.
  const disposition = result?.suggested_disposition || result?.recommendation;

  return (
    <PageContainer style={{ paddingTop: 40, paddingBottom: 56 }}>
      <style>{`
        @keyframes shimmer{0%{background-position:-400px 0}100%{background-position:400px 0}}
        .skel{background:linear-gradient(90deg,${BRAND.line} 25%,${BRAND.lineSoft} 50%,${BRAND.line} 75%);background-size:400px 100%;animation:shimmer 1.4s ease infinite;border-radius:4px}
        .try-chip{padding:4px 10px;background:${BRAND.tint};border:none;border-radius:6px;font-family:${BRAND_FONT.mono};font-size:13px;color:${BRAND.ink};cursor:pointer}
        .try-chip:hover{background:${BRAND.line}}
        .fw-row{display:flex;align-items:center;gap:10px;width:100%;padding:12px 16px;background:none;border:none;border-top:1px solid ${BRAND.lineSoft};text-align:left;cursor:pointer;font-size:14px;color:${BRAND.ink}}
        .fw-row:hover{background:${BRAND.paper}}
        .fw-row[aria-pressed="true"]{background:${BRAND.tint}}
        @media (max-width: 640px){ .mdd-run-row{flex-direction:column;align-items:stretch!important} }
      `}</style>

      {/* Form card */}
      <Card padding="28px 28px 24px" style={{ marginBottom: 32 }}>
        <h1 style={{ fontFamily: BRAND_FONT.heading, fontSize: 32, fontWeight: 600, color: BRAND.ink, lineHeight: 1.2, marginBottom: 8 }}>New check</h1>
        <p style={{ fontSize: 15, color: BRAND.muted, lineHeight: 1.6, maxWidth: 620, marginBottom: 20 }}>
          Enter a merchant's website. MDD reads the site and returns a risk level, a recommendation and a report in about 30 seconds.
        </p>

        <div className="mdd-run-row" style={{ display: 'flex', gap: 12, alignItems: 'flex-end', maxWidth: 720 }}>
          <div style={{ flex: 1, minWidth: 0 }}>
            <label htmlFor="check-domain" style={{ display: 'block', fontSize: 13, fontWeight: 500, color: BRAND.ink, marginBottom: 6 }}>Merchant domain</label>
            <div style={{ display: 'flex' }}>
              <span aria-hidden="true" style={{ display: 'flex', alignItems: 'center', padding: '0 12px', background: BRAND.paper, border: `1px solid ${BRAND.line}`, borderRight: 'none', borderRadius: '8px 0 0 8px', fontFamily: BRAND_FONT.mono, fontSize: 14, color: BRAND.muted }}>https://</span>
              <input id="check-domain" className="mdd-field" value={url} onChange={e => setUrl(e.target.value)} onKeyDown={e => e.key === 'Enter' && runCheck()}
                placeholder="merchant-website.com" autoComplete="off" spellCheck={false}
                style={{ ...fieldStyle, borderRadius: '0 8px 8px 0', fontFamily: BRAND_FONT.mono, fontSize: 14 }} />
            </div>
          </div>
          <Button onClick={runCheck} disabled={loading}>{loading ? 'Scanning…' : 'Run check'}</Button>
        </div>

        <label style={{ display: 'inline-flex', alignItems: 'center', gap: 10, marginTop: 16, fontSize: 14, color: BRAND.body, cursor: 'pointer' }}>
          <input type="checkbox" role="switch" checked={enableMonitoring} onChange={e => setEnableMonitoring(e.target.checked)}
            style={{ width: 18, height: 18, accentColor: BRAND.blue }} />
          Cache results for ongoing monitoring
        </label>

        <div style={{ marginTop: 14, display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <span style={{ fontSize: 13, color: BRAND.muted }}>Try:</span>
          {EXAMPLES.map(d => <button key={d} type="button" className="try-chip" onClick={() => setUrl(d)}>{d}</button>)}
        </div>
      </Card>

      {error && <Notice tone="fail" style={{ marginBottom: 20 }}>{error}</Notice>}

      {loading && (
        <div role="status">
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 20 }}>
            <div style={{ display: 'flex', gap: 5 }}>{[0, 1, 2].map(i => <div key={i} className="skel" style={{ width: 9, height: 9, borderRadius: '50%', animationDelay: `${i * .2}s` }} />)}</div>
            <span style={{ fontSize: 14, color: BRAND.blue, fontWeight: 600 }}>{SCAN_MSGS[tick % SCAN_MSGS.length]}</span>
          </div>
          <div className="mdd-kpi-grid">
            {[0, 1, 2].map(i => (
              <Card key={i} padding="16px 18px">
                <div className="skel" style={{ height: 10, width: '50%', marginBottom: 14 }} /><div className="skel" style={{ height: 22, width: '70%' }} />
              </Card>
            ))}
          </div>
        </div>
      )}

      {/* The framework, until a check is running or has a result */}
      {!result && !loading && (
        <section>
          <SectionHeading>The 16-point framework</SectionHeading>
          <p style={{ fontSize: 14, color: BRAND.muted, lineHeight: 1.6, marginBottom: 20, maxWidth: 720, marginTop: -6 }}>
            Every check runs against all 16 points. 10 are automated today; the other 6 are reported as not assessed until their data sources are connected. Select a check to see what MDD looks for.
          </p>

          <div className="mdd-framework-grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 16, alignItems: 'start' }}>
            {GROUPS.map(group => {
              const checks = CHECKS.filter(c => c.group === group);
              return (
                <Card key={group} padding={0} style={{ overflow: 'hidden' }}>
                  <h3 style={{ fontSize: 14, fontWeight: 600, color: BRAND.ink, padding: '14px 16px' }}>
                    {GROUP_META[group].label} · {checks.length} checks
                  </h3>
                  {checks.map(ch => (
                    <button key={ch.id} className="fw-row" aria-pressed={activeCheck?.id === ch.id} onClick={() => setActiveCheck(activeCheck?.id === ch.id ? null : ch)}>
                      <span style={{ fontFamily: BRAND_FONT.mono, fontSize: 12, color: BRAND.muted, minWidth: 30 }}>{ch.groupCode}</span>
                      <span style={{ flex: 1, minWidth: 0 }}>{ch.label}</span>
                      <Tag automated={isAutomated(ch)} />
                    </button>
                  ))}
                </Card>
              );
            })}
          </div>

          {activeCheck && (
            <Card style={{ marginTop: 16 }} padding="20px 24px">
              <div role="region" aria-label={`${activeCheck.label} detail`}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap', marginBottom: 8 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                    <span style={{ fontFamily: BRAND_FONT.mono, fontSize: 13, color: BRAND.muted }}>{activeCheck.groupCode}</span>
                    <h3 style={{ fontSize: 18, color: BRAND.ink }}>{activeCheck.label}</h3>
                    <Tag automated={isAutomated(activeCheck)} />
                  </div>
                  <Button variant="secondary" onClick={() => setActiveCheck(null)} style={{ minHeight: 36 }}>Close</Button>
                </div>
                <div style={{ fontSize: 14, color: BRAND.muted, marginBottom: 10 }}>{activeCheck.shortDesc}</div>
                <SectionHeading kind="group" style={{ marginBottom: 6 }}>What MDD looks for</SectionHeading>
                <p style={{ fontSize: 14, color: BRAND.body, lineHeight: 1.8 }}>{activeCheck.detail}</p>
              </div>
            </Card>
          )}
        </section>
      )}

      {/* Results: the same components as Case detail */}
      {result && !loading && (
        <div>
          <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 16, flexWrap: 'wrap', marginBottom: 20 }}>
            <div>
              <h2 style={{ fontFamily: BRAND_FONT.heading, fontSize: 28, color: BRAND.ink, lineHeight: 1.2 }}>{result.merchantName}</h2>
              <div style={{ fontFamily: BRAND_FONT.mono, fontSize: 13, color: BRAND.muted, marginTop: 4 }}>{result.domain}</div>
            </div>
            <Button variant="secondary" onClick={exportPDF}>Download report</Button>
          </div>

          <ResultKpis result={result} disposition={disposition} />
          <div style={{ fontSize: 13, color: BRAND.muted, marginBottom: 16 }}>
            {passes} pass · {cautions} caution · {fails} fail or critical
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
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

            {GROUPS.map(group => <CheckGroupTable key={group} group={group} checks={result.checks} />)}

            {(result.conditions || []).length > 0 && (
              <Card padding="18px 20px" style={{ background: CHECK_STATUS.CAUTION.bg, borderColor: CHECK_STATUS.CAUTION.border }}>
                <SectionHeading>Conditions for onboarding</SectionHeading>
                <ol style={{ paddingLeft: 20, display: 'flex', flexDirection: 'column', gap: 8, fontSize: 14, color: BRAND.body, lineHeight: 1.6 }}>
                  {result.conditions.map((c, i) => <li key={i}>{c}</li>)}
                </ol>
              </Card>
            )}
          </div>
        </div>
      )}
    </PageContainer>
  );
}
