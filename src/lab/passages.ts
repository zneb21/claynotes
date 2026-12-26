/** Written for this project, so it can be published. */
export const samplePassages = [
  `Photosynthesis is the process plants use to turn light into stored chemical energy. It takes place in the chloroplasts, which contain a green pigment called chlorophyll. Chlorophyll absorbs mostly red and blue light and reflects green light, which is why leaves look green. The process has two stages. The light-dependent reactions happen in the thylakoid membranes, where water is split and oxygen is released. These reactions also make ATP and NADPH. The second stage, the Calvin cycle, happens in the stroma. It uses ATP and NADPH to build sugar from carbon dioxide. Carbon dioxide enters the leaf through small pores called stomata. Stomata usually close when the plant is short of water, which saves moisture but slows photosynthesis.`,
  `Supply and demand describe how prices form in a market. The law of demand says that when the price of a good rises, the quantity people want to buy usually falls, if other things stay the same. The law of supply says that when the price rises, producers are usually willing to sell more. The price where the quantity demanded equals the quantity supplied is called the equilibrium price. If the price is set above equilibrium, sellers offer more than buyers want, and a surplus appears. If the price is held below equilibrium, buyers want more than sellers offer, and a shortage appears. A change in income, tastes or the price of a related good can shift the whole demand curve.`,
  `An operating system manages the hardware and software of a computer. Its core part is the kernel, which controls access to the processor, memory and devices. A process is a program that is running, and each process has its own memory space. A thread is a smaller unit of work inside a process, and threads in the same process share memory. The scheduler decides which thread runs next. Virtual memory lets programs use more memory than is physically installed by moving inactive pages to storage. When too much time is spent moving pages, the computer slows down badly, a problem called thrashing. A deadlock happens when two or more processes wait forever for resources held by each other.`,
  `The water cycle moves water between the oceans, the air and the land. Heat from the sun causes evaporation, which turns liquid water into vapor. Plants also release vapor through their leaves in a process called transpiration. As moist air rises it cools, and the vapor forms tiny droplets through condensation. These droplets gather into clouds. When the droplets become heavy enough, they fall as precipitation, such as rain, snow or hail. Some of the water flows over the ground as runoff and returns to rivers and seas. The rest soaks into the soil in a process called infiltration. Water that collects in underground layers of rock is stored in an aquifer.`,
  `Human memory is often described in three stages. Sensory memory holds impressions for a very short time. Short-term memory keeps a small amount of information active, usually for less than a minute without rehearsal. Long-term memory can store information for years. Moving information into long-term memory is called encoding, and getting it back is called retrieval. Practising retrieval, for example by answering questions from memory, tends to strengthen learning more than reading the same page again. Spreading study sessions over several days is called spaced practice. Cramming can help on a test the next day, but the material is usually forgotten faster. Interference happens when similar information makes something harder to recall.`,
]

/** Splits text on paragraph or sentence ends, keeping each part within what a small model handles. */
export function splitText(text: string, maxChars = 2800): string[] {
  const parts: string[] = []
  let rest = text.trim()
  while (rest.length > maxChars) {
    const window = rest.slice(0, maxChars)
    const cut = Math.max(window.lastIndexOf('\n'), window.lastIndexOf('. ') + 1)
    const at = cut > maxChars / 2 ? cut : maxChars
    parts.push(rest.slice(0, at).trim())
    rest = rest.slice(at).trim()
  }
  if (rest) parts.push(rest)
  return parts
}
