# Allowance plan screenshots

Version 1 captures the real connected Sandbox workflow in Light Mode. Crops
contain only the relevant dialog or allowance section, excluding browser,
operating-system, private workspace, and developer controls.

Create a disposable prepaid `api_requests` meter and customer. Create
`basic` (Basic API requests), issuing 1,000 units every six hours with a
500-unit rollover cap, starting at 04:20 UTC on the capture date. Create
`team_api` (Team API requests), issuing 2,500 units monthly with a 1,000-unit
cap; capture the filled creation dialog. Edit its quantity to 3,000 (version 2).
Assign Basic to the customer, then schedule a switch to Team at the next
renewal. Capture the assignment dialog and customer allowance section.

The recorded capture date is 22 November 2026 and the next renewal is 10:20 UTC.
Keep the example state, filenames, and dates synchronized when refreshing.
Never use a real tenant's data for screenshot fixtures.

## Assignment visibility and revision recovery

The second fixture was captured on 14 December 2026. Use a disposable Sandbox
project with the prepaid `api_requests` meter. Create `team_api` (Team API
requests) with 2,500 units each month and a 1,000-unit rollover cap. Revise the
quantity to 3,000 in version 2.

- [Customer assignments](allowance-plan-assignments-light-v1.png) shows Northstar
  Labs following the plan and Relay Studio scheduled to start on 15 December
  2026 at 09:00 UTC.
- [Revision recovery](restore-allowance-plan-revision-light-v1.png) shows the
  settings from version 1 before publication. Publishing creates version 3
  with 2,500 units each month and a 1,000-unit rollover cap.

Publish synchronized copies with the allowance guide when `consumel-docs` is
built. These client-owned assets are the publishing source.
