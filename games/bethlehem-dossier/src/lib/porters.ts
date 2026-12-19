// The same porters travel with the caravan on each watch. Seals and cargo vary.
const porters: Record<string, string> = {
  "CHEST-1": "Neri", "CHEST-2": "Tamar", "CHEST-3": "Joel",
  "CHEST-4": "Mara", "CHEST-5": "Levi", "CHEST-6": "Ruth"
};

export function porterFor(chestId: string) {
  return porters[chestId] ?? chestId;
}
