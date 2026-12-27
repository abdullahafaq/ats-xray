import { LayoutGrid } from 'lucide-react'
import { useSiteMenu } from '../hooks/useSiteMenu'
import { IconButton } from './Button'

/** Opens the menu of the site around this app, if it has one. */
export function SiteMenuButton() {
  const keys = useSiteMenu()
  if (!keys) return null
  return (
    <IconButton label="Menu: actions and other tools" title={`Menu (${keys})`} onClick={() => window.dispatchEvent(new Event('tools:menu'))}>
      <LayoutGrid className="size-[18px]" aria-hidden />
    </IconButton>
  )
}
