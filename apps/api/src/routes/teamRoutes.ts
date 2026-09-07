import * as middleware from '@api/middleware'
import express from 'express'

import { createTeam } from '#handlers/teams/createTeam'
import { deleteTeam } from '#handlers/teams/deleteTeam'
import { getTeam } from '#handlers/teams/getTeam'
import { getTeams } from '#handlers/teams/getTeams'
import { inviteTeamMembers } from '#handlers/teams/inviteTeamMembers'
import { updateTeam } from '#handlers/teams/updateTeam'
import { asyncHandler } from '#handlers/utils/asyncHandler'

const router = express.Router()

router.use(middleware.authentication)

router.get('/', asyncHandler(getTeams))
router.post('/', asyncHandler(createTeam))
router.get('/:teamId', asyncHandler(getTeam))
router.put('/:teamId', asyncHandler(updateTeam))
router.delete('/:teamId', asyncHandler(deleteTeam))

router.post('/:teamId/invite', asyncHandler(inviteTeamMembers))

export default router
