# AGENTS.md

Instructions for AI coding agents working in **proxy-server**. For the API, setup and env variables, see [README.md](README.md).

## Project context

proxy-server is a standalone service: it has no dependency on the code, database or config of other repositories, and can be used in any project. Keep it that way, and do not add logic that is specific to esbot or to one website.

It is also part of a system of three repositories:

- [esbot](https://github.com/AndLD/esbot) ([AGENTS.md](https://github.com/AndLD/esbot/blob/main/AGENTS.md)): main repository. Scraper and event processing pipeline. The main known client of this service.
- [esbot-webhook](https://github.com/AndLD/esbot-webhook) ([AGENTS.md](https://github.com/AndLD/esbot-webhook/blob/main/AGENTS.md)): public HTTP gateway. It does not use this service.
- **proxy-server** (this one): sends requests for esbot from another machine.

The architecture diagram is in the [esbot README](https://github.com/AndLD/esbot#architecture).

## Commands

```bash
npm ci              # install
npx tsc --noEmit    # type check
npm run dev         # run locally, needs cert/ and .env.development
```

There are no tests, so the type check is the only automatic check. To try a change by hand, add `127.0.0.1` to `IP_WHITELIST`, run the app and call `/api/ping`, then `/api` with a harmless target such as `https://example.com`.

## Code map

| Path | Purpose |
| --- | --- |
| `index.ts` | Entry point. Loads `.env.<NODE_ENV>` before other imports |
| `setup/index.ts` | Starts the browser, then the HTTPS and HTTP servers |
| `setup/server.ts` | Creates the servers and reads certificates from `../cert` |
| `setup/app.ts` | Express middleware: HTTPS redirect, helmet, CORS, logging |
| `setup/routers.ts` | All routes |
| `middlewares/users.ts` | IP whitelist check for `/api` |
| `services/puppeteer.ts` | Shared browser, open pages, `fetch` from a page, cleanup of idle pages |
| `services/cron.ts` | Runs the cleanup every minute |
| `services/stat.ts` | Logs CPU, memory and page count every 30 seconds |

`utils/utils.ts` came from esbot. Only `Utils.retry` and what it needs are used here.

## Contract with clients

Other projects may use this service too, so treat the API as public and avoid breaking changes. esbot calls this service from `services/proxy.ts`, `services/websites/axs.ts` (browser mode) and `services/websites/seatgeek.ts` (direct mode). Update esbot together with any change to:

- the paths under `/api`;
- the header names `x-http-request-url`, `x-website-url`, `x-puppeteer-page-id`, `x-close-puppeteer-page`;
- the response body, which is the target's response as is, without a wrapper;
- the certificate, which esbot trusts by its copy of `cert.pem`.

## Conventions

- TypeScript, strict mode, CommonJS. Prettier: 4 spaces, no semicolons, single quotes, no trailing commas, width 100.
- A service is a module that exports one object, for example `export const puppeteerService = { ... }`.
- Log with `getLogger('<folder>/<file>')`, not `console.log`.
- If you add a custom `x-*` header, delete it before the request is sent to the target, as the main route in `setup/routers.ts` does.
- Pages opened for later use must be in `pageLastUsed`, or the cleanup will not close them. Close other pages in `finally`.

## Pitfalls

- The app reads `cert/key.pem` and `cert/cert.pem` on start and fails without them. The compiled app reads them from `ts-built/cert/`, so run `npm run build` again after you change certificates.
- In browser mode the target's status code is lost: the service responds with 200 if `fetch` succeeded. After 5 failed attempts it responds with 200 and an empty body.
- In browser mode a JSON body reaches `fetch` as a parsed object, not as a string, so requests with a body do not work correctly. esbot only sends `GET`.
- Direct mode passes on the target's error status, or 500 if there was no response.
- esbot currently closes pages at `/puppeteer-page/:id`, without `/api`, and gets a 404. The idle cleanup closes those pages.
- `PORT` in `example.env` is not used. The code reads `HTTP_PORT` and `HTTPS_PORT`.
- `isAuthorized` is meant to always allow localhost, but IPv4 requests arrive as `::ffff:127.0.0.1` and get a 403 unless `127.0.0.1` is in `IP_WHITELIST`.
- The IP check uses the address of the connection. If you put the service behind a reverse proxy, every request will have the address of that proxy.

## Safety

- This repository is public. Never commit `.env.*`, `cert/` or `logs/`. All of them are in `.gitignore`.
- Never remove or bypass `isAuthorized`. Without it, anyone could send requests through this server.
- Do not put real server IP addresses in code, docs or examples. Use `203.0.113.10`.
