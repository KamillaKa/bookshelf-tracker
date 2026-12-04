# Bookshelf Tracker

A personal bookshelf and reading tracker built with Vite, TypeScript, HTML and CSS. Add books, update their reading status and rating, then search or filter your collection. Everything is saved in this browser with `localStorage`.

## Features

- Add, edit and remove books from a card-based shelf
- Reading status: want to read, reading, or finished
- Optional 1–5 star ratings, which you can change from a card or the edit form
- Search by title or author, filter by status, and sort by recently added, title, author or rating
- Simple statistics: total books, counts per status, average rating, and books finished this year
- Data stays in `localStorage`, and corrupt or invalid stored data is ignored safely
- Empty states for a new shelf and for searches or filters with no matches
- Works well on phones and larger screens, with labelled controls, visible focus states and status announcements

## Run locally

You need Node.js 20 or later.

```bash
npm install
npm run dev
```

Then open the local URL printed by Vite, usually `http://localhost:5173/bookshelf-tracker/`.

Other useful commands:

```bash
npm test        # unit tests for storage, validation, filtering and statistics
npm run build   # production build
npm run preview # preview the production build
```

The preview server also uses the `/bookshelf-tracker/` path, so open `http://localhost:4173/bookshelf-tracker/`.

## GitHub Pages

The Vite `base` path is set to `/bookshelf-tracker/` so the built site can be served from `https://<user>.github.io/bookshelf-tracker/`. The intended GitHub Pages workflow uses the official `configure-pages`, `upload-pages-artifact` and `deploy-pages` actions to build and publish the `dist` folder on each update to `main`.

This repository is private. GitHub Pages for private repositories requires a paid GitHub plan, and Pages still needs to be enabled on the repository. Adding or updating `.github/workflows/deploy.yml` also requires a GitHub token with the `workflow` scope, which the current `uGym` login does not have, so that file is not on `main` yet. The workflow file is in the first commit and in the working tree, ready to restore once that scope is available.
