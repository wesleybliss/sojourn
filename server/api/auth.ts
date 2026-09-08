import { createProtectedRouteHandler, fail, type HandlerContext, ok } from '@api/lib/server.utils'
import db from '@repo/shared/db'
import * as schemas from '@repo/shared/db/schema'
import HttpError from '@repo/shared/errors/HttpError'
import { eq } from 'drizzle-orm'

export const config = {
    runtime: 'nodejs',
}

const GET = async (_req: Request, ctx: HandlerContext) => {
    
    try {
        
        const { user } = ctx.auth
        
        return ok({
            user: {
                id: user.id,
                email: user.email,
                name: user.name,
                photoUrl: user.photoUrl,
                enabled: user.enabled,
            },
            needsInviteCode: !user.enabled,
        })
        
    } catch (e: unknown) {
        
        if (e instanceof HttpError)
            return fail((e as Error).message, e.status)
        
        console.error('Error in GET /api/auth/user:', e)
        return fail('Internal server error', 500)
        
    }
    
}

const POST = async (req: Request, ctx: HandlerContext) => {
    
    try {
        
        const { user } = ctx.auth
        const { inviteCode } = await req.json() as { inviteCode?: string }
        
        if (!inviteCode)
            throw new HttpError(400, 'Invite code is required')
        
        const correctCode = process.env.INVITE_CODE
        
        if (!correctCode)
            throw new HttpError(500, 'Invite code system not configured')
        
        if (inviteCode !== correctCode)
            throw new HttpError(400, 'Invalid invite code')
        
        if (user.enabled)
            return ok({
                message: 'User already enabled',
                data: {
                    user: {
                        id: user.id,
                        email: user.email,
                        name: user.name,
                        photoUrl: user.photoUrl,
                        enabled: user.enabled,
                    },
                    needsInviteCode: false,
                },
            })
        
        // Enable the user
        const [updatedUser] = await db
            .update(schemas.users)
            .set({ enabled: true })
            .where(eq(schemas.users.id, user.id))
            .returning()
        
        return ok({
            message: 'Account enabled successfully',
            data: {
                user: {
                    id: updatedUser.id,
                    email: updatedUser.email,
                    name: updatedUser.name,
                    photoUrl: updatedUser.photoUrl,
                    enabled: updatedUser.enabled,
                },
                needsInviteCode: false,
            },
        })
        
    } catch (e: unknown) {
        
        if (e instanceof HttpError)
            return fail((e as Error).message, e.status)
        
        console.error('Error in POST /api/auth/user:', e)
        return fail('Internal server error', 500)
        
    }
    
}

export default createProtectedRouteHandler({ GET, POST })
