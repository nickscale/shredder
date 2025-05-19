
export interface WordEntry {
  text: string; // The word as placed in the grid (uppercase, letters-only)
  originalText: string; // The word as processed by page.tsx (uppercase, letters-only, for list & tracking)
  start: { r: number; c: number };
  end: { r: number; c: number };
  direction: string; // For debugging or specific highlighting
}

export interface PuzzleGenerationResult {
  grid: string[][];
  placedWords: WordEntry[];
  unplacedWords: string[];
}

const PREFERRED_DIRECTIONS = [
  { name: 'H_LR', dr: 0, dc: 1 },    // Horizontal Left-to-Right
  { name: 'V_TB', dr: 1, dc: 0 },    // Vertical Top-to-Bottom
  { name: 'D_TLBR', dr: 1, dc: 1 },  // Diagonal TopLeft-to-BottomRight
  // { name: 'D_TRBL', dr: 1, dc: -1 }, // Diagonal TopRight-to-BottomLeft - Temporarily removed for simplicity, can be added back
];


const ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ"; // Filler characters remain letters

function getRandomLetter(): string {
  return ALPHABET[Math.floor(Math.random() * ALPHABET.length)];
}

function canPlaceWord(
  grid: (string | null)[][],
  word: string,
  r: number,
  c: number,
  direction: { dr: number; dc: number }
): boolean {
  const gridSize = grid.length;
  for (let i = 0; i < word.length; i++) {
    const nr = r + i * direction.dr;
    const nc = c + i * direction.dc;

    if (nr < 0 || nr >= gridSize || nc < 0 || nc >= gridSize) {
      return false; // Out of bounds
    }
    if (grid[nr][nc] !== null && grid[nr][nc] !== word[i]) {
      return false; // Collision with a different letter
    }
  }
  return true;
}

function placeWordInGrid(
  grid: (string | null)[][],
  word: string,
  r: number,
  c: number,
  direction: { dr: number; dc: number }
): void {
  for (let i = 0; i < word.length; i++) {
    grid[r + i * direction.dr][c + i * direction.dc] = word[i];
  }
}

export function generatePuzzle(
  words: string[],
  minWordLength = 4,
  maxAttemptsPerWord = 100
): PuzzleGenerationResult {
  const validWords = words
    .map(w => w.toUpperCase().replace(/[^A-Z]/g, ''))
    .filter(w => w.length >= minWordLength)
    .sort((a, b) => b.length - a.length);

  if (validWords.length === 0) {
    return { grid: [], placedWords: [], unplacedWords: words };
  }

  const longestWordLength = validWords[0].length;
  
  // New calculation for potentially smaller grid
  const totalLetters = validWords.reduce((sum, word) => sum + word.length, 0);
  // Grid must be large enough for the longest word, plus a minimal buffer
  const estimatedSizeForLongestWord = longestWordLength + 1; 
  // Estimate size based on total letters. The factor 1.6 is heuristic: sqrt(totalLetters * (1/density_factor)).
  // Assumes words might effectively occupy around 60-65% of cells if letters could be perfectly packed.
  // A smaller factor makes the grid tighter.
  const estimatedSizeFromDensity = Math.ceil(Math.sqrt(totalLetters * 1.6)); 
  
  const gridSize = Math.max(
    8, // A smaller absolute minimum grid size (e.g., for few short words)
    estimatedSizeForLongestWord, 
    estimatedSizeFromDensity
  );
  
  const grid: (string | null)[][] = Array(gridSize)
    .fill(null)
    .map(() => Array(gridSize).fill(null));

  const placedWordsEntries: WordEntry[] = [];
  const unplacedWords: string[] = [];

  for (const processedWord of validWords) {
    let placed = false;
    const wordToPlace = processedWord;
    const directionsShuffledForThisWord = [...PREFERRED_DIRECTIONS].sort(() => Math.random() - 0.5);

    for (const direction of directionsShuffledForThisWord) {
      const attemptsPerDirection = Math.ceil(maxAttemptsPerWord / PREFERRED_DIRECTIONS.length);
      
      for (let attempt = 0; attempt < attemptsPerDirection; attempt++) {
        let rMin = 0, rMax = gridSize - 1;
        if (direction.dr > 0) { 
          rMax = gridSize - wordToPlace.length;
        } else if (direction.dr < 0) { 
          rMin = wordToPlace.length - 1;
        }

        let cMin = 0, cMax = gridSize - 1;
        if (direction.dc > 0) { 
          cMax = gridSize - wordToPlace.length;
        } else if (direction.dc < 0) { 
          cMin = wordToPlace.length - 1;
        }
        
        if (rMin > rMax || cMin > cMax) {
          break; 
        }

        const r = Math.floor(Math.random() * (rMax - rMin + 1)) + rMin;
        const c = Math.floor(Math.random() * (cMax - cMin + 1)) + cMin;
        
        if (canPlaceWord(grid, wordToPlace, r, c, direction)) {
          placeWordInGrid(grid, wordToPlace, r, c, direction);
          placedWordsEntries.push({
            text: wordToPlace,
            originalText: processedWord,
            start: { r, c },
            end: {
              r: r + (wordToPlace.length - 1) * direction.dr,
              c: c + (wordToPlace.length - 1) * direction.dc,
            },
            direction: direction.name,
          });
          placed = true;
          break; 
        }
      }
      if (placed) {
        break; 
      }
    }
    if (!placed) {
      unplacedWords.push(processedWord);
    }
  }

  const finalGrid = grid.map(row =>
    row.map(cell => cell === null ? getRandomLetter() : cell)
  );

  return { grid: finalGrid, placedWords: placedWordsEntries, unplacedWords };
}
