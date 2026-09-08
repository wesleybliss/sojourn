import { createProtectedRouteHandler, fail, type HandlerContext, ok } from '@api/lib/server.utils'
import db from '@repo/shared/db'
import teamsRepo from '@repo/shared/db/repos/teams'
import usersRepo from '@repo/shared/db/repos/users'
import userTeamsRepo from '@repo/shared/db/repos/userTeams'
import * as schemas from '@repo/shared/db/schema'
import HttpError from '@repo/shared/errors/HttpError'
import { and, eq } from 'drizzle-orm'
import { z } from 'zod'

export const config = {
    runtime: 'nodejs',
}

type TeamParams = {
    teamId: string
}

const paramsSchema = z.object({
    teamId: z.coerce.number(),
})

const GET = async (_req: Request, ctx: HandlerContext<TeamParams>) => {
    
    try {
        
        const { teamId } = paramsSchema.parse(ctx.params)
        
        const [userTeam] = await userTeamsRepo.select()
            .where(and(
                eq(userTeamsRepo.schema.userId, ctx.auth.userId),
                eq(userTeamsRepo.schema.teamId, teamId),
            ))
            .leftJoin(schemas.teams, eq(schemas.teams.id, schemas.userTeams.teamId))
            .limit(1)
        
        if (!userTeam?.teams)
            return fail('Team not found', 404)
        
        // @todo return only the 1 team
        return ok(userTeam?.teams)
        
    } catch (e: unknown) {
        
        if (e instanceof HttpError)
            return fail(e.message, e.status)
        
        console.error('Error creating team:', e)
        return fail('Internal server error', 500)
        
    }
    
}

const PUT = async (req: Request, ctx: HandlerContext<TeamParams>) => {
    
    try {
        
        const { teamId } = paramsSchema.parse(ctx.params)
        
        const team = await teamsRepo.findOneById(teamId)
        
        if (!team)
            return fail('Team not found', 404)
        
        const body = await req.json() as { name: string, description: string }
        
        const [updatedTeam] = await db
            .update(schemas.teams)
            .set({
                name: body.name,
                description: body.description,
            })
            .where(eq(schemas.teams.id, teamId))
            .returning()
        
        if (!updatedTeam)
            return fail('Team not found', 404)
        
        return ok(updatedTeam)
        
    } catch (e: unknown) {
        
        if (e instanceof HttpError)
            return fail(e.message, e.status)
        
        console.error('Error updating team:', e)
        return fail('Internal server error', 500)
        
    }
    
}

const DELETE = async (_req: Request, ctx: HandlerContext<TeamParams>) => {
    
    try {
        
        const { teamId } = paramsSchema.parse(ctx.params)
        
        const [userTeam] = await userTeamsRepo.select()
            .where(and(
                eq(userTeamsRepo.schema.userId, ctx.auth.userId),
                eq(userTeamsRepo.schema.teamId, teamId),
            ))
            .leftJoin(schemas.teams, eq(schemas.teams.id, schemas.userTeams.teamId))
            .limit(1)
        
        if (!userTeam)
            return fail('User is not a member of this team', 401)
        
        const members = await usersRepo.count(usersRepo.schema.id)
        
        if (members > 0)
            return fail('Cannot delete team with members', 400)
        
        const [deletedTeam] = await db
            .delete(schemas.teams)
            .where(eq(schemas.teams.id, teamId))
            .returning()
        
        if (!deletedTeam)
            return fail('Team not found', 404)
        
        return ok({ message: 'Team deleted successfully' })
        
    } catch (e: unknown) {
        
        if (e instanceof HttpError)
            return fail(e.message, e.status)
        
        console.error('Error deleting team:', e)
        return fail('Internal server error', 500)
        
    }
    
}

export default createProtectedRouteHandler<TeamParams>({ GET, PUT, DELETE })
