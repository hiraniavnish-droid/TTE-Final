# Main-site WhatsApp handoff

Keep the WordPress feature off until the CRM migration and API are deployed, the main-site round robin is enabled, and business destinations are approved and configured. Keep the WordPress page backup for rollback.

POST JSON to `https://ttecrm.vercel.app/api/leads` via the WordPress server.

```json
{"website":"rannutsav.in","source":"tte_whatsapp_click","requestId":"stable-unique-submission-id","name":"Customer name","phone":"10-digit Indian mobile"}
```

The existing distinct `WEBSITE_LEADS_WEBHOOK_SECRET` authenticates this request as `Authorization: Bearer …`. Set the same value through the WordPress host's secret configuration, or an environment-backed constant in `wp-config.php` accessed only by the plugin PHP. Never put the secret in HTML, JavaScript, browser requests, URLs, Git, or logs. If the original value cannot be recovered securely, coordinate rotation with every existing main-site sender.

The endpoint accepts a 10-digit Indian mobile or the same number prefixed with 91. Request IDs may contain 1–128 ASCII letters, digits, dots, underscores, colons and hyphens. Optional intake fields include `email`, `message`, `travelDate`, `nights`, `guests`, `rooms`, and `accommodation`. Send the same request ID, name, and phone when retrying an uncertain response.

A successful response is `{ok:true,leadId,created,assignment:{kind:"employee"|"shared",whatsappNumber}}`. Open WhatsApp only after validating a successful response and the 91-prefixed number. The same request ID returns its saved result. A returning phone uses its latest main-site lead and keeps that lead's owner without advancing the turn. A new enquiry uses the same round-robin turn as other main-site intake. The CRM commits the result before responding.

- **400** indicates invalid input, **401** indicates failed authentication, and **409** indicates an ID conflict or an unavailable owner.
- **503** indicates disabled routing, missing business destinations, or an unavailable CRM. Preserve the request ID and offer a retry. Avoid silently opening a hardcoded destination on failure.

Configure Vercel's server-only `MAIN_WHATSAPP_DESTINATIONS` as a JSON object keyed by approved employee IDs, plus `shared` for unassigned leads. Values are 12-digit Indian WhatsApp numbers beginning with 91. Cover current roster members, historic owners who may receive return enquiries, and the shared queue if used. Existing Tickets destinations remain separate.

Rollback by switching off the WordPress integration. Existing lead forms and Tickets can continue independently. Keep saved request records for retries.
