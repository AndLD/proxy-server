import httpServer from 'http'
import httpsServer from 'https'
import { puppeteerService } from '../services/puppeteer'
import { statService } from '../services/stat'
import packageJson from '../package.json'
import { getLogger } from '../utils/logger'
import { setupSecureServer, setupServer } from './server'
import { environment } from '../utils/constants'

const logger = getLogger('setup/index')

const httpPort = parseInt(process.env.HTTP_PORT || '80')
const httpsPort = parseInt(process.env.HTTPS_PORT || '443')

let server: httpServer.Server | null = null
let secureServer: httpsServer.Server | null = null

export async function startApp() {
    logger.info(`${packageJson.name} ${packageJson.version}, env=${environment}. Starting app...`)

    server = setupServer()
    secureServer = setupSecureServer()

    await puppeteerService.init()
    statService.init()

    secureServer.listen(httpsPort, () => {
        logger.info(`HTTPS server has been started on ${httpsPort}`)
    })
    server.listen(httpPort, () => {
        logger.info(`HTTP server has been started on ${httpPort}`)
    })
}
