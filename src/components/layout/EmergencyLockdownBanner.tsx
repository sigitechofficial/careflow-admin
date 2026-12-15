import { ShieldAlert } from 'lucide-react'
import { Link } from '@tanstack/react-router'
import { useAuthStore } from '@/features/auth/store'
import { useGeneralSettings } from '@/features/settings/hooks/useGeneralSettings'

/**
 * SET-2: General settings › Critical information › Emergency lockdown. While either switch is on, every office
 * page says so under the top bar (only Super Admins and Admins can use the website during a web lockdown).
 */
export function EmergencyLockdownBanner() {
  const isOfficeUser = useAuthStore(s => s.user?.role !== 'temporary_inspector' && s.user?.role !== 'service_user')
  const canRead = useAuthStore(s => s.can('lookups.read'))
  const settings = useGeneralSettings(isOfficeUser && canRead).data?.criticalInformationSettings
  const web = settings?.lockdownWebAccess === true
  const app = settings?.lockdownCareAppAccess === true
  if (!isOfficeUser || (!web && !app)) return null
  const what =
    web && app
      ? 'Only Super Admins and Admins can use the website, and nobody can use the Care app.'
      : web
        ? 'Only Super Admins and Admins can use the website.'
        : 'Nobody can sign in to the Care app.'
  return (
    <div
      role="alert"
      data-testid="emergency-lockdown-banner"
      className="flex flex-wrap items-center gap-x-2 gap-y-1 border-b border-destructive/30 bg-destructive/10 px-4 py-1.5 text-xs text-destructive md:px-[22px]"
    >
      <ShieldAlert className="h-3.5 w-3.5 shrink-0" aria-hidden />
      <span className="font-semibold">Emergency lockdown is on.</span>
      <span>{what}</span>
      <Link to="/settings/general" search={{ tab: 'critical-information' }} className="underline">
        Emergency lockdown settings
      </Link>
    </div>
  )
}
