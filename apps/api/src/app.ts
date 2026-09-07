import * as middleware from '@api/middleware'
import * as routes from '@api/routes'
import compression from 'compression'
import cors from 'cors'
import express from 'express'

const app = express()

app.use(cors({
    origin: [
        'http://localhost:3001',
        'https://sojourn-app.vercel.app',
    ],
    credentials: true,
}))
app.use(compression())
app.use(express.json())
app.use(express.urlencoded({ extended: true }))

app.use(middleware.logger)

app.set('trust proxy', true)

app.use('/api', routes.unauthenticated)
app.use('/api/auth', routes.auth)
app.use('/api/debug', routes.debug)
app.use('/api/teams', routes.teams)
app.use('/api/:teamId/trips', routes.trips)
app.use('/api/:teamId/trips/:tripId/plans', routes.plans)
app.use('/api/:teamId/trips/:tripId/plans/:planId/segments', routes.segments)
app.use('/api/:teamId/places', routes.places)
app.use('/api/cities', routes.geonamesCities)
app.use('/api/utils', routes.utilities)

// Error handler must come last so route errors never escape the app.
// (Escaped errors lose their status code when the app runs inside Nitro.)
app.use(middleware.globalErrorHandler)

export default app
