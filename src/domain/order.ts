import { isBoardStatus, type Idea } from './idea';

export type MoveTarget = { before: string } | { after: string };
export type MoveStep = 'prev' | 'next' | 'first' | 'last';

const REORDER_STEP = 1000;

/** Strefa: przypięte (pinnedAt !== null) albo zwykłe. */
export function isSameBoardZone(a: Idea, b: Idea): boolean {
  return (a.pinnedAt !== null) === (b.pinnedAt !== null);
}

/** Klucz w strefie: pinnedAt dla przypiętych, rank ?? createdAt dla zwykłych. */
export function boardKey(idea: Idea): number {
  return idea.pinnedAt !== null ? idea.pinnedAt : (idea.rank ?? idea.createdAt);
}

/** Kolejność tablicy: przypięte przed zwykłymi; w strefie boardKey malejąco; remis → id rosnąco. Nowa tablica, wejście nietknięte. */
export function sortForBoard(ideas: readonly Idea[]): Idea[] {
  return [...ideas].sort((a, b) => {
    const aPinned = a.pinnedAt !== null ? 1 : 0;
    const bPinned = b.pinnedAt !== null ? 1 : 0;
    if (aPinned !== bPinned) {
      return bPinned - aPinned;
    }

    const keyDiff = boardKey(b) - boardKey(a);
    if (keyDiff !== 0) {
      return keyDiff;
    }

    if (a.id < b.id) {
      return -1;
    }
    if (a.id > b.id) {
      return 1;
    }
    return 0;
  });
}

function withZoneKey(idea: Idea, key: number, now: number): Idea {
  if (idea.pinnedAt !== null) {
    return { ...idea, pinnedAt: key, updatedAt: now };
  }
  return { ...idea, rank: key, updatedAt: now };
}

/** Pomysły do zapisania po przeniesieniu `id` przed/za kotwicę; [] = brak zmiany. */
export function moveIdea(
  ideas: readonly Idea[],
  id: string,
  target: MoveTarget,
  now: number,
): Idea[] {
  const anchorId = 'before' in target ? target.before : target.after;
  const moved = ideas.find((idea) => idea.id === id);
  const anchor = ideas.find((idea) => idea.id === anchorId);

  if (
    moved === undefined ||
    anchor === undefined ||
    moved.id === anchor.id ||
    !isBoardStatus(moved.status) ||
    !isBoardStatus(anchor.status) ||
    !isSameBoardZone(moved, anchor)
  ) {
    return [];
  }

  const zone = sortForBoard(
    ideas.filter((idea) => isBoardStatus(idea.status) && isSameBoardZone(idea, moved)),
  );
  const currentIndex = zone.findIndex((idea) => idea.id === moved.id);
  const others = zone.filter((idea) => idea.id !== moved.id);
  const anchorIndex = others.findIndex((idea) => idea.id === anchor.id);
  if (currentIndex === -1 || anchorIndex === -1) {
    return [];
  }

  const insertIndex = 'before' in target ? anchorIndex : anchorIndex + 1;
  if (insertIndex === currentIndex) {
    return [];
  }

  const upper = insertIndex > 0 ? others[insertIndex - 1] : undefined;
  const lower = insertIndex < others.length ? others[insertIndex] : undefined;

  let newKey: number;
  if (upper === undefined) {
    newKey = Math.max(now, boardKey(lower!) + 1);
  } else if (lower === undefined) {
    newKey = boardKey(upper) - REORDER_STEP;
  } else {
    newKey = (boardKey(upper) + boardKey(lower)) / 2;
  }

  const strictlyBetween =
    Number.isFinite(newKey) &&
    (upper === undefined || newKey < boardKey(upper)) &&
    (lower === undefined || newKey > boardKey(lower));

  if (strictlyBetween) {
    return [withZoneKey(moved, newKey, now)];
  }

  const reordered = [...others.slice(0, insertIndex), moved, ...others.slice(insertIndex)];
  const top = Math.max(now, boardKey(reordered[0]!));
  const changed: Idea[] = [];

  for (let i = 0; i < reordered.length; i += 1) {
    const item = reordered[i]!;
    const key = top - i * REORDER_STEP;
    if (boardKey(item) !== key) {
      changed.push(withZoneKey(item, key, now));
    }
  }

  return changed;
}

/** Cel upuszczenia karty `draggedId` na kartę `overId` w kolejności `orderedIds` (widoczne karty jednej strefy). */
export function targetForDrop(
  orderedIds: readonly string[],
  draggedId: string,
  overId: string,
): MoveTarget | null {
  if (draggedId === overId) {
    return null;
  }
  const dragIndex = orderedIds.indexOf(draggedId);
  const overIndex = orderedIds.indexOf(overId);
  if (dragIndex === -1 || overIndex === -1) {
    return null;
  }
  return overIndex > dragIndex ? { after: overId } : { before: overId };
}

/** Cel kroku klawiatury w kolejności `orderedIds` (widoczne karty jednej strefy). */
export function targetForStep(
  orderedIds: readonly string[],
  id: string,
  step: MoveStep,
): MoveTarget | null {
  const index = orderedIds.indexOf(id);
  if (index === -1 || orderedIds.length < 2) {
    return null;
  }

  switch (step) {
    case 'prev':
      return index > 0 ? { before: orderedIds[index - 1]! } : null;
    case 'next':
      return index < orderedIds.length - 1 ? { after: orderedIds[index + 1]! } : null;
    case 'first':
      return index > 0 ? { before: orderedIds[0]! } : null;
    case 'last':
      return index < orderedIds.length - 1 ? { after: orderedIds[orderedIds.length - 1]! } : null;
  }
}
