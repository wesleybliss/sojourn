import ErrorWithCode from '@repo/shared/errors/ErrorWithCode'
import { useState } from 'react'
import { toast } from 'sonner'

import { useAuth } from '@/components/providers/AuthProvider'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card'
import { useRouter, useSearchParams } from '@/lib/router'

export default function LoginForm() {
    
    const router = useRouter()
    const searchParams = useSearchParams()
    const { signInWithGoogle } = useAuth()
    const [isLoading, setIsLoading] = useState(false)
    
    const handleGoogleSignIn = async () => {
        
        setIsLoading(true)
        
        try {
            
            await signInWithGoogle()
            toast.success('Signed in successfully!')
            
            const returnTo = searchParams.get('returnTo')
            
            router.push(returnTo?.length ? returnTo : '/')
            
        } catch (e: unknown) {
            
            console.error('Google sign-in error:', e)
            
            if ((e as ErrorWithCode).code === 'auth/popup-closed-by-user') {
                toast.error('Sign-in cancelled')
            } else if ((e as ErrorWithCode).code === 'auth/popup-blocked') {
                toast.error('Popup blocked. Please allow popups for this site.')
            } else {
                toast.error('Failed to sign in. Please try again.')
            }
            
        } finally {
            
            setIsLoading(false)
            
        }
        
    }
    
    return (
        
        <Card className="w-full max-w-md">
            
            <CardHeader className="justify-items-center text-center">
                <img
                    src="/logo.png"
                    alt="Sojourn"
                    className="mb-2 size-16 rounded-2xl shadow-sm"/>
                <CardTitle className="text-2xl">Sign in</CardTitle>
                <CardDescription>Sign in with your Google account</CardDescription>
            </CardHeader>
            
            <CardContent className="space-y-4">
                <Button
                    className="w-full"
                    onClick={handleGoogleSignIn}
                    disabled={isLoading}
                    type="button">
                    {isLoading ? 'Signing in...' : 'Continue with Google'}
                </Button>
            </CardContent>
            
            <CardFooter className="flex flex-col space-y-2 text-center text-sm text-muted-foreground">
                <p>Sign in with your Google account to access your trips.</p>
            </CardFooter>
        
        </Card>
        
    )
    
}
