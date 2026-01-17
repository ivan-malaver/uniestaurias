/*
  # NFL Playoffs Application Database Schema

  ## Overview
  Complete database schema for managing NFL regular season and playoff simulation.

  ## New Tables

  ### 1. teams
  Stores all 32 NFL teams with their conference, division, stadium, and location info
  - id (uuid, primary key)
  - name (text) - Team name (e.g., "Kansas City Chiefs")
  - city (text) - City location
  - state (text) - State location
  - conference (text) - AFC or NFC
  - division (text) - North, South, East, or West
  - stadium (text) - Stadium name
  - logo_url (text, nullable) - Optional team logo
  - created_at (timestamp)

  ### 2. seasons
  Tracks different NFL seasons
  - id (uuid, primary key)
  - year (integer) - Season year
  - current_week (integer) - Current week number (1-18 for regular season)
  - phase (text) - 'preseason', 'regular', 'wildcard', 'divisional', 'conference', 'superbowl', 'completed'
  - is_active (boolean) - Only one active season at a time
  - created_at (timestamp)

  ### 3. games
  Individual game records
  - id (uuid, primary key)
  - season_id (uuid, foreign key)
  - week (integer) - Week number
  - phase (text) - Game phase
  - home_team_id (uuid, foreign key)
  - away_team_id (uuid, foreign key)
  - home_score (integer, nullable)
  - away_score (integer, nullable)
  - is_simulated (boolean) - Whether game has been simulated
  - playoff_round (text, nullable) - For playoff games
  - created_at (timestamp)

  ### 4. standings
  Team standings for regular season
  - id (uuid, primary key)
  - season_id (uuid, foreign key)
  - team_id (uuid, foreign key)
  - wins (integer)
  - losses (integer)
  - ties (integer)
  - points_for (integer)
  - points_against (integer)
  - win_percentage (decimal)
  - division_rank (integer, nullable)
  - conference_rank (integer, nullable)
  - is_playoff_team (boolean)
  - playoff_seed (integer, nullable)
  - created_at (timestamp)
  - updated_at (timestamp)

  ### 5. playoff_results
  Playoff round winners and results
  - id (uuid, primary key)
  - season_id (uuid, foreign key)
  - round (text) - 'wildcard', 'divisional', 'conference', 'superbowl'
  - game_id (uuid, foreign key)
  - winner_team_id (uuid, foreign key)
  - created_at (timestamp)

  ## Security
  - Enable RLS on all tables
  - Public read access for all data (this is a sports simulation app)
  - Authenticated users can modify data
*/

-- Create teams table
CREATE TABLE IF NOT EXISTS teams (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  city text NOT NULL,
  state text NOT NULL,
  conference text NOT NULL CHECK (conference IN ('AFC', 'NFC')),
  division text NOT NULL CHECK (division IN ('North', 'South', 'East', 'West')),
  stadium text NOT NULL,
  logo_url text,
  created_at timestamptz DEFAULT now()
);

-- Create seasons table
CREATE TABLE IF NOT EXISTS seasons (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  year integer NOT NULL,
  current_week integer DEFAULT 1,
  phase text DEFAULT 'regular' CHECK (phase IN ('preseason', 'regular', 'wildcard', 'divisional', 'conference', 'superbowl', 'completed')),
  is_active boolean DEFAULT false,
  created_at timestamptz DEFAULT now()
);

-- Create games table
CREATE TABLE IF NOT EXISTS games (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  season_id uuid NOT NULL REFERENCES seasons(id) ON DELETE CASCADE,
  week integer NOT NULL,
  phase text NOT NULL CHECK (phase IN ('preseason', 'regular', 'wildcard', 'divisional', 'conference', 'superbowl')),
  home_team_id uuid NOT NULL REFERENCES teams(id) ON DELETE CASCADE,
  away_team_id uuid NOT NULL REFERENCES teams(id) ON DELETE CASCADE,
  home_score integer DEFAULT 0,
  away_score integer DEFAULT 0,
  is_simulated boolean DEFAULT false,
  playoff_round text,
  created_at timestamptz DEFAULT now()
);

