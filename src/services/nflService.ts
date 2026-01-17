import { supabase } from '../lib/supabase';
import type { Team, Season, Game, Standing, PlayoffBracket, Conference } from '../types/nfl';

export class NFLService {
  async getAllTeams(): Promise<Team[]> {
    const { data, error } = await supabase
      .from('teams')
      .select('*')
      .order('conference', { ascending: true })
      .order('division', { ascending: true })
      .order('name', { ascending: true });

    if (error) throw error;
    return data || [];
  }

  async getTeamsByConference(conference: Conference): Promise<Team[]> {
    const { data, error } = await supabase
      .from('teams')
      .select('*')
      .eq('conference', conference)
      .order('division', { ascending: true })
      .order('name', { ascending: true });

    if (error) throw error;
    return data || [];
  }

  async createSeason(year: number): Promise<Season> {
    await supabase
      .from('seasons')
      .update({ is_active: false })
      .eq('is_active', true);

    const { data, error } = await supabase
      .from('seasons')
      .insert({ year, is_active: true, phase: 'regular', current_week: 1 })
      .select()
      .single();

    if (error) throw error;

    await this.initializeStandings(data.id);

    return data;
  }

  async getActiveSeason(): Promise<Season | null> {
    const { data, error } = await supabase
      .from('seasons')
      .select('*')
      .eq('is_active', true)
      .maybeSingle();

    if (error) throw error;
    return data;
  }

  private async initializeStandings(seasonId: string): Promise<void> {
    const teams = await this.getAllTeams();

    const standings = teams.map(team => ({
      season_id: seasonId,
      team_id: team.id,
      wins: 0,
      losses: 0,
      ties: 0,
      points_for: 0,
      points_against: 0,
      win_percentage: 0
    }));

    const { error } = await supabase
      .from('standings')
      .insert(standings);

    if (error) throw error;
  }

  simulateGameScore(): { home: number; away: number } {
    const homeAdvantage = 3;
    const baseScore = Math.floor(Math.random() * 15) + 10;
    const variance = Math.floor(Math.random() * 21) - 10;

    const homeScore = Math.max(0, baseScore + homeAdvantage + variance);
    const awayScore = Math.max(0, baseScore - homeAdvantage + Math.floor(Math.random() * 21) - 10);

    return { home: homeScore, away: awayScore };
  }

  async simulateRegularSeason(seasonId: string): Promise<void> {
    const teams = await this.getAllTeams();
    const games: Omit<Game, 'id' | 'created_at' | 'home_team' | 'away_team'>[] = [];

    for (let week = 1; week <= 18; week++) {
      const shuffledTeams = [...teams].sort(() => Math.random() - 0.5);

      for (let i = 0; i < shuffledTeams.length; i += 2) {
        if (i + 1 < shuffledTeams.length) {
          const score = this.simulateGameScore();
          games.push({
            season_id: seasonId,
            week,
            phase: 'regular',
            home_team_id: shuffledTeams[i].id,
            away_team_id: shuffledTeams[i + 1].id,
            home_score: score.home,
            away_score: score.away,
            is_simulated: true,
            playoff_round: undefined
          });
        }
      }
    }

    const { error } = await supabase
      .from('games')
      .insert(games);

    if (error) throw error;

    await this.updateStandings(seasonId);
    await this.determinePlayoffTeams(seasonId);
  }

  private async updateStandings(seasonId: string): Promise<void> {
    const { data: games, error: gamesError } = await supabase
      .from('games')
      .select('*')
      .eq('season_id', seasonId)
      .eq('phase', 'regular')
      .eq('is_simulated', true);

    if (gamesError) throw gamesError;

    const { data: standings, error: standingsError } = await supabase
      .from('standings')
      .select('*')
      .eq('season_id', seasonId);

    if (standingsError) throw standingsError;

    const standingsMap = new Map(standings?.map(s => [s.team_id, s]) || []);

    games?.forEach(game => {
      const homeStanding = standingsMap.get(game.home_team_id);
      const awayStanding = standingsMap.get(game.away_team_id);

      if (!homeStanding || !awayStanding) return;

      homeStanding.points_for += game.home_score;
      homeStanding.points_against += game.away_score;
      awayStanding.points_for += game.away_score;
      awayStanding.points_against += game.home_score;

      if (game.home_score > game.away_score) {
        homeStanding.wins++;
        awayStanding.losses++;
      } else if (game.away_score > game.home_score) {
        awayStanding.wins++;
        homeStanding.losses++;
      } else {
        homeStanding.ties++;
        awayStanding.ties++;
      }
    });

    const updatedStandings = Array.from(standingsMap.values()).map(s => ({
      ...s,
      win_percentage: (s.wins + s.ties * 0.5) / (s.wins + s.losses + s.ties),
      updated_at: new Date().toISOString()
    }));

    for (const standing of updatedStandings) {
      await supabase
        .from('standings')
        .update(standing)
        .eq('id', standing.id);
    }
  }

