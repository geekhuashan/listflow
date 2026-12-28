// A page's header on a phone (OpenSpec change phone-lists, design D3): the bar with
// the menu button, the page's own controls and its menu, then the title large with
// its lead line. It is fed the props a page gives its header on the desktop
// (PageHeaderDrawContext), so the title, the lead line, the actions and the menus
// are built once. The bar takes the title when the large one has scrolled away. A
// page places its header inside its own 16 px gutter, so the bar bleeds to the edges
// and the title starts 4 px inside the gutter, at the same place on every screen.
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { t } from '../../lib/i18n'
import { Icon, IconButton, PageActions, type PageHeaderProps } from '../../ui'
import { useOwnBar } from '../chrome'
import { navigate, routePath, useRoute } from '../../app/router'
import { openMobileDisplaySheet } from '../../lib/phoneLayout'
import { PhoneHeader } from './PhoneHeader'

/** What scrolls `el`: the nearest ancestor that scrolls, or null for the window. */
export function scrollParent(el: HTMLElement): HTMLElement | null {
  for (let p = el.parentElement; p; p = p.parentElement) {
    const o = getComputedStyle(p).overflowY
    if (o === 'auto' || o === 'scroll') return p
  }
  return null
}

export function PhonePageHeader({ title, kind, meta, phoneMeta, subtitle, leading, icon, actions, barActions = false, overflow, menu, help, briefing, children, breadcrumb, back, titleInBody = false, onMenu: _onMenu }: PageHeaderProps & {
  /** Opens the drawer (unused in Todoist phone layout where Browse owns navigation). */
  onMenu: () => void
}) {
  // The screen does not scroll itself: it sits in whatever scrolls it (the shell's content, a pane).
  // The screen draws its own bar: the shell leaves its phone bar out.
  useOwnBar()
  const head = useRef<HTMLDivElement>(null)
  const [titled, setTitled] = useState(false)
  useEffect(() => {
    const el = head.current
    if (!el || typeof IntersectionObserver === 'undefined') return
    const io = new IntersectionObserver(([e]) => setTitled(!e.isIntersecting), { root: scrollParent(el), rootMargin: '-48px 0px 0px 0px' })
    io.observe(el)
    return () => io.disconnect()
  }, [])
  // A bare count ("7", "2/6") under a large title says nothing a phone needs: the list shows it (header-diet).
  const given: ReactNode = phoneMeta ?? meta ?? subtitle
  const lead: ReactNode = (typeof given === 'number' || (typeof given === 'string' && /^[\d\s/]+$/.test(given))) ? null : given
  const route = useRoute()
  const view = route.view
  const day = view === 'today' || view === 'upcoming'
  const showDisplay = ['inbox', 'today', 'upcoming', 'project', 'label'].includes(view)
  const rootTab = view === 'inbox' || view === 'today' || view === 'upcoming' || view === 'projects'
  // The board's column scrolls inside the page. Keep the project and its actions
  // on a single line, with the same rename, share and menu controls as the list.
  if (view === 'today' || view === 'inbox' || view === 'upcoming') return (
    <>
      <PhoneHeader bleed leadWide
        lead={<div className="min-w-0 ps-1.5" data-phone-head data-list-heading>
          <h1 className="truncate text-lg font-semibold text-strong" data-page-title>{title}</h1>
          {lead && <div className="truncate text-meta text-muted" data-page-meta data-phone-summary>{lead}</div>}
        </div>}
        trailing={<>
          {barActions && actions}
          <IconButton icon={kind === 'board' ? 'board-box' : 'list-box'} label={t('Display options')} onClick={() => openMobileDisplaySheet(routePath(route))} data-phone-display-button />
          <PageActions overflow={overflow} menu={menu} help={help} helpInMenu />
        </>} />
      {briefing && <div data-page-briefing>{briefing}</div>}
      {actions && !barActions && <div className="flex flex-wrap" data-page-actions>{actions}</div>}
      {children && <div data-page-secondary>{children}</div>}
    </>
  )
  if (kind === 'board') return (
    <PhoneHeader bleed leadWide
      lead={<>
        <IconButton icon="arrow-left" label={t('Browse')} onClick={() => navigate({ view: 'projects' })} className="touch-target" data-page-back />
        <h1 className="flex min-w-0 flex-1 items-center text-lg font-semibold text-strong" data-page-title>{title}</h1>
      </>}
      trailing={<>
        {actions}
        <IconButton icon="board-box" label={t('Display options')} onClick={() => openMobileDisplaySheet(routePath(route))} data-phone-display-button />
        <PageActions overflow={overflow} menu={menu} help={help} helpInMenu />
      </>} />
  )
  return (
    <>
      <PhoneHeader bleed title={typeof title === 'string' ? title : undefined} shown={titled}
        lead={back
          ? <a href={back.href ?? '#'} aria-label={back.label} data-page-back className="flex h-11 w-11 shrink-0 items-center justify-center rounded-control text-default focus-visible:outline-2 focus-visible:outline-focus"
              onClick={(e) => { e.preventDefault(); back.onClick() }}><Icon name="arrow-left" size={24} /></a>
          : rootTab
            ? null
            : <div className="flex min-w-0 items-center">
                <IconButton icon="arrow-left" label={t('Browse')} onClick={() => navigate({ view: 'projects' })} className="touch-target" data-page-back />
                {breadcrumb && <div role="group" className="todoist-phone-project-breadcrumb" data-phone-project-breadcrumb aria-label={t('Project path')}>{breadcrumb}</div>}
              </div>}
        trailing={<>
          {showDisplay && (
            <button
              type="button"
              onClick={() => openMobileDisplaySheet(routePath(route))}
              aria-label={t('Display options')}
              data-phone-display-button
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-control text-muted transition-colors hover:bg-hover hover:text-strong focus-visible:outline-2 focus-visible:outline-focus"
            >
              <svg width="24" height="24" viewBox="0 0 22 22" fill="none">
                <rect x="2.6" y="3.6" width="15.2" height="15.2" rx="4.2" stroke="currentColor" strokeWidth="1.75" />
                <path d="M6.4 10.2h7.6M6.4 13.8h5.1" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" />
                <circle cx="17.5" cy="4.1" r="2.75" fill="currentColor" />
              </svg>
            </button>
          )}
          <PageActions actions={barActions ? actions : undefined} overflow={overflow} menu={menu} help={help} helpInMenu />
        </>} />
      <div className={titleInBody ? 'sr-only' : `px-0 ${day ? 'pb-1 pt-4' : 'pb-4 pt-4'}`} data-phone-head data-day-head={day || undefined}>
        <div ref={head} className="flex min-w-0 items-center gap-2">
          {leading}
          {icon && <span className="flex h-5 w-5 shrink-0 items-center justify-center text-accent" aria-hidden="true" data-page-header-icon><Icon name={icon} size="md" /></span>}
          {typeof title === 'string'
            ? <h1 tabIndex={-1} className="min-w-0 break-words hyphens-auto text-display text-strong outline-none" data-page-title>{title}</h1>
            : <h1 tabIndex={-1} className="flex min-w-0 items-center break-words hyphens-auto text-display text-strong outline-none" data-page-title>{title}</h1>}
        </div>
        {lead && <div className="mt-0.5 text-prose text-muted" data-page-meta data-phone-summary>{lead}</div>}
        {briefing && !day && <div className="mt-2 text-prose text-muted" data-page-briefing>{briefing}</div>}
        {/* Actions a page did not fit for the bar's two slots stay in the page as a wrapping row, so nothing is pushed sideways. */}
        {actions && !barActions && <div className="mt-2 flex flex-wrap items-center gap-1" data-page-actions>{actions}</div>}
        {children && <div className="mt-2 flex flex-wrap items-center gap-2" data-page-secondary>{children}</div>}
      </div>
    </>
  )
}
