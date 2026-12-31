// Pre-selected permits exposed in the SearchPanel dropdown.
// Each preset can optionally include either:
//   - `mapEmbed`: a URL to an interactive map / PDF shown in an iframe, OR
//   - `mapImage`: a static image URL (or a list of them) shown as <img>.
// If both are set, mapEmbed takes precedence.
//
// `images` is an optional pool of photo URLs cycled across the result cards
// (used instead of any photos in the permit's own API response).
//
// `placePhotoArea` is set for permits whose cards show the actual place, from
// placePhotos.js. Zones without a matched photo get a plain color and an image
// search that uses this area name.
//
// `apiType` selects the Recreation.gov backend:
//   - 'recgov'          — legacy /api/permits endpoints (the default)
//   - 'permitinyo'      — /api/permitcontent + /api/permitinyo (Yosemite-style)
//   - 'permititinerary' — /api/permitcontent + per-division
//                         /api/permititinerary (RMNP-style; one call per site)
//
// `quotaUnit` and `maxGroup` (recgov only) say what the quota counts ('people'
// unless set) and the largest group allowed. The other backends publish their
// group limits; see groupFit.js.
//
// `quotaUnitByZone` overrides `quotaUnit` for some zones, and `hiddenZones`
// lists zones to leave out (both recgov only).
//
// `zoneDistricts` (permititinerary only) lists districts whose entries are open
// camping zones, which count group permits, rather than numbered campsites.
//
// `nouns` is what the page calls the entries, as [one, many].
//
// `groupNote` is advice shown to groups of more than `over` people.
//
// `walkUp` (permitinyo only) is for permits whose is_walkup flag means the
// permit is still issued in person. Don't add it elsewhere: Inyo, Hoover and
// Yosemite set the same flag on dates that are simply full or unreleased.
//   - `pickup`: when walk-ups are issued, shown on the card
//   - `noReservations`: entry points that never take reservations
export const PRESETS = [
  {
    id: '233261',
    name: 'Desolation Wilderness Permit',
    apiType: 'recgov',
    maxGroup: 12,
    mapEmbed: 'https://caltopo.com/m/4JC9',
    placePhotoArea: 'Desolation Wilderness',
  },
  {
    id: '4675311',
    name: 'Central Cascades Wilderness Overnight Permits',
    apiType: 'recgov',
    quotaUnit: 'groups',
    maxGroup: 12,
    mapEmbed: 'https://caltopo.com/m/097ATKF',
    // Mount Jefferson, the Three Sisters, and Elk Lake.
    images: [
      'https://cdn.recreation.gov/public/2020/03/19/15/23/4675311_512b9f2e-a2f7-4292-8abb-4e4eee5bd642_700.webp',
      'https://cdn.recreation.gov/public/2020/03/26/22/03/300009_0a244d6c-da75-493b-a7f0-72e93f4982fe_700.webp',
      'https://cdn.recreation.gov/public/2019/02/11/22/53/267555_c39b0442-d367-4e4e-ae33-ed0837820d46_700.webp',
    ],
  },
  {
    id: '445859',
    name: 'Yosemite Wilderness Permits',
    apiType: 'permitinyo',
    // Rasterized from the NPS Yosemite Wilderness Trailheads PDF.
    mapImage: '/yosemite-trailhead-map.jpg',
    placePhotoArea: 'Yosemite',
  },
  {
    id: '445856',
    name: 'Hoover Wilderness Permits',
    apiType: 'permitinyo',
    images: [
      'https://cdn.recreation.gov/public/2020/03/05/14/44/445856_34f5b311-f22f-406a-af64-2e3712127b5e_700.webp',
      'https://cdn.recreation.gov/public/2024/08/21/20/12/10291355_a46e45bf-25b2-4459-aa0c-ef1ec489ddc2_700.webp',
      'https://cdn.recreation.gov/public/2023/10/15/20/58/232119_0a3f76e0-4b7d-4f04-bad7-a8d4611b518a_1440.webp',
      'https://cdn.recreation.gov/public/2024/10/10/17/59/10291460_ad86a78d-4f76-45a0-a7b6-1bf38e1c81a9_700.webp',
      'https://cdn.recreation.gov/public/2023/10/15/19/59/232090_fb018077-d1cf-48be-8778-675fada51ac0_700.webp',
      'https://cdn.recreation.gov/public/2023/10/17/21/56/232117_eab8030d-df89-4f60-a875-5dc6329ec7a1_700.webp',
      'https://cdn.recreation.gov/public/2023/03/01/21/17/232422_5dc5cf56-b39b-40cb-90c8-26737923bf51_700.webp',
    ],
  },
  {
    id: '233262',
    name: 'Inyo National Forest Wilderness Permits',
    apiType: 'permitinyo',
    placePhotoArea: 'Eastern Sierra',
  },
  {
    id: '445858',
    name: 'Sierra National Forest Wilderness Permits',
    apiType: 'permitinyo',
    images: [
      'https://cdn.recreation.gov/public/2021/03/03/19/46/445858_2fc7785b-8f62-4110-94ec-32b54802f803_700.webp',
      'https://cdn.recreation.gov/public/2021/03/03/19/50/445858_5cab515c-cb6c-410f-b597-8d4dec0b0add_700.webp',
      'https://cdn.recreation.gov/public/2021/03/05/05/21/445858_3e2ea775-5439-42af-be94-840dd40819f2_700.webp',
      'https://cdn.recreation.gov/public/2021/03/05/20/31/445858_afabd39f-956f-4d0d-ba72-5a8642e2d671_1440.webp',
      'https://cdn.recreation.gov/public/2021/03/05/21/07/445858_59b972b6-74f3-41c0-a410-ddea25c66bf7_1440.webp',
      'https://cdn.recreation.gov/public/2021/03/05/21/55/445858_9c174d23-a725-4a74-ac93-ec752a28f7c0_1440.webp',
    ],
  },
  {
    id: '445857',
    name: 'Sequoia & Kings Canyon Wilderness Permits',
    apiType: 'permitinyo',
    walkUp: {
      pickup: 'Walk-up permits are issued from 1 PM the day before entry.',
      noReservations: [
        '44585709', // Lakes Trail (Pear and Emerald Lakes)
        '44585725', // Lakes Trail Pass Through
        '44585726', // Colony Mill East
        '44585727', // Colony Mill West
        '44585728', // Don Cecil East
        '44585729', // Don Cecil West
        '44585730', // North Fork Kaweah
        '44585731', // Oriole Lake
      ],
    },
    images: [
      'https://cdn.recreation.gov/public/2020/12/01/20/20/445857_31a1aca3-eff5-4127-8ff0-0df5b4a915ce_700.webp',
      'https://cdn.recreation.gov/public/2020/12/01/20/44/445857_bbc95bff-358c-4b11-85f9-b2a78b24d6ca_1440.webp',
    ],
  },
  {
    id: '445864',
    name: 'King Range Wilderness Permits (Lost Coast)',
    apiType: 'permitinyo',
    groupNote: {
      over: 3,
      text: 'Each permit covers up to 3 people, and each person can hold one active permit at a time. Larger groups, up to 15, need several people to book. To see open days, set the group size to 3.',
    },
    images: [
      'https://cdn.recreation.gov/public/2024/11/05/18/24/445864_aca169f7-a015-46ea-8f08-6bc41b5a57f3_1440.webp',
    ],
  },
  {
    id: '233273',
    name: 'Enchantments Overnight Permits',
    apiType: 'recgov',
    // Four zones limit groups per day. The Core zone limits people.
    quotaUnit: 'groups',
    quotaUnitByZone: { 30: 'people' },
    maxGroup: 8,
    hiddenZones: ['2727', '2828'], // horse and pack stock, never any quota
    images: [
      'https://cdn.recreation.gov/public/2019/03/16/14/50/233273_a6026e5d-3d10-4553-b227-bbf35d745d00_1440.webp',
      'https://cdn.recreation.gov/public/images/68574_700.webp',
      'https://cdn.recreation.gov/public/images/68607_700.webp',
      'https://cdn.recreation.gov/public/images/68618_700.webp',
      'https://cdn.recreation.gov/public/images/68838_700.webp',
    ],
  },
  {
    id: '4675329',
    name: 'Joshua Tree Wilderness Backpacking Permits',
    apiType: 'permititinerary',
    zoneDistricts: ['Joshua Tree Overnight Backpacking'],
    nouns: ['campsite or zone', 'campsites and zones'],
    // The camping zones, then the Boy Scout Trail campsites.
    mapImage: [
      'https://cdn.recreation.gov/public/2023/01/12/16/16/4675329_2bf9f379-c9c2-4010-9afa-2e3663471701_1400.webp',
      'https://cdn.recreation.gov/public/2023/01/12/16/17/4675329_18f4474f-0abc-42d5-bc4f-f7fdb419848c_1400.webp',
    ],
    images: [
      'https://cdn.recreation.gov/public/2023/01/12/16/15/4675329_31e14d86-bfa8-4eeb-96c0-fe960e86a208_700.webp',
      'https://cdn.recreation.gov/public/2023/01/12/16/12/4675329_035576ec-ef4c-40b9-9c97-5b61b2640cb3_1440.webp',
      'https://cdn.recreation.gov/public/2023/01/12/16/11/4675329_893ba921-0071-484c-85ae-ab0f3dc81316_700.webp',
    ],
  },
  {
    id: '4675320',
    name: 'Rocky Mountain National Park Wilderness Permits',
    apiType: 'permititinerary',
    groupNote: {
      over: 7,
      text: 'Groups of 8 to 12 can book a group site. Any group over 7 can also split up and book individual sites at least 1 mile apart.',
    },
    images: [
      'https://cdn.recreation.gov/public/2022/01/20/00/42/4675320_0b07a1ba-cf0d-4975-923e-458d91f009ee_700.webp',
      'https://cdn.recreation.gov/public/2022/01/20/00/43/4675320_46104080-7772-493a-b21d-5a7460043855_700.webp',
      'https://cdn.recreation.gov/public/2022/01/20/00/41/4675320_572255e9-8984-423c-9bf4-35c0bf9c0873_1440.webp',
      'https://cdn.recreation.gov/public/2023/05/03/22/57/2907_b25776d5-5c0a-4200-9d97-dcd0b214e7bb_700.webp',
      'https://cdn.recreation.gov/public/2025/07/10/22/34/2907_cb182371-26ab-47b5-aa9b-92be9e269ae2_700.webp',
      'https://cdn.recreation.gov/public/2025/07/10/22/36/2907_26c55b82-f15d-426c-92ae-7e1a5f13354d_700.webp',
      'https://cdn.recreation.gov/public/2022/05/26/16/55/2907_e128b6a0-e6e3-490d-8f2c-6d39d50df57c_1440.webp',
    ],
  },
]

export function getPreset(permitId) {
  return PRESETS.find((p) => p.id === permitId) || null
}
