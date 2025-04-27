import { Request, Response, NextFunction } from 'express'
import { getLogger } from '../utils/logger'

const logger = getLogger('middlewares/users')

export async function isAuthorized(req: Request, res: Response, next: NextFunction): Promise<any> {
    try {
        const clientIp = req.ip || req.connection.remoteAddress || ''
        const whitelist = process.env.IP_WHITELIST ? process.env.IP_WHITELIST.split(',') : []

        // Check if the IP is local
        const isLocalIp = clientIp === '127.0.0.1' || clientIp === '::1'

        // Check if the IP is in the whitelist
        const isWhitelisted = whitelist.find((ip) => clientIp.includes(ip))

        if (isLocalIp || isWhitelisted) {
            logger.info(`Authorized request from IP: ${clientIp}`)
            return next()
        }

        logger.warn(`Unauthorized request from IP: ${clientIp}`)
        return res.status(403).json({
            error: 'Unauthorized access'
        })
    } catch (error: any) {
        logger.error(`Error in isAuthorized middleware: ${error.message}`)
        return res.status(500).json({
            error: 'Internal server error'
        })
    }
}
