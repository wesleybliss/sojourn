import { createProtectedRouteHandler, fail, ok } from '@api/lib/server.utils'
import db from '@repo/shared/db'
import teamsRepo from '@repo/shared/db/repos/teams'
import usersRepo from '@repo/shared/db/repos/users'
import userTeamsRepo from '@repo/shared/db/repos/userTeams'
import HttpError from '@repo/shared/errors/HttpError'
import { z } from 'zod'

export const config = {
    runtime: 'nodejs',
}

const bodySchema = z.object({
    teamId: z.coerce.number(),
    inviteeEmails: z.array(z.coerce.string()),
})

const POST = async (req: Request) => {
    
    try {
        
        const { teamId, inviteeEmails } = bodySchema.parse(await req.json())
        
        if (!inviteeEmails?.length)
            return fail('Param "inviteeEmails" is required', 422)
        
        const team = await teamsRepo.findOneById(teamId)
        
        if (!team)
            return fail('Team not found not found', 404)
        
        await db.transaction(async tx => {
            
            for (const email of inviteeEmails) {
                
                const invitee = await usersRepo.tx(tx).findOneByEmail(email)
                
                if (!invitee)
                    return fail('Invitee not found not found', 404)
                
                await userTeamsRepo.create({
                    userId: invitee.id,
                    teamId: team.id,
                })
                
            }
            
        })
        
        return ok({ team, inviteeEmails })
        
    } catch (e: unknown) {
        
        if (e instanceof HttpError)
            return fail(e.message, e.status)
        
        console.error('Error inviting user to team:', e)
        return fail('Internal server error', 500)
        
    }
    
}

export default createProtectedRouteHandler({ POST })
