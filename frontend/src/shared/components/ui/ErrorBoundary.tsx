import { Component, useState, type ErrorInfo, type ReactNode } from 'react';
import { exportAutosave } from '@/shared/utils/downloadSave';

/**
 * How much the player sees when something breaks: the whole screen, a card where the broken part was,
 * a small notice at the bottom (for pop-ups), or nothing (for sound and decoration).
 */
type Kind = 'screen' | 'panel' | 'popup' | 'silent';

/** What to send with a bug report: the error and where it happened, without anything about the player. */
export function crashDetails(error: Error, componentStack = '', path = ''): string {
  const lines = (s: string, n: number) => s.trim().split('\n').slice(0, n).map((l) => l.trim()).join('\n');
  return [`Palasyo error${path ? ` on ${path}` : ''}`, `${error.name}: ${error.message}`, lines(error.stack ?? '', 8), componentStack && `Components:\n${lines(componentStack, 8)}`].filter(Boolean).join('\n\n');
}

/** Tells the player what happened, that the game is saved, and what to do next. Uses no game state, which may be the cause. */
export function CrashNotice({ kind, details, onRetry, onDismiss }: { kind: Exclude<Kind, 'silent'>; details: string; onRetry?: () => void; onDismiss?: () => void }) {
  const [note, setNote] = useState('');
  const small = kind === 'popup';
  const save = () => {
    try {
      setNote(exportAutosave() ? 'Your save was downloaded.' : 'No saved game was found in this browser.');
    } catch {
      setNote('The save could not be downloaded.');
    }
  };
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(details);
      setNote('The details were copied.');
    } catch {
      setNote('Copying is blocked here. Open the details below and copy them yourself.');
    }
  };
  return (
    <div className={`crash crash--${kind}`} role="alert">
      {kind === 'screen' && <p className="kicker kicker--gold">Paumanhin · Something went wrong</p>}
      {kind === 'screen' ? <h1>The game hit a problem.</h1> : <b>{small ? 'A pop-up could not be shown.' : 'This part of the game could not be shown.'}</b>}
      <p>Your progress is saved in this browser up to your last decision. {kind === 'screen' ? 'Reloading usually fixes this.' : 'The rest of the game still works.'}</p>
      <div className="row">
        <button className="btn btn--primary btn--small" onClick={() => window.location.reload()}>Reload</button>
        {onRetry && <button className="btn btn--ghost btn--small btn--light" onClick={onRetry}>Try again</button>}
        <button className="btn btn--ghost btn--small btn--light" onClick={save}>Export save</button>
        <button className="btn btn--ghost btn--small btn--light" onClick={copy}>Copy error details</button>
        {kind === 'screen' && <a className="btn btn--ghost btn--small btn--light" href="/">Main menu</a>}
        {onDismiss && <button className="btn btn--ghost btn--small btn--light" onClick={onDismiss}>Close</button>}
      </div>
      <p className="crash__note" role="status">{note}</p>
      <details>
        <summary>Error details</summary>
        <pre>{details}</pre>
      </details>
    </div>
  );
}

interface Props {
  kind?: Kind;
  /** When this value changes (another page or matter), the part is drawn again. */
  resetKey?: string | number | null;
  /** Runs when the player closes a pop-up notice, for pop-ups that others wait for. */
  onDismiss?: () => void;
  children: ReactNode;
}
interface State { error: Error | null; stack: string; dismissed: boolean }

const CLEAR: State = { error: null, stack: '', dismissed: false };

/** Catches errors while drawing its children, so one broken part does not take down the rest of the game. */
export class ErrorBoundary extends Component<Props, State> {
  state: State = CLEAR;

  static getDerivedStateFromError(error: unknown): Partial<State> {
    return { error: error instanceof Error ? error : new Error(String(error)) };
  }

  componentDidCatch(_error: unknown, info: ErrorInfo) {
    this.setState({ stack: info.componentStack ?? '' });
  }

  componentDidUpdate(prev: Props) {
    if (this.state.error && prev.resetKey !== this.props.resetKey) this.setState(CLEAR);
  }

  render() {
    const { error, stack, dismissed } = this.state;
    const { kind = 'panel', onDismiss, children } = this.props;
    if (!error) return children;
    if (kind === 'silent' || dismissed) return null;
    return (
      <CrashNotice
        kind={kind}
        details={crashDetails(error, stack, window.location.pathname)}
        onRetry={kind === 'screen' ? undefined : () => this.setState(CLEAR)}
        onDismiss={kind === 'popup' ? () => { this.setState({ dismissed: true }); onDismiss?.(); } : undefined}
      />
    );
  }
}
