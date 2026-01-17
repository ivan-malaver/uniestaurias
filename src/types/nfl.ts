export type Conference = 'AFC' | 'NFC';
export type Division = 'North' | 'South' | 'East' | 'West';
export type Phase = 'preseason' | 'regular' | 'wildcard' | 'divisional' | 'conference' | 'superbowl' | 'completed';
export type PlayoffRound = 'wildcard' | 'divisional' | 'conference' | 'superbowl';

export interface Team {
  id: string;
  name: string;
  city: string;
  state: string;
  conference: Conference;
  division: Division;
  stadium: string;
  logo_url?: string;
  created_at: string;
}

export interface Season {
  id: string;
  year: number;
  current_week: number;
  phase: Phase;
  is_active: boolean;
  created_at: string;
}

export interface Game {
  id: string;
  season_id: string;
  week: number;
  phase: Phase;
  home_team_id: string;
  away_team_id: string;
  home_score: number;
  away_score: number;
  is_simulated: boolean;
  playoff_round?: PlayoffRound;
  created_at: string;
  home_team?: Team;
  away_team?: Team;
}

export interface Standing {
  id: string;
  season_id: string;
  team_id: string;
  wins: number;
  losses: number;
  ties: number;
  points_for: number;
  points_against: number;
  win_percentage: number;
  division_rank?: number;
  conference_rank?: number;
  is_playoff_team: boolean;
  playoff_seed?: number;
  created_at: string;
  updated_at: string;
  team?: Team;
}

export interface PlayoffResult {
  id: string;
  season_id: string;
  round: PlayoffRound;
  game_id: string;
  winner_team_id: string;
  created_at: string;
  winner?: Team;
  game?: Game;
}

export interface PlayoffBracket {
  wildcard: Game[];
  divisional: Game[];
  conference: Game[];
  superbowl?: Game;
}
