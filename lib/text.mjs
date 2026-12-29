// Překlad kódů z modu do lidské řeči.
const CAUSE = { fall: 'pád z výšky', flyIntoWall: 'náraz do zdi za letu', lava: 'spálení v lávě', inFire: 'uhoření v ohni', onFire: 'uhoření', hotFloor: 'spálení na magmatu', campfire: 'spálení na táboráku',
  drown: 'utonutí', starve: 'vyhladovění', cactus: 'popíchání o kaktus', sweetBerryBush: 'popíchání o keř', inWall: 'udušení v bloku', cramming: 'umačkání', freeze: 'zmrznutí', lightningBolt: 'zásah bleskem',
  outOfWorld: 'pád do prázdnoty', stalagmite: 'nabodnutí na krápník', fallingStalactite: 'padající krápník', anvil: 'padající kovadlina', fallingBlock: 'padající blok', explosion: 'výbuch', 'explosion.player': 'výbuch, který někdo způsobil',
  badRespawnPoint: 'výbuch postele nebo kotvy', mob: 'útok příšery', player: 'útok hráče', arrow: 'zásah šípem', trident: 'zásah trojzubcem', fireball: 'zásah ohnivou koulí', witherSkull: 'zásah witherovou lebkou', wither: 'witherův jed',
  magic: 'magie nebo jed', indirectMagic: 'kouzlo nepřítele', thorns: 'trny na brnění', sting: 'žihadlo', dragonBreath: 'dračí dech', sonic_boom: 'sonický výkřik wardena', mace_smash: 'úder palcátem', mobProjectile: 'střela příšery' };
const MOB = { creeper: 'creeper', zombie: 'zombie', skeleton: 'skeleton', spider: 'pavouk', cave_spider: 'jeskynní pavouk', enderman: 'enderman', ender_dragon: 'Ender Dragon', wither: 'Wither', warden: 'Warden', elder_guardian: 'Elder Guardian', guardian: 'guardian', witch: 'čarodějnice', blaze: 'blaze', ghast: 'ghast', drowned: 'utopenec', iron_golem: 'železný golem' };
const PAUSE = { manual: 'hráči ji zapnuli', player_disconnect: 'hráč se odpojil', player_missing: 'chybí spoluhráč', server_stop: 'server se vypnul', server_restart: 'server se restartoval', web_offline: 'spojení s webem vypadlo' };

export const mob = id => { const k = String(id).split(':').pop(); return MOB[k] ?? k.replace(/_/g, ' '); };
// attacker je nepovinný: pokud ho mod pošle (např. "minecraft:creeper"), napíše se, kdo to byl.
export const cause = d => (CAUSE[d?.source] ?? (d?.source && d.source !== 'generic' ? d.source : 'neznámá příčina')) + (d?.attacker ? ` (${mob(d.attacker)})` : '');
const hp = n => Number(n).toFixed(1).replace('.', ',') + ' HP';

export function sentence(type, d, who, dead) {
  switch (type) {
    case 'DEATH': return `☠ ${who} zemřel: ${cause(d)}`;
    case 'BOSS_KILLED': return `⚔ Boss poražen: ${mob(d.boss)}`;
    case 'DAMAGE': return `${who} ztratil ${hp(d.amount)}: ${cause(d)}`;
    case 'SHARED_DAMAGE': return `${who} přišel o ${hp(d.amount)} kvůli spoluhráči`;
    case 'HEAL': return `${who} si doplnil ${hp(d.amount)}`;
    case 'JOIN': return `${who} se připojil do hry`;
    case 'LEAVE': return `${who} se odpojil`;
    case 'PAUSE': return `Pauza: ${PAUSE[d.reason] ?? 'hra stojí'}`;
    case 'RESUME': return 'Hra pokračuje';
    case 'RUN_START': return 'Začal nový RUN';
    case 'WORLD_RESET': return 'Tým si vytváří nový svět';
    case 'RUN_END': return d.result === 'SUCCESS' ? '★ RUN dokončen, všichni bossové poraženi'
      : d.reason === 'abandoned' ? 'Tým RUN vzdal' : d.result === 'FAILED' ? `RUN skončil neúspěchem${dead ? `, zemřel ${dead}` : ''}` : 'RUN byl zneplatněn';
    default: return type;
  }
}

// Mod zabije oba. Viníkem je ten, kdo dostal smrtelnou ránu sám; druhý jen sdílel zranění.
export function mainDeaths(deaths, lethal) {
  const out = new Map();
  for (const id of new Set(deaths.map(e => e.run_id))) {
    const list = deaths.filter(e => e.run_id === id);
    const hit = lethal.find(l => l.run_id === id && list.some(e => e.data.player === l.data.player));
    const own = list.find(e => e.data.player === hit?.data.player) ?? list.find(e => e.data.source !== 'generic') ?? list[0];
    out.set(id, { ...own.data, source: own.data.source !== 'generic' ? own.data.source : hit?.data.source });
  }
  return out;
}
