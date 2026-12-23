import { page } from "@/lib/studio"
import { ArrowRight, Download } from "lucide-react"
import { profile } from "#content"
import type { Document } from "@/lib/content/types"
import { ContentBody } from "@/components/content/body"
import { Garden } from "@/components/garden/garden"
import { Settle } from "@/components/studio/motion"
import { PillAnchor, PillLink } from "@/components/studio/pill"
import { SectionHeading } from "@/components/studio/section-heading"
import { GardenMotif } from "@/components/studio/garden-motif"
import type { MotifName } from "@/components/studio/garden-motif"
import { StonePath } from "@/components/studio/stone-path"

const resumePdf = "/assets/muhammad-hassan-raza-resume.pdf"

const values: { title: string; motif: MotifName; body: string }[] = [
  {
    title: "The plumbing",
    motif: "spout",
    body: "The stock count that has to stay right when two cashiers sell the last item at once, and the tenant boundary nobody should be able to cross.",
  },
  {
    title: "Edge cases",
    motif: "gravel",
    body: "Client work for retail shops turned into Polaris and taught me that the edge cases are the product.",
  },
  {
    title: "Breaking things on purpose",
    motif: "kintsugi",
    body: "The fastest way to understand a system is to break it and then explain why it broke.",
  },
  {
    title: "How I teach",
    motif: "lantern",
    body: "Start from a system that can break, and talk through the tradeoffs, because the textbook answer is usually one of several.",
  },
]

export function AboutView({
  document,
}: {
  document: Extract<Document, { kind: "about" }>
}) {
  return (
    <div data-block="wisteria" className="flex flex-col gap-20 pb-24 sm:gap-28">
      <header className="surface-block surface-fade">
        <div className="frame flex flex-col pt-32 pb-2 sm:pt-40">
          <div
            style={{ viewTransitionName: "words-wisteria" }}
            className="hero-words flex flex-col gap-6"
          >
            <h1 className="sr-only">{document.title}</h1>
            <p className="type-display-xl text-block-deep">Hi, I’m Hassan.</p>
            <p className="max-w-2xl type-lede">
              {profile.now.role} at {profile.now.org}, based in{" "}
              {profile.location.split(",")[0]}. {profile.now.scope}
            </p>
            <div className="flex flex-wrap gap-3 pt-2">
              <PillAnchor href={resumePdf} size="lg">
                <Download aria-hidden="true" />
                Download resume
              </PillAnchor>
              <PillLink to={page("/contact/")} size="lg" variant="paper">
                How I work
              </PillLink>
            </div>
          </div>
        </div>
        <Garden
          scene={{ name: "grove" }}
          className="garden-band h-[clamp(17rem,40vw,34rem)]"
        />
      </header>

      <section aria-label="A note" className="frame">
        <div className="mx-auto flex max-w-read flex-col gap-6">
          <ContentBody path={document.path} />
        </div>
      </section>

      <section aria-labelledby="road" className="frame flex flex-col gap-12">
        <SectionHeading
          id="road"
          title="The road so far"
          aside="Where the hours went."
        />
        <StonePath entries={profile.experience} />
        <p className="max-w-read text-[1.15rem] text-ink-soft">
          {profile.early_roles}
        </p>
      </section>

      <section
        data-block="wisteria"
        aria-labelledby="record"
        className="surface-block"
      >
        <div className="frame grid gap-10 py-16 sm:py-20 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)]">
          <div className="flex flex-col gap-3">
            <h2 id="record" className="type-display text-block-deep">
              For the record
            </h2>
            <p className="type-lede">
              Recognition for Entropy & Co., the company. The credit is shared
              with the whole team.
            </p>
          </div>
          <ul className="flex flex-col border-t border-line">
            {profile.recognition.map((item) => (
              <li
                key={item}
                className="border-b border-line py-4 type-h3 text-[clamp(1.35rem,1.2vw+1rem,1.9rem)]"
              >
                {item}
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section aria-labelledby="values" className="frame flex flex-col gap-12">
        <SectionHeading id="values" title="Things I care about" />
        <ul className="grid gap-x-8 gap-y-14 sm:grid-cols-2 lg:grid-cols-4">
          {values.map((value, index) => (
            <Settle
              as="li"
              key={value.title}
              index={index}
              className="group flex flex-col gap-4"
            >
              <GardenMotif name={value.motif} />
              <div className="flex flex-col gap-2 border-t border-line pt-5">
                <h3 className="type-h3">{value.title}</h3>
                <p className="text-[1.02rem] leading-relaxed text-ink-soft">
                  {value.body}
                </p>
              </div>
            </Settle>
          ))}
        </ul>
      </section>

      <section className="frame grid gap-x-16 gap-y-20 lg:grid-cols-2">
        <div className="flex flex-col gap-6">
          <h2 id="teaching" className="type-h2">
            Teaching
          </h2>
          <ol className="flex flex-col border-t border-line">
            {profile.teaching.map((entry) => (
              <li
                key={entry.title}
                className="flex flex-col gap-1 border-b border-line py-5"
              >
                <p className="text-ink-soft tabular">
                  {entry.start} to {entry.end}
                </p>
                <p className="font-bold">
                  {entry.title}, {entry.org}
                </p>
                <p className="text-ink-soft">{entry.summary}</p>
              </li>
            ))}
          </ol>
          <PillLink
            to={page("/teaching/")}
            variant="paper"
            size="sm"
            className="self-start"
          >
            More on teaching
            <ArrowRight aria-hidden="true" />
          </PillLink>
        </div>
        <div className="flex flex-col gap-6">
          <h2 id="education" className="type-h2">
            Education
          </h2>
          <ul className="flex flex-col border-t border-line">
            {profile.education.map((entry) => (
              <li
                key={entry.degree}
                className="flex flex-col gap-1 border-b border-line py-5"
              >
                <p className="text-ink-soft tabular">{entry.dates}</p>
                <p className="font-bold">
                  {entry.degree}, {entry.school}
                </p>
                {entry.note && <p className="text-ink-soft">{entry.note}</p>}
              </li>
            ))}
          </ul>
          <PillLink
            to={page("/resume/")}
            variant="paper"
            size="sm"
            className="self-start"
          >
            The full resume
            <ArrowRight aria-hidden="true" />
          </PillLink>
        </div>
      </section>
    </div>
  )
}
