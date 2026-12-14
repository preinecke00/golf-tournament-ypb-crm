# Golf Tournament CRM

A shared, live tracker for running a charity golf tournament: sponsor outreach, raffle and auction donors, foursomes and player rosters, and committee task plans, all rolled up into one view of progress toward the fundraising goal.

I built it for the volunteer board that runs our annual tournament. Before it, outreach lived in a mix of spreadsheets, a donor master file and group chats, so nobody could answer "who is talking to which company, and how close are we to the goal?" without a meeting.

**[Try the demo](https://preinecke00.github.io/golf-tournament-ypb-crm/?demo)**. It runs on made-up sample data, needs no sign-in, and resets when you reload.

![Overview: goal progress and the four revenue streams](overview.png)

## What it does

- **Path to the goal.** A fairway progress bar shows dollars committed against the goal, with open asks drawn as a hatched band. Below it, four cards break the goal into revenue streams (sponsorships, foursomes, day-of fundraising, silent auction), each with its own target. Goal, targets, field size and prices are edited in one Plan dialog, no code changes needed.
- **Sponsor pipeline.** Every prospect has a contact, the board member who owns the ask, a status, a package and an amount. Prior giving history and lifetime totals come from the donor file, so renewals, win-backs and new prospects are easy to tell apart. Package inventory tracks what has sold, including the named sponsorships inside each tier (only one Cart sponsor, one Towel sponsor), and warns when more past buyers want a package than there are slots. Prospects and donors can be flagged High, Medium or Low priority, then filtered and sorted by it.
- **Raffle, auction and in-kind donors.** Items are grouped into themed baskets and auction lots, with secured value per basket. Baskets and categories are dropdowns, with an option to add a new one.
- **Foursomes and the course roster.** A tee sheet covers holes 1 through 18 (A and B starts) and shows the field filling up against a player cap, including how many spots sponsor foursomes would use if every package sells. Sponsor packages that include a foursome automatically create a roster to fill. One click exports the player list, sorted by starting hole, for the golf course.
- **Committees and tasks.** Each committee has a card with its members, progress and overdue count. Tasks have an owner and an optional co-owner, a workstream picked from a list, due dates, status and dependencies. Tasks that overlap tracker data show live numbers. For example, "Assign board members to priority prospects" displays how many renewal prospects have an owner, computed from the sponsor list rather than updated by hand.
- **Board view.** A roster with committee assignments, each member's personal contributions, and a leaderboard of dollars secured.
- **Discussion.** Board members post open questions or notes, tag teammates, reply in threads and mark questions resolved. A note can be tied to a sponsor, foursome or task and opened from that record.
- **Activity log.** Every save records who made it, when, and each field's before and after value, for example "Status: Contacted → Committed." The log can be filtered by person, area or text, shows a badge for changes made since your last visit, and keeps a copy of deleted records so they can be restored in one click. Each record also shows who last edited it.
- **Exports.** CSV exports of every list, plus a full JSON backup.

| Sponsors | Committees and tasks | Foursomes |
|---|---|---|
| ![Sponsors](sponsors.png) | ![Committees](committees.png) | ![Foursomes](foursomes.png) |

## How it works

The app is two static files hosted on GitHub Pages: `index.html` holds the UI and logic, and `backend.js` holds data and sign-in. There is no server and no build step.

```
Browser (GitHub Pages)
  index.html   UI, rendering, all tracker logic
  backend.js   one small data interface: collection().onSnapshot / doc().set / update / delete
     |-- live mode:  Firebase Auth (Google sign-in) + Cloud Firestore
     '-- demo mode:  the same interface over an in-memory store seeded by demo.js
```

- **Real-time by default.** Every list subscribes to its Firestore collection, so when one board member changes a status, everyone else's screen updates within a second. There's no save button and no "refresh to see changes."
- **One interface, two backends.** The UI never imports Firebase directly. It calls a tiny adapter (`collection`, `doc`, `onSnapshot`, `set`, `update`, `delete`). Demo mode swaps in an in-memory implementation of the same interface, which is how the public demo runs with no account and no risk to real data.
- **The change and its log entry are one write.** Every save goes through a single function that diffs the new values against the last-seen copy and commits the record and its activity entry in one Firestore batch. A change can't land without its log entry.
- **Derived numbers, not typed numbers.** Goal progress, package inventory, roster completeness and the live task metrics are all computed from the records on every render. Nobody maintains a total by hand, so the totals can't drift.
- **Event details live in data, not code.** Event name, date, venue, goal, targets and last year's benchmarks are stored in a settings document. The same code can run any tournament.

## Security model

The repository is public. The data is not.

- Firebase web config values identify the project. They are not secrets, and Google documents them as safe to publish. Access is enforced by Firestore security rules on the server.
- `firestore.rules` allows reads and writes only for signed-in users with a verified Google email that appears in an `allow` collection. Everyone else, signed in or not, is denied.
- Admins (`allow/{email}.admin == true`) can add or remove people from the app's **Manage access** screen and import backups. Non-admins can't change the access list.
- Discussion posts are signed by their author. Only the author can edit a post, anyone on the list can resolve or reopen it, and the rules reject a post made under someone else's email.
- The activity log is append-only. The rules let members create entries only under their own email with `at == request.time` (the server's clock), and deny every update and delete, so entries can't be backdated, edited or removed from the app or the API.
- Real donor data is never committed. `.gitignore` blocks backup JSON, CSV and Excel files. Backups go to the board's shared drive.

## Running your own copy

1. Create a Firebase project on the free Spark plan. Enable **Cloud Firestore** (production mode) and **Authentication → Google**.
2. Register a web app and paste its config into `firebaseConfig` in `backend.js`.
3. In Firestore **Rules**, paste the contents of `firestore.rules` and publish.
4. In Firestore **Data**, create a collection `allow` with a document whose ID is your Google email in lowercase and one field, `admin` (boolean, `true`). This is the only manual step: it makes you the first admin.
5. Turn on GitHub Pages for the repo (Settings → Pages → deploy from `main`, root).
6. In Firebase **Authentication → Settings → Authorized domains**, add `preinecke00.github.io`.
7. Open the site, sign in, and add everyone else from **Manage access**. To bring in existing data, use **Import backup** with a backup JSON file.

To try it locally, run `python3 -m http.server` in the folder and open `http://localhost:8000/?demo`.

## Tech

Vanilla JavaScript (ES modules), HTML and CSS, Firebase Authentication, Cloud Firestore, GitHub Pages. No framework and no build tooling. The page loads in one request plus the Firebase SDK, and anyone on the board can read the source.
