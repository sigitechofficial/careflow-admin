import type { RememberedDevice } from '@/features/auth/api/two-step.api'

/**
 * SEC-1: "Remember this device" for two-step sign-in, kept in this browser for each person who uses it. It only
 * skips the code: the password is still needed, and the server can forget it at any time.
 */
const KEY = 'care-admin-remembered-devices'

function read(): Record<string, RememberedDevice> {
  try {
    const all: unknown = JSON.parse(localStorage.getItem(KEY) ?? '{}')
    return all && typeof all === 'object' ? (all as Record<string, RememberedDevice>) : {}
  } catch {
    return {}
  }
}

export function rememberedDeviceToken(email: string): string | undefined {
  const device = read()[email.trim().toLowerCase()]
  return device && new Date(device.expiresAt).getTime() > Date.now() ? device.token : undefined
}

export function rememberDevice(email: string, device: RememberedDevice): void {
  const current = Object.entries(read()).filter(([, d]) => new Date(d.expiresAt).getTime() > Date.now())
  try {
    localStorage.setItem(KEY, JSON.stringify({ ...Object.fromEntries(current), [email.trim().toLowerCase()]: device }))
  } catch {
    // Private mode: a code is asked for next time.
  }
}
