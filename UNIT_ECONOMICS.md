# Unit Economics

All figures are stated assumptions for a fictional company, shown so the
math can be challenged. Meterline sells committed-use LLM capacity at an
assumed 20% below list; TokenTrim is the free audit tool that finds
customers.

## Value of a converted customer

Assume a converted customer routes $20,000/month of list-price LLM spend
through Meterline. At 20% off list they pay $16,000/month. Assume
Meterline's gross margin on committed capacity is 25% of what the
customer pays (it buys capacity cheaper than it resells, bearing
utilisation risk): $4,000/month gross profit. Assume a 12-month average
contract life before churn or renegotiation: lifetime gross profit of
roughly $48,000 per converted customer. Even if margin is 10% and life
is 6 months, LTV is about $9,600 — the model is forgiving because ticket
size is large.

## Acquisition cost by channel

TokenTrim itself costs almost nothing per audit: hosting plus a capped
intake LLM budget under $5/day. The real CAC is founder time. Assume
10 hours/week of community/launch effort valued at $50/hour = $2,000/month.
At the GTM plan's week-1 run rate (80 completed audits/week, 3 calls/week),
that is roughly $6 per completed audit and $165 per booked call. Content
teardowns amortise: one post that keeps ranking drops audit CAC toward
hosting cost. Paid ads are assumed unviable at this stage — "LLM cost"
keywords attract students, not budget owners.

## Conversion rates required

Funnel: completed audit → email captured → call booked → paying customer.
Assume 20% of completed audits leave an email, 10% of big-savings reports
(over $1,000/month, perhaps 15% of audits) book a call, and 20% of calls
convert to a contract. Per 1,000 completed audits: 150 big-savings
reports, 15 calls, 3 customers. At $48,000 LTV that is $144,000 of gross
profit per 1,000 audits against roughly $6,000 of time-based CAC. The
funnel only breaks if big-savings share is under 3% or call conversion is
under 5% — both measurable within the first month.

## Path to $1M ARR in 18 months

$1M ARR is about $83,000/month of gross profit at the assumed margin, or
roughly 21 active customers at $4,000/month each. With 12-month average
life, that means signing about 2 customers/month sustained, allowing for
churn. At the funnel above, 2 customers/month needs about 670 completed
audits/month — 22/day. That is one good Hacker News/Product Hunt launch
plus steady community presence, not paid growth. The binding constraint is
not traffic; it is whether big-savings teams trust a new intermediary with
committed spend. That is why the audit tool's honesty (no invented
savings, sourced prices) is an economic feature, not a nicety: trust is
the conversion rate.
