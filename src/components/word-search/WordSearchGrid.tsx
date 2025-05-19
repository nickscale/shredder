
"use client";

import type { FC } from 'react';
import React, { useState, useEffect, useRef, useCallback } from 'react';
import type { WordEntry } from '@/lib/puzzle-generator';
import { cn } from '@/lib/utils';

interface CellState {
  row: number;
  col: number;
}

interface WordSearchGridProps {
  grid: string[][];
  wordsData: WordEntry[]; // Contains original text and positions
  onWordFound: (word: string) => void;
  foundWords: Set<string>;
}

export const WordSearchGrid: FC<WordSearchGridProps> = ({ grid, wordsData, onWordFound, foundWords }) => {
  const [isSelecting, setIsSelecting] = useState(false);
  const [startCell, setStartCell] = useState<CellState | null>(null);
  const [currentPath, setCurrentPath] = useState<CellState[]>([]);
  const gridRef = useRef<HTMLDivElement>(null);

  // Precompute word lookups for efficiency
  const wordMap = React.useMemo(() => {
    const map = new Map<string, WordEntry>();
    wordsData.forEach(word => map.set(word.text, word)); // word.text is the grid text
    return map;
  }, [wordsData]);

  const getPathCells = (start: CellState, end: CellState): CellState[] => {
    const path: CellState[] = [];
    const dr = Math.sign(end.row - start.row);
    const dc = Math.sign(end.col - start.col);

    if (dr !== 0 && dc !== 0 && Math.abs(end.row - start.row) !== Math.abs(end.col - start.col)) {
      // This check is for current interactive selection to ensure it's a straight line
      // For reconstructing paths of already known words, this check might be too restrictive if start/end aren't perfectly aligned,
      // but wordsData should have valid start/end.
      // For current selection path:
      if (isSelecting) return []; // Not a valid line for active selection
    }
    
    let r = start.row;
    let c = start.col;
    
    while (true) {
      path.push({ row: r, col: c });
      if (r === end.row && c === end.col) break;
      r += dr;
      c += dc;
      if (path.length > Math.max(grid.length, grid[0]?.length || 0) * 2) break; // Safety break
    }
    return path;
  };

  const handleMouseDown = (row: number, col: number) => {
    setIsSelecting(true);
    setStartCell({ row, col });
    setCurrentPath([{ row, col }]);
  };

  const handleMouseEnter = (row: number, col: number) => {
    if (isSelecting && startCell) {
      setCurrentPath(getPathCells(startCell, { row, col }));
    }
  };

  const handleMouseUp = useCallback(() => {
    if (isSelecting && startCell && currentPath.length > 0) {
      const selectedWord = currentPath.map(cell => grid[cell.row][cell.col]).join('');
      const reversedSelectedWord = selectedWord.split('').reverse().join('');

      // Check against wordMap (derived from wordsData which has .text for grid)
      // And ensure it's not already in foundWords (which stores grid text from onWordFound)
      const wordEntry = wordMap.get(selectedWord);
      const reversedWordEntry = wordMap.get(reversedSelectedWord);

      if (wordEntry && !foundWords.has(selectedWord)) {
        onWordFound(selectedWord); // Pass the grid text
      } else if (reversedWordEntry && !foundWords.has(reversedSelectedWord)) {
        // This means user selected "backwards" to form a word that is stored "forwards" in wordMap
        onWordFound(reversedSelectedWord); // Pass the grid text (which is reversedSelectedWord here)
      }
    }
    setIsSelecting(false);
    setStartCell(null);
    setCurrentPath([]);
  }, [
    isSelecting, startCell, currentPath, // local state
    grid, wordMap, foundWords, onWordFound, // props or derived from props
    setIsSelecting, setStartCell, setCurrentPath // setters
  ]);
  
  useEffect(() => {
    const handleMouseUpGlobal = () => {
      // `isSelecting` here is from the closure of when this effect was set up.
      // `handleMouseUp` is the memoized callback from that same render.
      if (isSelecting) { 
        handleMouseUp();
      }
    };
    window.addEventListener('mouseup', handleMouseUpGlobal);
    return () => {
      window.removeEventListener('mouseup', handleMouseUpGlobal);
    };
  }, [isSelecting, handleMouseUp]); // Use memoized handleMouseUp in dependencies


  const isCellInPath = (row: number, col: number, path: CellState[]) => {
    return path.some(cell => cell.row === row && cell.col === col);
  };

  const isCellInFoundWord = (row: number, col: number) => {
    for (const word of foundWords) { // `word` is grid text from foundWords set
      const wordData = wordMap.get(word); // `wordMap` is keyed by grid text
      if (wordData) {
        // For `getPathCells` here, we don't need the interactive selection check.
        // We are reconstructing a known word's path.
        const originalIsSelecting = isSelecting; // Temporarily override for path reconstruction
        (isSelecting as any) = false; // Hack to bypass the check in getPathCells
        const path = getPathCells(wordData.start, wordData.end);
        (isSelecting as any) = originalIsSelecting; // Restore

        if (isCellInPath(row, col, path)) {
          return true;
        }
      }
    }
    return false;
  };

  if (!grid || grid.length === 0) {
    return <p className="text-muted-foreground">Puzzle grid not available.</p>;
  }

  const cellSize = `min(calc(80vw / ${grid[0].length}), calc(80vh / ${grid.length}), 3rem)`;

  return (
    <div
      ref={gridRef}
      className="grid border border-primary rounded-lg shadow-xl bg-card p-2 select-none touch-none"
      style={{
        gridTemplateColumns: `repeat(${grid[0].length}, minmax(0, 1fr))`,
        gap: '2px',
        aspectRatio: `${grid[0].length} / ${grid.length}`,
        width: `calc(${grid[0].length} * (${cellSize}) + ${grid[0].length * 2}px + 4px)`,
        maxWidth: '100%',
      }}
      onMouseLeave={handleMouseUp}
    >
      {grid.map((rowArr, rowIndex) =>
        rowArr.map((letter, colIndex) => {
          const cellInCurrentPath = isSelecting && isCellInPath(rowIndex, colIndex, currentPath);
          const cellInFoundWordVal = isCellInFoundWord(rowIndex, colIndex);
          return (
            <div
              key={`${rowIndex}-${colIndex}`}
              className={cn(
                "flex items-center justify-center aspect-square rounded-sm text-foreground font-medium transition-all duration-150 ease-in-out",
                "border border-secondary",
                cellInCurrentPath && !cellInFoundWordVal && "bg-primary/50 scale-105",
                cellInFoundWordVal && "bg-accent text-accent-foreground scale-105",
                !cellInCurrentPath && !cellInFoundWordVal && "hover:bg-primary/20"
              )}
              style={{ 
                fontSize: `max(10px, calc(${cellSize} / 2.5))`,
              }}
              onMouseDown={() => handleMouseDown(rowIndex, colIndex)}
              onMouseEnter={() => handleMouseEnter(rowIndex, colIndex)}
              onTouchStart={(e) => {
                const touch = e.touches[0];
                const target = document.elementFromPoint(touch.clientX, touch.clientY);
                if (target === e.currentTarget) {
                  handleMouseDown(rowIndex, colIndex);
                }
              }}
              onTouchMove={(e) => {
                 if (!isSelecting || !startCell) return;
                 const touch = e.touches[0];
                 const element = document.elementFromPoint(touch.clientX, touch.clientY);
                 
                 // Attempt to find which cell the touch is over. This is a simplified approach.
                 // A more robust method would involve calculating cell boundaries.
                 if (element && gridRef.current?.contains(element)) {
                    const cells = Array.from(gridRef.current.children);
                    const cellIndex = cells.indexOf(element);
                    if (cellIndex !== -1) {
                        const numCols = grid[0].length;
                        const r = Math.floor(cellIndex / numCols);
                        const c = cellIndex % numCols;
                        if (r >= 0 && r < grid.length && c >=0 && c < numCols) {
                           handleMouseEnter(r,c);
                        }
                    }
                 }
              }}
              onTouchEnd={handleMouseUp}
            >
              {letter}
            </div>
          );
        })
      )}
    </div>
  );
};