  private async determinePlayoffTeams(seasonId: string): Promise<void> {
    const { data: standings, error } = await supabase
      .from('standings')
      .select('*, team:teams(*)')
      .eq('season_id', seasonId)
      .order('win_percentage', { ascending: false });

    if (error) throw error;
    if (!standings) return;

    const afcTeams = standings.filter(s => s.team?.conference === 'AFC');
    const nfcTeams = standings.filter(s => s.team?.conference === 'NFC');

    const afcPlayoff = this.selectPlayoffTeams(afcTeams);
    const nfcPlayoff = this.selectPlayoffTeams(nfcTeams);

    for (const team of [...afcPlayoff, ...nfcPlayoff]) {
      await supabase
        .from('standings')
        .update({
          is_playoff_team: true,
          playoff_seed: team.seed,
          conference_rank: team.seed
        })
        .eq('id', team.standing.id);
    }

    await supabase
      .from('seasons')
      .update({ phase: 'wildcard' })
      .eq('id', seasonId);
  }

  private selectPlayoffTeams(standings: Standing[]): { standing: Standing; seed: number }[] {
    const divisions = ['North', 'South', 'East', 'West'];
    const divisionWinners: Standing[] = [];

    divisions.forEach(division => {
      const divisionTeams = standings.filter(s => s.team?.division === division);
      if (divisionTeams.length > 0) {
        divisionWinners.push(divisionTeams[0]);
      }
    });

    divisionWinners.sort((a, b) => b.win_percentage - a.win_percentage);

    const wildcards = standings
      .filter(s => !divisionWinners.includes(s))
      .slice(0, 3);

    const playoffTeams = [...divisionWinners, ...wildcards];

    return playoffTeams.map((standing, index) => ({
      standing,
      seed: index + 1
    }));
  }

  async getStandings(seasonId: string): Promise<Standing[]> {
    const { data, error } = await supabase
      .from('standings')
      .select('*, team:teams(*)')
      .eq('season_id', seasonId)
      .order('win_percentage', { ascending: false });

    if (error) throw error;
    return data || [];
  }

  async simulatePlayoffRound(seasonId: string, round: 'wildcard' | 'divisional' | 'conference' | 'superbowl'): Promise<void> {
    const { data: season, error: seasonError } = await supabase
      .from('seasons')
      .select('*')
      .eq('id', seasonId)
      .single();

    if (seasonError) throw seasonError;

    let games: Omit<Game, 'id' | 'created_at' | 'home_team' | 'away_team'>[] = [];

    if (round === 'wildcard') {
      games = await this.createWildcardGames(seasonId);
    } else if (round === 'divisional') {
      games = await this.createDivisionalGames(seasonId);
    } else if (round === 'conference') {
      games = await this.createConferenceGames(seasonId);
    } else if (round === 'superbowl') {
      games = await this.createSuperBowl(seasonId);
    }

    const gamesWithScores = games.map(game => {
      const score = this.simulateGameScore();
      return {
        ...game,
        home_score: score.home,
        away_score: score.away,
        is_simulated: true
      };
    });

    const { data: insertedGames, error: gamesError } = await supabase
      .from('games')
      .insert(gamesWithScores)
      .select();

    if (gamesError) throw gamesError;

    const playoffResults = insertedGames?.map(game => ({
      season_id: seasonId,
      round,
      game_id: game.id,
      winner_team_id: game.home_score > game.away_score ? game.home_team_id : game.away_team_id
    }));

    if (playoffResults) {
      await supabase
        .from('playoff_results')
        .insert(playoffResults);
    }

    const nextPhase = this.getNextPhase(round);
    await supabase
      .from('seasons')
      .update({ phase: nextPhase })
      .eq('id', seasonId);
  }

