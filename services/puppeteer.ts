import { Browser, Page } from 'puppeteer'
import puppeteer from 'puppeteer-real-browser'
import { getLogger } from '../utils/logger'
import { AxiosResponse } from 'axios'
import parse, { HTMLElement } from 'node-html-parser'
import { Utils } from '../utils/utils'
import { cronService } from './cron'

const logger = getLogger('services/puppeteer')

let browser: Browser
const activePages = new Map<string, Page>()
export const pageLastUsed = new Map<string, number>() // Tracks the last usage timestamp of each page

function getPageId(page: Page): string {
    for (const [id, activePage] of activePages.entries()) {
        if (activePage === page) return id
    }
    const id = `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`
    activePages.set(id, page)
    return id
}

function getPageById(pageId: string): Page | undefined {
    return activePages.get(pageId)
}

async function closePage(pageId: string): Promise<void> {
    const page = activePages.get(pageId)
    if (page) {
        await page.close()
        activePages.delete(pageId)
    }
}

async function init() {
    const response = await puppeteer.connect({
        headless: true,
        args: [],
        customConfig: {
            // chromePath: '/usr/bin/google-chrome'
        },
        turnstile: true,
        connectOption: { defaultViewport: { width: 1440, height: 900, deviceScaleFactor: 2 } },
        disableXvfb: false,
        ignoreAllFlags: false
    })

    // @ts-ignore
    browser = response.browser

    logger.info('Puppeteer browser started.')

    // Start a cron job to clean up unused pages
    cronService.init(cleanUpUnusedPages, ['*:0/1']) // Runs every minute
}

async function getPage(url: string, userAgent?: string) {
    const page = await browser.newPage()

    await Promise.all([
        page.setUserAgent(
            userAgent ||
                'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/133.0.0.0 Safari/537.36'
        ),
        page.setExtraHTTPHeaders({
            'sec-ch-ua-platform': '"macOS"'
        })
    ])

    await _pageGoTo(page, url)

    return page
}

async function _pageGoTo(page: Page, url: string, timeout = 60_000, attempt = 1) {
    try {
        await page.goto(url, { waitUntil: 'networkidle2', timeout })
    } catch (error) {
        if (attempt < 3) {
            logger.error(
                `Puppeteer failed to open page with error. Retrying opening the page, attempt ${
                    attempt + 1
                }... Page URL: ${url}. Error: ${error}`
            )
            await _pageGoTo(page, url, timeout * 2 > 360_000 ? 360_000 : timeout * 2, attempt + 1)
        } else {
            logger.error(
                `Puppeteer failed to open page with error. It was last attempt. Page URL: ${url}. Error: ${error}`
            )
            throw error
        }
    }
}

async function _sendRequestFromPage<T>(
    page: Page,
    method: 'GET' | 'POST' | 'PUT' | 'DELETE',
    url: string,
    data: {
        body?: BodyInit
        params?: Record<string, string | number | boolean>
    },
    headers?: Record<string, string>
): Promise<Partial<AxiosResponse<T>>> {
    try {
        // Construct query string from params
        const queryString = data.params
            ? `?${new URLSearchParams(data.params as any).toString()}`
            : ''
        const body = data.body
        const fullUrl = `${url}${queryString}`

        // Evaluate the fetch request in the context of the page
        const response = await page.evaluate(
            (fullUrl, method, headers, body) => {
                const options: RequestInit = {
                    method,
                    headers: headers ? new Headers(headers) : undefined
                }
                if (body) {
                    options.body = body
                }
                return fetch(fullUrl, options)
                    .then((res) => res.text())
                    .then((text) => {
                        try {
                            return JSON.parse(text)
                        } catch {
                            return text
                        }
                    })
                    .catch((error) => ({
                        error: error.toString(),
                        name: error.name,
                        message: error.message,
                        stack: error.stack
                    }))
            },
            fullUrl,
            method,
            headers,
            body
        )

        if (response.error) {
            throw new Error(
                `Failed sending http request via Puppeteer browser. Page URL: "${page.url()}", request: ${method} ${url}, ${
                    data.params ? `params: ${JSON.stringify(data.params)},` : ''
                } error: ${response.error}`
            )
        }

        return { data: response as T }
    } catch (error: any) {
        throw new Error(`Failed to send request from page: ${error.message}`)
    }
}

async function sendRequestFromPage<T>(
    page: Page,
    method: 'GET' | 'POST' | 'PUT' | 'DELETE',
    url: string,
    data: {
        body?: BodyInit
        params?: Record<string, string | number | boolean>
    },
    headers?: Record<string, string>
): Promise<Partial<AxiosResponse<T>>> {
    return Utils.retry(() => _sendRequestFromPage(page, method, url, data, headers), {
        attempts: 5,
        logger,
        logPrefix: 'Send request from Puppeteer page',
        waitTime: [5000, 10_000],
        lastAttemptCb: () => ({ data: undefined } as Partial<AxiosResponse<T>>)
    })
}

async function getPageHtml(url: string): Promise<HTMLElement> {
    const puppeteerPage = await puppeteerService.getPage(url)

    try {
        const html = await puppeteerPage.content()
        const root = parse(html)

        return root
    } finally {
        await puppeteerPage.close()
    }
}

function getBrowser() {
    return browser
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

export const puppeteerService = {
    init,
    getBrowser,
    getPage,
    sendRequestFromPage,
    getPageHtml,
    getPageId,
    getPageById,
    closePage
}
