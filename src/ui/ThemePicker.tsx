import { setTheme, themes, useTheme, type Theme } from '../app/theme'
import clay from './art/theme-clay.webp'
import handmade from './art/theme-handmade.webp'
import otter from './otter/theme.webp'

const previews: Record<Theme, string> = { clay, handmade, otter }

export function ThemePicker() {
  const theme = useTheme()
  return (
    <div className="themes" role="radiogroup" aria-label="Theme">
      {(Object.keys(themes) as Theme[]).map((t) => (
        <label key={t}>
          <input type="radio" name="theme" checked={theme === t} onChange={() => setTheme(t)} />
          <img src={previews[t]} alt="" width="590" height="410" />
          {themes[t]}
        </label>
      ))}
    </div>
  )
}
