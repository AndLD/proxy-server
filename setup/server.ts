import fs from 'fs'
import { setupApp } from './app'
import httpServer from 'http'
import httpsServer from 'https'
import { setupRouters } from './routers'
import path from 'path'

function setupSecureServer() {
    const app = setupApp()
    setupRouters(app)

    // SSL Certificates
    const options = {
        key: fs.readFileSync(path.resolve(__dirname, '../cert/key.pem')),
        cert: fs.readFileSync(path.resolve(__dirname, '../cert/cert.pem'))
    }

    const server = httpsServer.createServer(options, app)
    /* ...Here you can attach socket server... */

    return server
}

function setupServer() {
    const app = setupApp()
    setupRouters(app)

    const server = httpServer.createServer(app)

    return server
}

export { setupSecureServer, setupServer }
