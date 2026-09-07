import { getIndex } from '@api/handlers/health'
import { asyncHandler } from '@api/handlers/utils'
import express from 'express'

const router = express.Router()

router.get('/', asyncHandler(getIndex))
router.get('/health', asyncHandler(getIndex))

export default router
