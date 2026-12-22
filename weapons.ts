// tslint:disable
/* eslint-disable */
import {RPG_WEAPON_ORDER, RPG_WEAPONS} from './rpgItems';
import {DocumentLore, WeaponDef, WeaponId} from './types';

export const WEAPON_ORDER: WeaponId[] = [...RPG_WEAPON_ORDER];

export const WEAPONS: Record<WeaponId, WeaponDef> = Object.fromEntries(
  RPG_WEAPON_ORDER.map((id) => {
    const w = RPG_WEAPONS[id];
    return [
      id,
      {
        id: w.id,
        name: w.name,
        shortName: w.shortName,
        magSize: w.magSize,
        maxReserve: w.maxReserve,
        fireCooldown: w.fireCooldown,
        reloadDuration: w.reloadDuration,
        damage: w.damage,
        pellets: w.pellets,
        spreadRad: w.spreadRad,
        rangeTiles: w.rangeTiles,
        speedTiles: w.speedTiles,
        knockback: w.knockback,
        piercing: w.piercing,
        color: w.color,
        tracerWidth: w.tracerWidth,
        soundType: w.soundType,
        description: w.description,
      },
    ];
  }),
) as Record<WeaponId, WeaponDef>;

export const CLASSIFIED_DOCS: DocumentLore[] = [
  {
    id: 'doc_mil_01',
    title: 'Directive Zero-9',
    districtName: 'Military Base',
    code: 'SEC-01',
    excerpt:
      'All containment barriers around Sector 12 failed at 03:14. Evacuation convoys rerouted north — leave ammo caches unlocked for any remaining squads.',
  },
  {
    id: 'doc_pol_02',
    title: 'Precinct Final Log',
    districtName: 'Police Headquarters',
    code: 'PD-44',
    excerpt:
      'MP5 armory racks moved to Sub-Vault B. Infected react aggressively to gunfire echoes; use Safe Houses to break pursuit.',
  },
  {
    id: 'doc_met_03',
    title: 'Subway Line Four',
    districtName: 'Underground Metro',
    code: 'MTR-07',
    excerpt:
      'The violet haze leaked up through drainage shaft 4 beneath the platform. Emergency transit beacons still glow red along the rails.',
  },
  {
    id: 'doc_uni_04',
    title: 'Faculty Field Notes',
    districtName: 'Abandoned University',
    code: 'UNI-19',
    excerpt:
      'Dr. Vance identified three distinct mutation stages before Subject Omega broke the archive doors. Energy discharge fractures armored plates.',
  },
  {
    id: 'doc_for_05',
    title: 'Ranger Outpost Memo',
    districtName: 'Overgrown Forest',
    code: 'FOR-12',
    excerpt:
      'Crimson mist rolls in east from the Research Facility every night. Survivors gathered at the northern cabin bunker awaiting signal.',
  },
  {
    id: 'doc_lab_06',
    title: 'Project Eclipse: Apex',
    districtName: 'Secret Bio-Lab',
    code: 'BIO-X9',
    excerpt:
      'The Apex Bio-Colossus channels spores directly into seismic shockwaves. Deploy X-9 Bio-Pulse prototype from the containment hatch.',
  },
];

export function getUpgradeCost(currentLevel: number): number {
  return 45 + currentLevel * 40;
}