  private getNextPhase(currentRound: string): string {
    const phases: Record<string, string> = {
      wildcard: 'divisional',
      divisional: 'conference',
      conference: 'superbowl',
      superbowl: 'completed'
    };
    return phases[currentRound] || 'completed';
  }

  private async createWildcardGames(seasonId: string): Promise<Omit<Game, 'id' | 'created_at' | 'home_team' | 'away_team'>[]> {
    const { data: standings, error } = await supabase
      .from('standings')
      .select('*, team:teams(*)')
      .eq('season_id', seasonId)
      .eq('is_playoff_team', true)
      .order('playoff_seed', { ascending: true });

    if (error) throw error;
    if (!standings) return [];

    const afcTeams = standings.filter(s => s.team?.conference === 'AFC');
    const nfcTeams = standings.filter(s => s.team?.conference === 'NFC');

    const games: Omit<Game, 'id' | 'created_at' | 'home_team' | 'away_team'>[] = [];

    [afcTeams, nfcTeams].forEach(confTeams => {
      games.push({
        season_id: seasonId,
        week: 19,
        phase: 'wildcard',
        home_team_id: confTeams[1].team_id,
        away_team_id: confTeams[6].team_id,
        home_score: 0,
        away_score: 0,
        is_simulated: false,
        playoff_round: 'wildcard'
      });
      games.push({
        season_id: seasonId,
        week: 19,
        phase: 'wildcard',
        home_team_id: confTeams[2].team_id,
        away_team_id: confTeams[5].team_id,
        home_score: 0,
        away_score: 0,
        is_simulated: false,
        playoff_round: 'wildcard'
      });
      games.push({
        season_id: seasonId,
        week: 19,
        phase: 'wildcard',
        home_team_id: confTeams[3].team_id,
        away_team_id: confTeams[4].team_id,
        home_score: 0,
        away_score: 0,
        is_simulated: false,
        playoff_round: 'wildcard'
      });
    });

    return games;
  }

  private async createDivisionalGames(seasonId: string): Promise<Omit<Game, 'id' | 'created_at' | 'home_team' | 'away_team'>[]> {
    const { data: wildcardResults, error } = await supabase
      .from('playoff_results')
      .select('*, winner:teams(*)')
      .eq('season_id', seasonId)
      .eq('round', 'wildcard');

    if (error) throw error;
    if (!wildcardResults) return [];

    const { data: standings, error: standingsError } = await supabase
      .from('standings')
      .select('*, team:teams(*)')
      .eq('season_id', seasonId)
      .eq('is_playoff_team', true)
      .order('playoff_seed', { ascending: true });

    if (standingsError) throw standingsError;
    if (!standings) return [];

    const afcWinners = wildcardResults.filter(r => r.winner?.conference === 'AFC').map(r => r.winner_team_id);
    const nfcWinners = wildcardResults.filter(r => r.winner?.conference === 'NFC').map(r => r.winner_team_id);

    const afc1Seed = standings.find(s => s.team?.conference === 'AFC' && s.playoff_seed === 1);
    const afc2Seed = standings.find(s => s.team?.conference === 'AFC' && s.playoff_seed === 2);
    const nfc1Seed = standings.find(s => s.team?.conference === 'NFC' && s.playoff_seed === 1);
    const nfc2Seed = standings.find(s => s.team?.conference === 'NFC' && s.playoff_seed === 2);

    const games: Omit<Game, 'id' | 'created_at' | 'home_team' | 'away_team'>[] = [];

    if (afc1Seed && afcWinners.length >= 1) {
      games.push({
        season_id: seasonId,
        week: 20,
        phase: 'divisional',
        home_team_id: afc1Seed.team_id,
        away_team_id: afcWinners[0],
        home_score: 0,
        away_score: 0,
        is_simulated: false,
        playoff_round: 'divisional'
      });
    }

    if (afc2Seed && afcWinners.length >= 2) {
      games.push({
        season_id: seasonId,
        week: 20,
        phase: 'divisional',
        home_team_id: afc2Seed.team_id,
        away_team_id: afcWinners[1],
        home_score: 0,
        away_score: 0,
        is_simulated: false,
        playoff_round: 'divisional'
      });
    }

    if (nfc1Seed && nfcWinners.length >= 1) {
      games.push({
        season_id: seasonId,
        week: 20,
        phase: 'divisional',
        home_team_id: nfc1Seed.team_id,
        away_team_id: nfcWinners[0],
        home_score: 0,
        away_score: 0,
        is_simulated: false,
        playoff_round: 'divisional'
      });
    }

    if (nfc2Seed && nfcWinners.length >= 2) {
      games.push({
        season_id: seasonId,
        week: 20,
        phase: 'divisional',
        home_team_id: nfc2Seed.team_id,
        away_team_id: nfcWinners[1],
        home_score: 0,
        away_score: 0,
        is_simulated: false,
        playoff_round: 'divisional'
      });
    }

    return games;
  }

