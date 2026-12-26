/** Every subject picture you can choose: name, label, then other words that find it. */
const groups = {
  Science: `plant Plant biology botany|leaf Leaf nature environment|tree Tree forest ecology|flower Flower botany|paw-print Paw zoology animals|butterfly Butterfly insects|bug Bug insects|bird Bird|cat Cat|dog Dog|fish Fish marine|dna DNA genetics biology|atom Atom physics chemistry|flask Flask chemistry lab|test-tube Test tube lab|microscope Microscope biology lab|magnet Magnet physics|lightning Lightning electricity physics|fire Fire|drop Drop water|planet Planet astronomy|rocket Rocket space|sun Sun weather|moon Moon night|cloud Cloud weather|star Star`,
  Health: `heart Heart|heartbeat Heartbeat cardiology nursing|brain Brain psychology mind|tooth Tooth dentistry|pill Pill pharmacy medicine|stethoscope Stethoscope medicine doctor|syringe Syringe nursing|first-aid-kit First aid nursing|virus Virus microbiology|hand-heart Care social work|baby Baby child`,
  'Maths and business': `calculator Calculator accounting maths|math-operations Maths arithmetic|pi Pi maths geometry|ruler Ruler measure engineering|triangle Triangle geometry trigonometry|cube Cube geometry design|chart-bar Bar chart statistics|chart-pie-slice Pie chart statistics|trend-up Trend growth marketing|coins Coins economics money|money Money finance|piggy-bank Piggy bank savings|briefcase Briefcase business work|storefront Shop business|shopping-cart Cart marketing`,
  Technology: `computer Computer|robot Robot AI|code Code programming|cpu Chip hardware|database Database data|gear Gear engineering|wrench Wrench mechanics|game-controller Game|lightbulb Lightbulb ideas`,
  'World and history': `globe-hemisphere-east Globe geography world|map-trifold Map geography travel|mountains Mountains geology|bank Landmark history government|castle-turret Castle history|crown Crown history king|sword Sword war history|scroll Scroll history law|hourglass Hourglass time history|flag Flag country politics|scales Scales law justice|gavel Gavel law court|house House home|buildings Buildings architecture city|church Church religion|airplane Airplane travel|car Car driving|boat Boat`,
  'Languages and arts': `papers Papers notes|book-open Open book reading literature|books Books library|notebook Notebook|pencil Pencil writing|feather Feather writing poetry|chat-circle Speech speaking|translate Translate language|megaphone Megaphone media|newspaper Newspaper journalism|microphone Microphone|palette Palette art|paint-brush Paint brush art|camera Camera photography|film-slate Film cinema|mask-happy Mask drama theatre|music-notes Music|guitar Guitar music|piano-keys Piano music|headphones Headphones listening`,
  Everyday: `student Student|graduation-cap Graduation|backpack Backpack school|puzzle-piece Puzzle logic|target Target goal|key Key|trophy Trophy|medal Medal|basketball Basketball PE sports|soccer-ball Football soccer PE sports|barbell Barbell fitness PE|bicycle Bicycle|person-simple-run Running PE fitness|fork-knife Fork and knife food nutrition|cooking-pot Cooking food|coffee Coffee|cake Cake baking|orange Orange fruit nutrition`,
}

export type Piece = { name: string; label: string; words: string }
export type Group = keyof typeof groups
export const pictureGroups = Object.keys(groups) as Group[]

const twoWords = /^(Test tube|First aid|Bar chart|Pie chart|Piggy bank|Open book|Paint brush|Fork and knife)/
export const pictures = Object.fromEntries(
  Object.entries(groups).map(([group, list]) => [
    group,
    list.split('|').map((entry): Piece => {
      const [, name = '', rest = ''] = /^(\S+) (.*)$/.exec(entry) ?? []
      const label = twoWords.exec(rest)?.[0] ?? rest.split(' ')[0]!
      return { name, label, words: `${rest} ${group}`.toLowerCase() }
    }),
  ]),
) as Record<Group, Piece[]>

const files = import.meta.glob<string>('./icons/*.webp', { eager: true, query: '?url', import: 'default' })
export const pieceUrl = (name: string) => files[`./icons/${name}.webp`]

export function findPictures(query: string): Piece[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean)
  return Object.values(pictures).flat().filter((p) => words.every((w) => p.words.includes(w)))
}
