import { page } from "@/lib/studio"
import { Link } from "@tanstack/react-router"
import { ArrowRight, Bell } from "lucide-react"
import { profile } from "#content"
import type { Document } from "@/lib/content/types"
import { requireDocument } from "@/lib/content/catalog"
import { Garden } from "@/components/garden/garden"
import { PillLink } from "@/components/studio/pill"
import { isNewYear, useGarden } from "@/lib/garden"

export function HomeView({
  document,
}: {
  document: Extract<Document, { kind: "home" }>
}) {
  const { home } = document
  const work = [home.work.lead, ...home.work.more].map((reference) => ({
    entry: requireDocument(reference.page),
    note: reference.note,
  }))
  const writing = home.writing.map((reference) => ({
    entry: requireDocument(reference.page),
    note: reference.note,
  }))

  return (
    <div className="flex flex-col">
      {/* Hero: a name, one line, and the garden. */}
      <section
        aria-labelledby="home-title"
        data-sky-scope=""
        className="relative isolate flex min-h-[46rem] flex-col text-ink sm:h-[min(100svh,64rem)]"
      >
        <div
          style={{ viewTransitionName: "words-home" }}
          className="hero-words pointer-events-none relative z-raised frame flex flex-col items-center gap-5 pt-32 text-center sm:pt-36"
        >
          <h1 id="home-title" className="type-display">
            {home.hero.title}
          </h1>
          <p className="max-w-[34rem] type-lede text-[1.15rem] text-ink-soft">
            {home.hero.summary}
          </p>
          <NewYearBell />
        </div>
        <Garden
          scene={{ name: "island" }}
          className="absolute inset-0 z-base"
        />
      </section>

      <div className="frame-read flex flex-col gap-24 pt-10 pb-32 sm:gap-32">
        <Quiet
          id="work-heading"
          title="Work"
          more={{ to: "/projects/", label: "All work" }}
        >
          {work.map(({ entry, note }) => (
            <Row
              key={entry.path}
              to={entry.path}
              title={entry.title}
              note={note}
            />
          ))}
        </Quiet>

        <Quiet
          id="writing-heading"
          title="Writing"
          more={{ to: "/blog/", label: "Everything" }}
        >
          {writing.map(({ entry, note }) => (
            <Row
              key={entry.path}
              to={entry.path}
              title={entry.title}
              note={note}
            />
          ))}
        </Quiet>

        <p className="text-[1.15rem] leading-relaxed text-ink-soft">
          I take on a little outside work: architecture and AI reviews, and
          hands-on builds. Write to{" "}
          <a
            href={`mailto:${profile.email}`}
            className="text-ink underline decoration-line underline-offset-4 hover:decoration-ink"
          >
            {profile.email}
          </a>
          .
        </p>
      </div>
    </div>
  )
}

function Quiet({
  id,
  title,
  more,
  children,
}: {
  id: string
  title: string
  more: { to: string; label: string }
  children: React.ReactNode
}) {
  return (
    <section aria-labelledby={id} className="flex flex-col gap-6">
      <div className="flex items-baseline justify-between gap-6">
        <h2 id={id} className="type-label text-ink-faint">
          {title}
        </h2>
        <Link
          to={page(more.to)}
          className="type-label text-ink-faint underline-offset-4 hover:text-ink hover:underline"
        >
          {more.label}
        </Link>
      </div>
      <ul className="flex flex-col">{children}</ul>
    </section>
  )
}

function Row({ to, title, note }: { to: string; title: string; note: string }) {
  return (
    <li className="border-t border-line transition-colors duration-300 last:border-b hover:border-line-strong">
      <Link
        to={page(to)}
        className="group flex min-h-11 flex-col gap-1 py-5 sm:flex-row sm:items-baseline sm:justify-between sm:gap-10"
      >
        <span className="flex items-baseline gap-2 type-h3">
          <span className="transition-transform duration-500 ease-settle group-hover:translate-x-1 group-focus-visible:translate-x-1">
            {title}
          </span>
          <ArrowRight
            aria-hidden="true"
            className="size-4 shrink-0 -translate-x-2 self-center text-ink-faint opacity-0 transition duration-500 ease-settle group-hover:translate-x-1 group-hover:opacity-100 group-focus-visible:translate-x-1 group-focus-visible:opacity-100"
          />
        </span>
        <span className="text-[0.95rem] text-ink-soft sm:max-w-[22rem] sm:text-right">
          {note}
        </span>
      </Link>
    </li>
  )
}

/** Up from the evening of New Year's Eve until New Year's Day is over. */
function NewYearBell() {
  const on = useGarden(() => (isNewYear(new Date()) ? 1 : 0), 0)
  if (!on) return null
  return (
    <PillLink
      to="/garden/"
      search={{ at: "bell" }}
      variant="paper"
      className="pointer-events-auto"
    >
      <Bell aria-hidden="true" />
      Ring in the new year
    </PillLink>
  )
}
