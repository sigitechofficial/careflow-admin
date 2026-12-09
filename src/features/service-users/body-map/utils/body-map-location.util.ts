/**
 * RC16 / BM2 / BM9: where a body-map mark is, in plain words ("Right forearm (front)").
 * The API sends the label; older responses fall back to the body part (never a raw region id).
 */
export function bodyMapMarkerLocation(
  marker:
    | {
        bodyPart?: string | null
        locationLabel?: string | null
        locationDisplay?: string | null
      }
    | null
    | undefined,
  opts: { withDetail?: boolean } = {},
): string | null {
  if (!marker) return null
  const label = opts.withDetail ? marker.locationDisplay ?? marker.locationLabel : marker.locationLabel
  return label?.trim() || marker.bodyPart?.trim() || null
}
