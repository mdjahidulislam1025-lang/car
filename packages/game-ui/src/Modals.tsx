import React, { useState } from 'react';
import {
  Award,
  CheckCircle2,
  Compass,
  Copy,
  Flag,
  Flame,
  Gauge,
  Gift,
  Globe,
  Play,
  Plus,
  Shield,
  Siren,
  Sliders,
  Sparkles,
  Target,
  Trash2,
  Trophy,
  Tv,
  UserPlus,
  Users,
  X,
  Zap,
} from 'lucide-react';
import {
  ACHIEVEMENTS_CATALOG,
  CAREER_CHALLENGES,
  DAILY_REWARD_LADDER,
  DEFAULT_GAME_CONFIG,
  MISSIONS_CATALOG,
  TOURNAMENTS_CATALOG,
  TRACK_CATALOG,
  VEHICLE_CATALOG,
} from '@street-racing/game-config';
import type {
  AIDifficulty,
  DailyRewardState,
  GameSettings,
  LeaderboardEntry,
  RaceMode,
  RaceResultEntry,
  RaceRoom,
  RaceTelemetrySnapshot,
  UserProfile,
} from '@street-racing/shared-types';
import { formatRaceTime } from './RacingHud';

type SinglePlayerPresetMode =
  | 'street_race'
  | 'circuit'
  | 'drag'
  | 'drift'
  | 'highway'
  | 'police_chase'
  | 'quick_race';

const SINGLE_PLAYER_MODES: Array<{
  id: SinglePlayerPresetMode;
  label: string;
  tagline: string;
  defaultTrackId: string;
  defaultLaps: number;
  defaultOpponents: number;
}> = [
  {
    id: 'street_race',
    label: 'Street Race',
    tagline: 'Midnight asphalt sprint through neon downtown avenues',
    defaultTrackId: 'city_night',
    defaultLaps: 2,
    defaultOpponents: 4,
  },
  {
    id: 'circuit',
    label: 'Circuit',
    tagline: 'Multi-lap technical championship with tight apexes',
    defaultTrackId: 'desert_circuit',
    defaultLaps: 3,
    defaultOpponents: 5,
  },
  {
    id: 'drag',
    label: 'Drag Sprint',
    tagline: 'Head-to-head 1v1 nitro launch showdown',
    defaultTrackId: 'desert_circuit',
    defaultLaps: 1,
    defaultOpponents: 1,
  },
  {
    id: 'drift',
    label: 'Drift Challenge',
    tagline: 'Chain high-angle slides for drift combo points',
    defaultTrackId: 'mountain_highway',
    defaultLaps: 2,
    defaultOpponents: 2,
  },
  {
    id: 'highway',
    label: 'Highway Rush',
    tagline: 'High-speed coastal expressway overtake battle',
    defaultTrackId: 'coastal_highway',
    defaultLaps: 2,
    defaultOpponents: 4,
  },
  {
    id: 'police_chase',
    label: 'Police Chase',
    tagline: 'Evade Level-2 interceptors across the 4-city open world',
    defaultTrackId: 'city_night',
    defaultLaps: 1,
    defaultOpponents: 0,
  },
];

