import React, { useMemo, useRef, useState } from 'react';
import {
  Camera,
  Check,
  FileJson,
  FileText,
  FolderOpen,
  Maximize2,
  Plus,
  Printer,
  RefreshCw,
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
import { computeTreeLayout } from '../utils/treeLayout';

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
type GenerationScope = '3' | 'all';

function genLabel(gen: number): string {
  if (gen <= -2) return 'Pradziadkowie';
  if (gen === -1) return 'Dziadkowie';
  if (gen === 0) return 'Rodzice';
  if (gen === 1) return 'Pokolenie główne';
  return `Dzieci (+${gen})`;
}

const SilhouetteAvatar: React.FC<{ gender: Gender }> = ({ gender }) => (
  <svg viewBox="0 0 48 48" className="h-full w-full" aria-hidden="true">
    <circle cx="24" cy="24" r="24" fill="#E6E8EB" />
    {gender === 'F' ? (
      <g fill="#FFFFFF">
        <path d="M24 10c-5.2 0-9 3.8-9 9.2 0 2.6.8 5.2 1.8 6.8.3.5.7.9 1.2 1.2v1.2c-4.9 1.4-8.8 5.1-9.6 10.6h31.2c-.8-5.5-4.7-9.2-9.6-10.6v-1.2c.5-.3.9-.7 1.2-1.2 1-1.6 1.8-4.2 1.8-6.8 0-5.4-3.8-9.2-9-9.2z" />
      </g>
    ) : (
      <g fill="#FFFFFF">
        <circle cx="24" cy="18" r="7.5" />
        <path d="M10.5 39c1.1-5.6 6.1-9.5 13.5-9.5s12.4 3.9 13.5 9.5H10.5z" />
      </g>
    )}
  </svg>
);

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
  const [genScope, setGenScope] = useState<GenerationScope>('all');
  const [zoom, setZoom] = useState<number>(95);
  const [searchQuery, setSearchQuery] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [newSourceText, setNewSourceText] = useState('');
  const [panOffset, setPanOffset] = useState({ x: 0, y: 0 });
  const dragRef = useRef<{ active: boolean; startX: number; startY: number; origX: number; origY: number }>({
    active: false,
    startX: 0,
    startY: 0,
    origX: 0,
    origY: 0,
  });

  const selectedPerson = useMemo(
    () => project.people.find((p) => p.id === selectedPersonId) || project.people[0],
    [project.people, selectedPersonId]
  );

  // Filter visible people by Pokolenia selector or search query
  const visiblePeople = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    let base = project.people;

    if (genScope === '3' && selectedPerson) {
      const targetGen = selectedPerson.generation;
      const minGen = targetGen - 2;
      const maxGen = targetGen;
      const inRange = base.filter((p) => p.generation >= minGen && p.generation <= maxGen);
      if (inRange.length >= 2) {
        base = inRange;
      }
    }

    if (!q) return base;
    return base.filter((p) =>
      `${p.firstName} ${p.lastName} ${p.maidenName || ''} ${p.birthPlace || ''}`
        .toLowerCase()
        .includes(q)
    );
  }, [project.people, genScope, selectedPerson, searchQuery]);

  const layout = useMemo(
    () => computeTreeLayout(project.people, visiblePeople),
    [project.people, visiblePeople]
  );

  const smartMatchCountByPerson = useMemo(() => {
    const counts = new Map<string, number>();
    for (const p of project.people) {
      const targetLast = (p.maidenName || p.lastName).toLowerCase();
      const matches = ARCHIVE_CATALOG.filter(
        (rec) =>
          rec.surname.toLowerCase().includes(targetLast) ||
          rec.givenName.toLowerCase() === p.firstName.toLowerCase()
      );
      counts.set(p.id, matches.length);
    }
    return counts;
  }, [project.people]);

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

  const handlePersonPhotoUpload = (personId: string, file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        onSelectProject({
          ...project,
          updatedAt: new Date().toISOString(),
          people: project.people.map((p) =>
            p.id === personId ? { ...p, photoUrl: reader.result as string } : p
          ),
        });
      }
    };
    reader.readAsDataURL(file);
  };

  const addRelative = (
    targetPerson: Person,
    relation: 'parent' | 'spouse' | 'child',
    gender: Gender
  ) => {
    const newId = `p_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    let nextPeople = [...project.people];

    if (relation === 'parent') {
      const newParent: Person = {
        id: newId,
        firstName: gender === 'M' ? 'Nowy Ojciec' : 'Nowa Matka',
        lastName: targetPerson.lastName,
        gender,
        birthPlace: targetPerson.birthPlace || 'Polska',
        isLiving: false,
        generation: targetPerson.generation - 1,
        parentIds: [],
        spouseIds: [],
        sources: [],
      };
      nextPeople = nextPeople.map((p) =>
        p.id === targetPerson.id
          ? { ...p, parentIds: [...p.parentIds.slice(0, 1), newId] }
          : p
      );
      nextPeople.push(newParent);
    } else if (relation === 'spouse') {
      const newSpouse: Person = {
        id: newId,
        firstName: gender === 'M' ? 'Nowy Małżonek' : 'Nowa Małżonka',
        lastName: targetPerson.lastName,
        gender,
        birthPlace: targetPerson.birthPlace || 'Polska',
        isLiving: targetPerson.isLiving,
        generation: targetPerson.generation,
        parentIds: [],
        spouseIds: [targetPerson.id],
        sources: [],
      };
      nextPeople = nextPeople.map((p) =>
        p.id === targetPerson.id ? { ...p, spouseIds: [...p.spouseIds, newId] } : p
      );
      nextPeople.push(newSpouse);
    } else {
      const secondParentId = targetPerson.spouseIds[0];
      const parentIds = secondParentId ? [targetPerson.id, secondParentId] : [targetPerson.id];
      const newChild: Person = {
        id: newId,
        firstName: gender === 'M' ? 'Nowy Syn' : 'Nowa Córka',
        lastName: targetPerson.lastName,
        gender,
        birthPlace: targetPerson.birthPlace || 'Polska',
        isLiving: true,
        generation: targetPerson.generation + 1,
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

  const handleMouseDownCanvas = (e: React.MouseEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest('button, label, input')) return;
    dragRef.current = {
      active: true,
      startX: e.clientX,
      startY: e.clientY,
      origX: panOffset.x,
      origY: panOffset.y,
    };
  };

  const handleMouseMoveCanvas = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!dragRef.current.active) return;
    setPanOffset({
      x: dragRef.current.origX + (e.clientX - dragRef.current.startX),
      y: dragRef.current.origY + (e.clientY - dragRef.current.startY),
    });
  };

  const handleMouseUpCanvas = () => {
    dragRef.current.active = false;
  };

  return (
    <div className="mx-auto max-w-[1440px] px-4 py-5 sm:px-6 lg:px-8">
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
              {project.people.length} osób ·{' '}
              {new Set(project.people.map((p) => p.generation)).size} pokoleń ·{' '}
              {project.attachedRecords.length} aktów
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
              Widok Drzewa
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

        {/* Search + Export Buttons */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-[#5C535A]" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Szukaj w drzewie..."
              className="w-44 rounded-lg border border-[#DCD4C8] bg-[#FAF8F5] py-1.5 pl-8 pr-3 text-xs text-[#241D23] focus:border-[#E9642A] focus:outline-none"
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

      {/* Main Split: Visual MyHeritage Canvas + Right Profile Panel */}
      <div className="mt-5 grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Visual MyHeritage Tree Canvas */}
        <div className="overflow-hidden rounded-2xl border border-[#E5DFD6] bg-white lg:col-span-8">
          {/* Canvas Sub-header matching MyHeritage top-right Pokolenia bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#ECE6DD] bg-[#FAFAFA] px-5 py-2.5">
            <div className="flex items-center gap-4 text-xs text-[#5C535A]">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-sm border-2 border-[#2BB3D6] bg-white" />
                <span>Mężczyzna</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-sm border-2 border-[#F28B8C] bg-white" />
                <span>Kobieta</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="inline-flex h-3.5 w-3.5 items-center justify-center rounded-full bg-[#35B85B] text-[9px] text-white">
                  ↻
                </span>
                <span>Smart Match</span>
              </span>
            </div>

            {viewMode === 'pedigree' && (
              <div className="flex items-center gap-3">
                <div className="flex items-center gap-1.5 text-xs text-[#5C535A]">
                  <span>Pokolenia:</span>
                  <select
                    value={genScope}
                    onChange={(e) => setGenScope(e.target.value as GenerationScope)}
                    aria-label="Liczba wyświetlanych pokoleń"
                    className="rounded-md border border-[#DCD4C8] bg-white px-2 py-1 text-xs font-medium text-[#241D23] focus:border-[#E9642A] focus:outline-none"
                  >
                    <option value="all">Wszystkie (5+)</option>
                    <option value="3">3 pokolenia</option>
                  </select>
                </div>

                <div className="flex items-center gap-1">
                  <button
                    onClick={() => setZoom((z) => Math.max(60, z - 10))}
                    aria-label="Pomniejsz"
                    className="rounded-md border border-[#DCD4C8] bg-white p-1 text-[#5C535A] hover:text-[#241D23]"
                  >
                    <ZoomOut className="h-3.5 w-3.5" />
                  </button>
                  <span className="w-10 text-center text-xs font-medium text-[#241D23] tabular-nums">
                    {zoom}%
                  </span>
                  <button
                    onClick={() => setZoom((z) => Math.min(130, z + 10))}
                    aria-label="Powiększ"
                    className="rounded-md border border-[#DCD4C8] bg-white p-1 text-[#5C535A] hover:text-[#241D23]"
                  >
                    <ZoomIn className="h-3.5 w-3.5" />
                  </button>
                  <button
                    onClick={() => {
                      setZoom(95);
                      setPanOffset({ x: 0, y: 0 });
                    }}
                    title="Wyśrodkuj widok"
                    className="rounded-md border border-[#DCD4C8] bg-white p-1 text-[#5C535A] hover:text-[#241D23]"
                  >
                    <Maximize2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            )}
          </div>

          {viewMode === 'pedigree' ? (
            <div
              onMouseDown={handleMouseDownCanvas}
              onMouseMove={handleMouseMoveCanvas}
              onMouseUp={handleMouseUpCanvas}
              onMouseLeave={handleMouseUpCanvas}
              className="tree-canvas-scroll relative h-[620px] cursor-grab overflow-auto bg-[#F3F4F6] active:cursor-grabbing"
            >
              {layout.cards.length === 0 ? (
                <div className="flex h-full items-center justify-center text-sm text-[#5C535A]">
                  Brak osób pasujących do wyszukiwania „{searchQuery}”.
                </div>
              ) : (
                <div
                  style={{
                    width: layout.canvasWidth,
                    height: layout.canvasHeight,
                    transform: `translate(${panOffset.x}px, ${panOffset.y}px) scale(${zoom / 100})`,
                    transformOrigin: 'top left',
                  }}
                  className="relative transition-transform duration-75"
                >
                  {/* SVG Connector Lines Layer */}
                  <svg
                    width={layout.canvasWidth}
                    height={layout.canvasHeight}
                    className="pointer-events-none absolute inset-0"
                  >
                    {/* Spouse Horizontal Bars */}
                    {layout.spouseEdges.map((edge) => (
                      <line
                        key={edge.id}
                        x1={edge.x1}
                        y1={edge.y1}
                        x2={edge.x2}
                        y2={edge.y2}
                        stroke="#B8BEC5"
                        strokeWidth={1.6}
                      />
                    ))}

                    {/* Parent-to-Child Curved MyHeritage Connectors */}
                    {layout.parentChildEdges.map((edge) => (
                      <path
                        key={edge.id}
                        d={edge.path}
                        fill="none"
                        stroke="#B8BEC5"
                        strokeWidth={1.6}
                        strokeLinecap="round"
                      />
                    ))}
                  </svg>

                  {/* MyHeritage Person Node Cards */}
                  {layout.cards.map(({ person, x, y, width, height }) => {
                    const isSelected = selectedPerson?.id === person.id;
                    const isMale = person.gender === 'M';
                    const matchesCount = smartMatchCountByPerson.get(person.id) || 0;
                    const birthYear = person.birthDate ? person.birthDate.slice(0, 4) : '';
                    const deathYear =
                      !person.isLiving && person.deathDate ? person.deathDate.slice(0, 4) : '';
                    const yearsLabel =
                      birthYear && deathYear
                        ? `${birthYear} – ${deathYear}`
                        : birthYear || (person.isLiving ? '' : '?');

                    return (
                      <div
                        key={person.id}
                        style={{ left: x, top: y, width, height }}
                        className="group absolute"
                      >
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedPersonId(person.id);
                            setConfirmDeleteId(null);
                          }}
                          className={`relative flex h-full w-full items-center gap-2.5 rounded-[10px] bg-white px-2.5 py-2 text-left transition-shadow ${
                            isMale ? 'border-[#2BB3D6]' : 'border-[#F28B8C]'
                          } ${
                            isSelected
                              ? 'border-[2.5px] shadow-[0_6px_18px_rgba(36,29,35,0.14)] ring-2 ring-black/5'
                              : 'border-[1.8px] shadow-[0_1px_4px_rgba(0,0,0,0.05)] hover:shadow-md'
                          }`}
                        >
                          {/* Smart Match Green Circular Icon at Top-Right */}
                          {matchesCount > 0 && (
                            <span
                              title={`${matchesCount} Smart Matches`}
                              className="absolute right-1.5 top-1.5 flex h-4 w-4 items-center justify-center rounded-full bg-[#35B85B] text-white"
                            >
                              <RefreshCw className="h-2.5 w-2.5" />
                            </span>
                          )}

                          {/* Circular Avatar + Small Camera Upload Icon */}
                          <div className="relative h-12 w-12 shrink-0">
                            <div className="h-12 w-12 overflow-hidden rounded-full border border-[#E2E5E9] bg-[#ECEEEF]">
                              {person.photoUrl ? (
                                <img
                                  src={person.photoUrl}
                                  alt={`${person.firstName} ${person.lastName}`}
                                  referrerPolicy="no-referrer"
                                  className="h-full w-full object-cover"
                                />
                              ) : (
                                <SilhouetteAvatar gender={person.gender} />
                              )}
                            </div>

                            <label
                              title="Dodaj lub zmień zdjęcie"
                              onClick={(e) => e.stopPropagation()}
                              className="absolute -bottom-0.5 -right-0.5 flex h-5 w-5 cursor-pointer items-center justify-center rounded-full border border-[#D4D8DD] bg-white text-[#5C636B] shadow-sm hover:border-[#E9642A] hover:text-[#E9642A]"
                            >
                              <Camera className="h-2.5 w-2.5" />
                              <input
                                type="file"
                                accept="image/*"
                                className="hidden"
                                onChange={(e) => {
                                  const file = e.target.files?.[0];
                                  if (file) handlePersonPhotoUpload(person.id, file);
                                  e.currentTarget.value = '';
                                }}
                              />
                            </label>
                          </div>

                          {/* Person Name, Maiden Name & Year */}
                          <div className="min-w-0 flex-1 pr-3">
                            <p className="truncate text-[13px] font-semibold leading-tight text-[#24272B]">
                              {person.firstName} {person.lastName}
                            </p>
                            {person.maidenName && (
                              <p className="mt-0.5 truncate text-[11px] leading-tight text-[#525860]">
                                (z d. {person.maidenName})
                              </p>
                            )}
                            {yearsLabel && (
                              <p className="mt-0.5 text-[11.5px] font-medium text-[#5A6068] tabular-nums">
                                {yearsLabel}
                              </p>
                            )}
                          </div>
                        </button>

                        {/* Quick Hover Add Handles on Card */}
                        {isSelected && (
                          <div className="mt-1 flex justify-center gap-1">
                            {person.parentIds.length < 2 && (
                              <button
                                onClick={() =>
                                  addRelative(
                                    person,
                                    'parent',
                                    person.parentIds.length === 0 ? 'M' : 'F'
                                  )
                                }
                                className="rounded bg-[#241D23] px-2 py-0.5 text-[10px] font-medium text-white shadow-sm hover:bg-[#E9642A]"
                              >
                                + Rodzic
                              </button>
                            )}
                            <button
                              onClick={() =>
                                addRelative(person, 'spouse', person.gender === 'M' ? 'F' : 'M')
                              }
                              className="rounded bg-[#241D23] px-2 py-0.5 text-[10px] font-medium text-white shadow-sm hover:bg-[#E9642A]"
                            >
                              + Małżonek
                            </button>
                            <button
                              onClick={() => addRelative(person, 'child', 'F')}
                              className="rounded bg-[#241D23] px-2 py-0.5 text-[10px] font-medium text-white shadow-sm hover:bg-[#E9642A]"
                            >
                              + Dziecko
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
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
                  {visiblePeople.map((person) => (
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
                {project.people.length > 1 &&
                  (confirmDeleteId === selectedPerson.id ? (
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
                  ))}
              </div>

              {/* Quick Add Relatives */}
              <div className="mt-4">
                <p className="mb-2 text-xs font-medium text-[#5C535A]">
                  Dodaj krewnego do wybranej osoby
                </p>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    onClick={() => addRelative(selectedPerson, 'parent', 'M')}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5DFD6] bg-[#FAF8F5] px-2.5 py-2 text-xs font-medium text-[#241D23] hover:border-[#E9642A]"
                  >
                    <UserPlus className="h-3.5 w-3.5 text-[#2BB3D6]" />
                    <span>+ Ojciec</span>
                  </button>
                  <button
                    onClick={() => addRelative(selectedPerson, 'parent', 'F')}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5DFD6] bg-[#FAF8F5] px-2.5 py-2 text-xs font-medium text-[#241D23] hover:border-[#E9642A]"
                  >
                    <UserPlus className="h-3.5 w-3.5 text-[#F28B8C]" />
                    <span>+ Matka</span>
                  </button>
                  <button
                    onClick={() =>
                      addRelative(
                        selectedPerson,
                        'spouse',
                        selectedPerson.gender === 'M' ? 'F' : 'M'
                      )
                    }
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5DFD6] bg-[#FAF8F5] px-2.5 py-2 text-xs font-medium text-[#241D23] hover:border-[#E9642A]"
                  >
                    <Users className="h-3.5 w-3.5 text-[#3F7A4A]" />
                    <span>+ Małżonek/a</span>
                  </button>
                  <button
                    onClick={() => addRelative(selectedPerson, 'child', 'F')}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5DFD6] bg-[#FAF8F5] px-2.5 py-2 text-xs font-medium text-[#241D23] hover:border-[#E9642A]"
                  >
                    <Plus className="h-3.5 w-3.5 text-[#E9642A]" />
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
                  <Sparkles className="h-4 w-4 text-[#35B85B]" />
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
