import type { Bulletin } from '../types/bulletin';
import type { Checkin } from '../types/checkin';
import type { SosRequest } from '../types/sos';

function minutesAgoIso(minutesAgo: number, plusSeconds = 0): string {
  return new Date(Date.now() - minutesAgo * 60_000 + plusSeconds * 1000).toISOString();
}

/**
 * Generates a realistic fictional flood scenario:
 * - 12 SOS requests (including outage-delayed requests)
 * - 8 bulletins (including 2 built-in conflicts)
 * - 10 community safety check-ins
 */
export function buildDemoScenario(): {
  sosRequests: SosRequest[];
  bulletins: Bulletin[];
  checkins: Checkin[];
} {
  const sosRequests: SosRequest[] = [
    {
      id: '11111111-1111-4111-8111-000000000001',
      need_type: 'medical',
      people_count: 3,
      note: 'Diabetic patient needs insulin & sterile bandages on 2nd floor, Elm Street.',
      lat: 28.6289,
      lng: 77.2195,
      status: 'sent',
      created_at_client: minutesAgoIso(52),
      synced_at: minutesAgoIso(18), // Delayed 34 min by outage
    },
    {
      id: '11111111-1111-4111-8111-000000000002',
      need_type: 'rescue',
      people_count: 8,
      note: 'Family of 8 stranded on rooftop near Old Mill Riverbank; water still rising.',
      lat: 28.6345,
      lng: 77.231,
      status: 'sent',
      created_at_client: minutesAgoIso(47),
      synced_at: minutesAgoIso(12), // Delayed 35 min by outage
    },
    {
      id: '11111111-1111-4111-8111-000000000003',
      need_type: 'medical',
      people_count: 1,
      note: 'Elderly neighbor with asthma attack, inhaler nearly empty, Cedar Lane #14.',
      lat: 28.6172,
      lng: 77.2041,
      status: 'acknowledged',
      created_at_client: minutesAgoIso(39),
      synced_at: minutesAgoIso(39, 2),
    },
    {
      id: '11111111-1111-4111-8111-000000000004',
      need_type: 'rescue',
      people_count: 5,
      note: 'School bus stalled at North Bridge underpass; 5 passengers waiting on roof.',
      lat: 28.6412,
      lng: 77.2158,
      status: 'sent',
      created_at_client: minutesAgoIso(29),
      synced_at: minutesAgoIso(29, 3),
    },
    {
      id: '11111111-1111-4111-8111-000000000005',
      need_type: 'shelter',
      people_count: 14,
      note: '14 residents from Block C lost ground-floor housing; need dry shelter space.',
      lat: 28.6095,
      lng: 77.2274,
      status: 'sent',
      created_at_client: minutesAgoIso(65),
      synced_at: minutesAgoIso(21), // Delayed 44 min by outage
    },
    {
      id: '11111111-1111-4111-8111-000000000006',
      need_type: 'food_water',
      people_count: 11,
      note: 'Community hall has power outage and zero clean drinking water for 11 people.',
      lat: 28.6215,
      lng: 77.1968,
      status: 'sent',
      created_at_client: minutesAgoIso(44),
      synced_at: minutesAgoIso(19), // Delayed 25 min by outage
    },
    {
      id: '11111111-1111-4111-8111-000000000007',
      need_type: 'medical',
      people_count: 2,
      note: 'Pregnant woman in Sector 4 needs transport to dry clinic before nightfall.',
      lat: 28.6038,
      lng: 77.2112,
      status: 'sent',
      created_at_client: minutesAgoIso(22),
      synced_at: minutesAgoIso(22, 2),
    },
    {
      id: '11111111-1111-4111-8111-000000000008',
      need_type: 'shelter',
      people_count: 4,
      note: 'Roof leaking badly at Riverview Flats; need tarpaulin or shelter transfer.',
      lat: 28.6261,
      lng: 77.2392,
      status: 'acknowledged',
      created_at_client: minutesAgoIso(55),
      synced_at: minutesAgoIso(55, 2),
    },
    {
      id: '11111111-1111-4111-8111-000000000009',
      need_type: 'food_water',
      people_count: 6,
      note: 'Infant formula and boiled drinking water needed near Station Road.',
      lat: 28.6124,
      lng: 77.2189,
      status: 'sent',
      created_at_client: minutesAgoIso(17),
      synced_at: minutesAgoIso(17),
    },
    {
      id: '11111111-1111-4111-8111-000000000010',
      need_type: 'rescue',
      people_count: 2,
      note: 'Two seniors trapped in basement apartment near East Canal.',
      lat: 28.6194,
      lng: 77.2435,
      status: 'acknowledged',
      created_at_client: minutesAgoIso(34),
      synced_at: minutesAgoIso(10), // Delayed 24 min by outage
    },
    {
      id: '11111111-1111-4111-8111-000000000011',
      need_type: 'food_water',
      people_count: 3,
      note: 'Dry rations delivered by local volunteers earlier, still checking back in.',
      lat: 28.6311,
      lng: 77.2022,
      status: 'resolved',
      created_at_client: minutesAgoIso(95),
      synced_at: minutesAgoIso(95, 2),
    },
    {
      id: '11111111-1111-4111-8111-000000000012',
      need_type: 'shelter',
      people_count: 7,
      note: '7 students evacuated from hostel; reached East Relief Shelter safely.',
      lat: 28.6062,
      lng: 77.2348,
      status: 'resolved',
      created_at_client: minutesAgoIso(110),
      synced_at: minutesAgoIso(110, 2),
    },
  ];

  const bulletins: Bulletin[] = [
    // Conflict 1: North Bridge (Official closed vs Unverified open)
    {
      id: '22222222-2222-4222-8222-000000000001',
      title: 'North Bridge Closed Due to Structural Flooding',
      body: 'North Bridge is closed to all vehicles and pedestrians after river levels crossed the danger mark. Use South Ring Road.',
      source: 'District Control Room',
      trust_level: 'official',
      topic: 'bridge_access',
      area: 'North Bridge',
      created_at: minutesAgoIso(14),
    },
    {
      id: '22222222-2222-4222-8222-000000000002',
      title: 'North Bridge Open for Small Vehicles',
      body: 'Unverified social post claims water cleared and cars are crossing North Bridge again.',
      source: 'Unverified social post',
      trust_level: 'unverified',
      topic: 'bridge_access',
      area: 'North Bridge',
      created_at: minutesAgoIso(25),
    },

    // Conflict 2: Sector 4 Water Supply (Verified unsafe vs Unverified safe)
    {
      id: '22222222-2222-4222-8222-000000000003',
      title: 'Sector 4 Tap Water Unsafe — Boil Before Drinking',
      body: 'Pipeline pressure drop detected in Sector 4. Tap water is unsafe without boiling for at least 3 minutes.',
      source: 'Municipal Water Board',
      trust_level: 'verified',
      topic: 'water_safety',
      area: 'Sector 4',
      created_at: minutesAgoIso(19),
    },
    {
      id: '22222222-2222-4222-8222-000000000004',
      title: 'Sector 4 Tap Water Safe Again',
      body: 'Forwarded voice note says Sector 4 water supply was flushed and is safe to drink straight from the tap.',
      source: 'Neighborhood chat forward',
      trust_level: 'unverified',
      topic: 'water_safety',
      area: 'Sector 4',
      created_at: minutesAgoIso(32),
    },

    // Standalone bulletins (including East Relief Shelter Open for live conflict injection)
    {
      id: '22222222-2222-4222-8222-000000000005',
      title: 'East Relief Shelter Open With Food & Medical Desk',
      body: 'East Relief Shelter (High School Gym) is open 24/7 with cots, drinking water, charging stations, and paramedics.',
      source: 'District Control Room',
      trust_level: 'official',
      topic: 'shelter_status',
      area: 'East Relief Shelter',
      created_at: minutesAgoIso(10),
    },
    {
      id: '22222222-2222-4222-8222-000000000006',
      title: 'Rescue Boat Shuttle Operating at Old Mill Pier',
      body: 'Coast and fire rescue boats are running evacuation shuttles every 30 minutes from Old Mill Pier to High Ground.',
      source: 'Local FM Radio 94.3',
      trust_level: 'verified',
      topic: 'evacuation_boats',
      area: 'Old Mill Pier',
      created_at: minutesAgoIso(28),
    },
    {
      id: '22222222-2222-4222-8222-000000000007',
      title: 'Mobile Medical Van Parked at Station Square',
      body: 'Emergency doctors are available at Station Square until 10 PM for wounds, tetanus shots, and essential prescriptions.',
      source: 'Red Cross Field Team',
      trust_level: 'verified',
      topic: 'medical_aid',
      area: 'Station Square',
      created_at: minutesAgoIso(41),
    },
    {
      id: '22222222-2222-4222-8222-000000000008',
      title: 'Power Restoration Expected Overnight in West Ward',
      body: 'Grid crew spotted repairing feeder transformer near West Ward; partial restoration possible tonight.',
      source: 'Local resident report',
      trust_level: 'unverified',
      topic: 'power_grid',
      area: 'West Ward',
      created_at: minutesAgoIso(50),
    },
  ];

  const checkins: Checkin[] = [
    {
      id: '33333333-3333-4333-8333-000000000001',
      name: 'Aarav Sharma',
      status: 'safe',
      note: 'Reached East Relief Shelter with parents. Phone battery at 40%.',
      created_at_client: minutesAgoIso(8),
      synced_at: minutesAgoIso(8),
      sync_state: 'sent',
    },
    {
      id: '33333333-3333-4333-8333-000000000002',
      name: 'Priya Nair',
      status: 'safe',
      note: 'Safe on 3rd floor at Oakwood Apartments. Have extra drinking water.',
      created_at_client: minutesAgoIso(15),
      synced_at: minutesAgoIso(15),
      sync_state: 'sent',
    },
    {
      id: '33333333-3333-4333-8333-000000000003',
      name: 'Rohan Verma',
      status: 'need_help',
      note: 'Stuck near North Bridge bus stop; water knee-deep, waiting for transport.',
      created_at_client: minutesAgoIso(21),
      synced_at: minutesAgoIso(12),
      sync_state: 'sent',
    },
    {
      id: '33333333-3333-4333-8333-000000000004',
      name: 'Meera Patel',
      status: 'safe',
      note: 'At aunt’s house on Hilltop Road. Everyone in family accounted for.',
      created_at_client: minutesAgoIso(27),
      synced_at: minutesAgoIso(27),
      sync_state: 'sent',
    },
    {
      id: '33333333-3333-4333-8333-000000000005',
      name: 'Kabir Singh',
      status: 'need_help',
      note: 'Need baby food and dry blankets at Block C Community Hall.',
      created_at_client: minutesAgoIso(34),
      synced_at: minutesAgoIso(20),
      sync_state: 'sent',
    },
    {
      id: '33333333-3333-4333-8333-000000000006',
      name: 'Ananya Rao',
      status: 'safe',
      note: 'Volunteering at Station Square medical tent. All good.',
      created_at_client: minutesAgoIso(42),
      synced_at: minutesAgoIso(42),
      sync_state: 'sent',
    },
    {
      id: '33333333-3333-4333-8333-000000000007',
      name: 'Vikram Das',
      status: 'safe',
      note: 'Evacuated by rescue boat from Old Mill Pier; now at High School shelter.',
      created_at_client: minutesAgoIso(48),
      synced_at: minutesAgoIso(48),
      sync_state: 'sent',
    },
    {
      id: '33333333-3333-4333-8333-000000000008',
      name: 'Sana Khan',
      status: 'need_help',
      note: 'Power out in Sector 4; grandfather needs oxygen cylinder refill.',
      created_at_client: minutesAgoIso(54),
      synced_at: minutesAgoIso(30),
      sync_state: 'sent',
    },
    {
      id: '33333333-3333-4333-8333-000000000009',
      name: 'Devika Joshi',
      status: 'safe',
      note: 'Safe with neighbors in Sector 2; mobile signal spotty.',
      created_at_client: minutesAgoIso(63),
      synced_at: minutesAgoIso(63),
      sync_state: 'sent',
    },
    {
      id: '33333333-3333-4333-8333-000000000010',
      name: 'Arjun Mehta',
      status: 'safe',
      note: 'Crossed South Ring Road before flooding; safe at Central Station.',
      created_at_client: minutesAgoIso(76),
      synced_at: minutesAgoIso(76),
      sync_state: 'sent',
    },
  ];

  return { sosRequests, bulletins, checkins };
}
