"use client";

import type { FC } from 'react';
import React, { useState, useEffect, useRef } from 'react';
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
    wordsData.forEach(word => map.set(word.text, word));
    return map;
  }, [wordsData]);

  const getPathCells = (start: CellState, end: CellState): CellState[] => {
    const path: CellState[] = [];
    const dr = Math.sign(end.row - start.row);
    const dc = Math.sign(end.col - start.col);

    // Check for valid line (horizontal, vertical, or diagonal)
    if (dr !== 0 && dc !== 0 && Math.abs(end.row - start.row) !== Math.abs(end.col - start.col)) {
      return []; // Not a valid line
    }
    
    let r = start.row;
    let c = start.col;
    
    while (true) {
      path.push({ row: r, col: c });
      if (r === end.row && c === end.col) break;
      r += dr;
      c += dc;
       // Safety break for unexpected conditions, though Math.sign should handle it
      if (path.length > Math.max(grid.length, grid[0]?.length || 0) * 2) break;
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

  const handleMouseUp = () => {
    if (isSelecting && startCell && currentPath.length > 0) {
      const selectedWord = currentPath.map(cell => grid[cell.row][cell.col]).join('');
      const reversedSelectedWord = selectedWord.split('').reverse().join('');

      if (wordMap.has(selectedWord) && !foundWords.has(selectedWord)) {
        onWordFound(selectedWord);
      } else if (wordMap.has(reversedSelectedWord) && !foundWords.has(reversedSelectedWord)) {
        onWordFound(reversedSelectedWord);
      }
    }
    setIsSelecting(false);
    setStartCell(null);
    setCurrentPath([]);
  };
  
  useEffect(() => {
    const handleMouseUpGlobal = () => {
      if (isSelecting) {
        handleMouseUp();
      }
    };
    window.addEventListener('mouseup', handleMouseUpGlobal);
    return () => {
      window.removeEventListener('mouseup', handleMouseUpGlobal);
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isSelecting, startCell, currentPath, grid, wordMap, onWordFound]);


  const isCellInPath = (row: number, col: number, path: CellState[]) => {
    return path.some(cell => cell.row === row && cell.col === col);
  };

  const isCellInFoundWord = (row: number, col: number) => {
    for (const word of foundWords) {
      const wordData = wordMap.get(word);
      if (wordData) {
        const path = getPathCells(wordData.start, wordData.end);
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

  const cellSize = `min(calc(80vw / ${grid[0].length}), calc(80vh / ${grid.length}), 3rem)`; // Responsive cell size

  return (
    <div
      ref={gridRef}
      className="grid border border-primary rounded-lg shadow-xl bg-card p-2 select-none touch-none"
      style={{
        gridTemplateColumns: `repeat(${grid[0].length}, minmax(0, 1fr))`,
        gap: '2px',
        aspectRatio: `${grid[0].length} / ${grid.length}`,
        width: `calc(${grid[0].length} * (${cellSize}) + ${grid[0].length * 2}px + 4px)`, // Approximate width
        maxWidth: '100%',
      }}
      onMouseLeave={handleMouseUp} // If mouse leaves grid while selecting
    >
      {grid.map((rowArr, rowIndex) =>
        rowArr.map((letter, colIndex) => {
          const cellInCurrentPath = isSelecting && isCellInPath(rowIndex, colIndex, currentPath);
          const cellInFoundWord = isCellInFoundWord(rowIndex, colIndex);
          return (
            <div
              key={`${rowIndex}-${colIndex}`}
              className={cn(
                "flex items-center justify-center aspect-square rounded-sm text-foreground font-medium transition-all duration-150 ease-in-out",
                "border border-secondary",
                cellInCurrentPath && !cellInFoundWord && "bg-primary/50 scale-105",
                cellInFoundWord && "bg-accent text-accent-foreground scale-105",
                !cellInCurrentPath && !cellInFoundWord && "hover:bg-primary/20"
              )}
              style={{ 
                fontSize: `max(10px, calc(${cellSize} / 2.5))`, // Responsive font size
              }}
              onMouseDown={() => handleMouseDown(rowIndex, colIndex)}
              onMouseEnter={() => handleMouseEnter(rowIndex, colIndex)}
              onTouchStart={(e) => {
                const touch = e.touches[0];
                const target = document.elementFromPoint(touch.clientX, touch.clientY);
                if (target === e.currentTarget) { // Ensure touch is on this specific cell
                  handleMouseDown(rowIndex, colIndex);
                }
              }}
              onTouchMove={(e) => {
                 if (!isSelecting) return;
                 const touch = e.touches[0];
                 const target = document.elementFromPoint(touch.clientX, touch.clientY);
                 if (target && target.parentElement === gridRef.current) {
                   const targetRowIndex = Array.from(target.parentElement.children).indexOf(target as HTMLElement) % grid[0].length; // This is tricky, need better way
                   // Simpler: Find row/col from target's dataset or iterate, or use refs for each cell (less performant)
                   // For now, this part of touch move interaction is simplified. A robust solution would involve cell dimensions.
                   // This simplified approach relies on mouseEnter logic which might not fire correctly for touch.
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
