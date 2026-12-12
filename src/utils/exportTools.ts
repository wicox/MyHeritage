import {
  AlignmentType,
  BorderStyle,
  Document,
  HeadingLevel,
  Packer,
  Paragraph,
  ShadingType,
  Table,
  TableCell,
  TableRow,
  TextRun,
  WidthType,
} from 'docx';
import { FamilyProjectData, Person } from '../types/genealogy';

function triggerDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function slugify(input: string): string {
  return input
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '') || 'drzewo-rodzinne';
}

export function exportProjectAsJson(project: FamilyProjectData) {
  const payload: FamilyProjectData = {
    ...project,
    schemaVersion: project.schemaVersion || '1.0.0',
    updatedAt: new Date().toISOString(),
  };
  const jsonText = JSON.stringify(payload, null, 2);
  const blob = new Blob([jsonText], { type: 'application/json;charset=utf-8' });
  const datePart = new Date().toISOString().slice(0, 10);
  triggerDownload(blob, `${slugify(project.treeName)}-${datePart}.json`);
}

export async function parseAndValidateJsonFile(file: File): Promise<FamilyProjectData> {
  const text = await file.text();
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new Error('Wybrany plik nie jest poprawnym dokumentem JSON.');
  }

  if (!parsed || typeof parsed !== 'object') {
    throw new Error('Nieprawidłowa struktura pliku JSON.');
  }

  const candidate = parsed as Partial<FamilyProjectData>;
  if (!candidate.treeName || typeof candidate.treeName !== 'string') {
    throw new Error('Brak pola "treeName" w pliku JSON.');
  }
  if (!Array.isArray(candidate.people) || candidate.people.length === 0) {
    throw new Error('Tablica "people" w pliku JSON musi zawierać co najmniej jedną osobę.');
  }

  const ids = new Set<string>();
  for (const person of candidate.people) {
    if (!person || !person.id || !person.firstName || !person.lastName) {
      throw new Error('Jedna z osób w pliku JSON nie posiada wymaganego ID, imienia lub nazwiska.');
    }
    if (ids.has(person.id)) {
      throw new Error(`Wykryto duplikat identyfikatora osoby: ${person.id}`);
    }
    ids.add(person.id);
  }

  return {
    schemaVersion: candidate.schemaVersion || '1.0.0',
    treeName: candidate.treeName,
    rootPersonId: candidate.rootPersonId && ids.has(candidate.rootPersonId)
      ? candidate.rootPersonId
      : candidate.people[0].id,
    updatedAt: candidate.updatedAt || new Date().toISOString(),
    people: candidate.people.map((p) => ({
      ...p,
      gender: p.gender === 'F' ? 'F' : 'M',
      isLiving: Boolean(p.isLiving),
      generation: typeof p.generation === 'number' ? p.generation : 0,
      parentIds: Array.isArray(p.parentIds) ? p.parentIds.filter((id) => ids.has(id)) : [],
      spouseIds: Array.isArray(p.spouseIds) ? p.spouseIds.filter((id) => ids.has(id)) : [],
      sources: Array.isArray(p.sources) ? p.sources : [],
    })),
    dnaProfile: candidate.dnaProfile || {
      kitId: 'MH-PL-IMPORT',
      ownerPersonId: candidate.people[0].id,
      analyzedAt: new Date().toISOString().slice(0, 10),
      ethnicities: [],
      matches: [],
    },
    attachedRecords: Array.isArray(candidate.attachedRecords) ? candidate.attachedRecords : [],
  };
}

