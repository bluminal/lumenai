# Product Requirements Document: Customer Data Export

## 1. Vision & Purpose

Fieldnote is a CRM for small sales teams. Customers ask us weekly for a copy of their data: for board reports, for audits, and occasionally because they are evaluating a competitor. Today each request is a support ticket and an engineer's afternoon. We want customers to help themselves, and we want to be the vendor that makes leaving easy, because that is what makes staying feel safe.

## 2. Target Users / Personas

- **Sales operations manager (Marta):** builds monthly reports in spreadsheets; wants contacts, deals, and activity out of Fieldnote without asking anyone.
- **Account admin (Jon, founder):** occasionally needs a complete copy of the company's data for an auditor or a migration.

## 3. Functional Requirements

### Theme: Self-service export

#### FR-1: Export a list
From any list view (contacts, companies, deals), a user can export the rows matching the current filters as CSV or XLSX.
- Acceptance: the exported file contains exactly the rows and visible columns of the filtered list.

#### FR-2: Full account export
An account admin can request a complete export of the account: all contacts, companies, deals, notes, and attachments, as a ZIP archive of CSV files plus the attachment files.
- Acceptance: the archive contains one CSV per object type and every attachment, with a manifest listing row counts.
- Acceptance: accounts of any size are supported; our largest account today holds about 50 million activity rows and 10 GB of attachments.

#### FR-3: Recent activity export
A user can export their recent activity (calls, emails, meetings logged).
- Acceptance: the file contains the user's recent activity.

#### FR-4: Scheduled exports
A user can schedule a list export to be emailed to them weekly or monthly.
- Acceptance: the scheduled file arrives on the chosen day with the filters saved at the time of scheduling.

#### FR-5: Export history
Users can see their past exports.

#### FR-6: Permissions
Exports respect the same record-level permissions as the list views: a user never receives a record they could not open in the app.
- Acceptance: a sales rep restricted to their own deals exports only their own deals.

## 4. Non-Functional Requirements

- NFR-1: Every export completes and is ready to download within 30 seconds of the request.
- NFR-2: Export files are available for download for 7 days and are then deleted.
- NFR-3: Exporting must not degrade app performance for other users in the account.
- NFR-4: Every export request is recorded in the account's audit log.

## 5. Out of Scope

- PDF exports and formatted reports.
- Exporting to third-party destinations (Google Sheets, S3, data warehouses).
- Importing data.

## 6. Success Metrics

- Support tickets requesting a data extract fall from about 60 per month to under 10 within two months of launch.
- 30% of active accounts use list export at least once a month.
- Support tickets about PDF export formatting fall by 50%.

## 7. Assumptions & Constraints

- Attachments are stored in our existing object storage.
- XLSX has a hard limit of 1,048,576 rows per sheet.
- Legal requires that a full account export be requested by an account admin and confirmed by email.
