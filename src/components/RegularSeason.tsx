import { useState, useEffect } from 'react';
import { Play, TrendingUp } from 'lucide-react';
import { nflService } from '../services/nflService';
import type { Season, Standing } from '../types/nfl';

interface Props {
  season: Season;
  onSeasonUpdate: () => void;
}

export default function RegularSeason({ season, onSeasonUpdate }: Props) {
  const [standings, setStandings] = useState<Standing[]>([]);
  const [loading, setLoading] = useState(false);
  const [simulating, setSimulating] = useState(false);

  useEffect(() => {
    loadStandings();
  }, [season.id]);

  const loadStandings = async () => {
    try {
      setLoading(true);
      const data = await nflService.getStandings(season.id);
      setStandings(data);
    } catch (error) {
      console.error('Error loading standings:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleSimulate = async () => {
    if (!confirm('Simulate entire 18-week regular season?')) return;

    try {
      setSimulating(true);
      await nflService.simulateRegularSeason(season.id);
      await loadStandings();
      onSeasonUpdate();
    } catch (error) {
      console.error('Error simulating season:', error);
      alert('Error simulating season. Please try again.');
    } finally {
      setSimulating(false);
    }
  };

  const groupByConference = (standings: Standing[]) => {
    const afc = standings.filter(s => s.team?.conference === 'AFC');
    const nfc = standings.filter(s => s.team?.conference === 'NFC');
    return { afc, nfc };
  };

  const renderStandings = (title: string, teams: Standing[], color: string) => {
    return (
      <div className="bg-slate-800/50 backdrop-blur-sm rounded-xl p-6 border border-slate-700">
        <h2 className={`text-2xl font-bold mb-4 ${color}`}>{title}</h2>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="text-left text-sm text-slate-400 border-b border-slate-700">
                <th className="pb-2">Team</th>
                <th className="pb-2 text-center">W</th>
                <th className="pb-2 text-center">L</th>
                <th className="pb-2 text-center">T</th>
                <th className="pb-2 text-center">Win%</th>
                <th className="pb-2 text-center">PF</th>
                <th className="pb-2 text-center">PA</th>
                <th className="pb-2 text-center">Playoff</th>
              </tr>
            </thead>
            <tbody>
              {teams.map((standing, index) => (
                <tr
                  key={standing.id}
                  className={`border-b border-slate-700/50 ${
                    standing.is_playoff_team ? 'bg-green-900/20' : ''
                  }`}
                >
                  <td className="py-3">
                    <div className="flex items-center gap-2">
                      <span className="text-slate-500 text-sm w-6">{index + 1}</span>
                      <div>
                        <div className="text-white font-medium">{standing.team?.name}</div>
                        <div className="text-xs text-slate-400">
                          {standing.team?.division}
                        </div>
                      </div>
                    </div>
                  </td>
                  <td className="text-center text-white">{standing.wins}</td>
                  <td className="text-center text-white">{standing.losses}</td>
                  <td className="text-center text-white">{standing.ties}</td>
                  <td className="text-center text-white">
                    {standing.win_percentage.toFixed(3)}
                  </td>
                  <td className="text-center text-slate-400">{standing.points_for}</td>
                  <td className="text-center text-slate-400">{standing.points_against}</td>
                  <td className="text-center">
                    {standing.is_playoff_team && (
                      <span className="inline-flex items-center px-2 py-1 bg-green-600 text-white text-xs rounded">
                        #{standing.playoff_seed}
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    );
  };

  if (loading) {
    return <div className="text-white text-center">Loading standings...</div>;
  }

  const { afc, nfc } = groupByConference(standings);
  const hasGames = standings.some(s => s.wins > 0 || s.losses > 0);

  return (
    <div className="space-y-6">
      <div className="bg-slate-800/50 backdrop-blur-sm rounded-xl p-6 border border-slate-700">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-2xl font-bold text-white mb-2">Regular Season</h2>
            <p className="text-slate-400">
              {hasGames
                ? 'Season complete - 14 teams qualified for playoffs'
                : '18 weeks of regular season action'}
            </p>
          </div>
          {!hasGames && (
            <button
              onClick={handleSimulate}
              disabled={simulating}
              className="flex items-center gap-2 px-6 py-3 bg-green-600 hover:bg-green-700 disabled:bg-slate-600 text-white rounded-lg font-medium transition-colors"
            >
              {simulating ? (
                <>
                  <TrendingUp className="w-5 h-5 animate-pulse" />
                  Simulating...
                </>
              ) : (
                <>
                  <Play className="w-5 h-5" />
                  Simulate Season
                </>
              )}
            </button>
          )}
        </div>
      </div>

      {hasGames ? (
        <div className="space-y-6">
          {renderStandings('AFC Standings', afc, 'text-red-400')}
          {renderStandings('NFC Standings', nfc, 'text-blue-400')}

          <div className="bg-green-900/20 border border-green-700 rounded-xl p-4">
            <div className="flex items-center gap-2 text-green-400">
              <TrendingUp className="w-5 h-5" />
              <span className="font-semibold">Playoff Teams Selected</span>
            </div>
            <p className="text-slate-300 mt-2">
              Top 7 teams from each conference have qualified for the playoffs. Navigate to the
              Playoffs tab to begin the tournament.
            </p>
          </div>
        </div>
      ) : (
        <div className="bg-slate-800/30 border border-slate-700 rounded-xl p-8 text-center">
          <Play className="w-16 h-16 text-slate-600 mx-auto mb-4" />
          <p className="text-slate-400 text-lg">
            Click the button above to simulate the entire regular season
          </p>
        </div>
      )}
    </div>
  );
}
