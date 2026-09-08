import { createProtectedRouteHandler, fail, type HandlerContext, ok } from '@api/lib/server.utils'
import db from '@repo/shared/db'
import teamsRepo from '@repo/shared/db/repos/teams'
import userTeamsRepo from '@repo/shared/db/repos/userTeams'
import * as schemas from '@repo/shared/db/schema'
import HttpError from '@repo/shared/errors/HttpError'
import type { ID, TeamWithMembers } from '@repo/shared/types'
import { eq, inArray } from 'drizzle-orm'
import { z } from 'zod'

export const config = {
    runtime: 'nodejs',
}

const querySchema = z.object({
    withMembers: z.coerce.boolean().optional(),
})

const bodySchema = z.object({
    name: z.coerce.string(),
    description: z.coerce.string().optional(),
})

const GET = async (req: Request, ctx: HandlerContext) => {
    
    try {
        
        const query = Object.fromEntries(new URL(req.url).searchParams.entries())
        
        const { withMembers } = querySchema.parse(query)
        
        if (withMembers) {
            
            const teams = await db
                .select({
                    id: schemas.teams.id,
                    createdAt: schemas.teams.createdAt,
                    updatedAt: schemas.teams.updatedAt,
                    name: schemas.teams.name,
                    description: schemas.teams.description,
                    memberId: schemas.users.id,
                    memberName: schemas.users.name,
                    memberEmail: schemas.users.email,
                    memberPhotoUrl: schemas.users.photoUrl,
                })
                .from(schemas.teams)
                .innerJoin(schemas.userTeams, eq(schemas.userTeams.teamId, schemas.teams.id))
                .innerJoin(schemas.users, eq(schemas.users.id, schemas.userTeams.userId))
                .where(
                    inArray(
                        schemas.teams.id,
                        db
                            .select({ id: schemas.userTeams.teamId })
                            .from(schemas.userTeams)
                            .where(eq(schemas.userTeams.userId, ctx.auth.userId)),
                    ),
                )
            
            const grouped = teams.reduce((acc, row) => {
                
                if (!acc[row.id])
                    acc[row.id] = {
                        id: row.id,
                        createdAt: row.createdAt,
                        updatedAt: row.updatedAt,
                        name: row.name,
                        description: row.description,
                        members: [],
                    } as TeamWithMembers
                
                acc[row.id].members.push({
                    id: row.memberId,
                    name: row.memberName,
                    email: row.memberEmail,
                    photoUrl: row.memberPhotoUrl,
                })
                
                return acc
                
            }, {} as Record<ID, TeamWithMembers>)
            
            return ok(Object.values(grouped))
            
        }
        
        const teams = await db
            .select({
                id: schemas.teams.id,
                name: schemas.teams.name,
                description: schemas.teams.description,
            })
            .from(schemas.teams)
            .innerJoin(schemas.userTeams, eq(schemas.userTeams.teamId, schemas.teams.id))
            .where(eq(schemas.userTeams.userId, ctx.auth.userId))
        
        return ok(teams)
        
    } catch (e: unknown) {
        
        if (e instanceof HttpError)
            return fail(e.message, e.status)
        
        console.error('Error getting teams:', e)
        return fail('Internal server error', 500)
        
    }
    
}

const POST = async (req: Request, ctx: HandlerContext) => {
    
    try {
        
        const {
            name,
            description,
        } = bodySchema.parse(await req.json())
        
        const newTeam = await db.transaction(async () => {
            
            const newTeam = await teamsRepo.create({
                name,
                description,
            })
            
            await userTeamsRepo.create({
                userId: ctx.auth.userId,
                teamId: newTeam.id,
            })
            
            return newTeam
            
        })
        
        return ok(newTeam)
        
    } catch (e: unknown) {
        
        if (e instanceof HttpError)
            return fail(e.message, e.status)
        
        console.error('Error creating team:', e)
        return fail('Internal server error', 500)
        
    }
    
}

export default createProtectedRouteHandler({ GET, POST })
