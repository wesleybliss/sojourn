import { Buffer } from 'node:buffer'

import { createProtectedRouteHandler, fail, type HandlerContext, ok } from '@api/lib/server.utils'
import usersRepo from '@repo/shared/db/repos/users'
import HttpError from '@repo/shared/errors/HttpError'
import { putPlaceImageBuffer } from '@repo/shared/utils/storage/vercel-blob'

export const config = {
    runtime: 'nodejs',
}

const POST = async (req: Request, ctx: HandlerContext) => {
    
    try {
        
        const userId = ctx.auth?.user?.id
        
        if (!userId)
            return fail('Unauthorized', 401)
        
        const user = await usersRepo.findOneById(userId)
        
        if (!user)
            return fail('User not found', 404)
        
        const { name, contentType, base64Data } = await req.json() as {
            name: string
            contentType: string
            base64Data: string
        }
        
        if (!base64Data)
            return fail('Param "base64Data" is required', 422)
        
        // Remove prefix (if any)
        const matches = base64Data.match(/^data:(.+);base64,(.+)$/)
        const data = matches ? matches[2] : base64Data
        
        // Decode to Buffer
        const buffer = Buffer.from(data, 'base64')
        
        const uploadResult = await putPlaceImageBuffer(name, contentType, buffer)
        
        return ok({ data: uploadResult })
        
    } catch (e: unknown) {
        
        if (e instanceof HttpError)
            return fail(e.message, e.status)
        
        console.error('Error uploading image to blob storage:', e)
        return fail('Internal server error', 500)
        
    }
    
}

export default createProtectedRouteHandler({ POST })
