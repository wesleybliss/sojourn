import * as middleware from '@api/middleware'
import express from 'express'

import { createPlace } from '#handlers/places/createPlace'
import { deletePlace } from '#handlers/places/deletePlace'
import { deletePlaces } from '#handlers/places/deletePlaces'
import { getPlace } from '#handlers/places/getPlace'
import { getPlaces } from '#handlers/places/getPlaces'
import { updatePlace } from '#handlers/places/updatePlace'
import { asyncHandler } from '#handlers/utils/asyncHandler'

const router = express.Router({ mergeParams: true })

router.use(middleware.authentication)

router.get('/', asyncHandler(getPlaces))
router.post('/', asyncHandler(createPlace))
router.get('/:placeId', asyncHandler(getPlace))
router.put('/:placeId', asyncHandler(updatePlace))
router.delete('', asyncHandler(deletePlaces))
router.delete('/:placeId', asyncHandler(deletePlace))

export default router
