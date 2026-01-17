import { type NextRequest, NextResponse } from "next/server";
import { createServerClient } from "@supabase/ssr";

export async function middleware(request: NextRequest) {
    let response = NextResponse.next({
        request: {
            headers: request.headers,
        },
    });

    const supabase = createServerClient(
        process.env.NEXT_PUBLIC_SUPABASE_URL!,
        process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
        {
            cookies: {
                getAll() {
                    return request.cookies.getAll();
                },
                setAll(cookiesToSet) {
                    cookiesToSet.forEach(({ name, value }) =>
                        request.cookies.set(name, value)
                    );
                    response = NextResponse.next({
                        request,
                    });
                    cookiesToSet.forEach(({ name, value, options }) =>
                        response.cookies.set(name, value, options)
                    );
                },
            },
        }
    );

    const {
        data: { user },
    } = await supabase.auth.getUser();

    const path = request.nextUrl.pathname;

    // Public routes that don't need authentication
    const publicRoutes = ['/admin/login', '/shop', '/order'];
    const isPublicRoute = publicRoutes.some(route => path === route || path.startsWith(route + '/'));

    // Redirect root to login
    if (path === "/") {
        if (user) {
            // Get profile to determine redirect
            const { data: profile } = await supabase
                .from('profiles')
                .select('role, store_id, permissions')
                .eq('id', user.id)
                .single();

            if (profile) {
                if (profile.role === 'super_admin' || profile.permissions?.admin_access) {
                    return NextResponse.redirect(new URL("/admin", request.url));
                } else if (profile.store_id) {
                    return NextResponse.redirect(new URL(`/shop/manage?id=${profile.store_id}`, request.url));
                }
            }
        }
        return NextResponse.redirect(new URL("/admin/login", request.url));
    }

    // If not authenticated and trying to access protected route
    if (!user && !isPublicRoute) {
        return NextResponse.redirect(new URL("/admin/login?error=unauthorized", request.url));
    }

    // If authenticated, check permissions
    if (user) {
        // Get user profile with permissions
        const { data: profile } = await supabase
            .from('profiles')
            .select('role, store_id, permissions')
            .eq('id', user.id)
            .single();

        if (!profile) {
            await supabase.auth.signOut();
            return NextResponse.redirect(new URL('/admin/login?error=no_profile', request.url));
        }

        // Check admin routes
        if (path.startsWith('/admin') && path !== '/admin/login') {
            const canAccessAdmin =
                profile.role === 'super_admin' ||
                profile.permissions?.admin_access === true;

            if (!canAccessAdmin) {
                // Redirect to their appropriate page
                if (profile.store_id) {
                    return NextResponse.redirect(
                        new URL(`/shop/manage?id=${profile.store_id}`, request.url)
                    );
                }
                return NextResponse.redirect(
                    new URL('/admin/login?error=unauthorized', request.url)
                );
            }
        }

        // Check store management routes
        if (path.startsWith('/shop/manage')) {
            const storeId = request.nextUrl.searchParams.get('storeId');

            // Super admins can access any store
            if (profile.role !== 'super_admin') {
                // Others must be assigned to the store
                if (!profile.store_id) {
                    return NextResponse.redirect(
                        new URL('/admin/login?error=no_store_assigned', request.url)
                    );
                }

                // If storeId is specified, verify it matches user's assigned store
                if (storeId && storeId !== profile.store_id) {
                    return NextResponse.redirect(
                        new URL(`/shop/manage?storeId=${profile.store_id}`, request.url)
                    );
                }
            }
        }

        // If logged in and trying to access login page, redirect to appropriate dashboard
        if (path === '/admin/login') {
            if (profile.role === 'super_admin' || profile.permissions?.admin_access) {
                return NextResponse.redirect(new URL('/admin', request.url));
            } else if (profile.store_id) {
                return NextResponse.redirect(
                    new URL(`/shop/manage?id=${profile.store_id}`, request.url)
                );
            }
        }
    }

    return response;
}

export const config = {
    matcher: [
        /*
         * Match all request paths except for the ones starting with:
         * - _next/static (static files)
         * - _next/image (image optimization files)
         * - api (API routes)
         * - favicon.ico (favicon file)
         * - public assets with extensions
         */
        "/((?!_next/static|_next/image|api|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
    ],
};
