# proxy-server

A small standalone HTTPS service that sends HTTP requests on behalf of another app. It runs on a separate machine, so requests come from a different IP address. A request can be sent directly or from inside a real browser page.

**You can use it on its own, in any project.** It does not need esbot, a database or any other service. Any client that can send HTTPS requests with custom headers can use it. See [Using it in your project](#using-it-in-your-project).

It was made for esbot, an event search project with three repositories:

| Repository | Role |
| --- | --- |
| [esbot](https://github.com/AndLD/esbot) | Main repository. Scrapes and processes events. Uses this service for some websites |
| [esbot-webhook](https://github.com/AndLD/esbot-webhook) | Public gateway: answers search requests and redirects link clicks |
| **proxy-server** (this one) | Sends requests from another machine. Also works without the other two |

See the [architecture diagram](https://github.com/AndLD/esbot#architecture) in the main repository.

## API

All routes are under `/api`. They accept requests only from the IP addresses in `IP_WHITELIST`. Others get status 403. To call the service from the same machine, add `127.0.0.1` to the list.

### `ALL /api`

Sends a request to the URL from a header. The method, query parameters, body and other headers are passed on.

| Header | Required | Description |
| --- | --- | --- |
| `x-http-request-url` | Yes | Target URL |
| `x-website-url` | No | Page to open in the browser first. The request is then sent from this page |
| `x-puppeteer-page-id` | No | Reuse a page that is already open |
| `x-close-puppeteer-page` | No | `true` closes the page after the request |

There are two modes:

- **Direct**, without `x-website-url`: the request is sent with axios.
- **Browser**, with `x-website-url`: the page is opened in Chrome and `fetch` runs inside it. The response has an `x-puppeteer-page-id` header. Send it back in the next request to use the same page.

Example:

```bash
curl --cacert cert/cert.pem -H "x-http-request-url: https://example.com/data.json" "https://203.0.113.10/api?page=1"
```

### `GET /api/html`

Opens the page from the `x-website-url` header in the browser and returns its HTML. The `user-agent` header of the request is used for the page.

### `DELETE /api/puppeteer-page/:id`

Closes a browser page. Pages that are not used for 5 minutes are closed automatically.

### `GET /api/ping`

Responds with 200 if the service is available.

## Getting started

You need Node.js 20 or newer, Google Chrome (plus `xvfb` on Linux) and OpenSSL. `setup.bat` has helper commands for Windows.

1. Install dependencies:

   ```bash
   npm ci
   ```

2. Create a self-signed certificate for the IP address of this machine. The app does not start without it.

   ```bash
   bash generate_cert.sh 203.0.113.10
   ```

   On Windows use `generate_cert.bat`.

3. Create `.env.development` with the variables from the table below. The app loads `.env.<NODE_ENV>`, and `NODE_ENV` defaults to `development`.

4. Start the app:

   ```bash
   npm run dev
   ```

## Environment variables

| Variable | Description |
| --- | --- |
| `IP_WHITELIST` | Comma-separated IP addresses that may use the service |
| `HTTP_PORT` | Default `80`. HTTP requests are redirected to HTTPS |
| `HTTPS_PORT` | Default `443` |
| `WHITELIST_URLS` | Origins allowed by CORS. If not set, all origins are allowed |

`PORT` in `example.env` is not used by the code.

## Using it in your project

1. Install and start the service as described above.
2. Add the IP address of your client to `IP_WHITELIST`.
3. Make your client trust `cert/cert.pem`. Never share `key.pem`.
4. Send requests to `https://<ip>/api` with the `x-http-request-url` header. The IP must be the one in the certificate.

Example for Node.js with axios:

```js
const fs = require('fs')
const https = require('https')
const axios = require('axios')

const proxy = axios.create({
    baseURL: 'https://203.0.113.10',
    httpsAgent: new https.Agent({ ca: fs.readFileSync('cert.pem') })
})

async function main() {
    const { data } = await proxy.get('/api', {
        params: { page: 1 },
        headers: { 'x-http-request-url': 'https://example.com/data.json' }
    })
    console.log(data)
}

main()
```

Good to know:

- This is not a standard forward proxy. You cannot set it as `HTTP_PROXY` or in browser proxy settings.
- Responses are returned as JSON. A target that returns text or HTML comes back as a JSON string. To get plain HTML, use `GET /api/html`.
- Request bodies must be JSON, up to 5 MB. In browser mode, only requests without a body work correctly.

## Connecting esbot

1. Add the IP address of the esbot server to `IP_WHITELIST`.
2. Copy `cert/cert.pem` from here to `cert/cert.pem` in esbot. Never copy `key.pem`.
3. Set `PROXY_URL=https://<ip>` in esbot, without `/api`. The IP must be the one in the certificate.

The certificate is valid for 365 days. After you create a new one, copy it to esbot again.

## npm scripts

| Script | What it does |
| --- | --- |
| `npm run dev` | Run from TypeScript with nodemon |
| `npm run build` | Compile to `ts-built/` and copy `cert/` there |
| `npm run prod` | Run the compiled app. Set `NODE_ENV` yourself |
| `npm run pm2` | Run the compiled app with pm2 and `NODE_ENV=production` |

## For contributors

See [AGENTS.md](AGENTS.md) for the code structure, conventions and known pitfalls. It is written for AI coding agents, but it helps people too.
