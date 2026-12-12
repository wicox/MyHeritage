import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  Camera,
  Dna,
  FileJson,
  FileText,
  GitBranch,
  Image as ImageIcon,
  Printer,
  RefreshCw,
  Search,
  TreePine,
  Upload,
} from 'lucide-react';
import { HERITAGE_IMAGES } from '../data/assets';
import { AppSection, FamilyProjectData } from '../types/genealogy';
import { computeTreeLayout } from '../utils/treeLayout';

interface LandingHomeProps {
  project: FamilyProjectData;
  onNavigate: (section: AppSection) => void;
  onQuickCreatePerson: (payload: {
    selfFirst: string;
    selfLast: string;
    selfBirth: string;
    fatherFirst: string;
    fatherLast: string;
    motherFirst: string;
    motherMaiden: string;
  }) => void;
  onExportJson: () => void;
  onImportJsonFile: (file: File) => void;
  onExportWord: () => void;
  onPrintChronicle: () => void;
}

export const LandingHome: React.FC<LandingHomeProps> = ({
  project,
  onNavigate,
  onQuickCreatePerson,
  onExportJson,
  onImportJsonFile,
  onExportWord,
  onPrintChronicle,
}) => {
  const previewLayout = useMemo(() => {
    const threeGenPeople = project.people.filter(
      (p) => p.generation >= -1 && p.generation <= 1
    );
    const list = threeGenPeople.length >= 3 ? threeGenPeople : project.people;
    return computeTreeLayout(project.people, list);
  }, [project.people]);

  const [selfFirst, setSelfFirst] = useState('Marek');
  const [selfLast, setSelfLast] = useState('Zieliński');
  const [selfBirth, setSelfBirth] = useState('1988-06-14');
  const [fatherFirst, setFatherFirst] = useState('Andrzej');
  const [fatherLast, setFatherLast] = useState('Zieliński');
  const [motherFirst, setMotherFirst] = useState('Ewa');
  const [motherMaiden, setMotherMaiden] = useState('Wiśniewska');
  const [formError, setFormError] = useState<string | null>(null);

  const handleSubmitQuickTree = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selfFirst.trim() || !selfLast.trim()) {
      setFormError('Podaj swoje imię i nazwisko, aby utworzyć wpis w drzewie.');
      return;
    }
    setFormError(null);
    onQuickCreatePerson({
      selfFirst: selfFirst.trim(),
      selfLast: selfLast.trim(),
      selfBirth: selfBirth.trim(),
      fatherFirst: fatherFirst.trim() || 'Ojciec',
      fatherLast: fatherLast.trim() || selfLast.trim(),
      motherFirst: motherFirst.trim() || 'Matka',
      motherMaiden: motherMaiden.trim() || selfLast.trim(),
    });
  };

  return (
    <div className="space-y-16 pb-20">
      {/* Hero Section */}
      <section className="mx-auto max-w-[1280px] px-4 pt-8 sm:px-6 lg:px-8 lg:pt-12">
        <div className="grid grid-cols-1 items-stretch gap-8 lg:grid-cols-12">
          {/* Left Hero Column */}
          <div className="flex flex-col justify-between rounded-2xl border border-[#E5DFD6] bg-white p-6 sm:p-8 lg:col-span-6">
            <div>
              <p className="text-xs font-medium text-[#E9642A]">
                Polska platforma genealogiczna · Edycja GitHub
              </p>
              <h1 className="mt-3 text-balance font-display text-4xl font-semibold leading-[1.12] tracking-tight text-[#241D23] sm:text-5xl">
                Odkryj historię swojej rodziny
              </h1>
              <p className="mt-4 max-w-xl text-base leading-relaxed text-[#5C535A]">
                Stwórz interaktywne drzewo genealogiczne, przeszukuj polskie księgi metrykalne,
                odkryj swoje pochodzenie DNA i eksportuj gotową kronikę do MS Word, JSON lub druku.
              </p>

              {/* Quick Tree Creator Form (MyHeritage.pl Signature Pattern) */}
              <form
                onSubmit={handleSubmitQuickTree}
                className="mt-6 rounded-xl border border-[#E5DFD6] bg-[#FAF8F5] p-5"
              >
                <div className="mb-3 flex items-center justify-between gap-2">
                  <h2 className="font-display text-lg font-semibold text-[#241D23]">
                    Rozpocznij lub rozbuduj drzewo
                  </h2>
                  <span className="text-xs text-[#5C535A] tabular-nums">
                    Aktualnie: {project.people.length} osób
                  </span>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-medium text-[#5C535A]">
                      Twoje imię
                    </label>
                    <input
                      type="text"
                      value={selfFirst}
                      onChange={(e) => setSelfFirst(e.target.value)}
                      className="w-full rounded-lg border border-[#DCD4C8] bg-white px-3 py-2 text-sm text-[#241D23] focus:border-[#E9642A] focus:outline-none"
                      placeholder="np. Anna"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-[#5C535A]">
                      Twoje nazwisko
                    </label>
                    <input
                      type="text"
                      value={selfLast}
                      onChange={(e) => setSelfLast(e.target.value)}
                      className="w-full rounded-lg border border-[#DCD4C8] bg-white px-3 py-2 text-sm text-[#241D23] focus:border-[#E9642A] focus:outline-none"
                      placeholder="np. Kowalska"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-[#5C535A]">
                      Imię ojca
                    </label>
                    <input
                      type="text"
                      value={fatherFirst}
                      onChange={(e) => setFatherFirst(e.target.value)}
                      className="w-full rounded-lg border border-[#DCD4C8] bg-white px-3 py-2 text-sm text-[#241D23] focus:border-[#E9642A] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-[#5C535A]">
                      Imię i nazwisko panieńskie matki
                    </label>
                    <div className="grid grid-cols-2 gap-2">
                      <input
                        type="text"
                        value={motherFirst}
                        onChange={(e) => setMotherFirst(e.target.value)}
                        className="w-full rounded-lg border border-[#DCD4C8] bg-white px-3 py-2 text-sm text-[#241D23] focus:border-[#E9642A] focus:outline-none"
                        placeholder="Imię"
                      />
                      <input
                        type="text"
                        value={motherMaiden}
                        onChange={(e) => setMotherMaiden(e.target.value)}
                        className="w-full rounded-lg border border-[#DCD4C8] bg-white px-3 py-2 text-sm text-[#241D23] focus:border-[#E9642A] focus:outline-none"
                        placeholder="Panieńskie"
                      />
                    </div>
                  </div>
                </div>

                {formError && (
                  <p className="mt-2 text-xs font-medium text-[#B91C1C]">{formError}</p>
                )}

                <div className="mt-4 flex flex-wrap items-center gap-3">
                  <button
                    type="submit"
                    className="inline-flex items-center gap-2 rounded-lg bg-[#E9642A] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#D3541D] whitespace-nowrap shrink-0"
                  >
                    <span>Dodaj gałąź do drzewa</span>
                    <ArrowRight className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onNavigate('tree')}
                    className="inline-flex items-center gap-2 rounded-lg border border-[#DCD4C8] bg-white px-4 py-2.5 text-sm font-medium text-[#241D23] transition-colors hover:bg-[#F3EFE9] whitespace-nowrap shrink-0"
                  >
                    <TreePine className="h-4 w-4 text-[#3F7A4A]" />
                    <span>Otwórz drzewo rodu</span>
                  </button>
                </div>
              </form>
            </div>

            <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-[#ECE6DD] pt-4 text-xs text-[#5C535A]">
              <span>Aktywne drzewo: {project.treeName}</span>
              <label className="inline-flex cursor-pointer items-center gap-1.5 font-medium text-[#241D23] hover:text-[#E9642A]">
                <Upload className="h-3.5 w-3.5" />
                <span>Wczytaj plik JSON z dysku</span>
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
            </div>
          </div>

          {/* Right Hero Photography */}
          <div className="relative min-h-[340px] overflow-hidden rounded-2xl border border-[#E5DFD6] bg-[#241D23] lg:col-span-6">
            <img
              src={HERITAGE_IMAGES.heroFamily}
              alt="Wielopokoleniowa polska rodzina przeglądająca pamiątkowy album genealogiczny"
              referrerPolicy="no-referrer"
              className="h-full w-full object-cover lg:h-full"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#1B151A]/85 via-[#1B151A]/25 to-transparent" />
            <div className="absolute bottom-0 left-0 right-0 p-6 sm:p-8">
              <p className="text-xs font-medium text-[#F6B495]">
                Kronika wielopokoleniowa · Warszawa · Kraków · Poznań · Lwów
              </p>
              <p className="mt-1.5 max-w-md font-display text-xl font-medium text-white">
                Zachowaj rodzinne wspomnienia, zdjęcia i dokumenty w jednym bezpiecznym miejscu.
              </p>
            </div>
          </div>
        </div>

        {/* Full-width 4-Column Heritage KPI Strip */}
        <div className="mt-8 grid grid-cols-2 divide-y divide-[#E5DFD6] rounded-2xl border border-[#E5DFD6] bg-white sm:grid-cols-4 sm:divide-x sm:divide-y-0">
          <div className="p-5">
            <p className="font-display text-2xl font-semibold text-[#241D23] tabular-nums">
              19,8 mld
            </p>
            <p className="mt-1 text-xs text-[#5C535A]">
              Rekordów historycznych i ksiąg metrykalnych
            </p>
          </div>
          <div className="p-5">
            <p className="font-display text-2xl font-semibold text-[#241D23] tabular-nums">
              52 mln
            </p>
            <p className="mt-1 text-xs text-[#5C535A]">
              Drzew genealogicznych na świecie
            </p>
          </div>
          <div className="p-5">
            <p className="font-display text-2xl font-semibold text-[#241D23] tabular-nums">
              42 regiony
            </p>
            <p className="mt-1 text-xs text-[#5C535A]">
              Analizy pochodzenia etnicznego DNA
            </p>
          </div>
          <div className="p-5">
            <p className="font-display text-2xl font-semibold text-[#3F7A4A] tabular-nums">
              100% CI/CD
            </p>
            <p className="mt-1 text-xs text-[#5C535A]">
              Automatyczna kompilacja GitHub deploy.yml
            </p>
          </div>
        </div>
      </section>

      {/* Interactive Live MyHeritage Tree Preview */}
      <section className="mx-auto max-w-[1280px] px-4 sm:px-6 lg:px-8">
        <div className="overflow-hidden rounded-2xl border border-[#E5DFD6] bg-white">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#ECE6DD] px-6 py-4">
            <div>
              <p className="text-xs font-medium text-[#E9642A]">
                Podgląd na żywo · {project.treeName}
              </p>
              <h2 className="mt-0.5 font-display text-2xl font-semibold text-[#241D23]">
                Widok drzewa genealogicznego (Pokolenia: 3+)
              </h2>
            </div>
            <button
              onClick={() => onNavigate('tree')}
              className="inline-flex items-center gap-2 rounded-lg bg-[#E9642A] px-4 py-2 text-xs font-semibold text-white hover:bg-[#D3541D] whitespace-nowrap"
            >
              <TreePine className="h-4 w-4" />
              <span>Otwórz pełny edytor drzewa</span>
            </button>
          </div>

          <div className="tree-canvas-scroll overflow-x-auto bg-[#F3F4F6] p-4 sm:p-6">
            <div
              style={{
                width: previewLayout.canvasWidth,
                height: previewLayout.canvasHeight,
              }}
              className="relative mx-auto"
            >
              <svg
                width={previewLayout.canvasWidth}
                height={previewLayout.canvasHeight}
                className="pointer-events-none absolute inset-0"
              >
                {previewLayout.spouseEdges.map((edge) => (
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
                {previewLayout.parentChildEdges.map((edge) => (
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

              {previewLayout.cards.map(({ person, x, y, width, height }) => {
                const isMale = person.gender === 'M';
                const birthYear = person.birthDate ? person.birthDate.slice(0, 4) : '';
                const deathYear =
                  !person.isLiving && person.deathDate ? person.deathDate.slice(0, 4) : '';
                const years =
                  birthYear && deathYear
                    ? `${birthYear} – ${deathYear}`
                    : birthYear || '';

                return (
                  <button
                    key={person.id}
                    type="button"
                    onClick={() => onNavigate('tree')}
                    style={{ left: x, top: y, width, height }}
                    className={`absolute flex items-center gap-2.5 rounded-[10px] border-[1.8px] bg-white px-2.5 py-2 text-left shadow-[0_1px_4px_rgba(0,0,0,0.05)] transition-shadow hover:shadow-md ${
                      isMale ? 'border-[#2BB3D6]' : 'border-[#F28B8C]'
                    }`}
                  >
                    <span className="absolute right-1.5 top-1.5 flex h-4 w-4 items-center justify-center rounded-full bg-[#35B85B] text-white">
                      <RefreshCw className="h-2.5 w-2.5" />
                    </span>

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
                          <svg viewBox="0 0 48 48" className="h-full w-full" aria-hidden="true">
                            <circle cx="24" cy="24" r="24" fill="#E6E8EB" />
                            {person.gender === 'F' ? (
                              <path
                                fill="#FFFFFF"
                                d="M24 10c-5.2 0-9 3.8-9 9.2 0 2.6.8 5.2 1.8 6.8.3.5.7.9 1.2 1.2v1.2c-4.9 1.4-8.8 5.1-9.6 10.6h31.2c-.8-5.5-4.7-9.2-9.6-10.6v-1.2c.5-.3.9-.7 1.2-1.2 1-1.6 1.8-4.2 1.8-6.8 0-5.4-3.8-9.2-9-9.2z"
                              />
                            ) : (
                              <g fill="#FFFFFF">
                                <circle cx="24" cy="18" r="7.5" />
                                <path d="M10.5 39c1.1-5.6 6.1-9.5 13.5-9.5s12.4 3.9 13.5 9.5H10.5z" />
                              </g>
                            )}
                          </svg>
                        )}
                      </div>
                      <span className="absolute -bottom-0.5 -right-0.5 flex h-5 w-5 items-center justify-center rounded-full border border-[#D4D8DD] bg-white text-[#5C636B]">
                        <Camera className="h-2.5 w-2.5" />
                      </span>
                    </div>

                    <div className="min-w-0 flex-1 pr-3">
                      <p className="truncate text-[13px] font-semibold leading-tight text-[#24272B]">
                        {person.firstName} {person.lastName}
                      </p>
                      {person.maidenName && (
                        <p className="mt-0.5 truncate text-[11px] leading-tight text-[#525860]">
                          (z d. {person.maidenName})
                        </p>
                      )}
                      {years && (
                        <p className="mt-0.5 text-[11.5px] font-medium text-[#5A6068] tabular-nums">
                          {years}
                        </p>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* Core Capabilities Bento Grid */}
      <section className="mx-auto max-w-[1280px] px-4 sm:px-6 lg:px-8">
        <div className="mb-8 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <p className="text-xs font-medium text-[#E9642A]">Narzędzia MyHeritage PL</p>
            <h2 className="mt-1 font-display text-3xl font-semibold tracking-tight text-[#241D23]">
              Wszystko do odkrywania korzeni rodzinnych
            </h2>
          </div>
          <p className="max-w-md text-sm text-[#5C535A]">
            Każdy moduł działa na żywo z jednym wspólnym plikiem danych, gotowym do zapisu w JSON,
            MS Word oraz automatycznej publikacji na GitHub.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          {/* Card 1: Tree (Wide) */}
          <div className="flex flex-col justify-between overflow-hidden rounded-2xl border border-[#E5DFD6] bg-white lg:col-span-2 lg:flex-row">
            <div className="flex flex-1 flex-col justify-between p-6 sm:p-8">
              <div>
                <p className="text-xs font-medium text-[#5C535A]">01. Budowa rodu</p>
                <h3 className="mt-2 font-display text-2xl font-semibold text-[#241D23]">
                  Interaktywne Drzewo Genealogiczne i Smart Matches
                </h3>
                <p className="mt-3 text-sm leading-relaxed text-[#5C535A]">
                  Dodawaj rodziców, małżonków i dzieci w widoku pokoleniowym lub klepsydrowym.
                  System automatycznie porównuje daty oraz nazwiska z polskimi archiwami.
                </p>
              </div>
              <div className="mt-6 flex items-center gap-4">
                <button
                  onClick={() => onNavigate('tree')}
                  className="inline-flex items-center gap-2 rounded-lg bg-[#241D23] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[#3A3038] whitespace-nowrap shrink-0"
                >
                  <TreePine className="h-4 w-4" />
                  <span>Przejdź do drzewa</span>
                </button>
                <span className="text-xs text-[#5C535A] tabular-nums">
                  {project.people.length} zapisanych osób
                </span>
              </div>
            </div>
            <div className="h-64 w-full shrink-0 bg-[#F3EFE9] lg:h-auto lg:w-72">
              <img
                src={HERITAGE_IMAGES.vintageCouple}
                alt="Historyczny portret pary z Warszawy z 1926 roku"
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover"
              />
            </div>
          </div>

          {/* Card 2: Historical Archive */}
          <div className="flex flex-col justify-between overflow-hidden rounded-2xl border border-[#E5DFD6] bg-white">
            <div className="h-44 w-full bg-[#F3EFE9]">
              <img
                src={HERITAGE_IMAGES.parishDesk}
                alt="Stare księgi parafialne i lupa na dębowym biurku"
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover"
              />
            </div>
            <div className="flex flex-1 flex-col justify-between p-6">
              <div>
                <p className="text-xs font-medium text-[#5C535A]">02. SuperSearch Polska</p>
                <h3 className="mt-1.5 font-display text-xl font-semibold text-[#241D23]">
                  Księgi metrykalne i spisy
                </h3>
                <p className="mt-2 text-sm text-[#5C535A]">
                  Przeszukuj akta chrztów, małżeństw, spisy ludności II RP i listy pasażerów,
                  przypisując źródła jednym kliknięciem.
                </p>
              </div>
              <button
                onClick={() => onNavigate('records')}
                className="mt-5 inline-flex items-center gap-2 text-sm font-semibold text-[#E9642A] hover:text-[#D3541D] whitespace-nowrap"
              >
                <Search className="h-4 w-4" />
                <span>Szukaj w archiwach</span>
              </button>
            </div>
          </div>

          {/* Card 3: DNA Insights */}
          <div className="flex flex-col justify-between rounded-2xl border border-[#E5DFD6] bg-white p-6">
            <div className="flex items-start gap-4">
              <img
                src={HERITAGE_IMAGES.dnaPortrait}
                alt="Portret użytkowniczki testu DNA"
                referrerPolicy="no-referrer"
                className="h-16 w-16 rounded-xl object-cover shrink-0"
              />
              <div>
                <p className="text-xs font-medium text-[#5C535A]">03. Testy DNA</p>
                <h3 className="mt-1 font-display text-xl font-semibold text-[#241D23]">
                  Pochodzenie etniczne i krewni
                </h3>
              </div>
            </div>
            <p className="mt-4 text-sm text-[#5C535A]">
              Szczegółowy podział regionalny (Polska, Bałtyk, Europa Środkowa) oraz lista
              dopasowań genetycznych w centymorganach (cM).
            </p>
            <button
              onClick={() => onNavigate('dna')}
              className="mt-5 inline-flex items-center gap-2 text-sm font-semibold text-[#E9642A] hover:text-[#D3541D] whitespace-nowrap"
            >
              <Dna className="h-4 w-4" />
              <span>Zobacz wyniki DNA</span>
            </button>
          </div>

          {/* Card 4: Photo Studio */}
          <div className="flex flex-col justify-between rounded-2xl border border-[#E5DFD6] bg-white p-6">
            <div className="flex items-start gap-4">
              <img
                src={HERITAGE_IMAGES.ancestorMan}
                alt="Archiwalny portret z 1935 roku do renowacji"
                referrerPolicy="no-referrer"
                className="h-16 w-16 rounded-xl object-cover shrink-0"
              />
              <div>
                <p className="text-xs font-medium text-[#5C535A]">04. Studio Fotografii</p>
                <h3 className="mt-1 font-display text-xl font-semibold text-[#241D23]">
                  Koloryzacja i wyostrzanie zdjęć
                </h3>
              </div>
            </div>
            <p className="mt-4 text-sm text-[#5C535A]">
              Wgraj własną starą fotografię lub wypróbuj suwak Przed / Po z koloryzacją InColor i
              eksportem odnowionego zdjęcia.
            </p>
            <button
              onClick={() => onNavigate('photos')}
              className="mt-5 inline-flex items-center gap-2 text-sm font-semibold text-[#E9642A] hover:text-[#D3541D] whitespace-nowrap"
            >
              <ImageIcon className="h-4 w-4" />
              <span>Otwórz Studio Zdjęć</span>
            </button>
          </div>

          {/* Card 5: GitHub & Document Exports */}
          <div className="flex flex-col justify-between rounded-2xl border border-[#E5DFD6] bg-[#241D23] p-6 text-white">
            <div>
              <p className="text-xs font-medium text-[#F6B495]">
                05. GitHub Workflow & Dokumenty
              </p>
              <h3 className="mt-1.5 font-display text-xl font-semibold text-white">
                deploy.yml · MS Word · JSON · Druk
              </h3>
              <p className="mt-2.5 text-sm leading-relaxed text-[#D8D0D4]">
                Pełna integracja z repozytorium GitHub, skryptami Node.js oraz bezpośredni eksport
                kroniki rodu.
              </p>
            </div>
            <div className="mt-5 grid grid-cols-2 gap-2">
              <button
                onClick={onExportJson}
                className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-white/10 px-3 py-2 text-xs font-medium text-white hover:bg-white/20 whitespace-nowrap"
              >
                <FileJson className="h-3.5 w-3.5" />
                <span>Zapisz JSON</span>
              </button>
              <button
                onClick={onExportWord}
                className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-white/10 px-3 py-2 text-xs font-medium text-white hover:bg-white/20 whitespace-nowrap"
              >
                <FileText className="h-3.5 w-3.5" />
                <span>Zapisz Word</span>
              </button>
              <button
                onClick={onPrintChronicle}
                className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-white/10 px-3 py-2 text-xs font-medium text-white hover:bg-white/20 whitespace-nowrap"
              >
                <Printer className="h-3.5 w-3.5" />
                <span>Drukuj A4</span>
              </button>
              <button
                onClick={() => onNavigate('github')}
                className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#E9642A] px-3 py-2 text-xs font-semibold text-white hover:bg-[#D3541D] whitespace-nowrap"
              >
                <GitBranch className="h-3.5 w-3.5" />
                <span>GitHub Sync</span>
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Editorial Chronicle Proof Section */}
      <section className="mx-auto max-w-[1280px] px-4 sm:px-6 lg:px-8">
        <div className="rounded-2xl border border-[#E5DFD6] bg-white p-6 sm:p-10">
          <div className="grid grid-cols-1 items-center gap-8 lg:grid-cols-12">
            <div className="lg:col-span-7">
              <p className="text-xs font-medium text-[#3F7A4A]">
                Zautomatyzowana archiwizacja rodzinna
              </p>
              <h2 className="mt-2 font-display text-3xl font-semibold tracking-tight text-[#241D23]">
                Każda zmiana w drzewie gotowa do publikacji na GitHub Pages
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-[#5C535A]">
                Repozytorium zawiera gotowy workflow <code className="font-mono-tabular text-[#241D23]">.github/workflows/deploy.yml</code> oraz
                zestaw skryptów walidujących spójność dat, konwertujących dane do standardu GEDCOM
                5.5.1 i generujących automatyczne raporty po każdej synchronizacji.
              </p>
            </div>
            <div className="flex flex-wrap gap-3 lg:col-span-5 lg:justify-end">
              <button
                onClick={() => onNavigate('github')}
                className="inline-flex items-center gap-2 rounded-lg bg-[#E9642A] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#D3541D] whitespace-nowrap"
              >
                <GitBranch className="h-4 w-4" />
                <span>Konfiguracja GitHub i deploy.yml</span>
              </button>
              <button
                onClick={onExportWord}
                className="inline-flex items-center gap-2 rounded-lg border border-[#DCD4C8] bg-[#FAF8F5] px-4 py-2.5 text-sm font-medium text-[#241D23] hover:bg-[#EFEAE2] whitespace-nowrap"
              >
                <BookOpen className="h-4 w-4" />
                <span>Pobierz Kronikę (.docx)</span>
              </button>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};
