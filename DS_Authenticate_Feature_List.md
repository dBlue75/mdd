# DS Authenticate — Feature List
**Merchant Intelligence Platform · BFSI India**

---

## Overview

DS Authenticate is a Merchant Due Diligence platform built for BFSI (Banking, Financial Services & Insurance) institutions. It automates risk-based onboarding decisions for Visa/Mastercard merchant pipelines using a proprietary DS Trust Score, powered entirely by a merchant's domain name.

---

## 1. Core Value Proposition

- **360-Degree Merchant Intelligence** — comprehensive 12-point due diligence from a single URL
- **DS Trust Score™** — proprietary scoring engine (0–1000) that classifies merchant risk
- **Risk-Based Recommendation** — automated APPROVE / DECLINE decision output
- **BFSI-Ready** — aligned with Visa/Mastercard onboarding, PECA 2019, COTPA 2003, RBI guidelines, and Consumer Protection (E-Commerce) Rules 2020

---

## 2. Navigation & Platform Shell

| Feature | Description |
|---|---|
| Global Navigation Bar | Persistent top bar with New Check and Case History links |
| Live Environment Badge | Displays active environment (e.g. "LIVE · INDIA BFSI") |
| User Role Display | Shows logged-in analyst name (e.g. "Dev Analyst") |
| Logout | One-click session termination |
| Branding | DS Authenticate logo + "Merchant Intelligence Platform" identity |

---

## 3. New Check — Merchant Due Diligence

The primary entry point for running a merchant analysis.

| Feature | Description |
|---|---|
| URL Input Field | Enter any merchant website URL to trigger a full check |
| Run Check Button | Initiates the 12-point due diligence analysis |
| Quick-Try Examples | Pre-filled example buttons (dailyobjects.com, flipkart.com, razorpay.com) for instant demo |
| DS Trust Score Zone Guide | On-page legend showing score bands: 0–300 High Risk, 301–600 Medium Risk, 601–1000 Low Risk |
| Hero Tagline | "BFSI Fraud Mitigation · Smart Detection · 360-Degree View" — communicates the platform's purpose |

---

## 4. Case History

A complete log and management view of all submitted checks.

| Feature | Description |
|---|---|
| Case Count | Displays total number of submitted cases (e.g. "15 total cases") |
| Search Bar | Search across all cases by domain name or merchant name |
| Status Filter Tabs | One-click filters: Completed, Processing, Pending, Failed |
| New Check Shortcut | "+ NEW CHECK" button to jump directly to a new analysis |
| Case Table | Tabular view with: Domain/Merchant, Status, Overall Risk, Recommendation, Submitted By, Date |
| Status Badges | Color-coded: Completed (green), Failed (red), Processing, Pending |
| Risk Labels | Inline risk classification: LOW, MEDIUM, HIGH, CRITICAL |
| Recommendation Labels | APPROVE (green) or DECLINE (red) inline in the table |
| Clickable Rows | Each case row navigates to the full case detail view |

---

## 5. Case Detail View

A deep-dive report for each completed merchant check.

### 5a. Summary Cards

| Card | Description |
|---|---|
| Overall Risk | Aggregated risk classification: LOW / MEDIUM / HIGH / CRITICAL |
| Recommendation | Final decision output: APPROVE or DECLINE |
| MCC Code | Auto-detected Merchant Category Code with full description |
| DS Trust Score | Numeric score (0–1000) with risk zone label (e.g. 821 — LOW RISK) |

### 5b. Executive Summary

AI-generated narrative paragraph summarising the merchant's business profile, infrastructure, compliance posture, and any detected risk factors.

### 5c. Key Signals

Visual summary of the most important positive and negative signals detected, presented as a scannable two-column card list with ✓ and ✗ icons.

### 5d. Website Checks (7 Parameters)

| Check Parameter | Description |
|---|---|
| URL Redirection | Verifies the domain resolves cleanly with no suspicious redirects or domain-hopping |
| Banned / Restricted Content | Screens for prohibited product categories under PECA 2019, COTPA 2003, RBI guidelines |
| Business Model | Validates that the merchant has a clearly defined, legitimate business model |
| MCC Alignment | Confirms the product catalog matches the detected MCC code; flags misclassification risk |
| Mandatory Fields | Checks for presence of Terms & Conditions, Privacy Policy, Refund/Return Policy, and contact channels |
| Fake / Copy Items | Detects counterfeit, replica, or trademark-infringing products |
| Business Model Categories | Identifies and flags conflicting or mixed business model categories |

### 5e. Public Domain Checks (5 Parameters)

| Check Parameter | Description |
|---|---|
| Public Reviews | Aggregates sentiment from Google Reviews, Trustpilot, and other public review platforms |
| Search Traffic | Estimates monthly traffic volume via SimilarWeb/SEMrush; validates brand legitimacy |
| Website Compliance | Checks compliance with Consumer Protection (E-Commerce) Rules 2020 |
| Negative Information | Scans for adverse media, regulatory actions, fraud reports, or legal proceedings |
| IP / Domain Verification | Validates WHOIS data, domain age, hosting infrastructure, and flags spoofing anomalies |

### 5f. Check Status Types

| Status | Meaning |
|---|---|
| ✓ PASS | Parameter cleared with no issues detected |
| ✗ FAIL | Parameter flagged; indicates a risk or compliance issue |
| i INFO | Informational finding; no direct risk but noted for context |

### 5g. Case Metadata Footer

- Case ID (unique UUID)
- Submitted By (analyst name)
- Created timestamp
- Completed timestamp

### 5h. Export

| Feature | Description |
|---|---|
| Export PDF | One-click PDF export of the full case detail report |

---

## 6. DS Trust Score™ — Scoring Engine

| Score Range | Risk Zone | Colour |
|---|---|---|
| 0 – 300 | HIGH RISK | Red |
| 301 – 600 | MEDIUM RISK | Orange |
| 601 – 1000 | LOW RISK | Green |

The score is computed across all 12 check parameters and drives the final APPROVE / DECLINE recommendation.

---

## 7. Supported Compliance Frameworks

- Visa / Mastercard merchant onboarding standards
- PECA 2019 (Prevention of Electronic Crimes Act)
- COTPA 2003 (Cigarettes and Other Tobacco Products Act)
- RBI merchant guidelines
- Consumer Protection (E-Commerce) Rules 2020

---

## 8. Platform Metadata

| Attribute | Value |
|---|---|
| Platform Name | DS Authenticate |
| Sub-title | Merchant Intelligence Platform |
| Target Market | BFSI India |
| Current Environment | LIVE |
| User Roles Observed | Dev Analyst |
| Check Pages | `/check`, `/cases`, `/cases/:id` |

---

*Feature list compiled via live platform exploration — March 27, 2026*
