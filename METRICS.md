# Metrics

## North Star

**Qualified savings identified per week**: the sum of monthly savings on
completed audits where the user left an email. TokenTrim is a
lead-generation tool used a few times a year per team, so daily active
users would reward noise. This metric only grows when real teams with
real bills finish an audit and trust us with contact details — exactly
the behaviour Meterline monetises. It also cannot be gamed by inflating
savings, because inflated numbers would destroy call conversion, which we
watch as a guardrail.

## Input metrics

1. **Audit completion rate** (started → results shown). Target above 60%.
   This is the form/intake quality signal.
2. **Big-savings share**: percentage of completed audits over
   $1,000/month savings. This measures whether we reach the right users,
   not just many users.
3. **Share rate**: share links created per completed audit. Sharing is
   the growth loop; a results page nobody screenshots is a dead end.

## First instrumentation

Server-side events only, no third-party trackers at launch:
`audit_started`, `intake_succeeded` / `intake_failed`, `audit_completed`
(with savings band and verdict, never raw volumes tied to identity),
`share_created`, `lead_captured` (with intent), `call_booked`. A simple
weekly SQL rollup over the reports/leads tables plus an events table is
enough; buying an analytics suite before product-market fit is waste.

## Change-direction trigger

If, after 500 completed audits, big-savings share is under 3% **or** call
conversion from big-savings reports is under 5%, the tool is attracting
the wrong audience or failing on trust. Direction change: stop broad
community launches, embed the audit inside Meterline's existing sales
conversations and partner newsletters where spend is pre-qualified, and
re-test. If completion rate is under 40% at 200 starts, fix intake/form
friction before any more distribution.
