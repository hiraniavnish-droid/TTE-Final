# Tickets WhatsApp timed routing

The feature defaults to off with 30-minute slots in IST. Team Settings has a separate Tickets control and a roster in the order Sonali, Prakash, Jigar. The website owns the decision to request timed routing. Existing requests continue through the original intake path.

## Contract

- POST `https://ttecrm.vercel.app/api/leads` with the existing Tickets `LEADS_WEBHOOK_SECRET` as a server-to-server Bearer token.
- Send JSON with `name`, `phone`, `source: "whatsapp_click"`, `website: "rannutsavtickets.in"` and a stable `requestId` for the submission. The phone accepts a 10-digit Indian mobile or the same number with the 91 country code.
- A successful response is `{ok:true, leadId, created, assignment:{kind:"employee"|"shared", whatsappNumber}}`. The owner and the response are committed together. Retry with the original request ID after an uncertain response. A retry returns the saved result, including the original created flag.
- A previously captured Tickets phone keeps its most recent lead's owner. An existing owner without a configured destination returns an error. For a new lead with an empty roster, the shared destination is returned only after the CRM saves an unassigned lead.
- A new timed request returns 503 while disabled. A conflicting request ID or unavailable existing owner returns 409. Keep the website flag off until the CRM has been configured and approved. Legacy submissions omit requestId and still return the existing shape.

## Production rollout

1. Verify the three agent IDs and the supplied business destinations. All three staff phone fields were blank at verification. Configure `TICKETS_WHATSAPP_DESTINATIONS` as a Vercel server secret containing an object keyed by the approved CRM employee IDs, plus `shared`. Values are 91-prefixed digits. Use the supplied business numbers and verify them independently before activation. The API does not use the CRM staff phone field.
2. Apply the migration and deploy the CRM with the toggle off. Keep the website flag off. Verify the deployed version, migration, schema access and configuration through read-only checks. Do not send synthetic submissions to production.
3. Coordinate activation with the website owner after the remaining phone handoff check. Select the roster in CRM Team Settings, save the CRM switch, then enable the website flag.

To roll back, disable the website flag to resume its legacy flow, then disable timed routing in CRM. Retain the database migration and saved request records so retries preserve the original assignment. Revert the application deploy only if needed. No lead ownership backfill is part of rollout.
