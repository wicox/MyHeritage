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

function getParentKey(p: Person, visibleIds: Set<string>): string {
  return p.parentIds
    .filter((id) => visibleIds.has(id))
    .slice()
    .sort()
    .join('|');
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
  const gens = Array.from(new Set(visiblePeople.map((p) => p.generation))).sort((a, b) => a - b);

  // 1. Build spouse-paired units per generation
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

  const unitHasParentKey = (u: LayoutUnit, key: string): boolean =>
    Boolean(key) && u.members.some((m) => getParentKey(m, visibleIds) === key);

  // 2. Build planar-ordered blocks per generation:
  //    For every couple [LeftSpouse, RightSpouse], all sibling chains of LeftSpouse MUST sit on the LEFT,
  //    and all sibling chains of RightSpouse MUST sit on the RIGHT so parent-child lines never form an X!
  const blocksByGen = new Map<number, LayoutUnit[][]>();

  for (const gen of gens) {
    const units = unitsByGen.get(gen) || [];
    const visitedUnits = new Set<string>();
    const blocks: LayoutUnit[][] = [];

    const expandChain = (seed: LayoutUnit): LayoutUnit[] => {
      if (visitedUnits.has(seed.id)) return [];
      visitedUnits.add(seed.id);

      // Single units do not split left/right sides on their own
      if (seed.members.length < 2) {
        return [seed];
      }

      const leftKey = getParentKey(seed.members[0], visibleIds);
      const rightKey = getParentKey(seed.members[1], visibleIds);

      const leftCandidates = leftKey
        ? units.filter((o) => !visitedUnits.has(o.id) && unitHasParentKey(o, leftKey))
        : [];
      leftCandidates.sort((a, b) => {
        const rank = (u: LayoutUnit) => {
          if (u.members.length === 2 && getParentKey(u.members[1], visibleIds) === leftKey) return 0;
          if (u.members.length === 1) return 1;
          return 2;
        };
        return rank(a) - rank(b);
      });

      const leftList: LayoutUnit[] = [];
      for (const lc of leftCandidates) {
        leftList.push(...expandChain(lc));
      }

      const rightCandidates = rightKey
        ? units.filter((o) => !visitedUnits.has(o.id) && unitHasParentKey(o, rightKey))
        : [];
      rightCandidates.sort((a, b) => {
        const rank = (u: LayoutUnit) => {
          if (u.members.length === 2 && getParentKey(u.members[1], visibleIds) === rightKey) return 0;
          if (u.members.length === 1) return 1;
          return 2;
        };
        return rank(a) - rank(b);
      });

      const rightList: LayoutUnit[] = [];
      for (const rc of rightCandidates) {
        rightList.push(...expandChain(rc));
      }

      return [...leftList, seed, ...rightList];
    };

    // Expand couples first so couple-anchored left/right chains lock planar order
    for (const seed of units) {
      if (seed.members.length === 2 && !visitedUnits.has(seed.id)) {
        const block = expandChain(seed);
        if (block.length > 0) blocks.push(block);
      }
    }

    // Group remaining unattached singles by parentKey so siblings stay together as one block
    const remainingSingles = units.filter((u) => !visitedUnits.has(u.id));
    const singleGroupMap = new Map<string, LayoutUnit[]>();
    for (const s of remainingSingles) {
      visitedUnits.add(s.id);
      const pk = getParentKey(s.members[0], visibleIds) || `__standalone_${s.id}`;
      const grp = singleGroupMap.get(pk) || [];
      grp.push(s);
      singleGroupMap.set(pk, grp);
    }
    for (const grp of singleGroupMap.values()) {
      blocks.push(grp);
    }

    blocksByGen.set(gen, blocks);
    unitsByGen.set(gen, blocks.flat());
  }

  // 3. Block-Preserving Bottom-up & Top-down Planar Ordering:
  //    Sort independent blocks across generations by child/parent positions while keeping
  //    each couple-sibling block's internal planar order intact.
  const assignInitialCoordinates = (gen: number) => {
    const units = unitsByGen.get(gen) || [];
    let cursor = CANVAS_PAD_X;
    for (const u of units) {
      u.x = cursor;
      cursor += u.width + UNIT_GAP;
    }
  };

  for (const gen of gens) {
    assignInitialCoordinates(gen);
  }

  const getPersonCenterX = (personId: string): number | null => {
    const u = unitByPersonId.get(personId);
    if (!u) return null;
    return u.x + (memberOffsetInUnit.get(personId) ?? TREE_CARD_W / 2);
  };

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

  const getOwnParentsCardXs = (u: LayoutUnit): number[] => {
    const xs: number[] = [];
    for (const m of u.members) {
      for (const pid of m.parentIds) {
        const cx = getPersonCenterX(pid);
        if (cx !== null) xs.push(cx);
      }
    }
    return xs;
  };

  for (let round = 0; round < 2; round++) {
    // Bottom-up: sort parent blocks by their children's positions
    for (let gi = gens.length - 2; gi >= 0; gi--) {
      const gen = gens[gi];
      const blocks = blocksByGen.get(gen) || [];
      const targetByBlock = new Map<LayoutUnit[], number>();

      blocks.forEach((block, originalIdx) => {
        const childXs = block.flatMap((u) => getOwnChildrenCardXs(u));
        if (childXs.length > 0) {
          targetByBlock.set(block, (Math.min(...childXs) + Math.max(...childXs)) / 2);
        } else {
          targetByBlock.set(block, CANVAS_PAD_X + originalIdx * (TREE_CARD_W * 2));
        }
      });

      blocks.sort((a, b) => (targetByBlock.get(a) ?? 0) - (targetByBlock.get(b) ?? 0));
      blocksByGen.set(gen, blocks);
      unitsByGen.set(gen, blocks.flat());
      assignInitialCoordinates(gen);
    }

    // Top-down: sort child blocks under their parent units
    for (let gi = 1; gi < gens.length; gi++) {
      const gen = gens[gi];
      const blocks = blocksByGen.get(gen) || [];
      const targetByBlock = new Map<LayoutUnit[], number>();

      blocks.forEach((block, originalIdx) => {
        const parentXs = block.flatMap((u) => getOwnParentsCardXs(u));
        if (parentXs.length > 0) {
          targetByBlock.set(block, (Math.min(...parentXs) + Math.max(...parentXs)) / 2);
        } else {
          targetByBlock.set(block, CANVAS_PAD_X + originalIdx * (TREE_CARD_W * 2));
        }
      });

      blocks.sort((a, b) => (targetByBlock.get(a) ?? 0) - (targetByBlock.get(b) ?? 0));
      blocksByGen.set(gen, blocks);
      unitsByGen.set(gen, blocks.flat());
      assignInitialCoordinates(gen);
    }
  }

  // 4. Coordinate Refinement preserving the strict planar unit order (NO reordering that creates X!)
  const resolveOverlapsInOrder = (units: LayoutUnit[]) => {
    if (units.length <= 1) return;
    // Balanced outward spread so middle marriages push both left and right branches equally
    for (let iter = 0; iter < units.length; iter++) {
      let moved = false;
      for (let i = 1; i < units.length; i++) {
        const prev = units[i - 1];
        const curr = units[i];
        const overlap = prev.x + prev.width + UNIT_GAP - curr.x;
        if (overlap > 0.5) {
          prev.x -= overlap / 2;
          curr.x += overlap / 2;
          moved = true;
        }
      }
      if (!moved) break;
    }
    // Strict final pass to guarantee zero card overlap
    for (let i = 1; i < units.length; i++) {
      const prev = units[i - 1];
      const curr = units[i];
      const minX = prev.x + prev.width + UNIT_GAP;
      if (curr.x < minX) {
        curr.x = minX;
      }
    }
  };

  const getUnitCenter = (u: LayoutUnit) => u.x + u.width / 2;

  const getParentPreferredUnitX = (u: LayoutUnit): number | null => {
    const desiredUnitCenters: number[] = [];
    for (const m of u.members) {
      const mParents: number[] = [];
      for (const pid of m.parentIds) {
        const pu = unitByPersonId.get(pid);
        if (pu) {
          mParents.push(
            pu.members.length === 2
              ? getUnitCenter(pu)
              : getPersonCenterX(pid) ?? getUnitCenter(pu)
          );
        }
      }
      if (mParents.length > 0) {
        const avgParent = mParents.reduce((a, b) => a + b, 0) / mParents.length;
        const offset = memberOffsetInUnit.get(m.id) ?? TREE_CARD_W / 2;
        desiredUnitCenters.push(avgParent - offset + u.width / 2);
      }
    }
    if (desiredUnitCenters.length === 0) return null;
    return desiredUnitCenters.reduce((a, b) => a + b, 0) / desiredUnitCenters.length;
  };

  for (let pass = 0; pass < 8; pass++) {
    // Bottom-up: center parents over their own child cards, pushing right/left neighbors cleanly
    for (let gi = gens.length - 2; gi >= 0; gi--) {
      const units = unitsByGen.get(gens[gi]) || [];
      for (const u of units) {
        const childXs = getOwnChildrenCardXs(u);
        if (childXs.length > 0) {
          const minX = Math.min(...childXs);
          const maxX = Math.max(...childXs);
          u.x = (minX + maxX) / 2 - u.width / 2;
        }
      }
      resolveOverlapsInOrder(units);
    }

    // Top-down: align sibling runs symmetrically under their parent units, pushing left/right sides outward
    for (let gi = 1; gi < gens.length; gi++) {
      const units = unitsByGen.get(gens[gi]) || [];
      let i = 0;
      while (i < units.length) {
        const u = units[i];
        const pk = u.members.length === 1 ? getParentKey(u.members[0], visibleIds) : '';
        if (pk) {
          let j = i + 1;
          while (
            j < units.length &&
            units[j].members.length === 1 &&
            getParentKey(units[j].members[0], visibleIds) === pk
          ) {
            j++;
          }
          const run = units.slice(i, j);
          const prefCenter = getParentPreferredUnitX(run[0]);
          if (prefCenter !== null) {
            const totalW =
              run.reduce((sum, item) => sum + item.width, 0) + (run.length - 1) * UNIT_GAP;
            let cursor = prefCenter - totalW / 2;
            for (const item of run) {
              item.x = cursor;
              cursor += item.width + UNIT_GAP;
            }
          }
          i = j;
        } else {
          const prefCenter = getParentPreferredUnitX(u);
          if (prefCenter !== null) {
            u.x = prefCenter - u.width / 2;
          }
          i++;
        }
      }
      resolveOverlapsInOrder(units);
    }
  }

  // Center each generation row cleanly relative to canvas origin (no negative X)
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

  // Stagger horizontal busY rails slightly per parent couple so unrelated branches stay visually distinct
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
