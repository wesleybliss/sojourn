import { createPublicRouteHandler, ok } from '@api/lib/server.utils'

export const config = {
    runtime: 'nodejs',
}

const GET = async () => {
    return ok({ status: 'OK' })
}

export default createPublicRouteHandler({ GET })
