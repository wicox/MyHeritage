import React, { useMemo, useState } from 'react';
import {
  Check,
  FileJson,
  FileText,
  FolderOpen,
  Heart,
  Plus,
  Printer,
  Search,
  Sparkles,
  Trash2,
  UserPlus,
  Users,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { ARCHIVE_CATALOG } from '../data/initialData';
import { ArchiveSearchResult, FamilyProjectData, Gender, Person } from '../types/genealogy';

interface FamilyTreeWorkspaceProps {
  project: FamilyProjectData;
  onSelectProject: (updated: FamilyProjectData) => void;
  onExportJson: () => void;
  onImportJsonFile: (file: File) => void;
  onExportWord: () => void;
  onPrintTree: () => void;
  onAttachRecord: (record: ArchiveSearchResult, personId: string) => void;
}

type TreeViewMode = 'pedigree' | 'list';

function genLabel(gen: number): string {
  if (gen <= -2) return 'Pradziadkowie';
  if (gen === -1) return 'Dziadkowie';
  if (gen === 0) return 'Rodzice';
  if (gen === 1) return 'Pokolenie główne';
  return `Dzieci (+${gen})`;
}

export const FamilyTreeWorkspace: React.FC<FamilyTreeWorkspaceProps> = ({
  project,
  onSelectProject,
  onExportJson,
  onImportJsonFile,
  onExportWord,
  onPrintTree,
  onAttachRecord,
}) => {
  const [selectedPersonId, setSelectedPersonId] = useState<string>(
    project.rootPersonId || project.people[0]?.id || ''
  );
  const [viewMode, setViewMode] = useState<TreeViewMode>('pedigree');
  const [zoom, setZoom] = useState<number>(100);
  const [searchQuery, setSearchQuery] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [newSourceText, setNewSourceText] = useState('');

  const selectedPerson = useMemo(
    () => project.people.find((p) => p.id === selectedPersonId) || project.people[0],
    [project.people, selectedPersonId]
  );

  const generationsMap = useMemo(() => {
    const map = new Map<number, Person[]>();
    const q = searchQuery.trim().toLowerCase();
    for (const p of project.people) {
      if (
        q &&
        !`${p.firstName} ${p.lastName} ${p.maidenName || ''} ${p.birthPlace || ''}`
          .toLowerCase()
          .includes(q)
      ) {
        continue;
      }
      const list = map.get(p.generation) || [];
      list.push(p);
      map.set(p.generation, list);
    }
    return Array.from(map.entries()).sort((a, b) => a[0] - b[0]);
  }, [project.people, searchQuery]);

  const smartMatchesForSelected = useMemo(() => {
    if (!selectedPerson) return [];
    const targetLast = (selectedPerson.maidenName || selectedPerson.lastName).toLowerCase();
    return ARCHIVE_CATALOG.filter(
      (rec) =>
        rec.surname.toLowerCase().includes(targetLast) ||
        rec.givenName.toLowerCase() === selectedPerson.firstName.toLowerCase()
    );
  }, [selectedPerson]);

  const updatePersonField = <K extends keyof Person>(field: K, value: Person[K]) => {
    if (!selectedPerson) return;
    const updatedPeople = project.people.map((p) =>
      p.id === selectedPerson.id ? { ...p, [field]: value } : p
    );
    onSelectProject({
      ...project,
      updatedAt: new Date().toISOString(),
      people: updatedPeople,
    });
  };

  const addRelative = (relation: 'parent' | 'spouse' | 'child', gender: Gender) => {
    if (!selectedPerson) return;
    const newId = `p_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    let nextPeople = [...project.people];

    if (relation === 'parent') {
      const newParent: Person = {
        id: newId,
        firstName: gender === 'M' ? 'Nowy Ojciec' : 'Nowa Matka',
        lastName: selectedPerson.lastName,
        gender,
        birthPlace: selectedPerson.birthPlace || 'Polska',
        isLiving: false,
        generation: selectedPerson.generation - 1,
        parentIds: [],
        spouseIds: [],
        sources: [],
      };
      nextPeople = nextPeople.map((p) =>
        p.id === selectedPerson.id
          ? { ...p, parentIds: [...p.parentIds.slice(0, 1), newId] }
          : p
      );
      nextPeople.push(newParent);
    } else if (relation === 'spouse') {
      const newSpouse: Person = {
        id: newId,
        firstName: gender === 'M' ? 'Nowy Małżonek' : 'Nowa Małżonka',
        lastName: selectedPerson.lastName,
        gender,
        birthPlace: selectedPerson.birthPlace || 'Polska',
        isLiving: selectedPerson.isLiving,
        generation: selectedPerson.generation,
        parentIds: [],
        spouseIds: [selectedPerson.id],
        sources: [],
      };
      nextPeople = nextPeople.map((p) =>
        p.id === selectedPerson.id ? { ...p, spouseIds: [...p.spouseIds, newId] } : p
      );
      nextPeople.push(newSpouse);
    } else {
      const secondParentId = selectedPerson.spouseIds[0];
      const parentIds = secondParentId ? [selectedPerson.id, secondParentId] : [selectedPerson.id];
      const newChild: Person = {
        id: newId,
        firstName: gender === 'M' ? 'Nowy Syn' : 'Nowa Córka',
        lastName: selectedPerson.lastName,
        gender,
        birthPlace: selectedPerson.birthPlace || 'Polska',
        isLiving: true,
        generation: selectedPerson.generation + 1,
        parentIds,
        spouseIds: [],
        sources: [],
      };
      nextPeople.push(newChild);
    }

    onSelectProject({
      ...project,
      updatedAt: new Date().toISOString(),
      people: nextPeople,
    });
    setSelectedPersonId(newId);
  };

  const deletePerson = (id: string) => {
    if (project.people.length <= 1) return;
    const filtered = project.people
      .filter((p) => p.id !== id)
      .map((p) => ({
        ...p,
        parentIds: p.parentIds.filter((pid) => pid !== id),
        spouseIds: p.spouseIds.filter((sid) => sid !== id),
      }));
    const nextRoot = project.rootPersonId === id ? filtered[0].id : project.rootPersonId;
    onSelectProject({
      ...project,
      rootPersonId: nextRoot,
      updatedAt: new Date().toISOString(),
      people: filtered,
    });
    setSelectedPersonId(filtered[0].id);
    setConfirmDeleteId(null);
  };

  const handleAddSource = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPerson || !newSourceText.trim()) return;
    const updatedSources = [...(selectedPerson.sources || []), newSourceText.trim()];
    updatePersonField('sources', updatedSources);
    setNewSourceText('');
  };

  return (
    <div className="mx-auto max-w-[1400px] px-4 py-6 sm:px-6 lg:px-8">
      {/* Workspace Toolbar */}
      <div className="flex flex-col justify-between gap-4 rounded-2xl border border-[#E5DFD6] bg-white p-4 lg:flex-row lg:items-center">
        <div className="flex flex-wrap items-center gap-3">
          <div>
            <input
              type="text"
              value={project.treeName}
              onChange={(e) =>
                onSelectProject({
                  ...project,
                  treeName: e.target.value,
                  updatedAt: new Date().toISOString(),
                })
              }
              aria-label="Nazwa drzewa genealogicznego"
              className="border-b border-transparent bg-transparent font-display text-xl font-semibold text-[#241D23] focus:border-[#E9642A] focus:outline-none"
            />
            <p className="text-xs text-[#5C535A] tabular-nums">
              {project.people.length} osób · {new Set(project.people.map((p) => p.generation)).size} pokoleń · {project.attachedRecords.length} aktów
            </p>
          </div>

          <div className="flex items-center gap-1 rounded-lg bg-[#F3EFE9] p-1">
            <button
              onClick={() => setViewMode('pedigree')}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                viewMode === 'pedigree'
                  ? 'bg-white text-[#241D23] shadow-sm'
                  : 'text-[#5C535A] hover:text-[#241D23]'
              }`}
            >
              Drzewo pokoleniowe
            </button>
            <button
              onClick={() => setViewMode('list')}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                viewMode === 'list'
                  ? 'bg-white text-[#241D23] shadow-sm'
                  : 'text-[#5C535A] hover:text-[#241D23]'
              }`}
            >
              Tabela osób
            </button>
          </div>
        </div>

        {/* Search + Document Actions */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-[#5C535A]" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Filtruj osobę lub miasto..."
              className="w-48 rounded-lg border border-[#DCD4C8] bg-[#FAF8F5] py-1.5 pl-8 pr-3 text-xs text-[#241D23] focus:border-[#E9642A] focus:outline-none"
            />
          </div>

          <button
            onClick={onExportJson}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#DCD4C8] bg-white px-3 py-1.5 text-xs font-medium text-[#241D23] hover:bg-[#FAF8F5] whitespace-nowrap"
          >
            <FileJson className="h-3.5 w-3.5 text-[#E9642A]" />
            <span>Zapisz JSON</span>
          </button>

          <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#DCD4C8] bg-white px-3 py-1.5 text-xs font-medium text-[#241D23] hover:bg-[#FAF8F5] whitespace-nowrap">
            <FolderOpen className="h-3.5 w-3.5 text-[#3F7A4A]" />
            <span>Otwórz JSON</span>
            <input
              type="file"
              accept=".json,application/json"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) onImportJsonFile(file);
                e.currentTarget.value = '';
              }}
            />
          </label>

          <button
            onClick={onExportWord}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#DCD4C8] bg-white px-3 py-1.5 text-xs font-medium text-[#241D23] hover:bg-[#FAF8F5] whitespace-nowrap"
          >
            <FileText className="h-3.5 w-3.5 text-[#2E6F95]" />
            <span>MS Word (.docx)</span>
          </button>

          <button
            onClick={onPrintTree}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#241D23] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#3A3038] whitespace-nowrap"
          >
            <Printer className="h-3.5 w-3.5" />
            <span>Drukuj</span>
          </button>
        </div>
      </div>

      {/* Main Split Layout: Tree Canvas + Person Inspector */}
      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left/Center Canvas */}
        <div className="rounded-2xl border border-[#E5DFD6] bg-white lg:col-span-8">
          <div className="flex items-center justify-between border-b border-[#ECE6DD] px-5 py-3">
            <span className="text-xs font-medium text-[#5C535A]">
              {viewMode === 'pedigree'
                ? 'Kliknij dowolną kartę przodka, aby edytować biogram lub dodać krewnych'
                : 'Alfabetyczny i pokoleniowy rejestr rodu'}
            </span>
            {viewMode === 'pedigree' && (
              <div className="flex items-center gap-1.5">
                <button
                  onClick={() => setZoom((z) => Math.max(70, z - 10))}
                  aria-label="Pomniejsz drzewo"
                  className="rounded-md border border-[#E5DFD6] p-1 text-[#5C535A] hover:text-[#241D23]"
                >
                  <ZoomOut className="h-3.5 w-3.5" />
                </button>
                <span className="w-11 text-center text-xs font-medium text-[#241D23] tabular-nums">
                  {zoom}%
                </span>
                <button
                  onClick={() => setZoom((z) => Math.min(120, z + 10))}
                  aria-label="Powiększ drzewo"
                  className="rounded-md border border-[#E5DFD6] p-1 text-[#5C535A] hover:text-[#241D23]"
                >
                  <ZoomIn className="h-3.5 w-3.5" />
                </button>
              </div>
            )}
          </div>

          {viewMode === 'pedigree' ? (
            <div className="tree-canvas-scroll overflow-x-auto bg-[#FAF8F5] p-6">
              <div
                style={{ transform: `scale(${zoom / 100})`, transformOrigin: 'top left' }}
                className="min-w-[680px] space-y-8 transition-transform duration-150"
              >
                {generationsMap.length === 0 ? (
                  <div className="py-16 text-center text-sm text-[#5C535A]">
                    Brak osób pasujących do wyszukiwania „{searchQuery}”.
                  </div>
                ) : (
                  generationsMap.map(([gen, members]) => (
                    <div key={gen} className="space-y-3">
                      <div className="flex items-center gap-3">
                        <span className="text-xs font-semibold text-[#5C535A]">
                          {genLabel(gen)}
                        </span>
                        <div className="h-px flex-1 bg-[#E5DFD6]" />
                        <span className="text-xs text-[#5C535A] tabular-nums">
                          {members.length} os.
                        </span>
                      </div>

                      <div className="flex flex-wrap gap-4">
                        {members.map((person) => {
                          const isSelected = selectedPerson?.id === person.id;
                          const spouseNames = person.spouseIds
                            .map((sid) => project.people.find((p) => p.id === sid))
                            .filter(Boolean)
                            .map((sp) => sp!.firstName)
                            .join(', ');

                          return (
                            <button
                              key={person.id}
                              onClick={() => {
                                setSelectedPersonId(person.id);
                                setConfirmDeleteId(null);
                              }}
                              className={`group flex w-60 flex-col justify-between rounded-xl border p-3.5 text-left transition-all ${
                                isSelected
                                  ? 'border-[#E9642A] bg-white shadow-sm ring-1 ring-[#E9642A]'
                                  : 'border-[#E5DFD6] bg-white hover:border-[#C9BFAF]'
                              }`}
                            >
                              <div className="flex items-start gap-3">
                                {person.photoUrl ? (
                                  <img
                                    src={person.photoUrl}
                                    alt={`${person.firstName} ${person.lastName}`}
                                    referrerPolicy="no-referrer"
                                    className="h-11 w-11 rounded-lg object-cover shrink-0"
                                  />
                                ) : (
                                  <div
                                    className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-lg font-display text-sm font-semibold ${
                                      person.gender === 'F'
                                        ? 'bg-[#FCEEE7] text-[#B84A1B]'
                                        : 'bg-[#E9EFF4] text-[#285374]'
                                    }`}
                                  >
                                    {person.firstName[0]}
                                    {person.lastName[0]}
                                  </div>
                                )}
                                <div className="min-w-0 flex-1">
                                  <p className="truncate text-sm font-semibold text-[#241D23]">
                                    {person.firstName} {person.lastName}
                                  </p>
                                  {person.maidenName && (
                                    <p className="truncate text-xs text-[#5C535A]">
                                      z d. {person.maidenName}
                                    </p>
                                  )}
                                  <p className="mt-1 text-xs text-[#5C535A] tabular-nums">
                                    {person.birthDate ? person.birthDate.slice(0, 4) : '?'}
                                    {' – '}
                                    {person.isLiving
                                      ? 'żyje'
                                      : person.deathDate
                                        ? person.deathDate.slice(0, 4)
                                        : '?'}
                                  </p>
                                </div>
                              </div>

                              <div className="mt-3 flex items-center justify-between border-t border-[#F1ECE4] pt-2 text-[11px] text-[#5C535A]">
                                <span className="truncate">
                                  {person.birthPlace || 'Polska'}
                                </span>
                                {spouseNames && (
                                  <span className="inline-flex items-center gap-1 shrink-0 text-[#8D5A47]">
                                    <Heart className="h-2.5 w-2.5" />
                                    <span>{spouseNames}</span>
                                  </span>
                                )}
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-[#E5DFD6] bg-[#FAF8F5] text-xs font-medium text-[#5C535A]">
                  <tr>
                    <th className="px-4 py-3">Imię i nazwisko</th>
                    <th className="px-4 py-3">Pokolenie</th>
                    <th className="px-4 py-3">Urodzenie</th>
                    <th className="px-4 py-3">Miejsce</th>
                    <th className="px-4 py-3">Zawód</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F0EAE0]">
                  {generationsMap.flatMap(([, members]) => members).map((person) => (
                    <tr
                      key={person.id}
                      onClick={() => setSelectedPersonId(person.id)}
                      className={`cursor-pointer transition-colors hover:bg-[#FAF8F5] ${
                        selectedPerson?.id === person.id ? 'bg-[#FDF4EF]' : ''
                      }`}
                    >
                      <td className="px-4 py-3 font-medium text-[#241D23]">
                        {person.firstName} {person.lastName}
                        {person.maidenName ? ` (z d. ${person.maidenName})` : ''}
                      </td>
                      <td className="px-4 py-3 text-xs text-[#5C535A]">
                        {genLabel(person.generation)}
                      </td>
                      <td className="px-4 py-3 text-xs text-[#5C535A] tabular-nums">
                        {person.birthDate || '—'}
                      </td>
                      <td className="px-4 py-3 text-xs text-[#5C535A]">
                        {person.birthPlace || '—'}
                      </td>
                      <td className="px-4 py-3 text-xs text-[#5C535A]">
                        {person.occupation || '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Right Column: Person Profile Editor & Smart Matches */}
        <div className="space-y-6 lg:col-span-4">
          {selectedPerson && (
            <div className="rounded-2xl border border-[#E5DFD6] bg-white p-5">
              <div className="flex items-start justify-between gap-3 border-b border-[#ECE6DD] pb-4">
                <div>
                  <p className="text-xs font-medium text-[#E9642A]">
                    Profil osoby · {genLabel(selectedPerson.generation)}
                  </p>
                  <h3 className="mt-0.5 font-display text-xl font-semibold text-[#241D23]">
                    {selectedPerson.firstName} {selectedPerson.lastName}
                  </h3>
                </div>
                {project.people.length > 1 && (
                  confirmDeleteId === selectedPerson.id ? (
                    <div className="flex items-center gap-1.5">
                      <button
                        onClick={() => deletePerson(selectedPerson.id)}
                        className="rounded-md bg-[#B91C1C] px-2.5 py-1 text-xs font-medium text-white"
                      >
                        Usuń
                      </button>
                      <button
                        onClick={() => setConfirmDeleteId(null)}
                        className="rounded-md border border-[#DCD4C8] px-2 py-1 text-xs text-[#5C535A]"
                      >
                        Anuluj
                      </button>
                    </div>
                  ) : (
                    <button
                      onClick={() => setConfirmDeleteId(selectedPerson.id)}
                      aria-label="Usuń osobę"
                      className="rounded-lg border border-[#E5DFD6] p-1.5 text-[#5C535A] hover:border-[#B91C1C] hover:text-[#B91C1C]"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )
                )}
              </div>

              {/* Quick Add Relatives */}
              <div className="mt-4">
                <p className="mb-2 text-xs font-medium text-[#5C535A]">
                  Dodaj krewnego do wybranej osoby
                </p>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    onClick={() => addRelative('parent', 'M')}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5DFD6] bg-[#FAF8F5] px-2.5 py-2 text-xs font-medium text-[#241D23] hover:border-[#E9642A]"
                  >
                    <UserPlus className="h-3.5 w-3.5 text-[#E9642A]" />
                    <span>+ Ojciec</span>
                  </button>
                  <button
                    onClick={() => addRelative('parent', 'F')}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5DFD6] bg-[#FAF8F5] px-2.5 py-2 text-xs font-medium text-[#241D23] hover:border-[#E9642A]"
                  >
                    <UserPlus className="h-3.5 w-3.5 text-[#E9642A]" />
                    <span>+ Matka</span>
                  </button>
                  <button
                    onClick={() =>
                      addRelative('spouse', selectedPerson.gender === 'M' ? 'F' : 'M')
                    }
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5DFD6] bg-[#FAF8F5] px-2.5 py-2 text-xs font-medium text-[#241D23] hover:border-[#E9642A]"
                  >
                    <Users className="h-3.5 w-3.5 text-[#3F7A4A]" />
                    <span>+ Małżonek/a</span>
                  </button>
                  <button
                    onClick={() => addRelative('child', 'F')}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5DFD6] bg-[#FAF8F5] px-2.5 py-2 text-xs font-medium text-[#241D23] hover:border-[#E9642A]"
                  >
                    <Plus className="h-3.5 w-3.5 text-[#2E6F95]" />
                    <span>+ Dziecko</span>
                  </button>
                </div>
              </div>

              {/* Editable Form */}
              <div className="mt-5 space-y-3">
                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="mb-1 block text-xs font-medium text-[#5C535A]">Imię</label>
                    <input
                      type="text"
                      value={selectedPerson.firstName}
                      onChange={(e) => updatePersonField('firstName', e.target.value)}
                      className="w-full rounded-lg border border-[#DCD4C8] px-2.5 py-1.5 text-sm focus:border-[#E9642A] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-[#5C535A]">
                      Nazwisko
                    </label>
                    <input
                      type="text"
                      value={selectedPerson.lastName}
                      onChange={(e) => updatePersonField('lastName', e.target.value)}
                      className="w-full rounded-lg border border-[#DCD4C8] px-2.5 py-1.5 text-sm focus:border-[#E9642A] focus:outline-none"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="mb-1 block text-xs font-medium text-[#5C535A]">
                      Nazwisko panieńskie
                    </label>
                    <input
                      type="text"
                      value={selectedPerson.maidenName || ''}
                      onChange={(e) => updatePersonField('maidenName', e.target.value)}
                      placeholder="Opcjonalnie"
                      className="w-full rounded-lg border border-[#DCD4C8] px-2.5 py-1.5 text-sm focus:border-[#E9642A] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-[#5C535A]">Płeć</label>
                    <select
                      value={selectedPerson.gender}
                      onChange={(e) => updatePersonField('gender', e.target.value as Gender)}
                      className="w-full rounded-lg border border-[#DCD4C8] bg-white px-2.5 py-1.5 text-sm focus:border-[#E9642A] focus:outline-none"
                    >
                      <option value="F">Kobieta</option>
                      <option value="M">Mężczyzna</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="mb-1 block text-xs font-medium text-[#5C535A]">
                      Data urodzenia
                    </label>
                    <input
                      type="text"
                      value={selectedPerson.birthDate || ''}
                      onChange={(e) => updatePersonField('birthDate', e.target.value)}
                      placeholder="RRRR-MM-DD"
                      className="w-full rounded-lg border border-[#DCD4C8] px-2.5 py-1.5 text-sm font-mono-tabular focus:border-[#E9642A] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-[#5C535A]">
                      Miejsce urodzenia
                    </label>
                    <input
                      type="text"
                      value={selectedPerson.birthPlace || ''}
                      onChange={(e) => updatePersonField('birthPlace', e.target.value)}
                      placeholder="np. Kraków"
                      className="w-full rounded-lg border border-[#DCD4C8] px-2.5 py-1.5 text-sm focus:border-[#E9642A] focus:outline-none"
                    />
                  </div>
                </div>

                <div className="flex items-center gap-2 pt-1">
                  <input
                    id="isLivingToggle"
                    type="checkbox"
                    checked={selectedPerson.isLiving}
                    onChange={(e) => updatePersonField('isLiving', e.target.checked)}
                    className="h-4 w-4 accent-[#E9642A]"
                  />
                  <label htmlFor="isLivingToggle" className="text-xs font-medium text-[#241D23]">
                    Osoba żyjąca
                  </label>
                </div>

                {!selectedPerson.isLiving && (
                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label className="mb-1 block text-xs font-medium text-[#5C535A]">
                        Data zgonu
                      </label>
                      <input
                        type="text"
                        value={selectedPerson.deathDate || ''}
                        onChange={(e) => updatePersonField('deathDate', e.target.value)}
                        placeholder="RRRR-MM-DD"
                        className="w-full rounded-lg border border-[#DCD4C8] px-2.5 py-1.5 text-sm font-mono-tabular focus:border-[#E9642A] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-medium text-[#5C535A]">
                        Miejsce zgonu
                      </label>
                      <input
                        type="text"
                        value={selectedPerson.deathPlace || ''}
                        onChange={(e) => updatePersonField('deathPlace', e.target.value)}
                        className="w-full rounded-lg border border-[#DCD4C8] px-2.5 py-1.5 text-sm focus:border-[#E9642A] focus:outline-none"
                      />
                    </div>
                  </div>
                )}

                <div>
                  <label className="mb-1 block text-xs font-medium text-[#5C535A]">
                    Zawód / Wykształcenie
                  </label>
                  <input
                    type="text"
                    value={selectedPerson.occupation || ''}
                    onChange={(e) => updatePersonField('occupation', e.target.value)}
                    className="w-full rounded-lg border border-[#DCD4C8] px-2.5 py-1.5 text-sm focus:border-[#E9642A] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-[#5C535A]">
                    Biografia i historia rodzinna
                  </label>
                  <textarea
                    rows={3}
                    value={selectedPerson.biography || ''}
                    onChange={(e) => updatePersonField('biography', e.target.value)}
                    className="w-full rounded-lg border border-[#DCD4C8] px-2.5 py-1.5 text-sm focus:border-[#E9642A] focus:outline-none"
                  />
                </div>

                {/* Sources */}
                <div className="border-t border-[#ECE6DD] pt-3">
                  <p className="mb-1.5 text-xs font-medium text-[#5C535A]">
                    Źródła i cytowane akty ({selectedPerson.sources?.length || 0})
                  </p>
                  {selectedPerson.sources && selectedPerson.sources.length > 0 && (
                    <ul className="mb-2 space-y-1 text-xs text-[#241D23]">
                      {selectedPerson.sources.map((src, idx) => (
                        <li key={idx} className="rounded-md bg-[#FAF8F5] px-2.5 py-1.5">
                          {src}
                        </li>
                      ))}
                    </ul>
                  )}
                  <form onSubmit={handleAddSource} className="flex gap-1.5">
                    <input
                      type="text"
                      value={newSourceText}
                      onChange={(e) => setNewSourceText(e.target.value)}
                      placeholder="Dodaj sygnaturę aktu..."
                      className="flex-1 rounded-lg border border-[#DCD4C8] px-2.5 py-1 text-xs focus:border-[#E9642A] focus:outline-none"
                    />
                    <button
                      type="submit"
                      className="rounded-lg bg-[#241D23] px-3 py-1 text-xs font-medium text-white"
                    >
                      Dodaj
                    </button>
                  </form>
                </div>
              </div>
            </div>
          )}

          {/* Smart Matches Card */}
          {selectedPerson && (
            <div className="rounded-2xl border border-[#E5DFD6] bg-white p-5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Sparkles className="h-4 w-4 text-[#E9642A]" />
                  <h4 className="font-display text-base font-semibold text-[#241D23]">
                    Smart Matches i Record Matches
                  </h4>
                </div>
                <span className="text-xs font-medium text-[#3F7A4A] tabular-nums">
                  {smartMatchesForSelected.length} dopasowań
                </span>
              </div>
              <div className="mt-3 space-y-2.5">
                {smartMatchesForSelected.length === 0 ? (
                  <p className="text-xs text-[#5C535A]">
                    Brak automatycznych podpowiedzi dla tej osoby. Użyj wyszukiwarki Archiwum.
                  </p>
                ) : (
                  smartMatchesForSelected.map((rec) => {
                    const alreadyAttached = project.attachedRecords.some(
                      (a) => a.personId === selectedPerson.id && a.title === rec.title
                    );
                    return (
                      <div
                        key={rec.id}
                        className="rounded-xl border border-[#ECE6DD] bg-[#FAF8F5] p-3"
                      >
                        <p className="text-xs font-semibold text-[#241D23]">{rec.title}</p>
                        <p className="mt-1 text-[11px] text-[#5C535A]">
                          {rec.year} · {rec.location} · Zgodność {rec.confidence}%
                        </p>
                        <button
                          disabled={alreadyAttached}
                          onClick={() => onAttachRecord(rec, selectedPerson.id)}
                          className={`mt-2 inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium ${
                            alreadyAttached
                              ? 'bg-[#E5EFE7] text-[#3F7A4A]'
                              : 'bg-[#E9642A] text-white hover:bg-[#D3541D]'
                          }`}
                        >
                          {alreadyAttached ? (
                            <>
                              <Check className="h-3 w-3" />
                              <span>Załączono do profilu</span>
                            </>
                          ) : (
                            <span>Potwierdź i załącz akt</span>
                          )}
                        </button>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
