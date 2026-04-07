# DS Authenticate — Merchant EDD Product Note

**Product:** DS Authenticate — Merchant Enhanced Due Diligence Engine
**Status:** Discovery Phase (v0.3)
**Last Updated:** March 2026
**Platform:** DS Authenticate — Merchant Intelligence Platform

---

## 1. Problem Statement

Indian acquiring banks and Payment Aggregators lack a standardised, technology-assisted framework for merchant Enhanced Due Diligence (EDD) at the point of onboarding. Today, merchant due diligence is almost entirely manual—analysts manually research each merchant across multiple sources with no standardised checklist, no scoring model, and no audit trail.

**Core Problems:**
- **Inconsistency:** Different analysts apply different standards; decisions vary by person, not merchant risk
- **Coverage Gaps:** Manual research misses prohibited categories (e.g. PECA 2019 ENDS ban); prohibited merchants slip through
- **Speed:** Manual review takes 30–90 minutes per merchant; onboarding SLAs are missed
- **Audit Trail:** Decisions are made verbally or via email with no structured documentation; compliance audits fail
- **Regulatory Exposure:** RBI guidelines, PECA 2019 enforcement, and FATF scrutiny create compounding compliance obligations

**Impact:** Inconsistent risk decisions, regulatory exposure, prohibited merchant approvals, absence of defensible audit trails, and compounding financial, legal, and reputational risk.

---

## 2. Proposed Solution

**DS Authenticate** is a merchant due diligence engine that accepts a merchant's domain URL as input and produces a structured, scored, and documented risk assessment in under 15 seconds.

The solution does **not** replace the compliance officer — it gives them a structured, AI-assisted, first-pass assessment they can review, override, and rely on as a documented starting point.

### Solution Components

1. **15-Point EDD Check Framework**
   A standardised compliance check framework grouped into three domains: Website Checks (7 parameters), Public Domain Checks (5 parameters), and Additional Checks (3 parameters). Each check is documented with definition, rationale, how to interpret, and testing methodology.

2. **Recommendation Engine**
   Rule-based logic that translates check results into one of three verdicts:
   - **APPROVE** — All checks PASS; no material risk signals
   - **APPROVE WITH CONDITIONS** — Mix of PASS and CAUTION results; remediation required before activation
   - **DECLINE** — FAIL or CRITICAL FAIL on any check; automatic DECLINE if any check triggers CRITICAL FAIL

3. **Merchant Due Diligence Report (DDR)**
   Structured, branded, auditable output containing: merchant identity, check result matrix (PASS / CAUTION / FAIL / CRITICAL FAIL), executive summary, key risk signals, recommended verdict, and conditions for approval. Exportable as PDF for audit documentation.

4. **DS Authenticate Web UI**
   Professional, data-dense interface for compliance analysts — designed for efficiency and compliance documentation.

### How It Addresses Each Problem

| Problem | Solution | Outcome |
|---------|----------|---------|
| Inconsistency | 15-Point Framework | Every merchant assessed against identical criteria |
| Coverage Gaps | Banned Category Taxonomy + AI | PECA, COTPA, NDPS explicitly checked on every review |
| Speed | AI-Assisted Analysis | 30–90 min manual process → **< 15 seconds** |
| No Documentation | DDR + PDF Export | Every review produces auditable, structured record |
| MCC Inaccuracy | MCC Alignment Check | Inferred MCC cross-referenced against Visa/MC taxonomy |
| Regulatory Lag | Maintained Ruleset | Prohibited categories updated as regulations evolve |
| Scalability | SaaS Platform | Analyst capacity decoupled from merchant volume |

---

## 3. Solution Architecture

### System Components

**Input Layer**
- Primary Input: Merchant domain URL
- No proprietary data feeds or third-party API integrations in v1
- Merchant details auto-extracted from public domain sources

**Processing Layer**
- 15-point check framework executed in parallel
- AI-assisted inference on each check
- Rule-based logic gates for CRITICAL FAIL conditions
- Trust Score calculation based on check results

**Output Layer**
- Merchant Due Diligence Report (JSON + PDF)
- Trust Score gauge (0–1000, colour-coded)
- Check result matrix (PASS / CAUTION / FAIL / CRITICAL FAIL)
- Executive summary + key risk signals
- Conditions for onboarding (if applicable)

### Data Flow

```
Merchant Domain URL
    ↓
15-Point Check Framework
├── Website Checks (7 checks)
├── Public Domain Checks (5 checks)
└── Additional Checks (3 checks)
    ↓
Check Result Matrix (PASS / CAUTION / FAIL / CRITICAL FAIL)
    ↓
Recommendation Engine (APPROVE / APPROVE WITH CONDITIONS / DECLINE)
    ↓
DDR Generation + PDF Export
```

### Check Execution Model

- **Parallel Processing:** All checks execute concurrently for speed
- **CRITICAL FAIL Override:** Any CRITICAL FAIL triggers automatic DECLINE, overriding aggregate score
- **Escalation Path:** CAUTION and FAIL results escalate to senior analyst review
- **Audit Trail:** All results logged in structured DDR format

### Technical Constraints (v1)

- Publicly available information only (no proprietary data feeds)
- API response time: **≤ 15 seconds**
- PDF export via browser print (no server-side generation)
- Indian merchants only (v1 scope)
- Visa/MC MATCH integration not available (out of scope for v1)

---

## 4. Appendix: 15-Point Check Framework

### Domain A — Website Checks (7 Checks)

