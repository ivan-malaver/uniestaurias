import { useState, useEffect } from 'react';
import { Trophy, Users, Calendar, Award } from 'lucide-react';
import { nflService } from './services/nflService';
import type { Season } from './types/nfl';
import Teams from './components/Teams';
import RegularSeason from './components/RegularSeason';
import Playoffs from './components/Playoffs';
import SuperBowl from './components/SuperBowl';

type View = 'teams' | 'season' | 'playoffs' | 'superbowl';

function App() {
  const [currentView, setCurrentView] = useState<View>('teams');
  const [season, setSeason] = useState<Season | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadSeason();
  }, []);

  const loadSeason = async () => {
    try {
      let activeSeason = await nflService.getActiveSeason();

      if (!activeSeason) {
        activeSeason = await nflService.createSeason(2025);
      }

      setSeason(activeSeason);
    } catch (error) {
      console.error('Error loading season:', error);
    } finally {
      setLoading(false);
    }
  };

  const createNewSeason = async () => {
    try {
      setLoading(true);
      const newSeason = await nflService.createSeason(2026);
      setSeason(newSeason);
      setCurrentView('teams');
    } catch (error) {
      console.error('Error creating season:', error);
    } finally {
      setLoading(false);
    }
  };

  const refreshSeason = async () => {
    await loadSeason();
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-900 via-blue-900 to-slate-900 flex items-center justify-center">
        <div className="text-white text-2xl font-bold">Loading NFL Playoffs...</div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-blue-900 to-slate-900">
      <header className="bg-slate-900/80 backdrop-blur-sm border-b border-blue-500/30 sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 py-4">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-3">
              <Trophy className="text-yellow-400 w-8 h-8" />
              <h1 className="text-2xl md:text-3xl font-bold text-white">NFL Playoffs Simulator</h1>
            </div>
            <div className="flex items-center gap-4">
              {season && (
                <div className="text-white text-sm md:text-base">
                  <span className="font-semibold">Season {season.year}</span>
                  <span className="ml-2 px-2 py-1 bg-blue-600 rounded text-xs">
                    {season.phase.toUpperCase()}
                  </span>
                </div>
              )}
              <button
                onClick={createNewSeason}
                className="px-4 py-2 bg-green-600 hover:bg-green-700 text-white rounded-lg text-sm font-medium transition-colors"
              >
                New Season
              </button>
            </div>
          </div>

          <nav className="flex gap-2 overflow-x-auto">
            <button
              onClick={() => setCurrentView('teams')}
              className={`flex items-center gap-2 px-4 py-2 rounded-lg font-medium transition-all whitespace-nowrap ${
                currentView === 'teams'
                  ? 'bg-blue-600 text-white'
                  : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
              }`}
            >
              <Users className="w-4 h-4" />
              Teams
            </button>
            <button
              onClick={() => setCurrentView('season')}
              className={`flex items-center gap-2 px-4 py-2 rounded-lg font-medium transition-all whitespace-nowrap ${
                currentView === 'season'
                  ? 'bg-blue-600 text-white'
                  : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
              }`}
            >
              <Calendar className="w-4 h-4" />
              Regular Season
            </button>
            <button
              onClick={() => setCurrentView('playoffs')}
              className={`flex items-center gap-2 px-4 py-2 rounded-lg font-medium transition-all whitespace-nowrap ${
                currentView === 'playoffs'
                  ? 'bg-blue-600 text-white'
                  : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
              }`}
            >
              <Trophy className="w-4 h-4" />
              Playoffs
            </button>
            <button
              onClick={() => setCurrentView('superbowl')}
              className={`flex items-center gap-2 px-4 py-2 rounded-lg font-medium transition-all whitespace-nowrap ${
                currentView === 'superbowl'
                  ? 'bg-blue-600 text-white'
                  : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
              }`}
            >
              <Award className="w-4 h-4" />
              Super Bowl
            </button>
          </nav>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 py-8">
        {currentView === 'teams' && <Teams />}
        {currentView === 'season' && season && (
          <RegularSeason season={season} onSeasonUpdate={refreshSeason} />
        )}
        {currentView === 'playoffs' && season && (
          <Playoffs season={season} onUpdate={refreshSeason} />
        )}
        {currentView === 'superbowl' && season && <SuperBowl season={season} />}
      </main>
    </div>
  );
}

export default App;
