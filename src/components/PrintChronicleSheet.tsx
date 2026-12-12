import React, { useMemo } from 'react';
import { FamilyProjectData, Person } from '../types/genealogy';
import { computeTreeLayout } from '../utils/treeLayout';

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

  const treeLayout = useMemo(
    () => computeTreeLayout(project.people, project.people),
    [project.people]
  );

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

      {/* Visual Tree Diagram for Print */}
      <h2 className="mt-6 font-display text-xl font-semibold">
        1. Schemat graficzny drzewa genealogicznego
      </h2>
      <div className="print-avoid-break mt-3 overflow-hidden rounded-lg border border-neutral-300 p-2">
        <svg
          viewBox={`0 0 ${treeLayout.canvasWidth} ${treeLayout.canvasHeight}`}
          className="h-auto w-full"
        >
          {treeLayout.spouseEdges.map((edge) => (
            <line
              key={edge.id}
              x1={edge.x1}
              y1={edge.y1}
              x2={edge.x2}
              y2={edge.y2}
              stroke="#9CA3AF"
              strokeWidth={1.6}
            />
          ))}
          {treeLayout.parentChildEdges.map((edge) => (
            <path
              key={edge.id}
              d={edge.path}
              fill="none"
              stroke="#9CA3AF"
              strokeWidth={1.6}
              strokeLinecap="round"
            />
          ))}
          {treeLayout.cards.map(({ person, x, y, width, height }) => {
            const stroke = person.gender === 'M' ? '#2BB3D6' : '#F28B8C';
            const years = [
              person.birthDate?.slice(0, 4),
              !person.isLiving ? person.deathDate?.slice(0, 4) : '',
            ]
              .filter(Boolean)
              .join(' – ');
            return (
              <g key={person.id} transform={`translate(${x}, ${y})`}>
                <rect
                  width={width}
                  height={height}
                  rx={10}
                  fill="#FFFFFF"
                  stroke={stroke}
                  strokeWidth={2}
                />
                <circle cx={30} cy={39} r={18} fill="#E6E8EB" />
                <text
                  x={58}
                  y={32}
                  fontSize="12"
                  fontWeight="700"
                  fill="#111827"
                  fontFamily="sans-serif"
                >
                  {`${person.firstName} ${person.lastName}`.slice(0, 22)}
                </text>
                {person.maidenName && (
                  <text
                    x={58}
                    y={47}
                    fontSize="10"
                    fill="#4B5563"
                    fontFamily="sans-serif"
                  >
                    {`(z d. ${person.maidenName})`.slice(0, 24)}
                  </text>
                )}
                {years && (
                  <text
                    x={58}
                    y={person.maidenName ? 62 : 50}
                    fontSize="10.5"
                    fill="#4B5563"
                    fontFamily="sans-serif"
                  >
                    {years}
                  </text>
                )}
              </g>
            );
          })}
        </svg>
      </div>

      <h2 className="mt-6 font-display text-xl font-semibold">
        2. Wykaz członków rodziny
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
        3. Biogramy i powiązania rodzinne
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
