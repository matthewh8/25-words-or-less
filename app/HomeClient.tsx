'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import PlayerChip from '@/components/PlayerChip'
import { teamPlayerLine } from '@/components/TeamNameBlock'
import { DEFAULT_GAME_MODE } from '@/lib/gameMode'
import { clearSavedSetup, clearUsedWords, readSavedSetup, writeSavedSetup } from '@/lib/storage'
import {
  assignPlayerToTeam,
  normalizePlayerName,
  parsePlayerNames,
  randomizeBalancedTeams,
  type TeamIndex,
} from '@/lib/teamSetup'

function encodePlayers(players: string[]): string {
  return players.map(normalizePlayerName).filter(Boolean).join('|')
}

export default function HomeClient() {
  const router = useRouter()
  const [teamNames, setTeamNames] = useState<[string, string]>(['Team 1', 'Team 2'])
  const [players, setPlayers] = useState<string[]>([])
  const [teamPlayers, setTeamPlayers] = useState<[string[], string[]]>([[], []])
  const [draftNames, setDraftNames] = useState('')
  const [challengesEnabled, setChallengesEnabled] = useState(DEFAULT_GAME_MODE.challenge.enabledByDefault)
  const [alcoholPromptsEnabled, setAlcoholPromptsEnabled] = useState(DEFAULT_GAME_MODE.challenge.includeAlcoholByDefault)
  const [cleared, setCleared] = useState(false)
  const setupHydratedRef = useRef(false)
  const skipNextSetupWriteRef = useRef(false)
  const clearNoticeTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  const assigned = useMemo(() => new Set([...teamPlayers[0], ...teamPlayers[1]]), [teamPlayers])
  const bench = players.filter(player => !assigned.has(player))
  const rosterLanes = [
    {
      id: 'bench',
      title: 'Bench',
      names: bench,
      tone: 'text-[#ffd23f]',
      border: 'border-[#ffd23f]/25',
      dot: 'bg-[#ffd23f]',
      empty: 'Waiting for players',
    },
    {
      id: 'team-1',
      title: teamNames[0] || 'Team 1',
      names: teamPlayers[0],
      tone: 'text-[#ff8cab]',
      border: 'border-[#ff3a6d]/25',
      dot: 'bg-[#ff3a6d]',
      empty: 'No one assigned',
    },
    {
      id: 'team-2',
      title: teamNames[1] || 'Team 2',
      names: teamPlayers[1],
      tone: 'text-[#8bb8ff]',
      border: 'border-[#3a8bff]/25',
      dot: 'bg-[#3a8bff]',
      empty: 'No one assigned',
    },
  ] as const

  useEffect(() => {
    const saved = readSavedSetup()
    if (!saved) {
      setupHydratedRef.current = true
      return
    }
    skipNextSetupWriteRef.current = true
    // Hydrate localStorage-backed setup after SSR to avoid a client/server markup mismatch.
    /* eslint-disable react-hooks/set-state-in-effect -- localStorage is only available after mount, so setup restores after hydration. */
    setPlayers(saved.players)
    setTeamNames(saved.teamNames)
    setTeamPlayers(saved.teamPlayers)
    setChallengesEnabled(saved.challengesEnabled)
    setAlcoholPromptsEnabled(saved.alcoholPromptsEnabled)
    /* eslint-enable react-hooks/set-state-in-effect */
    setupHydratedRef.current = true
  }, [])

  useEffect(() => {
    if (!setupHydratedRef.current) return
    if (skipNextSetupWriteRef.current) {
      skipNextSetupWriteRef.current = false
      return
    }
    writeSavedSetup({
      players,
      teamNames,
      teamPlayers,
      challengesEnabled,
      alcoholPromptsEnabled,
    })
  }, [alcoholPromptsEnabled, challengesEnabled, players, teamNames, teamPlayers])

  useEffect(() => {
    return () => {
      if (clearNoticeTimeoutRef.current) clearTimeout(clearNoticeTimeoutRef.current)
    }
  }, [])

  function setTeamName(index: TeamIndex, value: string) {
    setTeamNames(prev => {
      const next: [string, string] = [...prev]
      next[index] = value.slice(0, 24)
      return next
    })
  }

  function addPlayers() {
    const names = parsePlayerNames(draftNames)
    if (!names.length) return
    const nextPlayers = Array.from(new Set([...players, ...names])).slice(0, 24)
    setPlayers(nextPlayers)
    setDraftNames('')
  }

  function removePlayer(player: string) {
    setPlayers(prev => prev.filter(name => name !== player))
    setTeamPlayers(prev => [
      prev[0].filter(name => name !== player),
      prev[1].filter(name => name !== player),
    ])
  }

  function assignPlayer(player: string, team: TeamIndex | null) {
    setTeamPlayers(prev => assignPlayerToTeam(prev, player, team))
  }

  function playerAssignment(player: string): TeamIndex | null {
    if (teamPlayers[0].includes(player)) return 0
    if (teamPlayers[1].includes(player)) return 1
    return null
  }

  function randomizeTeams() {
    setTeamPlayers(randomizeBalancedTeams(players))
  }

  function clearHistory() {
    clearUsedWords()
    setCleared(true)
    if (clearNoticeTimeoutRef.current) clearTimeout(clearNoticeTimeoutRef.current)
    clearNoticeTimeoutRef.current = setTimeout(() => {
      setCleared(false)
      clearNoticeTimeoutRef.current = null
    }, 2000)
  }

  function clearSetup() {
    skipNextSetupWriteRef.current = true
    setPlayers([])
    setTeamPlayers([[], []])
    setTeamNames(['Team 1', 'Team 2'])
    setChallengesEnabled(DEFAULT_GAME_MODE.challenge.enabledByDefault)
    setAlcoholPromptsEnabled(DEFAULT_GAME_MODE.challenge.includeAlcoholByDefault)
    setDraftNames('')
    clearSavedSetup()
  }

  function startGame() {
    const params = new URLSearchParams({
      t1: teamNames[0].trim() || 'Team 1',
      t2: teamNames[1].trim() || 'Team 2',
      challenges: challengesEnabled ? '1' : '0',
      alcohol: alcoholPromptsEnabled ? '1' : '0',
    })
    if (teamPlayers[0].length) params.set('p1', encodePlayers(teamPlayers[0]))
    if (teamPlayers[1].length) params.set('p2', encodePlayers(teamPlayers[1]))
    router.push(`/game?${params}`)
  }

  return (
    <div className="h-full overflow-hidden bg-[#0a0d14] p-2 text-white sm:p-3 lg:p-5 landscape-short:p-2">
      <main className="mx-auto grid h-full min-h-0 w-full max-w-6xl grid-rows-[auto_minmax(0,1fr)] gap-2 lg:grid-cols-[minmax(20rem,0.85fr)_minmax(0,1.15fr)] lg:grid-rows-none lg:gap-4 landscape-short:grid-cols-[0.85fr_1.15fr] landscape-short:grid-rows-none landscape-short:gap-2">
        <section className="flex min-h-0 min-w-0 flex-col justify-between gap-2.5 rounded-lg border border-white/10 bg-[#101522] p-3 sm:gap-3 sm:p-4 lg:p-6">
          <div className="flex items-center justify-between gap-3 lg:block">
            <div className="flex items-baseline gap-2">
              <span className="font-mono text-xs font-bold uppercase text-[#ffd23f]">25 Words or Less</span>
            </div>
            <h1 className="text-right text-lg font-black uppercase leading-[0.9] tracking-normal sm:text-2xl lg:mt-3 lg:text-left lg:text-5xl">
              Game setup
            </h1>
          </div>

          <div className="grid gap-2.5 lg:gap-4">
            <div className="grid grid-cols-2 gap-2 lg:grid-cols-1 lg:gap-3">
              {teamNames.map((name, index) => {
                const rosterSummary = teamPlayerLine(teamPlayers[index as TeamIndex], '', 4, 28)
                return (
                  <label key={index} className="block min-w-0">
                    <span className="mono-label mb-1 block text-[10px] text-white/45">Team {index + 1}</span>
                    <div className="flex h-11 items-center gap-2 rounded-md border border-white/10 bg-[#0a0d14] px-3 focus-within:border-[#ffd23f] lg:h-12">
                      <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${index === 0 ? 'bg-[#ff3a6d]' : 'bg-[#3a8bff]'}`} />
                      <input
                        value={name}
                        onChange={event => setTeamName(index as TeamIndex, event.target.value)}
                        onKeyDown={event => event.key === 'Enter' && startGame()}
                        aria-label={`Team ${index + 1} name`}
                        placeholder={`Team ${index + 1}`}
                        maxLength={24}
                        className="min-w-0 flex-1 bg-transparent text-base font-black text-white outline-none placeholder:text-white/25 lg:text-lg"
                      />
                    </div>
                    {rosterSummary && (
                      <p className="mt-1 truncate text-[11px] font-bold text-white/45">
                        {rosterSummary}
                      </p>
                    )}
                  </label>
                )
              })}
            </div>

            <div className="grid grid-cols-2 gap-2">
              <label className="flex min-h-11 cursor-pointer items-center justify-between gap-2 rounded-md border border-white/10 bg-[#0a0d14] px-3 py-2">
                <span className="truncate text-xs font-bold leading-none text-white/80">Party prompts</span>
                <input
                  type="checkbox"
                  checked={challengesEnabled}
                  onChange={event => setChallengesEnabled(event.target.checked)}
                  className="h-5 w-5 shrink-0 accent-[#ffd23f]"
                />
              </label>
              <label className={`flex min-h-11 items-center justify-between gap-2 rounded-md border border-white/10 bg-[#0a0d14] px-3 py-2 ${challengesEnabled ? 'cursor-pointer' : 'opacity-45'}`}>
                <span className="truncate text-xs font-bold leading-none text-white/80">21+ prompts</span>
                <input
                  type="checkbox"
                  checked={alcoholPromptsEnabled}
                  onChange={event => setAlcoholPromptsEnabled(event.target.checked)}
                  disabled={!challengesEnabled}
                  className="h-5 w-5 shrink-0 accent-[#ffd23f] disabled:opacity-30"
                />
              </label>
            </div>
          </div>

          <div className="grid items-start gap-2">
            <button
              onClick={startGame}
              className="min-h-12 w-full rounded-md bg-[#ffd23f] text-base font-black uppercase leading-none tracking-normal text-[#0a0d14] transition-all hover:bg-[#ffe071] active:scale-[0.98] lg:h-14 lg:text-lg"
            >
              Start Game
            </button>
            <div className="grid grid-cols-2 items-start gap-2">
              <button
                onClick={clearHistory}
                className="mono-label min-h-11 rounded-md border border-white/10 px-2 text-[11px] leading-none text-white/55 transition-colors hover:border-white/20 hover:text-white/85"
              >
                {cleared ? 'Words reset' : 'Reset words'}
              </button>
              <button
                onClick={clearSetup}
                className="mono-label min-h-11 rounded-md border border-white/10 px-2 text-[11px] leading-none text-white/55 transition-colors hover:border-white/20 hover:text-white/85"
              >
                Clear setup
              </button>
            </div>
          </div>
        </section>

        <section className="flex min-h-0 min-w-0 flex-col rounded-lg border border-white/10 bg-[#141826] p-3 shadow-[inset_0_1px_0_rgba(255,255,255,0.04)] sm:p-4 lg:p-6">
          <div className="mb-2 flex shrink-0 items-center justify-between gap-3">
            <div>
              <p className="mono-label text-[10px] text-[#ffd23f]">Players (optional)</p>
              <h2 className="mt-0.5 text-base font-black uppercase tracking-normal sm:text-xl lg:text-2xl">
                {players.length === 0 ? 'Add players' : `${players.length} ${players.length === 1 ? 'player' : 'players'}`}
              </h2>
            </div>
            <button
              type="button"
              onClick={randomizeTeams}
              disabled={players.length < 2}
              className="min-h-11 rounded-md border border-[#ffd23f]/40 px-3.5 text-xs font-black uppercase leading-none text-[#ffd23f] transition-all hover:bg-[#ffd23f]/10 active:scale-95 disabled:opacity-30 sm:text-sm"
            >
              Shuffle teams
            </button>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <input
              value={draftNames}
              onChange={event => setDraftNames(event.target.value)}
              onKeyDown={event => {
                if (event.key === 'Enter') {
                  event.preventDefault()
                  addPlayers()
                }
              }}
              placeholder="Names (comma or Enter)"
              className="h-11 min-w-0 flex-1 rounded-md border border-white/10 bg-[#0a0d14] px-3 text-base font-bold text-white outline-none placeholder:text-white/30 focus:border-[#ffd23f]/60"
            />
            <button
              type="button"
              onClick={addPlayers}
              className="h-11 rounded-md bg-white/[0.08] px-4 text-sm font-black uppercase leading-none text-white transition-all hover:bg-white/[0.14] active:scale-95"
            >
              Add
            </button>
          </div>

          <div className="panel-scroll mt-2.5 min-h-0 flex-1 overflow-y-auto pr-1">
            {players.length === 0 ? (
              <div className="grid h-full min-h-28 place-items-center rounded-md border border-dashed border-white/10 bg-[#0a0d14]/60 p-4 text-center">
                <p className="max-w-xs text-xs font-medium text-white/45 sm:text-sm">
                  Skip straight to Start Game, or add names to track teams and shuffle rosters.
                </p>
              </div>
            ) : (
              <div className="grid content-start gap-2">
                {rosterLanes.map(lane => (
                  <div
                    key={lane.id}
                    className={`min-h-12 min-w-0 rounded-md border sm:min-h-[4.75rem] ${lane.border} bg-[#0a0d14] p-2`}
                  >
                    <div className="flex items-center justify-between gap-2 leading-none">
                      <div className="flex min-w-0 items-center gap-2">
                        <span className={`h-2 w-2 shrink-0 rounded-full ${lane.dot}`} />
                        <p className={`mono-label min-w-0 truncate text-[10px] leading-none ${lane.tone}`}>{lane.title}</p>
                      </div>
                      <span className="mono-label shrink-0 text-[10px] leading-none text-white/40">{lane.names.length}</span>
                    </div>

                    <div className="mt-2 flex min-w-0 flex-wrap content-start gap-1.5">
                      {lane.names.map(player => (
                        <PlayerChip
                          key={player}
                          player={player}
                          assignment={playerAssignment(player)}
                          team1Name={teamNames[0]}
                          team2Name={teamNames[1]}
                          onAssign={assignPlayer}
                          onRemove={removePlayer}
                        />
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {players.length > 0 && (
            <div className="mt-2 flex shrink-0 items-center justify-between gap-2 text-xs text-white/45">
              <p className="min-w-0 truncate">
                {Math.abs(teamPlayers[0].length - teamPlayers[1].length) <= 1 ? 'Balanced' : 'Uneven'} · {bench.length} bench · {players.length} total
              </p>
            </div>
          )}
        </section>
      </main>
    </div>
  )
}
