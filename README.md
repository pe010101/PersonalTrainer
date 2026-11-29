# Personal Trainer

Front end for a personal trainer company's customer database, made with React, TypeScript and Vite.
It uses the [Personal Trainer REST API](https://juhahinkula.github.io/personaltrainerdocs/).

**Live app:** https://pe010101.github.io/PersonalTrainer/

## Features

- **Customers:** list with search and sorting; add, edit and delete (with confirmation); add a training to a customer; export all customers to CSV
- **Trainings:** list with search and sorting, customer name and date as `dd.mm.yyyy hh:mm`; add and delete (with confirmation)
- **Calendar:** all trainings by month, week or day
- **Statistics:** bar chart of total minutes per activity
- **Reset database:** restores the API's original demo data

## Libraries

- [MUI X Date Pickers](https://mui.com/x/react-date-pickers/) (with Material UI) for choosing the training date and time
- [Day.js](https://day.js.org/) for date formatting
- [Lodash](https://lodash.com/) (`groupBy`, `sumBy`) for the statistics
- [Recharts](https://recharts.org/) for the bar chart
- [Vitest](https://vitest.dev/) and [Testing Library](https://testing-library.com/) for tests
- [gh-pages](https://github.com/tschaub/gh-pages) for deployment

## Getting started

Requires Node.js 22.12 or newer.

```bash
npm ci
npm run dev
```

Open the address that Vite prints in the terminal.

## Checks

```bash
npm run typecheck
npm test
npm run build
```

## Deployment

```bash
npm run deploy
```

This builds the app and publishes the `dist` folder to the `gh-pages` branch.
