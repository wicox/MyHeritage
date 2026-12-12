import React, { useEffect, useState } from 'react';
import { Menu, X } from 'lucide-react';
import { DnaInsights } from './components/DnaInsights';
import { FamilyTreeWorkspace } from './components/FamilyTreeWorkspace';
import { GithubAndExportCenter } from './components/GithubAndExportCenter';
import { LandingHome } from './components/LandingHome';
import { PhotoStudio } from './components/PhotoStudio';
import { PrintChronicleSheet } from './components/PrintChronicleSheet';
import { RecordsArchive } from './components/RecordsArchive';
import { INITIAL_FAMILY_DATA } from './data/initialData';
import { AppSection, ArchiveSearchResult, FamilyProjectData, Person } from './types/genealogy';
import {
  exportProjectAsGedcom,
  exportProjectAsJson,
  exportProjectToWord,
  parseAndValidateJsonFile,
} from './utils/exportTools';

const STORAGE_KEY = 'myheritage_pl_family_project_v1';

const NAV_ITEMS: Array<{ id: AppSection; label: string }> = [
  { id: 'tree', label: 'Drzewo' },
  { id: 'records', label: 'Archiwum' },
  { id: 'dna', label: 'DNA' },
  { id: 'photos', label: 'Zdjęcia' },
  { id: 'github', label: 'GitHub i Eksport' },
];

