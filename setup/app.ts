import express, { NextFunction, Request, Response } from 'express'
import cors from 'cors'
import helmet from 'helmet'
import cookieParser from 'cookie-parser'
import { loggerMiddleware } from '../middlewares/logger'
import { ErrorHandler, handleError } from '../middlewares/ErrorHandler'

export function setupApp() {
    const app = express()

    // Middleware for redirecting HTTP to HTTPS
    app.use((req, res, next) => {
        if (req.protocol !== 'https') {
            return res.redirect(301, `https://${req.headers.host}${req.url}`)
        }
        next()
    })

    app.use(helmet())
    app.use(express.json({ limit: '5mb' }))

    const whitelist = process.env.WHITELIST_URLS
    const corsOptions = {
        origin: function (origin: string, callback: any) {
            if (!origin || whitelist?.indexOf(origin) !== -1) {
                callback(null, true)
            } else {
                callback(new Error('Not allowed by CORS'))
            }
        },
        credentials: true
    }
    app.use(cors(corsOptions as any))
    app.use(cookieParser())
    app.use(loggerMiddleware)

    app.use((err: ErrorHandler, _: Request, res: Response, next: NextFunction) => {
        handleError(err, res)
    })

    return app
}
