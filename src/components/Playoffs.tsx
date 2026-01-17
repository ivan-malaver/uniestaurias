import { useState, useEffect } from 'react';
import { Trophy, Play, ChevronRight } from 'lucide-react';
import { nflService } from '../services/nflService';
import type { Season, PlayoffBracket, Game } from '../types/nfl';

interface Props {
  season: Season;
  onUpdate: () => void;
}

export default function Playoffs({ season, onUpdate }: Props) {
  const [bracket, setBracket] = useState<PlayoffBracket | null>(null);
  const [loading, setLoading] = useState(false);
  const [simulating, setSimulating] = useState(false);

  useEffect(() => {
    loadBracket();
  }, [season.id]);

  const loadBracket = async () => {
    try {
      setLoading(true);
      const data = await nflService.getPlayoffBracket(season.id);
      setBracket(data);
    } catch (error) {
      console.error('Error loading bracket:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleSimulateRound = async (round: 'wildcard' | 'divisional' | 'conference' | 'superbowl') => {
    const roundNames: Record<string, string> = {
      wildcard: 'Wild Card Round',
      divisional: 'Divisional Round',
      conference: 'Conference Championships',
      superbowl: 'Super Bowl'
    };

    if (!confirm(`Simulate ${roundNames[round]}?`)) return;

    try {
      setSimulating(true);
      await nflService.simulatePlayoffRound(season.id, round);
      await loadBracket();
      onUpdate();
    } catch (error) {
      console.error('Error simulating round:', error);
      alert('Error simulating round. Please try again.');
    } finally {
      setSimulating(false);
    }
  };

  const renderGame = (game: Game, showScore: boolean = true) => {
    const winner = game.home_score > game.away_score ? 'home' : 'away';

    return (
      <div className="bg-slate-800/70 rounded-lg p-3 border border-slate-700">
        <div className={`flex items-center justify-between mb-1 ${winner === 'home' ? 'font-semibold' : ''}`}>
          <span className={`${winner === 'home' ? 'text-green-400' : 'text-white'}`}>
            {game.home_team?.name}
          </span>
          {showScore && game.is_simulated && (
            <span className="text-white font-bold">{game.home_score}</span>
          )}
        </div>
        <div className={`flex items-center justify-between ${winner === 'away' ? 'font-semibold' : ''}`}>
          <span className={`${winner === 'away' ? 'text-green-400' : 'text-slate-400'}`}>
            {game.away_team?.name}
          </span>
          {showScore && game.is_simulated && (
            <span className="text-white font-bold">{game.away_score}</span>
          )}
        </div>
      </div>
    );
  };

  const renderRound = (title: string, games: Game[], canSimulate: boolean, round: 'wildcard' | 'divisional' | 'conference') => {
    const hasGames = games.length > 0;
    const isSimulated = games.length > 0 && games.every(g => g.is_simulated);

    return (
      <div className="bg-slate-800/50 backdrop-blur-sm rounded-xl p-6 border border-slate-700">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-xl font-bold text-white">{title}</h3>
          {hasGames && canSimulate && !isSimulated && (
            <button
              onClick={() => handleSimulateRound(round)}
              disabled={simulating}
              className="flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 disabled:bg-slate-600 text-white rounded-lg text-sm font-medium transition-colors"
            >
              <Play className="w-4 h-4" />
              Simulate
            </button>
          )}
        </div>

        {hasGames ? (
          <div className="space-y-3">
            {games.map(game => (
              <div key={game.id}>
                {renderGame(game)}
              </div>
            ))}
          </div>
        ) : (
          <div className="text-center py-8 text-slate-500">
            <p>Awaiting previous round results</p>
          </div>
        )}
      </div>
    );
  };

  if (loading) {
    return <div className="text-white text-center">Loading playoff bracket...</div>;
  }

  if (season.phase === 'regular') {
    return (
      <div className="bg-slate-800/50 backdrop-blur-sm rounded-xl p-8 border border-slate-700 text-center">
        <Trophy className="w-16 h-16 text-slate-600 mx-auto mb-4" />
        <h2 className="text-2xl font-bold text-white mb-2">Playoffs Not Started</h2>
        <p className="text-slate-400">
          Complete the regular season first to determine playoff teams
        </p>
      </div>
    );
  }

  const afcGames = {
    wildcard: bracket?.wildcard.filter(g => g.home_team?.conference === 'AFC') || [],
    divisional: bracket?.divisional.filter(g => g.home_team?.conference === 'AFC') || [],
    conference: bracket?.conference.find(g => g.home_team?.conference === 'AFC')
  };

  const nfcGames = {
    wildcard: bracket?.wildcard.filter(g => g.home_team?.conference === 'NFC') || [],
    divisional: bracket?.divisional.filter(g => g.home_team?.conference === 'NFC') || [],
    conference: bracket?.conference.find(g => g.home_team?.conference === 'NFC')
  };

  return (
    <div className="space-y-6">
      <div className="bg-slate-800/50 backdrop-blur-sm rounded-xl p-6 border border-slate-700">
        <div className="flex items-center gap-3 mb-2">
          <Trophy className="w-8 h-8 text-yellow-400" />
          <h2 className="text-2xl font-bold text-white">NFL Playoffs</h2>
        </div>
        <p className="text-slate-400">
          Single elimination tournament - 14 teams competing for the Vince Lombardi Trophy
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="space-y-6">
          <h3 className="text-2xl font-bold text-red-400 flex items-center gap-2">
            AFC Bracket
          </h3>

          {renderRound(
            'Wild Card Round',
            afcGames.wildcard,
            season.phase === 'wildcard',
            'wildcard'
          )}

          {renderRound(
            'Divisional Round',
            afcGames.divisional,
            season.phase === 'divisional',
            'divisional'
          )}

          {afcGames.conference ? (
            <div className="bg-slate-800/50 backdrop-blur-sm rounded-xl p-6 border border-slate-700">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-xl font-bold text-white">AFC Championship</h3>
                {season.phase === 'conference' && !afcGames.conference.is_simulated && (
                  <button
                    onClick={() => handleSimulateRound('conference')}
                    disabled={simulating}
                    className="flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 disabled:bg-slate-600 text-white rounded-lg text-sm font-medium transition-colors"
                  >
                    <Play className="w-4 h-4" />
                    Simulate
                  </button>
                )}
              </div>
              {renderGame(afcGames.conference)}
            </div>
          ) : (
            <div className="bg-slate-800/50 backdrop-blur-sm rounded-xl p-6 border border-slate-700">
              <h3 className="text-xl font-bold text-white mb-4">AFC Championship</h3>
              <div className="text-center py-8 text-slate-500">
                <p>Awaiting divisional round results</p>
              </div>
            </div>
          )}
        </div>

        <div className="space-y-6">
          <h3 className="text-2xl font-bold text-blue-400 flex items-center gap-2">
            NFC Bracket
          </h3>

          {renderRound(
            'Wild Card Round',
            nfcGames.wildcard,
            season.phase === 'wildcard',
            'wildcard'
          )}

          {renderRound(
            'Divisional Round',
            nfcGames.divisional,
            season.phase === 'divisional',
            'divisional'
          )}

          {nfcGames.conference ? (
            <div className="bg-slate-800/50 backdrop-blur-sm rounded-xl p-6 border border-slate-700">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-xl font-bold text-white">NFC Championship</h3>
                {season.phase === 'conference' && !nfcGames.conference.is_simulated && (
                  <button
                    onClick={() => handleSimulateRound('conference')}
                    disabled={simulating}
                    className="flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 disabled:bg-slate-600 text-white rounded-lg text-sm font-medium transition-colors"
                  >
                    <Play className="w-4 h-4" />
                    Simulate
                  </button>
                )}
              </div>
              {renderGame(nfcGames.conference)}
            </div>
          ) : (
            <div className="bg-slate-800/50 backdrop-blur-sm rounded-xl p-6 border border-slate-700">
              <h3 className="text-xl font-bold text-white mb-4">NFC Championship</h3>
              <div className="text-center py-8 text-slate-500">
                <p>Awaiting divisional round results</p>
              </div>
            </div>
          )}
        </div>
      </div>

      {season.phase === 'superbowl' && (
        <div className="bg-gradient-to-r from-yellow-900/20 to-yellow-800/20 border border-yellow-600/30 rounded-xl p-6 text-center">
          <Trophy className="w-12 h-12 text-yellow-400 mx-auto mb-3" />
          <h3 className="text-xl font-bold text-white mb-2">Conference Champions Decided!</h3>
          <p className="text-slate-300 mb-4">
            The stage is set for the Super Bowl. Navigate to the Super Bowl tab to see the championship game.
          </p>
          <ChevronRight className="w-6 h-6 text-yellow-400 mx-auto animate-pulse" />
        </div>
      )}
    </div>
  );
}
