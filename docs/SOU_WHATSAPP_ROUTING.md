# SOU WhatsApp routing

SOU is independent of the Rann Utsav Tickets and main-site routes. The public
`/api/soubooking-lead` adapter accepts `routing:true` and a stable `requestId`.
It validates origin, Indian mobile number and rate limit, then forwards with a
server-held credential. `/api/leads` calls only `crm_route_sou_whatsapp`.

The transaction locks the settings singleton, checks request replay/conflicts,
keeps the latest SOU phone's owner, or selects the current IST time-slot owner
from the SOU roster. It saves the lead and idempotency receipt atomically before
returning a validated business WhatsApp destination. Unavailable destinations
fail without a new lead. Other websites' lead histories are not reused.

Admin Team Settings → Lead routing → Statue of Unity provides its own roster,
30/60-minute interval, shared number and employee business numbers. Defaults are
disabled, shared `+91 93284 13439`. The explicit **Copy Rann Utsav Tickets team
to SOU** action copies the current Tickets roster, interval, enablement and only
its selected employee business-number mappings. The shared SOU number remains
separate. Existing SOU owner mappings are retained. There is no ongoing link to
Tickets settings after the copy. The action verifies a signed, current admin
session; webhook credentials cannot invoke it. No environment secret is sent
to the browser. Only admins can read/write the settings; request receipts and
routing functions are service-role-only.

Deploy order: apply `20261226090000_sou_whatsapp_routing.sql`; deploy CRM main;
copy the team through authenticated admin settings; verify the saved SOU roster;
then deploy the website handoff. Leave the website on the prior flow until CRM
configuration is ready. Never create synthetic production leads for testing.

Website forms retain the request ID on retry, show errors without redirect,
and record Google Ads conversion only after a confirmed CRM save/assignment.
This measures a captured WhatsApp enquiry, not proof of a sent WhatsApp message.
The confirmed destination is reused within ten minutes in the same tab; after
that the name/number gate is shown again. No service/webhook key belongs in SOU
HTML or JavaScript.

Validation: `node --experimental-strip-types --test tests/sou-routing.test.mjs
tests/wordpress-landing-connection.test.mjs`; `PGLITE_MODULE=<installed module>
node tests/sou-routing-db.mjs`; `npm run build`. The isolated database suite
covers permissions, site separation, one-time team copy, replay/conflict,
returning-owner reuse, shared queue and missing-number rollback.
