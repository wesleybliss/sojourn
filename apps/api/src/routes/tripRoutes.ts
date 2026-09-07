import * as middleware from '@api/middleware'
import express from 'express'

import { backupTrips } from '#handlers/trips/backupTrips'
import { createTrip } from '#handlers/trips/createTrip'
import { deleteTrip } from '#handlers/trips/deleteTrip'
import { getTrip } from '#handlers/trips/getTrip'
import { getTrips } from '#handlers/trips/getTrips'
import { restoreTrips } from '#handlers/trips/restoreTrips'
import { updateTrip } from '#handlers/trips/updateTrip'
import { asyncHandler } from '#handlers/utils/asyncHandler'

const router = express.Router({ mergeParams: true })

router.use(middleware.authentication)

router.get('/',
    asyncHandler(getTrips),
)

router.post('/',
    asyncHandler(createTrip),
)

router.post('/backup',
    asyncHandler(backupTrips),
)

router.post('/restore',
    asyncHandler(restoreTrips),
)

router.get('/:tripId',
    middleware.authorizeTrip,
    asyncHandler(getTrip),
)

router.put('/:tripId',
    middleware.authorizeTrip,
    asyncHandler(updateTrip),
)

router.delete('/:tripId',
    middleware.authorizeTrip,
    asyncHandler(deleteTrip),
)

export default router
