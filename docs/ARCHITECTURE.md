# NEXORA architecture decisions

## Trust boundaries

1. Store domain: accounts, orders, payment state, product entitlements.
2. Analyzer domain: budget inputs, raw CSV/text, transactions, categories, recurring-payment candidates, charts, and exports. This domain executes entirely in the browser and has no network/data persistence adapter.
3. Admin domain: server-authorized product/order/customer operations. UI visibility is not authorization; every future admin action must enforce role checks on the server.

## Money representation

All money values inside the finance engine are integer halalas. Display formatting converts to SAR only at the presentation boundary. No floating-point arithmetic is used for financial totals or division rounding.

## Daily-limit convention

The selected end date and current local calendar date are both included. Remaining days are calculated using UTC calendar-day boundaries derived from local year/month/day values, avoiding DST-length day effects. If the period has ended, the daily limit is null. If the remaining budget is negative, the result is a deficit and daily limit is null.

## Transaction inclusion rules

- Included expense rows add to spend.
- Included refund rows subtract from spend.
- Income, transfers, and card repayments do not count as spending.
- Suspected duplicates are surfaced for review; the analyzer never silently removes them.
- Recurring-payment matches are suggestions only and require explicit user confirmation.
- Fixed obligations entered in the budget must be excluded from transaction expenses to avoid double counting.

## Payment release gate

The product is seeded inactive. Payment activation must wait until a server-created Moyasar Payment Intent locks the database price and currency, the browser receives only that intent’s scoped client secret, the webhook Secret Token is compared in constant time, the payment is re-fetched from Moyasar and matched to order/amount/currency, events are idempotent, and entitlement issuance is transactional and server-controlled. A return redirect alone never grants access.
