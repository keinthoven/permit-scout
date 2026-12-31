import { existsSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { photoSearchUrl, placePhoto } from './placePhotos'

const DESOLATION = '233261'
const YOSEMITE = '445859'
const INYO = '233262'
const desolationIds = Array.from({ length: 100 }, (_, i) => String(270 + i))
const yosemiteIds = Array.from({ length: 80 }, (_, i) => String(44585900 + i))
const inyoIds = [...Array.from({ length: 100 }, (_, i) => String(424 + i)), '4951', '4952']
const searched = (args) => new URL(photoSearchUrl(args)).searchParams.get('q')

describe('placePhoto', () => {
  it.each([
    [DESOLATION, desolationIds, 24],
    [YOSEMITE, yosemiteIds, 41],
    [INYO, inyoIds, 48],
  ])('has saved files and a full credit for every photo in %s', (permitId, ids, count) => {
    const photos = ids.map((id) => placePhoto(permitId, id)).filter(Boolean)
    expect(photos).toHaveLength(count)
    for (const photo of photos) {
      expect(existsSync(`public${photo.url}`), photo.url).toBe(true)
      expect(existsSync(`public${photo.smallUrl}`), photo.smallUrl).toBe(true)
      expect(photo.caption && photo.author && photo.license, photo.url).toBeTruthy()
      expect(photo.source).toMatch(/^https:\/\/(commons\.wikimedia\.org|www\.nps\.gov)\//)
      // undefined means the license is missing from the list of license links.
      expect(photo.licenseUrl, photo.license).not.toBeUndefined()
    }
  })

  it('matches the zone within its own permit', () => {
    expect(placePhoto(DESOLATION, '344').caption).toBe('Susie Lake')
    expect(placePhoto(DESOLATION, 344).caption).toBe('Susie Lake')
    expect(placePhoto(INYO, '344')).toBeNull()
  })

  it('returns null where no photo has been matched', () => {
    expect(placePhoto(DESOLATION, '294')).toBeNull()
  })
})

describe('photoSearchUrl', () => {
  it('drops zone numbers, notes and arrows, and adds the area', () => {
    const area = 'Yosemite'
    expect(searched({ permitId: DESOLATION, zone: { id: '294', name: '01 Rockbound Lake' }, area: 'Desolation Wilderness' })).toBe(
      'Rockbound Lake Desolation Wilderness'
    )
    expect(searched({ permitId: YOSEMITE, zone: { id: '1', name: 'White Wolf->Aspen Valley' }, area })).toBe(
      'White Wolf Aspen Valley Yosemite'
    )
    expect(searched({ permitId: YOSEMITE, zone: { id: '2', name: 'Rockslides (cross-country only)' }, area })).toBe(
      'Rockslides Yosemite'
    )
  })

  it('uses a clearer name where the zone name is vague', () => {
    expect(searched({ permitId: DESOLATION, zone: { id: '333', name: '21 Lois' }, area: 'Desolation Wilderness' })).toBe(
      'Lake Lois Desolation Wilderness'
    )
  })
})
