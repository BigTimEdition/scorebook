import { useState } from 'react';
import { useNavigate, useParams } from 'react-router';
import { BackIcon, CloseIcon, RematchIcon } from '../components/Icons';
import { ReorderList } from '../components/ReorderList';
import { ScreenHeader } from '../components/ScreenHeader';
import { SketchButton, SketchLink } from '../components/SketchButton';
import { LoadingNote, MissingNote } from '../components/StatusNote';
import { cleanName, startGame, type LineupPlayer } from '../db/actions';
import { useRoster, useTemplate } from '../db/hooks';
import type { Player } from '../db/types';
import { MAX_PLAYERS, MIN_PLAYERS } from '../game/logic';
import { newId } from '../lib/ids';

const MAX_NAME_LENGTH = 24;

function moveItem<T>(list: T[], from: number, to: number): T[] {
  const next = list.slice();
  const [item] = next.splice(from, 1);
  next.splice(to, 0, item);
  return next;
}

function sameLineup(a: LineupPlayer[], b: Player[]) {
  return a.length === b.length && a.every((p, i) => p.id === b[i].id);
}

/** SPEC.md §3.3 "Before the first round". Route: /play/:templateId */
export function PlayerPickerScreen() {
  const { templateId } = useParams();
  const navigate = useNavigate();
  const template = useTemplate(templateId);
  const roster = useRoster(templateId);

  const [lineup, setLineup] = useState<LineupPlayer[]>([]);
  const [typed, setTyped] = useState('');
  const [message, setMessage] = useState<string | null>(null);
  const [starting, setStarting] = useState(false);

  if (template === undefined || roster === undefined) return <LoadingNote />;
  if (template === null) return <MissingNote what="card" />;

  const selected = new Set(lineup.map((p) => p.id));
  const full = lineup.length >= MAX_PLAYERS;
  const query = cleanName(typed).toLocaleLowerCase();
  const visibleRoster = query
    ? roster.players.filter((p) => p.name.toLocaleLowerCase().includes(query))
    : roster.players;
  const canRematch = roster.lastLineup.length > 0 && !sameLineup(lineup, roster.lastLineup);

  const add = (player: LineupPlayer) => {
    if (selected.has(player.id)) return;
    if (full) {
      setMessage(`A game can have up to ${MAX_PLAYERS} players.`);
      return;
    }
    setLineup((current) =>
      current.some((p) => p.id === player.id) || current.length >= MAX_PLAYERS
        ? current
        : [...current, player],
    );
    setMessage(null);
  };

  const remove = (id: string) => {
    setLineup((current) => current.filter((p) => p.id !== id));
    setMessage(null);
  };

  const toggleSaved = (player: Player) => {
    if (selected.has(player.id)) remove(player.id);
    else add({ id: player.id, name: player.name, isNew: false });
  };

  const addTyped = () => {
    const name = cleanName(typed);
    if (!name) return;
    const lower = name.toLocaleLowerCase();
    const playing = lineup.find((p) => p.name.toLocaleLowerCase() === lower);
    if (playing) {
      setMessage(`${playing.name} is already playing.`);
      return;
    }
    // Reuse the saved player with this name, so records follow the same person.
    const saved = roster.players.find((p) => p.name.toLocaleLowerCase() === lower);
    add(saved ? { id: saved.id, name: saved.name, isNew: false } : { id: newId(), name, isNew: true });
    if (!full) setTyped('');
  };

  const start = async () => {
    if (lineup.length < MIN_PLAYERS) return;
    setStarting(true);
    try {
      const gameId = await startGame(template, lineup);
      // Replace, so Back from the game goes Home rather than to this picker.
      navigate(`/games/${gameId}`, { replace: true });
    } catch (error) {
      console.error('Starting the game failed', error);
      setMessage('Couldn’t start the game. Please try again.');
      setStarting(false);
    }
  };

  const needed = MIN_PLAYERS - lineup.length;

  return (
    <div className="screen picker-screen">
      <ScreenHeader
        title={template.name}
        subtitle="Who’s playing?"
        left={
          <SketchLink to="/" seedKey="picker-home">
            <BackIcon /> Home
          </SketchLink>
        }
      />

      <div className="picker">
        <section className="picker-lineup" aria-labelledby="lineup-heading">
          <h2 id="lineup-heading">
            Playing <span className="digits">{lineup.length}</span>
            <span className="picker-of"> of {MAX_PLAYERS}</span>
          </h2>

          {canRematch ? (
            <button
              type="button"
              className="picker-rematch"
              onClick={() => {
                setLineup(roster.lastLineup.map((p) => ({ id: p.id, name: p.name, isNew: false })));
                setMessage(null);
              }}
            >
              <RematchIcon />
              <span>
                Same as last time: <strong>{roster.lastLineup.map((p) => p.name).join(', ')}</strong>
              </span>
            </button>
          ) : null}

          {lineup.length === 0 ? (
            <p className="empty-note">Add at least {MIN_PLAYERS} players. Columns follow this order.</p>
          ) : (
            <ReorderList
              items={lineup}
              keyOf={(p) => p.id}
              labelOf={(p) => p.name}
              onMove={(from, to) => setLineup((current) => moveItem(current, from, to))}
              className="lineup"
              renderItem={(p, i, handle) => (
                <div className="lineup-row">
                  <span className="lineup-row__num digits">{i + 1}.</span>
                  {handle}
                  <span className="lineup-row__name">
                    {p.name}
                    {p.isNew ? <span className="lineup-row__new">new</span> : null}
                  </span>
                  <button
                    type="button"
                    className="lineup-row__remove"
                    aria-label={`Remove ${p.name}`}
                    onClick={() => remove(p.id)}
                  >
                    <CloseIcon />
                  </button>
                </div>
              )}
            />
          )}

          <form
            className="picker-add"
            onSubmit={(e) => {
              e.preventDefault();
              addTyped();
            }}
          >
            <label htmlFor="new-player" className="visually-hidden">
              Player name
            </label>
            <input
              id="new-player"
              className="write-line"
              placeholder={full ? 'Table’s full' : 'Write a name…'}
              value={typed}
              maxLength={MAX_NAME_LENGTH}
              autoComplete="off"
              autoCapitalize="words"
              enterKeyHint="done"
              disabled={full}
              onChange={(e) => {
                setTyped(e.target.value);
                setMessage(null);
              }}
            />
            <SketchButton type="submit" seedKey="picker-add" disabled={!cleanName(typed) || full}>
              Add
            </SketchButton>
          </form>
          <p className="picker-message" role="status">
            {message}
          </p>
        </section>

        {roster.players.length > 0 ? (
          <section className="picker-roster" aria-labelledby="roster-heading">
            <h2 id="roster-heading">Saved players</h2>
            {visibleRoster.length === 0 ? (
              <p className="empty-note">No saved player matches “{cleanName(typed)}”. Tap Add to save them.</p>
            ) : (
              <div className="roster-chips">
                {visibleRoster.map((p) => {
                  const isIn = selected.has(p.id);
                  return (
                    <button
                      key={p.id}
                      type="button"
                      className="roster-chip"
                      aria-pressed={isIn}
                      disabled={!isIn && full}
                      onClick={() => toggleSaved(p)}
                    >
                      {isIn ? <span aria-hidden="true">✓ </span> : null}
                      {p.name}
                    </button>
                  );
                })}
              </div>
            )}
          </section>
        ) : null}
      </div>

      <div className="picker-start">
        <SketchButton
          variant="primary"
          seedKey="picker-start"
          onClick={start}
          disabled={lineup.length < MIN_PLAYERS || starting}
        >
          Start game
        </SketchButton>
        {needed > 0 ? (
          <span className="picker-start__hint">
            {needed === MIN_PLAYERS ? `Pick ${MIN_PLAYERS} or more players` : `${needed} more to go`}
          </span>
        ) : null}
      </div>
    </div>
  );
}
