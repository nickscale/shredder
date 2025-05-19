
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
  const gridSize = Math.max(
    10, 
    longestWordLength + 2, 
    Math.ceil(Math.sqrt(validWords.length * longestWordLength * 0.8)) + 3 
  );
  
  const grid: (string | null)[][] = Array(gridSize)
    .fill(null)
    .map(() => Array(gridSize).fill(null));

  const placedWordsEntries: WordEntry[] = [];
  const unplacedWords: string[] = [];

  for (const processedWord of validWords) {
    let placed = false;
    const wordToPlace = processedWord; 
    // Shuffle directions for each word to ensure variety in attempts
    const directionsShuffledForThisWord = [...PREFERRED_DIRECTIONS].sort(() => Math.random() - 0.5);

    for (const direction of directionsShuffledForThisWord) {
      // Allocate a portion of attempts for this specific direction
      const attemptsPerDirection = Math.ceil(maxAttemptsPerWord / PREFERRED_DIRECTIONS.length);
      
      for (let attempt = 0; attempt < attemptsPerDirection; attempt++) {
        // Determine valid starting row range based on direction
        let rMin = 0, rMax = gridSize - 1;
        if (direction.dr > 0) { // Word extends downwards
          rMax = gridSize - wordToPlace.length;
        } else if (direction.dr < 0) { // Word extends upwards (not currently in PREFERRED_DIRECTIONS)
          rMin = wordToPlace.length - 1;
        }

        // Determine valid starting column range based on direction
        let cMin = 0, cMax = gridSize - 1;
        if (direction.dc > 0) { // Word extends to the right
          cMax = gridSize - wordToPlace.length;
        } else if (direction.dc < 0) { // Word extends to the left (not currently in PREFERRED_DIRECTIONS)
          cMin = wordToPlace.length - 1;
        }
        
        // If the word cannot fit in this direction (e.g., word longer than adjusted grid dimension for this direction)
        if (rMin > rMax || cMin > cMax) {
          break; // No point in trying more attempts for this direction if it fundamentally doesn't fit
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
          break; // Word placed, break from attempts for this direction
        }
      }
      if (placed) {
        break; // Word placed, break from trying other directions for this word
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
