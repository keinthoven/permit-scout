import { afterEach, describe, expect, it, vi } from 'vitest'
import { getPermitInfo } from './api'

function respond(status, body) {
  const fetch = vi.fn(async () => ({ ok: status < 400, status, json: async () => body }))
  vi.stubGlobal('fetch', fetch)
  return fetch
}

afterEach(() => vi.unstubAllGlobals())

describe('getPermitInfo', () => {
  it('reads the name, photos and zone names from one request', async () => {
    const fetch = respond(200, {
      payload: {
        name: 'Desolation Wilderness Permit',
        media: [
          { type: 'Image', url: 'https://example.com/lake.jpg' },
          { type: 'Video', url: 'https://example.com/clip.mp4' },
          { type: 'Image', url: '' },
        ],
        divisions: { 290: { name: 'Rockbound' }, 291: {} },
      },
    })
    expect(await getPermitInfo('233261')).toEqual({
      name: 'Desolation Wilderness Permit',
      photos: ['https://example.com/lake.jpg'],
      zoneNames: { 290: 'Rockbound', 291: '291' },
    })
    expect(fetch).toHaveBeenCalledTimes(1)
  })

  it('handles a permit with no photos', async () => {
    respond(200, { payload: { name: 'Central Cascades', media: null, divisions: {} } })
    expect((await getPermitInfo('4675311')).photos).toEqual([])
  })

  it('returns null when the permit is not found', async () => {
    respond(404, {})
    expect(await getPermitInfo('1')).toBeNull()
  })

  it('reports an outage', async () => {
    respond(503, {})
    await expect(getPermitInfo('233261')).rejects.toThrow('Unable to reach Recreation.gov')
  })
})
