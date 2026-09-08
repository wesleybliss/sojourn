import { createProtectedRouteHandler, fail, type HandlerContext, ok } from '@api/lib/server.utils'
import db from '@repo/shared/db/index'
import usersRepo from '@repo/shared/db/repos/users'
import * as schemas from '@repo/shared/db/schema'
import HttpError from '@repo/shared/errors/HttpError'

export const config = {
    runtime: 'nodejs',
}

const POST = async (_req: Request, ctx: HandlerContext) => {
    
    try {
        
        const userId = ctx.auth?.user?.id
        
        const user = await usersRepo.findOneById(userId)
        
        if (!user)
            return fail('User not found', 404)
        
        // Delete all records from each table (in correct order due to foreign keys)
        await db.delete(schemas.segments)
        
        await db.delete(schemas.plans)
        
        await db.delete(schemas.trips)
        
        return ok({ message: 'Database cleared successfully' })
        
    } catch (e: unknown) {
        
        if (e instanceof HttpError)
            return fail(e.message, e.status)
        
        console.error('❌ Error clearing database:', e)
        return fail('Internal server error', 500)
        
    }
    
}

export default createProtectedRouteHandler({ POST })
