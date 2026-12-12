export type Gender = 'M' | 'F';

export interface Person {
  id: string;
  firstName: string;
  lastName: string;
  maidenName?: string;
  gender: Gender;
  birthDate?: string;
  birthPlace?: string;
  deathDate?: string;
  deathPlace?: string;
  isLiving: boolean;
  occupation?: string;
  biography?: string;
  photoUrl?: string;
  generation: number;
  parentIds: string[];
  spouseIds: string[];
  sources?: string[];
}

export interface EthnicityRegion {
  region: string;
  percentage: number;
  color: string;
  subregions: string[];
}

export interface DnaMatch {
  id: string;
  name: string;
  country: string;
  sharedCm: number;
  sharedPercent: number;
  largestSegmentCm: number;
  predictedRelation: string;
  commonAncestors: string;
  treeSize: number;
}

export interface DnaProfile {
  kitId: string;
  ownerPersonId: string;
  analyzedAt: string;
  ethnicities: EthnicityRegion[];
  matches: DnaMatch[];
}

export interface AttachedRecord {
  id: string;
  title: string;
  collection: string;
  personId: string;
  year: number;
  location: string;
  summary: string;
  confidence: number;
}

export interface FamilyProjectData {
  schemaVersion: string;
  treeName: string;
  rootPersonId: string;
  updatedAt: string;
  people: Person[];
  dnaProfile: DnaProfile;
  attachedRecords: AttachedRecord[];
}

export interface ArchiveSearchResult {
  id: string;
  title: string;
  collection: string;
  category: 'Metryki' | 'Spisy ludności' | 'Emigracja' | 'Prasa' | 'Cmentarze';
  surname: string;
  givenName: string;
  year: number;
  location: string;
  summary: string;
  archiveSource: string;
  confidence: number;
}

export type AppSection =
  | 'home'
  | 'tree'
  | 'records'
  | 'dna'
  | 'photos'
  | 'github';
