import { definePlugin } from 'nitro'

export default definePlugin(nitroApp => {
    nitroApp.hooks.hook('request', event => {
        
        // @ts-expect-error ignore
        const res = event.node.res
        
        // @ts-expect-error ignore
        const origin = event.node.req.headers.origin
        res.setHeader('access-control-allow-origin', origin ?? '*')
        res.setHeader('access-control-allow-methods', 'GET,POST,PUT,PATCH,DELETE,OPTIONS')
        res.setHeader('access-control-allow-headers', '*')
        res.setHeader('access-control-allow-credentials', 'true')
        
        // @ts-expect-error ignore
        if (event.method === 'OPTIONS') {
            res.statusCode = 204
            res.end()
        }
        
    })
})
