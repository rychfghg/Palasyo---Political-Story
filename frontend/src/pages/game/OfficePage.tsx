import { useEffect } from 'react';
import { Navigate, NavLink, Outlet, useLocation } from 'react-router-dom';
import { useGameStore } from '@/features/game-engine/store/gameStore';
import { useUiStore } from '@/app/store/uiStore';
import { ErrorBoundary } from '@/shared/components/ui/ErrorBoundary';
import { TreasuryHud } from '@/features/economy/components/TreasuryHud';
import { Warnings } from '@/features/economy/components/Warnings';
import { CabinetWizard } from '@/features/cabinet/components/CabinetWizard';
import { BudgetModal } from '@/features/budget/components/BudgetModal';
import { OfficesMenu } from './OfficesMenu';
import { CrisisTint } from '@/features/extras/components/LiveWorld';
import { Tutorial } from '@/features/extras/components/Tutorial';
import { CampaignPlanner } from '@/features/extras/components/Campaign';
import { SaveWarning } from '@/shared/components/ui/SaveWarning';
import { DayOne } from '@/features/extras/components/DayOne';
import { GameMenu } from '@/shared/components/layout/GameMenu';
import { Phone } from '@/features/extras/components/Phone';
import { AmbientSound } from '@/features/extras/components/LiveWorld';
import { SoundCues } from '@/features/extras/components/SoundCues';
import { PressConference, Sona } from '@/features/extras/components/PressAndSona';

/** The main tabs are the branches of government; the executive offices sit behind one button. */
const TABS = [
  { to: '/office', label: 'Agenda', end: true },
  { to: '/office/house', label: 'Congress' },
  { to: '/office/senate', label: 'Senate' },
  { to: '/office/court', label: 'Supreme Court' },
  { to: '/office/bank', label: 'Bangko Sentral' },
];

const DIFF_LABEL: Record<string, string> = { easy: 'Honeymoon', normal: 'Normal', hard: 'Crisis Republic' };

/** The President’s desk: indicators on top, the machinery of government in tabs below. */
export function OfficePage() {
  const { player, phase, government, initPresidency, ensureInstitutions, flags } = useGameStore();
  const difficulty = String(flags.difficulty ?? 'normal');
  const { pathname } = useLocation();
  const setMap = useUiStore((s) => s.setMap);

  useEffect(() => setMap('all'), [setMap]);
  useEffect(() => {
    if (phase === 'presidency' && !government) initPresidency();
  }, [phase, government, initPresidency]);

  useEffect(() => {
    if (government) ensureInstitutions();
  }, [government, ensureInstitutions]);

  if (!player) return <Navigate to="/" replace />;
  if (!government) return null;

  return (
    <section className="office">
      {/* One slim line: who you are, where you are, and the numbers that matter. */}
      <header className="office__top office__top--slim">
        <div className="office__id">
          <h1 className="office__title">President {player.lastName}</h1>
          <span className={`diff-badge diff-badge--${difficulty}`} title="Difficulty, chosen at the start of the game">{DIFF_LABEL[difficulty] ?? 'Normal'}</span>
        </div>
        <nav className="tabs" aria-label="Government">
          {TABS.map((t) => (
            <NavLink key={t.to} to={t.to} end={t.end} className={({ isActive }) => `tab ${isActive ? 'is-active' : ''}`}>
              {t.label}
            </NavLink>
          ))}
          <OfficesMenu />
          <ErrorBoundary kind="silent"><Warnings /></ErrorBoundary>
        </nav>
        <ErrorBoundary kind="silent"><TreasuryHud /></ErrorBoundary>
        <div className="office__tools">
          <ErrorBoundary kind="silent"><AmbientSound /></ErrorBoundary>
          <ErrorBoundary kind="popup"><Phone /></ErrorBoundary>
          <GameMenu />
        </div>
      </header>
      <div className="office__body">
        <ErrorBoundary resetKey={pathname}><Outlet /></ErrorBoundary>
      </div>
      <ErrorBoundary kind="popup"><Tutorial /></ErrorBoundary>
      <ErrorBoundary kind="popup"><DayOne /></ErrorBoundary>
      <ErrorBoundary kind="popup"><CabinetWizard /></ErrorBoundary>
      <ErrorBoundary kind="popup"><BudgetModal /></ErrorBoundary>
      <ErrorBoundary kind="silent"><CrisisTint /></ErrorBoundary>
      <ErrorBoundary kind="popup"><SaveWarning /></ErrorBoundary>
      <ErrorBoundary kind="silent"><SoundCues /></ErrorBoundary>
      <ErrorBoundary kind="popup"><Sona /></ErrorBoundary>
      <ErrorBoundary kind="popup"><PressConference /></ErrorBoundary>
      <ErrorBoundary kind="popup"><CampaignPlanner /></ErrorBoundary>
    </section>
  );
}
