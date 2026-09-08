import { createProtectedRouteHandler, fail, type HandlerContext, ok } from '@api/lib/server.utils'
import db from '@repo/shared/db'
import placesRepo from '@repo/shared/db/repos/places'
import * as schemas from '@repo/shared/db/schema'
import HttpError from '@repo/shared/errors/HttpError'
import {
    type PlaceNote,
    placeNoteInsertSchema,
    placeNoteUpdateSchema,
    placeUpdateSchema,
} from '@repo/shared/types/database/database.places.types'
import { getUpdatePayload, omit } from '@repo/shared/utils'
import { eq } from 'drizzle-orm'
import { z } from 'zod'

export const config = {
    runtime: 'nodejs',
}

type PlaceParams = {
    teamId: string
    placeId: string
}

const getPlaceParamsSchema = z.object({
    placeId: z.coerce.number(),
})

const updatePlaceParamsSchema = z.object({
    teamId: z.coerce.number('teamId is required'),
    placeId: z.coerce.number('placeId is required'),
})

const deletePlaceParamsSchema = z.object({
    placeId: z.coerce.number(),
})

const updatePlaceBodySchema = placeUpdateSchema

const GET = async (_req: Request, ctx: HandlerContext<PlaceParams>) => {
    
    try {
        
        const { placeId } = getPlaceParamsSchema.parse(ctx.params)
        
        const place = await placesRepo.findOneById(placeId)
        
        return ok(place)
        
    } catch (e: unknown) {
        
        if (e instanceof HttpError)
            return fail(e.message, e.status)
        
        console.error('Error getting place:', e)
        return fail('Internal server error', 500)
        
    }
    
}

const PUT = async (req: Request, ctx: HandlerContext<PlaceParams>) => {
    
    try {
        
        const rawBody = await req.json()
        
        console.log('wtf', ctx.params, rawBody)
        
        const { placeId } = updatePlaceParamsSchema.parse(ctx.params)
        const body = updatePlaceBodySchema.parse(rawBody)
        
        if (!placeId)
            return fail(`Invalid place ID: "${placeId}"`, 400)
        
        const [record] = await db.select()
            .from(schemas.places)
            .leftJoin(schemas.placeNotes, eq(schemas.places.id, schemas.placeNotes.placeId))
            .where(eq(schemas.places.id, placeId))
            .limit(1)
        
        const { places: place } = record ?? { places: null }
        const { placeNotes } = record ?? { placeNotes: null }
        
        if (!place)
            return fail('Place not found', 404)
        
        const payload = getUpdatePayload(place, body, ['id', 'teamId'])
        
        const { updatedPlace, updatedNotes } = await db.transaction(async tx => {
            
            const [updatedPlace] = await tx
                .update(schemas.places)
                .set(payload)
                .where(eq(schemas.places.id, placeId))
                .returning()
            
            const updatedNotes: PlaceNote[] = []
            
            for (const note of body.notes ?? []) {
                
                if (!note.id) {
                    
                    const [newPlaceNote] = await tx
                        .insert(schemas.placeNotes)
                        .values(placeNoteInsertSchema.parse(omit(note, ['id'])))
                        .returning()
                    
                    updatedNotes.push(newPlaceNote)
                    
                } else {
                    
                    const notePayload = getUpdatePayload(
                        placeNoteUpdateSchema.parse(placeNotes), note, ['placeId'])
                    
                    const [updatedPlaceNote] = await tx
                        .update(schemas.placeNotes)
                        .set(notePayload)
                        .where(eq(schemas.placeNotes.id, note.id))
                        .returning()
                    
                    updatedNotes.push(updatedPlaceNote)
                    
                }
                
            }
            
            return {
                updatedPlace,
                updatedNotes,
            }
            
        })
        
        if (!updatedPlace)
            return fail('Place not found', 404)
        
        return ok({
            ...updatedPlace,
            notes: updatedNotes,
        })
        
    } catch (e: unknown) {
        
        if (e instanceof HttpError)
            return fail(e.message, e.status)
        
        console.error('Error updating place:', e)
        return fail('Internal server error', 500)
        
    }
    
}

const DELETE = async (_req: Request, ctx: HandlerContext<PlaceParams>) => {
    
    try {
        
        const { placeId } = deletePlaceParamsSchema.parse(ctx.params)
        
        await placesRepo.deleteByIds([placeId])
        
        return ok({ message: 'Place deleted successfully' })
        
    } catch (e: unknown) {
        
        if (e instanceof HttpError)
            return fail(e.message, e.status)
        
        console.error('Error deleting place:', e)
        return fail('Internal server error', 500)
        
    }
    
}

export default createProtectedRouteHandler<PlaceParams>({ GET, PUT, DELETE })
