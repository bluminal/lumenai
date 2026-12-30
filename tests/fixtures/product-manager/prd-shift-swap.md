# Product Requirements Document: Shift Swap

## 1. Vision & Purpose

Rota is a scheduling product used by 900 retail and hospitality sites. When a frontline employee cannot work a shift, the fix today happens outside Rota: a group chat, a phone call, a note on the back-office door. The manager then re-enters the change by hand. Managers tell us they spend about 6 hours a week on this, and uncovered shifts are the most common reason a site runs short-staffed.

Shift Swap lets employees arrange cover between themselves inside Rota, with the manager kept in control.

## 2. Target Users / Personas

- **Frontline employee (Sam, barista, part-time):** works 3 to 5 shifts a week. Uses only the Rota mobile app, on a personal phone. Like roughly 70% of frontline staff across our customers, Sam has no company email address.
- **Site manager (Renée):** builds the weekly schedule, is accountable for coverage and for the labor budget. Mostly on a tablet in the back office, often not reachable during service.
- **Regional operations lead (Ade):** oversees 20 to 40 sites, cares about compliance with labor rules and about consistency between sites.

## 3. Functional Requirements

### Theme: Requesting cover

#### FR-1: Offer a shift
An employee can offer one of their upcoming shifts for swap from the shift detail screen.
- Acceptance: an offered shift is marked "Looking for cover" in the employee's schedule and in the manager's schedule view.

#### FR-2: Who can take it
An offered shift is visible to eligible colleagues at the same site, who can ask to take it.
- Acceptance: only eligible colleagues see the offer; ineligible colleagues never see it.

#### FR-3: Swap or give away
The offering employee chooses either a straight swap (they take one of the other person's shifts in return) or a give-away (the colleague takes the shift and nothing is exchanged). If nobody takes the shift, the employee can drop it, returning it to the manager as an open shift.
- Acceptance: all three outcomes (swap, give-away, drop) leave the schedule consistent, with no shift assigned to two people.

#### FR-4: Notice period
Swaps must be requested in advance. A shift can be offered up to 4 hours before it starts.
- Acceptance: the "Offer shift" action is unavailable within 4 hours of the shift start.

### Theme: Approval

#### FR-5: Manager approval
Every swap requires approval by the site manager before the schedule changes. The manager has 24 hours to approve or decline.
- Acceptance: the schedule is unchanged until the manager approves; the manager sees a pending-approvals list.

#### FR-6: Same-role swaps
Swaps between two employees who hold the same role are approved automatically and take effect immediately, so that routine swaps do not wait on anyone.
- Acceptance: a barista-for-barista swap updates the schedule instantly and notifies the manager afterwards.

#### FR-7: Hours check
A swap that would put an employee above 40 scheduled hours in the week is blocked, and the manager is shown what the resulting overtime would cost so they can override.
- Acceptance: the override screen shows the additional cost in the site's currency.

#### FR-8: Confirmation
Once a swap is approved, both employees confirm it by following the confirmation link sent to their company email address. The swap is final when both have confirmed.
- Acceptance: the schedule shows the swap as final only after both confirmation links have been followed.

### Theme: Keeping people informed

#### FR-9: Notifications
Employees and managers are notified of offers, requests, approvals, and declines by push notification and by SMS.
- Acceptance: each event produces one push notification and one SMS to each affected person.

#### FR-10: Swap storage
Swap requests are stored in a DynamoDB table keyed by `swap_id`, with a global secondary index on `shift_id` so that the schedule view can look up pending swaps for a shift.
- Acceptance: looking up swaps by shift returns in under 50 ms.

#### FR-11: History
Managers and regional leads can see the history of swaps for a site.

## 4. Non-Functional Requirements

- The feature should handle high load.
- Notifications are delivered within 1 minute of the event.
- All swap actions are available in the mobile app in English and Spanish.
- Swap history is retained for 3 years to support labor audits.

## 5. Out of Scope

- Swaps between different sites.
- Dropping a shift without a replacement.
- Overtime calculation and pay rules, which remain in the customer's payroll system.
- Open-shift bidding by employees who were not scheduled that week.

## 6. Success Metrics

- Manager time spent arranging cover falls from 10 hours a week to 3 within one quarter of a site enabling the feature.
- 60% of swaps are completed without any manager action.
- Uncovered shifts per site per month fall by 30%.
- Employees are happier with their schedules.

## 7. Assumptions & Constraints

- Messaging: to control cost, Rota does not send SMS; all employee messaging is push notification or in-app.
- Labor rules: most customers operate under agreements requiring at least 11 hours of rest between the end of one shift and the start of the next, and Rota's schedule builder already prevents managers from publishing schedules that break this.
- Roles (barista, cashier, shift lead, and so on) and each employee's roles are already configured per site in Rota.
- The mobile app is the only surface frontline employees use.
