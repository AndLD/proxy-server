import { Express, Router, Request, Response } from 'express'
import { puppeteerService } from '../services/puppeteer'
import axios from 'axios'
import { cronService } from '../services/cron'

const pageLastUsed = new Map<string, number>() // Tracks the last usage timestamp of each page

export function setupRouters(app: Express) {
    const apiRouter = Router()
    app.use('/api', apiRouter)

    // Universal route
    apiRouter.all('/', async (req: Request, res: Response): Promise<any> => {
        const targetUrl = req.headers['x-http-request-url'] as string
        const websiteUrl = req.headers['x-website-url'] as string | undefined
        const pageId = req.headers['x-puppeteer-page-id'] as string | undefined
        const closePage = req.headers['x-close-puppeteer-page'] === 'true'

        if (!targetUrl) {
            return res.status(400).json({
                error: 'Missing required header: x-http-request-url'
            })
        }

        try {
            // Filter headers to exclude custom headers
            const headers = { ...req.headers }
            delete headers['x-http-request-url']
            delete headers['x-website-url']
            delete headers['x-puppeteer-page-id']
            delete headers['x-close-puppeteer-page']

            let page
            if (websiteUrl) {
                if (pageId) {
                    // Try to get an existing page by ID
                    page = puppeteerService.getPageById(pageId)
                    if (!page) {
                        // Create a new page if no page is found by ID
                        page = await puppeteerService.getPage(websiteUrl)
                    }
                } else {
                    // Create a new page if no page ID is provided
                    page = await puppeteerService.getPage(websiteUrl)
                }

                // Attach the page ID to the response header
                const newPageId = puppeteerService.getPageId(page)
                res.setHeader('x-puppeteer-page-id', newPageId)

                // Update the last used timestamp for the page
                pageLastUsed.set(newPageId, Date.now())

                const response = await puppeteerService.sendRequestFromPage(
                    page,
                    req.method as 'GET' | 'POST' | 'PUT' | 'DELETE',
                    targetUrl,
                    {
                        body: req.body,
                        params: Object.fromEntries(
                            Object.entries(req.query).map(([key, value]) => [key, String(value)])
                        ) as Record<string, string | number | boolean>
                    },
                    headers as Record<string, string>
                )

                if (closePage) {
                    // Close the page immediately if requested
                    await puppeteerService.closePage(newPageId)
                    pageLastUsed.delete(newPageId)
                }

                res.status(200).json(response.data)
            } else {
                // Use Axios if websiteUrl is not provided
                const response = await axios({
                    method: req.method as 'GET' | 'POST' | 'PUT' | 'DELETE',
                    url: targetUrl,
                    headers: headers as Record<string, string>,
                    params: req.query,
                    data: req.body
                })

                res.status(response.status).json(response.data)
            }
        } catch (error: any) {
            const statusCode =
                typeof error.status === 'number' && !isNaN(error.status) ? error.status : 500 // Default to 500 if status is not a valid number

            res.status(statusCode).json({
                error: 'Failed to process the request',
                details: error.message
            })
        }
    })

    apiRouter.delete('/puppeteer-page/:id', async (req: Request, res: Response): Promise<any> => {
        const pageId = req.params.id

        try {
            // Check if the page exists
            const page = puppeteerService.getPageById(pageId)
            if (!page) {
                return res.status(404).json({
                    error: `No Puppeteer page found with ID: ${pageId}`
                })
            }

            // Close the page
            await puppeteerService.closePage(pageId)

            // Remove the page from the last used map
            pageLastUsed.delete(pageId)

            res.status(200).json({
                message: `Puppeteer page with ID: ${pageId} has been closed`
            })
        } catch (error: any) {
            res.status(500).json({
                error: 'Failed to close the Puppeteer page',
                details: error.message
            })
        }
    })

    apiRouter.get('/ping', (_, res) => {
        res.sendStatus(200)
    })

    // Start a cron job to clean up unused pages
    cronService.init(cleanUpUnusedPages, ['*:0/1']) // Runs every minute
}

async function cleanUpUnusedPages() {
    const now = Date.now()
    const timeout = 5 * 60 * 1000 // 5 minutes

    for (const [pageId, lastUsed] of pageLastUsed.entries()) {
        if (now - lastUsed > timeout) {
            await puppeteerService.closePage(pageId)
            pageLastUsed.delete(pageId)
        }
    }
}
