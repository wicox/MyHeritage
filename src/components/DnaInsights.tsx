import React, { useMemo, useState } from 'react';
import { Dna, Search } from 'lucide-react';
import { HERITAGE_IMAGES } from '../data/assets';
import { FamilyProjectData } from '../types/genealogy';

interface DnaInsightsProps {
  project: FamilyProjectData;
}

export const DnaInsights: React.FC<DnaInsightsProps> = ({ project }) => {
  const [selectedRegion, setSelectedRegion] = useState<string | null>(
    project.dnaProfile.ethnicities[0]?.region || null
  );
  const [matchFilter, setMatchFilter] = useState('');

  const owner = project.people.find((p) => p.id === project.dnaProfile.ownerPersonId);

  const filteredMatches = useMemo(() => {
    const q = matchFilter.trim().toLowerCase();
    if (!q) return project.dnaProfile.matches;
    return project.dnaProfile.matches.filter(
      (m) =>
        m.name.toLowerCase().includes(q) ||
        m.country.toLowerCase().includes(q) ||
        m.commonAncestors.toLowerCase().includes(q)
    );
  }, [project.dnaProfile.matches, matchFilter]);

  return (
    <div className="mx-auto max-w-[1280px] space-y-8 px-4 py-8 sm:px-6 lg:px-8">
      {/* DNA Profile Header */}
      <div className="flex flex-col justify-between gap-6 rounded-2xl border border-[#E5DFD6] bg-white p-6 sm:flex-row sm:items-center lg:p-8">
        <div className="flex items-center gap-4">
          <img
            src={HERITAGE_IMAGES.dnaPortrait}
            alt={owner ? `${owner.firstName} ${owner.lastName}` : 'Profil DNA'}
            referrerPolicy="no-referrer"
            className="h-20 w-20 rounded-2xl object-cover shrink-0"
          />
          <div>
            <p className="text-xs font-medium text-[#E9642A]">
              Szacunek pochodzenia etnicznego · Zestaw {project.dnaProfile.kitId}
            </p>
            <h2 className="mt-1 font-display text-3xl font-semibold text-[#241D23]">
              {owner ? `${owner.firstName} ${owner.lastName}` : 'Profil DNA Rodu'}
            </h2>
            <p className="mt-1 text-xs text-[#5C535A] tabular-nums">
              Data analizy: {project.dnaProfile.analyzedAt} · {project.dnaProfile.ethnicities.length} regionów · {project.dnaProfile.matches.length} dopasowań DNA
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3 rounded-xl border border-[#E5DFD6] bg-[#FAF8F5] px-4 py-3">
          <Dna className="h-5 w-5 text-[#E9642A]" />
          <div>
            <p className="text-xs text-[#5C535A]">Główny region pochodzenia</p>
            <p className="text-sm font-semibold text-[#241D23] tabular-nums">
              {project.dnaProfile.ethnicities[0]?.region} (
              {project.dnaProfile.ethnicities[0]?.percentage.toFixed(1)}%)
            </p>
          </div>
        </div>
      </div>

      {/* Ethnicity Stacked Distribution & Breakdown */}
      <div className="rounded-2xl border border-[#E5DFD6] bg-white p-6 sm:p-8">
        <h3 className="font-display text-2xl font-semibold text-[#241D23]">
          Rozkład pochodzenia etnicznego
        </h3>
        <p className="mt-1 text-sm text-[#5C535A]">
          Kliknij dowolny region, aby podświetlić historyczne podregiony i kierunki migracji.
        </p>

        {/* Horizontal Proportional Bar */}
        <div className="mt-5 flex h-6 w-full overflow-hidden rounded-lg bg-[#F3EFE9]">
          {project.dnaProfile.ethnicities.map((eth) => (
            <button
              key={eth.region}
              onClick={() => setSelectedRegion(eth.region)}
              style={{ width: `${eth.percentage}%`, backgroundColor: eth.color }}
              title={`${eth.region}: ${eth.percentage}%`}
              className={`h-full transition-opacity ${
                selectedRegion && selectedRegion !== eth.region ? 'opacity-45' : 'opacity-100'
              }`}
            />
          ))}
        </div>

        <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2">
          {project.dnaProfile.ethnicities.map((eth) => {
            const isSelected = selectedRegion === eth.region;
            return (
              <button
                key={eth.region}
                onClick={() => setSelectedRegion(eth.region)}
                className={`flex flex-col justify-between rounded-xl border p-4 text-left transition-colors ${
                  isSelected
                    ? 'border-[#241D23] bg-[#FAF8F5]'
                    : 'border-[#E5DFD6] bg-white hover:bg-[#FAF8F5]'
                }`}
              >
                <div className="flex w-full items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <span
                      style={{ backgroundColor: eth.color }}
                      className="h-3 w-3 rounded-sm shrink-0"
                    />
                    <span className="text-sm font-semibold text-[#241D23]">{eth.region}</span>
                  </div>
                  <span className="font-mono-tabular text-base font-semibold text-[#241D23]">
                    {eth.percentage.toFixed(1)}%
                  </span>
                </div>
                <p className="mt-2 text-xs text-[#5C535A]">
                  Podregiony genetyczne: {eth.subregions.join(' · ')}
                </p>
              </button>
            );
          })}
        </div>
      </div>

      {/* DNA Matches Table */}
      <div className="rounded-2xl border border-[#E5DFD6] bg-white p-6 sm:p-8">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h3 className="font-display text-2xl font-semibold text-[#241D23]">
              Dopasowania DNA (Krewni genetyczni)
            </h3>
            <p className="mt-1 text-sm text-[#5C535A]">
              Wspólne segmenty DNA mierzone w centymorganach (cM) oraz szacowany stopień pokrewieństwa.
            </p>
          </div>

          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[#5C535A]" />
            <input
              type="text"
              value={matchFilter}
              onChange={(e) => setMatchFilter(e.target.value)}
              placeholder="Szukaj krewnego lub kraju..."
              className="w-64 rounded-lg border border-[#DCD4C8] bg-[#FAF8F5] py-2 pl-9 pr-3 text-sm focus:border-[#E9642A] focus:outline-none"
            />
          </div>
        </div>

        <div className="mt-5 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-[#E5DFD6] bg-[#FAF8F5] text-xs font-medium text-[#5C535A]">
              <tr>
                <th className="px-4 py-3">Krewny DNA</th>
                <th className="px-4 py-3">Szacowane pokrewieństwo</th>
                <th className="px-4 py-3">Wspólni przodkowie</th>
                <th className="px-4 py-3 text-right">Wspólne DNA</th>
                <th className="px-4 py-3 text-right">Najdłuższy segment</th>
                <th className="px-4 py-3 text-right">Osoby w drzewie</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F0EAE0]">
              {filteredMatches.map((match) => (
                <tr key={match.id} className="hover:bg-[#FAF8F5]">
                  <td className="px-4 py-3.5">
                    <p className="font-semibold text-[#241D23]">{match.name}</p>
                    <p className="text-xs text-[#5C535A]">{match.country}</p>
                  </td>
                  <td className="px-4 py-3.5 text-xs font-medium text-[#E9642A]">
                    {match.predictedRelation}
                  </td>
                  <td className="px-4 py-3.5 text-xs text-[#5C535A]">
                    {match.commonAncestors}
                  </td>
                  <td className="px-4 py-3.5 text-right font-mono-tabular text-xs font-semibold text-[#241D23]">
                    {match.sharedPercent.toFixed(1)}% ({match.sharedCm.toFixed(1)} cM)
                  </td>
                  <td className="px-4 py-3.5 text-right font-mono-tabular text-xs text-[#5C535A]">
                    {match.largestSegmentCm.toFixed(1)} cM
                  </td>
                  <td className="px-4 py-3.5 text-right font-mono-tabular text-xs text-[#5C535A]">
                    {match.treeSize}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
