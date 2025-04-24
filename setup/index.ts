import httpServer from 'http'
import { puppeteerService } from '../services/puppeteer'
import { statService } from '../services/stat'
import packageJson from '../package.json'
import { environment } from '../utils/constants'
import { getLogger } from '../utils/logger'
import { setupServer } from './server'

const logger = getLogger('setup/index')

const port = process.env.PORT || 8080
let server: httpServer.Server | null = null

export async function startApp() {
    logger.info(`${packageJson.name} ${packageJson.version}. Starting app...`)

    server = setupServer()

    await puppeteerService.init()
    statService.init()

    server.listen(port, () => {
        logger.info(`Server has been started on ${port}, env=${environment}`)
    })
}
