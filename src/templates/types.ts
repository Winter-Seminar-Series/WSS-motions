/** In-memory presentation data mapped from the WSS API. */

export interface Organization {
  name: string;
  logo: string | null;
  /** Role there, from the API or data/roles.json. */
  role?: string;
  /** Explicit appointment status for featured career entries. */
  current?: boolean;
}

export interface SpeakerSummary {
  id: number;
  name: string;
  role: string;
  /** As written in the speaker's designation, e.g. "Microsoft Research". */
  organization: string;
  /** The organization record, one name per institution, e.g. "Microsoft". */
  institution: string;
  orgLogo: string | null;
  photo: string | null;
  career: Organization[];
  talk?: string;
  /** Per-speaker size of the institution seal on the portrait (1 by default). */
  sealScale?: number;
}

export interface SpeakersData {
  event: { id: number; order: number; startDate: string; endDate: string };
  speakers: SpeakerSummary[];
  roundTables: { title: string; speakers: SpeakerSummary[] }[];
}

export interface NewSpeakerData {
  speaker: SpeakerSummary & {
    intro: string;
    highlights: string[];
    /** Photo for the square Story reveal, shown at its base scale. */
    storyRevealPhoto?: string;
    /** Story-only: docks the reveal photo to its top edge instead of centring it. */
    storyPhotoTop?: boolean;
    /** Post-only size of the institution seal, on top of `sealScale` (1 by default). */
    postSealScale?: number;
  };
  talk: {
    title: string;
    date: string;
    start: string;
    end: string;
    mode: string;
    abstract: string;
    /** Topic chips under the abstract (edits.talk.keywords). */
    keywords: string[];
  };
}

/** One line of a panelist's background: "MSc: Electrical Engineering" over "University of Oklahoma". */
export interface BackgroundEntry {
  label: string | null;
  title: string;
  place: string | null;
  logo: string | null;
}

export interface Panelist extends SpeakerSummary {
  slug: string;
  scientific: BackgroundEntry[];
  industrial: BackgroundEntry[];
  /** Show the industrial background above the scientific one (sources people[].industrialFirst). */
  industrialFirst?: boolean;
  /** A seat whose panelist isn't announced yet (sources roundTables[].unannounced): always an unknown silhouette. */
  unannounced?: boolean;
}

/** A round table from sources.roundTables, mapped from the WSS API. */
export interface RoundtableData {
  slug: string;
  kicker: string | null;
  title: string;
  abstract: string;
  /** The abstract as short points for the topic scene; empty: its sentences. */
  points: string[];
  date: string;
  start: string;
  end: string;
  mode: string;
  venue: string | null;
  panelists: Panelist[];
}

export interface Edition {
  number: string;
  name: string;
  short: string;
  tagline: string;
  host: string;
  university: string;
  dates: string;
  website: string;
  social: string;
}
