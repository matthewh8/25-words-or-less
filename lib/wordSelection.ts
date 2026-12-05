import type { WordDeckId } from './gameMode'

export type WordPools = Record<WordDeckId, string[]>
export type RandomSource = () => number

export function canonicalWord(word: string): string {
  return word.trim().toUpperCase()
}

export function lookupDefinition(word: string, definitions: Record<string, string> | undefined): string {
  if (!definitions) return ''
  return definitions[canonicalWord(word)] ?? definitions[word] ?? ''
}

export function pickDefinitions(words: string[], source: Record<string, string> | undefined): Record<string, string> {
  if (!source) return {}
  const definitions: Record<string, string> = {}
  for (const word of words) {
    const canonical = canonicalWord(word)
    const definition = source[canonical] ?? source[word]
    if (typeof definition === 'string' && definition.trim()) {
      definitions[canonical] = definition.trim()
    }
  }
  return definitions
}

export const FALLBACK_WORD_POOLS: WordPools = {
  bidding: ['ALPHA', 'BRAVO', 'CHARLIE', 'DELTA', 'ECHO', 'FOXTROT', 'GOLF', 'HOTEL'],
  green: ['APPLE', 'BREAD', 'CHAIR', 'DOOR', 'EAGLE', 'FORK', 'GARDEN', 'HOUSE'],
  yellow: ['ARCADE', 'BORDER', 'CANYON', 'DANCER', 'EMPIRE', 'FOSSIL', 'GUITAR', 'HARBOR'],
  red: ['ANALOGY', 'BALANCE', 'CIRCUIT', 'DILEMMA', 'ECLIPSE', 'FICTION', 'GRAVITY', 'HYPOTHESIS'],
  money: ['AIR GUITAR', 'BEACH BONFIRE', 'COSTUME PARTY', 'DANCE BATTLE', 'ESCAPE ROOM', 'FOOD TRUCK', 'GAME DAY', 'HIGH FIVE', 'KARAOKE NIGHT', 'PHOTO BOOTH'],
}

function shuffle<T>(arr: T[], random: RandomSource): T[] {
  const a = [...arr]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    const current = a[i]
    a[i] = a[j]
    a[j] = current
  }
  return a
}

function uniqueWords(pool: string[]): string[] {
  const seen = new Set<string>()
  const words: string[] = []

  for (const raw of pool) {
    const word = raw.trim()
    const key = word.toUpperCase()
    if (!word || seen.has(key)) continue
    seen.add(key)
    words.push(word)
  }

  return words
}

function pickCount(count: number): number {
  if (!Number.isFinite(count)) return 0
  return Math.max(0, Math.floor(count))
}

export function pickWords(
  pool: string[],
  count: number,
  usedWords: string[] = [],
  random: RandomSource = Math.random
): string[] {
  const safeCount = pickCount(count)
  if (safeCount === 0) return []

  const uniquePool = uniqueWords(pool)
  const used = new Set(usedWords.map(w => w.trim().toUpperCase()).filter(Boolean))
  const available = shuffle(uniquePool.filter(w => !used.has(w.toUpperCase())), random)

  if (available.length >= safeCount) return available.slice(0, safeCount)

  const picked = [...available]
  const pickedSet = new Set(picked)
  const recycled = shuffle(uniquePool.filter(w => !pickedSet.has(w)), random)

  return [...picked, ...recycled].slice(0, safeCount)
}

export function pickFromUniquePool(
  pool: readonly string[],
  count: number,
  usedWords: string[] = [],
  random: RandomSource = Math.random
): string[] {
  const safeCount = pickCount(count)
  if (safeCount === 0 || pool.length === 0) return []

  const used = new Set<string>()
  for (let i = 0; i < usedWords.length; i++) {
    const key = usedWords[i].trim().toUpperCase()
    if (key) used.add(key)
  }

  if (pool.length > safeCount * 4 && used.size < pool.length * 0.5) {
    const picked: string[] = []
    const pickedSet = new Set<string>()
    const maxAttempts = safeCount * 16
    for (let attempt = 0; attempt < maxAttempts && picked.length < safeCount; attempt++) {
      const candidate = pool[Math.floor(random() * pool.length)]
      if (used.has(candidate) || pickedSet.has(candidate)) continue
      pickedSet.add(candidate)
      picked.push(candidate)
    }
    if (picked.length === safeCount) return picked
  }

  const available: string[] = []
  for (let i = 0; i < pool.length; i++) {
    if (!used.has(pool[i])) available.push(pool[i])
  }

  if (available.length >= safeCount) {
    const a = available
    for (let i = 0; i < safeCount; i++) {
      const j = i + Math.floor(random() * (a.length - i))
      const tmp = a[i]
      a[i] = a[j]
      a[j] = tmp
    }
    return a.slice(0, safeCount)
  }

  const picked = shuffle(available, random)
  const pickedSet = new Set(picked)
  const remaining: string[] = []
  for (let i = 0; i < pool.length; i++) {
    if (!pickedSet.has(pool[i])) remaining.push(pool[i])
  }
  const needed = safeCount - picked.length
  for (let i = 0; i < needed && i < remaining.length; i++) {
    const j = i + Math.floor(random() * (remaining.length - i))
    const tmp = remaining[i]
    remaining[i] = remaining[j]
    remaining[j] = tmp
    picked.push(remaining[i])
  }

  return picked
}
