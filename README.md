# TeachMatch
A local React and Node.js application for shared weekly teaching placements in rural schools. SQLite is built into Node. The dark interface, font, icons and compiled frontend are included.
## Start on Windows
Extract the ZIP and open PowerShell in the TeachMatch folder containing package.json. With Node.js 24 or newer installed, run:
```powershell
npm start
```
Open http://localhost:3000. For source edits run npm ci then npm run build.
## Present the two-school timetable
1. Open Explore demo accounts and choose Ananya. Apply to the Monday and Wednesday mathematics classes.
2. Sign out, enter Aruvu High School, open Applications and confirm Monday. Repeat as Tavare Valley School for Wednesday.
3. Return as Ananya and open Timetable. Each demo account reopens its saved state. Demo school and teacher transactions are scoped to practice data.
## Present automatic credential review
Choose Create account and expand the practice credential instructions. The following identities are fictional, and each can be registered once per database. Use Sign in for a previously created profile.
| Role | Name | Email | Block | Credential | Reference |
| --- | --- | --- | --- | --- | --- |
| Teacher | Mira Das | mira@example.test | Kanakapura | credentials/teacher.png, B.Ed | TM-T-024 |
| School | Malnad Learning School | malnad@example.test | Kanakapura | credentials/school.png | TM-S-024 |
Use any personal test password of at least 10 characters. Submit the original corresponding image. Try an incorrect reference first to see the recorded reason, then resubmit correctly. The app checks reference, role, SHA-256 fingerprint of the complete file, name, email, block, qualification for teachers, and whether the issuer reference has already been claimed. Account and decision updates occur in one SQLite transaction. Matching practice credentials grant access to practice placements. Public demo buttons open only the three built-in demonstration accounts.
## Issuer records and limits
This is an exact-file comparison with trusted local records. A rescan or edited image will require the original file. The bundled registry contains only fictional examples. An institution can supply its own trusted JSON array using the same schema as credentials/practice-registry.json. Set TEACHMATCH_REGISTRY to its path before starting. Only load records independently obtained from issuers. Protect the local database and registry. The application does not contact government registries, prove identity ownership or verify email delivery. Unsupported documents are returned with a reason.
## Upgrade
Stop the previous version and back up data/ before copying its teachmatch.sqlite into the new folder. Previously approved records retain their status. Pending image submissions are checked automatically on startup. Earlier reviewer credentials are disabled. Sessions end when the server stops. Classes, applications and credential decisions persist.

## Shared-week planner and coverage
As Ananya, open Build my teaching week. Preview Monday at Aruvu and Wednesday at Tavare and choose Apply to both schools. Each school receives its own application. If a class becomes unavailable before submission, the server saves neither application. Each school's Opportunities page shows its weekly coverage by day, grade and subject. After confirmation, its slot changes from Open to Filled. Previously submitted classes remain visible under Applications and confirmed placements appear in Timetable.

## KG–12 and credential-backed matching
Schools choose KG, LKG, UKG or Grades 1–12, a subject and either all eligible degrees or one narrower degree requirement. See curriculum.js for grade bands and the project's matching policy. Senior secondary subjects require a relevant academic or specialist qualification endorsed for that subject. A general B.Ed alone cannot qualify someone for Grade 12 physics. The policy is configurable and is not a statement of state or board recruitment law.
The trusted issuer record must include identityCodeHash (SHA-256 of a high-entropy code delivered independently to the holder/authorised representative). For teachers, supply awards as an array of {degree,subjects} objects based on the issuer's verified qualification and specialization evidence. Only issuer-backed subjects paired with the matching award are used. See credentials/practice-registry.json for examples. Keep real codes and the registry private. This checks possession of the issuer code plus the original credential and matching profile, not biometrics or government ID.
Practice codes are MIRA-CLASS-24 (teacher) and MALNAD-REG-24 (school). Mira's issuer transcript includes B.Ed for Mathematics and B.Sc for Mathematics, Science and Physics. Registered users from earlier versions must repeat verification once under the stronger policy; existing placements are retained.
