# Project UI and Design Guidelines

## Session startup

- At the start of every new session, read `HANDOFF.md` before making changes
  or continuing work. Use it to recover the latest project state and decisions.
- Verify relevant files and live services when needed, since handoff details
  may be stale. Follow the user's latest instructions if they conflict.

## Design reference

The original interface is in `index.html`, `styles.css`, and `assets/`.
Use it as the visual reference when adding or changing features.

The project has three connected views:

- `#register`: a mobile-oriented registration flow with a light background,
  white rounded cards, clear form labels, large inputs, and a prominent
  blue action button.
- `#console`: a desktop-oriented staff dashboard with status summaries,
  participant lists, draw controls, and an ordered gift distribution queue.
- `#stage`: a 16:9 projector display themed around the Goblet of Fire,
  using a dark background, blue flames, flying parchment, sparks, and
  light effects. The special round uses gold flames and accents.

## Visual system

- Preserve the existing `Noto Sans Thai` typography and Material Symbols
  Outlined icons where practical.
- Reuse the design tokens in `index.html`, including primary blue `#2163E8`,
  accent gold `#E5A930`, success green `#1E874B`, dark surface `#0E1629`,
  and light surface `#EEF2F9`.
- Reuse existing card shapes, spacing, button treatments, status colors,
  and responsive behavior when adding new UI.
- Preserve the stage artwork in `assets/goblet-idle.png`,
  `assets/goblet-draw.png`, and `assets/goblet-bonus.png`, together with
  the existing stage animations where practical.

## Extending the system

- Use Vanilla JavaScript and Supabase by default for the current scope.
  Reassess the need for a frontend framework if UI state or team
  collaboration becomes substantially more complex.
- Separate API calls from UI rendering where practical. Preserve API
  contracts and server-side authorization when refining the frontend.
- Integrate new registration, staff, database, and gift-matching features
  into the existing views and visual system.
- Do not replace the existing interface with a separate generic-looking
  interface when adding backend functionality.
- A separate test page may be used for development, but do not present it
  as the final user-facing design without the user's approval.
- Preserve existing design and behavior where practical. If a feature or
  constraint requires a major visual change, explain the reason and show
  the proposed change to the user before proceeding.
- Check the affected views visually at appropriate screen sizes after UI
  changes. State any visual checks that could not be completed.

## Product scope

- Build an event participation system for the Computer Engineering
  New Year event. Gift exchange is one optional activity within the
  system, not a requirement for attending the event.
- Support general activity draws and prize draws independently of
  gift exchange. All draw types must use the shared event attendance
  list where applicable.
- Maintain a shared participant list that can support other activities.
  Keep event attendance separate from activity-specific participation,
  eligibility, and results.
- Register participants when they arrive at the event.

## Participant registration

- Keep the mobile registration flow simple and clear. Staff may guide
  participants through the process.
- Collect full name, nickname, and year/group. Require a student ID
  for students. For teachers, staff, and other participants, provide
  an optional reference ID instead.
- Complete event registration before asking whether the participant
  brought a gift. Participants without gifts can finish at that point.
- Do not assume nickname and year uniquely identify a participant.
- Show a clear success state. Keep participant-facing text focused on
  what to do next and make error messages actionable.

## Gift exchange

- After event registration, participants may choose to join the gift
  exchange. Guide them to give the gift to staff and wait for staff
  to attach and communicate its gift number.
- Participants enter the gift number provided by staff and confirm
  that they handed over the gift. The gift number remains separate
  from the registration PIN.
- Use a shared four-digit event registration PIN configured by staff
  for the gift exchange. Do not hard-code the PIN in client code or
  commit a real PIN to the repository.
- Show the gift number prominently after successful gift registration
  and tell the participant to remember or photograph it.
- Only participants registered for the gift exchange are eligible
  for its draw. Handle duplicate gift numbers and registration errors
  with clear instructions to contact staff.
- Treat the shared PIN as a convenience code, not proof of an
  individual's identity. Preserve server-side access controls and
  protections against repeated attempts.

## Activity and prize draws

- Support random selection of attendees for general activities and
  prize giveaways without requiring a gift-exchange registration.
- Allow staff to select an activity and draw eligible attendees.
- Keep eligibility and draw history separate for each activity.
- Start with one attendee per draw. Design for selecting multiple
  attendees per draw in the future.
- Let staff configure whether an attendee may be selected again
  within the same activity.
- Show the selected attendee's nickname and event number on the
  staff-authorized stage display.
- Record draw results so staff can review previous selections.
- For prize draws, allow staff to record the prize and confirm
  delivery.
- Protect draw controls and results with server-side staff access
  controls.

## Staff and activity management

- Provide staff with a view of all event participants, including those
  who do not exchange gifts, and a separate gift-exchange view.
- Keep each activity's eligibility and draw results separate so that
  participating in one activity does not automatically affect another.
- Protect staff functions on the server. Do not expose service-role
  credentials in browser code.

## Current prototype and verification

- Treat the current application as a test system: event attendance,
  gift exchange, activity/prize draws, and the staff-authorized stage
  now connect to the Supabase Edge Gateway, while `tools/mock-api.js`
  provides an in-memory mock backend for local frontend development.
- Do not claim the system is production-ready or synchronized cleanly
  across all live conditions without verifying the deployed database,
  Edge Functions, backup/restore, rate limiting, and cross-device flows.
- Do not use real participant information in the test environment.
  Use clearly identified test data and report whether it was removed.
- When changing registration, gift exchange, activities, or the stage,
  test both student and non-student flows, participants with and
  without gifts, relevant validation and duplicate cases, staff views,
  and stage visibility/controls. Report any untested backend,
  cross-device, or visual behavior.
