import React, { useState, useEffect, useRef, useMemo } from 'react';
import { 
  Trophy, 
  Users, 
  UserPlus, 
  Play, 
  CheckCircle2, 
  RotateCcw, 
  Flame,
  Crown,
  Sparkles,
  UserCheck,
  UserX,
  Trash2,
  ListOrdered,
  LogOut,
  X,
  Printer,
  Clock,
  Link,
  Unlink,
  LayoutGrid,
  Upload,
  ClipboardPaste,
  Edit2,
  Check,
  Layers,
  GitBranch,
  History,
  Repeat,
  Medal,
  TrendingUp,
  Filter,
  Search,
  Activity,
  ShieldAlert,
  Lock,
  User,
  Image as ImageIcon,
  CircleDot,
  Volume2,
  Maximize2,
  Minimize2,
  QrCode,
} from 'lucide-react';

// --- DYNAMIC COURT / LEVEL BADGE COLOR HELPER (DISTINCT COLOR PER LEVEL) ---
const LEVEL_BADGE_STYLES = [
  'bg-amber-100 text-amber-900 border-amber-300',
  'bg-cyan-100 text-cyan-900 border-cyan-300',
  'bg-emerald-100 text-emerald-900 border-emerald-300',
  'bg-purple-100 text-purple-900 border-purple-300',
  'bg-rose-100 text-rose-900 border-rose-300',
  'bg-blue-100 text-blue-900 border-blue-300',
  'bg-indigo-100 text-indigo-900 border-indigo-300',
  'bg-orange-100 text-orange-900 border-orange-300',
  'bg-teal-100 text-teal-900 border-teal-300',
  'bg-fuchsia-100 text-fuchsia-900 border-fuchsia-300',
  'bg-lime-100 text-lime-900 border-lime-300',
  'bg-pink-100 text-pink-900 border-pink-300',
  'bg-sky-100 text-sky-900 border-sky-300',
  'bg-violet-100 text-violet-900 border-violet-300',
  'bg-yellow-100 text-yellow-900 border-yellow-300',
  'bg-red-100 text-red-900 border-red-300',
  'bg-green-100 text-green-900 border-green-300',
  'bg-stone-200 text-stone-900 border-stone-400',
  'bg-zinc-200 text-zinc-900 border-zinc-400',
  'bg-neutral-200 text-neutral-900 border-neutral-400',
  'bg-amber-200 text-amber-950 border-amber-400',
  'bg-cyan-200 text-cyan-950 border-cyan-400',
  'bg-emerald-200 text-emerald-950 border-emerald-400',
  'bg-purple-200 text-purple-950 border-purple-400',
  'bg-rose-200 text-rose-950 border-rose-400',
];

const getCourtLevelBadgeStyle = (value) => {
  const num = Math.max(1, parseInt(value, 10) || 1);
  return LEVEL_BADGE_STYLES[(num - 1) % LEVEL_BADGE_STYLES.length];
};

// Custom Logo Component
function PBLLogo({ className = "w-20 h-20" }) {
  return (
    <div className={`${className} shrink-0 overflow-hidden rounded-xl flex items-center justify-center bg-gray-100 border border-gray-200`}>
      <img 
        src="./logo.jfif" 
        alt="PBL Queueing Logo" 
        className="w-full h-full object-cover"
      />
    </div>
  );
}

// --- COMPETITIVE RATING & REPLAY HELPERS ---
const DEFAULT_RATING = 1200;

const getKFactor = (gamesPlayed = 0) => {
  if (gamesPlayed < 5) return 32;
  if (gamesPlayed < 15) return 24;
  return 16;
};

const clamp01 = (v) => Math.max(0, Math.min(1, v));

const computeEloDelta = (playerRating, oppAvgRating, isWinner, gamesPlayed = 0) => {
  const expected = 1 / (1 + Math.pow(10, (oppAvgRating - playerRating) / 400));
  const score = isWinner ? 1 : 0;
  const k = getKFactor(gamesPlayed);
  const rawDelta = k * (score - expected);
  if (isWinner && expected < 0.5) {
    const upsetBoost = Math.min(1.25, 1 + (0.5 - expected) * 0.6);
    return rawDelta * upsetBoost;
  }
  return rawDelta;
};

const rebuildCompetitiveStats = (baseRoster, historyData = [], totalLevels = 5, mode = 'smart_ladder', defaultLevel = 1) => {
  const sortedMatches = [...historyData].sort((a, b) => (a.timestamp || 0) - (b.timestamp || 0));

  const stateMap = new Map();
  baseRoster.forEach((p) => {
    const initLvl = p.startLevel || p.level || defaultLevel || 1;
    stateMap.set(p.id, {
      ...p,
      gamesPlayed: 0,
      wins: 0,
      losses: 0,
      winStreak: 0,
      lossStreak: 0,
      level: initLvl,
      startLevel: initLvl,
      rating: DEFAULT_RATING + (initLvl - 1) * 35,
      headToHead: {},
      sosSamples: [],
      scheduleStrength: 0,
    });
  });

  sortedMatches.forEach((match) => {
    const teamAIds = match.teamAPlayerIds || [];
    const teamBIds = match.teamBPlayerIds || [];
    if (teamAIds.length === 0 || teamBIds.length === 0) return;

    const winners = match.winningTeam === 'A' ? teamAIds : teamBIds;
    const losers = match.winningTeam === 'A' ? teamBIds : teamAIds;

    const avgRating = (ids) => {
      const vals = ids.map((id) => stateMap.get(id)?.rating ?? DEFAULT_RATING);
      return vals.reduce((s, v) => s + v, 0) / Math.max(1, vals.length);
    };

    const teamARating = avgRating(teamAIds);
    const teamBRating = avgRating(teamBIds);
    const winnerOppAvg = match.winningTeam === 'A' ? teamBRating : teamARating;
    const loserOppAvg = match.winningTeam === 'A' ? teamARating : teamBRating;

    const deltas = new Map();
    winners.forEach((id) => {
      const st = stateMap.get(id);
      if (!st) return;
      deltas.set(id, { isWinner: true, dR: computeEloDelta(st.rating, winnerOppAvg, true, st.gamesPlayed) });
    });
    losers.forEach((id) => {
      const st = stateMap.get(id);
      if (!st) return;
      deltas.set(id, { isWinner: false, dR: computeEloDelta(st.rating, loserOppAvg, false, st.gamesPlayed) });
    });

    const isIndep = (match.queueMode || mode) === 'independent' || (match.queueMode || mode) === 'smart_ladder';
    const avgWinLvl = winners.reduce((s, id) => s + (stateMap.get(id)?.level || defaultLevel || 1), 0) / Math.max(1, winners.length);
    const avgLoseLvl = losers.reduce((s, id) => s + (stateMap.get(id)?.level || defaultLevel || 1), 0) / Math.max(1, losers.length);
    const levelGap = avgLoseLvl - avgWinLvl;

    stateMap.forEach((st, id) => {
      const info = deltas.get(id);
      if (!info) return;

      const nextWinStreak = info.isWinner ? st.winStreak + 1 : 0;
      const nextLossStreak = info.isWinner ? 0 : st.lossStreak + 1;
      let nextLevel = st.level;

      if (isIndep) {
        if ((match.queueMode || mode) === 'smart_ladder') {
          if (info.isWinner) {
            const bonus = levelGap >= 2 || nextWinStreak >= 3 ? 2 : 1;
            nextLevel = Math.min(totalLevels, st.level + bonus);
          } else {
            const drop = levelGap <= -2 || nextLossStreak >= 3 ? 2 : 1;
            nextLevel = Math.max(1, st.level - drop);
          }
        } else {
          const base = match.level || st.level;
          nextLevel = info.isWinner ? Math.min(totalLevels, base + 1) : Math.max(1, base - 1);
        }
      }

      const oppStrengthNorm = clamp01(((info.isWinner ? winnerOppAvg : loserOppAvg) - 1000) / 400);
      const nextSosSamples = [...st.sosSamples, oppStrengthNorm];

      const nextH2H = { ...st.headToHead };
      if (info.isWinner) {
        losers.forEach((lId) => {
          const cur = nextH2H[lId] || { winsAgainst: 0, totalAgainst: 0 };
          nextH2H[lId] = { winsAgainst: cur.winsAgainst + 1, totalAgainst: cur.totalAgainst + 1 };
        });
      } else {
        winners.forEach((wId) => {
          const cur = nextH2H[wId] || { winsAgainst: 0, totalAgainst: 0 };
          nextH2H[wId] = { winsAgainst: cur.winsAgainst, totalAgainst: cur.totalAgainst + 1 };
        });
      }

      stateMap.set(id, {
        ...st,
        gamesPlayed: st.gamesPlayed + 1,
        wins: st.wins + (info.isWinner ? 1 : 0),
        losses: st.losses + (info.isWinner ? 0 : 1),
        winStreak: nextWinStreak,
        lossStreak: nextLossStreak,
        level: nextLevel,
        rating: Math.max(800, Math.min(1800, st.rating + info.dR)),
        headToHead: nextH2H,
        sosSamples: nextSosSamples,
      });
    });
  });

  const allPlayers = Array.from(stateMap.values());
  const sosValues = allPlayers.filter((p) => p.sosSamples.length > 0).map((p) => p.sosSamples.reduce((a, b) => a + b, 0) / p.sosSamples.length);
  const sosMean = sosValues.length > 0 ? sosValues.reduce((a, b) => a + b, 0) / sosValues.length : 0.5;

  return baseRoster.map((orig) => {
    const st = stateMap.get(orig.id);
    if (!st) return orig;
    const rawSos = st.sosSamples.length > 0 ? st.sosSamples.reduce((a, b) => a + b, 0) / st.sosSamples.length : 0;
    const sosNorm = st.gamesPlayed > 0 ? clamp01(0.5 + (rawSos - sosMean) * 1.5) : 0;
    return {
      ...orig,
      gamesPlayed: st.gamesPlayed,
      wins: st.wins,
      losses: st.losses,
      winStreak: st.winStreak,
      lossStreak: st.lossStreak,
      level: st.level,
      startLevel: st.startLevel,
      rating: Math.round(st.rating),
      headToHead: st.headToHead,
      scheduleStrength: Math.round(sosNorm * 100),
    };
  });
};

// --- SCHEDULE STRENGTH (SoS) CALCULATION HELPER ---
const calculateScheduleStrength = (playerId, rosterData, historyData, totalLevels = 5, mode = 'smart_ladder') => {
  const opponentIds = new Set();

  historyData.forEach(match => {
    const isTeamA = (match.teamAPlayerIds || []).includes(playerId);
    const isTeamB = (match.teamBPlayerIds || []).includes(playerId);

    if (isTeamA) {
      (match.teamBPlayerIds || []).forEach(id => opponentIds.add(id));
    } else if (isTeamB) {
      (match.teamAPlayerIds || []).forEach(id => opponentIds.add(id));
    }
  });

  if (opponentIds.size === 0) return 0;

  let totalOpponentStrength = 0;
  let countedOpponents = 0;

  opponentIds.forEach(oppId => {
    const opp = rosterData.find(p => p.id === oppId);
    if (opp && opp.gamesPlayed > 0) {
      const oppWinRate = opp.wins / opp.gamesPlayed;
      if (mode === 'smart_ladder') {
        const oppLevelRatio = totalLevels > 1
          ? Math.max(0, Math.min(1, ((opp.level || 1) - 1) / (totalLevels - 1)))
          : 0.5;
        totalOpponentStrength += (oppWinRate * 0.75) + (oppLevelRatio * 0.25);
      } else {
        totalOpponentStrength += oppWinRate;
      }
      countedOpponents++;
    }
  });

  if (countedOpponents === 0) return 0;
  return Math.round((totalOpponentStrength / countedOpponents) * 100);
};

// --- WILSON SCORE LOWER BOUND HELPER (SMART LADDER) ---
const calculateWilsonScoreLowerBound = (wins, totalGames, z = 1.28) => {
  if (!totalGames || totalGames <= 0) return 0;
  const n = totalGames;
  const p = Math.max(0, Math.min(1, (wins || 0) / n));
  const z2 = z * z;
  const numerator =
    p +
    z2 / (2 * n) -
    z * Math.sqrt((p * (1 - p) + z2 / (4 * n)) / n);
  const denominator = 1 + z2 / n;
  return Math.max(0, numerator / denominator);
};

// --- CORE BAYESIAN, WILSON & COMPETITIVE RATING CALCULATOR ---
const calculateAdvancedPlayerMetrics = (player, matchHistory = [], mode = 'smart_ladder', totalLevels = 5, ratingBounds = { min: 1050, max: 1450 }) => {
  const games = player.gamesPlayed || 0;
  const wins = player.wins || 0;
  const rawWinRate = games > 0 ? (wins / games) : 0;

  const m = 4;
  const mu = 0.50;
  const bayesianWinRate = (wins + (m * mu)) / (games + m);

  const wilsonScore = calculateWilsonScoreLowerBound(wins, games, 1.28);

  const rating = player.rating ?? DEFAULT_RATING;
  const span = Math.max(1, ratingBounds.max - ratingBounds.min);
  const ratingNorm = clamp01((rating - ratingBounds.min) / span);
  const sampleRamp = Math.min(1, games / 5);
  const sosNorm = clamp01((player.scheduleStrength || 0) / 100);
  const levelScore = totalLevels > 1
    ? clamp01(((player.level || 1) - 1) / (totalLevels - 1))
    : 0;

  let finalScore;
  if (mode === 'smart_ladder') {
    const weightedRating = ratingNorm * sampleRamp;
    finalScore = (weightedRating * 0.45) + (wilsonScore * 0.25) + (levelScore * 0.15) + (sosNorm * 0.15);
  } else {
    const sosBonus = sosNorm * 0.15;
    const k = 0.25;
    const participationMultiplier = 1 - Math.exp(-k * games);
    finalScore = (rawWinRate * 0.45) + (bayesianWinRate * participationMultiplier * 0.40) + sosBonus;
  }

  const MIN_GAMES_THRESHOLD = 5;
  const isQualified = games >= MIN_GAMES_THRESHOLD;

  const waitDurationSec = player.checkedInAt ? Math.max(0, Math.floor((Date.now() - player.checkedInAt) / 1000)) : 0;
  const totalWaitSec = (player.totalWaitTimeSec || 0) + waitDurationSec;
  const avgWaitTimeSec = games > 0 ? Math.round(totalWaitSec / games) : 0;

  return {
    rawWinRate,
    bayesianWinRate,
    wilsonScore,
    ratingNorm,
    finalScore,
    isQualified,
    avgWaitTimeSec
  };
};

// ---- Google Sheets sync: paste your Apps Script Web App URL here ----
const SHEET_URL = (typeof import.meta !== 'undefined' && import.meta.env && import.meta.env.VITE_SHEET_URL) || 'PASTE_YOUR_WEB_APP_URL_HERE';
const SHEET_ENABLED = SHEET_URL.startsWith('https://');
const SHEET_SECRET = (typeof import.meta !== 'undefined' && import.meta.env && import.meta.env.VITE_SHEET_SECRET) || '1f8c4b7a93e2d605f1a8c3b9e7d24a0f6c5b8e1d3a9f7c2b4e6d8a0f1c3b5e7d';

const PUBLIC_VIEW_URL = () => `${window.location.origin}${window.location.pathname}?view=public&k=queue2026`;

