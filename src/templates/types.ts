/** In-memory presentation data mapped from the WSS API. */

export interface Organization {
  name: string;
  logo: string | null;
  /** Role there, from the API or data/roles.json. */
  role?: string;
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
}

export interface SpeakersData {
  event: { id: number; order: number; startDate: string; endDate: string };
  speakers: SpeakerSummary[];
  roundTables: { title: string; speakers: SpeakerSummary[] }[];
}

export interface NewSpeakerData {
  speaker: SpeakerSummary & { intro: string; highlights: string[] };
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
