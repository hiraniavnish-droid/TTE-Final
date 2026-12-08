# Main-site WhatsApp handoff

Keep the WordPress feature off until the CRM migration and API are deployed, the main-site round robin is enabled, and business destinations are approved and configured. Keep the WordPress page backup for rollback.

POST JSON to `https://ttecrm.vercel.app/api/leads` via the WordPress server.

```json
{"website":"rannutsav.in","source":"tte_whatsapp_click","requestId":"stable-unique-submission-id","name":"Customer name","phone":"+919876543210"}
```

The existing distinct `WEBSITE_LEADS_WEBHOOK_SECRET` authenticates this request as `Authorization: Bearer …`. Set the same value through the WordPress host's secret configuration, or an environment-backed constant in `wp-config.php` accessed only by the plugin PHP. Never put the secret in HTML, JavaScript, browser requests, URLs, Git, or logs. If the original value cannot be recovered securely, coordinate rotation with every existing main-site sender.

For this main-site handoff, send `phone` as a normalized E.164 string with a leading `+`, country calling code and national number, with 7–15 digits and no spaces or punctuation. For example, the India selector converts `9876543210` into `+919876543210`. Validate real mobile ranges with libphonenumber in WordPress. The CRM checks the wire format and preserves Indian mobile rules. Legacy forms and Tickets retain their existing input contracts. Request IDs may contain 1–128 ASCII letters, digits, dots, underscores, colons and hyphens. Optional intake fields include `email`, `message`, `travelDate`, `nights`, `guests`, `rooms`, and `accommodation`. Send the same request ID, name, and phone when retrying an uncertain response.

A successful response is `{ok:true,leadId,created,assignment:{kind:"employee"|"shared",whatsappNumber}}`. Open WhatsApp only after validating a successful response and the 91-prefixed number. The same request ID returns its saved result. A returning phone matches on its full country-coded number and uses its latest main-site lead and keeps that lead's owner without advancing the turn. A new enquiry uses the same round-robin turn as other main-site intake. The CRM commits the result before responding.

- **400** indicates invalid input, **401** indicates failed authentication, and **409** indicates an ID conflict or an unavailable owner.
- **503** indicates disabled routing, missing business destinations, or an unavailable CRM. Preserve the request ID and offer a retry. Avoid silently opening a hardcoded destination on failure.

Configure Vercel's server-only `MAIN_WHATSAPP_DESTINATIONS` as a JSON object keyed by approved employee IDs, plus `shared` for unassigned leads. Values are 12-digit Indian WhatsApp numbers beginning with 91. Cover current roster members, historic owners who may receive return enquiries, and the shared queue if used. Existing Tickets destinations remain separate.

Rollback by switching off the WordPress integration. Existing lead forms and Tickets can continue independently. Keep saved request records for retries.

Older Indian records saved with ten digits or the 91 prefix are recognized. An ambiguous historic number that looks like a bare Indian mobile is never reused for an international enquiry without a verified full number.

## Dedicated WordPress connection

For page 15047, WordPress can generate a server-only token using `'tte_wp_' . bin2hex(random_bytes(32))`.
Keep the token in a non-autoloaded server option or host secret. Show only the lowercase 64-character
SHA-256 hash of the **entire** token, including its prefix, to the WordPress administrator. An authorized
CRM administrator can approve this fingerprint in **Team settings → Integrations → Rann Utsav WordPress**.
Approval gives the matching key access to the intake and no-write connection check for this landing page.
Replacing or revoking the fingerprint immediately invalidates the earlier dedicated key.

Send the token as an HTTPS Bearer header. For intake, send the normal main-site handoff JSON and add the
numeric field `"pageId":15047`. For a no-write connection check, send only the following JSON:

```json
{"website":"rannutsav.in","source":"tte_whatsapp_click","pageId":15047,"action":"check_connection"}
```

A valid connection returns HTTP 200 with `{"ok":true,"connected":true}`. This confirms the dedicated
credential and page scope. It does not test destinations, submit a lead, or turn on the popup.
The original main-site key and legacy form contracts are separate.

If the CRM returns `owner_unavailable` for a returning caller, display a clear message and offer an
existing manual contact route. Keep the lead owner intact and avoid opening WhatsApp automatically
with a substituted number. The existing main-site round robin advances per new enquiry.
