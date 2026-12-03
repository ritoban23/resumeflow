# ResumeFlow

A small, free, browser-only tool for keeping **one master resume** and making as many
**tailored versions** of it as you need: one per role, company or length.

An independent open-source project. It is not affiliated with any commercial resume service.

## Why

Most resume builders make you duplicate a whole resume for each job, so a fix to one fact has
to be repeated everywhere. Here you write your content once (**Master content**) and each
**version** just chooses which sections, items and bullets to show, in what order, and can
reword a bullet for that version only.

## Features

- **Master content + versions.** Edit a fact once and every version updates. Reword a bullet
  per version without touching the master.
- **Resume templates** (Classic, Simple, Modern), chosen with live thumbnails when you create
  a version and switchable later in the editor.
- **Drag to reorder** sections, items and bullets (or focus a grip and use the arrow keys).
- **Real pagination.** Entries never split across pages and headings stay with their first
  entry. Live preview shows the pages; **Download PDF** prints one sheet per page.
- **Cover letters** with two templates, live preview and PDF.
- **Job tracker** board (Wishlist, Applied, Interview, Offer, Rejected). Record which resume
  version and cover letter you sent to each company.
- **Backup / restore** everything as one JSON file.
- No build step, no backend, no account, no tracking.

## Run it

You only need a static file server (opening `index.html` directly can work, but a server is
more reliable):

```sh
python3 -m http.server 5173 --bind 127.0.0.1
# then open http://127.0.0.1:5173
```

or `npx serve`, or any static host.

## Your data

- Everything is stored in your browser's `localStorage`. It never leaves your machine, and
  it is **per browser and per address**: a different browser, device or port starts empty.
- Use **Export backup** on the Resumes page to keep a copy, and **Import backup** to restore.
- To start from your own content instead of the sample, either type it into **Master
  content**, or create `seed.personal.js` (git-ignored) that sets `window.SEED`. See the
  comment at the top of `seed.js` for the shape.

> **If you deploy this publicly, do not put real personal details in any file that is
> served.** Anything in a deployed `seed.js` is readable by every visitor.

## Files

| File | What it is |
| --- | --- |
| `index.html` | Page shell and dialogs |
| `app.js` | All app logic (data model, rendering, pagination, drag and drop) |
| `styles.css` | App and resume styles |
| `seed.js` | Fictional sample data |
| `check.sh` | Syntax and sample-data sanity checks (`zsh check.sh`) |

## Fonts

Loads Source Sans 3 and DM Sans from Google Fonts. Offline it falls back to system fonts and
the layout shifts slightly.

## Status

Early. Layout and page breaks have been checked against a small number of resumes only, so
compare your first PDF carefully before sending it.
