# SITA frontend

The frontend is a React and TypeScript single-page application built with Vite.

## Local development

Start the backend using the repository's Docker Compose or backend instructions,
then run:

```sh
npm ci
npm run dev
```

Vite runs at `http://localhost:5173` and proxies `/api` and `/auth` to
`http://localhost:3000`. To change the proxy destination, copy `.env.example`
to `.env` and set `VITE_API_PROXY_TARGET`. Set `VITE_API_BASE_URL` only when
the browser should call a separately hosted API origin.

Run `npm test` for the frontend component tests. Run `npm run build` to
type-check and create the static bundle in `dist/`.