export default function App() {
  const [section, setSection] = useState<AppSection>('home');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [toast, setToast] = useState<{ text: string; isError?: boolean } | null>(null);

  const [project, setProject] = useState<FamilyProjectData>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as FamilyProjectData;
        if (parsed && Array.isArray(parsed.people) && parsed.people.length > 0) {
          return parsed;
        }
      }
    } catch {
      // ignore corrupted local storage
    }
    return INITIAL_FAMILY_DATA;
  });

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(project));
    } catch {
      // ignore storage quota errors
    }
  }, [project]);

  const notify = (text: string, isError = false) => {
    setToast({ text, isError });
    setTimeout(() => {
      setToast((prev) => (prev?.text === text ? null : prev));
    }, 5000);
  };

  const handleNavigate = (next: AppSection) => {
    setSection(next);
    setMobileMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleQuickCreateBranch = (payload: {
    selfFirst: string;
    selfLast: string;
    selfBirth: string;
    fatherFirst: string;
    fatherLast: string;
    motherFirst: string;
    motherMaiden: string;
  }) => {
    const ts = Date.now();
    const fatherId = `p_f_${ts}`;
    const motherId = `p_m_${ts}`;
    const selfId = `p_s_${ts}`;

    const father: Person = {
      id: fatherId,
      firstName: payload.fatherFirst,
      lastName: payload.fatherLast,
      gender: 'M',
      birthPlace: 'Polska',
      isLiving: true,
      generation: 0,
      parentIds: [],
      spouseIds: [motherId],
      sources: [],
    };

    const mother: Person = {
      id: motherId,
      firstName: payload.motherFirst,
      lastName: payload.fatherLast,
      maidenName: payload.motherMaiden,
      gender: 'F',
      birthPlace: 'Polska',
      isLiving: true,
      generation: 0,
      parentIds: [],
      spouseIds: [fatherId],
      sources: [],
    };

    const self: Person = {
      id: selfId,
      firstName: payload.selfFirst,
      lastName: payload.selfLast,
      gender: 'F',
      birthDate: payload.selfBirth || undefined,
      birthPlace: 'Polska',
      isLiving: true,
      generation: 1,
      parentIds: [fatherId, motherId],
      spouseIds: [],
      sources: [],
    };

    setProject((prev) => ({
      ...prev,
      rootPersonId: selfId,
      updatedAt: new Date().toISOString(),
      people: [...prev.people, father, mother, self],
    }));

    notify(`Dodano gałąź dla ${payload.selfFirst} ${payload.selfLast} do drzewa.`);
    handleNavigate('tree');
  };

  const handleExportJson = () => {
    exportProjectAsJson(project);
    notify('Zapisano kompletne drzewo genealogiczne jako plik JSON.');
  };

  const handleImportJsonFile = async (file: File) => {
    try {
      const loaded = await parseAndValidateJsonFile(file);
      setProject(loaded);
      notify(`Wczytano plik „${file.name}” (${loaded.people.length} osób).`);
      handleNavigate('tree');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Nie udało się wczytać pliku JSON.', true);
    }
  };

  const handleExportWord = async () => {
    try {
      await exportProjectToWord(project);
      notify('Wygenerowano i pobrano dokument MS Word (.docx) z pełną kroniką rodu.');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Błąd podczas tworzenia pliku Word.', true);
    }
  };

  const handleExportGedcom = () => {
    exportProjectAsGedcom(project);
    notify('Wyeksportowano drzewo w standardzie GEDCOM 5.5.1 (.ged).');
  };

  const handlePrint = () => {
    window.print();
  };

  const handleAttachRecord = (rec: ArchiveSearchResult, personId: string) => {
    setProject((prev) => {
      const exists = prev.attachedRecords.some(
        (r) => r.title === rec.title && r.personId === personId
      );
      if (exists) return prev;

      const updatedPeople = prev.people.map((p) =>
        p.id === personId
          ? {
              ...p,
              sources: Array.from(new Set([...(p.sources || []), rec.archiveSource])),
            }
          : p
      );

      return {
        ...prev,
        updatedAt: new Date().toISOString(),
        people: updatedPeople,
        attachedRecords: [
          ...prev.attachedRecords,
          {
            id: `att_${Date.now()}`,
            title: rec.title,
            collection: rec.collection,
            personId,
            year: rec.year,
            location: rec.location,
            summary: rec.summary,
            confidence: rec.confidence,
          },
        ],
      };
    });
    notify(`Dołączono akt „${rec.title}” do wybranego profilu.`);
  };

  const handleResetDemo = () => {
    setProject(INITIAL_FAMILY_DATA);
    notify('Przywrócono domyślne drzewo rodziny Kowalskich i Nowaków.');
  };

  return (
    <div className="min-h-screen bg-[#FAF8F5] text-[#241D23]">
      {/* Top Bar Contract: Zone 1 (Wordmark) - Zone 2 (5 Single-Line Nav Links) - Zone 3 (1 Primary CTA) */}
      <header className="no-print sticky top-0 z-40 border-b border-[#E5DFD6] bg-white/95 backdrop-blur-sm">
        <div className="mx-auto flex max-w-[1400px] items-center justify-between gap-8 px-4 py-3.5 sm:px-6 lg:px-8">
          {/* Zone 1: Brand Wordmark */}
          <button
            onClick={() => handleNavigate('home')}
            className="font-display text-xl font-bold tracking-tight text-[#241D23] whitespace-nowrap shrink-0"
          >
            MyHeritage PL
          </button>

          {/* Zone 2: 5 Nav Links */}
          <nav className="hidden items-center gap-7 md:flex">
            {NAV_ITEMS.map((item) => {
              const active = section === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => handleNavigate(item.id)}
                  className={`border-b-2 py-1 text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? 'border-[#E9642A] text-[#241D23]'
                      : 'border-transparent text-[#5C535A] hover:text-[#241D23]'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: 1 Primary Action + Mobile Menu Trigger */}
          <div className="flex items-center gap-3 shrink-0">
            <button
              onClick={() => handleNavigate(section === 'tree' ? 'github' : 'tree')}
              className="hidden rounded-lg bg-[#E9642A] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#D3541D] sm:inline-flex whitespace-nowrap shrink-0"
            >
              {section === 'tree' ? 'Eksport i GitHub' : 'Otwórz drzewo'}
            </button>
            <button
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label="Menu nawigacji"
              className="rounded-lg border border-[#E5DFD6] p-2 text-[#241D23] md:hidden"
            >
              {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Nav Drawer */}
        {mobileMenuOpen && (
          <div className="border-t border-[#E5DFD6] bg-white px-4 py-3 md:hidden">
            <div className="flex flex-col gap-1">
              {NAV_ITEMS.map((item) => (
                <button
                  key={item.id}
                  onClick={() => handleNavigate(item.id)}
                  className={`rounded-lg px-3 py-2.5 text-left text-sm font-medium ${
                    section === item.id
                      ? 'bg-[#FDF4EF] text-[#E9642A]'
                      : 'text-[#241D23] hover:bg-[#FAF8F5]'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>
        )}
      </header>

      {/* Action Feedback Banner */}
      {toast && (
        <div className="no-print mx-auto mt-4 max-w-[1400px] px-4 sm:px-6 lg:px-8">
          <div
            className={`flex items-center justify-between rounded-xl border px-4 py-3 text-sm font-medium ${
              toast.isError
                ? 'border-[#FCA5A5] bg-[#FEF2F2] text-[#991B1B]'
                : 'border-[#BBF7D0] bg-[#F0FDF4] text-[#166534]'
            }`}
          >
            <span>{toast.text}</span>
            <button
              onClick={() => setToast(null)}
              className="ml-4 text-xs underline hover:no-underline"
            >
              Zamknij
            </button>
          </div>
        </div>
      )}

      {/* Main Content */}
      <main className="no-print min-h-[75vh]">
        {section === 'home' && (
          <LandingHome
            project={project}
            onNavigate={handleNavigate}
            onQuickCreatePerson={handleQuickCreateBranch}
            onExportJson={handleExportJson}
            onImportJsonFile={handleImportJsonFile}
            onExportWord={handleExportWord}
            onPrintChronicle={handlePrint}
          />
        )}
        {section === 'tree' && (
          <FamilyTreeWorkspace
            project={project}
            onSelectProject={setProject}
            onExportJson={handleExportJson}
            onImportJsonFile={handleImportJsonFile}
            onExportWord={handleExportWord}
            onPrintTree={handlePrint}
            onAttachRecord={handleAttachRecord}
          />
        )}
        {section === 'records' && (
          <RecordsArchive project={project} onAttachRecord={handleAttachRecord} />
        )}
        {section === 'dna' && <DnaInsights project={project} />}
        {section === 'photos' && <PhotoStudio />}
        {section === 'github' && (
          <GithubAndExportCenter
            project={project}
            onReplaceProject={setProject}
            onExportJson={handleExportJson}
            onImportJsonFile={handleImportJsonFile}
            onExportWord={handleExportWord}
            onExportGedcom={handleExportGedcom}
            onPrintChronicle={handlePrint}
            onNotify={notify}
          />
        )}
      </main>

      {/* Hidden A4 Print View */}
      <PrintChronicleSheet project={project} />

      {/* Quiet Footer */}
      <footer className="no-print border-t border-[#E5DFD6] bg-white">
        <div className="mx-auto flex max-w-[1400px] flex-col justify-between gap-4 px-4 py-8 text-xs text-[#5C535A] sm:flex-row sm:items-center sm:px-6 lg:px-8">
          <div>
            <span className="font-display text-sm font-semibold text-[#241D23]">
              MyHeritage PL
            </span>
            <span className="mx-2">·</span>
            <span>Polska Platforma Genealogiczna · Automatyzacja GitHub Pages (deploy.yml)</span>
          </div>
          <div className="flex flex-wrap items-center gap-4">
            <button onClick={handleExportJson} className="hover:text-[#241D23]">
              Zapisz JSON
            </button>
            <button onClick={handleExportWord} className="hover:text-[#241D23]">
              MS Word (.docx)
            </button>
            <button onClick={handlePrint} className="hover:text-[#241D23]">
              Drukuj A4
            </button>
            <button onClick={handleResetDemo} className="hover:text-[#E9642A]">
              Przywróć dane przykładowe
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
