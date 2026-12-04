# Bookshelf Tracker

A personal library and reading tracker designed to help users organize their book collections and monitor their reading progress. The application combines collection management, search and filtering functionality, and reading statistics in a responsive card-based interface.

## Live Demo

[Try Bookshelf Tracker](https://kamillaka.github.io/bookshelf-tracker/)

## Features

- Add, edit, and remove books
- Manage reading statuses: want to read, reading, and finished
- Rate books using a five-star rating system
- Search books by title or author
- Filter books by reading status
- Sort books by title, author, rating, or date added
- View reading statistics and average ratings
- Save book collections automatically using localStorage
- Handle empty collections and search results
- Responsive and keyboard-accessible interface

## Technologies

- HTML5
- CSS3
- TypeScript
- Vite
- Web Storage API (localStorage)
- Vitest
- GitHub Actions
- GitHub Pages

## Technical Implementation

The application uses TypeScript to manage book data, application state, search and filtering operations, and dynamic interface updates.

Book management follows CRUD principles, allowing users to create, read, update, and delete entries in their personal collection.

The application runs entirely in the browser and does not require user accounts, a backend, or an external database.

## Getting Started

### Prerequisites

- Node.js 22.12 or newer within a supported release
- npm

### Installation

Clone the repository:

```bash
git clone https://github.com/kamillaka/bookshelf-tracker.git
cd bookshelf-tracker
```

Install dependencies:

```bash
npm install
```

Start the development server:

```bash
npm run dev
```

Open the local URL displayed in the terminal.

### Production Build

```bash
npm run build
```

Preview the production build:

```bash
npm run preview
```

## Testing

The project uses Vitest for unit testing. Tests cover core application logic, including data validation, storage handling, filtering, and reading statistics.

Run the tests:

```bash
npm test
```

Run tests in watch mode:

```bash
npm run test:watch
```

## Deployment

The application is hosted on GitHub Pages. GitHub Actions automatically builds and deploys the application when changes are pushed to the main branch.

## Data Storage

Book collections and reading information are saved locally in the user's browser. No personal data is sent to an external server.

Clearing browser storage will remove the saved collection.

## Future Improvements

- Integration with a public book API
- Book cover images
- Personal reading goals
- Reading history and additional statistics
- Collection import and export