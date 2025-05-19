
export interface WordEntry {
  text: string;
  originalText: string;
  start: { r: number; c: number };
  end: { r: number; c: number };
  direction: string; // For debugging or specific highlighting
}

export interface PuzzleGenerationResult {
  grid: string[][];
  placedWords: WordEntry[];
  unplacedWords: string[];
}

const FORWARD_DIRECTIONS = [
  { name: 'H_LR', dr: 0, dc: 1 },    // Horizontal Left-to-Right
  { name: 'V_TB', dr: 1, dc: 0 },    // Vertical Top-to-Bottom
  { name: 'D_TLBR', dr: 1, dc: 1 },  // Diagonal TopLeft-to-BottomRight
  { name: 'D_TRBL', dr: 1, dc: -1 }  // Diagonal TopRight-to-BottomLeft (row increases, col decreases)
];


const ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ"; // Filler characters remain letters for now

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
      return false; // Collision with a different letter/number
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
  minWordLength = 3,
  maxAttemptsPerWord = 100
): PuzzleGenerationResult {
  const validWords = words
    .map(w => w.toUpperCase().replace(/[^A-Z0-9]/g, '')) // Allow alphanumeric words
    .filter(w => w.length >= minWordLength)
    .sort((a, b) => b.length - a.length); // Place longest words first

  if (validWords.length === 0) {
    return { grid: [], placedWords: [], unplacedWords: words };
  }

  const longestWordLength = validWords[0].length;
  const gridSize = Math.max(
    10, 
    longestWordLength + 2, 
    Math.ceil(Math.sqrt(validWords.length * longestWordLength * 0.8)) + 3 // Heuristic, adjust as needed
  );
  
  const grid: (string | null)[][] = Array(gridSize)
    .fill(null)
    .map(() => Array(gridSize).fill(null));

  const placedWords: WordEntry[] = [];
  const unplacedWords: string[] = [];

  // Shuffle directions to try them in random order
  const shuffledDirections = [...FORWARD_DIRECTIONS].sort(() => Math.random() - 0.5);

  for (const originalWord of validWords) {
    let placed = false;
    for (let attempt = 0; attempt < maxAttemptsPerWord; attempt++) {
      const direction = shuffledDirections[attempt % shuffledDirections.length];
      const wordToPlace = originalWord; 

      // Calculate valid starting positions
      let r_start_range = [0, gridSize -1];
      let c_start_range = [0, gridSize -1];

      if (direction.dr === 1) r_start_range[1] = gridSize - wordToPlace.length;
      // No need to check for direction.dr === -1 with FORWARD_DIRECTIONS
      if (direction.dc === 1) c_start_range[1] = gridSize - wordToPlace.length;
      if (direction.dc === -1) c_start_range[0] = wordToPlace.length - 1; 
      
      const r = Math.floor(Math.random() * (r_start_range[1] - r_start_range[0] + 1)) + r_start_range[0];
      const c = Math.floor(Math.random() * (c_start_range[1] - c_start_range[0] + 1)) + c_start_range[0];
      
      if (canPlaceWord(grid, wordToPlace, r, c, direction)) {
        placeWordInGrid(grid, wordToPlace, r, c, direction);
        placedWords.push({
          text: wordToPlace, // This is already the processed (e.g. uppercase, alphanumeric) word
          originalText: words.find(w => w.toUpperCase().replace(/[^A-Z0-9]/g, '') === wordToPlace) || wordToPlace, // Try to find original casing, fallback to processed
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
    if (!placed) {
      unplacedWords.push(originalWord); // Store the processed word if it couldn't be placed
    }
  }

  const finalGrid = grid.map(row =>
    row.map(cell => cell === null ? getRandomLetter() : cell)
  );

  // Ensure originalText in placedWords correctly reflects the input words to page.tsx
  // The 'words' array passed to generatePuzzle is already processed by page.tsx (uppercase, alphanumeric)
  // So, originalWord in this context IS the processed word.
  // We need to ensure the `originalText` property on the WordEntry reflects the version
  // that the page.tsx will use for `usedWordsByUrl` and displaying in the WordList.
  // The `originalText` field in `WordEntry` should be what `page.tsx` considers the "word".
  const finalPlacedWords = placedWords.map(pw => ({
      ...pw,
      originalText: pw.text // Since `words` passed in are already processed, pw.text is what we want to track
  }));


  return { grid: finalGrid, placedWords: finalPlacedWords, unplacedWords };
}
