import { createUser, getUser } from '@api/handlers/auth'
import * as middleware from '@api/middleware'
import express from 'express'

import { asyncHandler } from '#handlers/utils/asyncHandler'

const router = express.Router()

router.use(middleware.authentication)

router.get('/', asyncHandler(getUser))
router.post('/', asyncHandler(createUser))

export default router
