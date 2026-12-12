# MyHeritage PL — Drzewo Genealogiczne, Archiwum i Automatyzacja GitHub

Polska platforma genealogiczna inspirowana **MyHeritage.pl**, rozbudowana o pełne wykorzystanie możliwości **GitHub Actions**, automatycznych skryptów walidacyjnych i eksportowych oraz obsługę formatów **JSON**, **MS Word (.docx)**, **GEDCOM 5.5.1** i **druku A4**.

## Funkcje aplikacji

1. **Strona główna i Szybki Kreator Drzewa** — natychmiastowe dodanie siebie, mamy i taty z poziomu sekcji powitalnej.
2. **Interaktywne Drzewo Genealogiczne** — widok pokoleniowy (Rodowód / Klepsydra / Lista), powiększanie i przesuwanie, dodawanie rodziców, małżonków i dzieci, pełna edycja biogramów oraz automatyczne dopasowania **Smart Matches**.
3. **Archiwum Historyczne (SuperSearch)** — wyszukiwarka polskich ksiąg metrykalnych, spisów ludności i list pasażerów z możliwością bezpośredniego przypisania aktu do przodka.
4. **Analiza Pochodzenia DNA** — interaktywny podział etniczny, dopasowania genetyczne (cM, procent wspólnego DNA) oraz segmenty chromosomów.
5. **Studio Renowacji Zdjęć** — koloryzacja fotografii czarno-białych, wyostrzanie twarzy, redukcja rys i suwak porównawczy Przed / Po z eksportem obrazu.
6. **Eksport i Dokumenty**:
   - **Zapisz i Otwórz plik JSON** — pełny zrzut drzewa, dopasowań DNA i źródeł z walidacją schematu.
   - **Zapisz do MS Word (`.docx`)** — automatycznie formatowana *Kronika Rodzinna* z tabelą statystyk, biogramami pokoleń, spisem przodków i analizą DNA.
   - **Drukowanie (A4)** — dedykowany widok wydruku dla wykresu drzewa lub pełnej kroniki rodzinnej.
7. **Integracja GitHub i Skrypty Automatyzacji**:
   - Bezpośrednia synchronizacja `data/family-tree.json` z repozytorium GitHub przez REST API z poziomu aplikacji.
   - Ręczne wyzwalanie workflow `deploy.yml` (`workflow_dispatch`) i podgląd ostatnich uruchomień GitHub Actions.

## Automatyzacja GitHub Actions (`deploy.yml`)

Plik `.github/workflows/deploy.yml` uruchamia się automatycznie po każdej synchronizacji (`git push` na gałąź `main` lub `master`) oraz ręcznie (`workflow_dispatch`):

1. Sprawdza typy TypeScript (`npm run lint`).
2. Waliduje spójność genealogiczną pliku `data/family-tree.json` (`npm run tree:validate`).
3. Konwertuje dane do standardu **GEDCOM 5.5.1** (`npm run tree:gedcom`).
4. Generuje raport tabelaryczny w **GitHub Actions Step Summary** (`npm run tree:report`).
5. Automatycznie kompiluje aplikację produkcyjną (`npm run build`).
6. Publikuje gotową stronę na **GitHub Pages** i archiwizuje artefakty (`.zip` z kodem, JSON i `.ged`).

## Skrypty lokalne

```bash
npm run tree:validate   # Sprawdza poprawność dat, płci i powiązań w data/family-tree.json
npm run tree:gedcom     # Eksportuje drzewo do pliku exports/rodzina.ged (GEDCOM 5.5.1)
npm run tree:report     # Drukuje raport statystyczny drzewa w formacie Markdown
npm run github:sync     # Waliduje, kompiluje, commituje i wysyła zmiany do GitHub
```
