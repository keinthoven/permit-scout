// Wilderness areas data for the Trip Planner page.
//
// Each area has one or more `subLocations`.
// All recGovIds in this file have been verified to resolve to a real
// Recreation.gov page (last verified December 2026).
//
// Each subLocation has one of:
//   rule    key into RELEASE_RULES in releaseRules.js, which holds every
//           booking date and hour. Don't repeat those here.
//   walkUp  { label, detail, unconfirmed? } for permits with nothing to book ahead
//
// permitType (for top-level filtering): 'quota' | 'lottery' | 'self-issue'

export const AREAS = [
  // ─── California ───────────────────────────────────────────────────────────

  {
    id: 'john-muir-wilderness',
    name: 'John Muir Wilderness',
    state: 'CA',
    region: 'Sierra Nevada',
    managing: 'Inyo & Sierra National Forests',
    permitType: 'quota',
    season: { start: 'May 1', end: 'Nov 1' },
    tags: ['sierra', 'overnight', 'popular', 'jmt'],
    notes:
      'JMW spans the eastern Sierra crest. Choose your permit by the side you enter from: Inyo (east) or Sierra (west).',
    subLocations: [
      {
        id: 'jmw-inyo',
        name: 'Inyo NF entries (east side: Bishop, Mammoth, Lone Pine)',
        recGovId: '233262',
        type: 'permit',
        rule: '233262',
      },
      {
        id: 'jmw-sierra',
        name: 'Sierra NF entries (west side: Florence Lake, Edison, Courtright)',
        recGovId: '445858',
        type: 'permit',
        rule: '445858',
      },
    ],
  },

  {
    id: 'desolation-wilderness',
    name: 'Desolation Wilderness',
    state: 'CA',
    region: 'Sierra Nevada',
    managing: 'Eldorado National Forest',
    permitType: 'quota',
    season: { start: 'May 28', end: 'Sep 30' },
    tags: ['sierra', 'overnight', 'lake tahoe', 'popular'],
    notes:
      'One of the most heavily used wilderness areas in the US. Day-use requires only a free self-issued permit.',
    subLocations: [
      {
        id: 'desolation-overnight',
        name: 'Overnight Wilderness Permit',
        recGovId: '233261',
        type: 'permit',
        rule: '233261',
      },
    ],
  },

  {
    id: 'ansel-adams-wilderness',
    name: 'Ansel Adams Wilderness',
    state: 'CA',
    region: 'Sierra Nevada',
    managing: 'Inyo & Sierra National Forests',
    permitType: 'quota',
    season: { start: 'June 1', end: 'Oct 31' },
    tags: ['sierra', 'overnight', 'popular'],
    notes:
      'Borders Yosemite NP to the south. Ansel Adams shares the Inyo and Sierra NF permit systems with John Muir Wilderness — pick your permit by entry side.',
    subLocations: [
      {
        id: 'ansel-adams-inyo',
        name: 'Inyo NF entries (Agnew Meadows, Mammoth Lakes, Reds Meadow)',
        recGovId: '233262',
        type: 'permit',
        rule: '233262',
      },
      {
        id: 'ansel-adams-sierra',
        name: 'Sierra NF entries (west side trailheads)',
        recGovId: '445858',
        type: 'permit',
        rule: '445858',
      },
    ],
  },

  {
    id: 'hoover-wilderness',
    name: 'Hoover Wilderness',
    state: 'CA',
    region: 'Sierra Nevada',
    managing: 'Humboldt-Toiyabe National Forest',
    permitType: 'quota',
    season: { start: 'June 15', end: 'Oct 15' },
    tags: ['sierra', 'overnight', 'popular'],
    notes:
      'Quieter neighbor to Yosemite. Bridgeport Ranger District trailheads (Twin Lakes, Green Creek, Virginia Lakes) require a Rec.gov permit; some lower-traffic entries remain self-issue.',
    subLocations: [
      {
        id: 'hoover-permit',
        name: 'Bridgeport Ranger District Permit',
        recGovId: '445856',
        type: 'permit',
        rule: '445856',
      },
    ],
  },

  {
    id: 'emigrant-wilderness',
    name: 'Emigrant Wilderness',
    state: 'CA',
    region: 'Sierra Nevada',
    managing: 'Stanislaus National Forest',
    permitType: 'self-issue',
    season: { start: 'June 1', end: 'Oct 31' },
    tags: ['sierra', 'overnight', 'walk-up', 'uncrowded'],
    notes:
      'Overnight permits are free with no quota. Pick one up at a ranger station or its kiosk.',
    subLocations: [
      {
        id: 'emigrant-walk-up',
        name: 'All trailheads',
        recGovId: null,
        type: 'permit',
        walkUp: {
          label: 'No advance booking needed',
          detail: 'Free permit from a ranger station or its kiosk.',
        },
      },
    ],
  },

  {
    id: 'dinkey-lakes-wilderness',
    name: 'Dinkey Lakes Wilderness',
    state: 'CA',
    region: 'Sierra Nevada',
    managing: 'Sierra National Forest',
    permitType: 'quota',
    season: { start: 'June 1', end: 'Oct 15' },
    tags: ['sierra', 'overnight', 'uncrowded'],
    notes:
      'Small, relatively uncrowded wilderness south of Yosemite. Uses the Sierra NF quota permit.',
    subLocations: [
      {
        id: 'dinkey-permit',
        name: 'Sierra NF Wilderness Permit',
        recGovId: '445858',
        type: 'permit',
        rule: '445858',
      },
    ],
  },

  {
    id: 'yosemite-wilderness',
    name: 'Yosemite Wilderness',
    state: 'CA',
    region: 'Sierra Nevada',
    managing: 'Yosemite National Park (NPS)',
    permitType: 'lottery',
    season: { start: 'Apr 30', end: 'Oct 24' },
    tags: ['sierra', 'overnight', 'popular', 'nps'],
    notes:
      'About 60% of the quota goes through a weekly lottery about 24 weeks ahead. The rest is released online 7 days ahead, with no walk-up quota. Half Dome cables require a separate permit.',
    subLocations: [
      {
        id: 'yosemite-wilderness-permit',
        name: 'Wilderness Permit (overnight)',
        recGovId: '445859',
        type: 'permit',
        rule: '445859',
      },
      {
        id: 'half-dome-cables',
        name: 'Half Dome Cables (Day Hike)',
        recGovId: '234652',
        type: 'permit',
        rule: '234652',
      },
    ],
  },

  {
    id: 'point-reyes-seashore',
    name: 'Point Reyes National Seashore',
    state: 'CA',
    region: 'Bay Area / Coast',
    managing: 'Point Reyes National Seashore (NPS)',
    permitType: 'quota',
    season: { start: 'Year-round', end: null },
    tags: ['coast', 'overnight', 'year-round', 'nps', 'backpacking'],
    notes:
      'All four hike-in campgrounds (Coast, Sky, Glen, Wildcat) and the Tomales Bay boat-in sites are booked through one Rec.gov listing. Most sites release on a 3-month rolling window; some sites use a 14-day window.',
    subLocations: [
      {
        id: 'pt-reyes-all',
        name: 'All Campgrounds (Coast, Sky, Glen, Wildcat, Tomales Bay)',
        recGovId: '233359',
        type: 'campground',
        rule: '233359',
      },
    ],
  },

  {
    id: 'inyo-national-forest',
    name: 'Inyo National Forest (Forest-wide Permits)',
    state: 'CA',
    region: 'Sierra Nevada',
    managing: 'Inyo National Forest',
    permitType: 'quota',
    season: { start: 'May 1', end: 'Nov 1' },
    tags: ['sierra', 'overnight', 'popular', 'jmt', 'east side'],
    notes:
      'Single forest-wide permit covers all overnight wilderness entry on the Inyo NF — including John Muir, Ansel Adams, Hoover (south), Inyo Mountains, White Mountains, South Sierra, and Golden Trout Wildernesses. Mt. Whitney has a separate lottery.',
    subLocations: [
      {
        id: 'inyo-nf-permit',
        name: 'Forest-wide Wilderness Permit',
        recGovId: '233262',
        type: 'permit',
        rule: '233262',
      },
    ],
  },

  {
    id: 'sierra-national-forest',
    name: 'Sierra National Forest (Forest-wide Permits)',
    state: 'CA',
    region: 'Sierra Nevada',
    managing: 'Sierra National Forest',
    permitType: 'quota',
    season: { start: 'May 7', end: 'Nov 28' },
    tags: ['sierra', 'overnight', 'west side'],
    notes:
      'Single forest-wide permit covers wilderness entry on the Sierra NF (west side of the range) — including John Muir, Ansel Adams, Dinkey Lakes, Kaiser, and Monarch Wildernesses. Less crowded than Inyo NF entries.',
    subLocations: [
      {
        id: 'sierra-nf-permit',
        name: 'Forest-wide Wilderness Permit',
        recGovId: '445858',
        type: 'permit',
        rule: '445858',
      },
    ],
  },

  {
    id: 'sequoia-kings-canyon',
    name: 'Sequoia & Kings Canyon Wilderness',
    state: 'CA',
    region: 'Sierra Nevada',
    managing: 'Sequoia & Kings Canyon National Parks (NPS)',
    permitType: 'quota',
    season: { start: 'May 28', end: 'Sep 25' },
    tags: ['sierra', 'overnight', 'nps', 'popular', 'jmt'],
    notes:
      'Two adjacent national parks managed jointly. Wilderness covers most of the parks — High Sierra Trail, Rae Lakes Loop, and JMT thru-hikers all use this permit system.',
    subLocations: [
      {
        id: 'seki-overnight',
        name: 'Wilderness Permit (overnight)',
        recGovId: '445857',
        type: 'permit',
        rule: '445857',
      },
    ],
  },

  {
    id: 'death-valley',
    name: 'Death Valley National Park Wilderness',
    state: 'CA',
    region: 'Southwest',
    managing: 'Death Valley National Park (NPS)',
    permitType: 'quota',
    season: { start: 'October 15', end: 'May 15' },
    tags: ['california', 'overnight', 'nps', 'desert', 'shoulder-season'],
    notes:
      'Backpacking permit for off-road overnight trips. Best season is fall through spring — summer temperatures are dangerous. Most backpacking is cross-country with no formal trails.',
    subLocations: [
      {
        id: 'death-valley-permit',
        name: 'Wilderness Backpacking Permit',
        recGovId: '4675343',
        type: 'permit',
        rule: '4675343',
      },
    ],
  },

  {
    id: 'joshua-tree',
    name: 'Joshua Tree National Park Wilderness',
    state: 'CA',
    region: 'Southwest',
    managing: 'Joshua Tree National Park (NPS)',
    permitType: 'quota',
    season: { start: 'October 1', end: 'May 31' },
    tags: ['california', 'overnight', 'nps', 'desert', 'climbing'],
    notes:
      'Backpacking permit for overnight trips in JTNP wilderness. Fall through spring is the prime season; summer is brutally hot. Park is famous for climbing and unique Joshua trees.',
    subLocations: [
      {
        id: 'joshua-tree-permit',
        name: 'Wilderness Backpacking Permit',
        recGovId: '4675329',
        type: 'permit',
        rule: '4675329',
      },
    ],
  },

  {
    id: 'king-range',
    name: 'King Range Wilderness (Lost Coast)',
    state: 'CA',
    region: 'Northern California',
    managing: 'BLM Arcata Field Office',
    permitType: 'quota',
    season: { start: 'Year-round', end: null },
    tags: ['california', 'coast', 'overnight', 'blm', 'lost coast', 'iconic'],
    notes:
      'The Lost Coast Trail traverses one of the longest stretches of undeveloped coastline in the lower 48. Tide planning is critical — sections are impassable at high tide. Permits are required year-round for overnight trips, and so are bear canisters. Peak season is May 15 to September 15.',
    subLocations: [
      {
        id: 'king-range-permit',
        name: 'Wilderness Backpacking Permit',
        recGovId: '445864',
        type: 'permit',
        rule: '445864',
      },
    ],
  },

  {
    id: 'lassen-volcanic-backcountry',
    name: 'Lassen Volcanic National Park',
    state: 'CA',
    region: 'Northern California',
    managing: 'Lassen Volcanic National Park (NPS)',
    permitType: 'quota',
    season: { start: 'Year-round', end: null },
    tags: ['volcanic', 'overnight', 'nps', 'uncrowded'],
    notes:
      'Wilderness permits are booked online through Recreation.gov, year-round.',
    subLocations: [
      {
        id: 'lassen-permit',
        name: 'Backcountry Permit',
        recGovId: '4675334',
        type: 'permit',
        rule: '4675334',
      },
    ],
  },

  // ─── Pacific Northwest ─────────────────────────────────────────────────────

  {
    id: 'enchantments',
    name: 'The Enchantments (Alpine Lakes Wilderness)',
    state: 'WA',
    region: 'Pacific Northwest',
    managing: 'Okanogan-Wenatchee National Forest',
    permitType: 'lottery',
    season: { start: 'May 15', end: 'Oct 31' },
    tags: ['pnw', 'overnight', 'popular', 'lottery', 'alpine'],
    notes:
      'One of the most competitive permits in the country. Same-day permits go through a daily lottery that you enter from within a set area.',
    subLocations: [
      {
        id: 'enchantments-overnight',
        name: 'Overnight Permit (all zones)',
        recGovId: '233273',
        type: 'permit',
        rule: '233273',
      },
    ],
  },

  {
    id: 'central-cascades',
    name: 'Central Oregon Cascades (Three Sisters, Mt. Jefferson, etc.)',
    state: 'OR',
    region: 'Pacific Northwest',
    managing: 'Deschutes & Willamette National Forests',
    permitType: 'quota',
    season: { start: 'Jun 15', end: 'Oct 15' },
    tags: ['pnw', 'overnight', 'oregon', 'popular'],
    notes:
      'One Rec.gov permit covers the Three Sisters, Mt. Jefferson, and Mt. Washington Wildernesses. About 40% of the quota is released in April and the rest 7 days ahead.',
    subLocations: [
      {
        id: 'central-cascades-overnight',
        name: 'Overnight Permit (all three wildernesses)',
        recGovId: '4675311',
        type: 'permit',
        rule: '4675311',
      },
    ],
  },

  {
    id: 'glacier-peak-wilderness',
    name: 'Glacier Peak Wilderness',
    state: 'WA',
    region: 'Pacific Northwest',
    managing: 'Mt. Baker-Snoqualmie & Okanogan-Wenatchee National Forests',
    permitType: 'self-issue',
    season: { start: 'July 1', end: 'Sep 30' },
    tags: ['pnw', 'overnight', 'walk-up', 'remote', 'uncrowded'],
    notes:
      'No permit reservation required — self-issue at trailheads. Remote and rugged.',
    subLocations: [
      {
        id: 'glacier-peak-walk-up',
        name: 'All trailheads',
        recGovId: null,
        type: 'permit',
        walkUp: { label: 'No advance booking needed', detail: 'Self-issue at the trailhead.' },
      },
    ],
  },

  // ─── Colorado ─────────────────────────────────────────────────────────────

  {
    id: 'indian-peaks-wilderness',
    name: 'Indian Peaks Wilderness',
    state: 'CO',
    region: 'Rocky Mountains',
    managing: 'Arapaho & Roosevelt National Forests',
    permitType: 'quota',
    season: { start: 'June 1', end: 'Sep 15' },
    tags: ['colorado', 'overnight', 'rockies', 'popular'],
    notes:
      'Overnight permits required Jun 1–Sep 15.',
    subLocations: [
      {
        id: 'indian-peaks-overnight',
        name: 'Overnight Permit (full season in advance)',
        recGovId: '4675318',
        type: 'permit',
        rule: '4675318',
      },
    ],
  },

  {
    id: 'maroon-bells-snowmass',
    name: 'Maroon Bells–Snowmass Wilderness',
    state: 'CO',
    region: 'Rocky Mountains',
    managing: 'White River National Forest',
    permitType: 'quota',
    season: { start: 'Year-round', end: null },
    tags: ['colorado', 'overnight', 'rockies', 'popular', 'iconic'],
    notes:
      'Home to the famous Maroon Bells. Day-use vehicles restricted in summer; shuttle required.',
    subLocations: [
      {
        id: 'maroon-bells-overnight',
        name: 'Overnight Permit (Conundrum, Maroon-Snowmass loop, etc.)',
        recGovId: '4675333',
        type: 'permit',
        rule: '4675333',
      },
    ],
  },

  {
    id: 'rocky-mountain-np-wilderness',
    name: 'Rocky Mountain National Park Wilderness',
    state: 'CO',
    region: 'Rocky Mountains',
    managing: 'Rocky Mountain National Park (NPS)',
    permitType: 'quota',
    season: { start: 'May 1', end: 'Oct 31' },
    tags: ['colorado', 'overnight', 'nps', 'rockies', 'popular'],
    notes:
      'Wilderness camping is by specific campsite (131 sites across 12 districts: Bear Lake, Wild Basin, Tonahutu, etc.) rather than entry trailhead. Single annual release on March 1 at 8:00 AM MT for trip dates May 1–Oct 31. Permits must be picked up in person at the Beaver Meadows or Kawuneeche Wilderness Office within 30 days of trip start. Bear canisters required Apr 1–Oct 31.',
    subLocations: [
      {
        id: 'rmnp-overnight',
        name: 'Wilderness Camping Permit',
        recGovId: '4675320',
        type: 'permit',
        rule: '4675320',
      },
    ],
  },

  {
    id: 'weminuche-wilderness',
    name: 'Weminuche Wilderness',
    state: 'CO',
    region: 'Rocky Mountains',
    managing: 'San Juan & Rio Grande National Forests',
    permitType: 'self-issue',
    season: { start: 'June 1', end: 'Sep 30' },
    tags: ['colorado', 'overnight', 'walk-up', 'remote', 'uncrowded'],
    notes:
      "Colorado's largest wilderness.",
    subLocations: [
      {
        id: 'weminuche-walk-up',
        name: 'All trailheads',
        recGovId: null,
        type: 'permit',
        walkUp: {
          label: 'No advance booking found',
          detail: "The current permit rules aren't confirmed. Check with the forest before you go.",
          unconfirmed: true,
        },
      },
    ],
  },

  // ─── Southwest ────────────────────────────────────────────────────────────

  {
    id: 'grand-canyon-backcountry',
    name: 'Grand Canyon Backcountry',
    state: 'AZ',
    region: 'Southwest',
    managing: 'Grand Canyon National Park (NPS)',
    permitType: 'lottery',
    season: { start: 'Year-round', end: null },
    tags: ['arizona', 'overnight', 'nps', 'lottery', 'popular', 'iconic'],
    notes:
      'Monthly lottery on Recreation.gov, about 4 to 5 months before the trip month. Leftover space opens afterward.',
    subLocations: [
      {
        id: 'gc-backcountry-permit',
        name: 'Backcountry Permit',
        recGovId: '4675337',
        type: 'permit',
        rule: '4675337',
      },
    ],
  },

  {
    id: 'zion-narrows',
    name: 'Zion Narrows (Top-Down)',
    state: 'UT',
    region: 'Southwest',
    managing: 'Zion National Park (NPS)',
    permitType: 'quota',
    season: { start: 'Year-round', end: null },
    tags: ['utah', 'overnight', 'nps', 'popular', 'slot canyon'],
    notes:
      'Top-down through-hike requires permit. Bottom-up day hike does not. Released four times a year, with no lottery.',
    subLocations: [
      {
        id: 'zion-narrows-permit',
        name: 'Top-Down Through Permit',
        recGovId: '4675339',
        type: 'permit',
        rule: '4675339',
      },
    ],
  },

  {
    id: 'havasupai',
    name: 'Havasupai (Havasu Falls)',
    state: 'AZ',
    region: 'Southwest',
    managing: 'Havasupai Tribe',
    permitType: 'quota',
    season: { start: 'Feb 1', end: 'Nov 30' },
    tags: ['arizona', 'overnight', 'tribal', 'iconic', 'waterfall'],
    notes:
      'Sold by the Havasupai Tribe, not Recreation.gov. The lottery was discontinued for 2026.',
    subLocations: [
      {
        id: 'havasupai-permit',
        name: 'Camping Permit (3-night required)',
        recGovId: null,
        type: 'permit',
        url: 'https://www.havasupaireservations.com/',
        rule: 'havasupai',
      },
    ],
  },

  // ─── Other ────────────────────────────────────────────────────────────────

  {
    id: 'boundary-waters',
    name: 'Boundary Waters Canoe Area (BWCA)',
    state: 'MN',
    region: 'Midwest',
    managing: 'Superior National Forest',
    permitType: 'quota',
    season: { start: 'May 1', end: 'Sep 30' },
    tags: ['minnesota', 'canoe', 'overnight', 'popular', 'paddle'],
    notes:
      'Single-day annual release. Popular entry points fill within minutes.',
    subLocations: [
      {
        id: 'bwca-overnight',
        name: 'Quota Entry Permit (overnight paddle)',
        recGovId: '233396',
        type: 'permit',
        rule: '233396',
      },
    ],
  },

  {
    id: 'bob-marshall-wilderness',
    name: 'Bob Marshall Wilderness Complex',
    state: 'MT',
    region: 'Northern Rockies',
    managing: 'Flathead & Lewis & Clark National Forests',
    permitType: 'self-issue',
    season: { start: 'June 15', end: 'Sep 30' },
    tags: ['montana', 'overnight', 'walk-up', 'remote', 'uncrowded', 'grizzly'],
    notes:
      'Grizzly country — bear spray strongly recommended.',
    subLocations: [
      {
        id: 'bob-walk-up',
        name: 'All trailheads',
        recGovId: null,
        type: 'permit',
        walkUp: {
          label: 'No advance booking found',
          detail: "The current permit rules aren't confirmed. Check with the forest before you go.",
          unconfirmed: true,
        },
      },
    ],
  },
]

export const STATES = [...new Set(AREAS.map((a) => a.state))].sort()
export const REGIONS = [...new Set(AREAS.map((a) => a.region))].sort()

export const PERMIT_TYPE_LABELS = {
  quota: 'Quota',
  lottery: 'Lottery',
  'self-issue': 'Walk-up / Self-Issue',
}
