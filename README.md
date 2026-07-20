# Airline Fuel Management System — Web

Angular single-page application for the Airline Fuel Management System. Consumes the
[`airline-fuel-ms-api`](https://github.com/sandhoshsivanM/airline-fuel-ms-api) backend
(ASP.NET Core 10 + EF Core).

## Stack

| Layer | Technology |
| --- | --- |
| Framework | Angular (standalone components, TypeScript) |
| Styling | Tailwind CSS, PostCSS |
| Tooling | Angular CLI, Prettier, EditorConfig |
| Deployment | Render (static site — see `render.yaml`) |

## Running locally

**Prerequisites:** Node.js 20+ and npm.

```bash
npm install
npm start          # dev server on http://localhost:4200
```

The app expects the API to be reachable. Start
[`airline-fuel-ms-api`](https://github.com/sandhoshsivanM/airline-fuel-ms-api) first, then
point the frontend at it via the environment configuration in `src/`.

## Build

```bash
npm run build      # production bundle into dist/
```

## Deployment

`render.yaml` configures this as a Render static site. Pushing to the default branch
triggers a build and deploy.

## Project structure

```
src/                 application source
public/              static assets
render.yaml          Render deployment config
tailwind.config.js   Tailwind theme
```

## Related

- **API:** [airline-fuel-ms-api](https://github.com/sandhoshsivanM/airline-fuel-ms-api) — ASP.NET Core 10, EF Core, JWT auth
