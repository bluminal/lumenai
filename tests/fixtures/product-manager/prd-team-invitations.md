# Product Requirements Document: Team Invitations

## 1. Vision & Purpose

Corkboard is a shared whiteboard tool. Today a workspace grows only when someone emails our support team to add colleagues. We want workspaces to grow on their own: people already in a workspace bring in the people they work with, without waiting on us.

## 2. Target Users / Personas

- **Workspace admin (Priya, operations lead):** set up the workspace, pays for it, and wants control over who gets in.
- **Member (Tom, designer):** uses boards daily and wants to pull a colleague into a board he is working on right now.

## 3. Functional Requirements

### Theme: Sending invitations

#### FR-1: Invite by email
A user enters one or more email addresses and sends invitations. Each recipient gets an email with a link to join the workspace.
- Acceptance: entering up to 20 addresses at once sends one email per address; invalid addresses are flagged before sending.

#### FR-2: Who can invite
Any member of a workspace can invite as many teammates as they like. Growth should never be blocked by having to find an admin.
- Acceptance: the "Invite" button is visible to every member on every board.

#### FR-3: Invitation lifetime
Invitation links expire 7 days after they are sent. An expired link shows a friendly page explaining that the invitation is no longer valid.
- Acceptance: a link opened on day 8 shows the expired page and does not grant access.

#### FR-4: Invite from a board
A member can invite someone directly from a board's share menu. The invited person lands on that board after joining.
- Acceptance: after accepting, the new member's first screen is the board they were invited from.

### Theme: Managing invitations

#### FR-5: Pending invitations list
Workspace managers can see all pending invitations, who sent them, and when.
- Acceptance: the list shows email, sender, and sent date, sorted newest first.

#### FR-6: Revoking
Owners can revoke a pending invitation. Pending invitations remain valid until someone with the right permissions revokes them, so that a recipient who is on holiday can still join when they are back.
- Acceptance: a revoked link shows the "no longer valid" page.

#### FR-7: Resend
The sender can resend an invitation that has not been accepted.
- Acceptance: resending delivers a new email to the same address.

### Theme: Joining

#### FR-8: Accepting an invitation
A recipient without an account creates one from the link; a recipient with an account joins with one click.
- Acceptance: both paths end with the user inside the workspace.

#### FR-9: Experience
The invitation flow should be fast and delightful.

## 4. Non-Functional Requirements

- Invitation emails are sent within 1 minute of the request.
- Invitation links are single-use and cannot be guessed.

## 5. Out of Scope

- Bulk import from CSV or from a directory (Google Workspace, Okta).
- Invitations by SMS or chat apps.

## 6. Success Metrics

- 40% of new members join through an invitation within three months of launch.
- Support tickets asking us to add users drop by 80%.

## 7. Assumptions & Constraints

- Plans: Free workspaces are limited to 5 members; Team and Business workspaces are billed per member, per month.
- We use the existing transactional email provider.
- Legal has confirmed we may email invitees who are not yet customers, once per invitation.
