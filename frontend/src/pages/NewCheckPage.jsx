import { useState, useEffect, useRef } from 'react';
import { checksAPI, casesAPI } from '../services/api';
import { CHECKS, GROUP_META } from '../constants/checks';
import { FRAMEWORK_GROUPS } from '../constants/frameworkChecks';
import { BRAND, BRAND_FONT, CHECK_STATUS, RISK } from '../constants/theme';
import PageContainer from '../components/ui/PageContainer';
import KeyFlagItem from '../components/KeyFlagItem';
import ResultKpis from '../components/ResultKpis';
import CheckGroupTable from '../components/CheckGroupTable';
import Card from '../components/ui/Card';
import Button from '../components/ui/Button';
import Notice from '../components/ui/Notice';
import SectionHeading from '../components/ui/SectionHeading';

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

const StateTag = ({ automated }) => (
  <span style={{
    fontSize: 12, fontWeight: 600, padding: '4px 10px', borderRadius: 6, whiteSpace: 'nowrap',
    background: automated ? CHECK_STATUS.INFO.bg : CHECK_STATUS.NOT_ASSESSED.bg,
    color: automated ? CHECK_STATUS.INFO.text : CHECK_STATUS.NOT_ASSESSED.text,
    border: `1px solid ${automated ? CHECK_STATUS.INFO.border : CHECK_STATUS.NOT_ASSESSED.border}`,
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
  const [activeCheck,       setActiveCheck]       = useState(CHECKS[0]); // check shown in the detail panel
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

  const automatedCount = CHECKS.filter(isAutomated).length;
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
        .domain-box{display:flex;align-items:center;border:2px solid ${BRAND.blue};border-radius:10px;background:${BRAND.white};min-height:56px;overflow:hidden;box-shadow:0 0 0 4px ${BRAND.tint}}
        .domain-box input{flex:1;min-width:0;border:0;outline:none;padding:0 12px 0 0;font-family:${BRAND_FONT.mono};font-size:16px;color:${BRAND.ink};background:transparent;min-height:52px}
        .try-chip{font-family:${BRAND_FONT.mono};font-size:13px;color:${BRAND.blue};background:${BRAND.white};border:1px solid ${BRAND.line};padding:5px 10px;border-radius:999px;cursor:pointer}
        .try-chip:hover{background:${BRAND.tint}}
        .mdd-switch{display:inline-flex;align-items:center;gap:10px;font-size:14px;color:${BRAND.body};cursor:pointer;position:relative}
        .mdd-switch input{position:absolute;opacity:0;width:36px;height:20px;margin:0;cursor:pointer}
        .mdd-switch .track{width:36px;height:20px;border-radius:999px;background:${BRAND.line};position:relative;display:inline-block;transition:background .15s}
        .mdd-switch .track::after{content:"";position:absolute;top:2px;left:2px;width:16px;height:16px;border-radius:50%;background:${BRAND.white};box-shadow:0 1px 2px rgba(10,31,68,.3);transition:left .15s}
        .mdd-switch input:checked + .track{background:${BRAND.blue}}
        .mdd-switch input:checked + .track::after{left:18px}
        .mdd-switch input:focus-visible + .track{outline:2px solid ${BRAND.blue};outline-offset:2px}
        .fw-col{display:flex;flex-direction:column;border-right:1px solid ${BRAND.lineSoft}}
        .fw-col:last-child{border-right:none}
        .fw-row{display:flex;align-items:center;gap:10px;width:100%;min-height:48px;border:0;border-bottom:1px solid ${BRAND.lineSoft};background:${BRAND.white};padding:0 18px;text-align:left;cursor:pointer;font-size:14px;font-weight:500;color:${BRAND.ink}}
        .fw-row:hover{background:${BRAND.paper}}
        .fw-row[aria-pressed="true"]{background:${BRAND.tint};color:${BRAND.blue};font-weight:600}
        @media (max-width: 1024px){ .fw-cols{grid-template-columns:1fr!important} .fw-col{border-right:none;border-bottom:1px solid ${BRAND.lineSoft}} }
      `}</style>

      {/* Form card and what you get back */}
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 24, alignItems: 'stretch', marginBottom: 40 }}>
        <Card padding={36} style={{ flex: '999 1 560px', minWidth: 0, display: 'flex', flexDirection: 'column', gap: 22 }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <h1 style={{ fontFamily: BRAND_FONT.heading, fontSize: 34, fontWeight: 600, color: BRAND.ink, lineHeight: 1.2 }}>New check</h1>
            <p style={{ fontSize: 15, color: BRAND.muted, lineHeight: 1.6, maxWidth: 560 }}>
              Enter a merchant's website. MDD reads it and returns a risk level, a recommendation and a report.
            </p>
          </div>

          <form onSubmit={e => { e.preventDefault(); runCheck(); }} style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <label htmlFor="check-domain" style={{ fontSize: 13, fontWeight: 500, color: BRAND.ink }}>Merchant website</label>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
              <div className="domain-box" style={{ flex: '1 1 360px' }}>
                <span aria-hidden="true" style={{ fontFamily: BRAND_FONT.mono, fontSize: 15, color: BRAND.muted, padding: '0 4px 0 16px' }}>https://</span>
                <input id="check-domain" value={url} onChange={e => setUrl(e.target.value.replace(/^\s*https?:\/\//i, ''))} placeholder="merchant-website.com"
                  autoComplete="off" spellCheck={false} />
              </div>
              <Button type="submit" disabled={loading} style={{ minHeight: 56, padding: '0 30px', borderRadius: 10, fontSize: 16 }}>
                {loading ? 'Scanning…' : 'Run check'}
              </Button>
            </div>
          </form>

          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 14, paddingTop: 18, borderTop: `1px solid ${BRAND.lineSoft}` }}>
            <label className="mdd-switch">
              <input type="checkbox" role="switch" checked={enableMonitoring} onChange={e => setEnableMonitoring(e.target.checked)} />
              <span className="track" aria-hidden="true" />
              Keep monitoring this merchant
            </label>
            <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8, fontSize: 13, color: BRAND.muted }}>
              Try:
              {EXAMPLES.map(d => <button key={d} type="button" className="try-chip" onClick={() => setUrl(d)}>{d}</button>)}
            </div>
          </div>
        </Card>

        <aside style={{ flex: '1 1 300px', minWidth: 0, background: BRAND.ink, color: BRAND.onInk, borderRadius: 14, padding: 32, display: 'flex', flexDirection: 'column', gap: 20 }}>
          <span style={{ fontSize: 12, fontWeight: 600, letterSpacing: '.12em', textTransform: 'uppercase', color: BRAND.onInkLabel }}>What you get back · about 30 seconds</span>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div style={{ display: 'flex', gap: 14 }}>
              <span style={{ fontFamily: BRAND_FONT.mono, fontSize: 13, color: BRAND.onInkLabel, paddingTop: 2 }}>01</span>
              <span style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                <b style={{ fontSize: 15, fontWeight: 600 }}>A risk level</b>
                <span style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
                  {[['Low', RISK.low], ['Medium', RISK.medium], ['High', RISK.high], ['Critical', RISK.critical]].map(([l, r]) => (
                    <span key={l} style={{ fontSize: 11, fontWeight: 600, padding: '2px 7px', borderRadius: 4, background: r.bg, color: r.text }}>{l}</span>
                  ))}
                </span>
              </span>
            </div>
            <div style={{ display: 'flex', gap: 14 }}>
              <span style={{ fontFamily: BRAND_FONT.mono, fontSize: 13, color: BRAND.onInkLabel, paddingTop: 2 }}>02</span>
              <span style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                <b style={{ fontSize: 15, fontWeight: 600 }}>A recommendation</b>
                <span style={{ fontSize: 13, color: BRAND.onInkMuted }}>Approve, approve with conditions or decline</span>
              </span>
            </div>
            <div style={{ display: 'flex', gap: 14 }}>
              <span style={{ fontFamily: BRAND_FONT.mono, fontSize: 13, color: BRAND.onInkLabel, paddingTop: 2 }}>03</span>
              <span style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                <b style={{ fontSize: 15, fontWeight: 600 }}>A report to file</b>
                <span style={{ fontSize: 13, color: BRAND.onInkMuted }}>Key signals, every check's finding and a printable PDF</span>
              </span>
            </div>
          </div>
          <span style={{ marginTop: 'auto', fontSize: 13, lineHeight: 1.5, color: BRAND.onInkSoft, borderTop: `1px solid ${BRAND.inkChip}`, paddingTop: 16 }}>
            A manager records the final decision. Every step is kept in the audit trail.
          </span>
        </aside>
      </div>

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
        <section style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
          <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'flex-end', gap: 20 }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              <h2 style={{ fontFamily: BRAND_FONT.heading, fontSize: 22, fontWeight: 600, color: BRAND.ink }}>The 16-point framework</h2>
              <p style={{ fontSize: 14, lineHeight: 1.6, color: BRAND.muted, maxWidth: 620 }}>
                Checks without a connected data source are reported as not assessed, never guessed. Select a check to see what MDD looks for.
              </p>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8, minWidth: 280 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13 }}>
                <b style={{ color: BRAND.ink, fontWeight: 600 }}>{automatedCount} of {CHECKS.length} automated</b>
                <span style={{ color: BRAND.muted }}>{CHECKS.length - automatedCount} not assessed yet</span>
              </div>
              <div aria-hidden="true" style={{ display: 'grid', gridTemplateColumns: `repeat(${CHECKS.length}, minmax(0, 1fr))`, gap: 3 }}>
                {CHECKS.map((c, i) => <span key={c.id} style={{ height: 8, borderRadius: 2, background: i < automatedCount ? BRAND.blue : BRAND.line }} />)}
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 24, alignItems: 'flex-start' }}>
            <Card padding={0} className="fw-cols" style={{ flex: '999 1 640px', minWidth: 0, display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', overflow: 'hidden' }}>
              {GROUPS.map(group => {
                const checks = CHECKS.filter(c => c.group === group);
                return (
                  <div key={group} className="fw-col">
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', padding: '16px 18px 12px', borderBottom: `1px solid ${BRAND.lineSoft}`, background: BRAND.paper }}>
                      <h3 style={{ fontFamily: BRAND_FONT.body, fontSize: 12, fontWeight: 600, letterSpacing: '.1em', textTransform: 'uppercase', color: BRAND.ink }}>{GROUP_META[group].label}</h3>
                      <span style={{ fontSize: 12, color: BRAND.muted }}>{checks.length} checks</span>
                    </div>
                    {checks.map(ch => {
                      const on = isAutomated(ch);
                      return (
                        <button key={ch.id} className="fw-row" aria-pressed={activeCheck?.id === ch.id} onClick={() => setActiveCheck(ch)}>
                          <span style={{ fontFamily: BRAND_FONT.mono, fontSize: 12, color: BRAND.muted, width: 26, flex: 'none' }}>{ch.groupCode}</span>
                          <span style={{ flex: 1, lineHeight: 1.3 }}>{ch.label}</span>
                          <span role="img" aria-label={on ? 'Automated' : 'Not assessed yet'} style={{
                            flex: 'none', width: 10, height: 10, borderRadius: '50%', boxSizing: 'border-box',
                            background: on ? BRAND.blue : 'transparent', border: `2px solid ${on ? BRAND.blue : '#AFC4E6'}`,
                          }} />
                        </button>
                      );
                    })}
                  </div>
                );
              })}
            </Card>

            <Card as="aside" padding={24} style={{ flex: '1 1 300px', minWidth: 0, display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                <span style={{ fontFamily: BRAND_FONT.mono, fontSize: 13, color: BRAND.blue }}>{activeCheck.groupCode} · {GROUP_META[activeCheck.group].label}</span>
                <StateTag automated={isAutomated(activeCheck)} />
              </div>
              <h3 style={{ fontSize: 20, color: BRAND.ink }}>{activeCheck.label}</h3>
              <p style={{ fontSize: 14, lineHeight: 1.65 }}>{activeCheck.shortDesc}</p>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6, paddingTop: 14, borderTop: `1px solid ${BRAND.lineSoft}` }}>
                <span style={{ fontSize: 12, fontWeight: 600, letterSpacing: '.12em', textTransform: 'uppercase', color: BRAND.muted }}>What MDD looks for</span>
                <span style={{ fontSize: 13, lineHeight: 1.7, color: BRAND.body }}>{activeCheck.detail}</span>
              </div>
            </Card>
          </div>

          <div style={{ display: 'flex', gap: 20, fontSize: 13, color: BRAND.muted }}>
            <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}><span aria-hidden="true" style={{ width: 10, height: 10, borderRadius: '50%', background: BRAND.blue }} />Automated</span>
            <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}><span aria-hidden="true" style={{ width: 10, height: 10, borderRadius: '50%', boxSizing: 'border-box', border: '2px solid #AFC4E6' }} />Not assessed yet</span>
          </div>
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
