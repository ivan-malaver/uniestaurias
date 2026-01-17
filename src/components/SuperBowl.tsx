import { useState, useEffect } from 'react';
import { Trophy, Award, Play, Sparkles } from 'lucide-react';
import { nflService } from '../services/nflService';
import type { Season, Game, Team } from '../types/nfl';

interface Props {
  season: Season;
}

export default function SuperBowl({ season }: Props) {
  const [game, setGame] = useState<Game | null>(null);
  const [winner, setWinner] = useState<Team | null>(null);
  const [loading, setLoading] = useState(false);
  const [simulating, setSimulating] = useState(false);

  useEffect(() => {
    loadSuperBowl();
  }, [season.id]);

  const loadSuperBowl = async () => {
    try {
      setLoading(true);
      const bracket = await nflService.getPlayoffBracket(season.id);
      if (bracket.superbowl) {
        setGame(bracket.superbowl);

        if (bracket.superbowl.is_simulated) {
          const championTeam = await nflService.getSuperBowlWinner(season.id);
          setWinner(championTeam);
        }
      }
    } catch (error) {
      console.error('Error loading Super Bowl:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleSimulate = async () => {
    if (!confirm('Simulate the Super Bowl?')) return;

    try {
      setSimulating(true);
      await nflService.simulatePlayoffRound(season.id, 'superbowl');
      await loadSuperBowl();
    } catch (error) {
      console.error('Error simulating Super Bowl:', error);
      alert('Error simulating Super Bowl. Please try again.');
    } finally {
      setSimulating(false);
    }
  };

  if (loading) {
    return <div className="text-white text-center">Loading Super Bowl...</div>;
  }

  if (!game) {
    return (
      <div className="bg-slate-800/50 backdrop-blur-sm rounded-xl p-12 border border-slate-700 text-center">
        <Trophy className="w-20 h-20 text-slate-600 mx-auto mb-6" />
        <h2 className="text-3xl font-bold text-white mb-4">Super Bowl Not Yet Available</h2>
        <p className="text-slate-400 text-lg">
          Complete the Conference Championships to determine the Super Bowl matchup
        </p>
      </div>
    );
  }

  const winnerTeam = game.home_score > game.away_score ? game.home_team : game.away_team;
  const loserTeam = game.home_score > game.away_score ? game.away_team : game.home_team;
  const winnerScore = Math.max(game.home_score, game.away_score);
  const loserScore = Math.min(game.home_score, game.away_score);

  return (
    <div className="space-y-8">
      <div className="bg-gradient-to-br from-yellow-900/30 via-slate-800/50 to-yellow-900/30 backdrop-blur-sm rounded-2xl p-8 border-2 border-yellow-600/30">
        <div className="text-center mb-8">
          <Trophy className="w-16 h-16 text-yellow-400 mx-auto mb-4 animate-pulse" />
          <h1 className="text-4xl md:text-5xl font-bold text-white mb-2">Super Bowl LIX</h1>
          <p className="text-yellow-400 text-xl font-semibold">Season {season.year}</p>
          <p className="text-slate-400 mt-2">The Ultimate Championship Game</p>
        </div>

        <div className="bg-slate-900/70 rounded-xl p-8 border border-yellow-600/20">
          {!game.is_simulated ? (
            <div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6 items-center mb-8">
                <div className="text-center p-6 bg-blue-900/30 rounded-lg border border-blue-500/30">
                  <div className="text-sm text-slate-400 mb-2">AFC Champion</div>
                  <div className="text-2xl font-bold text-white">{game.away_team?.name}</div>
                  <div className="text-slate-400 mt-2">{game.away_team?.city}, {game.away_team?.state}</div>
                </div>

                <div className="text-center">
                  <div className="text-6xl font-bold text-slate-600">VS</div>
                </div>

                <div className="text-center p-6 bg-red-900/30 rounded-lg border border-red-500/30">
                  <div className="text-sm text-slate-400 mb-2">NFC Champion</div>
                  <div className="text-2xl font-bold text-white">{game.home_team?.name}</div>
                  <div className="text-slate-400 mt-2">{game.home_team?.city}, {game.home_team?.state}</div>
                </div>
              </div>

              <div className="text-center">
                <button
                  onClick={handleSimulate}
                  disabled={simulating}
                  className="inline-flex items-center gap-3 px-8 py-4 bg-gradient-to-r from-yellow-600 to-yellow-700 hover:from-yellow-700 hover:to-yellow-800 disabled:from-slate-600 disabled:to-slate-700 text-white rounded-lg text-xl font-bold transition-all transform hover:scale-105"
                >
                  {simulating ? (
                    <>
                      <Sparkles className="w-6 h-6 animate-pulse" />
                      Simulating Championship...
                    </>
                  ) : (
                    <>
                      <Play className="w-6 h-6" />
                      Play Super Bowl
                    </>
                  )}
                </button>
              </div>
            </div>
          ) : (
            <div>
              <div className="text-center mb-8">
                <div className="inline-flex items-center gap-3 px-6 py-3 bg-yellow-600 rounded-full mb-6">
                  <Award className="w-6 h-6 text-white" />
                  <span className="text-white font-bold text-lg">FINAL SCORE</span>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-6 items-center">
                <div className={`text-center p-8 rounded-xl border-2 ${
                  winnerTeam?.id === game.away_team?.id
                    ? 'bg-gradient-to-br from-green-900/40 to-green-800/20 border-green-500'
                    : 'bg-slate-800/50 border-slate-700 opacity-60'
                }`}>
                  <div className="text-sm text-slate-400 mb-2">AFC Champion</div>
                  <div className="text-2xl font-bold text-white mb-3">{game.away_team?.name}</div>
                  <div className="text-6xl font-bold text-white">{game.away_score}</div>
                  {winnerTeam?.id === game.away_team?.id && (
                    <div className="mt-4">
                      <Trophy className="w-12 h-12 text-yellow-400 mx-auto animate-pulse" />
                    </div>
                  )}
                </div>

                <div className="text-center">
                  <div className="text-4xl font-bold text-slate-500">-</div>
                </div>

                <div className={`text-center p-8 rounded-xl border-2 ${
                  winnerTeam?.id === game.home_team?.id
                    ? 'bg-gradient-to-br from-green-900/40 to-green-800/20 border-green-500'
                    : 'bg-slate-800/50 border-slate-700 opacity-60'
                }`}>
                  <div className="text-sm text-slate-400 mb-2">NFC Champion</div>
                  <div className="text-2xl font-bold text-white mb-3">{game.home_team?.name}</div>
                  <div className="text-6xl font-bold text-white">{game.home_score}</div>
                  {winnerTeam?.id === game.home_team?.id && (
                    <div className="mt-4">
                      <Trophy className="w-12 h-12 text-yellow-400 mx-auto animate-pulse" />
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {game.is_simulated && winnerTeam && (
        <div className="bg-gradient-to-r from-green-900/30 via-yellow-900/30 to-green-900/30 backdrop-blur-sm rounded-2xl p-8 border-2 border-yellow-500/50 text-center">
          <Sparkles className="w-16 h-16 text-yellow-400 mx-auto mb-4 animate-bounce" />
          <h2 className="text-4xl md:text-5xl font-bold text-white mb-4">
            {winnerTeam.name}
          </h2>
          <p className="text-2xl text-yellow-400 font-bold mb-2">Super Bowl Champions!</p>
          <p className="text-xl text-slate-300 mb-6">
            Defeated {loserTeam?.name} {winnerScore}-{loserScore}
          </p>

          <div className="inline-block bg-yellow-600/20 border border-yellow-500/50 rounded-xl p-6">
            <Trophy className="w-24 h-24 text-yellow-400 mx-auto mb-3" />
            <p className="text-yellow-400 font-bold text-xl">Vince Lombardi Trophy</p>
            <p className="text-slate-300 text-sm mt-2">Season {season.year} Champions</p>
          </div>
        </div>
      )}
    </div>
  );
}
