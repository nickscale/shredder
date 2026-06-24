"use client";

import { useState, useEffect } from 'react';
import { UrlInputForm } from '@/components/word-search/UrlInputForm';
import { WordSearchGrid } from '@/components/word-search/WordSearchGrid';
import { WordList } from '@/components/word-search/WordList';
import { extractMeaningfulWords, type ExtractMeaningfulWordsInput } from '@/ai/flows/extract-meaningful-words';
import { generatePuzzle, type PuzzleGenerationResult } from '@/lib/puzzle-generator';
import { Card, CardContent } from '@/components/ui/card';
import { AlertTriangle } from 'lucide-react';

const REQUIRED_WORDS_FOR_PUZZLE = 10;
const MAX_WORDS_TO_PROCESS_FROM_AI = 100;
const MIN_WORD_LENGTH = 4;

export default function HomePage() {
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [puzzleData, setPuzzleData] = useState<PuzzleGenerationResult | null>(null);
  const [foundWords, setFoundWords] = useState<Set<string>>(new Set());
  const [usedWordsByUrl, setUsedWordsByUrl] = useState<Record<string, Set<string>>>({});

  // Timer states
  const [timerSeconds, setTimerSeconds] = useState(0);
  const [isTimerRunning, setIsTimerRunning] = useState(false);
  const [hasInteracted, setHasInteracted] = useState(false);

  useEffect(() => {
    let interval: NodeJS.Timeout | null = null;
    if (isTimerRunning) {
      interval = setInterval(() => {
        setTimerSeconds(prev => prev + 1);
      }, 1000);
    }
    return () => {
      if (interval) clearInterval(interval);
    };
  }, [isTimerRunning]);

  const handleUrlSubmit = async (url: string) => {
    setIsLoading(true);
    setErrorMessage(null);
    setPuzzleData(null);
    setFoundWords(new Set());
    
    // Reset timer
    setTimerSeconds(0);
    setIsTimerRunning(false);
    setHasInteracted(false);

    try {
      const currentExcludedWordsSet = usedWordsByUrl[url] || new Set<string>();
      const excludedWordsArray = Array.from(currentExcludedWordsSet);

      const aiInput: ExtractMeaningfulWordsInput = { url, excludedWords: excludedWordsArray };
      const { words: extractedRawWords } = await extractMeaningfulWords(aiInput);

      if (!extractedRawWords || extractedRawWords.length === 0) {
        const msg = "No meaningful words could be extracted from the webpage. This might happen if all unique words have been used or the page has limited text. Try a different URL.";
        setErrorMessage(msg);
        setIsLoading(false);
        return;
      }

      const processedWords = extractedRawWords
        .map(word => word.trim().toUpperCase())
        .filter(word => word.length >= MIN_WORD_LENGTH && /^[A-Z]+$/.test(word))
        .filter((word, index, self) => self.indexOf(word) === index)
        .slice(0, MAX_WORDS_TO_PROCESS_FROM_AI);

      if (processedWords.length < REQUIRED_WORDS_FOR_PUZZLE) {
        const msg = `Could not extract at least ${REQUIRED_WORDS_FOR_PUZZLE} suitable words (found ${processedWords.length} after filtering ${extractedRawWords.length} initial words). Words must be at least ${MIN_WORD_LENGTH} letters long and contain only letters. Try a different URL or a page with more text content.`;
        setErrorMessage(msg);
        setIsLoading(false);
        return;
      }

      const wordsForPuzzleGeneration = processedWords.slice(0, REQUIRED_WORDS_FOR_PUZZLE);
      const generatedPuzzle = generatePuzzle(wordsForPuzzleGeneration, MIN_WORD_LENGTH);

      if (generatedPuzzle.placedWords.length < REQUIRED_WORDS_FOR_PUZZLE) {
        const msg = `Failed to create a puzzle with ${REQUIRED_WORDS_FOR_PUZZLE} words (placed ${generatedPuzzle.placedWords.length}). The words might be too long or complex to fit. Ensure words are at least ${MIN_WORD_LENGTH} letters and only contain letters. Try a different URL or generate again.`;
        setErrorMessage(msg);
        setIsLoading(false);
        return;
      }

      setPuzzleData(generatedPuzzle);

      const newUsedWordsForUrl = new Set([...currentExcludedWordsSet, ...generatedPuzzle.placedWords.map(pw => pw.originalText)]);
      setUsedWordsByUrl(prev => ({
        ...prev,
        [url]: newUsedWordsForUrl,
      }));

    } catch (error) {
      console.error("Error generating puzzle:", error);
      let message = "An unexpected error occurred while creating your puzzle.";
      if (error instanceof Error) {
        message = error.message;
      }
      setErrorMessage(message);
    } finally {
      setIsLoading(false);
    }
  };

  const handleWordFound = (word: string) => {
    if (foundWords.has(word)) return;

    setFoundWords(prev => {
      const newSet = new Set(prev);
      newSet.add(word);
      return newSet;
    });

    if (puzzleData && (foundWords.size + 1) === puzzleData.placedWords.length) {
      setIsTimerRunning(false);
    }
  };

  const handleGridInteraction = () => {
    if (!hasInteracted) {
      setHasInteracted(true);
      setIsTimerRunning(true);
    }
  };

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  const wordsForList = puzzleData?.placedWords.map(pw => pw.originalText).sort((a,b) => a.localeCompare(b)) || [];
  const wordsForGridCheck = puzzleData?.placedWords || [];

  return (
    <main className="flex flex-col items-center min-h-screen p-4 md:p-8 lg:p-12 bg-background text-foreground selection:bg-primary/30">
      <header className="mb-8 text-center">
        <div className="inline-flex items-center gap-3 mb-2">
          <h1 className="text-6xl font-bold text-primary font-coralpixels">Shredder</h1>
        </div>
        <p className="text-lg text-muted-foreground">
          Turn any webpage into a wordsearch
        </p>
      </header>

      <UrlInputForm onSubmit={handleUrlSubmit} isLoading={isLoading} />

      {errorMessage && (
        <Card className="mt-6 w-full max-w-lg bg-destructive/10 border-destructive text-destructive">
          <CardContent className="p-4 flex items-center gap-3">
            <AlertTriangle className="h-6 w-6"/>
            <p>{errorMessage}</p>
          </CardContent>
        </Card>
      )}

      {puzzleData && puzzleData.grid.length > 0 && (
        <div className="w-full max-w-5xl mt-8">
          {/* Status Bar */}
          <div className="flex justify-between items-center bg-card border border-border px-6 py-3 rounded-lg shadow-md mb-4 animate-in fade-in slide-in-from-top-4 duration-300">
            <div className="flex items-center">
              <span className="font-mono text-base font-semibold text-foreground bg-secondary px-3 py-1 rounded-lg border border-border">
                {formatTime(timerSeconds)}
              </span>
            </div>
            <div className="flex items-center">
              <span className="font-mono text-base font-semibold text-foreground bg-secondary px-3 py-1 rounded-lg border border-border">
                {foundWords.size} / {puzzleData.placedWords.length}
              </span>
            </div>
          </div>

          <div className="flex flex-col lg:flex-row gap-6 lg:gap-8 items-start">
            <div className="flex-grow w-full lg:w-auto flex justify-center">
              <WordSearchGrid
                grid={puzzleData.grid}
                wordsData={wordsForGridCheck}
                onWordFound={handleWordFound}
                foundWords={foundWords}
                onInteraction={handleGridInteraction}
              />
            </div>
            <div className="w-full lg:w-64 xl:w-72 flex-shrink-0">
              <WordList
                words={wordsForList}
                foundWords={foundWords}
              />
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
