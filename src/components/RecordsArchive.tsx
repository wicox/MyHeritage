import React, { useMemo, useState } from 'react';
import { BookOpen, Check, Search } from 'lucide-react';
import { HERITAGE_IMAGES } from '../data/assets';
import { ARCHIVE_CATALOG } from '../data/initialData';
import { ArchiveSearchResult, FamilyProjectData } from '../types/genealogy';

interface RecordsArchiveProps {
  project: FamilyProjectData;
  onAttachRecord: (record: ArchiveSearchResult, personId: string) => void;
}

const CATEGORIES: Array<'Wszystkie' | ArchiveSearchResult['category']> = [
  'Wszystkie',
  'Metryki',
  'Spisy ludności',
  'Emigracja',
  'Prasa',
  'Cmentarze',
];

export const RecordsArchive: React.FC<RecordsArchiveProps> = ({
  project,
  onAttachRecord,
}) => {
  const [surname, setSurname] = useState('');
  const [givenName, setGivenName] = useState('');
  const [location, setLocation] = useState('');
  const [category, setCategory] = useState<'Wszystkie' | ArchiveSearchResult['category']>('Wszystkie');
  const [targetPersonByRecord, setTargetPersonByRecord] = useState<Record<string, string>>({});

  const results = useMemo(() => {
    return ARCHIVE_CATALOG.filter((item) => {
      if (category !== 'Wszystkie' && item.category !== category) return false;
      if (surname.trim() && !item.surname.toLowerCase().includes(surname.trim().toLowerCase())) {
        return false;
      }
      if (givenName.trim() && !item.givenName.toLowerCase().includes(givenName.trim().toLowerCase())) {
        return false;
      }
      if (location.trim() && !item.location.toLowerCase().includes(location.trim().toLowerCase())) {
        return false;
      }
      return true;
    });
  }, [surname, givenName, location, category]);

  return (
    <div className="mx-auto max-w-[1280px] px-4 py-8 sm:px-6 lg:px-8">
      {/* Search Banner */}
      <div className="grid grid-cols-1 items-stretch gap-6 rounded-2xl border border-[#E5DFD6] bg-white p-6 lg:grid-cols-12 lg:p-8">
        <div className="lg:col-span-8">
          <p className="text-xs font-medium text-[#E9642A]">SuperSearch · Archiwa Polskie i Światowe</p>
          <h2 className="mt-1 font-display text-3xl font-semibold text-[#241D23]">
            Przeszukaj dokumenty historyczne i księgi metrykalne
          </h2>
          <p className="mt-2 text-sm text-[#5C535A]">
            Wyszukuj akty chrztu, ślubów, spisy ludności II RP i listy pasażerów, a następnie
            dołączaj źródła bezpośrednio do wybranych osób w drzewie.
          </p>

          <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-3">
            <input
              type="text"
              value={givenName}
              onChange={(e) => setGivenName(e.target.value)}
              placeholder="Imię (np. Stanisław)"
              className="rounded-lg border border-[#DCD4C8] bg-[#FAF8F5] px-3 py-2 text-sm text-[#241D23] focus:border-[#E9642A] focus:outline-none"
            />
            <input
              type="text"
              value={surname}
              onChange={(e) => setSurname(e.target.value)}
              placeholder="Nazwisko (np. Kowalski)"
              className="rounded-lg border border-[#DCD4C8] bg-[#FAF8F5] px-3 py-2 text-sm text-[#241D23] focus:border-[#E9642A] focus:outline-none"
            />
            <input
              type="text"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder="Miejscowość (np. Kraków, Lwów)"
              className="rounded-lg border border-[#DCD4C8] bg-[#FAF8F5] px-3 py-2 text-sm text-[#241D23] focus:border-[#E9642A] focus:outline-none"
            />
          </div>

          <div className="mt-4 flex flex-wrap gap-1.5">
            {CATEGORIES.map((cat) => (
              <button
                key={cat}
                onClick={() => setCategory(cat)}
                className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                  category === cat
                    ? 'bg-[#241D23] text-white'
                    : 'bg-[#F3EFE9] text-[#5C535A] hover:text-[#241D23]'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-hidden rounded-xl border border-[#E5DFD6] bg-[#FAF8F5] lg:col-span-4">
          <img
            src={HERITAGE_IMAGES.parishDesk}
            alt="Zdigitalizowane księgi parafialne"
            referrerPolicy="no-referrer"
            className="h-48 w-full object-cover lg:h-full"
          />
        </div>
      </div>

      {/* Results List */}
      <div className="mt-8 grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="space-y-4 lg:col-span-8">
          <div className="flex items-center justify-between text-xs text-[#5C535A]">
            <span className="font-medium text-[#241D23] tabular-nums">
              Znaleziono {results.length} zdigitalizowanych rekordów
            </span>
            <span>Sortowanie: trafność archiwalna</span>
          </div>

          {results.length === 0 ? (
            <div className="rounded-2xl border border-[#E5DFD6] bg-white p-10 text-center">
              <Search className="mx-auto h-6 w-6 text-[#5C535A]" />
              <p className="mt-2 text-sm font-medium text-[#241D23]">
                Brak rekordów dla podanych kryteriów
              </p>
              <button
                onClick={() => {
                  setSurname('');
                  setGivenName('');
                  setLocation('');
                  setCategory('Wszystkie');
                }}
                className="mt-3 rounded-lg border border-[#DCD4C8] px-4 py-1.5 text-xs font-medium text-[#241D23] hover:bg-[#FAF8F5]"
              >
                Wyczyść filtry
              </button>
            </div>
          ) : (
            results.map((rec) => {
              const selectedTarget =
                targetPersonByRecord[rec.id] || project.rootPersonId || project.people[0]?.id;
              const isAttached = project.attachedRecords.some(
                (a) => a.title === rec.title && a.personId === selectedTarget
              );

              return (
                <article
                  key={rec.id}
                  className="rounded-2xl border border-[#E5DFD6] bg-white p-5 transition-colors hover:border-[#CFC7BB]"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#5C535A]">
                    <span>
                      {rec.category} · {rec.collection}
                    </span>
                    <span className="font-mono-tabular font-medium text-[#3F7A4A]">
                      Trafność {rec.confidence}%
                    </span>
                  </div>

                  <h3 className="mt-1.5 font-display text-xl font-semibold text-[#241D23]">
                    {rec.title}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-[#5C535A]">{rec.summary}</p>

                  <div className="mt-3 flex flex-wrap items-center gap-3 text-xs text-[#5C535A]">
                    <span className="tabular-nums">Rok: {rec.year}</span>
                    <span>·</span>
                    <span>Lokalizacja: {rec.location}</span>
                    <span>·</span>
                    <span>Sygnatura: {rec.archiveSource}</span>
                  </div>

                  <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-[#F0EAE0] pt-3">
                    <select
                      value={selectedTarget}
                      onChange={(e) =>
                        setTargetPersonByRecord((prev) => ({
                          ...prev,
                          [rec.id]: e.target.value,
                        }))
                      }
                      aria-label="Wybierz osobę w drzewie"
                      className="rounded-lg border border-[#DCD4C8] bg-[#FAF8F5] px-2.5 py-1.5 text-xs text-[#241D23] focus:border-[#E9642A] focus:outline-none"
                    >
                      {project.people.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.firstName} {p.lastName} ({p.birthDate?.slice(0, 4) || '?'})
                        </option>
                      ))}
                    </select>

                    <button
                      disabled={!selectedTarget || isAttached}
                      onClick={() => selectedTarget && onAttachRecord(rec, selectedTarget)}
                      className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                        isAttached
                          ? 'bg-[#E5EFE7] text-[#3F7A4A]'
                          : 'bg-[#E9642A] text-white hover:bg-[#D3541D]'
                      }`}
                    >
                      {isAttached ? (
                        <>
                          <Check className="h-3.5 w-3.5" />
                          <span>Zapisano w drzewie</span>
                        </>
                      ) : (
                        <>
                          <BookOpen className="h-3.5 w-3.5" />
                          <span>Dołącz akt do osoby</span>
                        </>
                      )}
                    </button>
                  </div>
                </article>
              );
            })
          )}
        </div>

        {/* Attached Records Summary Sidebar */}
        <aside className="rounded-2xl border border-[#E5DFD6] bg-white p-5 lg:col-span-4 h-fit">
          <h3 className="font-display text-lg font-semibold text-[#241D23]">
            Załączone dokumenty w Twojej kronice
          </h3>
          <p className="mt-1 text-xs text-[#5C535A]">
            Wszystkie przypisane akty trafiają automatycznie do eksportu JSON i MS Word.
          </p>
          <div className="mt-4 space-y-3">
            {project.attachedRecords.map((att) => {
              const person = project.people.find((p) => p.id === att.personId);
              return (
                <div key={att.id} className="rounded-xl border border-[#ECE6DD] bg-[#FAF8F5] p-3">
                  <p className="text-xs font-semibold text-[#241D23]">{att.title}</p>
                  <p className="mt-1 text-[11px] text-[#5C535A]">
                    Osoba: {person ? `${person.firstName} ${person.lastName}` : 'Nieznana'} ·{' '}
                    {att.year}
                  </p>
                </div>
              );
            })}
          </div>
        </aside>
      </div>
    </div>
  );
};
