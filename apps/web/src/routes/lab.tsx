import { createFileRoute } from '@tanstack/react-router'
import { Home, Presentation, Search3 } from 'reicon-react'
import { Button } from '@/components/ui/button'
import { useLabStore } from '@/state/lab-store'

export const Route = createFileRoute('/lab')({
  head: () => ({ meta: [{ title: 'Kofa Deck · Engine lab' }] }),
  component: LabHome,
})

function LabHome() {
  const section = useLabStore((state) => state.section)
  const setSection = useLabStore((state) => state.setSection)

  return (
    <main className="min-h-screen bg-[var(--background)] text-[var(--foreground)]">
      <header className="flex h-14 items-center border-b border-[var(--border)] bg-[var(--surface)] px-6">
        <div className="flex items-center gap-2.5 text-sm tracking-tight">
          <span className="grid size-7 place-items-center rounded-lg bg-[var(--foreground)] text-[var(--background)]">
            <Presentation size={16} weight="Filled" />
          </span>
          <span>
            Kofa <b className="font-semibold">Deck</b>
          </span>
        </div>
        <div className="ml-8 text-xs text-[var(--foreground-muted)]">
          Creative Engine Lab <span className="px-2 text-[#c3bfb6]">/</span> Foundations
        </div>
        <span className="ml-auto flex items-center gap-2 text-[11px] text-[var(--foreground-muted)]">
          <i className="size-1.5 rounded-full bg-[#779574]" />
          Local experiment
        </span>
      </header>

      <div className="mx-auto grid min-h-[calc(100vh-3.5rem)] max-w-[1440px] grid-cols-[190px_minmax(0,1fr)]">
        <nav
          aria-label="Lab navigation"
          className="border-r border-[var(--border)] px-4 py-8"
        >
          <p className="mb-4 px-2 font-mono text-[9px] tracking-[.14em] text-[var(--foreground-faint)]">
            WORKSPACE
          </p>
          <button
            onClick={() => setSection('experiments')}
            className={`flex h-9 w-full items-center gap-2.5 rounded-md px-2.5 text-left text-xs ${section === 'experiments' ? 'bg-[#ece9e2] text-[#864a36]' : 'text-[var(--foreground-muted)] hover:bg-[var(--surface-muted)]'}`}
          >
            <Home size={15} weight={section === 'experiments' ? 'Filled' : 'Outline'} />{' '}
            Experiments
          </button>
          <button
            onClick={() => setSection('plan')}
            className={`mt-1 flex h-9 w-full items-center gap-2.5 rounded-md px-2.5 text-left text-xs ${section === 'plan' ? 'bg-[#ece9e2] text-[#864a36]' : 'text-[var(--foreground-muted)] hover:bg-[var(--surface-muted)]'}`}
          >
            <Search3 size={15} weight={section === 'plan' ? 'Filled' : 'Outline'} /> Way
            forward
          </button>
          <div className="mt-10 border-t border-[var(--border)] pt-4 text-[10px] leading-5 text-[var(--foreground-faint)]">
            A browser lab for building a creative instrument, one engine question at a
            time.
          </div>
        </nav>

        <section className="px-7 py-10 md:px-12 lg:px-16">
          <p className="mb-2 font-mono text-[9px] tracking-[.14em] text-[var(--foreground-faint)]">
            MILESTONE ZERO <span className="px-1 text-[#bc856c]">·</span> FOUNDATIONS
          </p>
          <h1 className="font-editorial text-4xl font-normal tracking-tight">
            {section === 'experiments'
              ? 'Creative Engine Lab'
              : 'A careful way forward'}
          </h1>
          <p className="mt-2 max-w-xl text-sm leading-6 text-[var(--foreground-muted)]">
            {section === 'experiments'
              ? 'Small, focused studies to test rendering, typography, geometry and motion before committing to the production engine.'
              : 'Start with the engine questions that shape every later tool. Keep the document portable and the editing experience local-first.'}
          </p>

          <Button asChild className="mt-5">
            <a href="/">Open your decks</a>
          </Button>

          {section === 'experiments' ? <ExperimentCard /> : <Plan />}
        </section>
      </div>
    </main>
  )
}

function ExperimentCard() {
  return (
    <article className="mt-10 max-w-3xl overflow-hidden rounded-lg border border-[var(--border)] bg-[var(--surface)]">
      <div className="flex items-center gap-4 border-b border-[var(--border)] px-5 py-4">
        <span className="rounded bg-[#f1e7e0] px-2 py-1 font-mono text-[10px] text-[#a05e45]">
          01
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="text-sm font-semibold">Renderer study</h2>
          <p className="mt-1 text-[11px] text-[var(--foreground-muted)]">
            One scene, two rendering approaches
          </p>
        </div>
        <span className="rounded border border-[#dce5d8] bg-[#f0f4ee] px-2 py-1 font-mono text-[9px] text-[#6d8667]">
          READY
        </span>
      </div>
      <div className="grid gap-0 sm:grid-cols-[1.15fr_.85fr]">
        <div className="min-h-40 bg-[#eeede8] p-5">
          <div className="relative grid h-full min-h-32 place-items-center overflow-hidden rounded border border-[#dfddd5] bg-[#e9dfcd]">
            <div className="absolute inset-y-0 right-0 w-[44%] bg-[#d5a17f]" />
            <div className="relative z-10 -ml-6">
              <p className="font-mono text-[8px] tracking-[.18em] text-[#945b40]">
                SCENE FIXTURE · 16:9
              </p>
              <p className="font-editorial mt-2 text-3xl leading-[.92] tracking-tight">
                Make ideas
                <br />
                visible.
              </p>
            </div>
            <span className="absolute right-[18%] top-[25%] size-9 rounded-full bg-[#c77d5c] mix-blend-multiply" />
          </div>
        </div>
        <div className="flex flex-col justify-between p-5">
          <div>
            <p className="font-mono text-[9px] tracking-[.13em] text-[var(--foreground-faint)]">
              POC-01 · RENDERER
            </p>
            <p className="mt-3 text-xs leading-5 text-[var(--foreground-muted)]">
              Compare geometry, text fidelity, selection and pointer transforms using
              the same scene data.
            </p>
          </div>
          <Button asChild className="mt-5 w-fit">
            <a href="/renderer-lab">
              Open renderer study <span aria-hidden="true">↗</span>
            </a>
          </Button>
        </div>
      </div>
    </article>
  )
}

function Plan() {
  const phases = [
    ['01', 'Renderer', 'Compare DOM and SVG on the same document fixture.'],
    [
      '02',
      'Document + geometry',
      'Set coordinate rules, transforms and a versioned scene shape.',
    ],
    [
      '03',
      'Typography',
      'Measure wrapping and rendering consistency between edit and playback.',
    ],
    [
      '04',
      'Motion',
      'Build a serializable timeline that can seek to a deterministic time.',
    ],
    [
      '05',
      'Local persistence',
      'Validate offline edits and recovery before adding cloud sync.',
    ],
  ]
  return (
    <ol className="mt-10 max-w-3xl divide-y divide-[var(--border)] border-y border-[var(--border)] bg-[var(--surface)]">
      {phases.map(([number, title, description]) => (
        <li
          key={number}
          className="grid grid-cols-[35px_150px_minmax(0,1fr)] items-center gap-3 px-4 py-4"
        >
          <span className="font-mono text-[10px] text-[#a05e45]">{number}</span>
          <strong className="text-xs font-medium">{title}</strong>
          <p className="text-xs leading-5 text-[var(--foreground-muted)]">
            {description}
          </p>
        </li>
      ))}
    </ol>
  )
}
