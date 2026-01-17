import { useState, useEffect } from 'react';
import { nflService } from '../services/nflService';
import type { Team } from '../types/nfl';

export default function Teams() {
  const [afcTeams, setAfcTeams] = useState<Team[]>([]);
  const [nfcTeams, setNfcTeams] = useState<Team[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadTeams();
  }, []);

  const loadTeams = async () => {
    try {
      const [afc, nfc] = await Promise.all([
        nflService.getTeamsByConference('AFC'),
        nflService.getTeamsByConference('NFC')
      ]);
      setAfcTeams(afc);
      setNfcTeams(nfc);
    } catch (error) {
      console.error('Error loading teams:', error);
    } finally {
      setLoading(false);
    }
  };

  const groupByDivision = (teams: Team[]) => {
    const divisions: Record<string, Team[]> = {
      East: [],
      North: [],
      South: [],
      West: []
    };

    teams.forEach(team => {
      divisions[team.division].push(team);
    });

    return divisions;
  };

  const renderConference = (conference: 'AFC' | 'NFC', teams: Team[]) => {
    const divisions = groupByDivision(teams);

    return (
      <div className="bg-slate-800/50 backdrop-blur-sm rounded-xl p-6 border border-slate-700">
        <h2 className={`text-2xl font-bold mb-6 ${conference === 'AFC' ? 'text-red-400' : 'text-blue-400'}`}>
          {conference} Conference
        </h2>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {Object.entries(divisions).map(([division, divTeams]) => (
            <div key={division} className="bg-slate-900/50 rounded-lg p-4">
              <h3 className="text-lg font-semibold text-white mb-4 border-b border-slate-700 pb-2">
                {conference} {division}
              </h3>
              <div className="space-y-2">
                {divTeams.map(team => (
                  <div
                    key={team.id}
                    className="bg-slate-800/70 rounded-lg p-3 hover:bg-slate-700/70 transition-colors"
                  >
                    <div className="font-semibold text-white">{team.name}</div>
                    <div className="text-sm text-slate-400">
                      {team.city}, {team.state}
                    </div>
                    <div className="text-xs text-slate-500 mt-1">{team.stadium}</div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  };

  if (loading) {
    return <div className="text-white text-center">Loading teams...</div>;
  }

  return (
    <div className="space-y-8">
      <div className="text-center mb-8">
        <h1 className="text-3xl font-bold text-white mb-2">NFL Teams</h1>
        <p className="text-slate-400">32 teams across 2 conferences and 8 divisions</p>
      </div>

      {renderConference('AFC', afcTeams)}
      {renderConference('NFC', nfcTeams)}
    </div>
  );
}