export function exportProjectAsGedcom(project: FamilyProjectData) {
  const idMap = new Map<string, string>();
  project.people.forEach((p, idx) => idMap.set(p.id, `@I${idx + 1}@`));

  const lines: string[] = [
    '0 HEAD',
    '1 SOUR MYHERITAGE_PL_WEB',
    '2 NAME MyHeritage PL Genealogy Platform',
    '2 VERS 1.0.0',
    '1 GEDC',
    '2 VERS 5.5.1',
    '2 FORM LINEAGE-LINKED',
    '1 CHAR UTF-8',
  ];

  const familyPairs = new Map<string, { parents: string[]; children: string[] }>();

  for (const person of project.people) {
    const ref = idMap.get(person.id)!;
    lines.push(`0 ${ref} INDI`);
    lines.push(`1 NAME ${person.firstName} /${person.maidenName || person.lastName}/`);
    lines.push(`1 SEX ${person.gender}`);
    if (person.birthDate || person.birthPlace) {
      lines.push('1 BIRT');
      if (person.birthDate) lines.push(`2 DATE ${person.birthDate}`);
      if (person.birthPlace) lines.push(`2 PLAC ${person.birthPlace}`);
    }
    if (!person.isLiving && (person.deathDate || person.deathPlace)) {
      lines.push('1 DEAT');
      if (person.deathDate) lines.push(`2 DATE ${person.deathDate}`);
      if (person.deathPlace) lines.push(`2 PLAC ${person.deathPlace}`);
    }
    if (person.occupation) lines.push(`1 OCCU ${person.occupation}`);

    if (person.parentIds.length > 0) {
      const key = [...person.parentIds].sort().join('|');
      if (!familyPairs.has(key)) {
        familyPairs.set(key, { parents: [...person.parentIds].sort(), children: [] });
      }
      familyPairs.get(key)!.children.push(person.id);
    }
    for (const sid of person.spouseIds) {
      const key = [person.id, sid].sort().join('|');
      if (!familyPairs.has(key)) {
        familyPairs.set(key, { parents: [person.id, sid].sort(), children: [] });
      }
    }
  }

  let famIdx = 1;
  for (const fam of familyPairs.values()) {
    lines.push(`0 @F${famIdx++}@ FAM`);
    for (const pid of fam.parents) {
      const parent = project.people.find((p) => p.id === pid);
      const ref = idMap.get(pid);
      if (parent && ref) lines.push(`1 ${parent.gender === 'F' ? 'WIFE' : 'HUSB'} ${ref}`);
    }
    for (const cid of fam.children) {
      const ref = idMap.get(cid);
      if (ref) lines.push(`1 CHIL ${ref}`);
    }
  }

  lines.push('0 TRLR');
  const blob = new Blob([lines.join('\n') + '\n'], { type: 'text/plain;charset=utf-8' });
  triggerDownload(blob, `${slugify(project.treeName)}.ged`);
}

function getPersonFullName(p?: Person): string {
  if (!p) return 'Nieznana osoba';
  return p.maidenName
    ? `${p.firstName} ${p.lastName} (z d. ${p.maidenName})`
    : `${p.firstName} ${p.lastName}`;
}

function generationLabel(gen: number): string {
  if (gen <= -2) return 'Pokolenie Pradziadków';
  if (gen === -1) return 'Pokolenie Dziadków';
  if (gen === 0) return 'Pokolenie Rodziców';
  if (gen === 1) return 'Pokolenie Współczesne';
  return `Pokolenie Dzieci (+${gen})`;
}

function createHeaderCell(text: string): TableCell {
  return new TableCell({
    shading: { type: ShadingType.CLEAR, fill: '2A2229' },
    margins: { top: 100, bottom: 100, left: 120, right: 120 },
    children: [
      new Paragraph({
        children: [
          new TextRun({
            text,
            bold: true,
            color: 'FFFFFF',
            size: 20,
            font: 'Calibri',
          }),
        ],
      }),
    ],
  });
}

function createBodyCell(text: string): TableCell {
  return new TableCell({
    margins: { top: 80, bottom: 80, left: 120, right: 120 },
    children: [
      new Paragraph({
        children: [
          new TextRun({
            text: text || '—',
            size: 19,
            color: '241D23',
            font: 'Calibri',
          }),
        ],
      }),
    ],
  });
}

