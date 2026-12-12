import { Person } from '../types/genealogy';

export const TREE_CARD_W = 224;
export const TREE_CARD_H = 78;
export const SPOUSE_GAP = 22;
export const UNIT_GAP = 32;
export const GEN_STEP_Y = 148;
export const CANVAS_PAD_X = 56;
export const CANVAS_PAD_Y = 44;

export interface PositionedCard {
  person: Person;
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface SpouseEdge {
  id: string;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  midX: number;
  midY: number;
}

export interface ParentChildEdge {
  id: string;
  path: string;
}

export interface TreeLayoutResult {
  cards: PositionedCard[];
  spouseEdges: SpouseEdge[];
  parentChildEdges: ParentChildEdge[];
  canvasWidth: number;
  canvasHeight: number;
}

interface LayoutUnit {
  id: string;
  members: Person[];
  generation: number;
  width: number;
  x: number;
}

function getUnitWidth(count: number): number {
  return count === 2 ? TREE_CARD_W * 2 + SPOUSE_GAP : TREE_CARD_W;
}

export function computeTreeLayout(
  allPeople: Person[],
  visiblePeople: Person[]
): TreeLayoutResult {
  if (visiblePeople.length === 0) {
    return {
      cards: [],
      spouseEdges: [],
      parentChildEdges: [],
      canvasWidth: 800,
      canvasHeight: 420,
    };
  }

  const visibleIds = new Set(visiblePeople.map((p) => p.id));
  const personById = new Map(visiblePeople.map((p) => [p.id, p]));
  const gens = Array.from(new Set(visiblePeople.map((p) => p.generation))).sort((a, b) => a - b);

  // Build spouse-paired units per generation
  const unitsByGen = new Map<number, LayoutUnit[]>();
  const unitByPersonId = new Map<string, LayoutUnit>();
  const visited = new Set<string>();

  for (const gen of gens) {
    const genPeople = visiblePeople.filter((p) => p.generation === gen);
    const units: LayoutUnit[] = [];

    for (const p of genPeople) {
      if (visited.has(p.id)) continue;
      visited.add(p.id);

      const spouseId = p.spouseIds.find(
        (sid) =>
          visibleIds.has(sid) &&
          !visited.has(sid) &&
          personById.get(sid)?.generation === gen
      );

      let members: Person[] = [p];
      if (spouseId) {
        const spouse = personById.get(spouseId)!;
        visited.add(spouse.id);
        // Place male left, female right (classic MyHeritage ordering)
        members = p.gender === 'M' || spouse.gender === 'F' ? [p, spouse] : [spouse, p];
      }

      const unit: LayoutUnit = {
        id: members.map((m) => m.id).join('__'),
        members,
        generation: gen,
        width: getUnitWidth(members.length),
        x: 0,
      };

      units.push(unit);
      members.forEach((m) => unitByPersonId.set(m.id, unit));
    }

    unitsByGen.set(gen, units);
  }

  // Initial left-to-right placement per generation
  for (const gen of gens) {
    const units = unitsByGen.get(gen) || [];
    let cursor = CANVAS_PAD_X;
    for (const u of units) {
      u.x = cursor;
      cursor += u.width + UNIT_GAP;
    }
  }

  const getUnitCenter = (u: LayoutUnit) => u.x + u.width / 2;

  const getChildrenUnits = (u: LayoutUnit): LayoutUnit[] => {
    const memberIds = new Set(u.members.map((m) => m.id));
    const childUnits = new Set<LayoutUnit>();
    for (const p of visiblePeople) {
      if (p.generation === u.generation + 1 && p.parentIds.some((pid) => memberIds.has(pid))) {
        const cu = unitByPersonId.get(p.id);
        if (cu) childUnits.add(cu);
      }
    }
    return Array.from(childUnits);
  };

  const getParentPreferredX = (u: LayoutUnit): number | null => {
    const xs: number[] = [];
    for (const m of u.members) {
      for (const pid of m.parentIds) {
        const pu = unitByPersonId.get(pid);
        if (pu) {
          // Point directly to parent card center or couple midpoint
          if (pu.members.length === 2) {
            xs.push(getUnitCenter(pu));
          } else {
            xs.push(pu.x + TREE_CARD_W / 2);
          }
        }
      }
    }
    if (xs.length === 0) return null;
    return xs.reduce((a, b) => a + b, 0) / xs.length;
  };

  const resolveOverlaps = (units: LayoutUnit[]) => {
    units.sort((a, b) => a.x - b.x);
    for (let i = 1; i < units.length; i++) {
      const prev = units[i - 1];
      const curr = units[i];
      const minX = prev.x + prev.width + UNIT_GAP;
      if (curr.x < minX) {
        curr.x = minX;
      }
    }
  };

  // Iterative barycenter alignment (bottom-up & top-down)
  for (let pass = 0; pass < 5; pass++) {
    // Bottom-up: center parents over their children
    for (let gi = gens.length - 2; gi >= 0; gi--) {
      const units = unitsByGen.get(gens[gi]) || [];
      for (const u of units) {
        const children = getChildrenUnits(u);
        if (children.length > 0) {
          const minChildCenter = Math.min(...children.map(getUnitCenter));
          const maxChildCenter = Math.max(...children.map(getUnitCenter));
          const targetCenter = (minChildCenter + maxChildCenter) / 2;
          u.x = targetCenter - u.width / 2;
        }
      }
      resolveOverlaps(units);
    }

    // Top-down: center children under their parents
    for (let gi = 1; gi < gens.length; gi++) {
      const units = unitsByGen.get(gens[gi]) || [];
      for (const u of units) {
        const pref = getParentPreferredX(u);
        if (pref !== null) {
          u.x = pref - u.width / 2;
        }
      }
      resolveOverlaps(units);
    }
  }

  // Normalize minX so everything starts cleanly at CANVAS_PAD_X
  let globalMinX = Infinity;
  let globalMaxX = 0;
  for (const gen of gens) {
    for (const u of unitsByGen.get(gen) || []) {
      globalMinX = Math.min(globalMinX, u.x);
      globalMaxX = Math.max(globalMaxX, u.x + u.width);
    }
  }
  const shiftX = Number.isFinite(globalMinX) ? CANVAS_PAD_X - globalMinX : 0;

  const cards: PositionedCard[] = [];
  const cardByPersonId = new Map<string, PositionedCard>();
  const spouseEdges: SpouseEdge[] = [];

  gens.forEach((gen, genIndex) => {
    const y = CANVAS_PAD_Y + genIndex * GEN_STEP_Y;
    const units = unitsByGen.get(gen) || [];

    for (const u of units) {
      const ux = u.x + shiftX;
      u.members.forEach((member, idx) => {
        const cx = ux + idx * (TREE_CARD_W + SPOUSE_GAP);
        const card: PositionedCard = {
          person: member,
          x: cx,
          y,
          width: TREE_CARD_W,
          height: TREE_CARD_H,
        };
        cards.push(card);
        cardByPersonId.set(member.id, card);
      });

      if (u.members.length === 2) {
        const leftCard = cardByPersonId.get(u.members[0].id)!;
        const rightCard = cardByPersonId.get(u.members[1].id)!;
        const x1 = leftCard.x + TREE_CARD_W;
        const x2 = rightCard.x;
        const yMid = y + TREE_CARD_H / 2;
        spouseEdges.push({
          id: `spouse_${u.id}`,
          x1,
          y1: yMid,
          x2,
          y2: yMid,
          midX: (x1 + x2) / 2,
          midY: yMid,
        });
      }
    }
  });

  // Build curved MyHeritage parent-child SVG connectors
  const parentChildEdges: ParentChildEdge[] = [];

  for (const child of visiblePeople) {
    const childCard = cardByPersonId.get(child.id);
    if (!childCard) continue;

    const visibleParents = child.parentIds
      .map((pid) => cardByPersonId.get(pid))
      .filter((c): c is PositionedCard => Boolean(c));

    if (visibleParents.length === 0) continue;

    let originX: number;
    let originY: number;

    if (visibleParents.length >= 2) {
      const p1 = visibleParents[0];
      const p2 = visibleParents[1];
      const sameUnit =
        p1.y === p2.y && Math.abs(Math.abs(p1.x - p2.x) - (TREE_CARD_W + SPOUSE_GAP)) < 4;

      if (sameUnit) {
        const left = p1.x < p2.x ? p1 : p2;
        const right = p1.x < p2.x ? p2 : p1;
        originX = (left.x + TREE_CARD_W + right.x) / 2;
        originY = left.y + TREE_CARD_H / 2;
      } else {
        originX = (p1.x + TREE_CARD_W / 2 + p2.x + TREE_CARD_W / 2) / 2;
        originY = Math.max(p1.y, p2.y) + TREE_CARD_H;
      }
    } else {
      const p1 = visibleParents[0];
      originX = p1.x + TREE_CARD_W / 2;
      originY = p1.y + TREE_CARD_H;
    }

    const targetX = childCard.x + TREE_CARD_W / 2;
    const targetY = childCard.y;
    const busY = childCard.y - (GEN_STEP_Y - TREE_CARD_H) / 2;

    let path: string;
    const dx = targetX - originX;
    if (Math.abs(dx) < 2) {
      path = `M ${originX} ${originY} L ${targetX} ${targetY}`;
    } else {
      const r = Math.min(14, Math.abs(dx) / 2, Math.abs(busY - originY) / 2, (targetY - busY) / 2);
      const dir = dx > 0 ? 1 : -1;
      path = [
        `M ${originX} ${originY}`,
        `L ${originX} ${busY - r}`,
        `Q ${originX} ${busY} ${originX + dir * r} ${busY}`,
        `L ${targetX - dir * r} ${busY}`,
        `Q ${targetX} ${busY} ${targetX} ${busY + r}`,
        `L ${targetX} ${targetY}`,
      ].join(' ');
    }

    parentChildEdges.push({
      id: `pc_${child.id}`,
      path,
    });
  }

  // Add subtle cross-generation spouse lines if spouses happen to be in different units
  void allPeople;

  const canvasWidth = Math.max(880, globalMaxX + shiftX + CANVAS_PAD_X);
  const canvasHeight = Math.max(460, CANVAS_PAD_Y * 2 + gens.length * GEN_STEP_Y - (GEN_STEP_Y - TREE_CARD_H));

  return {
    cards,
    spouseEdges,
    parentChildEdges,
    canvasWidth,
    canvasHeight,
  };
}
