# Travel desk redesign

The employee’s first job when opening the CRM is to find the next traveller who needs a response. The home screen leads with that person. Richer artwork marks the few places where a moment of recognition helps, especially sign-in, the start of the day, and a cleared queue.

## Plan and implementation

| Work area | Design decision | What to try |
| --- | --- | --- |
| Sign-in | Arrange a guide, plane, sun and suitcase on a responsive stage beside one access-code field. Offer a show-code control and keep errors beside the field. | Enter an incorrect code, correct it and open the desk. |
| Today | Open on the earliest outstanding lead reminder. When there is none, surface an idle open enquiry first. Keep daily task progress, leads with no stage change for 24 hours, and confirmed trips departing in seven days together. | Open the top follow-up and verify the traveller. Use the task card to open the task list. |
| Performance | Put period-based reports behind their own view. Load the charts and payment data when the employee opens it. | Change the period, review an amount and follow a drilldown. |
| Navigation | Give desktop a collapsible, labelled sidebar with New lead and global search. Keep four common destinations in the phone dock and put the other sections in More. | Collapse the sidebar, reload, open it again, then try the same destinations on a phone. |
| Leads and customers | Search across pipeline stages on phones. Keep Call and WhatsApp near the lead name. Consolidate customer filters and make the booking available from the traveller’s name. | Find someone in another stage, open the record, and inspect a booking. |
| Itineraries and rates | Feature the Rann Utsav quotation with an existing Dhordo photograph. Show the four other builder choices together. Give quantity buttons explicit labels and supplier mode selectors enough width on phones. | Select a quotation tool, change a quantity and compare hotel rates. |
| Tasks and operations | Show task actions on touch devices, make the conversation fit the screen, and confirm an actual completion with a short stamp animation. Carry common surfaces and headings through payments, suppliers, attendance, availability and team settings. | Complete a task due today, return to Today, and inspect the updated progress. |
| Accessibility and resilience | Keep keyboard focus visible and respect reduced motion. Restart the client after login without first loading the workspace in the departing document. Preserve genuine stale-file recovery. | Test a returning tab, keyboard navigation, a narrow cover screen, dark mode and reduced motion. |

## Data and verification

Today uses the existing CRM lead and reminder permissions. Its completion meter reads the same browser-based team task store as Tasks. A stage update drives the 24-hour attention queue. The seven-day departure list uses Won leads with a trip start date. Financial reporting retains its existing cohort and date rules.

Browser verification uses fictional customers on the local fixture. Coverage includes portrait and landscape WebKit, narrow and unfolded layouts in Chromium, a desktop with a short viewport, light/dark/ocean themes, an intentionally missing release file, and an existing lead list of 2,407 synthetic records. Integration and payment actions are exercised using fixtures. Live record edits in the Vercel preview use the project’s configured CRM services.

The interactive daily brief switches between today’s enquiries and the seven-day departure queue. The count is linked to its underlying records. Independent scene objects, layers and shadows change with the selection.

Nine travel objects and three desk characters are stored in `public/travel-objects` as transparent WebP files. The shared `TravelObject` renders them at the appropriate resolution. The original venue photography remains in `public/quotation-assets`.