export async function exportProjectToWord(project: FamilyProjectData) {
  const peopleById = new Map(project.people.map((p) => [p.id, p]));
  const sortedPeople = [...project.people].sort((a, b) => {
    if (a.generation !== b.generation) return a.generation - b.generation;
    return (a.birthDate || '9999').localeCompare(b.birthDate || '9999');
  });

  const livingCount = project.people.filter((p) => p.isLiving).length;
  const deceasedCount = project.people.length - livingCount;
  const generationsCount = new Set(project.people.map((p) => p.generation)).size;
  const formattedDate = new Date().toLocaleDateString('pl-PL', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });

  const children: (Paragraph | Table)[] = [
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { before: 400, after: 120 },
      children: [
        new TextRun({
          text: 'KRONIKA RODZINNA I WYKAZ GENEALOGICZNY',
          bold: true,
          color: 'E9642A',
          size: 22,
          font: 'Calibri',
        }),
      ],
    }),
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { after: 200 },
      children: [
        new TextRun({
          text: project.treeName,
          bold: true,
          size: 44,
          color: '241D23',
          font: 'Georgia',
        }),
      ],
    }),
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { after: 400 },
      children: [
        new TextRun({
          text: `Opracowano w systemie MyHeritage PL · Data eksportu: ${formattedDate}`,
          italics: true,
          size: 20,
          color: '5C535A',
          font: 'Calibri',
        }),
      ],
    }),

    new Paragraph({
      heading: HeadingLevel.HEADING_1,
      spacing: { before: 200, after: 160 },
      children: [
        new TextRun({
          text: '1. Podsumowanie statystyczne rodu',
          bold: true,
          size: 28,
          color: '241D23',
          font: 'Georgia',
        }),
      ],
    }),

    new Table({
      width: { size: 100, type: WidthType.PERCENTAGE },
      borders: {
        top: { style: BorderStyle.SINGLE, size: 4, color: 'D9D2C8' },
        bottom: { style: BorderStyle.SINGLE, size: 4, color: 'D9D2C8' },
        left: { style: BorderStyle.SINGLE, size: 4, color: 'D9D2C8' },
        right: { style: BorderStyle.SINGLE, size: 4, color: 'D9D2C8' },
        insideHorizontal: { style: BorderStyle.SINGLE, size: 4, color: 'E8E2DA' },
        insideVertical: { style: BorderStyle.SINGLE, size: 4, color: 'E8E2DA' },
      },
      rows: [
        new TableRow({
          children: [
            createHeaderCell('Parametr'),
            createHeaderCell('Wartość w kronice'),
          ],
        }),
        new TableRow({
          children: [
            createBodyCell('Łączna liczba osób w drzewie'),
            createBodyCell(`${project.people.length}`),
          ],
        }),
        new TableRow({
          children: [
            createBodyCell('Udokumentowane pokolenia'),
            createBodyCell(`${generationsCount}`),
          ],
        }),
        new TableRow({
          children: [
            createBodyCell('Osoby żyjące / przodkowie historyczni'),
            createBodyCell(`${livingCount} żyjących / ${deceasedCount} historycznych`),
          ],
        }),
        new TableRow({
          children: [
            createBodyCell('Załączone akty i dokumenty archiwalne'),
            createBodyCell(`${project.attachedRecords.length}`),
          ],
        }),
      ],
    }),

    new Paragraph({
      heading: HeadingLevel.HEADING_1,
      spacing: { before: 360, after: 160 },
      children: [
        new TextRun({
          text: '2. Wykaz genealogiczny członków rodziny',
          bold: true,
          size: 28,
          color: '241D23',
          font: 'Georgia',
        }),
      ],
    }),

    new Table({
      width: { size: 100, type: WidthType.PERCENTAGE },
      borders: {
        top: { style: BorderStyle.SINGLE, size: 4, color: 'D9D2C8' },
        bottom: { style: BorderStyle.SINGLE, size: 4, color: 'D9D2C8' },
        left: { style: BorderStyle.SINGLE, size: 4, color: 'D9D2C8' },
        right: { style: BorderStyle.SINGLE, size: 4, color: 'D9D2C8' },
        insideHorizontal: { style: BorderStyle.SINGLE, size: 4, color: 'E8E2DA' },
        insideVertical: { style: BorderStyle.SINGLE, size: 4, color: 'E8E2DA' },
      },
      rows: [
        new TableRow({
          children: [
            createHeaderCell('Imię i nazwisko'),
            createHeaderCell('Urodzenie'),
            createHeaderCell('Zgon'),
            createHeaderCell('Zawód / Rola'),
          ],
        }),
        ...sortedPeople.map(
          (person) =>
            new TableRow({
              children: [
                createBodyCell(getPersonFullName(person)),
                createBodyCell(
                  [person.birthDate, person.birthPlace].filter(Boolean).join(', ') || '—'
                ),
                createBodyCell(
                  person.isLiving
                    ? 'Żyjąca'
                    : [person.deathDate, person.deathPlace].filter(Boolean).join(', ') || 'Zmarły/a'
                ),
                createBodyCell(person.occupation || '—'),
              ],
            })
        ),
      ],
    }),

    new Paragraph({
      heading: HeadingLevel.HEADING_1,
      spacing: { before: 380, after: 160 },
      children: [
        new TextRun({
          text: '3. Biogramy szczegółowe i relacje rodzinne',
          bold: true,
          size: 28,
          color: '241D23',
          font: 'Georgia',
        }),
      ],
    }),
  ];

  for (const person of sortedPeople) {
    const parents = person.parentIds
      .map((id) => getPersonFullName(peopleById.get(id)))
      .join(', ');
    const spouses = person.spouseIds
      .map((id) => getPersonFullName(peopleById.get(id)))
      .join(', ');
    const personChildren = project.people
      .filter((p) => p.parentIds.includes(person.id))
      .map((p) => getPersonFullName(p))
      .join(', ');

    children.push(
      new Paragraph({
        heading: HeadingLevel.HEADING_2,
        spacing: { before: 220, after: 80 },
        children: [
          new TextRun({
            text: `${getPersonFullName(person)} — ${generationLabel(person.generation)}`,
            bold: true,
            size: 24,
            color: 'E9642A',
            font: 'Georgia',
          }),
        ],
      })
    );

    const facts: string[] = [];
    if (person.birthDate || person.birthPlace) {
      facts.push(`Urodzenie: ${[person.birthDate, person.birthPlace].filter(Boolean).join(' · ')}`);
    }
    if (!person.isLiving && (person.deathDate || person.deathPlace)) {
      facts.push(`Zgon: ${[person.deathDate, person.deathPlace].filter(Boolean).join(' · ')}`);
    }
    if (person.occupation) facts.push(`Zawód: ${person.occupation}`);
    if (parents) facts.push(`Rodzice: ${parents}`);
    if (spouses) facts.push(`Małżeństwo: ${spouses}`);
    if (personChildren) facts.push(`Dzieci: ${personChildren}`);

    for (const fact of facts) {
      children.push(
        new Paragraph({
          spacing: { after: 40 },
          children: [
            new TextRun({
              text: `• ${fact}`,
              size: 20,
              color: '241D23',
              font: 'Calibri',
            }),
          ],
        })
      );
    }

    if (person.biography) {
      children.push(
        new Paragraph({
          spacing: { before: 60, after: 80 },
          children: [
            new TextRun({
              text: person.biography,
              size: 20,
              color: '3D353C',
              font: 'Calibri',
            }),
          ],
        })
      );
    }

    if (person.sources && person.sources.length > 0) {
      children.push(
        new Paragraph({
          spacing: { after: 100 },
          children: [
            new TextRun({
              text: `Źródła: ${person.sources.join('; ')}`,
              italics: true,
              size: 18,
              color: '5C535A',
              font: 'Calibri',
            }),
          ],
        })
      );
    }
  }

  if (project.dnaProfile.ethnicities.length > 0) {
    children.push(
      new Paragraph({
        heading: HeadingLevel.HEADING_1,
        spacing: { before: 340, after: 140 },
        children: [
          new TextRun({
            text: `4. Analiza pochodzenia etnicznego DNA (${project.dnaProfile.kitId})`,
            bold: true,
            size: 28,
            color: '241D23',
            font: 'Georgia',
          }),
        ],
      })
    );

    for (const eth of project.dnaProfile.ethnicities) {
      children.push(
        new Paragraph({
          spacing: { after: 50 },
          children: [
            new TextRun({
              text: `• ${eth.region}: ${eth.percentage.toFixed(1)}% (${eth.subregions.join(', ')})`,
              size: 20,
              color: '241D23',
              font: 'Calibri',
            }),
          ],
        })
      );
    }
  }

  const doc = new Document({
    creator: 'MyHeritage PL',
    title: `Kronika Rodzinna — ${project.treeName}`,
    description: 'Eksport drzewa genealogicznego i biogramów do MS Word',
    sections: [
      {
        properties: {},
        children,
      },
    ],
  });

  const blob = await Packer.toBlob(doc);
  const datePart = new Date().toISOString().slice(0, 10);
  triggerDownload(blob, `Kronika-${slugify(project.treeName)}-${datePart}.docx`);
}
