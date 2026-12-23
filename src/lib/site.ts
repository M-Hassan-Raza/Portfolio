export const site = {
  url: "https://mhassan.dev",
  description:
    "Muhammad Hassan Raza runs product and engineering at Entropy & Co., builds backend and AI systems that hold up in production, and gets patches merged into open-source tools like kitty, calibre and libtorrent.",
  language: "en-US",
  umami: {
    scriptUrl: "https://cloud.umami.is/script.js",
    websiteId: "30c7d9d6-abac-4c52-b85a-c0234f863d22",
  },
  giscus: {
    repo: "M-Hassan-Raza/Portfolio",
    repoId: "R_kgDON3Oajw",
    category: "General",
    categoryId: "DIC_kwDON3Oaj84Cm3y9",
  },
} as const
/**
 * The picture a page shows when its link is shared, drawn at build time by
 * scripts/social-cards.tsx. Tags and categories share the home page's.
 */
export function socialImage(path: string) {
  const own = !/^\/(?:tags|categories)\//.test(path)
  return `${site.url}${own ? path : "/"}card.jpg`
}
export const mainNavigation = [
  { label: "Work", path: "/projects/" },
  { label: "Writing", path: "/blog/" },
  { label: "Open source", path: "/open-source/" },
  { label: "About", path: "/about/" },
  { label: "Contact", path: "/contact/" },
]
export const footerNavigation = [
  ...mainNavigation.slice(0, 3),
  { label: "Books", path: "/books/" },
  { label: "Garden", path: "/garden/" },
  { label: "Teaching", path: "/teaching/" },
  { label: "Resume", path: "/resume/" },
  { label: "Search", path: "/search/" },
  { label: "Archive", path: "/archives/" },
  { label: "Privacy", path: "/privacy-policy/" },
  { label: "DMCA", path: "/dmca/" },
]

/** The sections in the order the header lists them, home first. */
const path = [
  "/",
  "/projects/",
  "/blog/",
  "/open-source/",
  "/books/",
  "/about/",
  "/contact/",
  "/garden/",
]
/** How far along a page is: its section, then whether it is inside one. */
function placeOf(pathname: string) {
  const index = Math.max(
    0,
    path.findIndex((s) => s !== "/" && pathname.startsWith(s))
  )
  return index + (pathname === path[index] ? 0 : 0.5)
}
/** Which way a visitor walks from one page to another, or null for neither. */
export function walkBetween(from: string, to: string) {
  const way = placeOf(to) - placeOf(from)
  return way === 0 ? null : way > 0 ? "forward" : "back"
}
