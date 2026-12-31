// Pure allocation logic. The caller must lock and commit inventory atomically.
function canComplete(people, gifts) {
  if (gifts.length < people.length) return false;
  const owners = new Map();
  function place(person, visited) {
    for (const gift of gifts) {
      if (gift.ownerId === person.id || visited.has(gift.id)) continue;
      visited.add(gift.id);
      const previous = owners.get(gift.id);
      if (!previous || place(previous, visited)) {
        owners.set(gift.id, person);
        return true;
      }
    }
    return false;
  }
  return people.every((person) => place(person, new Set()));
}

export function eligibleGifts(people, gifts, personId) {
  if (!people.some((person) => person.id === personId)) throw new Error('Recipient is not waiting');
  const remaining = people.filter((person) => person.id !== personId);
  return gifts.filter((gift) => gift.ownerId !== personId &&
    canComplete(remaining, gifts.filter((other) => other.id !== gift.id)));
}

export function pickAssignment(people, gifts, randomInt) {
  if (!people.length) throw new Error('No participants are waiting');
  if (new Set(people.map((p) => p.id)).size !== people.length ||
      new Set(gifts.map((g) => g.id)).size !== gifts.length) throw new Error('Duplicate IDs');
  if (!canComplete(people, gifts)) throw new Error('No valid complete assignment');
  const person = people[randomInt(people.length)];
  const candidates = eligibleGifts(people, gifts, person.id);
  return { person, gift: candidates[randomInt(candidates.length)] };
}
