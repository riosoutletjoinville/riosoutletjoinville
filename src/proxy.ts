// src/proxy.ts
import { NextResponse } from 'next/server'
import type { NextRequest } from 'next/server'
import { createServerClient } from '@supabase/ssr'

export async function proxy(req: NextRequest) {
  const { pathname } = req.nextUrl
  
  // Ignorar recursos estáticos e RSC (otimizado)
  if (
    pathname.includes('_next') || 
    pathname.includes('favicon.ico') || 
    pathname.includes('_rsc') ||
    pathname.includes('.png') ||
    pathname.includes('.jpg') ||
    pathname.includes('.svg') ||
    pathname.includes('.webp')
  ) {
    return NextResponse.next()
  }
  
  // Isso evita processamento desnecessário
  const isDashboardRoute = pathname.startsWith('/dashboard')
  const isLoginRoute = pathname === '/login'
  
  // Se não for rota que precisa de autenticação, retorna imediatamente
  if (!isDashboardRoute && !isLoginRoute) {
    return NextResponse.next()
  }
  
  // Criar cliente Supabase apenas quando necessário
  let response = NextResponse.next({ request: req })
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return req.cookies.getAll()
        },
        setAll(cookiesToSet, headers) {
          cookiesToSet.forEach(({ name, value }) => req.cookies.set(name, value))
          response = NextResponse.next({ request: req })
          cookiesToSet.forEach(({ name, value, options }) => {
            response.cookies.set(name, value, options)
          })
          Object.entries(headers).forEach(([name, value]) => {
            response.headers.set(name, value)
          })
        },
      },
    }
  )
  
  try {
    const { data: { claims }, error } = await supabase.auth.getClaims()
    const isAuthenticated = !error && !!claims?.sub

    const redirectWithSession = (pathname: string) => {
      const redirectResponse = NextResponse.redirect(new URL(pathname, req.url))
      response.cookies.getAll().forEach((cookie) => redirectResponse.cookies.set(cookie))
      for (const header of ["cache-control", "expires", "pragma"]) {
        const value = response.headers.get(header)
        if (value) redirectResponse.headers.set(header, value)
      }
      return redirectResponse
    }
    
    if (isAuthenticated && isLoginRoute) {
      return redirectWithSession("/dashboard")
    }
    
    if (!isAuthenticated && isDashboardRoute) {
      return redirectWithSession("/login")
    }
    
  } catch (error) {
    console.error('Erro ao verificar sessão:', error)
    if (isDashboardRoute) {
      const redirectResponse = NextResponse.redirect(new URL("/login", req.url))
      response.cookies.getAll().forEach((cookie) => redirectResponse.cookies.set(cookie))
      return redirectResponse
    }
  }
  
  return response
}

export const config = {
  matcher: [
    /*
     * Match all request paths except for the ones starting with:
     * - api (API routes)
     * - _next/static (static files)
     * - _next/image (image optimization files)
     * - favicon.ico (favicon file)
     * - public files (images, etc)
     */
    '/((?!api|_next/static|_next/image|favicon.ico|.*\\.(?:png|jpg|jpeg|gif|webp|svg|ico)).*)'
  ]
}