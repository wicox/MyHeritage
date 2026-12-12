import { Person } from '../types/genealogy';

export const TREE_CARD_W = 224;
export const TREE_CARD_H = 78;
export const SPOUSE_GAP = 22;
export const UNIT_GAP = 34;
export const GEN_STEP_Y = 154;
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

  const gens = Array.from(new Set(visiblePeople.map((p) => p.generation))).sort((a, b) => a - b);

  // Build spouse-paired units per generation
  const unitsByGen = new Map<number, LayoutUnit[]>();
  const unitByPersonId = new Map<string, LayoutUnit>();
  const memberOffsetInUnit = new Map<string, number>();
  const visited = new Set<string>();

  for (const gen of gens) {
    const genPeople = visiblePeople.filter((p) => p.generation === gen);
    const units: LayoutUnit[] = [];

    for (const p of genPeople) {
      if (visited.has(p.id)) continue;
      visited.add(p.id);

      const spouse = genPeople.find(
        (other) =>
          other.id !== p.id &&
          !visited.has(other.id) &&
          (p.spouseIds.includes(other.id) || other.spouseIds.includes(p.id))
      );

      let members: Person[] = [p];
      if (spouse) {
        visited.add(spouse.id);
        // Classic MyHeritage ordering: male left, female right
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
      members.forEach((m, idx) => {
        unitByPersonId.set(m.id, unit);
        memberOffsetInUnit.set(m.id, idx * (TREE_CARD_W + SPOUSE_GAP) + TREE_CARD_W / 2);
      });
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

  const getPersonCenterX = (personId: string): number | null => {
    const u = unitByPersonId.get(personId);
    if (!u) return null;
    return u.x + (memberOffsetInUnit.get(personId) ?? TREE_CARD_W / 2);
  };

  const getUnitCenter = (u: LayoutUnit) => u.x + u.width / 2;

  // Center parents directly over their own child CARDS (not entire spouse unit of the child)
  const getOwnChildrenCardXs = (u: LayoutUnit): number[] => {
    const memberIds = new Set(u.members.map((m) => m.id));
    const xs: number[] = [];
    for (const p of visiblePeople) {
      if (p.generation === u.generation + 1 && p.parentIds.some((pid) => memberIds.has(pid))) {
        const cx = getPersonCenterX(p.id);
        if (cx !== null) xs.push(cx);
      }
    }
    return xs;
  };

  // For a child unit, compute preferred center X from its parents' positions.
  // If a spouse unit has two members with different parents, member 0 pulls from left and member 1 from right.
  const getParentPreferredUnitX = (u: LayoutUnit): number | null => {
    const parentCenters: number[] = [];
    for (const m of u.members) {
      const mParents: number[] = [];
      for (const pid of m.parentIds) {
        const pu = unitByPersonId.get(pid);
        if (pu) {
          mParents.push(pu.members.length === 2 ? getUnitCenter(pu) : getPersonCenterX(pid) ?? getUnitCenter(pu));
        }
      }
      if (mParents.length > 0) {
        const avgParent = mParents.reduce((a, b) => a + b, 0) / mParents.length;
        // Adjust for member's horizontal offset inside the unit so unit centers properly
        const offset = memberOffsetInUnit.get(m.id) ?? TREE_CARD_W / 2;
        parentCenters.push(avgParent - offset + u.width / 2);
      }
    }
    if (parentCenters.length === 0) return null;
    return parentCenters.reduce((a, b) => a + b, 0) / parentCenters.length;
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

  // Iterative alignment passes (bottom-up then top-down) using exact child card positions
  for (let pass = 0; pass < 8; pass++) {
    // Bottom-up: align parent units over their actual child cards
    for (let gi = gens.length - 2; gi >= 0; gi--) {
      const units = unitsByGen.get(gens[gi]) || [];
      for (const u of units) {
        const childXs = getOwnChildrenCardXs(u);
        if (childXs.length > 0) {
          const minX = Math.min(...childXs);
          const maxX = Math.max(...childXs);
          const targetCenter = (minX + maxX) / 2;
          u.x = targetCenter - u.width / 2;
        }
      }
      resolveOverlaps(units);
    }

    // Top-down: align child units under their parent units
    for (let gi = 1; gi < gens.length; gi++) {
      const units = unitsByGen.get(gens[gi]) || [];
      for (const u of units) {
        const prefCenter = getParentPreferredUnitX(u);
        if (prefCenter !== null) {
          u.x = prefCenter - u.width / 2;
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

  // Assign distinct horizontal busY rail offsets per parent couple inside each generation gap
  // so two unrelated families never visually merge their horizontal connector lines!
  const familyKeyOrderByChildGen = new Map<number, string[]>();
  for (const child of visiblePeople) {
    const childCard = cardByPersonId.get(child.id);
    if (!childCard) continue;
    const visibleParentIds = child.parentIds
      .filter((pid) => cardByPersonId.has(pid))
      .sort();
    if (visibleParentIds.length === 0) continue;

    const famKey = visibleParentIds.join('|');
    const list = familyKeyOrderByChildGen.get(child.generation) || [];
    if (!list.includes(famKey)) {
      list.push(famKey);
      familyKeyOrderByChildGen.set(child.generation, list);
    }
  }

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

    const famKey = visibleParents
      .map((c) => c.person.id)
      .sort()
      .join('|');
    const famList = familyKeyOrderByChildGen.get(child.generation) || [famKey];
    const famIdx = famList.indexOf(famKey);
    const totalFams = famList.length;
    const staggerOffset =
      totalFams > 1 ? (famIdx - (totalFams - 1) / 2) * 10 : 0;

    const baseBusY = childCard.y - (GEN_STEP_Y - TREE_CARD_H) / 2;
    const busY = Math.max(
      originY + 14,
      Math.min(targetY - 14, baseBusY + staggerOffset)
    );

    let path: string;
    const dx = targetX - originX;
    if (Math.abs(dx) < 2) {
      path = `M ${originX} ${originY} L ${targetX} ${targetY}`;
    } else {
      const r = Math.min(
        13,
        Math.abs(dx) / 2,
        Math.max(4, (busY - originY) / 2),
        Math.max(4, (targetY - busY) / 2)
      );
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

  void allPeople;

  const canvasWidth = Math.max(880, globalMaxX + shiftX + CANVAS_PAD_X);
  const canvasHeight = Math.max(
    460,
    CANVAS_PAD_Y * 2 + gens.length * GEN_STEP_Y - (GEN_STEP_Y - TREE_CARD_H)
  );

  return {
    cards,
    spouseEdges,
    parentChildEdges,
    canvasWidth,
    canvasHeight,
  };
}
