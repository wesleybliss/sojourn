import * as middleware from '@api/middleware'
import express from 'express'

import { asyncHandler } from '#handlers/utils/asyncHandler'
import { getRandomPhoto } from '#handlers/utils/getRandomPhoto'

const router = express.Router()

router.use(middleware.authentication)

router.post('/random-photo', asyncHandler(getRandomPhoto))

export default router
