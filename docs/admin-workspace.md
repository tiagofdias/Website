# Admin workspace redesign

The admin route uses the portfolio's Poppins typography and navy/cyan palette, with a dedicated sidebar, page navigation, content collections, and a focused editor drawer. Login uses the same visual system. On phones, navigation is a modal drawer and secondary record actions are grouped under More.

## Owner workflows

- Search content by title, description, organization, or technology, and filter published/hidden records.
- Open a focused editor to create or update projects, certifications, career roles, education, articles, or the profile/CV. All inputs have persistent labels.
- Keep/discard unsaved changes explicitly. Failed saves keep the draft. File reading disables save until the selected asset is ready.
- Use desktop drag handles or labeled arrow controls to set display order. Phone More panels expose equivalent up/down actions. Filtering disables reordering to avoid moving entries in an ambiguous subset.
- Publish/hide entries with clear status badges; errors do not falsely report success.
- Preview and select GitHub/Medium imports. Existing entries are not overwritten, new entries start hidden, and closing an import prevents a late response from reopening it.
- Import GitHub reads each ticked public repository: website, repository link, About text, languages with percentages, and the media in its root `demo` folder. Fill from GitHub in the project editor does the same for one project, as an unsaved draft.
- Confirm deletion with the record name. A failed delete leaves the record and confirmation available.
- Manage demo videos, screenshot URLs/uploads, Drive imports, credential PDFs/images, structured biography parts, languages, skills images, and the CV. Large unchanged media fields are omitted from updates.
- Review visitor metrics, traffic, referral/device/browser/OS/country/language breakdowns.
- Change the admin username and/or password in Settings after confirming the current password. Leave the new password blank for a username-only update.
- Register a passkey, sign in with password or passkey, and sign out.

Editor dialogs track the visual viewport to keep controls and the focused input visible with a mobile keyboard. Native modal focus handling restores focus to the initiating control. Buttons used on touch screens have 44px targets.

## Code organization

- `src/components/AdminPanel.jsx`: workspace, content requests, editor lifecycle, ordering, publication, imports, deletion, and passkey registration.
- `src/components/admin/AdminUI.jsx`: shared labeled fields, buttons, icons, and modal behavior.
- `src/components/admin/adminConfig.js`: section definitions, defaults, and record helpers.
- `src/components/admin/ContentFields.jsx`: section-specific editor fields and staged uploads.
- `src/components/admin/AdminAnalytics.jsx`: visitor metrics.
- `src/components/admin/AdminSettings.jsx`: account security controls.
- `src/admin.css`: scoped admin and login styling.

The old inline admin layout and CSS overrides were removed. The public portfolio remain available.

## Backend media fix

Backend version 3.1 (`9edb9f1`) preserves certification images on metadata-only updates, including publication and ordering. Explicit manual image updates are preserved. Changing PDF sources regenerates previews; extraction errors return a readable 422 response without overwriting the existing record. Missing records and invalid link-list input do not write data.

No real portfolio entries or passkeys are changed by the verification scripts.

## Verification

- `npm run build`
- `node scripts/verify-admin-workspace.mjs`: search/filter, create/edit, failed-save recovery, dirty guard, video fields, safe delete/error handling, imports/cancellation, publication/order, credential previews, biography/CV upload, education/career/article saves, visitor analytics and account security. All API mutations are mocked.
- `node scripts/verify-admin-responsive.mjs`: all eight views from 320px to 2560px, editor, mobile navigation, More actions, keyboard-sized viewport, and login/sign-out flows.
- `node scripts/verify-admin-passkeys.mjs`: real browser WebAuthn calls with a virtual authenticator and mocked backend verification, covering registration and sign-in.
- `node --test server/certificationUpdate.test.cjs`: regression cases for safe credential updates.
- `node scripts/verify-project-media.mjs` and `node scripts/verify-without-assistant.mjs`: public portfolio, media and assistant-removal checks.
- Scoped ESLint checks pass with `react/prop-types` excluded, consistent with the repository's existing plain-JSX component style. The full repository lint baseline was not changed.

## Sign-in credentials

Settings includes the current username, current-password confirmation, optional new password (12-128 characters), and confirmation. The API never returns a password or hash. Incorrect current passwords and failed saves keep the draft and do not replace credentials. Successful updates renew the current browser token and invalidate older sessions. Passkey records and the stable WebAuthn user handle remain unchanged.

The initial account still uses ADMIN_USERNAME and ADMIN_PASSWORD from the server environment until the first successful update. That update creates a dedicated AdminAccount record with a salted scrypt hash and a credential version. Subsequent logins use the database record exclusively; the original environment password is no longer accepted. The account uses a fixed MongoDB primary key and version-checked atomic updates to avoid concurrent overwrites. Sign-in/change attempts are throttled in memory per server process.

Verified using server/adminAccount.test.cjs, server/adminAccountRoute.test.cjs and scripts/verify-admin-credentials.mjs, including migration, session invalidation, failed writes, concurrency, changed credentials, mobile layout and passkeys. Browser writes are mocked; verification does not change real credentials.

## Session length

A sign-in lasts seven days. If the session ends while an editor is open, the editor stays open behind a sign-in dialog, so unsaved edits can still be saved after signing in again. With no editor open, the login page is shown. Changing the sign-in details still ends every other session immediately.

Verified using `server/adminAccountRoute.test.cjs` and `scripts/verify-admin-session.mjs`.

## GitHub project import

`src/utils/githubImport.js` reads GitHub from the browser without a token, so only public repositories work and GitHub allows 60 requests an hour. The list costs one request and each project read costs two (Fill from GitHub costs three). Repositories are read when ticked. When the limit is reached, the import stops and says when to try again, instead of saving an incomplete project.

- `demo` must be at the root of the repository. Images may be in subfolders and are ordered by path, so names such as `1.png`, `2.png` set the order. The first `.mp4` is the demo video, and `.webm` is used when there is no `.mp4`. An image named `preview` is skipped when there are others.
- Media stays on GitHub and is linked through `HEAD`, so replacing a file under the same name updates the portfolio. Renaming or deleting it breaks the link until the project is filled again.
- GitHub serves videos without a video type. If a browser refuses one, the player uses `/api/media/github-video`, which streams only videos saved on a project.
- Languages are stored in `code_languages` and shown as a bar on the project page. Languages under 10% are stored but not shown. Their names are also added to the project's tags, so search keeps working.

Checks: `node --test scripts/github-import.test.mjs server/projectVideo.test.cjs scripts/verify-project-video.test.mjs` and `node scripts/verify-admin-workspace.mjs`.