  private async createConferenceGames(seasonId: string): Promise<Omit<Game, 'id' | 'created_at' | 'home_team' | 'away_team'>[]> {
    const { data: divisionalResults, error } = await supabase
      .from('playoff_results')
      .select('*, winner:teams(*)')
      .eq('season_id', seasonId)
      .eq('round', 'divisional');

    if (error) throw error;
    if (!divisionalResults) return [];

    const afcWinners = divisionalResults.filter(r => r.winner?.conference === 'AFC').map(r => r.winner_team_id);
    const nfcWinners = divisionalResults.filter(r => r.winner?.conference === 'NFC').map(r => r.winner_team_id);

    const games: Omit<Game, 'id' | 'created_at' | 'home_team' | 'away_team'>[] = [];

    if (afcWinners.length >= 2) {
      games.push({
        season_id: seasonId,
        week: 21,
        phase: 'conference',
        home_team_id: afcWinners[0],
        away_team_id: afcWinners[1],
        home_score: 0,
        away_score: 0,
        is_simulated: false,
        playoff_round: 'conference'
      });
    }

    if (nfcWinners.length >= 2) {
      games.push({
        season_id: seasonId,
        week: 21,
        phase: 'conference',
        home_team_id: nfcWinners[0],
        away_team_id: nfcWinners[1],
        home_score: 0,
        away_score: 0,
        is_simulated: false,
        playoff_round: 'conference'
      });
    }

    return games;
  }

  private async createSuperBowl(seasonId: string): Promise<Omit<Game, 'id' | 'created_at' | 'home_team' | 'away_team'>[]> {
    const { data: conferenceResults, error } = await supabase
      .from('playoff_results')
      .select('*, winner:teams(*)')
      .eq('season_id', seasonId)
      .eq('round', 'conference');

    if (error) throw error;
    if (!conferenceResults || conferenceResults.length < 2) return [];

    const afcChampion = conferenceResults.find(r => r.winner?.conference === 'AFC');
    const nfcChampion = conferenceResults.find(r => r.winner?.conference === 'NFC');

    if (!afcChampion || !nfcChampion) return [];

    return [{
      season_id: seasonId,
      week: 22,
      phase: 'superbowl',
      home_team_id: nfcChampion.winner_team_id,
      away_team_id: afcChampion.winner_team_id,
      home_score: 0,
      away_score: 0,
      is_simulated: false,
      playoff_round: 'superbowl'
    }];
  }

  async getPlayoffBracket(seasonId: string): Promise<PlayoffBracket> {
    const { data: games, error } = await supabase
      .from('games')
      .select('*, home_team:teams!games_home_team_id_fkey(*), away_team:teams!games_away_team_id_fkey(*)')
      .eq('season_id', seasonId)
      .in('phase', ['wildcard', 'divisional', 'conference', 'superbowl']);

    if (error) throw error;

    const bracket: PlayoffBracket = {
      wildcard: [],
      divisional: [],
      conference: []
    };

    games?.forEach(game => {
      if (game.playoff_round === 'wildcard') {
        bracket.wildcard.push(game as Game);
      } else if (game.playoff_round === 'divisional') {
        bracket.divisional.push(game as Game);
      } else if (game.playoff_round === 'conference') {
        bracket.conference.push(game as Game);
      } else if (game.playoff_round === 'superbowl') {
        bracket.superbowl = game as Game;
      }
    });

    return bracket;
  }

  async getSuperBowlWinner(seasonId: string): Promise<Team | null> {
    const { data, error } = await supabase
      .from('playoff_results')
      .select('*, winner:teams(*)')
      .eq('season_id', seasonId)
      .eq('round', 'superbowl')
      .maybeSingle();

    if (error) throw error;
    return data?.winner || null;
  }
}

export const nflService = new NFLService();
