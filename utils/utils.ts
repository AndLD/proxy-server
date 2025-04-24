import moment from 'moment-timezone'
import getSymbolFromCurrency from 'currency-symbol-map'
import { getLogger } from './logger'
import { deburr } from 'lodash'
import { Logger } from 'log4js'

const logger = getLogger('utils/utils')

export const Utils = {
    // Format to local "Month DD, YYYY"
    formatDateRedeable(dateStr: string, options: Intl.DateTimeFormatOptions = {}): string {
        const date = new Date(dateStr)
        return date.toLocaleDateString('en-US', {
            timeZone: 'America/Los_Angeles',
            day: 'numeric',
            month: 'long',
            year: 'numeric',
            ...options
        })
    },
    // Format to local "YYYY-MM-DD"
    formatDateShort(dateStr: string): string {
        return moment.tz(dateStr, 'America/Los_Angeles').format('YYYY-MM-DD')
    },
    // Format to local "YYYY-MM-DD HH:mm"
    formatDateSplitted(dateStr: string): string {
        return moment.tz(dateStr, 'America/Los_Angeles').format('YYYY-MM-DD HH:mm')
    },
    // Format to UTC "YYYY-MM-DD"
    formatDateShortUTC(dateStr: string): string {
        return new Date(dateStr).toISOString().split('T')[0]
    },
    // Format to "HH:MM AM/PM"
    formatTime(dateStr: string) {
        const date = new Date(dateStr)
        return date.toLocaleTimeString('en-US', {
            timeZone: 'America/Los_Angeles',
            hour: '2-digit',
            minute: '2-digit'
        })
    },
    // Format dateStr and timeStr to ISO
    formatDateAndTimeToISOString(dateStr: string, timeStr: string, timezone: string) {
        return moment.tz(`${dateStr} ${timeStr}`, 'YYYY-MM-DD HH:mm', timezone).toISOString()
    },
    // Format local date YYYY-MM-DD to ISO
    formatDateShortToISOString(dateStr: string) {
        return moment.tz(dateStr, 'YYYY-MM-DD', 'America/Los_Angeles').toISOString()
    },
    // Format ISO to local "YYYY-MM-DDTHH:mm:ss"
    formatDateISOToLocal(dateStr: string, timezone: string) {
        return moment.tz(dateStr, timezone).format('YYYY-MM-DDTHH:mm:ss')
    },
    getDateRange(yearsBetween = 3) {
        const from = new Date().toISOString()
        const toDate = new Date(from)
        toDate.setFullYear(toDate.getFullYear() + yearsBetween)
        const to = toDate.toISOString()
        return { from, to }
    },
    sleep(ms: number) {
        return new Promise((res) => setTimeout(res, ms))
    },
    getEnumKeyByValue(enumObj: any, value: string): string | undefined {
        return Object.keys(enumObj).find((key) => enumObj[key] === value)
    },
    escapeSpecialChars(str: string) {
        return deburr(str)
    },
    escapeTitle(str: string) {
        return Utils.escapeText(str).replace(/([()[]])/g, '\\$1')
    },
    escapeText(str: string) {
        return Utils.escapeSpecialChars(str.replace(/([_`~])/g, '\\$1').replace(/\*/g, ''))
    },
    escapeTags(tags: string[]) {
        return Array.from(
            new Set(
                tags
                    .map((item) => {
                        // Skip tag which starts with number
                        if (Utils.isDigit(item[0])) {
                            return ''
                        }

                        const unified = Utils.escapeSpecialChars(
                            item.replace(/([_`~\s.,!?\-])/g, '')
                        ).toLowerCase()

                        if (unified.length === 3) {
                            return unified.replace('&', '')
                        }

                        return unified.split('&')
                    })
                    .flat()
                    .filter((item) => item)
                    .map((item) => item.split('/'))
                    .flat()
                    .map((item) => (item.startsWith('#') ? item : `#${item}`))
            )
        )
    },
    chunkArray<T>(array: T[], chunkSize: number): T[][] {
        const chunks: T[][] = []
        for (let i = 0; i < array.length; i += chunkSize) {
            chunks.push(array.slice(i, i + chunkSize))
        }
        return chunks
    },
    removeMillisFromISOStr(date: string): string {
        return date.replace(/\.\d{3}Z$/, 'Z')
    },
    async filterAsync<T>(arr: T[], callback: (item: T) => Promise<boolean>) {
        const results = await Promise.all(arr.map(callback))
        return arr.filter((_, index) => results[index])
    },
    flattenParams(params: any, parentKey: string = '', result: any = {}): any {
        for (const key in params) {
            if (params.hasOwnProperty(key)) {
                const newKey = parentKey ? `${parentKey}.${key}` : key
                if (typeof params[key] === 'object' && !Array.isArray(params[key])) {
                    Utils.flattenParams(params[key], newKey, result)
                } else if (Array.isArray(params[key])) {
                    params[key].forEach((item: any, index: number) => {
                        Utils.flattenParams(item, `${newKey}[${index}]`, result)
                    })
                } else {
                    result[newKey] = params[key]
                }
            }
        }
        return result
    },
    findRelevantImage<T extends { width: number; height: number }>(images: T[]): T | null {
        if (!images.length) {
            return null
        }

        const image =
            images.find(
                (image) =>
                    image.width >= 600 && image.height >= 600 && image.width + image.height < 10_000
            ) ||
            images.reduce((maxImage, image) =>
                image.width * image.height > maxImage.width * maxImage.height &&
                image.width + image.height < 10_000
                    ? image
                    : maxImage
            )

        if (image && image.width + image.height > 10_000) {
            return null
        }

        return image
    },
    getRandomIntInRange(min: number, max: number): number {
        return Math.floor(Math.random() * (max - min + 1)) + min
    },
    isDigit(char: string) {
        return /^[0-9]$/.test(char)
    },
    parseMinAge(str: string): number | null {
        const match = str.match(/(\d+)\s?\+/) // Matches patterns like "NN+" or "NN +"
        return match ? parseInt(match[1], 10) : null
    },
    formatNumber(num: number, decimals: number = 2) {
        return num.toFixed(decimals).replace(/\.?0+$/, '')
    },
    parseCookies<T extends Record<string, any> = Record<string, string>>(cookieString: string): T {
        return cookieString.split(';').reduce<T>((acc, cookie) => {
            const [key, value] = cookie.trim().split('=') as [string, string]
            ;(acc as Record<string, any>)[key] = value
            return acc
        }, {} as T)
    },
    async retry<T, ErrorReturn = null>(
        fn: () => Promise<T>,
        options: {
            attempts: number
            logger: Logger
            logPrefix: string
            waitTime: number | [number, number]
            errorMatches?: string[]
            lastAttemptCb?: () => ErrorReturn
        }
    ) {
        for (let i = 1; i <= options.attempts; i++) {
            try {
                return await fn()
            } catch (error: any) {
                const stringifiedError = error.toString()
                const errorMatch = options.errorMatches?.find((match) =>
                    stringifiedError.includes(match)
                )

                if (
                    !Array.isArray(options.errorMatches) ||
                    !options.errorMatches.length ||
                    errorMatch
                ) {
                    if (i <= options.attempts - 1) {
                        const waitTime =
                            typeof options.waitTime === 'number'
                                ? options.waitTime
                                : Utils.getRandomIntInRange(...options.waitTime)
                        options.logger.error(
                            `${options.logPrefix}. Got error${
                                errorMatch ? ` "${errorMatch}"` : ''
                            }. Waiting ${(waitTime / 1000).toFixed()}s before attempt ${
                                i + 1
                            }. Raw error: ${error}`
                        )
                        await Utils.sleep(waitTime)
                    } else {
                        options.logger.error(
                            `${options.logPrefix}. It was last attempt. Raw error: ${error}`
                        )

                        if (options.lastAttemptCb) {
                            return options.lastAttemptCb()
                        }
                        return null as ErrorReturn
                    }
                } else {
                    throw error
                }
            }
        }

        return null as ErrorReturn
    }
}