export default function App() {
  const [isLoggedIn, setIsLoggedIn] = useState(() => {
    return JSON.parse(localStorage.getItem('pickleq_is_logged_in') || 'false');
  });
  const [loginUsername, setLoginUsername] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [loginError, setLoginError] = useState('');

  const [activeTab, setActiveTab] = useState('courts'); 
  const [now, setNow] = useState(Date.now()); 
  const [leaderboardFilter, setLeaderboardFilter] = useState('all');
  const [leaderboardSearch, setLeaderboardSearch] = useState('');

  const [checkedInSearch, setCheckedInSearch] = useState('');
  const [poolSearch, setPoolSearch] = useState('');
  const [playerSearchQuery, setPlayerSearchQuery] = useState('');
  const [inspectedPlayerId, setInspectedPlayerId] = useState(null);

  const [queueMode, setQueueMode] = useState(() => {
    return localStorage.getItem('pickleq_queue_mode') || 'smart_ladder';
  });

  const [totalCourtCount, setTotalCourtCount] = useState(() => {
    return parseInt(localStorage.getItem('pickleq_court_count') || '3', 10);
  });

  const [totalLevelCount, setTotalLevelCount] = useState(() => {
    return parseInt(localStorage.getItem('pickleq_level_count') || '5', 10);
  });

  const [defaultCheckInLevel, setDefaultCheckInLevel] = useState(() => {
    const saved = localStorage.getItem('pickleq_default_checkin_level');
    if (saved) return Math.max(1, parseInt(saved, 10));
    return 1;
  });

  const [sessionActive, setSessionActive] = useState(() => {
    return JSON.parse(localStorage.getItem('pickleq_session_active') || 'false');
  });

  const [showSummaryModal, setShowSummaryModal] = useState(false);
  const [eventHistory, setEventHistory] = useState(() => {
    try { return JSON.parse(localStorage.getItem('pickleq_event_history') || '[]'); } catch (e) { return []; }
  });
  const [sessionStartedAt, setSessionStartedAt] = useState(() => {
    const v = localStorage.getItem('pickleq_session_started_at');
    return v ? parseInt(v, 10) : null;
  });
  const [selectedEventId, setSelectedEventId] = useState(null);
  const [eventDetailTab, setEventDetailTab] = useState('leaderboard');
  const [isFullscreen, setIsFullscreen] = useState(false);
  const publicView = useMemo(() => {
    const p = new URLSearchParams(window.location.search);
    const k = (p.get('k') || '').toLowerCase();
    return p.get('view') === 'public' && k === 'queue2026';
  }, []);
  const [showImportModal, setShowImportModal] = useState(false);
  const [importTextContent, setImportTextContent] = useState('');
  const [isSavingImage, setIsSavingImage] = useState(false);
  const [showQrModal, setShowQrModal] = useState(false);

  const summaryRef = useRef(null);

  const [editingCourtId, setEditingCourtId] = useState(null);
  const [tempCourtName, setTempCourtName] = useState('');

  // Swap pairs state for Match Logs & Active Courts
  const [swappingMatchId, setSwappingMatchId] = useState(null);
  const [swapSelection, setSwapSelection] = useState({ aIdx: 0, bIdx: 0 });
  const [swappingCourtId, setSwappingCourtId] = useState(null);
  const [courtSwapSelection, setCourtSwapSelection] = useState({ aIdx: 0, bIdx: 0 });

  const [partnerP1, setPartnerP1] = useState('');
  const [partnerP2, setPartnerP2] = useState('');

  const [courts, setCourts] = useState(() => {
    const saved = localStorage.getItem('pickleq_courts');
    if (saved) return JSON.parse(saved);
    return Array.from({ length: totalCourtCount }, (_, i) => ({
      id: i + 1,
      name: `Court 0${i + 1}`,
      teamA: [],
      teamB: [],
      firstServe: null,
      isLive: false,
      startTime: null,
      totalPlayTimeSec: 0
    }));
  });

  const [roster, setRoster] = useState(() => {
    const saved = localStorage.getItem('pickleq_roster');
    if (saved) return JSON.parse(saved);
    return [
      { id: '1', name: 'Alex Rivera', gamesPlayed: 6, wins: 5, losses: 1, winStreak: 3, lossStreak: 0, level: 1, startLevel: 1, rating: DEFAULT_RATING, assignedCourt: 1, courtGames: {}, timePlayedSec: 1800, totalWaitTimeSec: 0, isCheckedIn: true, partnerId: '2', checkedInAt: Date.now() - 620000, lastMatchAt: null, headToHead: {}, scheduleStrength: 0 },
      { id: '2', name: 'Jordan Chen', gamesPlayed: 6, wins: 4, losses: 2, winStreak: 1, lossStreak: 0, level: 1, startLevel: 1, rating: DEFAULT_RATING, assignedCourt: 1, courtGames: {}, timePlayedSec: 1800, totalWaitTimeSec: 0, isCheckedIn: true, partnerId: '1', checkedInAt: Date.now() - 510000, lastMatchAt: null, headToHead: {}, scheduleStrength: 0 },
      { id: '3', name: 'Sam Taylor', gamesPlayed: 2, wins: 2, losses: 0, winStreak: 2, lossStreak: 0, level: 1, startLevel: 1, rating: DEFAULT_RATING, assignedCourt: 2, courtGames: {}, timePlayedSec: 600, totalWaitTimeSec: 0, isCheckedIn: true, partnerId: null, checkedInAt: Date.now() - 415000, lastMatchAt: null, headToHead: {}, scheduleStrength: 0 },
      { id: '4', name: 'Morgan Smith', gamesPlayed: 5, wins: 3, losses: 2, winStreak: 0, lossStreak: 0, level: 1, startLevel: 1, rating: DEFAULT_RATING, assignedCourt: 2, courtGames: {}, timePlayedSec: 1500, totalWaitTimeSec: 0, isCheckedIn: true, partnerId: null, checkedInAt: Date.now() - 305000, lastMatchAt: null, headToHead: {}, scheduleStrength: 0 },
      { id: '5', name: 'Chris Lee', gamesPlayed: 1, wins: 1, losses: 0, winStreak: 1, lossStreak: 0, level: 1, startLevel: 1, rating: DEFAULT_RATING, assignedCourt: 3, courtGames: {}, timePlayedSec: 300, totalWaitTimeSec: 0, isCheckedIn: true, partnerId: null, checkedInAt: Date.now() - 210000, lastMatchAt: null, headToHead: {}, scheduleStrength: 0 },
      { id: '6', name: 'Pat Gomez', gamesPlayed: 5, wins: 1, losses: 4, winStreak: 0, lossStreak: 2, level: 1, startLevel: 1, rating: DEFAULT_RATING, assignedCourt: 3, courtGames: {}, timePlayedSec: 1500, totalWaitTimeSec: 0, isCheckedIn: true, partnerId: null, checkedInAt: Date.now() - 95000, lastMatchAt: null, headToHead: {}, scheduleStrength: 0 },
    ];
  });

  const [matchHistory, setMatchHistory] = useState(() => {
    const saved = localStorage.getItem('pickleq_match_history');
    if (saved) return JSON.parse(saved);
    return [];
  });

  const [playerName, setPlayerName] = useState('');
  const [totalMatches, setTotalMatches] = useState(() => {
    return parseInt(localStorage.getItem('pickleq_matches') || '0', 10);
  });

  const fileInputRef = useRef(null);

  const isIndependentCategory = queueMode === 'independent' || queueMode === 'smart_ladder';
  const maxAllowedLevels = queueMode === 'smart_ladder' ? 25 : 10;

  const togglePlayerInspection = (playerId, e) => {
    e?.stopPropagation();
    setInspectedPlayerId(prev => (prev === playerId ? null : playerId));
  };

  const renderPlayerTooltipBadge = (player, isDarkCard = false) => {
    if (inspectedPlayerId !== player.id) return null;
    const partnerName = getPartnerName(player.partnerId);
    return (
      <div
        onClick={(e) => e.stopPropagation()}
        className={`mt-1.5 text-[11px] font-semibold px-2.5 py-1.5 rounded-lg border flex items-center justify-between gap-2 ${
          isDarkCard
            ? 'bg-gray-900 text-cyan-200 border-gray-700'
            : 'bg-cyan-50 text-cyan-900 border-cyan-200'
        }`}
      >
        <span>
          Level {player.level}
          {partnerName ? ` • Partner: ${partnerName}` : player.partnerId ? ' • Linked Partner' : ''}
        </span>
        <button
          type="button"
          onClick={() => setInspectedPlayerId(null)}
          className="text-[10px] underline opacity-75 hover:opacity-100 cursor-pointer"
        >
          Hide
        </button>
      </div>
    );
  };

  const handleAnnounceMatch = (court) => {
    if (!('speechSynthesis' in window)) {
      alert("Text-to-speech is not supported in this browser.");
      return;
    }
    window.speechSynthesis.cancel();
    const teamANames = court.teamA.map(p => p.name).join(' and ');
    const teamBNames = court.teamB.map(p => p.name).join(' and ');
    const teamServe = court.firstServe === 'A' ? teamANames : teamBNames;
    const firstServeText = court.firstServe ? `First Serve: ${teamServe}` : '';
    const announcementText = `Attention players: ${teamANames}, versus ${teamBNames}, please proceed to ${court.name}. ${firstServeText} Thank you.`;

    const utterance = new SpeechSynthesisUtterance(announcementText);
    utterance.rate = 0.95;
    utterance.pitch = 1.0;
    window.speechSynthesis.speak(utterance);
  };

  const handleLogin = (e) => {
    e.preventDefault();
    setLoginError('');
    if (loginUsername.trim() === 'admin' && loginPassword === 'pbl2026') {
      setIsLoggedIn(true);
      localStorage.setItem('pickleq_is_logged_in', 'true');
    } else {
      setLoginError('Invalid username or password.');
    }
  };

  const handleLogout = () => {
    setIsLoggedIn(false);
    localStorage.removeItem('pickleq_is_logged_in');
    setLoginPassword('');
  };

  // --- COMPETITIVE RANKING LOGIC (Elo Rating + Confidence Ramp + Wilson + Level + SoS) ---
  const rankedRoster = useMemo(() => {
    const getHeadToHeadWinner = (playerA, playerB) => {
      if (!playerA.headToHead || !playerB.headToHead) return 0;
      const recordAtoB = playerA.headToHead[playerB.id];
      const recordBtoA = playerB.headToHead[playerA.id];
      const winsA = recordAtoB ? recordAtoB.winsAgainst : 0;
      const winsB = recordBtoA ? recordBtoA.winsAgainst : 0;

      if (winsA > winsB) return -1;
      if (winsB > winsA) return 1;
      return 0;
    };

    const getLevelClimb = (player) => (player.level || 1) - (player.startLevel || player.level || 1);

    const eligibleBase = roster.filter((p) => p.isCheckedIn || p.gamesPlayed > 0);
    const ratings = eligibleBase.map((p) => p.rating ?? DEFAULT_RATING);
    const ratingBounds = ratings.length > 0
      ? { min: Math.min(...ratings, 1050), max: Math.max(...ratings, 1350) }
      : { min: 1050, max: 1350 };

    const eligibleRoster = eligibleBase.map(player => {
      const metrics = calculateAdvancedPlayerMetrics(player, matchHistory, queueMode, totalLevelCount, ratingBounds);
      return { ...player, ...metrics, levelClimb: getLevelClimb(player) };
    });

    const sorted = [...eligibleRoster].sort((a, b) => {
      if (a.isQualified !== b.isQualified) {
        return a.isQualified ? -1 : 1;
      }

      if (queueMode === 'dependent') {
        const courtA = a.assignedCourt || totalCourtCount;
        const courtB = b.assignedCourt || totalCourtCount;
        if (courtA !== courtB) return courtA - courtB;
        if (Math.abs(a.finalScore - b.finalScore) > 0.0001) return b.finalScore - a.finalScore;
        if (Math.abs(a.rawWinRate - b.rawWinRate) > 0.0001) return b.rawWinRate - a.rawWinRate;
        if (a.gamesPlayed !== b.gamesPlayed) return b.gamesPlayed - a.gamesPlayed;
        const sosA = a.scheduleStrength || 0;
        const sosB = b.scheduleStrength || 0;
        if (sosA !== sosB) return sosB - sosA;
        const h2h = getHeadToHeadWinner(a, b);
        if (h2h !== 0) return h2h;
        return (b.level || 1) - (a.level || 1);
      } else if (queueMode === 'smart_ladder') {
        if (Math.abs(a.finalScore - b.finalScore) > 0.0001) return b.finalScore - a.finalScore;
        if ((b.rating ?? DEFAULT_RATING) !== (a.rating ?? DEFAULT_RATING)) return (b.rating ?? DEFAULT_RATING) - (a.rating ?? DEFAULT_RATING);
        if ((b.level || 1) !== (a.level || 1)) return (b.level || 1) - (a.level || 1);
        if (b.levelClimb !== a.levelClimb) return b.levelClimb - a.levelClimb;
        const sosA = a.scheduleStrength || 0;
        const sosB = b.scheduleStrength || 0;
        if (sosA !== sosB) return sosB - sosA;
        const h2h = getHeadToHeadWinner(a, b);
        if (h2h !== 0) return h2h;
        if (Math.abs(a.rawWinRate - b.rawWinRate) > 0.0001) return b.rawWinRate - a.rawWinRate;
        return (b.gamesPlayed || 0) - (a.gamesPlayed || 0);
      } else {
        if (b.level !== a.level) return b.level - a.level;
        if (Math.abs(a.rawWinRate - b.rawWinRate) > 0.0001) return b.rawWinRate - a.rawWinRate;
        if (Math.abs(a.finalScore - b.finalScore) > 0.0001) return b.finalScore - a.finalScore;
        if (a.gamesPlayed !== b.gamesPlayed) return b.gamesPlayed - a.gamesPlayed;
        const sosA = a.scheduleStrength || 0;
        const sosB = b.scheduleStrength || 0;
        if (sosA !== sosB) return sosB - sosA;
        return getHeadToHeadWinner(a, b);
      }
    });

    let currentRank = 1;
    return sorted.map((player, index, arr) => {
      if (index > 0) {
        const prev = arr[index - 1];
        const prevCourt = prev.assignedCourt || totalCourtCount;
        const currCourt = player.assignedCourt || totalCourtCount;

        const isDifferent = queueMode === 'dependent'
          ? (prev.isQualified !== player.isQualified || prevCourt !== currCourt || Math.abs(prev.finalScore - player.finalScore) > 0.0001 || (prev.scheduleStrength || 0) !== (player.scheduleStrength || 0) || getHeadToHeadWinner(prev, player) !== 0 || prev.level !== player.level)
          : queueMode === 'smart_ladder'
          ? (prev.isQualified !== player.isQualified || Math.abs(prev.finalScore - player.finalScore) > 0.0001 || (prev.rating ?? DEFAULT_RATING) !== (player.rating ?? DEFAULT_RATING) || prev.level !== player.level || (prev.scheduleStrength || 0) !== (player.scheduleStrength || 0) || getHeadToHeadWinner(prev, player) !== 0)
          : (prev.isQualified !== player.isQualified || prev.level !== player.level || Math.abs(prev.finalScore - player.finalScore) > 0.0001 || (prev.scheduleStrength || 0) !== (player.scheduleStrength || 0) || getHeadToHeadWinner(prev, player) !== 0);

        if (isDifferent) {
          currentRank += 1;
        }
      }
      return { ...player, calculatedRank: currentRank };
    });
  }, [roster, queueMode, totalCourtCount, totalLevelCount, matchHistory]);

  const leaderboardTop = useMemo(() => rankedRoster.filter(p => p.gamesPlayed > 0).slice(0, 10), [rankedRoster]);
  const leaderboardFull = useMemo(() => rankedRoster.filter(p => p.gamesPlayed > 0), [rankedRoster]);
  const qualifiedRoster = useMemo(() => rankedRoster.filter(p => p.isQualified), [rankedRoster]);

  const podiumData = useMemo(() => {
    const rank1 = qualifiedRoster.filter(p => p.calculatedRank === 1);
    const rank2 = qualifiedRoster.filter(p => p.calculatedRank === 2);
    const rank3 = qualifiedRoster.filter(p => p.calculatedRank === 3);
    return { rank1, rank2, rank3, hasPodium: rank1.length > 0 };
  }, [qualifiedRoster]);

  const filteredLeaderboard = useMemo(() => {
    return rankedRoster.filter(player => {
      const matchesFilter = leaderboardFilter === 'checkedIn' ? player.isCheckedIn : true;
      const matchesSearch = player.name.toLowerCase().includes(leaderboardSearch.toLowerCase());
      return matchesFilter && matchesSearch;
    });
  }, [rankedRoster, leaderboardFilter, leaderboardSearch]);

  const searchedPlayerMatches = useMemo(() => {
    if (!playerSearchQuery.trim()) return { player: null, matches: [] };
    const query = playerSearchQuery.trim().toLowerCase();
    const targetPlayer = roster.find(p => p.name.toLowerCase().includes(query));
    if (!targetPlayer) return { player: null, matches: [] };

    const matches = matchHistory.filter(m => 
      (m.teamAPlayerIds || []).includes(targetPlayer.id) || (m.teamBPlayerIds || []).includes(targetPlayer.id)
    );

    return { player: targetPlayer, matches };
  }, [playerSearchQuery, roster, matchHistory]);

  const activeCourtPlayerIds = useMemo(() => new Set(
    courts.flatMap((c) => [...c.teamA, ...c.teamB].map((p) => p.id))
  ), [courts]);

  const checkedInQueue = useMemo(() => roster.filter(
    (p) => p.isCheckedIn && !activeCourtPlayerIds.has(p.id)
  ), [roster, activeCourtPlayerIds]);

  useEffect(() => localStorage.setItem('pickleq_queue_mode', queueMode), [queueMode]);
  useEffect(() => localStorage.setItem('pickleq_court_count', totalCourtCount.toString()), [totalCourtCount]);
  useEffect(() => localStorage.setItem('pickleq_level_count', totalLevelCount.toString()), [totalLevelCount]);
  useEffect(() => localStorage.setItem('pickleq_default_checkin_level', defaultCheckInLevel.toString()), [defaultCheckInLevel]);
  useEffect(() => localStorage.setItem('pickleq_session_active', JSON.stringify(sessionActive)), [sessionActive]);
  useEffect(() => localStorage.setItem('pickleq_courts', JSON.stringify(courts)), [courts]);
  useEffect(() => localStorage.setItem('pickleq_roster', JSON.stringify(roster)), [roster]);
  useEffect(() => localStorage.setItem('pickleq_matches', totalMatches.toString()), [totalMatches]);
  useEffect(() => localStorage.setItem('pickleq_match_history', JSON.stringify(matchHistory)), [matchHistory]);
  useEffect(() => localStorage.setItem('pickleq_event_history', JSON.stringify(eventHistory)), [eventHistory]);
  useEffect(() => {
    if (sessionStartedAt) localStorage.setItem('pickleq_session_started_at', String(sessionStartedAt));
    else localStorage.removeItem('pickleq_session_started_at');
  }, [sessionStartedAt]);

  // ---- Google Sheets sync ----
  const [syncStatus, setSyncStatus] = useState(SHEET_ENABLED ? 'loading' : 'off');
  const syncReady = useRef(false);
  const [remoteUpdatedAt, setRemoteUpdatedAt] = useState(null);

  const applyRemoteState = (s) => {
    if (!s || !s.roster) return;
    if (s.queueMode) setQueueMode(s.queueMode);
    if (s.totalCourtCount) setTotalCourtCount(s.totalCourtCount);
    if (s.totalLevelCount) setTotalLevelCount(s.totalLevelCount);
    if (s.defaultCheckInLevel) setDefaultCheckInLevel(s.defaultCheckInLevel);
    setSessionActive(!!s.sessionActive);
    if (s.courts) setCourts(s.courts);
    setRoster(s.roster);
    setTotalMatches(s.totalMatches || 0);
    setMatchHistory(s.matchHistory || []);
    setEventHistory(s.eventHistory || []);
    setSessionStartedAt(s.sessionStartedAt || null);
  };

  useEffect(() => {
    if (!SHEET_ENABLED || publicView) return;
    fetch(`${SHEET_URL}?t=${Date.now()}`)
      .then(r => r.json())
      .then(d => {
        applyRemoteState(d && d.state);
        syncReady.current = true;
        setSyncStatus('saved');
      })
      .catch(() => { syncReady.current = false; setSyncStatus('error'); });
  }, []);

  useEffect(() => {
    if (!SHEET_ENABLED || publicView) return;

    let stopped = false;
    let fails = 0;
    let timer = null;
    let inFlight = false;

    const POLL_OK_MS = 12000;
    const POLL_MAX_MS = 45000;

    const schedule = (ms) => {
      if (stopped) return;
      clearTimeout(timer);
      timer = setTimeout(tick, ms);
    };

    const tick = async () => {
      if (stopped || inFlight) return;
      inFlight = true;
      let delay = POLL_OK_MS;
      try {
        const res = await fetch(`${SHEET_URL}?t=${Date.now()}`, { method: 'GET' });
        const d = await res.json();
        if (d && d.ok && !d.empty && d.state) {
          applyRemoteState(d.state);
          setRemoteUpdatedAt(d.updatedAt || null);
        }
        setSyncStatus('saved');
        fails = 0;
      } catch (e) {
        fails += 1;
        setSyncStatus('error');
        delay = Math.min(POLL_MAX_MS, POLL_OK_MS * Math.pow(1.6, fails));
      } finally {
        inFlight = false;
        schedule(delay);
      }
    };

    tick();
    return () => { stopped = true; clearTimeout(timer); };
  }, [publicView]);

  const publishInFlight = useRef(false);
  const pendingPublish = useRef(null);

  useEffect(() => {
    if (!SHEET_ENABLED || publicView || !syncReady.current) return;

    const state = { queueMode, totalCourtCount, totalLevelCount, defaultCheckInLevel, sessionActive, courts, roster, totalMatches, matchHistory, eventHistory, sessionStartedAt };
    pendingPublish.current = state;
    setSyncStatus('saving');

    const timer = setTimeout(() => {
      if (publishInFlight.current) return;

      const send = (payload) => {
        publishInFlight.current = true;
        fetch(SHEET_URL, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ secret: SHEET_SECRET, state: payload }) })
          .then(r => r.json())
          .then(d => setSyncStatus(d && d.ok ? 'saved' : 'error'))
          .catch(() => setSyncStatus('error'))
          .finally(() => {
            publishInFlight.current = false;
            if (pendingPublish.current && pendingPublish.current !== payload) {
              const next = pendingPublish.current;
              pendingPublish.current = null;
              send(next);
            }
          });
      };

      send(state);
    }, 2500);

    return () => clearTimeout(timer);
  }, [queueMode, totalCourtCount, totalLevelCount, defaultCheckInLevel, sessionActive, courts, roster, totalMatches, matchHistory, eventHistory, sessionStartedAt, publicView]);

  useEffect(() => {
    const interval = setInterval(() => {
      setNow(Date.now());
    }, 1000);
    return () => clearInterval(interval);
  }, []);

  const handleCourtCountChange = (newCount) => {
    const count = Math.max(1, Math.min(10, parseInt(newCount, 10) || 1));
    setTotalCourtCount(count);
    setCourts((prevCourts) => {
      if (count > prevCourts.length) {
        const added = Array.from({ length: count - prevCourts.length }, (_, i) => {
          const newIdx = prevCourts.length + i + 1;
          return {
            id: newIdx,
            name: `Court 0${newIdx}`,
            teamA: [],
            teamB: [],
            firstServe: null,
            isLive: false,
            startTime: null,
            totalPlayTimeSec: 0
          };
        });
        return [...prevCourts, ...added];
      } else {
        return prevCourts.slice(0, count);
      }
    });
  };

  const handleSaveCourtName = (courtId) => {
    if (!tempCourtName.trim()) return;
    setCourts((prev) =>
      prev.map((c) => (c.id === courtId ? { ...c, name: tempCourtName.trim() } : c))
    );
    setEditingCourtId(null);
    setTempCourtName('');
  };

  const handleLinkPartners = (e) => {
    e.preventDefault();
    if (!partnerP1 || !partnerP2 || partnerP1 === partnerP2) {
      alert('Please select two different players to partner up.');
      return;
    }

    setRoster((prev) =>
      prev.map((p) => {
        if (p.id === partnerP1) return { ...p, partnerId: partnerP2 };
        if (p.id === partnerP2) return { ...p, partnerId: partnerP1 };
        return p;
      })
    );

    setPartnerP1('');
    setPartnerP2('');
  };

  const handleUnlinkPartner = (playerId) => {
    const targetPlayer = roster.find((p) => p.id === playerId);
    if (!targetPlayer || !targetPlayer.partnerId) return;

    const partnerId = targetPlayer.partnerId;
    setRoster((prev) =>
      prev.map((p) => (p.id === playerId || p.id === partnerId ? { ...p, partnerId: null } : p))
    );
  };

  const handleToggleSession = () => {
    if (!sessionActive) {
      setSessionActive(true);
      setSessionStartedAt(Date.now());
      setShowSummaryModal(false);
      if (queueMode === 'dependent') {
        setTimeout(() => initializeSnakeDraftAcrossCourts(), 50);
      }
    } else {
      if (window.confirm("End session and generate player stats summary?")) {
        const endedAt = Date.now();
        const snapshot = {
          id: `evt-${endedAt}`,
          name: `Event ${new Date(endedAt).toLocaleDateString()}`,
          startedAt: sessionStartedAt || endedAt,
          endedAt,
          queueMode,
          totalMatches: matchHistory.length,
          leaderboard: rankedRoster
            .filter(p => p.gamesPlayed > 0)
            .map(p => ({
              rank: p.calculatedRank, name: p.name, level: p.level, rating: p.rating ?? DEFAULT_RATING, assignedCourt: p.assignedCourt || null,
              gamesPlayed: p.gamesPlayed, wins: p.wins, losses: p.losses,
              winRate: p.rawWinRate || 0, finalScore: p.finalScore || 0,
              isQualified: !!p.isQualified, timePlayedSec: p.timePlayedSec || 0,
              scheduleStrength: p.scheduleStrength || 0
            })),
          matchHistory: JSON.parse(JSON.stringify(matchHistory))
        };
        setEventHistory(prev => [snapshot, ...prev]);
        setSessionStartedAt(null);
        setSessionActive(false);
        setShowSummaryModal(true);
      }
    }
  };

  const handleSaveSummaryAsImage = async () => {
    if (!summaryRef.current) return;
    try {
      setIsSavingImage(true);
      const { toPng } = await import('html-to-image');
      const dataUrl = await toPng(summaryRef.current, { cacheBust: true, backgroundColor: '#ffffff' });
      const link = document.createElement('a');
      link.download = `pbl-session-summary-${new Date().toISOString().slice(0, 10)}.png`;
      link.href = dataUrl;
      link.click();
    } catch (err) {
      console.error('Failed to generate summary image:', err);
      alert('Could not generate image. Please try printing or screenshotting manually.');
    } finally {
      setIsSavingImage(false);
    }
  };

  const handleAddPlayer = (e) => {
    e.preventDefault();
    if (!playerName.trim()) return;

    const startLvl = defaultCheckInLevel;

    const newPlayer = {
      id: Date.now().toString() + Math.random().toString(36).substring(2, 5),
      name: playerName.trim(),
      gamesPlayed: 0, 
      wins: 0,
      losses: 0,
      winStreak: 0,
      lossStreak: 0,
      level: startLvl,
      startLevel: startLvl,
      rating: DEFAULT_RATING + (startLvl - 1) * 35,
      assignedCourt: 1,
      courtGames: {},
      timePlayedSec: 0,
      totalWaitTimeSec: 0,
      isCheckedIn: false,
      partnerId: null,
      checkedInAt: null,
      lastMatchAt: null,
      headToHead: {},
      scheduleStrength: 0
    };

    setRoster((prev) => [...prev, newPlayer]);
    setPlayerName('');
  };

  const parseAndAddPlayerLines = (rawContent) => {
    const lines = rawContent.split(/\r?\n/);
    const newPlayers = [];
    const startLvl = defaultCheckInLevel;

    lines.forEach((line, index) => {
      const trimmed = line.trim();
      if (!trimmed) return;
      if (index === 0 && (trimmed.toLowerCase().includes('name') || trimmed.toLowerCase().includes('player'))) return;

      const parts = trimmed.split(/[,;\t]+/).map(p => p.trim());
      const name = parts[0];
      if (!name) return;

      newPlayers.push({
        id: Date.now().toString() + Math.random().toString(36).substring(2, 6) + index,
        name: name,
        gamesPlayed: 0,
        wins: 0,
        losses: 0,
        winStreak: 0,
        lossStreak: 0,
        level: startLvl,
        startLevel: startLvl,
        rating: DEFAULT_RATING + (startLvl - 1) * 35,
        assignedCourt: 1,
        courtGames: {},
        timePlayedSec: 0,
        totalWaitTimeSec: 0,
        isCheckedIn: false,
        partnerId: null,
        checkedInAt: null,
        lastMatchAt: null,
        headToHead: {},
        scheduleStrength: 0
      });
    });

    if (newPlayers.length > 0) {
      setRoster((prev) => [...prev, ...newPlayers]);
      alert(`Successfully imported ${newPlayers.length} players at Level ${startLvl}!`);
      setShowImportModal(false);
      setImportTextContent('');
    } else {
      alert("No valid players found to import.");
    }
  };

  const handleFileUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      const content = event.target?.result;
      if (typeof content !== 'string') return;
      parseAndAddPlayerLines(content);
      if (fileInputRef.current) fileInputRef.current.value = '';
    };
    reader.readAsText(file);
  };

  const handleToggleCheckIn = (playerId) => {
    const startLvl = defaultCheckInLevel;
    const nowTs = Date.now();
    setRoster((prev) => {
      const target = prev.find((p) => p.id === playerId);
      if (!target) return prev;

      const nextState = !target.isCheckedIn;
      const partnerId = target.partnerId;

      return prev.map((p) => {
        if (p.id === playerId || (partnerId && p.id === partnerId)) {
          const isFirstCheckIn = nextState && p.gamesPlayed === 0;
          const activeWaitSec = (!nextState && p.checkedInAt)
            ? Math.max(0, Math.floor((nowTs - p.checkedInAt) / 1000))
            : 0;
          const prevWaitSec = p.totalWaitTimeSec || 0;
          const updatedWaitSec = !nextState
            ? Math.max(0, prevWaitSec - Math.min(prevWaitSec, activeWaitSec))
            : prevWaitSec;

          return {
            ...p,
            isCheckedIn: nextState,
            level: isFirstCheckIn ? startLvl : p.level,
            startLevel: isFirstCheckIn ? startLvl : (p.startLevel || p.level || startLvl),
            rating: isFirstCheckIn ? DEFAULT_RATING + (startLvl - 1) * 35 : (p.rating ?? DEFAULT_RATING),
            checkedInAt: nextState ? nowTs : null,
            totalWaitTimeSec: updatedWaitSec
          };
        }
        return p;
      });
    });

    if (queueMode === 'dependent') {
      setTimeout(() => initializeSnakeDraftAcrossCourts(), 50);
    }
  };

  const handleRemoveFromRoster = (playerId) => {
    handleUnlinkPartner(playerId);
    setRoster((prev) => prev.filter((p) => p.id !== playerId));
  };

  // --- SNAKE DRAFT WITH PARTNER-AWARE ADJUSTMENT ---
  const initializeSnakeDraftAcrossCourts = () => {
    const availableQueuePlayers = roster
      .filter((p) => p.isCheckedIn && !activeCourtPlayerIds.has(p.id) && p.gamesPlayed === 0 && (!p.assignedCourt || p.assignedCourt > totalCourtCount))
      .sort((a, b) => {
        const gamesA = a.gamesPlayed || 0;
        const gamesB = b.gamesPlayed || 0;
        if (gamesA === 0 && gamesB > 0) return -1;
        if (gamesA > 0 && gamesB === 0) return 1;
        return (a.checkedInAt || 0) - (b.checkedInAt || 0);
      });

    if (availableQueuePlayers.length === 0) return;

    const courtAssignments = Array.from({ length: totalCourtCount }, () => []);
    let courtIndex = 0;
    let snakeDirection = 1; 
    const processedIds = new Set();

    availableQueuePlayers.forEach((player) => {
      if (processedIds.has(player.id)) return;

      let partner = null;
      if (player.partnerId) {
        partner = availableQueuePlayers.find((p) => p.id === player.partnerId && !processedIds.has(p.id));
      }

      let targetCourtIdx = courtIndex;
      let foundSlot = false;

      for (let attempt = 0; attempt < totalCourtCount; attempt++) {
        const currentCapacity = courtAssignments[targetCourtIdx].length;
        const neededCapacity = partner ? 2 : 1;

        if (currentCapacity + neededCapacity <= 4) {
          foundSlot = true;
          break;
        }

        targetCourtIdx += snakeDirection;
        if (targetCourtIdx >= totalCourtCount) {
          targetCourtIdx = totalCourtCount - 1;
          snakeDirection = -1;
        } else if (targetCourtIdx < 0) {
          targetCourtIdx = 0;
          snakeDirection = 1;
        }
      }

      if (!foundSlot) {
        for (let i = 0; i < totalCourtCount; i++) {
          if (courtAssignments[i].length + (partner ? 2 : 1) <= 4) {
            targetCourtIdx = i;
            foundSlot = true;
            break;
          }
        }
      }

      if (foundSlot) {
        courtAssignments[targetCourtIdx].push(player);
        processedIds.add(player.id);
        if (partner) {
          courtAssignments[targetCourtIdx].push(partner);
          processedIds.add(partner.id);
        }

        courtIndex += snakeDirection;
        if (courtIndex >= totalCourtCount) {
          courtIndex = totalCourtCount - 1;
          snakeDirection = -1;
        } else if (courtIndex < 0) {
          courtIndex = 0;
          snakeDirection = 1;
        }
      }
    });

    setRoster((prev) =>
      prev.map((player) => {
        if (player.gamesPlayed > 0 || player.assignedCourt) return player;
        for (let i = 0; i < totalCourtCount; i++) {
          if (courtAssignments[i].some((p) => p.id === player.id)) {
            return { ...player, assignedCourt: i + 1 };
          }
        }
        return player;
      })
    );
  };

  useEffect(() => {
    if (sessionActive && queueMode === 'dependent') {
      initializeSnakeDraftAcrossCourts();
    }
  }, [totalCourtCount, sessionActive, queueMode]);

  const getQueueForCourtDependent = (courtId) => {
    return checkedInQueue
      .filter((player) => {
        if (player.gamesPlayed === 0) return true;
        return player.assignedCourt === courtId;
      })
      .sort((a, b) => {
        const gamesA = a.gamesPlayed || 0;
        const gamesB = b.gamesPlayed || 0;
        if (gamesA === 0 && gamesB > 0) return -1;
        if (gamesA > 0 && gamesB === 0) return 1;

        const timeA = a.checkedInAt || Date.now();
        const timeB = b.checkedInAt || Date.now();
        if (timeA !== timeB) return timeA - timeB;
        return (b.wins || 0) - (a.wins || 0);
      });
  };

  const getQueueForLevelIndependent = (levelNum) => {
    return roster
      .filter((p) => p.isCheckedIn && !activeCourtPlayerIds.has(p.id) && p.level === levelNum)
      .sort((a, b) => {
        const gamesA = a.gamesPlayed || 0;
        const gamesB = b.gamesPlayed || 0;
        if (gamesA === 0 && gamesB > 0) return -1;
        if (gamesA > 0 && gamesB === 0) return 1;

        const timeA = a.checkedInAt || Date.now();
        const timeB = b.checkedInAt || Date.now();
        if (timeA !== timeB) return timeA - timeB;
        return (b.wins || 0) - (a.wins || 0);
      });
  };

  // --- SINGLE UNIFIED QUEUE FOR COURT-INDEPENDENT (SMART QUEUE + LADDER) ---
  const unifiedSmartQueue = useMemo(() => {
    return roster
      .filter((p) => p.isCheckedIn && !activeCourtPlayerIds.has(p.id))
      .sort((a, b) => {
        const gamesA = a.gamesPlayed || 0;
        const gamesB = b.gamesPlayed || 0;
        if (gamesA === 0 && gamesB > 0) return -1;
        if (gamesA > 0 && gamesB === 0) return 1;

        const timeA = a.checkedInAt || Date.now();
        const timeB = b.checkedInAt || Date.now();
        if (timeA !== timeB) return timeA - timeB;
        const lastA = a.lastMatchAt || 0;
        const lastB = b.lastMatchAt || 0;
        if (lastA !== lastB) return lastA - lastB;
        if (b.level !== a.level) return b.level - a.level;
        return (b.wins || 0) - (a.wins || 0);
      });
  }, [roster, activeCourtPlayerIds]);

  // --- SEPARATE PRIORITY VIEW: 0-GAME / NEWLY CHECKED-IN FIRST, THEN LONGEST WAITING TIME ---
  const longestWaitPriorityQueue = useMemo(() => {
    return [...unifiedSmartQueue];
  }, [unifiedSmartQueue]);

  const formatWaitTime = (checkedInAt) => {
    if (!checkedInAt) return '0m 0s';
    const totalSec = Math.max(0, Math.floor((now - checkedInAt) / 1000));
    const mins = Math.floor(totalSec / 60);
    const secs = totalSec % 60;
    return `${mins}m ${secs}s`;
  };

  const countPastPartnerships = (playerAId, playerBId, history) => {
    let count = 0;
    history.forEach(match => {
      const inTeamA = (match.teamAPlayerIds || []).includes(playerAId) && (match.teamAPlayerIds || []).includes(playerBId);
      const inTeamB = (match.teamBPlayerIds || []).includes(playerAId) && (match.teamBPlayerIds || []).includes(playerBId);
      if (inTeamA || inTeamB) count++;
    });
    return count;
  };

  // --- PAIRS FOUR SELECTED PLAYERS INTO BALANCED TEAMS (LEVEL + RATING/SoS + PARTNER-AWARE) ---
  const pairFourPlayersIntoTeams = (fourPlayers) => {
    if (fourPlayers.length < 4) return { teamA: [], teamB: [], valid: false };
    const topFour = fourPlayers.slice(0, 4);

    const strengthOf = (p) => (p.level || 1) * 10 + ((p.rating ?? DEFAULT_RATING) - DEFAULT_RATING) / 40 + ((p.scheduleStrength || 0) / 100) * 3;
    const byStrength = [...topFour].sort((a, b) => strengthOf(b) - strengthOf(a));

    const candidateConfigs = [
      { teamA: [byStrength[0], byStrength[3]], teamB: [byStrength[1], byStrength[2]] },
      { teamA: [topFour[0], topFour[2]], teamB: [topFour[1], topFour[3]] },
      { teamA: [topFour[0], topFour[3]], teamB: [topFour[1], topFour[2]] },
      { teamA: [topFour[0], topFour[1]], teamB: [topFour[2], topFour[3]] },
    ];

    let bestConfig = null;
    let bestCost = Infinity;

    for (const config of candidateConfigs) {
      let validConfig = true;
      for (const member of topFour) {
        if (member.partnerId) {
          const isInTeamA = config.teamA.some(p => p.id === member.id);
          const partnerInSameTeam = isInTeamA 
            ? config.teamA.some(p => p.id === member.partnerId)
            : config.teamB.some(p => p.id === member.partnerId);
          if (!partnerInSameTeam) validConfig = false;
        }
      }
      if (!validConfig && topFour.some(p => p.partnerId)) continue;

      const repeatCount = 
        countPastPartnerships(config.teamA[0].id, config.teamA[1].id, matchHistory) +
        countPastPartnerships(config.teamB[0].id, config.teamB[1].id, matchHistory);

      const sumA = strengthOf(config.teamA[0]) + strengthOf(config.teamA[1]);
      const sumB = strengthOf(config.teamB[0]) + strengthOf(config.teamB[1]);
      const balanceGap = Math.abs(sumA - sumB);
      const cost = repeatCount * 100 + balanceGap;

      if (cost < bestCost) {
        bestCost = cost;
        bestConfig = { teamA: config.teamA, teamB: config.teamB, valid: true };
      }
    }

    if (!bestConfig) {
      bestConfig = { teamA: [byStrength[0], byStrength[3]], teamB: [byStrength[1], byStrength[2]], valid: true };
    }

    return bestConfig;
  };

  // --- MATCH PAIRING ALGORITHM FOR STANDARD QUEUES ---
  const getNextMatchFromQueue = (queueSource) => {
    if (queueSource.length < 4) return { teamA: [], teamB: [], valid: false };
    return pairFourPlayersIntoTeams(queueSource.slice(0, 4));
  };

  // --- SMART QUEUE + LADDER CANDIDATE MATCHES (TIGHT LEVEL WINDOW + PARTNER DUO GROUPING) ---
  const getCandidateMatchesSmartLadder = () => {
    const candidateMatches = [];
    let remainingQueue = [...unifiedSmartQueue];
    const MAX_SPREAD = 2;
    const LONG_WAIT_SEC = 600;

    while (remainingQueue.length >= 4) {
      const anchor = remainingQueue[0];
      const anchorLvl = anchor.level || defaultCheckInLevel;
      const anchorWaitSec = anchor.checkedInAt ? Math.floor((now - anchor.checkedInAt) / 1000) : 0;

      const selectedFour = [anchor];
      const usedIds = new Set([anchor.id]);

      if (anchor.partnerId) {
        const partner = remainingQueue.find(
          (p) => p.id === anchor.partnerId && !usedIds.has(p.id) && Math.abs((p.level || defaultCheckInLevel) - anchorLvl) <= 1
        );
        if (partner) {
          selectedFour.push(partner);
          usedIds.add(partner.id);
        }
      }

      const others = remainingQueue.filter((p) => !usedIds.has(p.id));
      const tightPool = others.filter((p) => Math.abs((p.level || defaultCheckInLevel) - anchorLvl) <= MAX_SPREAD);
      const candidatePool = (tightPool.length >= 4 - selectedFour.length || anchorWaitSec < LONG_WAIT_SEC) && tightPool.length >= 4 - selectedFour.length
        ? tightPool
        : others;

      const needed = 4 - selectedFour.length;
      const sortedCandidates = [...candidatePool].sort((a, b) => {
        const gamesA = a.gamesPlayed || 0;
        const gamesB = b.gamesPlayed || 0;
        if (gamesA === 0 && gamesB > 0) return -1;
        if (gamesA > 0 && gamesB === 0) return 1;

        const distA = Math.abs((a.level || defaultCheckInLevel) - anchorLvl);
        const distB = Math.abs((b.level || defaultCheckInLevel) - anchorLvl);
        if (distA !== distB) return distA - distB;

        const sosDiff = (b.scheduleStrength || 0) - (a.scheduleStrength || 0);
        if (Math.abs(sosDiff) >= 15) return sosDiff;

        const timeA = a.checkedInAt || Date.now();
        const timeB = b.checkedInAt || Date.now();
        if (timeA !== timeB) return timeA - timeB;

        return (b.level || defaultCheckInLevel) - (a.level || defaultCheckInLevel);
      });

      for (const cand of sortedCandidates) {
        if (selectedFour.length >= 4) break;
        if (usedIds.has(cand.id)) continue;
        selectedFour.push(cand);
        usedIds.add(cand.id);

        if (cand.partnerId && selectedFour.length < 4) {
          const candPartner = remainingQueue.find(
            (p) => p.id === cand.partnerId && !usedIds.has(p.id) && Math.abs((p.level || defaultCheckInLevel) - anchorLvl) <= 1
          );
          if (candPartner) {
            selectedFour.push(candPartner);
            usedIds.add(candPartner.id);
          }
        }
      }

      if (selectedFour.length < 4) break;

      const match = pairFourPlayersIntoTeams(selectedFour);
      if (!match.valid) break;

      const avgLevel = Math.round(selectedFour.reduce((acc, p) => acc + (p.level || defaultCheckInLevel), 0) / 4);
      const minCheckedInAt = Math.min(...selectedFour.map((p) => p.checkedInAt || Date.now()));

      candidateMatches.push({
        level: avgLevel,
        anchorLevel: anchorLvl,
        matchData: match,
        minCheckedInAt
      });

      remainingQueue = remainingQueue.filter((p) => !usedIds.has(p.id));
    }

    return candidateMatches;
  };

  const getPrioritizedCandidateMatchesIndependent = () => {
    if (queueMode === 'smart_ladder') {
      return getCandidateMatchesSmartLadder();
    }

    const candidateMatches = [];

    for (let lvl = 1; lvl <= totalLevelCount; lvl++) {
      let currentLevelQueue = [...getQueueForLevelIndependent(lvl)];

      while (currentLevelQueue.length >= 4) {
        const match = getNextMatchFromQueue(currentLevelQueue);
        if (!match.valid) break;

        const allPlayers = [...match.teamA, ...match.teamB];
        const minCheckedInAt = Math.min(...allPlayers.map((p) => p.checkedInAt || Date.now()));

        candidateMatches.push({
          level: lvl,
          matchData: match,
          minCheckedInAt
        });

        const usedIds = new Set(allPlayers.map(p => p.id));
        currentLevelQueue = currentLevelQueue.filter(p => !usedIds.has(p.id));
      }
    }

    candidateMatches.sort((a, b) => {
      if (a.minCheckedInAt !== b.minCheckedInAt) {
        return a.minCheckedInAt - b.minCheckedInAt;
      }
      return b.level - a.level;
    });

    return candidateMatches;
  };

  // --- LIVE MATCH VIEW: preview the next two matches waiting in the queues ---
  const liveNextMatches = useMemo(() => {
    if (isIndependentCategory) {
      return getPrioritizedCandidateMatchesIndependent()
        .slice(0, 2)
        .map((c, idx) => ({
          key: `next-${idx}`,
          level: c.level,
          courtName: null,
          teamA: c.matchData.teamA,
          teamB: c.matchData.teamB,
          waitedSince: c.minCheckedInAt,
        }));
    }

    const idleCourts = courts.filter(c => !c.isLive);
    return idleCourts
      .map(court => {
        const q = getQueueForCourtDependent(court.id);
        if (q.length < 4) return null;
        const m = getNextMatchFromQueue(q);
        if (!m.valid) return null;
        return {
          key: `next-court-${court.id}`,
          level: court.level || (m.teamA[0] && m.teamA[0].level) || 1,
          courtName: court.name,
          teamA: m.teamA,
          teamB: m.teamB,
          waitedSince: Math.min(...[...m.teamA, ...m.teamB].map(p => p.checkedInAt || Date.now())),
        };
      })
      .filter(Boolean)
      .slice(0, 2);
  }, [queueMode, isIndependentCategory, courts, roster, matchHistory, totalLevelCount, activeCourtPlayerIds, unifiedSmartQueue, now]);

  const generateMatchForCourt = (courtId) => {
    if (!sessionActive) {
      alert("Please click 'Start Session' first!");
      return;
    }

    const randomFirstServe = Math.random() < 0.5 ? 'A' : 'B';

    if (isIndependentCategory) {
      const candidateMatches = getPrioritizedCandidateMatchesIndependent();
      if (candidateMatches.length === 0) {
        alert(
          queueMode === 'smart_ladder'
            ? 'The queue currently needs at least 4 checked-in players to start a match.'
            : 'No level queue currently has at least 4 checked-in players ready to play.'
        );
        return;
      }

      const bestMatch = candidateMatches[0];
      setCourts((prev) =>
        prev.map((c) => {
          if (c.id === courtId) {
            return {
              ...c,
              teamA: bestMatch.matchData.teamA,
              teamB: bestMatch.matchData.teamB,
              firstServe: randomFirstServe,
              level: bestMatch.level,
              isLive: true,
              startTime: Date.now()
            };
          }
          return c;
        })
      );
    } else {
      const unplayedCount = checkedInQueue.filter((p) => p.gamesPlayed === 0).length;
      if (unplayedCount > 0) {
        initializeSnakeDraftAcrossCourts();
      }

      const courtQueue = getQueueForCourtDependent(courtId);
      const targetCourt = courts.find(c => c.id === courtId);
      const courtDisplayName = targetCourt ? targetCourt.name : `Court 0${courtId}`;

      if (courtQueue.length < 4) {
        alert(`${courtDisplayName} needs at least 4 checked-in players. Available: ${courtQueue.length}`);
        return;
      }

      const matchResult = getNextMatchFromQueue(courtQueue);
      if (!matchResult.valid) {
        alert("Could not pair available players evenly with partner-first traversal.");
        return;
      }

      setCourts((prev) =>
        prev.map((c) => {
          if (c.id === courtId) {
            return {
              ...c,
              teamA: matchResult.teamA,
              teamB: matchResult.teamB,
              firstServe: randomFirstServe,
              isLive: true,
              startTime: Date.now()
            };
          }
          return c;
        })
      );
    }
  };

  const handleFinishMatch = (courtId, winningTeamKey) => {
    const targetCourt = courts.find((c) => c.id === courtId);
    const winningTeamNames = winningTeamKey === 'A' 
      ? targetCourt?.teamA.map(p => p.name).join(' & ') 
      : targetCourt?.teamB.map(p => p.name).join(' & ');

    if (!window.confirm(`Are you sure you want to declare Team ${winningTeamKey} (${winningTeamNames}) as the winner?`)) {
      return;
    }

    setCourts((prevCourts) => {
      const courtIndex = prevCourts.findIndex((c) => c.id === courtId);
      const currentCourt = prevCourts[courtIndex];
      const matchTimestamp = Date.now();

      const durationSec = currentCourt.startTime
        ? Math.round((matchTimestamp - currentCourt.startTime) / 1000)
        : 0;

      const winners = winningTeamKey === 'A' ? currentCourt.teamA : currentCourt.teamB;
      const losers = winningTeamKey === 'A' ? currentCourt.teamB : currentCourt.teamA;

      const newMatchRecord = {
        id: Date.now().toString(),
        matchNumber: totalMatches + 1,
        courtId: currentCourt.id,
        courtName: currentCourt.name,
        level: currentCourt.level || defaultCheckInLevel,
        queueMode,
        teamAPlayerIds: currentCourt.teamA.map(p => p.id),
        teamBPlayerIds: currentCourt.teamB.map(p => p.id),
        teamA: currentCourt.teamA.map(p => p.name),
        teamB: currentCourt.teamB.map(p => p.name),
        firstServe: currentCourt.firstServe,
        winningTeam: winningTeamKey,
        durationSec,
        timestamp: matchTimestamp
      };

      const updatedHistory = [newMatchRecord, ...matchHistory];
      setMatchHistory(updatedHistory);

      const winnerIds = new Set(winners.map((p) => p.id));
      const loserIds = new Set(losers.map((p) => p.id));

      setRoster((prevRoster) => {
        const replayed = rebuildCompetitiveStats(prevRoster, updatedHistory, totalLevelCount, queueMode, defaultCheckInLevel);
        return replayed.map((player) => {
          const isParticipant = winnerIds.has(player.id) || loserIds.has(player.id);
          if (!isParticipant) return player;

          const waitAddedSec = player.checkedInAt ? Math.max(0, Math.floor((matchTimestamp - player.checkedInAt) / 1000)) : 0;
          let nextCourt = player.assignedCourt;
          let nextCourtGames = player.courtGames || {};

          if (!isIndependentCategory) {
            const isWinner = winnerIds.has(player.id);
            if (courtId === 1) nextCourt = isWinner ? 1 : 2;
            else if (courtId === totalCourtCount) nextCourt = isWinner ? courtId - 1 : courtId;
            else nextCourt = isWinner ? courtId - 1 : courtId + 1;
            nextCourtGames = { ...nextCourtGames, [courtId]: (nextCourtGames[courtId] || 0) + 1 };
          }

          return {
            ...player,
            assignedCourt: nextCourt,
            courtGames: nextCourtGames,
            timePlayedSec: (player.timePlayedSec || 0) + durationSec,
            totalWaitTimeSec: (player.totalWaitTimeSec || 0) + waitAddedSec,
            isCheckedIn: true,
            checkedInAt: matchTimestamp,
            lastMatchAt: matchTimestamp,
          };
        });
      });

      let newCourts = [...prevCourts];
      newCourts[courtIndex] = { 
        ...currentCourt, 
        teamA: [], 
        teamB: [], 
        firstServe: null,
        isLive: false, 
        startTime: null,
        totalPlayTimeSec: (currentCourt.totalPlayTimeSec || 0) + durationSec
      };

      setTotalMatches((prev) => prev + 1);
      return newCourts;
    });
  };

  const handleSwapMatchWinner = (matchId) => {
    const targetMatch = matchHistory.find(m => m.id === matchId);
    if (!targetMatch) return;

    const newWinningTeam = targetMatch.winningTeam === 'A' ? 'B' : 'A';
    const updatedHistory = matchHistory.map(m => m.id === matchId ? { ...m, winningTeam: newWinningTeam } : m);

    setRoster(prevRoster => rebuildCompetitiveStats(prevRoster, updatedHistory, totalLevelCount, queueMode, defaultCheckInLevel));
    setMatchHistory(updatedHistory);
  };

  const handleSwapMatchPairs = (matchId, aIdx = 0, bIdx = 0) => {
    const targetMatch = matchHistory.find(m => m.id === matchId);
    if (!targetMatch) return;

    const newTeamA = [...targetMatch.teamA];
    const newTeamB = [...targetMatch.teamB];
    const newTeamAIds = [...(targetMatch.teamAPlayerIds || [])];
    const newTeamBIds = [...(targetMatch.teamBPlayerIds || [])];

    if (aIdx >= newTeamA.length || bIdx >= newTeamB.length) return;

    [newTeamA[aIdx], newTeamB[bIdx]] = [newTeamB[bIdx], newTeamA[aIdx]];

    if (aIdx < newTeamAIds.length && bIdx < newTeamBIds.length) {
      [newTeamAIds[aIdx], newTeamBIds[bIdx]] = [newTeamBIds[bIdx], newTeamAIds[aIdx]];
    }

    const updatedHistory = matchHistory.map(m =>
      m.id === matchId
        ? {
            ...m,
            teamA: newTeamA,
            teamB: newTeamB,
            teamAPlayerIds: newTeamAIds,
            teamBPlayerIds: newTeamBIds,
          }
        : m
    );

    setRoster(prevRoster => rebuildCompetitiveStats(prevRoster, updatedHistory, totalLevelCount, queueMode, defaultCheckInLevel));
    setMatchHistory(updatedHistory);
    setSwappingMatchId(null);
  };

  const handleSwapCourtPairs = (courtId, aIdx = 0, bIdx = 0) => {
    setCourts(prevCourts =>
      prevCourts.map(c => {
        if (c.id !== courtId) return c;
        const newTeamA = [...c.teamA];
        const newTeamB = [...c.teamB];
        if (aIdx >= newTeamA.length || bIdx >= newTeamB.length) return c;

        [newTeamA[aIdx], newTeamB[bIdx]] = [newTeamB[bIdx], newTeamA[aIdx]];
        return { ...c, teamA: newTeamA, teamB: newTeamB };
      })
    );
    setSwappingCourtId(null);
  };

  const handleResetSession = () => {
    if (window.confirm("Reset all session data, courts, and queues?")) {
      localStorage.clear();
      localStorage.setItem('pickleq_event_history', JSON.stringify(eventHistory));
      setSessionStartedAt(null);
      setIsLoggedIn(false);
      setSessionActive(false);
      setShowSummaryModal(false);
      setCourts(Array.from({ length: totalCourtCount }, (_, i) => ({ 
        id: i + 1, 
        name: `Court 0${i + 1}`, 
        teamA: [], 
        teamB: [], 
        firstServe: null,
        isLive: false, 
        startTime: null,
        totalPlayTimeSec: 0 
      })));
      setRoster([]);
      setMatchHistory([]);
      setTotalMatches(0);
    }
  };

  useEffect(() => {
    if (!publicView) return;
    const i = setInterval(() => setNow(Date.now()), 5000);
    return () => clearInterval(i);
  }, [publicView]);

  useEffect(() => {
    if (!publicView) return;
    document.body.classList.toggle('bg-black', isFullscreen);
    return () => document.body.classList.remove('bg-black');
  }, [publicView, isFullscreen]);

  const formatDuration = (seconds = 0) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}m ${secs}s`;
  };

  const getPartnerName = (partnerId) => {
    const partner = roster.find((p) => p.id === partnerId);
    return partner ? partner.name : null;
  };

  const renderPodiumStep = (players, rankNum) => {
    if (!players || players.length === 0) return null;

    const namesJoined = players.map(p => p.name).join(' | ');
    const samplePlayer = players[0];
    const rawWinRatePercent = Math.round(samplePlayer.rawWinRate * 100);
    const courtOrLevelVal = queueMode === 'dependent' ? (samplePlayer.assignedCourt || 1) : samplePlayer.level;
    const showLevelBadge = true;

    if (rankNum === 1) {
      return (
        <div className="bg-gradient-to-b from-amber-50 to-yellow-100/60 border-2 border-amber-400 rounded-2xl p-6 shadow-md flex flex-col items-center justify-between relative overflow-visible order-1 md:order-2 md:-translate-y-3 md:mb-3 ring-4 ring-amber-400/20">
          <div className="absolute top-0 right-0 bg-amber-400 text-amber-950 font-black text-xs px-3 py-1 rounded-bl-xl rounded-tr-2xl flex items-center gap-1">
            <Crown className="w-3 h-3 fill-amber-950"/> #1 CHAMPION {players.length > 1 && `(${players.length}-Way Tie)`}
          </div>
          <div className="flex flex-col items-center text-center w-full">
            <div className="w-16 h-16 rounded-full bg-amber-300 border-2 border-amber-500 flex items-center justify-center mb-2 shadow-inner relative">
              <Crown className="w-8 h-8 text-amber-700 fill-amber-500 animate-bounce"/>
            </div>
            <div className="space-y-2 w-full my-1">
              <h3 className="font-extrabold text-gray-900 text-lg tracking-wide break-words">{namesJoined}</h3>
              {showLevelBadge && (
                <div className="flex flex-col items-center gap-1">
                  <span className="text-[10px] text-gray-400 font-bold uppercase tracking-wider">{queueMode === 'dependent' ? 'Court' : 'Level'}</span>
                  <span className={`text-xs font-extrabold px-3 py-0.5 rounded-lg border shadow-2xs ${getCourtLevelBadgeStyle(courtOrLevelVal)}`}>
                    {courtOrLevelVal}
                  </span>
                </div>
              )}
              <div className="mt-1 flex flex-col justify-center items-center gap-1 text-xs">
                <span className="text-emerald-700 font-bold">{samplePlayer.wins}W - {samplePlayer.losses}L ({samplePlayer.gamesPlayed}G)</span>
                <span className="text-amber-700 font-extrabold bg-amber-200/60 px-2.5 py-0.5 rounded-md border border-amber-300">
                  Win: {rawWinRatePercent}%
                </span>
              </div>
            </div>
          </div>
        </div>
      );
    }

    if (rankNum === 2) {
      return (
        <div className="bg-gradient-to-b from-gray-50 to-slate-100 border border-slate-200 rounded-2xl p-5 shadow-sm flex flex-col items-center justify-between relative overflow-hidden order-2 md:order-1">
          <div className="absolute top-0 right-0 bg-slate-300 text-slate-800 font-extrabold text-xs px-3 py-1 rounded-bl-xl">
            #2 {players.length > 1 && `(${players.length}-Way Tie)`}
          </div>
          <div className="flex flex-col items-center text-center w-full">
            <div className="w-12 h-12 rounded-full bg-slate-200 border-2 border-slate-400 flex items-center justify-center mb-2 shadow-inner">
              <Medal className="w-6 h-6 text-slate-600"/>
            </div>
            <div className="space-y-2 w-full my-1">
              <h3 className="font-bold text-gray-900 text-base break-words">{namesJoined}</h3>
              {showLevelBadge && (
                <div className="flex flex-col items-center gap-1">
                  <span className="text-[10px] text-gray-400 font-bold uppercase tracking-wider">{queueMode === 'dependent' ? 'Court' : 'Level'}</span>
                  <span className={`text-xs font-extrabold px-3 py-0.5 rounded-lg border shadow-2xs ${getCourtLevelBadgeStyle(courtOrLevelVal)}`}>
                    {courtOrLevelVal}
                  </span>
                </div>
              )}
              <div className="mt-1 flex flex-col justify-center items-center gap-1 text-xs font-semibold">
                <span className="text-emerald-600">{samplePlayer.wins}W - {samplePlayer.losses}L ({samplePlayer.gamesPlayed}G)</span>
                <span className="text-slate-700 font-bold bg-slate-200/70 px-2 py-0.5 rounded-md border border-slate-300">
                  Win: {rawWinRatePercent}%
                </span>
              </div>
            </div>
          </div>
        </div>
      );
    }

    if (rankNum === 3) {
      return (
        <div className="bg-gradient-to-b from-gray-50 to-amber-900/5 border border-amber-800/20 rounded-2xl p-5 shadow-sm flex flex-col items-center justify-between relative overflow-hidden order-3">
          <div className="absolute top-0 right-0 bg-amber-800/20 text-amber-900 font-extrabold text-xs px-3 py-1 rounded-bl-xl">
            #3 {players.length > 1 && `(${players.length}-Way Tie)`}
          </div>
          <div className="flex flex-col items-center text-center w-full">
            <div className="w-12 h-12 rounded-full bg-amber-100 border-2 border-amber-700/40 flex items-center justify-center mb-2 shadow-inner">
              <Medal className="w-6 h-6 text-amber-800"/>
            </div>
            <div className="space-y-2 w-full my-1">
              <h3 className="font-bold text-gray-900 text-base break-words">{namesJoined}</h3>
              {showLevelBadge && (
                <div className="flex flex-col items-center gap-1">
                  <span className="text-[10px] text-gray-400 font-bold uppercase tracking-wider">{queueMode === 'dependent' ? 'Court' : 'Level'}</span>
                  <span className={`text-xs font-extrabold px-3 py-0.5 rounded-lg border shadow-2xs ${getCourtLevelBadgeStyle(courtOrLevelVal)}`}>
                    {courtOrLevelVal}
                  </span>
                </div>
              )}
              <div className="mt-1 flex flex-col justify-center items-center gap-1 text-xs font-semibold">
                <span className="text-emerald-600">{samplePlayer.wins}W - {samplePlayer.losses}L ({samplePlayer.gamesPlayed}G)</span>
                <span className="text-amber-900 font-bold bg-amber-100 px-2 py-0.5 rounded-md border border-amber-300/40">
                  Win: {rawWinRatePercent}%
                </span>
              </div>
            </div>
          </div>
        </div>
      );
    }
  };

  const liveCourts = courts.filter(c => c.isLive);

  if (publicView) {
    return (
      <div className="min-h-screen bg-gray-50 font-sans antialiased">
        <div className="max-w-7xl mx-auto p-4 md:p-6 space-y-6">
          <header className="flex flex-col md:flex-row justify-between items-start md:items-center gap-3 pb-4 border-b border-gray-200">
            <div className="flex items-center gap-3">
              <PBLLogo className="w-12 h-12"/>
              <div>
                <h1 className="text-lg md:text-xl font-extrabold tracking-wider text-gray-900 uppercase">Live Match View</h1>
                <p className="text-gray-500 text-[11px]">
                  Auto-refreshing • {sessionActive ? 'Session in progress' : 'No active session'} • {totalMatches} matches played
                  {syncStatus === 'error' ? ' • Reconnecting…' : remoteUpdatedAt ? ` • Updated ${new Date(remoteUpdatedAt).toLocaleTimeString()}` : ''}
                </p>
              </div>
            </div>
            <button
              onClick={() => setIsFullscreen(f => !f)}
              className="px-3.5 py-2 rounded-xl text-xs font-bold bg-white hover:bg-gray-100 text-gray-700 border border-gray-200 cursor-pointer flex items-center gap-1.5"
            >
              {isFullscreen ? <Minimize2 className="w-3.5 h-3.5"/> : <Maximize2 className="w-3.5 h-3.5"/>}
              {isFullscreen ? 'Exit fullscreen' : 'Fullscreen'}
            </button>
          </header>

          <section className={`grid gap-4 ${liveCourts.length > 1 ? 'md:grid-cols-2' : 'grid-cols-1'}`}>
            {liveCourts.length === 0 ? (
              <div className="bg-white border border-gray-200 rounded-3xl p-10 text-center">
                <Clock className="w-8 h-8 text-gray-300 mx-auto mb-2"/>
                <div className="text-sm font-bold text-gray-700">No live matches right now</div>
                <div className="text-xs text-gray-400 mt-1">Matches appear here the moment they start on a court.</div>
              </div>
            ) : liveCourts.map(court => (
              <div key={court.id} className="bg-white border-2 border-cyan-200 rounded-3xl p-5 shadow-sm">
                <div className="flex items-center justify-between mb-4 pb-3 border-b border-gray-100">
                  <div className="flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full bg-red-500 animate-pulse" />
                    <span className="font-extrabold text-sm uppercase tracking-wide text-gray-900">{court.name}</span>
                  </div>
                  <span className="text-xs font-mono text-gray-500">
                    {court.startTime ? formatDuration(Math.floor((now - court.startTime) / 1000)) : ''}
                  </span>
                </div>
                <div className="space-y-3">
                  {[['A', court.teamA, 'text-cyan-800', 'bg-cyan-50 border-cyan-200'], ['B', court.teamB, 'text-rose-800', 'bg-rose-50 border-rose-200']].map(([key, team, txt, bg]) => (
                    <div key={key} className={`border rounded-2xl p-4 ${bg}`}>
                      <div className="text-[10px] font-black uppercase tracking-widest text-gray-500 mb-2">
                        Team {key}{court.firstServe === key ? ' • First Serve' : ''}
                      </div>
                      <div className="flex flex-col gap-1.5">
                        {team.map(p => (
                          <div key={p.id}>
                            <div
                              onClick={(e) => togglePlayerInspection(p.id, e)}
                              title={`Level ${p.level}${p.partnerId ? ' • Linked Partner' : ''}`}
                              className={`text-lg md:text-xl font-extrabold ${txt} leading-snug break-words cursor-pointer`}
                            >
                              {p.name}
                            </div>
                            {renderPlayerTooltipBadge(p)}
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </section>

          <section className="bg-white border border-gray-200 rounded-3xl p-5 shadow-sm">
            <div className="flex items-center gap-2 mb-4">
              <Trophy className="w-5 h-5 text-amber-500"/>
              <h2 className="text-base font-bold text-gray-900 uppercase tracking-wide">Live Leaderboard</h2>
            </div>
            {leaderboardTop.length === 0 ? (
              <div className="text-center text-gray-400 italic text-sm py-6">No player results yet.</div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-left">
                  <thead className="bg-gray-100 text-[11px] uppercase text-gray-600">
                    <tr>
                      <th className="px-4 py-3">Rank</th>
                      <th className="px-4 py-3">Player</th>
                      <th className="px-4 py-3">Lvl</th>
                      <th className="px-4 py-3">GP</th>
                      <th className="px-4 py-3">W</th>
                      <th className="px-4 py-3">L</th>
                      <th className="px-4 py-3">Win %</th>
                      <th className="px-4 py-3">SoS %</th>
                      <th className="px-4 py-3">Score</th>
                    </tr>
                  </thead>
                  <tbody>
                    {leaderboardTop.map(p => (
                      <tr key={p.id} className={`border-t border-gray-100 ${p.calculatedRank <= 3 ? 'bg-amber-50/40' : ''}`}>
                        <td className="px-4 py-3 font-black text-cyan-700">
                          {p.calculatedRank === 1 ? '🥇' : p.calculatedRank === 2 ? '🥈' : p.calculatedRank === 3 ? '🥉' : `#${p.calculatedRank}`}
                        </td>
                        <td className="px-4 py-3 font-extrabold text-gray-900">{p.name}</td>
                        <td className="px-4 py-3 font-bold text-gray-600">{p.level}</td>
                        <td className="px-4 py-3">{p.gamesPlayed}</td>
                        <td className="px-4 py-3">{p.wins}</td>
                        <td className="px-4 py-3">{p.losses}</td>
                        <td className="px-4 py-3 font-bold text-amber-600">{Math.round((p.rawWinRate || 0) * 100)}%</td>
                        <td className="px-4 py-3 font-bold text-purple-600">{p.scheduleStrength || 0}%</td>
                        <td className="px-4 py-3 font-bold font-mono text-cyan-700">{Math.round((p.finalScore || 0) * 1000)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          <section className="bg-white border border-gray-200 rounded-3xl p-5 shadow-sm">
            <div className="flex items-center gap-2 mb-4">
              <History className="w-5 h-5 text-cyan-600"/>
              <h2 className="text-base font-bold text-gray-900 uppercase tracking-wide">Match History</h2>
            </div>
            {matchHistory.length === 0 ? (
              <div className="text-center text-gray-400 italic text-sm py-6">No matches completed yet.</div>
            ) : (
              <div className="space-y-3 max-h-[520px] overflow-y-auto pr-1">
                {[...matchHistory].reverse().map(match => (
                  <div key={match.id} className="border border-gray-200 rounded-2xl p-4">
                    <div className="flex items-center gap-2.5 flex-wrap text-xs mb-2">
                      <span className="font-black bg-cyan-50 text-cyan-700 px-2.5 py-1 rounded-lg border border-cyan-100">Match #{match.matchNumber}</span>
                      <span className="font-bold text-gray-700">{match.courtName}</span>
                      <span className="text-gray-400 font-mono">• {formatDuration(match.durationSec)}</span>
                      <span className="font-bold text-gray-600">Level {match.level ?? match.courtId ?? 1}</span>
                    </div>
                    <div className="flex items-center gap-6 text-xs flex-wrap">
                      <span className="font-bold text-cyan-900">Team A: <span className="font-normal text-gray-700">{match.teamA.join(' & ')}</span> {match.winningTeam === 'A' && '👑'}</span>
                      <span className="font-bold text-rose-900">Team B: <span className="font-normal text-gray-700">{match.teamB.join(' & ')}</span> {match.winningTeam === 'B' && '👑'}</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          <p className="text-center text-[10px] text-gray-400 pb-4">Read-only view • updates automatically</p>
        </div>
      </div>
    );
  }

  if (!isLoggedIn) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4 font-sans antialiased">
        <div className="bg-white border border-gray-200 rounded-3xl max-w-md w-full p-6 md:p-8 shadow-xl relative">
          <div className="flex flex-col items-center text-center mb-6">
            <PBLLogo className="w-20 h-20 mb-3 shadow-sm"/>
            <h1 className="text-2xl font-extrabold tracking-wider text-gray-900 uppercase">
              Queueing System
            </h1>
            <p className="text-gray-500 text-xs mt-1">
              Please sign in to access the courts & queues.
            </p>
          </div>

          <form onSubmit={handleLogin} className="space-y-4">
            {loginError && (
              <div className="bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold p-3 rounded-xl text-center">
                {loginError}
              </div>
            )}

            <div className="space-y-1">
              <label className="text-xs font-bold text-gray-700 uppercase tracking-wider">Username</label>
              <div className="relative">
                <User className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2"/>
                <input
                  type="text"
                  placeholder="Enter username"
                  value={loginUsername}
                  onChange={(e) => setLoginUsername(e.target.value)}
                  className="w-full bg-gray-50 border border-gray-200 focus:border-cyan-500 rounded-xl pl-10 pr-3.5 py-3 text-sm text-gray-900 outline-none transition"
                  required
                />
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-bold text-gray-700 uppercase tracking-wider">Password</label>
              <div className="relative">
                <Lock className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2"/>
                <input
                  type="password"
                  placeholder="Enter password"
                  value={loginPassword}
                  onChange={(e) => setLoginPassword(e.target.value)}
                  className="w-full bg-gray-50 border border-gray-200 focus:border-cyan-500 rounded-xl pl-10 pr-3.5 py-3 text-sm text-gray-900 outline-none transition"
                  required
                />
              </div>
            </div>

            <button
              type="submit"
              className="w-full mt-2 py-3 bg-cyan-600 hover:bg-cyan-500 text-white font-extrabold rounded-xl text-sm transition cursor-pointer shadow-md shadow-cyan-900/10 flex items-center justify-center gap-2"
            >
              <Play className="w-4 h-4 fill-current"/> Sign In to System
            </button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-white text-gray-900 p-3 sm:p-4 md:p-8 font-sans antialiased overflow-x-hidden">
      {/* HEADER */}
      <header className="max-w-7xl mx-auto flex flex-col md:flex-row justify-between items-start md:items-center pb-6 mb-6 md:mb-8 border-b border-gray-200 gap-4">
        <div className="flex items-center gap-3 md:gap-4 w-full md:w-auto">
          <PBLLogo className="w-16 h-16 md:w-24 md:h-24"/>
          <div className="min-w-0 flex-1">
            <h1 className="text-xl md:text-3xl font-extrabold tracking-wider text-gray-900 uppercase truncate">
              PickleBol-anons Queueing
            </h1>
            <p className="text-gray-500 text-xs md:text-sm mt-0.5 md:mt-1">
              {queueMode === 'smart_ladder'
                ? 'Court-Independent Smart Queue + Ladder (0-Game Priority, Wait Priority & Nearest Level Pull)'
                : queueMode === 'independent'
                ? 'Court-Independent Level Queue & Rating System'
                : 'Highest Court Priority Ladder & Rating System'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 md:gap-3 flex-wrap w-full md:w-auto justify-start md:justify-end">
          <button
            onClick={handleToggleSession}
            className={`px-4 md:px-5 py-2 md:py-2.5 rounded-xl font-bold text-xs md:text-sm flex items-center gap-2 transition cursor-pointer shadow-md ${
              sessionActive 
                ? 'bg-amber-600 hover:bg-amber-500 text-white shadow-amber-900/10' 
                : 'bg-emerald-600 hover:bg-emerald-500 text-white shadow-emerald-900/10'
            }`}
          >
            {sessionActive ? (
              <><LogOut className="w-4 h-4"/> End Session</>
            ) : (
              <><Play className="w-4 h-4 fill-current"/> Start Session</>
            )}
          </button>

          <div className="bg-gray-50 border border-gray-200 px-3 md:px-4 py-1.5 md:py-2 rounded-xl flex items-center gap-2.5 shadow-2xs">
            <Flame className="w-4 h-4 md:w-5 md:h-5 text-amber-500"/>
            <div>
              <div className="text-[9px] md:text-[10px] text-gray-500 font-medium">MATCHES</div>
              <div className="text-sm md:text-base font-bold text-gray-900">{totalMatches}</div>
            </div>
          </div>

          <button
            onClick={handleLogout}
            className="p-2 md:p-2.5 bg-gray-50 hover:bg-amber-50 text-gray-600 hover:text-amber-600 border border-gray-200 hover:border-amber-200 rounded-xl transition cursor-pointer"
            title="Log Out"
          >
            <LogOut className="w-4 h-4 md:w-5 md:h-5"/>
          </button>

          <button
            onClick={handleResetSession}
            className="p-2 md:p-2.5 bg-gray-50 hover:bg-rose-50 text-gray-600 hover:text-rose-600 border border-gray-200 hover:border-rose-200 rounded-xl transition cursor-pointer"
            title="Reset Session"
          >
            <RotateCcw className="w-4 h-4 md:w-5 md:h-5"/>
          </button>
        </div>
      </header>

      {/* IMPORT LIST MODAL */}
      {showImportModal && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in duration-200">
          <div className="bg-white border border-gray-200 rounded-3xl max-w-xl w-full p-6 md:p-8 shadow-2xl relative">
            <button
              onClick={() => setShowImportModal(false)}
              className="absolute top-5 right-5 p-2 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-full transition cursor-pointer"
            >
              <X className="w-5 h-5"/>
            </button>

            <div className="flex items-center gap-3 mb-4">
              <ClipboardPaste className="w-6 h-6 text-cyan-600"/>
              <h2 className="text-xl font-bold text-gray-900">Import Player List</h2>
            </div>

            <p className="text-gray-500 text-xs mb-4 leading-relaxed">
              Paste your list of players below (one player per line). Imported players will automatically start at Level {defaultCheckInLevel}.
            </p>

            <textarea
              rows="8"
              placeholder="Alex Rivera
Jordan Chen
Sam Taylor
Morgan Smith"
              value={importTextContent}
              onChange={(e) => setImportTextContent(e.target.value)}
              className="w-full bg-gray-50 border border-gray-200 focus:border-cyan-500 rounded-xl p-3.5 text-sm font-mono text-gray-900 placeholder-gray-400 outline-none transition mb-4 resize-y"
            ></textarea>

            <input
              type="file"
              ref={fileInputRef}
              onChange={handleFileUpload}
              accept=".csv, .txt"
              className="hidden"
            />

            <div className="flex flex-col sm:flex-row justify-between items-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="w-full sm:w-auto px-4 py-2.5 bg-gray-100 hover:bg-gray-200 text-gray-700 text-xs font-bold rounded-xl flex items-center justify-center gap-2 transition cursor-pointer border border-gray-200"
              >
                <Upload className="w-4 h-4"/> Upload CSV/TXT File
              </button>

              <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
                <button
                  type="button"
                  onClick={() => setShowImportModal(false)}
                  className="px-4 py-2.5 bg-gray-100 hover:bg-gray-200 text-gray-700 text-xs font-bold rounded-xl transition cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => parseAndAddPlayerLines(importTextContent)}
                  className="px-6 py-2.5 bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-bold rounded-xl transition cursor-pointer shadow-xs"
                >
                  Import Players
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* SUMMARY MODAL */}
      {showSummaryModal && (
        <section className="max-w-7xl mx-auto mb-8 bg-gray-50 border border-amber-500/40 rounded-3xl p-4 md:p-8 shadow-xl relative animate-in fade-in slide-in-from-top-4 duration-300">
          <button
            onClick={() => setShowSummaryModal(false)}
            className="absolute top-4 right-4 p-2 bg-gray-200 hover:bg-gray-300 text-gray-700 rounded-full transition cursor-pointer z-10"
          >
            <X className="w-5 h-5"/>
          </button>

          <div ref={summaryRef} className="bg-gray-50 p-2 rounded-2xl">
            <div className="mb-6">
              <div className="flex items-center gap-3">
                <Trophy className="w-7 h-7 text-amber-500"/>
                <h2 className="text-xl md:text-2xl font-black text-gray-900 tracking-wide uppercase">
                  Session Final Summary
                </h2>
              </div>
              <p className="text-gray-500 text-xs mt-1">
                Completed Matches: <span className="text-amber-600 font-bold">{totalMatches}</span> | Ranked Players: <span className="text-cyan-600 font-bold">{qualifiedRoster.length}</span>
              </p>
            </div>

            {podiumData.hasPodium && (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
                {renderPodiumStep(podiumData.rank2, 2)}
                {renderPodiumStep(podiumData.rank1, 1)}
                {renderPodiumStep(podiumData.rank3, 3)}
              </div>
            )}

            <div className="space-y-3 mb-6">
              {qualifiedRoster.length === 0 ? (
                <div className="bg-white border border-gray-200 rounded-2xl p-8 text-center text-gray-400 italic">
                  No qualified players (5+ games) recorded in this session.
                </div>
              ) : (
                <div>
                  <div className="hidden md:grid grid-cols-5 gap-4 px-4 pb-2 text-[11px] font-extrabold uppercase text-gray-400 tracking-wider">
                    <div className="font-bold">Rank & Player</div>
                    <div className="text-center font-bold">{queueMode === 'dependent' ? 'Court' : 'Level'}</div>
                    <div className="font-bold">Raw Win %</div>
                    <div className="md:col-span-2 text-center font-bold">Performance Stats</div>
                  </div>

                  <div className="space-y-3">
                    {qualifiedRoster.map((player) => {
                      const rawWinRatePercent = Math.round(player.rawWinRate * 100);
                      const partnerName = getPartnerName(player.partnerId);
                      const courtOrLevelVal = queueMode === 'dependent' ? (player.assignedCourt || 1) : player.level;

                      return (
                        <div
                          key={player.id}
                          className={`bg-white border rounded-2xl p-4 transition-all shadow-2xs grid grid-cols-1 md:grid-cols-5 items-center gap-4 relative overflow-hidden ${
                            player.calculatedRank === 1 
                              ? 'border-amber-300 ring-2 ring-amber-300/20 bg-amber-50/20' 
                              : player.calculatedRank === 2
                              ? 'border-slate-300 bg-slate-50/20'
                              : player.calculatedRank === 3
                              ? 'border-amber-800/30 bg-amber-900/5'
                              : 'border-gray-200'
                          }`}
                        >
                          <div className="flex items-center gap-3.5 md:col-span-1 min-w-0">
                            <div className={`w-9 h-9 rounded-xl flex items-center justify-center font-extrabold text-xs shrink-0 ${
                              player.calculatedRank === 1 
                                ? 'bg-amber-400 text-amber-950 shadow-xs' 
                                : player.calculatedRank === 2
                                ? 'bg-slate-300 text-slate-800'
                                : player.calculatedRank === 3
                                ? 'bg-amber-800/20 text-amber-900'
                                : 'bg-gray-100 text-gray-700'
                            }`}>
                              #{player.calculatedRank}
                            </div>

                            <div className="space-y-1 min-w-0 flex-1">
                              <div className="flex items-center gap-2 flex-wrap">
                                <span className="font-extrabold text-sm text-gray-900 truncate">{player.name}</span>
                                {player.calculatedRank === 1 && <Crown className="w-4 h-4 text-amber-500 fill-amber-500 shrink-0"/>}
                              </div>

                              {partnerName && (
                                <div className="text-[11px] font-semibold text-cyan-700 flex items-center gap-1 truncate">
                                  <Link className="w-3 h-3 shrink-0"/> Partner: {partnerName}
                                </div>
                              )}
                            </div>
                          </div>

                          <div className="flex items-center md:justify-center">
                            <span className={`px-3 py-1 rounded-lg font-extrabold text-xs border shadow-2xs inline-block text-center min-w-[36px] ${getCourtLevelBadgeStyle(courtOrLevelVal)}`}>
                              {courtOrLevelVal}
                            </span>
                          </div>

                          <div className="space-y-1.5 md:col-span-1">
                            <div className="flex justify-between items-center text-xs">
                              <span className="font-extrabold text-amber-600">{rawWinRatePercent}%</span>
                            </div>
                            <div className="w-full bg-gray-100 rounded-full h-2.5 overflow-hidden border border-gray-200">
                              <div
                                className={`h-full rounded-full transition-all duration-500 ${
                                  rawWinRatePercent >= 60 ? 'bg-emerald-500' : rawWinRatePercent >= 45 ? 'bg-amber-500' : 'bg-rose-500'
                                }`}
                                style={{ width: `${rawWinRatePercent}%` }}
                              />
                            </div>
                          </div>

                          <div className="grid grid-cols-5 gap-2 md:col-span-2 pt-2 md:pt-0 border-t md:border-t-0 border-gray-100 text-xs font-semibold text-center">
                            <div className="px-1">
                              <span className="text-[10px] text-gray-400 block uppercase font-bold">Played</span>
                              <span className="text-cyan-700 font-extrabold text-sm">{player.gamesPlayed}</span>
                            </div>

                            <div className="px-1">
                              <span className="text-[10px] text-gray-400 block uppercase font-bold">W / L</span>
                              <span className="text-gray-800 font-bold">
                                <span className="text-emerald-600">{player.wins}</span> - <span className="text-rose-600">{player.losses}</span>
                              </span>
                            </div>

                            <div className="px-1">
                              <span className="text-[10px] text-gray-400 block uppercase font-bold" title="Schedule Strength">SoS</span>
                              <span className="text-purple-600 font-bold">{player.scheduleStrength || 0}%</span>
                            </div>

                            <div className="px-1">
                              <span className="text-[10px] text-gray-400 block uppercase font-bold" title="Final Rating Score">Score</span>
                              <span className="text-cyan-700 font-extrabold font-mono">
                                {Math.round((player.finalScore || 0) * 1000)}
                              </span>
                            </div>

                            <div className="px-1">
                              <span className="text-[10px] text-gray-400 block uppercase font-bold">Time</span>
                              <span className="text-cyan-700 font-bold font-mono">
                                {formatDuration(player.timePlayedSec)}
                              </span>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          </div>

          <div className="flex justify-between items-center flex-wrap gap-4 pt-2 border-t border-gray-200">
            <div className="flex items-center gap-2 flex-wrap">
              <button
                onClick={() => window.print()}
                className="px-4 py-2 bg-gray-200 hover:bg-gray-300 text-gray-800 text-xs font-bold rounded-xl flex items-center gap-2 transition cursor-pointer"
              >
                <Printer className="w-4 h-4"/> Print Summary
              </button>
              <button
                onClick={handleSaveSummaryAsImage}
                disabled={isSavingImage}
                className="px-4 py-2 bg-cyan-600 hover:bg-cyan-500 disabled:bg-cyan-300 text-white text-xs font-bold rounded-xl flex items-center gap-2 transition cursor-pointer shadow-xs"
              >
                <ImageIcon className="w-4 h-4"/> {isSavingImage ? 'Saving Image...' : 'Save as Image'}
              </button>
            </div>
            <button
              onClick={() => setShowSummaryModal(false)}
              className="px-6 py-2 bg-amber-600 hover:bg-amber-500 text-white text-xs font-bold rounded-xl transition cursor-pointer shadow-xs"
            >
              Close Summary Panel
            </button>
          </div>
        </section>
      )}

      {/* SYSTEM SETTINGS */}
      <div className="max-w-7xl mx-auto mb-4 bg-white border border-gray-200 rounded-2xl p-3 flex flex-col md:flex-row justify-between items-stretch md:items-center gap-3 shadow-2xs">
        <div className="flex items-center gap-2 md:gap-3 flex-wrap w-full justify-start">
          <div className="flex items-center gap-1.5 flex-1 sm:flex-initial">
            <GitBranch className="w-3.5 h-3.5 text-cyan-600 shrink-0"/>
            <label className="text-xs font-semibold text-gray-900 whitespace-nowrap">Match Mode:</label>
            <select
              value={queueMode}
              onChange={(e) => {
                const nextMode = e.target.value;
                setQueueMode(nextMode);
                if (nextMode !== 'smart_ladder' && totalLevelCount > 10) {
                  setTotalLevelCount(10);
                  if (defaultCheckInLevel > 10) setDefaultCheckInLevel(10);
                }
              }}
              className="bg-white border border-gray-200 text-cyan-700 font-bold rounded-lg px-2 py-1 text-xs outline-none cursor-pointer focus:border-cyan-500 shadow-2xs flex-1 sm:flex-initial truncate"
            >
              <option value="smart_ladder">Court-Independent (Smart Queue + Ladder)</option>
              <option value="independent">Court-Independent (Level / Longest Wait)</option>
              <option value="dependent">Court-Dependent (Highest Court Priority & Ladder)</option>
            </select>
          </div>

          <div className="flex items-center gap-1.5">
            <LayoutGrid className="w-3.5 h-3.5 text-cyan-600 shrink-0"/>
            <label className="text-xs font-semibold text-gray-900">Courts:</label>
            <select
              value={totalCourtCount}
              onChange={(e) => handleCourtCountChange(e.target.value)}
              className="bg-white border border-gray-200 text-cyan-700 font-bold rounded-lg px-2 py-1 text-xs outline-none cursor-pointer focus:border-cyan-500 shadow-2xs"
            >
              {[1, 2, 3, 4, 5, 6, 7, 8].map((num) => (
                <option key={num} value={num}>
                  {num} {num === 1 ? 'Court' : 'Courts'}
                </option>
              ))}
            </select>
          </div>

          {isIndependentCategory && (
            <div className="flex items-center gap-1.5">
              <Layers className="w-3.5 h-3.5 text-cyan-600 shrink-0"/>
              <label className="text-xs font-semibold text-gray-900">Levels:</label>
              <select
                value={totalLevelCount}
                onChange={(e) => {
                  const newLevelCount = parseInt(e.target.value, 10);
                  setTotalLevelCount(newLevelCount);
                  if (defaultCheckInLevel > newLevelCount) {
                    setDefaultCheckInLevel(newLevelCount);
                  }
                  setRoster(prev => prev.map(p => p.level > newLevelCount ? { ...p, level: newLevelCount } : p));
                }}
                className="bg-white border border-gray-200 text-cyan-700 font-bold rounded-lg px-2 py-1 text-xs outline-none cursor-pointer focus:border-cyan-500 shadow-2xs"
              >
                {Array.from({ length: maxAllowedLevels }, (_, i) => i + 1).map((num) => (
                  <option key={num} value={num}>
                    {num} {num === 1 ? 'Level' : 'Levels'}
                  </option>
                ))}
              </select>
            </div>
          )}

          {isIndependentCategory && (
            <div className="flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-amber-500 shrink-0"/>
              <label className="text-xs font-semibold text-gray-900">Starting Level:</label>
              <select
                value={defaultCheckInLevel}
                onChange={(e) => setDefaultCheckInLevel(parseInt(e.target.value, 10))}
                className="bg-white border border-gray-200 text-amber-700 font-bold rounded-lg px-2 py-1 text-xs outline-none cursor-pointer focus:border-amber-500 shadow-2xs"
              >
                {Array.from({ length: totalLevelCount }, (_, i) => i + 1).map((num) => (
                  <option key={`start-lvl-${num}`} value={num}>
                    Level {num}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>

        <div className="flex items-center gap-2 md:gap-3 flex-wrap justify-end">
          <button
            onClick={() => { setSelectedEventId(null); setActiveTab('eventHistory'); }}
            className={`px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-2 transition cursor-pointer border shadow-2xs ${
              activeTab === 'eventHistory'
                ? 'bg-cyan-600 border-cyan-600 text-white'
                : 'bg-white border-gray-200 text-gray-700 hover:bg-gray-50'
            }`}
            title="Saved Session Snapshots"
          >
            <Trophy className="w-4 h-4"/> Event History
          </button>

          <button
            onClick={() => setActiveTab('liveMatchView')}
            className={`px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-2 transition cursor-pointer border shadow-2xs ${
              activeTab === 'liveMatchView'
                ? 'bg-cyan-600 border-cyan-600 text-white'
                : 'bg-white border-gray-200 text-gray-700 hover:bg-gray-50'
            }`}
            title="Courts, upcoming matches and live standings"
          >
            <Activity className="w-4 h-4"/> Live Match View
          </button>

          <button
            onClick={() => setShowQrModal(true)}
            className="px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-2 transition cursor-pointer border shadow-2xs bg-white border-gray-200 text-gray-700 hover:bg-gray-50"
            title="Show a QR code for the spectator view"
          >
            <QrCode className="w-4 h-4"/> Live QR
          </button>
        </div>
      </div>

      {/* NAVIGATION TABS */}
      <div className="max-w-7xl mx-auto mb-8 bg-gray-50 border border-gray-200 rounded-2xl p-1.5 flex items-center justify-start gap-2 shadow-2xs overflow-x-auto scrollbar-none">
        <button
          onClick={() => setActiveTab('courts')}
          className={`px-4 md:px-5 py-2 rounded-xl text-xs md:text-sm font-bold flex items-center justify-center gap-2 transition cursor-pointer shrink-0 ${
            activeTab === 'courts' ? 'bg-cyan-600 text-white shadow-sm shadow-cyan-900/10' : 'text-gray-600 hover:text-gray-900 hover:bg-gray-100'
          }`}
        >
          <LayoutGrid className="w-4 h-4"/> Courts & Queues
        </button>
        <button
          onClick={() => setActiveTab('players')}
          className={`px-4 md:px-5 py-2 rounded-xl text-xs md:text-sm font-bold flex items-center justify-center gap-2 transition cursor-pointer shrink-0 ${
            activeTab === 'players' ? 'bg-cyan-600 text-white shadow-sm shadow-cyan-900/10' : 'text-gray-600 hover:text-gray-900 hover:bg-gray-100'
          }`}
        >
          <Users className="w-4 h-4"/> Players Roster
        </button>
        <button
          onClick={() => setActiveTab('leaderboard')}
          className={`px-4 md:px-5 py-2 rounded-xl text-xs md:text-sm font-bold flex items-center justify-center gap-2 transition cursor-pointer shrink-0 ${
            activeTab === 'leaderboard' ? 'bg-cyan-600 text-white shadow-sm shadow-cyan-900/10' : 'text-gray-600 hover:text-gray-900 hover:bg-gray-100'
          }`}
        >
          <Trophy className="w-4 h-4"/> Leaderboard
        </button>
        <button
          onClick={() => setActiveTab('searchPlayer')}
          className={`px-4 md:px-5 py-2 rounded-xl text-xs md:text-sm font-bold flex items-center justify-center gap-2 transition cursor-pointer shrink-0 ${
            activeTab === 'searchPlayer' ? 'bg-cyan-600 text-white shadow-sm shadow-cyan-900/10' : 'text-gray-600 hover:text-gray-900 hover:bg-gray-100'
          }`}
        >
          <Search className="w-4 h-4"/> Player Lookup
        </button>
        <button
          onClick={() => setActiveTab('matchLogs')}
          className={`px-4 md:px-5 py-2 rounded-xl text-xs md:text-sm font-bold flex items-center justify-center gap-2 transition cursor-pointer shrink-0 ${
            activeTab === 'matchLogs' ? 'bg-cyan-600 text-white shadow-sm shadow-cyan-900/10' : 'text-gray-600 hover:text-gray-900 hover:bg-gray-100'
          }`}
        >
          <History className="w-4 h-4"/> Match Logs
        </button>
      </div>

      {/* MAIN CONTENT CONTAINER */}
      <main className="max-w-7xl mx-auto space-y-8">
        
        {/* TAB 1: COURTS AND QUEUES */}
        {activeTab === 'courts' && (
          <div className="space-y-8 animate-in fade-in duration-200">
            {isIndependentCategory && (
              <div className="bg-gray-50 border border-gray-200 rounded-3xl p-4 md:p-6 shadow-2xs relative overflow-hidden">
                <div className="flex items-center justify-between mb-5 pb-3 border-b border-gray-200 relative z-10">
                  <div className="flex items-center gap-2.5">
                    <div className="p-2 bg-cyan-50 border border-cyan-200 rounded-xl text-cyan-600 shrink-0">
                      <Sparkles className="w-5 h-5"/>
                    </div>
                    <div>
                      <h2 className="text-sm md:text-base font-extrabold tracking-wide uppercase text-gray-900">
                        Possible Next Matches
                      </h2>
                      <p className="text-gray-500 text-[11px]">
                        {queueMode === 'smart_ladder'
                          ? '0-game / newly checked-in players prioritized first, then longest wait + nearest ladder level'
                          : 'Top priority matches ready to be pulled onto the next available court across all levels'}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="relative z-10">
                  {(() => {
                    const candidateMatches = getPrioritizedCandidateMatchesIndependent();
                    const displayMatches = candidateMatches.slice(0, 2);

                    if (displayMatches.length === 0) {
                      return (
                        <div className="bg-white border border-gray-200 rounded-2xl p-6 text-center flex flex-col justify-center min-h-[110px]">
                          <span className="text-xs font-bold text-gray-700">Queues are gathering players</span>
                          <span className="text-[11px] text-gray-400 italic mt-1">
                            {queueMode === 'smart_ladder'
                              ? 'Waiting for at least 4 checked-in players in the queue to form a match'
                              : 'Waiting for at least 4 checked-in players of the same level to form matches'}
                          </span>
                        </div>
                      );
                    }

                    return (
                      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                        {displayMatches.map((candidate, index) => {
                          const { matchData, level } = candidate;

                          return (
                            <div key={`candidate-match-${level}-${index}`} className="bg-white rounded-2xl p-4 md:p-5 border border-gray-200 shadow-2xs relative overflow-hidden flex flex-col justify-between">
                              <div className={`absolute top-0 left-0 right-0 h-1 ${index === 0 ? 'bg-cyan-500' : 'bg-gray-300'}`} />
                              
                              <div className="flex justify-between items-center mb-4">
                                <span className="text-[10px] font-black tracking-wider uppercase text-cyan-700 bg-cyan-50 border border-cyan-200 px-3 py-1 rounded-full flex items-center gap-1.5">
                                  <span className={`w-2 h-2 rounded-full ${index === 0 ? 'bg-cyan-500 animate-ping' : 'bg-gray-400'}`} /> 
                                  {index === 0 ? 'Top Priority Queue' : `Priority #${index + 1}`}
                                </span>
                                <span className={`text-xs font-black px-3 py-1 rounded-lg border shadow-2xs ${getCourtLevelBadgeStyle(level)}`}>
                                  {queueMode === 'smart_ladder' ? `Avg Level ${level}` : `Level ${level}`}
                                </span>
                              </div>

                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                <div className="bg-gray-50 border border-cyan-200 p-3 rounded-xl flex flex-col justify-between">
                                  <span className="text-[10px] font-black tracking-wider text-cyan-700 uppercase mb-2 flex items-center gap-1">
                                    <div className="w-1.5 h-1.5 rounded-full bg-cyan-500" /> Team A
                                  </span>
                                  <div className="space-y-1.5">
                                    {matchData.teamA.map((p) => (
                                      <div key={p.id}>
                                        <div
                                          onClick={(e) => togglePlayerInspection(p.id, e)}
                                          title={`Level ${p.level}${p.partnerId ? ' • Linked Partner' : ''}`}
                                          className="text-xs font-bold text-gray-800 flex items-center justify-between bg-white px-2.5 py-2 rounded-lg border border-gray-200 gap-2 cursor-pointer"
                                        >
                                          <span className="leading-snug break-words min-w-0 flex-1">{p.name}</span>
                                          {p.partnerId && (
                                            <span className="text-[10px] bg-amber-50 text-amber-700 px-1.5 py-0.5 rounded font-mono border border-amber-200 shrink-0">
                                              Linked
                                            </span>
                                          )}
                                        </div>
                                        {renderPlayerTooltipBadge(p)}
                                      </div>
                                    ))}
                                  </div>
                                </div>

                                <div className="bg-gray-50 border border-rose-200 p-3 rounded-xl flex flex-col justify-between">
                                  <span className="text-[10px] font-black tracking-wider text-rose-700 uppercase mb-2 flex items-center gap-1">
                                    <div className="w-1.5 h-1.5 rounded-full bg-rose-500" /> Team B
                                  </span>
                                  <div className="space-y-1.5">
                                    {matchData.teamB.map((p) => (
                                      <div key={p.id}>
                                        <div
                                          onClick={(e) => togglePlayerInspection(p.id, e)}
                                          title={`Level ${p.level}${p.partnerId ? ' • Linked Partner' : ''}`}
                                          className="text-xs font-bold text-gray-800 flex items-center justify-between bg-white px-2.5 py-2 rounded-lg border border-gray-200 gap-2 cursor-pointer"
                                        >
                                          <span className="leading-snug break-words min-w-0 flex-1">{p.name}</span>
                                          {p.partnerId && (
                                            <span className="text-[10px] bg-amber-50 text-amber-700 px-1.5 py-0.5 rounded font-mono border border-amber-200 shrink-0">
                                              Linked
                                            </span>
                                          )}
                                        </div>
                                        {renderPlayerTooltipBadge(p)}
                                      </div>
                                    ))}
                                  </div>
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    );
                  })()}
                </div>
              </div>
            )}

            {/* COURTS SECTION */}
            <div className="space-y-4">
              <div className="flex justify-between items-center">
                <h2 className="text-base md:text-lg font-black uppercase tracking-wider text-gray-900 flex items-center gap-2">
                  <LayoutGrid className="w-5 h-5 text-cyan-600"/> Active Courts ({courts.length})
                </h2>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {courts.map((court) => {
                  return (
                    <div 
                      key={court.id} 
                      className={`bg-white border rounded-3xl p-5 shadow-sm transition flex flex-col justify-between relative overflow-hidden ${
                        court.isLive ? 'border-cyan-500 ring-2 ring-cyan-500/10' : 'border-gray-200'
                      }`}
                    >
                      <div className="flex justify-between items-center mb-4 pb-3 border-b border-gray-100">
                        <div className="flex items-center gap-2">
                          {editingCourtId === court.id ? (
                            <div className="flex items-center gap-1.5">
                              <input
                                type="text"
                                value={tempCourtName}
                                onChange={(e) => setTempCourtName(e.target.value)}
                                className="bg-gray-50 border border-cyan-500 rounded-lg px-2 py-1 text-xs font-bold text-gray-900 outline-none w-28"
                                autoFocus
                              />
                              <button
                                onClick={() => handleSaveCourtName(court.id)}
                                className="p-1 bg-cyan-600 text-white rounded-lg hover:bg-cyan-500 cursor-pointer"
                              >
                                <Check className="w-3.5 h-3.5"/>
                              </button>
                            </div>
                          ) : (
                            <div className="flex items-center gap-1.5 group">
                              <h3 className="font-extrabold text-sm text-gray-900 uppercase tracking-wide">{court.name}</h3>
                              <button
                                onClick={() => {
                                  setEditingCourtId(court.id);
                                  setTempCourtName(court.name);
                                }}
                                className="opacity-100 group-hover:opacity-100 text-gray-400 hover:text-cyan-600 transition cursor-pointer"
                                title="Edit Court Name"
                              >
                                <Edit2 className="w-3 h-3"/>
                              </button>
                            </div>
                          )}
                        </div>

                        <div className="flex items-center gap-2">
                          {court.isLive && (
                            <button
                              onClick={() => handleAnnounceMatch(court)}
                              className="px-2.5 py-1 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 rounded-lg text-xs font-bold flex items-center gap-1 transition cursor-pointer shadow-2xs"
                              title="Announce Match Players"
                            >
                              <Volume2 className="w-3.5 h-3.5"/> Announce
                            </button>
                          )}

                          {court.isLive ? (
                            <span className="text-[10px] font-black tracking-wider uppercase bg-emerald-50 text-emerald-700 border border-emerald-200 px-2.5 py-1 rounded-full flex items-center gap-1.5 animate-pulse">
                              <span className="w-2 h-2 rounded-full bg-emerald-500" /> 
                            </span>
                          ) : (
                            <span className="text-[10px] font-black tracking-wider uppercase bg-gray-100 text-gray-500 border border-gray-200 px-2.5 py-1 rounded-full">
                              Available
                            </span>
                          )}
                        </div>
                      </div>

                      {court.isLive ? (
                        <div className="space-y-4 my-auto">
                          {isIndependentCategory && (
                            <div className="flex justify-center mb-2">
                              <span className={`text-xs font-black px-3 py-1 rounded-lg border shadow-2xs ${getCourtLevelBadgeStyle(court.level || 1)}`}>
                                {queueMode === 'smart_ladder' ? `Ladder Match (Avg Lvl ${court.level || defaultCheckInLevel})` : `Level ${court.level || 1} Match`}
                              </span>
                            </div>
                          )}

                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <div className="bg-cyan-50/50 border border-cyan-200/80 rounded-2xl p-3 flex flex-col justify-between">
                              <div className="flex justify-between items-center mb-2">
                                <span className="text-[10px] font-black tracking-wider uppercase text-cyan-700">Team A</span>
                                {court.firstServe === 'A' && (
                                  <span className="text-[9px] font-black bg-cyan-600 text-white px-2 py-0.5 rounded-md uppercase tracking-wider shadow-2xs">Serve</span>
                                )}
                              </div>
                              <div className="space-y-1.5">
                                {court.teamA.map((p) => (
                                  <div key={p.id}>
                                    <div
                                      onClick={(e) => togglePlayerInspection(p.id, e)}
                                      title={`Level ${p.level}${p.partnerId ? ' • Linked Partner' : ''}`}
                                      className="text-xs sm:text-sm font-bold text-gray-900 bg-white px-3 py-2 rounded-xl border border-cyan-100 shadow-2xs leading-snug break-words cursor-pointer"
                                    >
                                      {p.name}
                                    </div>
                                    {renderPlayerTooltipBadge(p)}
                                  </div>
                                ))}
                              </div>
                            </div>

                            <div className="bg-rose-50/50 border border-rose-200/80 rounded-2xl p-3 flex flex-col justify-between">
                              <div className="flex justify-between items-center mb-2">
                                <span className="text-[10px] font-black tracking-wider uppercase text-rose-700">Team B</span>
                                {court.firstServe === 'B' && (
                                  <span className="text-[9px] font-black bg-rose-600 text-white px-2 py-0.5 rounded-md uppercase tracking-wider shadow-2xs">Serve</span>
                                )}
                              </div>
                              <div className="space-y-1.5">
                                {court.teamB.map((p) => (
                                  <div key={p.id}>
                                    <div
                                      onClick={(e) => togglePlayerInspection(p.id, e)}
                                      title={`Level ${p.level}${p.partnerId ? ' • Linked Partner' : ''}`}
                                      className="text-xs sm:text-sm font-bold text-gray-900 bg-white px-3 py-2 rounded-xl border border-rose-100 shadow-2xs leading-snug break-words cursor-pointer"
                                    >
                                      {p.name}
                                    </div>
                                    {renderPlayerTooltipBadge(p)}
                                  </div>
                                ))}
                              </div>
                            </div>
                          </div>

                          <div className="pt-2 space-y-2">
                            <div className="text-center mb-1">
                              <span className="text-[11px] text-gray-400 font-bold uppercase tracking-wider">Elapsed Time: </span>
                              <span className="text-xs font-mono font-bold text-gray-700">
                                {formatDuration(court.startTime ? Math.floor((now - court.startTime) / 1000) : 0)}
                              </span>
                            </div>

                            <div className="flex justify-center">
                              <button
                                onClick={() => {
                                  if (swappingCourtId === court.id) {
                                    setSwappingCourtId(null);
                                  } else {
                                    setSwappingCourtId(court.id);
                                    setCourtSwapSelection({ aIdx: 0, bIdx: 0 });
                                  }
                                }}
                                className="px-3 py-1.5 rounded-xl text-[11px] font-bold transition flex items-center gap-1.5 bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 cursor-pointer shadow-2xs"
                                title="Swap players between Team A and Team B"
                              >
                                <Repeat className="w-3 h-3"/> {swappingCourtId === court.id ? 'Cancel Swap' : 'Swap Pairs'}
                              </button>
                            </div>

                            {swappingCourtId === court.id && court.teamA.length > 0 && court.teamB.length > 0 && (
                              <div className="bg-amber-50/70 border border-amber-200 rounded-xl p-2.5 flex flex-col gap-2 text-xs">
                                <div className="flex items-center gap-1.5">
                                  <select
                                    value={courtSwapSelection.aIdx}
                                    onChange={(e) => setCourtSwapSelection(s => ({ ...s, aIdx: Number(e.target.value) }))}
                                    className="flex-1 bg-white border border-gray-200 rounded-lg px-2 py-1 text-[11px] font-bold text-cyan-900 outline-none"
                                  >
                                    {court.teamA.map((p, i) => (
                                      <option key={`csa-${p.id}`} value={i}>{p.name}</option>
                                    ))}
                                  </select>
                                  <span className="text-[10px] font-black text-amber-700">⇄</span>
                                  <select
                                    value={courtSwapSelection.bIdx}
                                    onChange={(e) => setCourtSwapSelection(s => ({ ...s, bIdx: Number(e.target.value) }))}
                                    className="flex-1 bg-white border border-gray-200 rounded-lg px-2 py-1 text-[11px] font-bold text-rose-900 outline-none"
                                  >
                                    {court.teamB.map((p, i) => (
                                      <option key={`csb-${p.id}`} value={i}>{p.name}</option>
                                    ))}
                                  </select>
                                </div>
                                <button
                                  onClick={() => handleSwapCourtPairs(court.id, courtSwapSelection.aIdx, courtSwapSelection.bIdx)}
                                  className="w-full py-1.5 bg-amber-600 hover:bg-amber-500 text-white font-bold rounded-lg text-[11px] cursor-pointer transition"
                                >
                                  Confirm Pair Swap
                                </button>
                              </div>
                            )}

                            <div className="grid grid-cols-2 gap-2">
                              <button
                                onClick={() => handleFinishMatch(court.id, 'A')}
                                className="py-2.5 bg-cyan-600 hover:bg-cyan-500 text-white font-extrabold rounded-xl text-xs transition cursor-pointer shadow-xs flex items-center justify-center gap-1.5"
                              >
                                <CheckCircle2 className="w-4 h-4"/> Team A Wins
                              </button>
                              <button
                                onClick={() => handleFinishMatch(court.id, 'B')}
                                className="py-2.5 bg-rose-600 hover:bg-rose-500 text-white font-extrabold rounded-xl text-xs transition cursor-pointer shadow-xs flex items-center justify-center gap-1.5"
                              >
                                <CheckCircle2 className="w-4 h-4"/> Team B Wins
                              </button>
                            </div>
                          </div>
                        </div>
                      ) : (
                        <div className="py-8 text-center my-auto space-y-4">
                          <div className="w-14 h-14 rounded-2xl bg-gray-50 border border-gray-200 flex items-center justify-center mx-auto text-gray-400">
                            <Play className="w-6 h-6 ml-0.5"/>
                          </div>
                          <div>
                            <span className="text-xs font-bold text-gray-700 block">Court is ready for next match</span>
                            <span className="text-[11px] text-gray-400 mt-0.5 block">Click below to pull next players from queue</span>
                          </div>
                          <button
                            onClick={() => generateMatchForCourt(court.id)}
                            className="w-full py-3 bg-cyan-600 hover:bg-cyan-500 text-white font-extrabold rounded-xl text-xs transition cursor-pointer shadow-md shadow-cyan-950/10 flex items-center justify-center gap-2"
                          >
                            <Play className="w-3.5 h-3.5 fill-current"/> Start Match on {court.name}
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* QUEUES SECTION: SEPARATE LONGEST-WAIT PRIORITY VIEW + SEPARATE PER-LEVEL QUEUES */}
            {queueMode === 'smart_ladder' && (
              <div className="space-y-6 pt-4 border-t border-gray-200">
                <div className="space-y-3">
                  <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2">
                    <div>
                      <h2 className="text-lg md:text-xl font-bold text-gray-900 flex items-center gap-2">
                        <Clock className="w-5 h-5 text-amber-500"/> Priority Queue — Longest Waiting Time ({longestWaitPriorityQueue.length} Waiting)
                      </h2>
                      <p className="text-xs text-gray-500">
                        Separate priority view: 0-game / newly checked-in players are prioritized first, then longest waiting time.
                      </p>
                    </div>
                  </div>

                  <div className="bg-amber-50/40 border border-amber-200 rounded-2xl p-4 shadow-2xs">
                    {longestWaitPriorityQueue.length === 0 ? (
                      <p className="text-xs text-gray-400 italic py-5 text-center">No players currently waiting in the queue.</p>
                    ) : (
                      <div className="overflow-x-auto">
                        <div className="min-w-[440px] space-y-2 max-h-[300px] overflow-y-auto pr-1">
                          <div className="flex items-center justify-between px-4 py-1 text-[10px] font-extrabold uppercase tracking-wider text-gray-500">
                            <span className="flex-1 min-w-0">Player</span>
                            <div className="flex items-center gap-3 shrink-0">
                              <span className="w-20 text-center">Level</span>
                              <span className="w-24 text-center">Waiting Time</span>
                            </div>
                          </div>

                          {longestWaitPriorityQueue.map((player, idx) => (
                            <div
                              key={`wait-prio-${player.id}`}
                              className="flex items-center justify-between px-4 py-2.5 bg-white border border-amber-200/80 rounded-xl text-xs gap-3 shadow-2xs"
                            >
                              <div className="flex items-center gap-2.5 truncate min-w-0 flex-1">
                                <span className={`font-black shrink-0 w-7 ${idx === 0 ? 'text-amber-600' : 'text-gray-400'}`}>
                                  #{idx + 1}
                                </span>
                                <span className="font-bold text-gray-900 truncate flex items-center gap-1.5 min-w-0">
                                  <span className="truncate">{player.name}</span>
                                  {(player.gamesPlayed || 0) === 0 && (
                                    <span className="text-[9px] font-black uppercase bg-emerald-50 text-emerald-700 border border-emerald-200 px-1.5 py-0.5 rounded shrink-0">
                                      New
                                    </span>
                                  )}
                                  {player.partnerId && <Link className="w-3 h-3 text-amber-500 shrink-0" title="Has Fixed Partner"/>}
                                </span>
                              </div>

                              <div className="flex items-center gap-3 shrink-0">
                                <div className="w-20 flex justify-center shrink-0">
                                  <span className={`text-[11px] font-extrabold px-2.5 py-0.5 rounded-lg border shadow-2xs inline-block text-center min-w-[64px] ${getCourtLevelBadgeStyle(player.level)}`}>
                                    Lvl {player.level}
                                  </span>
                                </div>
                                <div className="w-24 flex justify-center shrink-0">
                                  <span className="text-[11px] font-mono text-gray-700 font-semibold bg-amber-50 border border-amber-200 px-2 py-0.5 rounded flex items-center justify-center gap-1 w-full">
                                    <Clock className="w-3 h-3 text-amber-600 shrink-0"/> {formatWaitTime(player.checkedInAt)}
                                  </span>
                                </div>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                <div className="space-y-3">
                  <div>
                    <h2 className="text-lg md:text-xl font-bold text-gray-900 flex items-center gap-2">
                      <Layers className="w-5 h-5 text-cyan-600"/> Queues by Level
                    </h2>
                    <p className="text-xs text-gray-500">
                      Waiting players separated by level (0-game / newly checked-in players first, then longest wait within each level).
                    </p>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                    {Array.from({ length: totalLevelCount }, (_, i) => i + 1).map((lvl) => {
                      const levelQueue = getQueueForLevelIndependent(lvl);
                      return (
                        <div key={`smart-level-q-${lvl}`} className="bg-gray-50 border border-gray-200 rounded-2xl p-4 shadow-2xs flex flex-col justify-between">
                          <div>
                            <div className="flex justify-between items-center mb-3 pb-2 border-b border-gray-200">
                              <span className="font-extrabold text-sm text-gray-900 flex items-center gap-1.5">
                                Level {lvl} Queue
                              </span>
                              <span className={`text-xs font-extrabold px-2.5 py-0.5 rounded-full border shadow-2xs ${getCourtLevelBadgeStyle(lvl)}`}>
                                {levelQueue.length} waiting
                              </span>
                            </div>

                            {levelQueue.length === 0 ? (
                              <p className="text-xs text-gray-400 italic py-3 text-center">No players currently in Level {lvl} queue</p>
                            ) : (
                              <div className="space-y-1.5 max-h-[200px] overflow-y-auto pr-1">
                                {levelQueue.map((player, idx) => (
                                  <div key={player.id} className="flex justify-between items-center px-3 py-2 bg-white border border-gray-200 rounded-xl text-xs gap-2">
                                    <div className="flex items-center gap-2 truncate min-w-0 flex-1">
                                      <span className="font-bold text-gray-400 shrink-0">#{idx + 1}</span>
                                      <span className="font-bold text-gray-800 truncate flex items-center gap-1.5 min-w-0">
                                        <span className="truncate">{player.name}</span>
                                        {(player.gamesPlayed || 0) === 0 && (
                                          <span className="text-[9px] font-black uppercase bg-emerald-50 text-emerald-700 border border-emerald-200 px-1.5 py-0.5 rounded shrink-0">
                                            New
                                          </span>
                                        )}
                                        {player.partnerId && <Link className="w-3 h-3 text-amber-500 shrink-0" title="Has Fixed Partner"/>}
                                      </span>
                                    </div>
                                  </div>
                                ))}
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {/* QUEUES SECTION: PER-LEVEL QUEUES FOR STANDARD INDEPENDENT */}
            {queueMode === 'independent' && (
              <div className="space-y-4 pt-4 border-t border-gray-200">
                <h2 className="text-lg md:text-xl font-bold text-gray-900 flex items-center gap-2">
                  <Layers className="w-5 h-5 text-cyan-600"/> Level Queues (Waiting Lists)
                </h2>

                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                  {Array.from({ length: totalLevelCount }, (_, i) => i + 1).map((lvl) => {
                    const levelQueue = getQueueForLevelIndependent(lvl);
                    return (
                      <div key={`level-q-${lvl}`} className="bg-gray-50 border border-gray-200 rounded-2xl p-4 shadow-2xs flex flex-col justify-between">
                        <div>
                          <div className="flex justify-between items-center mb-3 pb-2 border-b border-gray-200">
                            <span className="font-extrabold text-sm text-gray-900 flex items-center gap-1.5">
                              Level {lvl} Queue
                            </span>
                            <span className={`text-xs font-extrabold px-2.5 py-0.5 rounded-full border shadow-2xs ${getCourtLevelBadgeStyle(lvl)}`}>
                              {levelQueue.length} waiting
                            </span>
                          </div>

                          {levelQueue.length === 0 ? (
                            <p className="text-xs text-gray-400 italic py-3 text-center">No players currently in Level {lvl} queue</p>
                          ) : (
                            <div className="space-y-1.5 max-h-[160px] overflow-y-auto pr-1">
                              {levelQueue.map((player, idx) => (
                                <div key={player.id} className="flex justify-between items-center px-3 py-1.5 bg-white border border-gray-200 rounded-xl text-xs gap-1">
                                  <div className="flex items-center gap-2 truncate min-w-0 flex-1">
                                    <span className="font-bold text-gray-400 shrink-0">#{idx + 1}</span>
                                    <span className="font-bold text-gray-800 truncate flex items-center gap-1 min-w-0">
                                      <span className="truncate">{player.name}</span> 
                                      {player.partnerId && <Link className="w-3 h-3 text-amber-500 shrink-0" title="Has Fixed Partner"/>}
                                    </span>
                                  </div>
                                  <div className="flex items-center gap-2 shrink-0">
                                    <span className="text-[11px] font-mono text-cyan-700 font-semibold bg-cyan-50 border border-cyan-200 px-2 py-0.5 rounded flex items-center gap-1">
                                      <Trophy className="w-3 h-3 text-cyan-500 inline"/> {player.gamesPlayed}G
                                    </span>
                                  </div>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}

        {/* TAB 2: PLAYERS ROSTER */}
        {activeTab === 'players' && (
          <section className="grid grid-cols-1 md:grid-cols-3 gap-6 animate-in fade-in duration-200">
            <div className="bg-gray-50 border border-gray-200 rounded-2xl p-5 flex flex-col justify-between shadow-2xs">
              <div>
                <div className="flex justify-between items-center mb-4 flex-wrap gap-2">
                  <h2 className="text-lg font-bold text-gray-900 flex items-center gap-2">
                    <UserPlus className="w-5 h-5 text-cyan-600"/> Add Player
                  </h2>
                  <button
                    type="button"
                    onClick={() => setShowImportModal(true)}
                    className="bg-gray-200 hover:bg-gray-300 text-gray-700 text-xs font-bold px-3 py-1.5 rounded-xl transition cursor-pointer flex items-center gap-1.5 shadow-2xs"
                  >
                    <Upload className="w-3.5 h-3.5"/> Import List
                  </button>
                </div>

                <form onSubmit={handleAddPlayer} className="space-y-3">
                  <div className="flex flex-col sm:flex-row gap-2">
                    <input
                      type="text"
                      placeholder="Player Name"
                      value={playerName}
                      onChange={(e) => setPlayerName(e.target.value)}
                      className="w-full bg-white border border-gray-200 focus:border-cyan-500 rounded-xl px-3.5 py-2.5 text-sm text-gray-900 placeholder-gray-400 outline-none transition"
                    />
                    <button
                      type="submit"
                      className="bg-cyan-600 hover:bg-cyan-500 text-white font-bold px-5 py-2.5 rounded-xl text-sm transition cursor-pointer shrink-0 shadow-2xs"
                    >
                      Add Player
                    </button>
                  </div>
                  <div className="text-[11px] text-gray-500 font-medium">
                    New players will check into <strong className="text-amber-600">Level {defaultCheckInLevel}</strong> by default.
                  </div>
                </form>
              </div>
            </div>

            <div className="bg-gray-50 border border-gray-200 rounded-2xl p-5 flex flex-col justify-between shadow-2xs">
              <div>
                <h2 className="text-lg font-bold text-gray-900 mb-3 flex items-center gap-2">
                  <Link className="w-5 h-5 text-amber-500"/> Set Fixed Partner
                </h2>

                <form onSubmit={handleLinkPartners} className="space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <select
                      value={partnerP1}
                      onChange={(e) => setPartnerP1(e.target.value)}
                      className="bg-white border border-gray-200 text-xs rounded-xl px-2.5 py-2.5 font-semibold text-gray-800 outline-none cursor-pointer w-full"
                    >
                      <option value="">Player 1</option>
                      {roster.map((p) => (
                        <option key={`p1-${p.id}`} value={p.id}>{p.name}</option>
                      ))}
                    </select>

                    <select
                      value={partnerP2}
                      onChange={(e) => setPartnerP2(e.target.value)}
                      className="bg-white border border-gray-200 text-xs rounded-xl px-2.5 py-2.5 font-semibold text-gray-800 outline-none cursor-pointer w-full"
                    >
                      <option value="">Player 2</option>
                      {roster.map((p) => (
                        <option key={`p2-${p.id}`} value={p.id}>{p.name}</option>
                      ))}
                    </select>
                  </div>

                  <button
                    type="submit"
                    className="w-full bg-amber-600 hover:bg-amber-500 text-white font-bold py-2.5 rounded-xl text-xs transition cursor-pointer shadow-2xs"
                  >
                    Link Partners Together
                  </button>
                </form>
              </div>
            </div>

            <div className="bg-gray-50 border border-gray-200 rounded-2xl p-5 shadow-2xs flex flex-col justify-between">
              <div>
                <h2 className="text-lg font-bold text-gray-900 mb-2">Roster Quick Stats</h2>
                <div className="grid grid-cols-2 gap-3 text-xs pt-1">
                  <div className="bg-white border border-gray-200 p-2.5 rounded-xl">
                    <span className="text-gray-400 block font-bold uppercase text-[10px]">Total Roster</span>
                    <span className="text-lg font-extrabold text-gray-900">{roster.length}</span>
                  </div>
                  <div className="bg-white border border-gray-200 p-2.5 rounded-xl">
                    <span className="text-gray-400 block font-bold uppercase text-[10px]">Checked In</span>
                    <span className="text-lg font-extrabold text-emerald-600">{roster.filter(p => p.isCheckedIn).length}</span>
                  </div>
                </div>
              </div>
            </div>

            {/* CHECKED-IN PLAYERS SECTION */}
            <div className="md:col-span-3 bg-gray-50 border border-gray-200 rounded-2xl p-5 shadow-2xs">
              <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 mb-4 pb-3 border-b border-gray-200">
                <div className="flex items-center gap-2">
                  <UserCheck className="w-5 h-5 text-emerald-600"/>
                  <h2 className="text-base font-bold text-gray-900 uppercase tracking-wide">
                    Checked-In Players ({roster.filter(p => p.isCheckedIn).length})
                  </h2>
                </div>

                <div className="relative w-full sm:w-64">
                  <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2"/>
                  <input
                    type="text"
                    placeholder="Search checked-in..."
                    value={checkedInSearch}
                    onChange={(e) => setCheckedInSearch(e.target.value)}
                    className="w-full bg-white border border-gray-200 focus:border-cyan-500 rounded-xl pl-9 pr-3 py-1.5 text-xs text-gray-900 outline-none transition"
                  />
                </div>
              </div>

              <div className="space-y-3">
                {roster.filter(p => p.isCheckedIn && p.name.toLowerCase().includes(checkedInSearch.toLowerCase())).length === 0 ? (
                  <p className="text-xs text-gray-400 italic py-4 text-center">No checked-in players found matching search.</p>
                ) : (
                  roster
                    .filter(p => p.isCheckedIn && p.name.toLowerCase().includes(checkedInSearch.toLowerCase()))
                    .map((player) => {
                      const partnerName = getPartnerName(player.partnerId);
                      const isOnCourt = activeCourtPlayerIds.has(player.id);

                      const handleCheckoutPlayer = (playerId) => {
                        const targetCourt = courts.find(c => [...c.teamA, ...c.teamB].some(p => p.id === playerId));

                        if (targetCourt) {
                          let replacementCandidate = null;
                          if (queueMode === 'dependent') {
                            const courtQueue = getQueueForCourtDependent(targetCourt.id);
                            replacementCandidate = courtQueue.find(p => p.id !== playerId && !activeCourtPlayerIds.has(p.id) && p.level === player.level) || courtQueue.find(p => p.id !== playerId && !activeCourtPlayerIds.has(p.id));
                          } else if (queueMode === 'smart_ladder') {
                            replacementCandidate = [...unifiedSmartQueue]
                              .filter(p => p.id !== playerId && !activeCourtPlayerIds.has(p.id))
                              .sort((a, b) => {
                                const distA = Math.abs(a.level - player.level);
                                const distB = Math.abs(b.level - player.level);
                                if (distA !== distB) return distA - distB;
                                return (a.checkedInAt || 0) - (b.checkedInAt || 0);
                              })[0];
                          } else {
                            const levelQueue = getQueueForLevelIndependent(targetCourt.level || player.level);
                            replacementCandidate = levelQueue.find(p => p.id !== playerId && !activeCourtPlayerIds.has(p.id));
                          }

                          setCourts(prevCourts => prevCourts.map(c => {
                            if (c.id === targetCourt.id) {
                              const newTeamA = c.teamA.map(p => p.id === playerId && replacementCandidate ? replacementCandidate : p);
                              const newTeamB = c.teamB.map(p => p.id === playerId && replacementCandidate ? replacementCandidate : p);
                              return { ...c, teamA: newTeamA, teamB: newTeamB };
                            }
                            return c;
                          }));
                        }

                        handleToggleCheckIn(playerId);
                      };

                      return (
                        <div key={`ci-${player.id}`} className="bg-white border border-emerald-500/30 rounded-2xl p-4 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 shadow-2xs">
                          <div className="space-y-1 min-w-0 flex-1">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="font-extrabold text-sm text-gray-900 truncate">{player.name}</span>
                              {partnerName && (
                                <span className="text-[11px] text-cyan-700 font-semibold flex items-center gap-1 bg-cyan-50 px-2 py-0.5 rounded-md border border-cyan-100 truncate">
                                  <Link className="w-3 h-3 shrink-0"/> Partner: {partnerName}
                                </span>
                              )}
                            </div>
                            <div className="text-xs font-semibold text-gray-500 flex items-center gap-2 flex-wrap">
                              <span>W/L: <strong className="text-emerald-600">{player.wins}W</strong>-<strong className="text-rose-600">{player.losses}L</strong></span>
                              <span>•</span>
                              <span className={`text-[10px] font-extrabold px-2 py-0.5 rounded border ${getCourtLevelBadgeStyle(player.level)}`}>
                                Lvl {player.level}
                              </span>
                            </div>
                          </div>

                          <div className="flex items-center gap-2 sm:gap-3 flex-wrap w-full sm:w-auto justify-between sm:justify-end pt-2 sm:pt-0 border-t sm:border-t-0 border-gray-100">
                            {isOnCourt ? (
                              <span className="px-3 py-1 bg-emerald-50 text-emerald-700 font-bold text-xs rounded-xl border border-emerald-200">
                                On Court (Active)
                              </span>
                            ) : (
                              <span className="px-3 py-1 bg-cyan-50 text-cyan-700 font-bold text-xs rounded-xl border border-cyan-200 font-mono">
                                Wait: {formatWaitTime(player.checkedInAt)}
                              </span>
                            )}

                            <div className="flex items-center gap-1.5">
                              {player.partnerId && !isOnCourt && (
                                <button
                                  onClick={() => handleUnlinkPartner(player.id)}
                                  className="px-2.5 py-1.5 bg-amber-50 hover:bg-amber-100 text-amber-700 rounded-xl transition cursor-pointer text-xs font-bold border border-amber-200"
                                  title="Unlink Partner"
                                >
                                  Unlink
                                </button>
                              )}

                              <button
                                onClick={() => handleCheckoutPlayer(player.id)}
                                className="px-3 py-1.5 bg-rose-50 hover:bg-rose-100 text-rose-700 rounded-xl transition cursor-pointer text-xs font-bold border border-rose-200 flex items-center gap-1"
                              >
                                <UserX className="w-3.5 h-3.5"/> Check Out
                              </button>
                            </div>
                          </div>
                        </div>
                      );
                    })
                )}
              </div>
            </div>

            {/* UNCHECKED / COMPLETE PLAYER POOL SECTION */}
            <div className="md:col-span-3 bg-gray-50 border border-gray-200 rounded-2xl p-5 shadow-2xs">
              <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 mb-4 pb-3 border-b border-gray-200">
                <div className="flex items-center gap-2">
                  <Users className="w-5 h-5 text-cyan-600"/>
                  <h2 className="text-base font-bold text-gray-900 uppercase tracking-wide">
                    Available Player Pool ({roster.filter(p => !p.isCheckedIn).length})
                  </h2>
                </div>

                <div className="relative w-full sm:w-64">
                  <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2"/>
                  <input
                    type="text"
                    placeholder="Search player pool..."
                    value={poolSearch}
                    onChange={(e) => setPoolSearch(e.target.value)}
                    className="w-full bg-white border border-gray-200 focus:border-cyan-500 rounded-xl pl-9 pr-3 py-1.5 text-xs text-gray-900 outline-none transition"
                  />
                </div>
              </div>

              <div className="space-y-3">
                {roster.filter(p => !p.isCheckedIn && p.name.toLowerCase().includes(poolSearch.toLowerCase())).length === 0 ? (
                  <p className="text-xs text-gray-400 italic py-4 text-center">No available players found matching search.</p>
                ) : (
                  roster
                    .filter(p => !p.isCheckedIn && p.name.toLowerCase().includes(poolSearch.toLowerCase()))
                    .map((player) => {
                      const partnerName = getPartnerName(player.partnerId);

                      return (
                        <div key={`pool-${player.id}`} className="bg-white border border-gray-200 rounded-2xl p-4 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 shadow-2xs">
                          <div className="space-y-1 min-w-0 flex-1">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="font-extrabold text-sm text-gray-900 truncate">{player.name}</span>
                              {partnerName && (
                                <span className="text-[11px] text-cyan-700 font-semibold flex items-center gap-1 bg-cyan-50 px-2 py-0.5 rounded-md border border-cyan-100 truncate">
                                  <Link className="w-3 h-3 shrink-0"/> Partner: {partnerName}
                                </span>
                              )}
                            </div>
                            <div className="text-xs font-semibold text-gray-500 flex items-center gap-2 flex-wrap">
                              <span>Played: <strong className="text-cyan-700">{player.gamesPlayed}</strong></span>
                              <span>•</span>
                              <span>W/L: <strong className="text-emerald-600">{player.wins}W</strong>-<strong className="text-rose-600">{player.losses}L</strong></span>
                              <span>•</span>
                              <span className={`text-[10px] font-extrabold px-2 py-0.5 rounded border ${getCourtLevelBadgeStyle(player.level)}`}>
                                Lvl {player.level}
                              </span>
                            </div>
                          </div>

                          <div className="flex items-center gap-2 sm:gap-3 flex-wrap w-full sm:w-auto justify-between sm:justify-end pt-2 sm:pt-0 border-t sm:border-t-0 border-gray-100">
                            <div className="flex items-center gap-1.5">
                              {player.partnerId && (
                                <button
                                  onClick={() => handleUnlinkPartner(player.id)}
                                  className="px-2.5 py-1.5 bg-amber-50 hover:bg-amber-100 text-amber-700 rounded-xl transition cursor-pointer text-xs font-bold border border-amber-200"
                                  title="Unlink Partner"
                                >
                                  Unlink
                                </button>
                              )}

                              <button
                                onClick={() => handleToggleCheckIn(player.id)}
                                className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl font-bold text-xs transition cursor-pointer flex items-center gap-1.5 shadow-2xs"
                              >
                                <UserPlus className="w-3.5 h-3.5"/> Check In
                              </button>
                            </div>

                            <button
                              onClick={() => handleRemoveFromRoster(player.id)}
                              className="p-1.5 bg-gray-50 hover:bg-rose-50 text-gray-400 hover:text-rose-600 rounded-xl border border-gray-200 hover:border-rose-200 transition cursor-pointer"
                              title="Delete Player"
                            >
                              <Trash2 className="w-4 h-4"/>
                            </button>
                          </div>
                        </div>
                      );
                    })
                )}
              </div>
            </div>
          </section>
        )}

        {/* TAB 3: LEADERBOARD */}
        {activeTab === 'leaderboard' && (
          <div className="space-y-6 animate-in fade-in duration-200">
            {podiumData.hasPodium && (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {renderPodiumStep(podiumData.rank2, 2)}
                {renderPodiumStep(podiumData.rank1, 1)}
                {renderPodiumStep(podiumData.rank3, 3)}
              </div>
            )}

            <div className="bg-gray-50 border border-gray-200 rounded-2xl p-5 shadow-2xs">
              <div className="flex flex-col md:flex-row justify-between items-stretch md:items-center gap-4 mb-6">
                <div>
                  <div className="flex items-center gap-2">
                    <Trophy className="w-5 h-5 text-amber-500"/>
                    <h2 className="text-base font-bold text-gray-900 uppercase tracking-wide">
                      Rankings & Standings
                    </h2>
                  </div>
                  <p className="text-[11px] text-gray-500 mt-0.5">
                    {queueMode === 'smart_ladder'
                      ? 'Competitive score: Rating × confidence ramp (45%), Wilson lower bound (25%), Level (15%), and normalized SoS (15%).'
                      : 'Ranked by Rating Score (Win/Loss %, Games Played volume, Strength of Schedule, H2H, and Level).'}
                  </p>
                </div>

                <div className="flex items-center gap-2 flex-wrap">
                  <div className="relative flex-1 sm:flex-initial">
                    <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2"/>
                    <input
                      type="text"
                      placeholder="Search player..."
                      value={leaderboardSearch}
                      onChange={(e) => setLeaderboardSearch(e.target.value)}
                      className="w-full sm:w-48 bg-white border border-gray-200 focus:border-cyan-500 rounded-xl pl-9 pr-3 py-2 text-xs text-gray-900 outline-none transition"
                    />
                  </div>

                  <select
                    value={leaderboardFilter}
                    onChange={(e) => setLeaderboardFilter(e.target.value)}
                    className="bg-white border border-gray-200 text-gray-800 font-bold rounded-xl px-3 py-2 text-xs outline-none cursor-pointer focus:border-cyan-500 shadow-2xs"
                  >
                    <option value="all">All Players</option>
                    <option value="checkedIn">Checked-In Only</option>
                  </select>
                </div>
              </div>

              <div className="space-y-3">
                {filteredLeaderboard.length === 0 ? (
                  <div className="bg-white border border-gray-200 rounded-2xl p-8 text-center text-gray-400 italic">
                    No players found matching your filter or search criteria.
                  </div>
                ) : (
                  <div>
                    <div className="hidden md:grid grid-cols-5 gap-4 px-4 pb-2 text-[11px] font-extrabold uppercase text-gray-400 tracking-wider">
                      <div className="font-bold">Rank & Player</div>
                      <div className="text-center font-bold">{queueMode === 'dependent' ? 'Court' : 'Level'}</div>
                      <div className="font-bold">Raw Win %</div>
                      <div className="md:col-span-2 text-center font-bold">Performance Stats</div>
                    </div>

                    <div className="space-y-3">
                      {filteredLeaderboard.map((player) => {
                        const rawWinRatePercent = Math.round(player.rawWinRate * 100);
                        const partnerName = getPartnerName(player.partnerId);
                        const courtOrLevelVal = queueMode === 'dependent' ? (player.assignedCourt || 1) : player.level;

                        return (
                          <div
                            key={`lb-${player.id}`}
                            className={`bg-white border rounded-2xl p-4 transition-all shadow-2xs grid grid-cols-1 md:grid-cols-5 items-center gap-4 relative overflow-hidden ${
                              player.calculatedRank === 1 
                                ? 'border-amber-300 ring-2 ring-amber-300/20 bg-amber-50/20' 
                                : player.calculatedRank === 2
                                ? 'border-slate-300 bg-slate-50/20'
                                : player.calculatedRank === 3
                                ? 'border-amber-800/30 bg-amber-900/5'
                                : 'border-gray-200'
                            }`}
                          >
                            <div className="flex items-center gap-3.5 md:col-span-1 min-w-0">
                              <div className={`w-9 h-9 rounded-xl flex items-center justify-center font-extrabold text-xs shrink-0 ${
                                player.calculatedRank === 1 
                                  ? 'bg-amber-400 text-amber-950 shadow-xs' 
                                  : player.calculatedRank === 2
                                  ? 'bg-slate-300 text-slate-800'
                                  : player.calculatedRank === 3
                                  ? 'bg-amber-800/20 text-amber-900'
                                  : 'bg-gray-100 text-gray-700'
                              }`}>
                                #{player.calculatedRank}
                              </div>

                              <div className="space-y-1 min-w-0 flex-1">
                                <div className="flex items-center gap-2 flex-wrap">
                                  <span className="font-extrabold text-sm text-gray-900 truncate">{player.name}</span>
                                  {player.calculatedRank === 1 && <Crown className="w-4 h-4 text-amber-500 fill-amber-500 shrink-0"/>}
                                  {!player.isQualified && (
                                    <span className="text-[9px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded bg-gray-100 text-gray-500 border border-gray-200">
                                      Provisional
                                    </span>
                                  )}
                                </div>

                                {partnerName && (
                                  <div className="text-[11px] font-semibold text-cyan-700 flex items-center gap-1 truncate">
                                    <Link className="w-3 h-3 shrink-0"/> Partner: {partnerName}
                                  </div>
                                )}
                              </div>
                            </div>

                            <div className="flex items-center md:justify-center">
                              <span className={`px-3 py-1 rounded-lg font-extrabold text-xs border shadow-2xs inline-block text-center min-w-[36px] ${getCourtLevelBadgeStyle(courtOrLevelVal)}`}>
                                {courtOrLevelVal}
                              </span>
                            </div>

                            <div className="space-y-1.5 md:col-span-1">
                              <div className="flex justify-between items-center text-xs">
                                <span className="font-extrabold text-amber-600">{rawWinRatePercent}%</span>
                              </div>
                              <div className="w-full bg-gray-100 rounded-full h-2.5 overflow-hidden border border-gray-200">
                                <div
                                  className={`h-full rounded-full transition-all duration-500 ${
                                    rawWinRatePercent >= 60 ? 'bg-emerald-500' : rawWinRatePercent >= 45 ? 'bg-amber-500' : 'bg-rose-500'
                                  }`}
                                  style={{ width: `${rawWinRatePercent}%` }}
                                />
                              </div>
                            </div>

                            <div className="grid grid-cols-5 gap-2 md:col-span-2 pt-2 md:pt-0 border-t md:border-t-0 border-gray-100 text-xs font-semibold text-center">
                              <div className="px-1">
                                <span className="text-[10px] text-gray-400 block uppercase font-bold">Played</span>
                                <span className="text-cyan-700 font-extrabold text-sm">{player.gamesPlayed}</span>
                              </div>

                              <div className="px-1">
                                <span className="text-[10px] text-gray-400 block uppercase font-bold">W / L</span>
                                <span className="text-gray-800 font-bold">
                                  <span className="text-emerald-600">{player.wins}</span> - <span className="text-rose-600">{player.losses}</span>
                                </span>
                              </div>

                              <div className="px-1">
                                <span className="text-[10px] text-gray-400 block uppercase font-bold" title="Schedule Strength">SoS</span>
                                <span className="text-purple-600 font-bold">{player.scheduleStrength || 0}%</span>
                              </div>

                              <div className="px-1">
                                <span className="text-[10px] text-gray-400 block uppercase font-bold" title="Final Rating Score">Score</span>
                                <span className="text-cyan-700 font-extrabold font-mono">
                                  {Math.round((player.finalScore || 0) * 1000)}
                                </span>
                              </div>

                              <div className="px-1">
                                <span className="text-[10px] text-gray-400 block uppercase font-bold">Played Time</span>
                                <span className="text-cyan-700 font-bold font-mono">
                                  {formatDuration(player.timePlayedSec)}
                                </span>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* TAB 4: PLAYER SEARCH & MATCH HISTORY LOOKUP */}
        {activeTab === 'searchPlayer' && (
          <div className="space-y-6 animate-in fade-in duration-200">
            <div className="bg-gray-50 border border-gray-200 rounded-2xl p-5 shadow-2xs">
              <div className="flex items-center gap-3 mb-4">
                <Search className="w-6 h-6 text-cyan-600"/>
                <h2 className="text-lg font-bold text-gray-900 uppercase tracking-wide">
                  Player Matches
                </h2>
              </div>

              <div className="relative max-w-xl">
                <Search className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2"/>
                <input
                  type="text"
                  placeholder="Type player name (e.g. Alex Rivera)..."
                  value={playerSearchQuery}
                  onChange={(e) => setPlayerSearchQuery(e.target.value)}
                  className="w-full bg-white border border-gray-200 focus:border-cyan-500 rounded-xl pl-10 pr-4 py-3 text-sm text-gray-900 outline-none transition shadow-2xs"
                />
              </div>
            </div>

            {playerSearchQuery.trim() && (
              <div className="space-y-4">
                {!searchedPlayerMatches.player ? (
                  <div className="bg-white border border-gray-200 rounded-2xl p-8 text-center text-gray-400 italic shadow-2xs">
                    No player found matching "{playerSearchQuery}".
                  </div>
                ) : (
                  <div className="space-y-4">
                    <div className="bg-white border border-cyan-500/30 rounded-2xl p-5 shadow-2xs flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <h3 className="text-lg font-extrabold text-gray-900">{searchedPlayerMatches.player.name}</h3>
                          {searchedPlayerMatches.player.partnerId && (
                            <span className="text-xs text-cyan-700 bg-cyan-50 border border-cyan-200 px-2.5 py-0.5 rounded-md font-semibold flex items-center gap-1">
                              <Link className="w-3 h-3"/> Fixed Partner: {getPartnerName(searchedPlayerMatches.player.partnerId)}
                            </span>
                          )}
                        </div>
                        <div className="text-xs font-semibold text-gray-500 flex items-center gap-3 flex-wrap">
                          <span>Games Played: <strong className="text-cyan-700">{searchedPlayerMatches.player.gamesPlayed}</strong></span>
                          <span>•</span>
                          <span>Record: <strong className="text-emerald-600">{searchedPlayerMatches.player.wins}W</strong> - <strong className="text-rose-600">{searchedPlayerMatches.player.losses}L</strong></span>
                          <span>•</span>
                          <span>Rating: <strong className="text-indigo-700">{searchedPlayerMatches.player.rating ?? DEFAULT_RATING}</strong></span>
                          <span>•</span>
                          <span>{isIndependentCategory ? 'Level:' : 'Court:'} <strong className="text-cyan-700">{isIndependentCategory ? searchedPlayerMatches.player.level : searchedPlayerMatches.player.assignedCourt}</strong></span>
                        </div>
                      </div>
                      <div className="bg-cyan-50 border border-cyan-200 px-4 py-2 rounded-xl text-center">
                        <span className="text-[10px] text-cyan-700 block font-bold uppercase">Total Matches Found</span>
                        <span className="text-lg font-extrabold text-cyan-900">{searchedPlayerMatches.matches.length}</span>
                      </div>
                    </div>

                    <div className="space-y-3">
                      <h4 className="text-xs font-bold uppercase tracking-wider text-gray-500">Match History & Partners for {searchedPlayerMatches.player.name}</h4>
                      
                      {searchedPlayerMatches.matches.length === 0 ? (
                        <div className="bg-white border border-gray-200 rounded-2xl p-6 text-center text-gray-400 italic shadow-2xs">
                          This player has not completed any recorded matches yet.
                        </div>
                      ) : (
                        <div className="grid grid-cols-1 gap-3">
                          {searchedPlayerMatches.matches.map((match) => {
                            const isTeamA = (match.teamAPlayerIds || []).includes(searchedPlayerMatches.player.id);
                            const myTeamNames = isTeamA ? match.teamA : match.teamB;
                            const opponentTeamNames = isTeamA ? match.teamB : match.teamA;
                            const partnerNames = myTeamNames.filter(n => n !== searchedPlayerMatches.player.name);
                            const won = match.winningTeam === (isTeamA ? 'A' : 'B');

                            return (
                              <div key={`search-match-${match.id}`} className="bg-white border border-gray-200 rounded-2xl p-4 shadow-2xs flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
                                <div className="space-y-1.5 min-w-0 flex-1">
                                  <div className="flex items-center gap-2 flex-wrap">
                                    <span className="text-xs font-extrabold text-gray-400">Match #{match.matchNumber}</span>
                                    <span className="text-xs font-bold text-gray-700">• {match.courtName}</span>
                                    <span className={`px-2 py-0.5 rounded text-[10px] font-extrabold border ${getCourtLevelBadgeStyle(match.level || 1)}`}>
                                      Level {match.level || 1}
                                    </span>
                                    <span className={`text-[10px] font-extrabold px-2 py-0.5 rounded border ${won ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : 'bg-rose-50 text-rose-700 border-rose-200'}`}>
                                      {won ? 'WIN' : 'LOSS'}
                                    </span>
                                  </div>

                                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                                    <div className="text-xs bg-gray-50 border border-gray-200 p-2 rounded-xl">
                                      <span className="text-[10px] font-bold text-cyan-700 uppercase block mb-0.5">Partner / Teammate</span>
                                      <span className="font-bold text-gray-800">{partnerNames.length > 0 ? partnerNames.join(', ') : 'None (Solo/Singles)'}</span>
                                    </div>
                                    <div className="text-xs bg-gray-50 border border-gray-200 p-2 rounded-xl">
                                      <span className="text-[10px] font-bold text-rose-700 uppercase block mb-0.5">Opponents</span>
                                      <span className="font-bold text-gray-800">{opponentTeamNames.join(', ')}</span>
                                    </div>
                                  </div>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* TAB 5: MATCH LOGS */}
        {activeTab === 'matchLogs' && (
          <section className="bg-gray-50 border border-gray-200 rounded-3xl p-6 shadow-sm space-y-6 animate-in fade-in duration-200">
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 pb-4 border-b border-gray-200">
              <div>
                <h2 className="text-xl font-bold text-gray-900 flex items-center gap-2">
                  <History className="w-5 h-5 text-cyan-600"/> Match History Logs
                </h2>
                <p className="text-gray-500 text-xs mt-1">
                  All recorded matches for this session. Swapping pairs or winners replays ratings, SoS, H2H, and levels cleanly.
                </p>
              </div>
            </div>

            {matchHistory.length === 0 ? (
              <div className="bg-white border border-gray-200 rounded-2xl p-8 text-center text-gray-400 italic">
                No matches completed yet.
              </div>
            ) : (
              <div className="space-y-4">
                {matchHistory.map((match) => {
                  const matchLevel = match.level ?? match.courtId ?? 1;

                  return (
                    <div 
                      key={match.id} 
                      className="bg-white border border-gray-200 rounded-2xl p-5 shadow-2xs flex flex-col md:flex-row justify-between items-start md:items-center gap-4 relative overflow-hidden"
                    >
                      <div className="space-y-3 flex-1 min-w-0">
                        <div className="flex items-center gap-2.5 flex-wrap">
                          <span className="text-xs font-black bg-cyan-50 text-cyan-700 px-2.5 py-1 rounded-lg border border-cyan-100 shadow-2xs">
                            Match #{match.matchNumber}
                          </span>
                          <span className="text-xs font-bold text-gray-700">
                            {match.courtName}
                          </span>
                          <span className="text-xs text-gray-400 font-mono">
                            • {formatDuration(match.durationSec)}
                          </span>
                          <span className={`text-xs font-extrabold px-2.5 py-1 rounded-lg border shadow-2xs ${getCourtLevelBadgeStyle(matchLevel)}`}>
                            Level {matchLevel}
                          </span>
                          <span className="text-xs font-bold text-amber-800 bg-amber-50 border border-amber-200 px-3 py-1 rounded-lg shadow-2xs">
                            First Serve: Team {match.firstServe}
                          </span>
                        </div>

                        <div className="flex items-center gap-6 text-xs pt-1 flex-wrap">
                          <span className="font-bold text-cyan-900">
                            Team A: <span className="font-normal text-gray-700">{match.teamA.join(' & ')}</span> {match.winningTeam === 'A' && '👑'}
                          </span>
                          <span className="font-bold text-rose-900">
                            Team B: <span className="font-normal text-gray-700">{match.teamB.join(' & ')}</span> {match.winningTeam === 'B' && '👑'}
                          </span>
                        </div>
                      </div>

                      <div className="flex flex-col items-end gap-2 shrink-0 self-end md:self-center pt-2 md:pt-0 border-t md:border-t-0 border-gray-100 w-full md:w-auto">
                        <div className="flex items-center gap-2 flex-wrap justify-end">
                          <span className={`text-xs font-bold px-3 py-1.5 rounded-full border shadow-2xs ${
                            match.winningTeam === 'A' 
                              ? 'bg-cyan-50 border-cyan-200 text-cyan-800' 
                              : 'bg-rose-50 border-rose-200 text-rose-800'
                          }`}>
                            Winner: Team {match.winningTeam}
                          </span>

                          <button
                            onClick={() => {
                              if (swappingMatchId === match.id) {
                                setSwappingMatchId(null);
                              } else {
                                setSwappingMatchId(match.id);
                                setSwapSelection({ aIdx: 0, bIdx: 0 });
                              }
                            }}
                            className="px-3.5 py-2 rounded-xl text-xs font-bold transition flex items-center gap-1.5 bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 cursor-pointer shadow-xs"
                            title="Swap Players Between Teams"
                          >
                            <Repeat className="w-3.5 h-3.5"/> {swappingMatchId === match.id ? 'Cancel Swap' : 'Swap Pairs'}
                          </button>

                          <button
                            onClick={() => handleSwapMatchWinner(match.id)}
                            className="px-3.5 py-2 rounded-xl text-xs font-bold transition flex items-center gap-1.5 bg-white hover:bg-gray-50 text-gray-700 border border-gray-200 cursor-pointer shadow-xs"
                            title="Swap Winner"
                          >
                            <Repeat className="w-3.5 h-3.5"/> Swap Winner 
                          </button>
                        </div>

                        {swappingMatchId === match.id && match.teamA.length > 0 && match.teamB.length > 0 && (
                          <div className="bg-amber-50/70 border border-amber-200 rounded-xl p-2.5 flex items-center gap-2 flex-wrap justify-end text-xs">
                            <select
                              value={swapSelection.aIdx}
                              onChange={(e) => setSwapSelection(s => ({ ...s, aIdx: Number(e.target.value) }))}
                              className="bg-white border border-gray-200 rounded-lg px-2 py-1 text-xs font-bold text-cyan-900 outline-none"
                            >
                              {match.teamA.map((name, i) => (
                                <option key={`msa-${i}`} value={i}>{name}</option>
                              ))}
                            </select>
                            <span className="font-black text-amber-700">⇄</span>
                            <select
                              value={swapSelection.bIdx}
                              onChange={(e) => setSwapSelection(s => ({ ...s, bIdx: Number(e.target.value) }))}
                              className="bg-white border border-gray-200 rounded-lg px-2 py-1 text-xs font-bold text-rose-900 outline-none"
                            >
                              {match.teamB.map((name, i) => (
                                <option key={`msb-${i}`} value={i}>{name}</option>
                              ))}
                            </select>
                            <button
                              onClick={() => handleSwapMatchPairs(match.id, swapSelection.aIdx, swapSelection.bIdx)}
                              className="px-3 py-1 bg-amber-600 hover:bg-amber-500 text-white font-bold rounded-lg text-xs cursor-pointer transition"
                            >
                              Confirm
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        )}

        {activeTab === 'liveMatchView' && (
          <section className="bg-gray-50 border border-gray-200 rounded-3xl p-6 shadow-sm space-y-6 animate-in fade-in duration-200">
            <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-gray-200">
              <div>
                <h2 className="text-xl font-bold text-gray-900 flex items-center gap-2">
                  <Activity className="w-5 h-5 text-cyan-600"/> Live Match View
                </h2>
                <p className="text-gray-500 text-xs mt-1">
                  {sessionActive ? 'Session in progress' : 'No active session'} • {totalMatches} matches played
                </p>
              </div>
              <span className="text-xs font-bold px-3 py-1.5 rounded-full border shadow-2xs flex items-center gap-1.5 bg-white border-gray-200 text-gray-700">
                <span className={`w-2 h-2 rounded-full ${sessionActive ? 'bg-red-500 animate-pulse' : 'bg-gray-300'}`} />
                {sessionActive ? 'LIVE' : 'IDLE'}
              </span>
            </div>

            <div>
              <div className="flex items-center gap-2 mb-3">
                <CircleDot className="w-4 h-4 text-cyan-600"/>
                <h3 className="text-xs font-extrabold uppercase tracking-wider text-gray-500">On Court Now</h3>
              </div>

              {liveCourts.length === 0 ? (
                <div className="bg-white border border-gray-200 rounded-2xl p-8 text-center">
                  <Clock className="w-7 h-7 text-gray-300 mx-auto mb-2"/>
                  <div className="text-sm font-bold text-gray-700">No live matches right now</div>
                  <div className="text-xs text-gray-400 mt-1">Matches appear here the moment they start on a court.</div>
                </div>
              ) : (
                <div className={`grid gap-5 ${liveCourts.length > 1 ? 'md:grid-cols-2' : 'grid-cols-1'}`}>
                  {liveCourts.map(court => (
                    <div key={court.id} className="bg-cyan-50/40 border-2 border-cyan-200 rounded-3xl p-5 shadow-sm">
                      <div className="flex items-center justify-between gap-3 mb-4 flex-wrap">
                        <span className={`px-5 py-2 rounded-xl text-sm font-extrabold border-2 shadow-2xs ${getCourtLevelBadgeStyle(court.level || 1)}`}>
                          Level {court.level || 1} Match
                        </span>
                        <span className="flex items-center gap-2 text-xs font-bold text-gray-600 shrink-0">
                          <span className="w-2.5 h-2.5 rounded-full bg-red-500 animate-pulse" />
                          <span className="font-extrabold uppercase tracking-wide text-gray-900">{court.name}</span>
                          <span className="font-mono text-gray-500">
                            {court.startTime ? formatDuration(Math.floor((now - court.startTime) / 1000)) : ''}
                          </span>
                        </span>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        {[
                          ['A', court.teamA, 'text-cyan-600', 'border-cyan-200'],
                          ['B', court.teamB, 'text-rose-600', 'border-rose-200'],
                        ].map(([key, team, txt, box]) => (
                          <div key={key} className={`border-2 rounded-2xl p-4 bg-white ${box}`}>
                            <div className="flex items-center gap-2.5 mb-3 flex-wrap">
                              <span className={`text-[11px] font-black uppercase tracking-widest ${txt}`}>
                                Team {key}
                              </span>
                              {court.firstServe === key && (
                                <span className="px-3 py-1 rounded-lg bg-cyan-600 text-white text-[10px] font-black uppercase tracking-widest shadow-2xs">
                                  Serve
                                </span>
                              )}
                            </div>
                            <div className="space-y-2">
                              {team.map(p => (
                                <div key={p.id}>
                                  <div
                                    onClick={(e) => togglePlayerInspection(p.id, e)}
                                    title={`Level ${p.level}${p.partnerId ? ' • Linked Partner' : ''}`}
                                    className="bg-white border border-gray-200 rounded-xl px-4 py-3 font-extrabold text-sm text-gray-900 shadow-2xs leading-snug break-words cursor-pointer"
                                  >
                                    {p.name}
                                  </div>
                                  {renderPlayerTooltipBadge(p)}
                                </div>
                              ))}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div>
              <div className="flex items-center gap-2 mb-3">
                <ListOrdered className="w-4 h-4 text-amber-500"/>
                <h3 className="text-xs font-extrabold uppercase tracking-wider text-gray-500">Up Next</h3>
              </div>

              {liveNextMatches.length === 0 ? (
                <div className="bg-white border border-gray-200 rounded-2xl p-6 text-center text-gray-400 italic text-sm">
                  No matches waiting — not enough checked-in players in the queues.
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  {liveNextMatches.map((m, idx) => (
                    <div key={m.key} className="bg-white border border-gray-200 rounded-2xl p-5 shadow-2xs space-y-4">
                      <div className="flex items-center justify-between gap-3 flex-wrap">
                        <span className="px-5 py-2 rounded-full text-xs font-black uppercase tracking-wider bg-cyan-50 text-cyan-700 border-2 border-cyan-200 shadow-2xs">
                          {idx === 0 ? 'Top Priority Queue' : `Queue ${idx + 1}`}
                        </span>
                        <span className={`px-4 py-2 rounded-xl text-sm font-extrabold border-2 shadow-2xs ${getCourtLevelBadgeStyle(m.level)}`}>
                          Level {m.level}
                        </span>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        {[
                          ['A', m.teamA, 'text-cyan-600', 'border-cyan-200 bg-gray-50/60', 'bg-cyan-500'],
                          ['B', m.teamB, 'text-rose-600', 'border-rose-200 bg-gray-50/60', 'bg-rose-500'],
                        ].map(([key, team, txt, box, dot]) => (
                          <div key={key} className={`border-2 rounded-2xl p-4 ${box}`}>
                            <div className={`text-[11px] font-black uppercase tracking-widest mb-3 flex items-center gap-2 ${txt}`}>
                              <span className={`w-2.5 h-2.5 rounded-full ${dot}`} />
                              Team {key}
                            </div>
                            <div className="space-y-2">
                              {team.map(p => (
                                <div key={p.id}>
                                  <div
                                    onClick={(e) => togglePlayerInspection(p.id, e)}
                                    title={`Level ${p.level}${p.partnerId ? ' • Linked Partner' : ''}`}
                                    className="bg-white border border-gray-200 rounded-xl px-4 py-3 font-extrabold text-sm text-gray-900 shadow-2xs leading-snug break-words cursor-pointer"
                                  >
                                    {p.name}
                                  </div>
                                  {renderPlayerTooltipBadge(p)}
                                </div>
                              ))}
                            </div>
                          </div>
                        ))}
                      </div>

                      <div className="flex items-center justify-between gap-3 flex-wrap text-[11px] font-semibold text-gray-400">
                        <span>Waiting since {new Date(m.waitedSince).toLocaleTimeString()}</span>
                        {m.courtName && <span className="text-amber-800">{m.courtName}</span>}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div>
              <div className="flex items-center gap-2 mb-3">
                <Trophy className="w-4 h-4 text-amber-500"/>
                <h3 className="text-xs font-extrabold uppercase tracking-wider text-gray-500">Current Leaderboard</h3>
              </div>

              {leaderboardFull.length === 0 ? (
                <div className="bg-white border border-gray-200 rounded-2xl p-6 text-center text-gray-400 italic text-sm">
                  No player results yet.
                </div>
              ) : (
                <div>
                  <div className="hidden md:grid grid-cols-5 gap-4 px-4 pb-2 text-[11px] font-extrabold uppercase text-gray-400 tracking-wider">
                    <div className="font-bold">Rank & Player</div>
                    <div className="text-center font-bold">Level</div>
                    <div className="font-bold">Raw Win %</div>
                    <div className="md:col-span-2 text-center font-bold">Performance Stats</div>
                  </div>

                  <div className="space-y-3">
                    {leaderboardFull.map((p, i) => {
                      const rawWinRatePercent = Math.round((p.rawWinRate || 0) * 100);
                      const rank = p.calculatedRank ?? i + 1;

                      return (
                        <div
                          key={p.id}
                          className={`bg-white border rounded-2xl p-4 shadow-2xs grid grid-cols-1 md:grid-cols-5 items-center gap-4 ${
                            rank === 1
                              ? 'border-amber-300 ring-2 ring-amber-300/20 bg-amber-50/20'
                              : rank === 2
                              ? 'border-slate-300 bg-slate-50/20'
                              : rank === 3
                              ? 'border-amber-800/30 bg-amber-900/5'
                              : 'border-gray-200'
                          }`}
                        >
                          <div className="flex items-center gap-3.5 md:col-span-1 min-w-0">
                            <div className={`w-9 h-9 rounded-xl flex items-center justify-center font-extrabold text-xs shrink-0 ${
                              rank === 1 ? 'bg-amber-400 text-amber-950 shadow-xs'
                                : rank === 2 ? 'bg-slate-300 text-slate-800'
                                : rank === 3 ? 'bg-amber-800/20 text-amber-900'
                                : 'bg-gray-100 text-gray-700'
                            }`}>
                              #{rank}
                            </div>
                            <div className="flex items-center gap-2 min-w-0 flex-1">
                              <span className="font-extrabold text-sm text-gray-900 truncate">{p.name}</span>
                              {rank === 1 && <Crown className="w-4 h-4 text-amber-500 fill-amber-500 shrink-0"/>}
                            </div>
                          </div>

                          <div className="flex items-center md:justify-center">
                            <span className={`px-3 py-1 rounded-lg font-extrabold text-xs border shadow-2xs inline-block text-center min-w-[36px] ${getCourtLevelBadgeStyle(p.level)}`}>
                              {p.level}
                            </span>
                          </div>

                          <div className="space-y-1.5 md:col-span-1">
                            <span className="font-extrabold text-amber-600 text-xs">{rawWinRatePercent}%</span>
                            <div className="w-full bg-gray-100 rounded-full h-2.5 overflow-hidden border border-gray-200">
                              <div
                                className={`h-full rounded-full transition-all duration-500 ${
                                  rawWinRatePercent >= 60 ? 'bg-emerald-500' : rawWinRatePercent >= 45 ? 'bg-amber-500' : 'bg-rose-500'
                                }`}
                                style={{ width: `${rawWinRatePercent}%` }}
                              />
                            </div>
                          </div>

                          <div className="grid grid-cols-4 gap-2 md:col-span-2 pt-2 md:pt-0 border-t md:border-t-0 border-gray-100 text-xs font-semibold text-center">
                            <div className="px-1">
                              <span className="text-[10px] text-gray-400 block uppercase font-bold">Played</span>
                              <span className="text-cyan-700 font-extrabold text-sm">{p.gamesPlayed}</span>
                            </div>
                            <div className="px-1">
                              <span className="text-[10px] text-gray-400 block uppercase font-bold">W / L</span>
                              <span className="text-gray-800 font-bold">
                                <span className="text-emerald-600">{p.wins}</span> - <span className="text-rose-600">{p.losses}</span>
                              </span>
                            </div>
                            <div className="px-1">
                              <span className="text-[10px] text-gray-400 block uppercase font-bold" title="Schedule Strength">SoS</span>
                              <span className="text-purple-600 font-bold">{p.scheduleStrength || 0}%</span>
                            </div>
                            <div className="px-1">
                              <span className="text-[10px] text-gray-400 block uppercase font-bold">Rating Pts</span>
                              <span className="text-cyan-700 font-bold font-mono">{Math.round((p.finalScore || 0) * 1000)}</span>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          </section>
        )}

        {activeTab === 'eventHistory' && (() => {
          const selectedEvent = eventHistory.find(ev => ev.id === selectedEventId);
          return (
            <section className="bg-gray-50 border border-gray-200 rounded-3xl p-6 shadow-sm space-y-6 animate-in fade-in duration-200">
              <div className="pb-4 border-b border-gray-200">
                <h2 className="text-xl font-bold text-gray-900 flex items-center gap-2">
                  <Trophy className="w-5 h-5 text-cyan-600"/> Event History
                </h2>
                <p className="text-gray-500 text-xs mt-1">
                  A snapshot of the leaderboard and match history is saved each time you end a session.
                </p>
              </div>

              {!selectedEvent ? (
                eventHistory.length === 0 ? (
                  <div className="bg-white border border-gray-200 rounded-2xl p-8 text-center text-gray-400 italic">
                    No saved events yet. End a session to save one.
                  </div>
                ) : (
                  <div className="space-y-3">
                    {eventHistory.map(ev => {
                      const champ = ev.leaderboard && ev.leaderboard[0];
                      const ranked = (ev.leaderboard || []).filter(p => p.isQualified).length;

                      return (
                        <div
                          key={ev.id}
                          className="bg-white border border-gray-200 rounded-2xl p-5 shadow-2xs flex flex-col md:flex-row justify-between items-start md:items-center gap-4 hover:border-cyan-200 transition-colors"
                        >
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-2.5 flex-wrap">
                              <span className="font-extrabold text-gray-900 truncate">{ev.name}</span>
                              {champ && (
                                <span className="text-xs font-bold text-amber-800 bg-amber-50 border border-amber-200 px-2.5 py-0.5 rounded-lg shadow-2xs flex items-center gap-1.5">
                                  <Crown className="w-3.5 h-3.5 text-amber-500 fill-amber-500"/> {champ.name}
                                </span>
                              )}
                            </div>

                            <div className="flex items-center gap-4 flex-wrap mt-2.5 text-xs font-semibold">
                              <span className="flex items-center gap-1.5 text-gray-500">
                                <Clock className="w-3.5 h-3.5"/>
                                {new Date(ev.endedAt).toLocaleString()}
                              </span>
                              <span className="text-gray-300">|</span>
                              <span className="text-gray-500">
                                <span className="text-cyan-700 font-extrabold">{ev.totalMatches ?? 0}</span> matches
                              </span>
                              <span className="text-gray-300">|</span>
                              <span className="text-gray-500">
                                <span className="text-cyan-700 font-extrabold">{(ev.leaderboard || []).length}</span> players
                              </span>
                              <span className="text-gray-300">|</span>
                              <span className="text-gray-500">
                                <span className="text-emerald-600 font-extrabold">{ranked}</span> ranked
                              </span>
                            </div>
                          </div>

                          <div className="flex gap-2 shrink-0 self-end md:self-center">
                            <button
                              onClick={() => { setSelectedEventId(ev.id); setEventDetailTab('leaderboard'); }}
                              className="px-4 py-2 rounded-xl text-xs font-bold bg-cyan-600 hover:bg-cyan-700 text-white cursor-pointer shadow-xs"
                            >
                              View
                            </button>
                            <button
                              onClick={() => {
                                if (window.confirm(`Delete "${ev.name}" permanently?`)) {
                                  setEventHistory(prev => prev.filter(e => e.id !== ev.id));
                                }
                              }}
                              className="px-3 py-2 rounded-xl text-xs font-bold bg-white hover:bg-red-50 text-red-600 border border-gray-200 cursor-pointer"
                              title="Delete event"
                            >
                              <Trash2 className="w-4 h-4"/>
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )
              ) : (
                <div className="space-y-5">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <button
                      onClick={() => setSelectedEventId(null)}
                      className="px-3.5 py-2 rounded-xl text-xs font-bold bg-white hover:bg-gray-50 text-gray-700 border border-gray-200 cursor-pointer"
                    >
                      ← All events
                    </button>

                    <div className="text-right">
                      <div className="font-extrabold text-gray-900">{selectedEvent.name}</div>
                      <div className="text-xs text-gray-500 flex items-center gap-1.5 justify-end">
                        <Clock className="w-3.5 h-3.5"/> {new Date(selectedEvent.endedAt).toLocaleString()}
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                    <div className="bg-white border border-gray-200 rounded-2xl p-4 shadow-2xs text-center">
                      <span className="text-[10px] text-gray-400 block uppercase font-bold">Matches</span>
                      <span className="text-cyan-700 font-extrabold text-xl">{selectedEvent.totalMatches ?? (selectedEvent.matchHistory || []).length}</span>
                    </div>
                    <div className="bg-white border border-gray-200 rounded-2xl p-4 shadow-2xs text-center">
                      <span className="text-[10px] text-gray-400 block uppercase font-bold">Players</span>
                      <span className="text-cyan-700 font-extrabold text-xl">{(selectedEvent.leaderboard || []).length}</span>
                    </div>
                    <div className="bg-white border border-gray-200 rounded-2xl p-4 shadow-2xs text-center">
                      <span className="text-[10px] text-gray-400 block uppercase font-bold">Ranked</span>
                      <span className="text-emerald-600 font-extrabold text-xl">{(selectedEvent.leaderboard || []).filter(p => p.isQualified).length}</span>
                    </div>
                    <div className="bg-white border border-gray-200 rounded-2xl p-4 shadow-2xs text-center min-w-0">
                      <span className="text-[10px] text-gray-400 block uppercase font-bold">Champion</span>
                      <span className="text-amber-700 font-extrabold text-sm block truncate">
                        {selectedEvent.leaderboard && selectedEvent.leaderboard[0] ? selectedEvent.leaderboard[0].name : '—'}
                      </span>
                    </div>
                  </div>

                  <div className="flex gap-2">
                    {[['leaderboard', 'Leaderboard'], ['matches', 'Match History']].map(([key, label]) => (
                      <button
                        key={key}
                        onClick={() => setEventDetailTab(key)}
                        className={`px-4 py-2 rounded-xl text-xs font-bold cursor-pointer transition ${
                          eventDetailTab === key ? 'bg-cyan-600 text-white' : 'bg-white text-gray-600 border border-gray-200 hover:bg-gray-100'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>

                  {eventDetailTab === 'leaderboard' ? (
                    selectedEvent.leaderboard.length === 0 ? (
                      <div className="bg-white border border-gray-200 rounded-2xl p-8 text-center text-gray-400 italic">
                        No players recorded.
                      </div>
                    ) : (
                      <div>
                        <div className="hidden md:grid grid-cols-5 gap-4 px-4 pb-2 text-[11px] font-extrabold uppercase text-gray-400 tracking-wider">
                          <div className="font-bold">Rank & Player</div>
                          <div className="text-center font-bold">Level</div>
                          <div className="font-bold">Raw Win %</div>
                          <div className="md:col-span-2 text-center font-bold">Performance Stats</div>
                        </div>

                        <div className="space-y-3">
                          {selectedEvent.leaderboard.map((p, i) => {
                            const rawWinRatePercent = Math.round((p.winRate || 0) * 100);
                            const rank = p.rank ?? i + 1;

                            return (
                              <div
                                key={i}
                                className={`bg-white border rounded-2xl p-4 transition-all shadow-2xs grid grid-cols-1 md:grid-cols-5 items-center gap-4 relative overflow-hidden ${
                                  rank === 1
                                    ? 'border-amber-300 ring-2 ring-amber-300/20 bg-amber-50/20'
                                    : rank === 2
                                    ? 'border-slate-300 bg-slate-50/20'
                                    : rank === 3
                                    ? 'border-amber-800/30 bg-amber-900/5'
                                    : 'border-gray-200'
                                }`}
                              >
                                <div className="flex items-center gap-3.5 md:col-span-1 min-w-0">
                                  <div className={`w-9 h-9 rounded-xl flex items-center justify-center font-extrabold text-xs shrink-0 ${
                                    rank === 1
                                      ? 'bg-amber-400 text-amber-950 shadow-xs'
                                      : rank === 2
                                      ? 'bg-slate-300 text-slate-800'
                                      : rank === 3
                                      ? 'bg-amber-800/20 text-amber-900'
                                      : 'bg-gray-100 text-gray-700'
                                  }`}>
                                    #{rank}
                                  </div>

                                  <div className="space-y-1 min-w-0 flex-1">
                                    <div className="flex items-center gap-2 flex-wrap">
                                      <span className="font-extrabold text-sm text-gray-900 truncate">{p.name}</span>
                                      {rank === 1 && <Crown className="w-4 h-4 text-amber-500 fill-amber-500 shrink-0"/>}
                                    </div>

                                    {!p.isQualified && (
                                      <div className="text-[11px] font-semibold text-gray-400">provisional</div>
                                    )}
                                  </div>
                                </div>

                                <div className="flex items-center md:justify-center">
                                  <span className={`px-3 py-1 rounded-lg font-extrabold text-xs border shadow-2xs inline-block text-center min-w-[36px] ${getCourtLevelBadgeStyle(p.level)}`}>
                                    {p.level}
                                  </span>
                                </div>

                                <div className="space-y-1.5 md:col-span-1">
                                  <div className="flex justify-between items-center text-xs">
                                    <span className="font-extrabold text-amber-600">{rawWinRatePercent}%</span>
                                  </div>
                                  <div className="w-full bg-gray-100 rounded-full h-2.5 overflow-hidden border border-gray-200">
                                    <div
                                      className={`h-full rounded-full transition-all duration-500 ${
                                        rawWinRatePercent >= 60 ? 'bg-emerald-500' : rawWinRatePercent >= 45 ? 'bg-amber-500' : 'bg-rose-500'
                                      }`}
                                      style={{ width: `${rawWinRatePercent}%` }}
                                    />
                                  </div>
                                </div>

                                <div className="grid grid-cols-5 gap-2 md:col-span-2 pt-2 md:pt-0 border-t md:border-t-0 border-gray-100 text-xs font-semibold text-center">
                                  <div className="px-1">
                                    <span className="text-[10px] text-gray-400 block uppercase font-bold">Played</span>
                                    <span className="text-cyan-700 font-extrabold text-sm">{p.gamesPlayed}</span>
                                  </div>

                                  <div className="px-1">
                                    <span className="text-[10px] text-gray-400 block uppercase font-bold">W / L</span>
                                    <span className="text-gray-800 font-bold">
                                      <span className="text-emerald-600">{p.wins}</span> - <span className="text-rose-600">{p.losses}</span>
                                    </span>
                                  </div>

                                  <div className="px-1">
                                    <span className="text-[10px] text-gray-400 block uppercase font-bold" title="Schedule Strength">SoS</span>
                                    <span className="text-purple-600 font-bold">{p.scheduleStrength || 0}%</span>
                                  </div>

                                  <div className="px-1">
                                    <span className="text-[10px] text-gray-400 block uppercase font-bold" title="Final Rating Score">Score</span>
                                    <span className="text-cyan-700 font-extrabold font-mono">
                                      {Math.round((p.finalScore || 0) * 1000)}
                                    </span>
                                  </div>

                                  <div className="px-1">
                                    <span className="text-[10px] text-gray-400 block uppercase font-bold">Time</span>
                                    <span className="text-cyan-700 font-bold font-mono">
                                      {formatDuration(p.timePlayedSec || 0)}
                                    </span>
                                  </div>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )
                  ) : (
                    selectedEvent.matchHistory.length === 0 ? (
                      <div className="bg-white border border-gray-200 rounded-2xl p-8 text-center text-gray-400 italic">No matches in this event.</div>
                    ) : (
                      <div className="space-y-4">
                        {selectedEvent.matchHistory.map(match => {
                          const matchLevel = match.level ?? match.courtId ?? 1;

                          return (
                            <div
                              key={match.id}
                              className="bg-white border border-gray-200 rounded-2xl p-5 shadow-2xs flex flex-col md:flex-row justify-between items-start md:items-center gap-4 relative overflow-hidden"
                            >
                              <div className="space-y-3 flex-1 min-w-0">
                                <div className="flex items-center gap-2.5 flex-wrap">
                                  <span className="text-xs font-black bg-cyan-50 text-cyan-700 px-2.5 py-1 rounded-lg border border-cyan-100 shadow-2xs">
                                    Match #{match.matchNumber}
                                  </span>
                                  <span className="text-xs font-bold text-gray-700">
                                    {match.courtName}
                                  </span>
                                  <span className="text-xs text-gray-400 font-mono">
                                    • {formatDuration(match.durationSec)}
                                  </span>
                                  <span className={`text-xs font-extrabold px-2.5 py-1 rounded-lg border shadow-2xs ${getCourtLevelBadgeStyle(matchLevel)}`}>
                                    Level {matchLevel}
                                  </span>
                                  <span className="text-xs font-bold text-amber-800 bg-amber-50 border border-amber-200 px-3 py-1 rounded-lg shadow-2xs">
                                    First Serve: Team {match.firstServe}
                                  </span>
                                </div>

                                <div className="flex items-center gap-6 text-xs pt-1 flex-wrap">
                                  <span className="font-bold text-cyan-900">
                                    Team A: <span className="font-normal text-gray-700">{match.teamA.join(' & ')}</span> {match.winningTeam === 'A' && '👑'}
                                  </span>
                                  <span className="font-bold text-rose-900">
                                    Team B: <span className="font-normal text-gray-700">{match.teamB.join(' & ')}</span> {match.winningTeam === 'B' && '👑'}
                                  </span>
                                </div>
                              </div>

                              <div className="flex items-center gap-3 shrink-0 self-end md:self-center pt-2 md:pt-0 border-t md:border-t-0 border-gray-100 w-full md:w-auto justify-end">
                                <span className={`text-xs font-bold px-3 py-1.5 rounded-full border shadow-2xs ${
                                  match.winningTeam === 'A'
                                    ? 'bg-cyan-50 border-cyan-200 text-cyan-800'
                                    : 'bg-rose-50 border-rose-200 text-rose-800'
                                }`}>
                                  Winner: Team {match.winningTeam}
                                </span>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )
                  )}
                </div>
              )}
            </section>
          );
        })()}

        {showQrModal && (() => {
          const liveUrl = PUBLIC_VIEW_URL();
          const qrSrc = `https://api.qrserver.com/v1/create-qr-code/?size=280x280&margin=8&data=${encodeURIComponent(liveUrl)}`;

          return (
            <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4" onClick={() => setShowQrModal(false)}>
              <div className="bg-white rounded-3xl p-6 max-w-sm w-full text-center space-y-4 shadow-2xl" onClick={e => e.stopPropagation()}>
                <div className="flex items-center justify-between">
                  <h3 className="font-extrabold text-gray-900 uppercase tracking-wide text-sm flex items-center gap-2">
                    <QrCode className="w-4 h-4 text-cyan-600"/> Live Match View
                  </h3>
                  <button onClick={() => setShowQrModal(false)} className="text-gray-400 hover:text-gray-700 cursor-pointer"><X className="w-5 h-5"/></button>
                </div>

                <p className="text-xs text-gray-500">
                  Scan to follow the courts, the current standings and the next matches.
                </p>

                <img
                  src={qrSrc}
                  alt="QR code for the live match view"
                  className="mx-auto w-[280px] h-[280px] border border-gray-200 rounded-2xl bg-white"
                />

                <div className="bg-gray-50 border border-gray-200 rounded-xl p-3">
                  <div className="text-[10px] text-gray-400 font-bold uppercase tracking-wider mb-1">Link</div>
                  <div className="text-[10px] text-gray-600 font-mono break-all">{liveUrl}</div>
                </div>

                <div className="flex gap-2">
                  <button
                    onClick={() => {
                      if (navigator.clipboard) navigator.clipboard.writeText(liveUrl);
                    }}
                    className="flex-1 px-4 py-2.5 rounded-xl text-xs font-bold bg-gray-50 hover:bg-gray-100 text-gray-700 border border-gray-200 cursor-pointer"
                  >
                    Copy link
                  </button>
                  <button
                    onClick={() => setShowQrModal(false)}
                    className="flex-1 px-4 py-2.5 rounded-xl text-xs font-bold bg-cyan-600 hover:bg-cyan-500 text-white cursor-pointer shadow-xs"
                  >
                    Done
                  </button>
                </div>
              </div>
            </div>
          );
        })()}
      </main>
    </div>
  );
}