export const SinglePlayerModal: React.FC<{
  initialTab: 'quick_race' | 'career' | 'time_trial';
  playerLevel: number;
  completedCareerIds: string[];
  bestLapByTrack: Record<string, number>;
  onOpenDhakaMap?: () => void;
  onStartFreeRoam?: () => void;
  onStartPoliceChase?: () => void;
  onStartRace: (params: {
    mode: RaceMode;
    trackId: string;
    aiDifficulty: AIDifficulty;
    opponents: number;
    laps: number;
    careerChallengeId?: string;
  }) => void;
  onClose: () => void;
}> = ({
  initialTab,
  playerLevel,
  completedCareerIds,
  bestLapByTrack,
  onOpenDhakaMap,
  onStartFreeRoam,
  onStartPoliceChase,
  onStartRace,
  onClose,
}) => {
  const [tab, setTab] = useState<'quick_race' | 'career' | 'time_trial'>(initialTab);
  const [selectedMode, setSelectedMode] = useState<SinglePlayerPresetMode>('street_race');
  const [trackId, setTrackId] = useState(TRACK_CATALOG[0].trackId);
  const [difficulty, setDifficulty] = useState<AIDifficulty>('normal');
  const [opponents, setOpponents] = useState(4);

  const selectedTrack = TRACK_CATALOG.find((t) => t.trackId === trackId) ?? TRACK_CATALOG[0];
  const activeModeMeta =
    SINGLE_PLAYER_MODES.find((m) => m.id === selectedMode) ?? SINGLE_PLAYER_MODES[0];

  const handleSelectMode = (preset: (typeof SINGLE_PLAYER_MODES)[number]) => {
    setSelectedMode(preset.id);
    setTrackId(preset.defaultTrackId);
    if (preset.id !== 'police_chase') {
      setOpponents(preset.defaultOpponents);
    }
  };

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-black/80 p-4">
      <div className="flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-cyan-500/25 bg-[#080c15] shadow-2xl">
        <div className="flex items-center justify-between border-b border-white/10 px-6 py-4">
          <div className="flex items-center gap-3">
            <Flag className="h-5 w-5 text-cyan-400" />
            <h2 className="font-display text-xl font-bold uppercase tracking-wider text-white">
              Single Player Events
            </h2>
          </div>
          <div className="flex items-center gap-2">
            {onStartFreeRoam && (
              <button
                type="button"
                onClick={onStartFreeRoam}
                className="flex items-center gap-1.5 rounded-lg border border-cyan-500/40 bg-cyan-500/15 px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider text-cyan-300 hover:bg-cyan-500/25 whitespace-nowrap"
              >
                <Compass className="h-3.5 w-3.5" /> Free Roam
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        <div className="flex flex-wrap gap-2 border-b border-white/10 px-6 py-3">
          {(
            [
              ['quick_race', 'Race Modes'],
              ['career', 'Career Tiers'],
              ['time_trial', 'Time Trial & Ghost'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`rounded-lg px-4 py-1.5 text-xs font-bold uppercase tracking-wider ${
                tab === id
                  ? 'bg-gradient-to-r from-cyan-500 to-sky-600 text-slate-950'
                  : 'bg-white/5 text-slate-300 hover:bg-white/10'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="carbon-scroll flex-1 overflow-y-auto p-6">
          {tab === 'career' ? (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {CAREER_CHALLENGES.map((ch) => {
                const done = completedCareerIds.includes(ch.challengeId);
                const unlocked = playerLevel >= ch.requiredLevel;
                const track = TRACK_CATALOG.find((t) => t.trackId === ch.trackId);
                return (
                  <div
                    key={ch.challengeId}
                    className={`flex flex-col justify-between rounded-xl border p-4 ${
                      done
                        ? 'border-emerald-500/40 bg-emerald-950/15'
                        : 'border-white/10 bg-white/5'
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-bold uppercase tracking-wider text-cyan-400">
                          Tier {ch.tier} · {ch.aiDifficulty.toUpperCase()} AI
                        </span>
                        {done && (
                          <span className="flex items-center gap-1 text-[11px] font-bold text-emerald-400">
                            <CheckCircle2 className="h-3.5 w-3.5" /> Cleared
                          </span>
                        )}
                      </div>
                      <h3 className="mt-1 font-display text-lg font-bold text-white">
                        {ch.title}
                      </h3>
                      <p className="mt-1 text-xs text-slate-300">{ch.description}</p>
                      <div className="mt-2.5 flex flex-wrap gap-2 text-[11px] text-slate-400">
                        <span>{track?.name}</span>
                        <span>·</span>
                        <span>{ch.laps} Laps</span>
                        <span>·</span>
                        <span className="text-orange-400">+{ch.rewardCoins} CR</span>
                        <span className="text-cyan-400">+{ch.rewardXp} XP</span>
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={!unlocked}
                      onClick={() =>
                        onStartRace({
                          mode: 'career',
                          trackId: ch.trackId,
                          aiDifficulty: ch.aiDifficulty,
                          opponents: ch.opponents,
                          laps: ch.laps,
                          careerChallengeId: ch.challengeId,
                        })
                      }
                      className="mt-4 flex w-full items-center justify-center gap-2 rounded-lg bg-gradient-to-r from-orange-500 to-amber-500 py-2 text-xs font-bold uppercase tracking-wider text-slate-950 hover:from-orange-400 hover:to-amber-400 disabled:from-slate-800 disabled:to-slate-800 disabled:text-slate-500"
                    >
                      <Play className="h-3.5 w-3.5" />
                      {unlocked ? 'Start Challenge' : `Requires Level ${ch.requiredLevel}`}
                    </button>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="space-y-5">
              {tab === 'quick_race' && (
                <div>
                  <div className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-400">
                    Select Discipline
                  </div>
                  <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                    {SINGLE_PLAYER_MODES.map((m) => {
                      const active = selectedMode === m.id;
                      return (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() => handleSelectMode(m)}
                          className={`rounded-xl border p-3 text-left transition ${
                            active
                              ? m.id === 'police_chase'
                                ? 'border-orange-500 bg-orange-950/30'
                                : 'border-cyan-500 bg-cyan-950/30'
                              : 'border-white/10 bg-white/5 hover:border-white/25'
                          }`}
                        >
                          <div className="flex items-center justify-between">
                            <span
                              className={`text-xs font-bold uppercase tracking-wider ${
                                active
                                  ? m.id === 'police_chase'
                                    ? 'text-orange-400'
                                    : 'text-cyan-300'
                                  : 'text-white'
                              }`}
                            >
                              {m.label}
                            </span>
                            {m.id === 'police_chase' ? (
                              <Siren className="h-3.5 w-3.5 text-orange-400" />
                            ) : m.id === 'drag' ? (
                              <Zap className="h-3.5 w-3.5 text-cyan-400" />
                            ) : m.id === 'drift' ? (
                              <Flame className="h-3.5 w-3.5 text-orange-400" />
                            ) : (
                              <Gauge className="h-3.5 w-3.5 text-cyan-400" />
                            )}
                          </div>
                          <div className="mt-1 text-[11px] leading-snug text-slate-400">
                            {m.tagline}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {selectedMode !== 'police_chase' && (
                <div>
                  <div className="mb-2 flex items-center justify-between gap-2 text-xs font-bold uppercase tracking-wider text-slate-400">
                    <span>Select Circuit (4 Environments)</span>
                    {onOpenDhakaMap && (
                      <button
                        type="button"
                        onClick={onOpenDhakaMap}
                        className="text-xs font-semibold normal-case text-cyan-400 underline-offset-4 hover:text-cyan-300 hover:underline whitespace-nowrap"
                      >
                        Pick Dhaka Location on Map →
                      </button>
                    )}
                  </div>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    {TRACK_CATALOG.map((track) => {
                      const active = track.trackId === trackId;
                      const best = bestLapByTrack[track.trackId];
                      return (
                        <button
                          key={track.trackId}
                          type="button"
                          onClick={() => setTrackId(track.trackId)}
                          className={`rounded-xl border p-4 text-left transition ${
                            active
                              ? 'border-cyan-500 bg-cyan-950/25'
                              : 'border-white/10 bg-white/5 hover:border-white/30'
                          }`}
                        >
                          <div className="flex items-center justify-between">
                            <span className="text-[10px] font-bold uppercase tracking-wider text-cyan-400">
                              {track.difficulty} · {track.lengthMeters}m
                            </span>
                            <span className="text-[10px] text-slate-400">
                              {tab === 'quick_race' ? activeModeMeta.defaultLaps : track.laps} Laps
                            </span>
                          </div>
                          <div className="mt-1 font-display text-base font-bold text-white">
                            {track.name}
                          </div>
                          <div className="mt-0.5 text-xs text-slate-400">{track.subtitle}</div>
                          <div className="mt-2 flex items-center justify-between text-[11px] text-slate-300">
                            <span>{track.weatherLabel}</span>
                            {best ? (
                              <span className="font-mono-num text-orange-400">
                                Best: {formatRaceTime(best)}
                              </span>
                            ) : null}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {tab === 'quick_race' && selectedMode !== 'police_chase' && (
                <div className="grid grid-cols-1 gap-4 rounded-xl border border-white/10 bg-white/5 p-4 sm:grid-cols-2">
                  <div>
                    <div className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-400">
                      AI Opponent Difficulty
                    </div>
                    <div className="grid grid-cols-4 gap-1.5">
                      {(['easy', 'normal', 'hard', 'expert'] as AIDifficulty[]).map((d) => (
                        <button
                          key={d}
                          type="button"
                          onClick={() => setDifficulty(d)}
                          className={`rounded-lg py-2 text-xs font-bold uppercase ${
                            difficulty === d
                              ? 'bg-cyan-500 text-slate-950'
                              : 'bg-black/40 text-slate-300'
                          }`}
                        >
                          {d}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div>
                    <div className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-400">
                      AI Racers: {selectedMode === 'drag' ? 1 : opponents}
                    </div>
                    <input
                      type="range"
                      min={1}
                      max={5}
                      disabled={selectedMode === 'drag'}
                      value={selectedMode === 'drag' ? 1 : opponents}
                      onChange={(e) => setOpponents(Number(e.target.value))}
                      className="w-full accent-cyan-500"
                    />
                  </div>
                </div>
              )}

              {tab === 'quick_race' && selectedMode === 'police_chase' ? (
                <button
                  type="button"
                  onClick={() => {
                    if (onStartPoliceChase) {
                      onStartPoliceChase();
                    } else if (onStartFreeRoam) {
                      onStartFreeRoam();
                    }
                  }}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-orange-500 to-rose-600 py-3.5 font-display text-sm font-bold uppercase tracking-wider text-white hover:from-orange-400 hover:to-rose-500"
                >
                  <Siren className="h-4 w-4" />
                  Launch Open World Police Pursuit (Wanted Level 2)
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() =>
                    onStartRace({
                      mode: tab === 'time_trial' ? 'time_trial' : selectedMode,
                      trackId: selectedTrack.trackId,
                      aiDifficulty: difficulty,
                      opponents:
                        tab === 'time_trial'
                          ? 0
                          : selectedMode === 'drag'
                            ? 1
                            : opponents,
                      laps:
                        tab === 'quick_race'
                          ? activeModeMeta.defaultLaps
                          : selectedTrack.laps,
                    })
                  }
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-cyan-500 to-sky-600 py-3.5 font-display text-sm font-bold uppercase tracking-wider text-slate-950 hover:from-cyan-400 hover:to-sky-500"
                >
                  <Play className="h-4 w-4" />
                  {tab === 'time_trial'
                    ? `Launch Time Trial · ${selectedTrack.name}`
                    : `Start ${activeModeMeta.label} · ${selectedTrack.name}`}
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

interface SavedFriend {
  id: string;
  callsign: string;
  tag: string;
}

const STORAGE_FRIENDS_KEY = 'sr_friends_v1';

function loadSavedFriends(): SavedFriend[] {
  try {
    const raw = localStorage.getItem(STORAGE_FRIENDS_KEY);
    if (raw) return JSON.parse(raw) as SavedFriend[];
  } catch {
    // ignore storage errors
  }
  return [
    { id: 'fr_1', callsign: 'DhakaDrift99', tag: 'LV.14 · METRO' },
    { id: 'fr_2', callsign: 'ApexValkyr', tag: 'LV.9 · COASTAL' },
  ];
}

export const MultiplayerModal: React.FC<{
  connectionStatus: string;
  currentRoom: RaceRoom | null;
  localUid: string;
  playerLevel?: number;
  searchingTrack: string | null;
  errorMsg: string | null;
  onQuickMatch: (trackId: string) => void;
  onCancelMatchmaking: () => void;
  onCreatePrivateRoom: (trackId: string) => void;
  onJoinRoomCode: (code: string) => void;
  onJoinTournament?: (trackId: string, entryCoins: number, title: string) => void;
  onToggleReady: (ready: boolean) => void;
  onStartRace: () => void;
  onLeaveRoom: () => void;
  onClose: () => void;
}> = ({
  connectionStatus,
  currentRoom,
  localUid,
  playerLevel = 1,
  searchingTrack,
  errorMsg,
  onQuickMatch,
  onCancelMatchmaking,
  onCreatePrivateRoom,
  onJoinRoomCode,
  onJoinTournament,
  onToggleReady,
  onStartRace,
  onLeaveRoom,
  onClose,
}) => {
  const [subTab, setSubTab] = useState<'rooms' | 'tournaments' | 'friends'>('rooms');
  const [selectedTrack, setSelectedTrack] = useState('city_night');
  const [roomCodeInput, setRoomCodeInput] = useState('');
  const [copied, setCopied] = useState(false);
  const [friends, setFriends] = useState<SavedFriend[]>(() => loadSavedFriends());
  const [friendInput, setFriendInput] = useState('');

  const localPlayer = currentRoom?.players.find((p) => p.uid === localUid);
  const isHost = currentRoom?.hostUid === localUid;

  const copyCode = () => {
    if (!currentRoom) return;
    void navigator.clipboard?.writeText(currentRoom.roomCode);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1500);
  };

  const addFriend = () => {
    const clean = friendInput.trim().slice(0, 18);
    if (clean.length < 2) return;
    const next = [
      { id: `fr_${Date.now()}`, callsign: clean, tag: 'RACING CREW' },
      ...friends.filter((f) => f.callsign.toLowerCase() !== clean.toLowerCase()),
    ].slice(0, 12);
    setFriends(next);
    setFriendInput('');
    try {
      localStorage.setItem(STORAGE_FRIENDS_KEY, JSON.stringify(next));
    } catch {
      // ignore storage quota errors
    }
  };

  const removeFriend = (id: string) => {
    const next = friends.filter((f) => f.id !== id);
    setFriends(next);
    try {
      localStorage.setItem(STORAGE_FRIENDS_KEY, JSON.stringify(next));
    } catch {
      // ignore storage quota errors
    }
  };

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-black/80 p-4">
      <div className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-cyan-500/25 bg-[#080c15] shadow-2xl">
        <div className="flex items-center justify-between border-b border-white/10 px-6 py-4">
          <div className="flex items-center gap-3">
            <Globe className="h-5 w-5 text-cyan-400" />
            <div>
              <h2 className="font-display text-lg font-bold uppercase tracking-wider text-white">
                Online Multiplayer Paddock
              </h2>
              <div className="text-[11px] text-slate-400">
                Socket Status:{' '}
                <span
                  className={
                    connectionStatus === 'connected'
                      ? 'font-semibold text-emerald-400'
                      : 'text-orange-400'
                  }
                >
                  {connectionStatus.toUpperCase()}
                </span>
                {' · '}Live Rooms, Tournaments & Crew
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {!currentRoom && !searchingTrack && (
          <div className="flex gap-2 border-b border-white/10 px-6 py-2.5">
            {(
              [
                ['rooms', 'Live Rooms'],
                ['tournaments', 'Tournaments'],
                ['friends', `Friends (${friends.length})`],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setSubTab(id)}
                className={`rounded-lg px-3.5 py-1.5 text-xs font-bold uppercase tracking-wider ${
                  subTab === id
                    ? 'bg-cyan-500 text-slate-950'
                    : 'bg-white/5 text-slate-300 hover:bg-white/10'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        )}

        <div className="carbon-scroll flex-1 overflow-y-auto p-6">
          {errorMsg && (
            <div className="mb-4 rounded-lg border border-orange-500/40 bg-orange-950/40 px-3.5 py-2 text-xs text-orange-200">
              {errorMsg}
            </div>
          )}

          {currentRoom ? (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/10 bg-white/5 p-4">
                <div>
                  <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                    {currentRoom.isPrivate ? 'Private Room Code' : 'Matchmade Lobby'}
                  </div>
                  <div className="mt-1 flex items-center gap-2">
                    <span className="font-mono-num text-2xl font-bold tracking-widest text-cyan-400">
                      {currentRoom.roomCode}
                    </span>
                    <button
                      type="button"
                      onClick={copyCode}
                      className="rounded bg-white/10 px-2 py-1 text-[11px] text-slate-200 hover:bg-white/20"
                    >
                      <Copy className="mr-1 inline h-3 w-3" />
                      {copied ? 'Copied' : 'Copy'}
                    </button>
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-xs font-semibold text-white">
                    {TRACK_CATALOG.find((t) => t.trackId === currentRoom.trackId)?.name}
                  </div>
                  <div className="text-[11px] text-slate-400">
                    {currentRoom.players.length} / {currentRoom.maxPlayers} Players
                  </div>
                </div>
              </div>

              <div className="space-y-2">
                {currentRoom.players.map((p) => (
                  <div
                    key={p.uid}
                    className="flex items-center justify-between rounded-lg border border-white/10 bg-black/30 px-4 py-2.5"
                  >
                    <div className="flex items-center gap-2.5">
                      <span
                        className="h-3 w-3 rounded-full"
                        style={{ backgroundColor: p.paintColor }}
                      />
                      <span className="text-sm font-semibold text-white">
                        {p.username}
                        {p.uid === currentRoom.hostUid ? ' (Host)' : ''}
                      </span>
                      <span className="text-xs text-slate-400">
                        {VEHICLE_CATALOG.find((v) => v.vehicleId === p.vehicleId)?.model}
                      </span>
                    </div>
                    <span
                      className={`rounded px-2 py-0.5 text-[10px] font-bold uppercase ${
                        p.ready
                          ? 'bg-emerald-500/20 text-emerald-400'
                          : 'bg-slate-800 text-slate-400'
                      }`}
                    >
                      {p.ready ? 'Ready' : 'Waiting'}
                    </span>
                  </div>
                ))}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                <button
                  type="button"
                  onClick={onLeaveRoom}
                  className="rounded-xl border border-white/15 px-4 py-2.5 text-xs font-bold uppercase text-slate-300 hover:bg-white/10"
                >
                  Leave Room
                </button>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => onToggleReady(!localPlayer?.ready)}
                    className={`rounded-xl px-5 py-2.5 text-xs font-bold uppercase tracking-wider ${
                      localPlayer?.ready
                        ? 'bg-emerald-600 text-white'
                        : 'bg-white/10 text-white hover:bg-white/20'
                    }`}
                  >
                    {localPlayer?.ready ? 'Ready ✓' : 'Mark Ready'}
                  </button>
                  {isHost && (
                    <button
                      type="button"
                      disabled={currentRoom.players.length < 2}
                      onClick={onStartRace}
                      className="rounded-xl bg-gradient-to-r from-cyan-500 to-sky-600 px-5 py-2.5 text-xs font-bold uppercase tracking-wider text-slate-950 hover:from-cyan-400 hover:to-sky-500 disabled:from-slate-800 disabled:to-slate-800 disabled:text-slate-500"
                    >
                      Start Race ({currentRoom.players.length}/2+)
                    </button>
                  )}
                </div>
              </div>
              <p className="text-[11px] text-slate-400">
                Share the room code with another browser tab or device to race live with real Socket.IO state synchronization.
              </p>
            </div>
          ) : searchingTrack ? (
            <div className="space-y-4 py-8 text-center">
              <div className="font-display text-xl font-bold uppercase text-white">
                Searching Live Matchmaking Queue...
              </div>
              <p className="text-xs text-slate-400">
                Waiting for another real player on{' '}
                <span className="text-cyan-400">
                  {TRACK_CATALOG.find((t) => t.trackId === searchingTrack)?.name}
                </span>
                . Never uses fake bots in online matchmaking.
              </p>
              <button
                type="button"
                onClick={onCancelMatchmaking}
                className="rounded-xl border border-white/20 px-6 py-2.5 text-xs font-bold uppercase text-slate-300 hover:bg-white/10"
              >
                Cancel Search
              </button>
            </div>
          ) : subTab === 'tournaments' ? (
            <div className="space-y-3">
              {TOURNAMENTS_CATALOG.map((tour) => {
                const unlocked = playerLevel >= tour.requiredLevel;
                const track = TRACK_CATALOG.find((t) => t.trackId === tour.trackId);
                return (
                  <div
                    key={tour.tournamentId}
                    className="rounded-xl border border-white/10 bg-white/5 p-4"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="rounded bg-cyan-500/20 px-2 py-0.5 text-[10px] font-bold uppercase text-cyan-300">
                          {tour.scheduleLabel}
                        </span>
                        {tour.sponsoredBy && (
                          <span className="rounded border border-orange-500/40 bg-orange-500/15 px-2 py-0.5 text-[10px] font-bold uppercase text-orange-300">
                            SPONSORED · {tour.sponsoredBy}
                          </span>
                        )}
                      </div>
                      <span className="font-mono-num text-xs font-bold text-orange-400">
                        Prize Pool: {tour.prizePoolCoins.toLocaleString()} CR
                      </span>
                    </div>
                    <h3 className="mt-2 font-display text-lg font-bold text-white">
                      {tour.title}
                    </h3>
                    <p className="text-xs text-slate-400">{tour.subtitle}</p>
                    <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-3">
                      <span className="text-[11px] text-slate-300">
                        Circuit: {track?.name ?? tour.trackId} · Entry:{' '}
                        {tour.entryCoins === 0 ? 'FREE' : `${tour.entryCoins} CR`}
                      </span>
                      <button
                        type="button"
                        disabled={!unlocked}
                        onClick={() => {
                          if (onJoinTournament) {
                            onJoinTournament(tour.trackId, tour.entryCoins, tour.title);
                          } else {
                            onQuickMatch(tour.trackId);
                          }
                        }}
                        className="rounded-lg bg-gradient-to-r from-orange-500 to-amber-500 px-4 py-1.5 text-xs font-bold uppercase text-slate-950 hover:from-orange-400 hover:to-amber-400 disabled:from-slate-800 disabled:to-slate-800 disabled:text-slate-500"
                      >
                        {unlocked ? 'Enter Cup' : `Level ${tour.requiredLevel} Required`}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : subTab === 'friends' ? (
            <div className="space-y-4">
              <div className="flex gap-2">
                <input
                  type="text"
                  maxLength={18}
                  placeholder="Add Driver Callsign..."
                  value={friendInput}
                  onChange={(e) => setFriendInput(e.target.value)}
                  className="flex-1 rounded-xl border border-white/15 bg-black/40 px-3.5 py-2 text-xs text-white placeholder:text-slate-500 focus:border-cyan-500 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={addFriend}
                  className="flex items-center gap-1.5 rounded-xl bg-cyan-500 px-4 py-2 text-xs font-bold uppercase text-slate-950 hover:bg-cyan-400"
                >
                  <UserPlus className="h-3.5 w-3.5" /> Add
                </button>
              </div>
              <div className="space-y-2">
                {friends.map((friend) => (
                  <div
                    key={friend.id}
                    className="flex items-center justify-between rounded-xl border border-white/10 bg-white/5 px-4 py-2.5"
                  >
                    <div>
                      <div className="text-sm font-bold text-white">{friend.callsign}</div>
                      <div className="text-[10px] font-semibold uppercase tracking-wider text-cyan-400">
                        {friend.tag}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setSubTab('rooms');
                          onCreatePrivateRoom(selectedTrack);
                        }}
                        className="rounded-lg border border-cyan-500/40 bg-cyan-500/15 px-3 py-1.5 text-[11px] font-bold uppercase text-cyan-300 hover:bg-cyan-500/25"
                      >
                        Invite to Room
                      </button>
                      <button
                        type="button"
                        onClick={() => removeFriend(friend.id)}
                        className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-orange-400"
                        title="Remove friend"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div className="space-y-5">
              <div>
                <div className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-400">
                  Circuit Selection
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {TRACK_CATALOG.map((t) => (
                    <button
                      key={t.trackId}
                      type="button"
                      onClick={() => setSelectedTrack(t.trackId)}
                      className={`rounded-lg border px-3 py-2 text-left text-xs font-semibold ${
                        selectedTrack === t.trackId
                          ? 'border-cyan-500 bg-cyan-950/30 text-white'
                          : 'border-white/10 bg-white/5 text-slate-300'
                      }`}
                    >
                      {t.name}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={() => onQuickMatch(selectedTrack)}
                  className="flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-cyan-500 to-sky-600 py-3.5 text-xs font-bold uppercase tracking-wider text-slate-950 hover:from-cyan-400 hover:to-sky-500"
                >
                  <Users className="h-4 w-4" />
                  Quick Matchmaking
                </button>
                <button
                  type="button"
                  onClick={() => onCreatePrivateRoom(selectedTrack)}
                  className="flex items-center justify-center gap-2 rounded-xl border border-white/20 bg-white/5 py-3.5 text-xs font-bold uppercase tracking-wider text-white hover:border-cyan-500"
                >
                  <Plus className="h-4 w-4" /> Create Private Room
                </button>
              </div>

              <div className="flex gap-2 border-t border-white/10 pt-4">
                <input
                  type="text"
                  maxLength={6}
                  placeholder="ENTER 6-CHAR ROOM CODE"
                  value={roomCodeInput}
                  onChange={(e) => setRoomCodeInput(e.target.value.toUpperCase())}
                  className="flex-1 rounded-xl border border-white/15 bg-black/40 px-4 py-2.5 font-mono-num text-sm uppercase tracking-widest text-white placeholder:text-slate-500 focus:border-cyan-500 focus:outline-none"
                />
                <button
                  type="button"
                  disabled={roomCodeInput.trim().length < 4}
                  onClick={() => onJoinRoomCode(roomCodeInput.trim())}
                  className="rounded-xl bg-white px-5 py-2.5 text-xs font-bold uppercase tracking-wider text-black hover:bg-slate-200 disabled:opacity-40"
                >
                  Join Code
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export const EventsLeaderboardModal: React.FC<{
  initialTab: 'events' | 'missions' | 'leaderboard';
  profile: UserProfile;
  ownedCount: number;
  dailyReward: DailyRewardState | null;
  leaderboard: LeaderboardEntry[];
  onClaimDaily: () => void;
  onClaimMission?: (missionId: string) => void;
  onWatchRewardedAd: () => void;
  onPlayEventTrack: (trackId: string) => void;
  onClose: () => void;
}> = ({
  initialTab,
  profile,
  ownedCount,
  dailyReward,
  leaderboard,
  onClaimDaily,
  onClaimMission,
  onWatchRewardedAd,
  onPlayEventTrack,
  onClose,
}) => {
  const [tab, setTab] = useState<'events' | 'missions' | 'leaderboard'>(initialTab);
  const today = new Date().toISOString().slice(0, 10);
  const dailyClaimedToday = dailyReward?.lastClaimDate === today;
  const claimedMissions = profile.claimedMissionIds ?? [];

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-black/80 p-4">
      <div className="flex max-h-[88vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-cyan-500/25 bg-[#080c15] shadow-2xl">
        <div className="flex items-center justify-between border-b border-white/10 px-6 py-4">
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setTab('events')}
              className={`flex items-center gap-1.5 rounded-lg px-4 py-1.5 text-xs font-bold uppercase ${
                tab === 'events'
                  ? 'bg-cyan-500 text-slate-950'
                  : 'bg-white/5 text-slate-300 hover:bg-white/10'
              }`}
            >
              <Gift className="h-3.5 w-3.5" /> Events & Rewards
            </button>
            <button
              type="button"
              onClick={() => setTab('missions')}
              className={`flex items-center gap-1.5 rounded-lg px-4 py-1.5 text-xs font-bold uppercase ${
                tab === 'missions'
                  ? 'bg-cyan-500 text-slate-950'
                  : 'bg-white/5 text-slate-300 hover:bg-white/10'
              }`}
            >
              <Target className="h-3.5 w-3.5" /> Missions
            </button>
            <button
              type="button"
              onClick={() => setTab('leaderboard')}
              className={`flex items-center gap-1.5 rounded-lg px-4 py-1.5 text-xs font-bold uppercase ${
                tab === 'leaderboard'
                  ? 'bg-cyan-500 text-slate-950'
                  : 'bg-white/5 text-slate-300 hover:bg-white/10'
              }`}
            >
              <Trophy className="h-3.5 w-3.5" /> Leaderboard
            </button>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="carbon-scroll flex-1 overflow-y-auto p-6">
          {tab === 'events' ? (
            <div className="space-y-5">
              {/* Featured Sponsored Event */}
              <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-orange-500/40 bg-gradient-to-r from-orange-950/35 via-[#0e1525] to-cyan-950/25 p-5">
                <div>
                  <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-widest text-orange-400">
                    <span className="rounded bg-orange-500/20 px-1.5 py-0.5 text-[10px]">
                      SPONSORED
                    </span>
                    <span>
                      Featured Live Event · {DEFAULT_GAME_CONFIG.currentEventBonusMultiplier}x Rewards
                    </span>
                  </div>
                  <h3 className="mt-1 font-display text-2xl font-bold text-white">
                    {DEFAULT_GAME_CONFIG.currentEventTitle}
                  </h3>
                  <p className="mt-1 text-xs text-slate-300">
                    Compete on Dhaka City Showdown for boosted XP & Credits.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onPlayEventTrack(DEFAULT_GAME_CONFIG.currentEventTrackId)}
                  className="rounded-xl bg-gradient-to-r from-orange-500 to-amber-500 px-5 py-2.5 text-xs font-bold uppercase tracking-wider text-slate-950 hover:from-orange-400 hover:to-amber-400"
                >
                  Enter Event
                </button>
              </div>

              {/* Daily Streak & Rewarded Ad Sponsor */}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="rounded-xl border border-white/10 bg-white/5 p-4">
                  <div className="text-xs font-bold uppercase tracking-wider text-orange-400">
                    Daily Paddock Check-In
                  </div>
                  <div className="mt-2 flex gap-1.5">
                    {DAILY_REWARD_LADDER.map((amt, idx) => {
                      const active = (dailyReward?.currentStreak ?? 0) % 7 === idx;
                      return (
                        <div
                          key={amt}
                          className={`flex-1 rounded py-1.5 text-center font-mono-num text-[10px] font-bold ${
                            active
                              ? 'border border-orange-400 bg-orange-500/20 text-orange-300'
                              : 'bg-black/40 text-slate-400'
                          }`}
                        >
                          D{idx + 1}
                          <br />
                          {amt}
                        </div>
                      );
                    })}
                  </div>
                  <button
                    type="button"
                    disabled={dailyClaimedToday}
                    onClick={onClaimDaily}
                    className="mt-3 w-full rounded-lg bg-orange-500 py-2 text-xs font-bold uppercase text-slate-950 hover:bg-orange-400 disabled:bg-slate-800 disabled:text-slate-500"
                  >
                    {dailyClaimedToday ? 'Claimed Today ✓' : 'Claim Daily Bonus'}
                  </button>
                </div>

                <div className="flex flex-col justify-between rounded-xl border border-white/10 bg-white/5 p-4">
                  <div>
                    <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-cyan-400">
                      <Tv className="h-3.5 w-3.5" /> Sponsor Rewarded Video
                    </div>
                    <p className="mt-1.5 text-xs text-slate-300">
                      Watch an optional sponsor spot in the paddock to earn +350 verified bonus credits. Never shown during active races.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={onWatchRewardedAd}
                    className="mt-3 w-full rounded-lg bg-cyan-500 py-2 text-xs font-bold uppercase text-slate-950 hover:bg-cyan-400"
                  >
                    Watch Ad (+350 CR)
                  </button>
                </div>
              </div>

              {/* Achievements */}
              <div>
                <div className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-400">
                  Driver Achievements
                </div>
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  {ACHIEVEMENTS_CATALOG.map((ach) => {
                    const current =
                      ach.metric === 'races'
                        ? profile.totalRaces
                        : ach.metric === 'wins'
                          ? profile.totalWins
                          : ach.metric === 'vehicles'
                            ? ownedCount
                            : profile.level;
                    const unlocked = current >= ach.targetValue;
                    return (
                      <div
                        key={ach.achievementId}
                        className={`flex items-center justify-between rounded-xl border p-3 ${
                          unlocked
                            ? 'border-emerald-500/40 bg-emerald-950/20'
                            : 'border-white/10 bg-white/5'
                        }`}
                      >
                        <div>
                          <div className="flex items-center gap-1.5 text-xs font-bold text-white">
                            <Award className="h-3.5 w-3.5 text-orange-400" />
                            {ach.title}
                          </div>
                          <div className="text-[11px] text-slate-400">{ach.description}</div>
                        </div>
                        <div className="font-mono-num text-xs font-bold text-slate-200">
                          {Math.min(current, ach.targetValue)}/{ach.targetValue}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          ) : tab === 'missions' ? (
            <div className="space-y-3">
              {MISSIONS_CATALOG.map((m) => {
                const current =
                  m.metric === 'races'
                    ? profile.totalRaces
                    : m.metric === 'wins'
                      ? profile.totalWins
                      : m.metric === 'vehicles'
                        ? ownedCount
                        : profile.level;
                const pct = Math.min(100, Math.round((current / m.targetValue) * 100));
                const completed = current >= m.targetValue;
                const claimed = claimedMissions.includes(m.missionId);
                return (
                  <div
                    key={m.missionId}
                    className={`rounded-xl border p-4 ${
                      claimed
                        ? 'border-emerald-500/30 bg-emerald-950/15'
                        : 'border-white/10 bg-white/5'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <span className="rounded bg-cyan-500/15 px-2 py-0.5 text-[10px] font-bold uppercase text-cyan-300">
                          {m.category}
                        </span>
                        <h3 className="mt-1 font-display text-base font-bold text-white">
                          {m.title}
                        </h3>
                        <p className="text-xs text-slate-400">{m.description}</p>
                      </div>
                      <div className="text-right">
                        <div className="font-mono-num text-xs font-bold text-orange-400">
                          +{m.rewardCoins} CR
                        </div>
                        <div className="font-mono-num text-[11px] font-semibold text-cyan-400">
                          +{m.rewardXp} XP
                        </div>
                      </div>
                    </div>
                    <div className="mt-3 flex items-center gap-3">
                      <div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-800">
                        <div
                          className="h-full bg-gradient-to-r from-cyan-500 to-orange-500"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                      <span className="font-mono-num text-xs font-bold text-slate-200">
                        {Math.min(current, m.targetValue)}/{m.targetValue}
                      </span>
                      <button
                        type="button"
                        disabled={!completed || claimed}
                        onClick={() => onClaimMission?.(m.missionId)}
                        className="rounded-lg bg-gradient-to-r from-cyan-500 to-sky-600 px-3.5 py-1.5 text-[11px] font-bold uppercase text-slate-950 hover:from-cyan-400 hover:to-sky-500 disabled:from-slate-800 disabled:to-slate-800 disabled:text-slate-500"
                      >
                        {claimed ? 'Claimed ✓' : completed ? 'Claim' : 'In Progress'}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="space-y-2">
              {leaderboard.length === 0 ? (
                <div className="py-10 text-center text-sm text-slate-400">
                  Complete an official race while signed in to post your Season 1 ranking.
                </div>
              ) : (
                leaderboard.map((row, idx) => (
                  <div
                    key={row.uid}
                    className="flex items-center justify-between rounded-xl border border-white/10 bg-white/5 px-4 py-3"
                  >
                    <div className="flex items-center gap-3">
                      <span className="font-mono-num text-base font-bold text-cyan-400">
                        #{idx + 1}
                      </span>
                      <div>
                        <div className="text-sm font-bold text-white">{row.username}</div>
                        <div className="text-[11px] text-slate-400">
                          {VEHICLE_CATALOG.find((v) => v.vehicleId === row.vehicleId)?.model ?? row.vehicleId}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-6 text-right">
                      <div>
                        <div className="font-mono-num text-xs font-bold text-white">
                          {row.wins} Wins
                        </div>
                        <div className="font-mono-num text-[11px] text-slate-400">
                          Best: {row.bestLapMs > 0 ? formatRaceTime(row.bestLapMs) : '--'}
                        </div>
                      </div>
                      <div className="rounded-lg bg-orange-500/20 px-3 py-1 font-mono-num text-sm font-bold text-orange-400">
                        {row.rating} RP
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export const ProfileSettingsModal: React.FC<{
  initialTab: 'profile' | 'settings';
  profile: UserProfile;
  isGuest: boolean;
  raceHistory: RaceResultEntry[];
  settings: GameSettings;
  authError: string | null;
  onGoogleSignIn: () => void;
  onEmailSignIn: (email: string, pass: string) => void;
  onEmailSignUp: (email: string, pass: string, username: string) => void;
  onSignOut: () => void;
  onUpdateUsername: (name: string) => void;
  onUpdateSettings: (patch: Partial<GameSettings>) => void;
  onClose: () => void;
}> = ({
  initialTab,
  profile,
  isGuest,
  raceHistory,
  settings,
  authError,
  onGoogleSignIn,
  onEmailSignIn,
  onEmailSignUp,
  onSignOut,
  onUpdateUsername,
  onUpdateSettings,
  onClose,
}) => {
  const [tab, setTab] = useState(initialTab);
  const [nameInput, setNameInput] = useState(profile.username);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [signupMode, setSignupMode] = useState(false);

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-black/80 p-4">
      <div className="flex max-h-[88vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-cyan-500/25 bg-[#080c15] shadow-2xl">
        <div className="flex items-center justify-between border-b border-white/10 px-6 py-4">
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setTab('profile')}
              className={`flex items-center gap-1.5 rounded-lg px-4 py-1.5 text-xs font-bold uppercase ${
                tab === 'profile' ? 'bg-cyan-500 text-slate-950' : 'bg-white/5 text-slate-300'
              }`}
            >
              <Shield className="h-3.5 w-3.5" /> Driver Account
            </button>
            <button
              type="button"
              onClick={() => setTab('settings')}
              className={`flex items-center gap-1.5 rounded-lg px-4 py-1.5 text-xs font-bold uppercase ${
                tab === 'settings' ? 'bg-cyan-500 text-slate-950' : 'bg-white/5 text-slate-300'
              }`}
            >
              <Sliders className="h-3.5 w-3.5" /> Settings & Controls
            </button>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="carbon-scroll flex-1 overflow-y-auto p-6">
          {tab === 'profile' ? (
            <div className="space-y-5">
              {authError && (
                <div className="rounded-lg border border-orange-500/40 bg-orange-950/50 p-3 text-xs text-orange-200">
                  {authError}
                </div>
              )}

              {isGuest ? (
                <div className="space-y-4 rounded-xl border border-white/10 bg-white/5 p-5">
                  <div>
                    <div className="text-xs font-bold uppercase tracking-wider text-orange-400">
                      Guest Mode Active
                    </div>
                    <p className="mt-1 text-xs text-slate-300">
                      Sign in with Google to persist your garage, coins, XP, and leaderboard records in Cloud Firestore across devices.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={onGoogleSignIn}
                    className="w-full rounded-xl bg-white py-2.5 text-xs font-bold uppercase tracking-wider text-black hover:bg-slate-200"
                  >
                    Sign In with Google
                  </button>
                  <div className="border-t border-white/10 pt-3">
                    <div className="mb-2 text-[11px] font-semibold uppercase text-slate-400">
                      {signupMode ? 'Create Email Account' : 'Email & Password Sign-In'}
                    </div>
                    <div className="space-y-2">
                      {signupMode && (
                        <input
                          type="text"
                          placeholder="Driver Username"
                          value={nameInput}
                          onChange={(e) => setNameInput(e.target.value)}
                          className="w-full rounded-lg border border-white/15 bg-black/40 px-3 py-2 text-xs text-white"
                        />
                      )}
                      <input
                        type="email"
                        placeholder="Email address"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        className="w-full rounded-lg border border-white/15 bg-black/40 px-3 py-2 text-xs text-white"
                      />
                      <input
                        type="password"
                        placeholder="Password"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        className="w-full rounded-lg border border-white/15 bg-black/40 px-3 py-2 text-xs text-white"
                      />
                      <div className="flex items-center justify-between gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            signupMode
                              ? onEmailSignUp(email, password, nameInput || 'Racer')
                              : onEmailSignIn(email, password)
                          }
                          className="rounded-lg bg-cyan-500 px-4 py-2 text-xs font-bold uppercase text-slate-950 hover:bg-cyan-400"
                        >
                          {signupMode ? 'Register' : 'Sign In'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setSignupMode(!signupMode)}
                          className="text-xs text-slate-400 hover:text-white"
                        >
                          {signupMode ? 'Already have an account?' : 'Need an email account?'}
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="flex items-center justify-between rounded-xl border border-emerald-500/30 bg-emerald-950/20 p-4">
                    <div>
                      <div className="text-xs font-bold uppercase text-emerald-400">
                        Verified Firebase Account
                      </div>
                      <div className="mt-0.5 text-sm font-bold text-white">{profile.email}</div>
                    </div>
                    <button
                      type="button"
                      onClick={onSignOut}
                      className="rounded-lg border border-white/20 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-white/10"
                    >
                      Sign Out
                    </button>
                  </div>

                  <div className="flex gap-2">
                    <input
                      type="text"
                      maxLength={20}
                      value={nameInput}
                      onChange={(e) => setNameInput(e.target.value)}
                      className="flex-1 rounded-xl border border-white/15 bg-black/40 px-3.5 py-2 text-sm text-white"
                    />
                    <button
                      type="button"
                      onClick={() => onUpdateUsername(nameInput)}
                      className="rounded-xl bg-cyan-500 px-4 py-2 text-xs font-bold uppercase text-slate-950 hover:bg-cyan-400"
                    >
                      Save Callsign
                    </button>
                  </div>
                </div>
              )}

              <div>
                <div className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-400">
                  Recent Race History
                </div>
                {raceHistory.length === 0 ? (
                  <div className="rounded-xl border border-white/10 bg-white/5 p-4 text-xs text-slate-400">
                    No completed races recorded in this session yet.
                  </div>
                ) : (
                  <div className="space-y-2">
                    {raceHistory.map((r) => (
                      <div
                        key={r.raceId}
                        className="flex items-center justify-between rounded-lg border border-white/10 bg-white/5 px-3.5 py-2 text-xs"
                      >
                        <div>
                          <span className="font-bold text-cyan-400">P{r.position}</span>
                          <span className="ml-2 font-semibold text-white">
                            {TRACK_CATALOG.find((t) => t.trackId === r.trackId)?.name ?? r.trackId}
                          </span>
                        </div>
                        <div className="font-mono-num text-slate-300">
                          {formatRaceTime(r.finishTimeMs)} · +{r.coinsAwarded} CR
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <div>
                <div className="mb-2 flex items-center justify-between text-xs font-bold uppercase tracking-wider text-slate-400">
                  <span>Graphics Quality Preset</span>
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateSettings({
                        autoQualityScaling: !(settings.autoQualityScaling ?? true),
                      })
                    }
                    className={`rounded-md border px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider ${
                      (settings.autoQualityScaling ?? true)
                        ? 'border-emerald-400/60 bg-emerald-500/20 text-emerald-300'
                        : 'border-white/15 bg-black/30 text-slate-400'
                    }`}
                  >
                    Auto-Optimize FPS: {(settings.autoQualityScaling ?? true) ? 'ON' : 'OFF'}
                  </button>
                </div>
                <div className="grid grid-cols-4 gap-2">
                  {(['LOW', 'MEDIUM', 'HIGH', 'ULTRA'] as const).map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => onUpdateSettings({ graphicsPreset: preset })}
                      className={`rounded-xl py-2.5 text-xs font-bold uppercase ${
                        settings.graphicsPreset === preset
                          ? 'bg-cyan-500 text-slate-950'
                          : 'bg-white/5 text-slate-300'
                      }`}
                    >
                      {preset}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-400">
                  Default Camera View
                </div>
                <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-6">
                  {(
                    [
                      ['chase', 'Chase'],
                      ['cockpit', 'Driver'],
                      ['rear', 'Rear'],
                      ['far', 'Far'],
                      ['hood', 'Hood'],
                      ['bumper', 'Bumper'],
                    ] as const
                  ).map(([modeId, label]) => (
                    <button
                      key={modeId}
                      type="button"
                      onClick={() => onUpdateSettings({ cameraMode: modeId })}
                      className={`rounded-xl px-2 py-2 text-[11px] font-bold uppercase whitespace-nowrap ${
                        settings.cameraMode === modeId
                          ? 'bg-orange-500 text-slate-950'
                          : 'bg-white/5 text-slate-300 hover:bg-white/10'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <button
                  type="button"
                  onClick={() =>
                    onUpdateSettings({ showTouchControls: !settings.showTouchControls })
                  }
                  className="flex items-center justify-between rounded-xl border border-white/10 bg-white/5 px-4 py-3 text-xs font-semibold text-white"
                >
                  <span>On-Screen Pedals</span>
                  <span className={settings.showTouchControls ? 'text-emerald-400' : 'text-slate-400'}>
                    {settings.showTouchControls ? 'ON' : 'OFF'}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => onUpdateSettings({ tiltSteering: !settings.tiltSteering })}
                  className="flex items-center justify-between rounded-xl border border-white/10 bg-white/5 px-4 py-3 text-xs font-semibold text-white"
                >
                  <span>Tilt Steering (Gyro)</span>
                  <span className={settings.tiltSteering ? 'text-emerald-400' : 'text-slate-400'}>
                    {settings.tiltSteering ? 'ON' : 'OFF'}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onUpdateSettings({
                      controlScheme:
                        settings.controlScheme === 'standard' ? 'left_handed' : 'standard',
                    })
                  }
                  className="flex items-center justify-between rounded-xl border border-white/10 bg-white/5 px-4 py-3 text-xs font-semibold text-white"
                >
                  <span>Touch Layout</span>
                  <span className="uppercase text-cyan-400">
                    {settings.controlScheme === 'left_handed' ? 'Left-Handed' : 'Standard'}
                  </span>
                </button>
              </div>

              <div className="rounded-xl border border-white/10 bg-white/5 p-4">
                <div className="mb-2 flex justify-between text-xs font-semibold text-white">
                  <span>Steering Sensitivity</span>
                  <span className="font-mono-num text-cyan-400">
                    {settings.steeringSensitivity.toFixed(1)}x
                  </span>
                </div>
                <input
                  type="range"
                  min={0.5}
                  max={2.0}
                  step={0.1}
                  value={settings.steeringSensitivity}
                  onChange={(e) =>
                    onUpdateSettings({ steeringSensitivity: Number(e.target.value) })
                  }
                  className="w-full accent-cyan-500"
                />
              </div>

              <button
                type="button"
                onClick={() => onUpdateSettings({ audioMuted: !settings.audioMuted })}
                className="flex w-full items-center justify-between rounded-xl border border-white/10 bg-white/5 px-4 py-3 text-xs font-semibold text-white"
              >
                <span>Engine & Race Audio Synth</span>
                <span className={!settings.audioMuted ? 'text-emerald-400' : 'text-orange-400'}>
                  {settings.audioMuted ? 'MUTED' : 'ENABLED'}
                </span>
              </button>

              {/* GPS Navigation Settings */}
              <div className="space-y-3 rounded-xl border border-cyan-500/20 bg-white/5 p-4">
                <div className="text-xs font-bold uppercase tracking-wider text-cyan-400">
                  GPS Navigation & Minimap
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <div className="mb-1.5 text-[11px] font-semibold text-slate-300">
                      Minimap Orientation
                    </div>
                    <div className="grid grid-cols-2 gap-1.5">
                      {(
                        [
                          ['rotating', 'Rotating'],
                          ['north_up', 'North-Up'],
                        ] as const
                      ).map(([modeId, label]) => (
                        <button
                          key={modeId}
                          type="button"
                          onClick={() => onUpdateSettings({ minimapMode: modeId })}
                          className={`rounded-lg py-2 text-[11px] font-bold uppercase ${
                            (settings.minimapMode ?? 'rotating') === modeId
                              ? 'bg-cyan-500 text-slate-950'
                              : 'bg-black/40 text-slate-300 hover:bg-white/10'
                          }`}
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <div className="mb-1.5 text-[11px] font-semibold text-slate-300">
                      Route Calculation
                    </div>
                    <div className="grid grid-cols-2 gap-1.5">
                      {(
                        [
                          ['fastest', 'Fastest'],
                          ['shortest', 'Shortest'],
                        ] as const
                      ).map(([pref, label]) => (
                        <button
                          key={pref}
                          type="button"
                          onClick={() => onUpdateSettings({ routePreference: pref })}
                          className={`rounded-lg py-2 text-[11px] font-bold uppercase ${
                            (settings.routePreference ?? 'fastest') === pref
                              ? 'bg-emerald-500 text-slate-950'
                              : 'bg-black/40 text-slate-300 hover:bg-white/10'
                          }`}
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                <div>
                  <div className="mb-1.5 text-[11px] font-semibold text-slate-300">
                    Minimap Size
                  </div>
                  <div className="grid grid-cols-3 gap-1.5">
                    {(['small', 'medium', 'large'] as const).map((sz) => (
                      <button
                        key={sz}
                        type="button"
                        onClick={() => onUpdateSettings({ minimapSize: sz })}
                        className={`rounded-lg py-2 text-[11px] font-bold uppercase ${
                          (settings.minimapSize ?? 'medium') === sz
                            ? 'bg-cyan-500 text-slate-950'
                            : 'bg-black/40 text-slate-300 hover:bg-white/10'
                        }`}
                      >
                        {sz}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex flex-col gap-2.5 border-t border-white/10 pt-3">
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateSettings({
                        voiceGuidanceEnabled: !(settings.voiceGuidanceEnabled ?? true),
                      })
                    }
                    className="flex w-full items-center justify-between rounded-lg border border-white/10 bg-black/30 px-3.5 py-2.5 text-xs font-semibold text-white"
                  >
                    <span>Voice Turn Guidance</span>
                    <span
                      className={
                        (settings.voiceGuidanceEnabled ?? true)
                          ? 'text-emerald-400'
                          : 'text-slate-400'
                      }
                    >
                      {(settings.voiceGuidanceEnabled ?? true) ? 'ON' : 'OFF'}
                    </span>
                  </button>

                  <div>
                    <div className="mb-1.5 flex justify-between text-[11px] font-semibold text-slate-300">
                      <span>Voice & Chime Volume</span>
                      <span className="font-mono-num text-cyan-400">
                        {Math.round((settings.voiceGuidanceVolume ?? 0.8) * 100)}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={1}
                      step={0.05}
                      value={settings.voiceGuidanceVolume ?? 0.8}
                      onChange={(e) =>
                        onUpdateSettings({ voiceGuidanceVolume: Number(e.target.value) })
                      }
                      className="w-full accent-cyan-500"
                    />
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export const RaceResultModal: React.FC<{
  standings: RaceTelemetrySnapshot['standings'];
  coinsAwarded: number;
  xpAwarded: number;
  unlockedVehicleId?: string;
  bonusClaimed: boolean;
  onClaimAdBonus: () => void;
  onRaceAgain: () => void;
  onOpenGarage: () => void;
  onReturnMenu: () => void;
}> = ({
  standings,
  coinsAwarded,
  xpAwarded,
  unlockedVehicleId,
  bonusClaimed,
  onClaimAdBonus,
  onRaceAgain,
  onOpenGarage,
  onReturnMenu,
}) => {
  const playerRow = standings.find((s) => s.isPlayer);
  const unlockedCar = unlockedVehicleId
    ? VEHICLE_CATALOG.find((v) => v.vehicleId === unlockedVehicleId)
    : null;

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-black/85 p-4">
      <div className="w-full max-w-xl rounded-2xl border border-cyan-500/30 bg-[#080c15] p-6 shadow-2xl">
        <div className="text-center">
          <div className="text-xs font-bold uppercase tracking-[0.25em] text-cyan-400">
            Official Race Classification
          </div>
          <h2 className="mt-1 font-display text-3xl font-bold uppercase text-white">
            {playerRow?.position === 1 ? 'Victory!' : `Finished P${playerRow?.position ?? 1}`}
          </h2>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-3">
          <div className="rounded-xl border border-orange-500/30 bg-orange-950/20 p-3 text-center">
            <div className="text-[10px] font-bold uppercase text-orange-300">Earned Credits</div>
            <div className="font-mono-num text-2xl font-bold text-orange-400">
              +{coinsAwarded} CR
            </div>
          </div>
          <div className="rounded-xl border border-cyan-500/30 bg-cyan-950/20 p-3 text-center">
            <div className="text-[10px] font-bold uppercase text-cyan-300">Driver XP</div>
            <div className="font-mono-num text-2xl font-bold text-cyan-400">
              +{xpAwarded} XP
            </div>
          </div>
        </div>

        {unlockedCar && (
          <div className="mt-3 flex items-center justify-center gap-2 rounded-xl border border-emerald-500/40 bg-emerald-950/25 p-3 text-center text-xs font-bold text-emerald-300">
            <Sparkles className="h-4 w-4" />
            New Vehicle Unlocked:{' '}
            {unlockedCar.manufacturer === unlockedCar.model
              ? unlockedCar.model
              : `${unlockedCar.manufacturer} ${unlockedCar.model}`}
            !
          </div>
        )}

        <div className="carbon-scroll mt-4 max-h-48 space-y-1.5 overflow-y-auto">
          {standings.map((row) => (
            <div
              key={row.id}
              className={`flex items-center justify-between rounded-lg px-3.5 py-2 text-xs ${
                row.isPlayer
                  ? 'border border-cyan-500/50 bg-cyan-950/30 text-white'
                  : 'bg-white/5 text-slate-300'
              }`}
            >
              <div className="flex items-center gap-2.5">
                <span className="font-mono-num font-bold text-cyan-400">P{row.position}</span>
                <span className="font-semibold">{row.label}</span>
              </div>
              <span className="font-mono-num">{formatRaceTime(row.finishTimeMs)}</span>
            </div>
          ))}
        </div>

        <div className="mt-5 flex flex-col gap-2">
          {!bonusClaimed && (
            <button
              type="button"
              onClick={onClaimAdBonus}
              className="flex w-full items-center justify-center gap-2 rounded-xl border border-cyan-400/50 bg-cyan-500/15 py-2.5 text-xs font-bold uppercase tracking-wider text-cyan-300 hover:bg-cyan-500/25"
            >
              <Tv className="h-4 w-4" />
              Watch Sponsor Ad for +350 Bonus CR
            </button>
          )}
          <div className="grid grid-cols-3 gap-2">
            <button
              type="button"
              onClick={onRaceAgain}
              className="rounded-xl bg-gradient-to-r from-cyan-500 to-sky-600 py-3 text-xs font-bold uppercase tracking-wider text-slate-950 hover:from-cyan-400 hover:to-sky-500"
            >
              Race Again
            </button>
            <button
              type="button"
              onClick={onOpenGarage}
              className="rounded-xl border border-white/15 bg-white/5 py-3 text-xs font-bold uppercase tracking-wider text-white hover:bg-white/10"
            >
              Garage
            </button>
            <button
              type="button"
              onClick={onReturnMenu}
              className="rounded-xl border border-white/15 bg-transparent py-3 text-xs font-bold uppercase tracking-wider text-slate-300 hover:bg-white/5"
            >
              Main Menu
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
