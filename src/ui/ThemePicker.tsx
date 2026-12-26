import { mode, type Mode } from '../app/prefs'
import { setMode, setTheme, themes, useTheme, type Theme } from '../app/theme'
import handmade from './art/theme-handmade.webp'
import otter from './otter/theme.webp'

const previews: Record<Theme, string> = { otter, handmade }

const modes: Record<Mode, string> = { light: 'Light', dark: 'Dark', auto: 'Same as device' }

export function ThemePicker() {
  const lit = mode.use()
  const theme = useTheme()
  return (
    <>
    <div className="themes" role="radiogroup" aria-label="Theme">
      {(Object.keys(themes) as Theme[]).map((t) => (
        <label key={t}>
          <input type="radio" name="theme" checked={theme === t} onChange={() => setTheme(t)} />
          <img src={previews[t]} alt="" width="590" height="410" />
          {themes[t]}
        </label>
      ))}
    </div>
    <div className="seg modes" role="group" aria-label="Light or dark">
      {(Object.keys(modes) as Mode[]).map((m) => (
        <button key={m} type="button" aria-pressed={lit === m} onClick={() => setMode(m)}>
          {modes[m]}
        </button>
      ))}
    </div>
    </>
  )
}
