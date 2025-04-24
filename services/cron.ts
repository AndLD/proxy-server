import { CronJob } from 'cron'
import { getLogger } from '../utils/logger'

const logger = getLogger('services/cron')

let jobs: CronJob[] = []

const defaultCronTime = '*:0'

function init(fn: () => void, schedule = [defaultCronTime]) {
    stopCron()
    _applyCronSchedule(fn, schedule)
    logger.info('Cron initialized:', schedule)
}

function isActive() {
    return !!jobs.length
}

function _applyCronSchedule(fn: () => void, schedule: string[]) {
    schedule.forEach((label) => {
        const [hour, minute] = label.split(':')
        const cronTime = `${minute} ${hour} * * *`
        const job = new CronJob(cronTime, fn, null, true, 'Europe/Kiev')
        jobs.push(job)
        job.start()
    })
}

function stopCron() {
    jobs.forEach((job) => job.stop())
    jobs = []
    logger.info('Cron stopped')
}

export const cronService = {
    init,
    isActive,
    stopCron
}
