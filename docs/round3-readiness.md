# CodePulse Round 3 Readiness Plan

BriefReady's Round 2 architecture cleanly isolates the AI pipeline, deterministic quote verification, and typed evaluation contracts so Round 3 hardening can be added without refactoring the MVP.

Typed interfaces live in [`src/lib/evaluation/types.ts`](../src/lib/evaluation/types.ts).

## 1. Golden Evaluation Suite (25+ Messy Client Messages)

Target channels:
- Casual emails (multi-thread replies, forwarded fragments)
- WhatsApp voice-note transcriptions & rapid bullet bursts
- Slack messages with contradictory updates
- Rough discovery call notes

Required edge-case categories:
1. **Explicit negations** (`"We don't need online payments"`, `"No login required"`, `"Skip blog for now"`)
2. **Budget vs. scope clashes** (tight budget + live GPS tracking, custom mobile app, marketplace)
3. **Timeline vs. dependency clashes** (urgent launch date + delayed photography/content)
4. **Subjective design language** (`"modern"`, `"cozy"`, `"clean like Apple"`, `"premium"`)
5. **Missing commercial essentials** (budget ceiling, revision limits, payment provider, hosting/domain ownership)

## 2. Multi-Model Comparison & Accuracy Reporting

Using `ModelEvaluationMetrics`:
- **Schema validity rate** (first-pass Zod validation %)
- **Citation grounding rate** (% of `CONFIRMED` / `UNCLEAR` / `CLASH` items whose `evidenceQuote` passes `findExactVerbatimMatch`)
- **Negation preservation rate** (% of negated clauses kept as explicit exclusions)
- **Conflict recall** (conflicts detected vs. golden baseline)
- **Latency & fallback rate** (Gemini p50/p95 ms vs. Demo Mode fallback events)

## 3. Privacy Checks & Error Reporting

Using `PrivacyAuditReport` / `PrivacyAuditFinding`:
- Regex + entropy pre-flight check before sending client text to Gemini API
- Warn & optionally redact emails, phone numbers, URL tokens, card numbers, and street addresses
- Structured JSON server logs with API key redaction (already enforced in `src/lib/analyzer/gemini.ts`)
