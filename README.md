# JobTrail – Job Application Tracker

A fast, private, kanban-style tracker for your job hunt. No sign-up, no backend: everything is stored in your browser.

**Live demo:** [https://nikhilyadav12889.github.io/jobtrail/]

![JobTrail screenshot](docs/screenshot.png)

## Why I built it

Spreadsheets get messy when you're applying to dozens of roles. I wanted one place to see every application's stage, know exactly when to follow up, and understand how my search is going.

## Features

- **Kanban board** with Wishlist, Applied, Interview, Offer and Rejected columns; drag and drop cards between stages
- **Automatic follow-up dates**: moving a job to *Applied* schedules a follow-up 7 days out
- **Reminders panel** for overdue and upcoming follow-ups, with one-click snooze
- **Analytics**: totals, interview rate, offer rate, and applications per week (last 8 weeks)
- **Search** across company, role, location, salary and notes
- **Import / export** as JSON (backup, merge or replace) and CSV (for spreadsheets)
- **Dark mode**, responsive layout, keyboard accessible cards
- **Privacy first**: data never leaves your browser (`localStorage`)

## Tech

Plain HTML, CSS and JavaScript (ES2020). No framework and no build step. This keeps it easy to read and deploy.

Some details worth a look in the code:
- All user text is escaped before rendering (XSS-safe) and job links are restricted to `http(s)`
- CSV export neutralises spreadsheet formula injection
- Imports are validated before they touch your data
- Date maths uses local dates to avoid off-by-one-day timezone bugs

## Run locally

```bash
git clone https://github.com/<your-username>/jobtrail.git
cd jobtrail
# open index.html in a browser, or serve it:
python3 -m http.server 8000
```

## Deploy free on GitHub Pages

1. Push the repo to GitHub.
2. Go to **Settings → Pages**.
3. Under **Build and deployment**, choose **Deploy from a branch**, select `main` and `/ (root)`, then save.
4. Your site will be live at `https://<your-username>.github.io/jobtrail/`.

## Roadmap

- [ ] Status history timeline per application
- [ ] Contacts and interview rounds
- [ ] Browser notifications for follow-ups
- [ ] Optional backend (Node + SQLite or Supabase) for sync across devices
- [ ] Tests for date and stats logic

## License

MIT
