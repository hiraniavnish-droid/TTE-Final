# The Tourism Experts CRM

This is an employee workspace for a travel agency. Today opens on the next actionable lead and the employee’s actual work. Performance contains the financial and period-based reporting.

Use the shared tokens in `styles/crm.css`. Light mode uses warm paper, forest ink and sage. Use peach for attention and pale periwinkle for selected secondary details. Dark and ocean modes have their own text, surface and focus colours. Set operational text in Plus Jakarta Sans. Use an editorial serif selectively for names and greetings. Compose new illustrations from independent transparent cutouts in `public/travel-objects` using `TravelObject`. Give each object its own position and scale. Draw the surface, shadows and selected state in CSS, and keep text, values and buttons in the DOM. Prefer a single small object beside a title in data-dense views.

Desktop uses a labelled navigation rail with search, New lead, and account controls. Keep the saved narrow-rail preference. On phones, use the compact header, safe-area-aware bottom dock and More menu; reserve horizontal scrolling for a deliberate tab strip, table or board. Keep the next action visible when filters and sidebars collapse.

Show progress from real work. Use brief, optional motion for a completed task, control press or route change, and respect reduced motion. Keep negative and empty states legible. Reuse the shared Button, Card, Modal, tabs and form controls. Dialogs scroll within the viewport, accept Escape, and restore keyboard focus. Phone inputs use 16px text.

Preserve permissions, routing, integrations, quotation calculations and financial reporting. Test with fictional customers. See `docs/ui-refresh/REVIEW.md` for the earlier review and baseline limitations.