-- Create standings table
CREATE TABLE IF NOT EXISTS standings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  season_id uuid NOT NULL REFERENCES seasons(id) ON DELETE CASCADE,
  team_id uuid NOT NULL REFERENCES teams(id) ON DELETE CASCADE,
  wins integer DEFAULT 0,
  losses integer DEFAULT 0,
  ties integer DEFAULT 0,
  points_for integer DEFAULT 0,
  points_against integer DEFAULT 0,
  win_percentage decimal(5,3) DEFAULT 0.000,
  division_rank integer,
  conference_rank integer,
  is_playoff_team boolean DEFAULT false,
  playoff_seed integer,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  UNIQUE(season_id, team_id)
);

-- Create playoff_results table
CREATE TABLE IF NOT EXISTS playoff_results (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  season_id uuid NOT NULL REFERENCES seasons(id) ON DELETE CASCADE,
  round text NOT NULL CHECK (round IN ('wildcard', 'divisional', 'conference', 'superbowl')),
  game_id uuid NOT NULL REFERENCES games(id) ON DELETE CASCADE,
  winner_team_id uuid NOT NULL REFERENCES teams(id) ON DELETE CASCADE,
  created_at timestamptz DEFAULT now()
);

-- Enable Row Level Security
ALTER TABLE teams ENABLE ROW LEVEL SECURITY;
ALTER TABLE seasons ENABLE ROW LEVEL SECURITY;
ALTER TABLE games ENABLE ROW LEVEL SECURITY;
ALTER TABLE standings ENABLE ROW LEVEL SECURITY;
ALTER TABLE playoff_results ENABLE ROW LEVEL SECURITY;

-- RLS Policies - Public read access, authenticated write access
CREATE POLICY "Anyone can view teams"
  ON teams FOR SELECT
  TO public
  USING (true);

CREATE POLICY "Authenticated users can insert teams"
  ON teams FOR INSERT
  TO authenticated
  WITH CHECK (true);

CREATE POLICY "Anyone can view seasons"
  ON seasons FOR SELECT
  TO public
  USING (true);

CREATE POLICY "Authenticated users can manage seasons"
  ON seasons FOR ALL
  TO authenticated
  USING (true)
  WITH CHECK (true);

CREATE POLICY "Anyone can view games"
  ON games FOR SELECT
  TO public
  USING (true);

CREATE POLICY "Authenticated users can manage games"
  ON games FOR ALL
  TO authenticated
  USING (true)
  WITH CHECK (true);

CREATE POLICY "Anyone can view standings"
  ON standings FOR SELECT
  TO public
  USING (true);

CREATE POLICY "Authenticated users can manage standings"
  ON standings FOR ALL
  TO authenticated
  USING (true)
  WITH CHECK (true);

CREATE POLICY "Anyone can view playoff results"
  ON playoff_results FOR SELECT
  TO public
  USING (true);

CREATE POLICY "Authenticated users can manage playoff results"
  ON playoff_results FOR ALL
  TO authenticated
  USING (true)
  WITH CHECK (true);

-- Create indexes for better query performance
CREATE INDEX IF NOT EXISTS idx_teams_conference ON teams(conference);
CREATE INDEX IF NOT EXISTS idx_teams_division ON teams(division);
CREATE INDEX IF NOT EXISTS idx_seasons_active ON seasons(is_active);
CREATE INDEX IF NOT EXISTS idx_games_season ON games(season_id);
CREATE INDEX IF NOT EXISTS idx_games_phase ON games(phase);
CREATE INDEX IF NOT EXISTS idx_standings_season ON standings(season_id);
CREATE INDEX IF NOT EXISTS idx_standings_playoff ON standings(is_playoff_team);
CREATE INDEX IF NOT EXISTS idx_playoff_results_season ON playoff_results(season_id);