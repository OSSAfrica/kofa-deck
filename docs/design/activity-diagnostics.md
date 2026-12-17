# Activity and diagnostics

The first activity log is a local support aid for chart spreadsheet imports. It
keeps the latest 200 structured events in memory for the current page session;
it does not send them to a service or store them in the presentation. Users can
open Activity from the editor header, read the help text for each stable code,
and copy the recent entries when asking for support.

Log summaries and details must not contain slide text, cell values, file names,
or other user content. Record only the operation, stable code, severity, time,
and safe context needed to diagnose the failure. Avoid logging high-frequency
events such as pointer movement or keystrokes.

Codes and their self-service explanations live together in
`apps/web/src/lib/activity/activity-log.ts`. New app areas can use
`recordActivity` with a documented code and a user-readable summary. The initial
catalog covers spreadsheet file rejection/read failures, chart-data validation,
chart insertion, chart-data replacement, and a replacement target that no
longer exists. Expand the catalog as other flows adopt the log.
