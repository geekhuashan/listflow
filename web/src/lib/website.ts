// The project's pages, which the app links to (Help, About, Browse themes). A link is
// opened by the user; the app never requests these addresses itself.

export const WEBSITE_URL = 'https://github.com/geekhuashan/listflow'
export const DOCS_URL = 'https://github.com/geekhuashan/listflow/blob/main/docs'

/** A documentation page (`caldav`, `self-hosting/docker`), at a section when given. */
export const docUrl = (page: string, anchor?: string) => `${DOCS_URL}/${page}.md${anchor ? `#${anchor}` : ''}`

/** The themes and where they come from. This project has no website with a theme library, so nothing about this instance goes along. */
export const THEMES_URL = docUrl('themes')
