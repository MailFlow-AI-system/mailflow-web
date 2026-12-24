import { authSessionSchema } from '../schemas/authSessionSchema'
import type { AuthUser } from '../types/AuthUser'
import { filterBetterAuthCookies } from './authCookies'
import { clientIpHeaders, noProxySecret, type ProxySecretReader } from './clientIpForwarding'

export async function readAuthSession(
  apiBaseUrl: string,
  cookie: string | undefined,
  fetcher: typeof fetch = fetch,
  request?: Request,
  readProxySecret: ProxySecretReader = noProxySecret,
): Promise<AuthUser | null> {
  const authCookies = filterBetterAuthCookies(cookie)
  if (!authCookies) return null

  const response = await fetcher(`${apiBaseUrl.replace(/\/$/, '')}/api/auth/get-session`, {
    headers: {
      Cookie: authCookies,
      ...(request ? clientIpHeaders(request, readProxySecret()) : {}),
    },
    cache: 'no-store',
    // A followed redirect would carry the cookie and proxy secret to another origin.
    redirect: 'manual',
  })

  if (!response.ok) {
    if (response.status === 401) return null
    throw new Error('Unable to verify the session')
  }

  const data: unknown = await response.json()
  if (!data) return null
  const parsed = authSessionSchema.safeParse(data)
  if (!parsed.success) throw new Error('Unable to verify the session')

  return parsed.data.user
}
