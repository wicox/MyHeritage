import React from 'react';
import { FamilyProjectData, Person } from '../types/genealogy';

interface PrintChronicleSheetProps {
  project: FamilyProjectData;
}

function fullName(p?: Person): string {
  if (!p) return '—';
  return p.maidenName
    ? `${p.firstName} ${p.lastName} (z d. ${p.maidenName})`
    : `${p.firstName} ${p.lastName}`;
}

export const PrintChronicleSheet: React.FC<PrintChronicleSheetProps> = ({ project }) => {
  const byId = new Map(project.people.map((p) => [p.id, p]));
  const sorted = [...project.people].sort((a, b) => {
    if (a.generation !== b.generation) return a.generation - b.generation;
    return (a.birthDate || '9999').localeCompare(b.birthDate || '9999');
  });

  return (
    <div className="hidden print-only bg-white text-black">
      <div className="border-b-2 border-black pb-4">
        <p className="text-xs uppercase tracking-wider text-neutral-600">
          MyHeritage PL · Wydruk Kroniki Genealogicznej
        </p>
        <h1 className="mt-1 font-display text-3xl font-bold">{project.treeName}</h1>
        <p className="mt-1 text-xs text-neutral-700 tabular-nums">
          Wygenerowano: {new Date().toLocaleDateString('pl-PL')} · Liczba osób:{' '}
          {project.people.length} · Liczba aktów: {project.attachedRecords.length}
        </p>
      </div>

      <h2 className="mt-6 font-display text-xl font-semibold">
        1. Wykaz członków rodziny
      </h2>
      <table className="mt-2 w-full border-collapse text-xs">
        <thead>
          <tr className="border-b border-black text-left">
            <th className="py-1.5 pr-2">Imię i nazwisko</th>
            <th className="py-1.5 pr-2">Urodzenie</th>
            <th className="py-1.5 pr-2">Zgon</th>
            <th className="py-1.5">Zawód</th>
          </tr>
        </thead>
        <tbody>
          {sorted.map((person) => (
            <tr key={person.id} className="border-b border-neutral-300">
              <td className="py-1.5 pr-2 font-medium">{fullName(person)}</td>
              <td className="py-1.5 pr-2 tabular-nums">
                {[person.birthDate, person.birthPlace].filter(Boolean).join(', ') || '—'}
              </td>
              <td className="py-1.5 pr-2 tabular-nums">
                {person.isLiving
                  ? 'Żyjąca'
                  : [person.deathDate, person.deathPlace].filter(Boolean).join(', ') || '—'}
              </td>
              <td className="py-1.5">{person.occupation || '—'}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <h2 className="mt-8 font-display text-xl font-semibold">
        2. Biogramy i powiązania rodzinne
      </h2>
      <div className="mt-3 space-y-4">
        {sorted.map((person) => {
          const parents = person.parentIds.map((id) => fullName(byId.get(id))).join(', ');
          const spouses = person.spouseIds.map((id) => fullName(byId.get(id))).join(', ');
          return (
            <div key={person.id} className="print-avoid-break border-b border-neutral-300 pb-3">
              <h3 className="font-display text-base font-bold">{fullName(person)}</h3>
              <p className="text-xs text-neutral-700 tabular-nums">
                Ur.: {[person.birthDate, person.birthPlace].filter(Boolean).join(' · ') || '—'}
                {!person.isLiving && (
                  <>
                    {' | '}Zm.:{' '}
                    {[person.deathDate, person.deathPlace].filter(Boolean).join(' · ') || '—'}
                  </>
                )}
              </p>
              {parents && <p className="mt-1 text-xs">Rodzice: {parents}</p>}
              {spouses && <p className="text-xs">Małżeństwo: {spouses}</p>}
              {person.biography && <p className="mt-1 text-xs leading-relaxed">{person.biography}</p>}
              {person.sources && person.sources.length > 0 && (
                <p className="mt-1 text-[11px] italic text-neutral-600">
                  Źródła: {person.sources.join('; ')}
                </p>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
