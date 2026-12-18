import { Button } from '@/components/ui/button'
import { MoreDetails, PanelSection } from './panel-parts'
import { panelStyles } from './panel-styles'

type AgentPanelProps = {
  /** The browser offers WebMCP, so Kofa can register tools here. */
  supported: boolean
  enabled: boolean
  registered: boolean
  hasErrors: boolean
  onEnabledChange: (enabled: boolean) => void
}

function statusText({ supported, enabled, registered }: AgentPanelProps): string {
  if (!supported)
    return 'This browser can’t connect an AI agent to Kofa yet. Follow the steps below to use ChatGPT.'
  if (!enabled) return 'Access is off. AI agents can’t use Kofa’s editing tools.'
  if (!registered) return 'Turning on access…'
  return 'Access is on. Ask your agent to read or edit this presentation.'
}

/** Opt-in access for browser agents, with setup steps for people new to them. */
export function AgentPanel(props: AgentPanelProps) {
  const { supported, enabled, hasErrors, onEnabledChange } = props
  return (
    <div className={panelStyles.body}>
      <PanelSection
        title="Work with an AI agent"
        help={
          <>
            <p>Let an AI agent edit this presentation with you.</p>
            <p>
              Access stays on in this tab, even after a refresh, until you pause it or
              close the tab. This feature is experimental.
            </p>
          </>
        }
      >
        <div
          className="rounded-lg border border-border bg-background px-3 py-2.5 text-xs leading-relaxed text-foreground-muted"
          role="status"
          aria-live="polite"
        >
          {statusText(props)}
        </div>
        {hasErrors && (
          <p className="text-xs text-destructive" role="alert">
            Some editing tools couldn’t be turned on. Reload the page and try again.
          </p>
        )}
        <Button
          type="button"
          variant={enabled ? 'outline' : 'default'}
          className="w-full"
          disabled={!supported && !enabled}
          onClick={() => onEnabledChange(!enabled)}
        >
          {enabled ? 'Pause access' : 'Allow AI agent'}
        </Button>
      </PanelSection>

      <PanelSection title="Use with ChatGPT">
        <ol className="list-decimal space-y-1.5 pl-4 text-xs leading-relaxed text-foreground-muted">
          <li>Open Kofa in the ChatGPT desktop app’s built-in browser.</li>
          <li>Open or create a presentation there.</li>
          <li>Return to this panel and choose Allow AI agent.</li>
          <li>Ask ChatGPT for a change, such as “Add a title to this slide.”</li>
        </ol>
        <MoreDetails label="Can’t find your presentation or tools?">
          <p>
            Presentations stay in the browser where you made them, so ones from this
            browser won’t appear in ChatGPT’s.
          </p>
          <p>
            If ChatGPT can’t find Kofa’s tools, check that site tools are on in its
            browser settings.
          </p>
        </MoreDetails>
      </PanelSection>

      <PanelSection title="What an agent can do">
        <ul className="list-disc space-y-1 pl-4 text-xs leading-relaxed text-foreground-muted">
          <li>Read the presentation outline and the current slide’s text.</li>
          <li>Add text, shapes and sticky notes.</li>
          <li>Replace text, and move or resize elements.</li>
          <li>Switch slides and set slide transitions.</li>
        </ul>
        <p className={panelStyles.helper}>
          Slide content the agent reads may be sent to its provider. You can undo any
          edit it makes.
        </p>
      </PanelSection>
    </div>
  )
}
