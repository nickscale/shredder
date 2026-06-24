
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
  onInteraction?: () => void;
}

export const WordSearchGrid: FC<WordSearchGridProps> = ({ grid, wordsData, onWordFound, foundWords, onInteraction }) => {
  const [isSelecting, setIsSelecting] = useState(false);
  const [startCell, setStartCell] = useState<CellState | null>(null);
  const [currentPath, setCurrentPath] = useState<CellState[]>([]);
  const gridRef = useRef<HTMLDivElement>(null);

  const isCompleted = foundWords.size === wordsData.length && wordsData.length > 0;

  // Precompute word lookups for efficiency
  const wordMap = React.useMemo(() => {
    const map = new Map<string, WordEntry>();
    wordsData.forEach(word => map.set(word.text, word)); // word.text is the grid text
    return map;
  }, [wordsData]);

  const getPathCells = useCallback((start: CellState, end: CellState, isInteractiveMode: boolean = true): CellState[] => {
    const path: CellState[] = [];
    const dr = Math.sign(end.row - start.row);
    const dc = Math.sign(end.col - start.col);

    // If it's a diagonal (both dr and dc are non-zero)
    // AND the absolute change in rows is not equal to the absolute change in columns (i.e., not a 45-degree diagonal)
    if (dr !== 0 && dc !== 0 && Math.abs(end.row - start.row) !== Math.abs(end.col - start.col)) {
      if (isInteractiveMode) { // Only invalidate path for interactive selection
        return []; // Not a valid line for active selection
      }
      // For reconstruction, we assume words are placed correctly.
    }
    
    let r = start.row;
    let c = start.col;
    
    // Handle single cell path (start === end)
    if (r === end.row && c === end.col) {
      path.push({ row: r, col: c });
      return path;
    }

    const maxPathLength = grid.length > 0 ? Math.max(grid.length, grid[0].length) * 2 : 20; 

    while (path.length <= maxPathLength) {
      path.push({ row: r, col: c });
      if (r === end.row && c === end.col) break; 

      r += dr;
      c += dc;

      // Safety checks for overshooting (if points aren't perfectly aligned for dr/dc steps)
      if (dr !== 0 && (r - end.row) * dr > 0) break; 
      if (dc !== 0 && (c - end.col) * dc > 0) break;
    }
    
    return path;
  }, [grid]); // grid dependency for maxPathLength calculation

  const handleMouseDown = (row: number, col: number) => {
    if (isCompleted) return; // Prevent selection after board completion
    if (onInteraction) {
      setTimeout(onInteraction, 0); // Defer to prevent blocking DOM pointer capture
    }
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

      const wordEntry = wordMap.get(selectedWord);
      const reversedWordEntry = wordMap.get(reversedSelectedWord);

      if (wordEntry && !foundWords.has(selectedWord)) {
        onWordFound(selectedWord); 
      } else if (reversedWordEntry && !foundWords.has(reversedSelectedWord)) {
        onWordFound(reversedSelectedWord);
      }
    }
    setIsSelecting(false);
    setStartCell(null);
    setCurrentPath([]);
  }, [
    isSelecting, startCell, currentPath,
    grid, wordMap, foundWords, onWordFound, getPathCells
  ]);
  
  useEffect(() => {
    const handleMouseUpGlobal = (event: MouseEvent) => {
      // Check if the mouseup event occurred outside the grid
      // This can help prevent selection from sticking if mouse is released outside
      if (gridRef.current && !gridRef.current.contains(event.target as Node)) {
        if (isSelecting) { // Check isSelecting state from the closure
          handleMouseUp();
        }
      } else {
        // If inside the grid, handleMouseUp will be triggered by the cell's onMouseUp (which is handled by onMouseLeave on grid now)
        // or the main grid's onMouseUp/onTouchEnd if we add it there.
        // The current onMouseLeave on the grid div and this global listener cover most cases.
      }
    };

    // A specific mouseup on the grid div to catch releases within it.
    const gridElement = gridRef.current;
    if (gridElement) {
      gridElement.addEventListener('mouseup', handleMouseUp); // handleMouseUp itself will check isSelecting
    }
    
    window.addEventListener('mouseup', handleMouseUpGlobal);
    return () => {
      if (gridElement) {
        gridElement.removeEventListener('mouseup', handleMouseUp);
      }
      window.removeEventListener('mouseup', handleMouseUpGlobal);
    };
  }, [isSelecting, handleMouseUp]);


  const isCellInPath = (row: number, col: number, path: CellState[]) => {
    return path.some(cell => cell.row === row && cell.col === col);
  };

  const isCellInFoundWord = useCallback((row: number, col: number) => {
    for (const wordText of foundWords) { 
      const wordData = wordMap.get(wordText); 
      if (wordData) {
        const startCellForPath: CellState = { row: wordData.start.r, col: wordData.start.c };
        const endCellForPath: CellState = { row: wordData.end.r, col: wordData.end.c };
        
        const path = getPathCells(startCellForPath, endCellForPath, false);
        if (isCellInPath(row, col, path)) {
          return true;
        }
      }
    }
    return false;
  }, [foundWords, wordMap, getPathCells]);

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
      onMouseLeave={handleMouseUp} // Catches mouse leaving grid while selecting
    >
      {grid.map((rowArr, rowIndex) =>
        rowArr.map((letter, colIndex) => {
          const cellInCurrentPath = isSelecting && isCellInPath(rowIndex, colIndex, currentPath);
          const cellInFoundWordVal = isCellInFoundWord(rowIndex, colIndex);
          return (
            <div
              key={`${rowIndex}-${colIndex}`}
              className={cn(
                "flex items-center justify-center aspect-square rounded-sm text-foreground font-medium transition-all duration-150 ease-out",
                "border border-secondary",
                cellInCurrentPath && !cellInFoundWordVal && !isCompleted && "bg-primary/50 scale-105",
                cellInFoundWordVal && "bg-accent text-accent-foreground scale-105",
                cellInFoundWordVal && !isCompleted && "animate-flash-gold",
                !cellInCurrentPath && !cellInFoundWordVal && "hover:bg-primary/20",
                isCompleted && cellInFoundWordVal && "animate-win-word",
                isCompleted && !cellInFoundWordVal && "animate-win-filler"
              )}
              style={{ 
                fontSize: `max(10px, calc(${cellSize} / 2.5))`,
                animationDelay: isCompleted ? `${(rowIndex + colIndex) * 60}ms` : undefined,
              }}
              onMouseDown={() => handleMouseDown(rowIndex, colIndex)}
              onMouseEnter={() => handleMouseEnter(rowIndex, colIndex)}
              // onMouseUp is handled by gridRef.addEventListener and window listener to cover all cases
              onTouchStart={(e) => {
                e.preventDefault(); // Prevent default touch actions like scrolling
                const touch = e.touches[0];
                const targetElement = document.elementFromPoint(touch.clientX, touch.clientY);
                // Ensure the touch event started on this specific cell div or its children
                if (targetElement && (targetElement === e.currentTarget || e.currentTarget.contains(targetElement))) {
                    handleMouseDown(rowIndex, colIndex);
                }
              }}
              onTouchMove={(e) => {
                 e.preventDefault();
                 if (!isSelecting || !startCell) return;
                 const touch = e.touches[0];
                 const element = document.elementFromPoint(touch.clientX, touch.clientY);
                 
                 if (element && gridRef.current?.contains(element)) {
                    const cells = Array.from(gridRef.current.children);
                    const cellDiv = cells.find(child => child === element || child.contains(element));
                    if (cellDiv) {
                        const cellIndex = cells.indexOf(cellDiv);
                        if (cellIndex !== -1) {
                            const numCols = grid[0].length;
                            const r = Math.floor(cellIndex / numCols);
                            const c = cellIndex % numCols;
                            if (r >= 0 && r < grid.length && c >=0 && c < numCols) {
                               handleMouseEnter(r,c);
                            }
                        }
                    }
                 }
              }}
              onTouchEnd={(e) => {
                e.preventDefault();
                handleMouseUp();
              }}
              onTouchCancel={(e) => { // Handle cases where touch is interrupted
                e.preventDefault();
                handleMouseUp();
              }}
            >
              {letter}
            </div>
          );
        })
      )}
    </div>
  );
};