| Check | Definition | Status Levels | Key Risk Signal |
|-------|-----------|---------------|--------------------|
| **1. URL Redirection** | Merchant URL must resolve directly with no redirection to unrelated domains | PASS / CAUTION / FAIL / CRITICAL FAIL | Redirect to unrelated third-party domain |
| **2. Banned Categories** | No restricted or criminally prohibited products on website | PASS / CAUTION / FAIL / CRITICAL FAIL | PECA 2019 ENDS, NDPS, weapons, gambling, obscenity |
| **3. Business Model** | Core revenue mechanism must be clearly identifiable from website | PASS / CAUTION / FAIL | MLM, unlicensed financial schemes |
| **4. MCC Alignment** | Business model must align with correct Visa/MC MCC code | PASS / CAUTION / FAIL | High-risk MCC without required registration |
| **5. Mandatory Fields** | Business name, pricing, T&C, privacy policy, shipping, refund, cancellation, contact — all required | PASS / CAUTION / FAIL | Missing critical policy; no refund policy |
| **6. Counterfeit Check** | No sale of replica, counterfeit, or copy branded items | PASS / CAUTION / FAIL / CRITICAL FAIL | Explicit "replica" or "AAA grade" language |
| **7. Multi-Model Validation** | All business model categories must be individually assessed | PASS / CAUTION / FAIL | High-risk secondary model in otherwise clean primary |

### Domain B — Public Domain Checks (5 Checks)

| Check | Definition | Status Levels | Key Risk Signal |
|-------|-----------|---------------|--------------------|
| **8. Public Reviews** | Reviews must exist and pattern assessed for fraud indicators | PASS / CAUTION / FAIL / CRITICAL FAIL | Consistent fraud / non-delivery allegations across platforms |
| **9. Search Traffic** | Domain age and organic search presence must corroborate operational history | PASS / CAUTION / FAIL | Domain age inconsistent with claimed tenure |
| **10. Website Compliance** | SSL/HTTPS, privacy policy, cookie consent, Indian jurisdiction T&C required | PASS / CAUTION / FAIL | Expired SSL on checkout; no HTTPS |
| **11. Negative Information** | No regulatory enforcement, criminal proceedings, or adverse judicial orders | PASS / CAUTION / FAIL / CRITICAL FAIL | Active RBI/SEBI order; ED/CBI enforcement action |
| **12. IP Verification** | Domain WHOIS and IP must be consistent with declared legal entity | PASS / CAUTION / FAIL | Domain registrant name does not match merchant entity |

### Domain C — Additional Checks (3 Checks)

| Check | Definition | Status Levels | Key Risk Signal |
|-------|-----------|---------------|--------------------|
| **13. Domain Age** | Domain registration date must be consistent with operational history | PASS / CAUTION / FAIL | 1-month-old domain for business claiming 5 years operation |
| **14. Stock Images** | Watermarked stock images indicate unlicensed imagery; product images must be original or licensed | PASS / CAUTION / FAIL / CRITICAL FAIL | Majority of product catalogue is watermarked stock images |
| **15. Indian Address** | Verifiable registered business address in India must be present and consistent with MCA/GST records | PASS / CAUTION / FAIL / CRITICAL FAIL | No Indian address; address is non-existent on Google Maps |

### Recommendation Verdicts

| Verdict | Condition | Outcome |
|---------|-----------|---------|
| **APPROVE** | All checks return PASS; no material risk signals | Merchant approved for immediate onboarding |
| **APPROVE WITH CONDITIONS** | Mix of PASS and CAUTION results | Merchant approved contingent on specific remediation (e.g., add missing policy, verify licence) |
| **DECLINE** | Any check returns FAIL or CRITICAL FAIL | Merchant rejected; escalate to senior review if FAIL; automatic reject if CRITICAL FAIL |

**Override Rule:** Any **CRITICAL FAIL** on any single check results in **automatic DECLINE** regardless of other check results.

### Prohibited Categories (CRITICAL FAIL)

- Electronic cigarettes, vapes, e-liquids, ENDS devices (PECA 2019)
- Tobacco products sold online (COTPA 2003)
- Narcotics, controlled substances (NDPS Act 1985)
- Weapons, firearms, ammunition (Arms Act 1959)
- Unlicensed money lending / chit funds (RBI Act, Chit Funds Act)
- Unlicensed online gambling / real-money betting (Public Gambling Act)
- Obscene / pornographic content (IT Act 2000 S.67)
- Counterfeit currency, forgery equipment (IPC S.489)
- Child sexual abuse material (POCSO Act 2012)

---

### Success Criteria (v1.0 Launch)

| Metric | Target |
|--------|--------|
| CRITICAL FAIL detection rate (prohibited merchants) | ≥ 98% |
| False positive rate (clean merchants incorrectly flagged) | ≤ 5% |
| End-to-end DDR generation time | ≤ 15 seconds |
| Overall check accuracy vs. expert manual review | ≥ 85% |
| Recommendation verdict agreement with expert assessment | ≥ 90% |

---

### Open Questions (Must Resolve Before Launch)

1. Will compliance officers accept an AI-generated DDR as a legally defensible audit record?
2. What is the precise weighting of each check in the Trust Score formula?
3. Can the system reliably distinguish legitimate pharmacies from unlicensed drug sellers without external APIs?
4. What is the RBI's formal position on AI-assisted merchant due diligence tools?
5. Do Visa and Mastercard require acquirers to document the EDD methodology used?
6. Is per-check pricing viable, or do banks require subscription/licence models?
7. Is web UI sufficient for v1, or is API integration required for enterprise adoption?
8. How frequently should banned category taxonomy be updated, and who owns the process?

---

**Document Type:** Product Note — Discovery Phase
**Version:** 0.1
**Audience:** Product, Engineering, Compliance, Business Development, Leadership
