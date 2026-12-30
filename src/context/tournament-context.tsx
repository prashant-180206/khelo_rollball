import { createContext, useContext, useMemo, useState, type ReactNode } from 'react';

import { DEMO_FIXTURES, type Fixture } from '@/lib/auth-data';
import {
  DEFAULT_TOURNAMENT,
  DEMO_VENUES,
  buildCompetitionSetupHelper,
  type MatchSetupDefaults,
  type TournamentInfo,
  type TournamentVenue,
} from '@/lib/tournament-data';

type VenueInput = {
  name: string;
  city: string;
  courts: string[];
};

type TournamentContextValue = {
  tournament: TournamentInfo;
  fixtures: Fixture[];
  venues: TournamentVenue[];
  competitionHelper: MatchSetupDefaults;
  saveTournamentSetup: (info: TournamentInfo, generatedFixtures: Fixture[]) => void;
  updateTournament: (patch: Partial<TournamentInfo>) => void;
  updateFixture: (fixtureId: string, patch: Partial<Fixture>) => void;
  addFixture: (fixture: Fixture) => void;
  addVenue: (input: VenueInput) => TournamentVenue;
  removeVenue: (venueId: string) => void;
};

const TournamentContext = createContext<TournamentContextValue | null>(null);

function makeId(prefix: string) {
  return `${prefix}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
}

function makeCourts(count: number): string[] {
  return Array.from({ length: Math.max(1, count) }, (_, index) => `Court ${index + 1}`);
}

export function TournamentProvider({ children }: { children: ReactNode }) {
  const [tournament, setTournament] = useState<TournamentInfo>(DEFAULT_TOURNAMENT);
  const [fixtures, setFixtures] = useState<Fixture[]>(DEMO_FIXTURES);
  const [venues, setVenues] = useState<TournamentVenue[]>(DEMO_VENUES);

  const competitionHelper = useMemo(
    () => buildCompetitionSetupHelper(tournament, fixtures),
    [tournament, fixtures],
  );

  const saveTournamentSetup = (info: TournamentInfo, generatedFixtures: Fixture[]) => {
    setTournament(info);
    setFixtures(generatedFixtures);
    const venueName = info.primaryVenue.trim();
    if (venueName && venueName !== 'TBD') {
      setVenues((current) => {
        const existing = current.find(
          (venue) => venue.name.toLowerCase() === venueName.toLowerCase(),
        );
        if (existing) {
          return current.map((venue) =>
            venue.id === existing.id
              ? {
                  ...venue,
                  city: info.primaryVenueCity || venue.city,
                  courts:
                    venue.courts.length >= info.courtCount
                      ? venue.courts
                      : makeCourts(info.courtCount),
                }
              : venue,
          );
        }
        return [
          ...current,
          {
            id: makeId('venue'),
            name: venueName,
            city: info.primaryVenueCity.trim(),
            courts: makeCourts(info.courtCount),
          },
        ];
      });
    }
  };

  const updateTournament = (patch: Partial<TournamentInfo>) => {
    setTournament((current) => ({ ...current, ...patch }));
  };

  const updateFixture = (fixtureId: string, patch: Partial<Fixture>) => {
    setFixtures((current) =>
      current.map((fixture) => (fixture.id === fixtureId ? { ...fixture, ...patch } : fixture)),
    );
  };

  const addFixture = (fixture: Fixture) => {
    setFixtures((current) => [fixture, ...current]);
  };

  const addVenue = (input: VenueInput): TournamentVenue => {
    const name = input.name.trim();
    const city = input.city.trim();
    const courts = input.courts.map((court) => court.trim()).filter(Boolean);
    const existing = venues.find(
      (venue) =>
        venue.name.toLowerCase() === name.toLowerCase() &&
        venue.city.toLowerCase() === city.toLowerCase(),
    );
    if (existing) {
      return existing;
    }
    const venue: TournamentVenue = {
      id: makeId('venue'),
      name,
      city,
      courts: courts.length ? courts : makeCourts(1),
    };
    setVenues((current) => [...current, venue]);
    return venue;
  };

  const removeVenue = (venueId: string) => {
    setVenues((current) => current.filter((venue) => venue.id !== venueId));
  };

  const value: TournamentContextValue = {
    tournament,
    fixtures,
    venues,
    competitionHelper,
    saveTournamentSetup,
    updateTournament,
    updateFixture,
    addFixture,
    addVenue,
    removeVenue,
  };

  return <TournamentContext.Provider value={value}>{children}</TournamentContext.Provider>;
}

export function useTournament() {
  const value = useContext(TournamentContext);
  if (!value) throw new Error('useTournament must be used inside TournamentProvider');
  return value;
}
