// Can a group of this size book a zone? Cards, the header count and the sort
// order all use this, so they can't disagree.
//
// What `remaining` counts depends on the permit (zone.quotaUnit):
//   'people' - one spot per person, so the whole group has to fit
//   'sites'  - campsites, one per group
//   'groups' - group permits, one per group
//
// Separately, a zone can have a minimum or maximum group size (minGroup and
// maxGroup, null when unknown).

// Reads group limits from a permit's Recreation.gov rules. Returns a function
// from division id to { minGroup, maxGroup }. A division's own limit beats the
// permit-wide one. Both limits are inclusive, even though some of the maximums
// are labeled "GroupSizeLessThan".
export function readGroupLimits(content) {
  const byDivision = {}
  for (const rule of content?.rules || []) {
    if (rule.inactive) continue
    const field = { MinGroupSize: 'minGroup', MaxGroupSize: 'maxGroup' }[rule.name]
    if (field) (byDivision[rule.division_id] ||= {})[field] = rule.value
  }
  return (id) => ({
    minGroup: null,
    maxGroup: null,
    ...byDivision.ALL_DIVISIONS,
    ...byDivision[id],
  })
}

export function allowsGroup(zone, groupSize) {
  return groupSize >= (zone.minGroup ?? 1) && groupSize <= (zone.maxGroup ?? Infinity)
}

// Why the group can't book here, or null if it can.
export function groupLimitReason(zone, groupSize) {
  if (allowsGroup(zone, groupSize)) return null
  const { minGroup, maxGroup } = zone
  if (groupSize > maxGroup && maxGroup !== null) return `Up to ${maxGroup} people only`
  return maxGroup ? `Groups of ${minGroup} to ${maxGroup} only` : `Groups of ${minGroup} or more only`
}

// For zones with status 'open':
//   'available' - the group can book
//   'limited'   - some spots are left, but too few for the whole group
//   'full'      - nothing left
//   'not-allowed' - outside the zone's group limits
// Null for any other status, or when no count is reported.
export function groupAvailability(zone, groupSize) {
  if (zone.status !== 'open' || zone.remaining == null) return null
  if (!allowsGroup(zone, groupSize)) return 'not-allowed'
  if (zone.remaining <= 0) return 'full'
  const needed = zone.quotaUnit === 'people' ? groupSize : 1
  return zone.remaining >= needed ? 'available' : 'limited'
}
