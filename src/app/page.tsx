
"use client";

import { useState } from 'react';
import { UrlInputForm } from '@/components/word-search/UrlInputForm';
import { WordSearchGrid } from '@/components/word-search/WordSearchGrid';
import { WordList } from '@/components/word-search/WordList';
import { extractMeaningfulWords, type ExtractMeaningfulWordsInput } from '@/ai/flows/extract-meaningful-words';
import { generatePuzzle, type PuzzleGenerationResult } from '@/lib/puzzle-generator';
import { Card, CardContent } from '@/components/ui/card';
import { AlertTriangle, BookOpenText, Loader2 } from 'lucide-react';
import { useToast } from "@/hooks/use-toast";

const REQUIRED_WORDS_FOR_PUZZLE = 10;
const MAX_WORDS_TO_PROCESS_FROM_AI = 25; // How many words to initially take from AI for filtering
const MIN_WORD_LENGTH = 4; // Changed from 3 to 4

export default function HomePage() {
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  
  const [puzzleData, setPuzzleData] = useState<PuzzleGenerationResult | null>(null);
  const [foundWords, setFoundWords] = useState<Set<string>>(new Set());
  const [usedWordsByUrl, setUsedWordsByUrl] = useState<Record<string, Set<string>>>({});
  const { toast } = useToast();

  const handleUrlSubmit = async (url: string) => {
    setIsLoading(true);
    setErrorMessage(null);
    setPuzzleData(null);
    setFoundWords(new Set());

    try {
      const currentExcludedWordsSet = usedWordsByUrl[url] || new Set<string>();
      const excludedWordsArray = Array.from(currentExcludedWordsSet);

      const aiInput: ExtractMeaningfulWordsInput = { url, excludedWords: excludedWordsArray };
      const { words: extractedRawWords } = await extractMeaningfulWords(aiInput);
      
      if (!extractedRawWords || extractedRawWords.length === 0) {
        const msg = "No meaningful words could be extracted from the webpage. This might happen if all unique words have been used or the page has limited text. Try a different URL.";
        setErrorMessage(msg);
        toast({
          title: "Extraction Failed",
          description: msg,
          variant: "destructive",
        });
        setIsLoading(false);
        return;
      }

      const processedWords = extractedRawWords
        .map(word => word.trim().toUpperCase()) // Convert to uppercase for consistent processing
        .filter(word => word.length >= MIN_WORD_LENGTH && /^[A-Z]+$/.test(word)) // Letters only, min length 4
        .filter((word, index, self) => self.indexOf(word) === index) 
        .slice(0, MAX_WORDS_TO_PROCESS_FROM_AI);

      if (processedWords.length < REQUIRED_WORDS_FOR_PUZZLE) {
        const msg = `Could not extract at least ${REQUIRED_WORDS_FOR_PUZZLE} suitable words (found ${processedWords.length}). Words must be at least ${MIN_WORD_LENGTH} letters long and contain only letters. Try a different URL or a page with more text content.`;
        setErrorMessage(msg);
        toast({
          title: "Extraction Insufficient",
          description: msg,
          variant: "destructive",
        });
        setIsLoading(false);
        return;
      }
      
      const wordsForPuzzleGeneration = processedWords.slice(0, REQUIRED_WORDS_FOR_PUZZLE);

      toast({
          title: "Words Ready",
          description: `Attempting to generate puzzle with ${wordsForPuzzleGeneration.length} words.`,
      });
      
      const generatedPuzzle = generatePuzzle(wordsForPuzzleGeneration, MIN_WORD_LENGTH);
      
      if (generatedPuzzle.placedWords.length < REQUIRED_WORDS_FOR_PUZZLE) {
        const msg = `Failed to create a puzzle with ${REQUIRED_WORDS_FOR_PUZZLE} words (placed ${generatedPuzzle.placedWords.length}). The words might be too long or complex to fit, or not enough suitable words were found. Ensure words are at least ${MIN_WORD_LENGTH} letters and only contain letters. Try a different URL or generate again.`;
        setErrorMessage(msg);
         toast({
          title: "Puzzle Generation Failed",
          description: msg,
          variant: "destructive",
        });
        setIsLoading(false);
        return;
      }

      // If puzzle generation was successful with the required number of words
      setPuzzleData(generatedPuzzle);
      
      // Update used words for this URL with the words successfully placed in the puzzle
      // These are already uppercase and letters-only due to prior processing
      const newUsedWordsForUrl = new Set([...currentExcludedWordsSet, ...generatedPuzzle.placedWords.map(pw => pw.originalText)]);
      setUsedWordsByUrl(prev => ({
        ...prev,
        [url]: newUsedWordsForUrl,
      }));

      toast({
          title: "Puzzle Generated Successfully!",
          description: `Find all ${generatedPuzzle.placedWords.length} words.`,
      });

    } catch (error) {
      console.error("Error generating puzzle:", error);
      let message = "An unexpected error occurred while creating your puzzle.";
      if (error instanceof Error) {
        message = error.message;
      }
      setErrorMessage(message);
      toast({
        title: "Error",
        description: message,
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleWordFound = (word: string) => {
    setFoundWords(prev => {
      const newSet = new Set(prev);
      newSet.add(word);
      if (newSet.size === puzzleData?.placedWords.length) {
        toast({
          title: "Congratulations!",
          description: "You found all the words!",
        });
      }
      return newSet;
    });
     toast({
        title: "Word Found!",
        description: `You found: ${word}`,
      });
  };

  const wordsForList = puzzleData?.placedWords.map(pw => pw.originalText).sort((a,b) => a.localeCompare(b)) || [];
  const wordsForGridCheck = puzzleData?.placedWords || [];

  return (
    <main className="flex flex-col items-center min-h-screen p-4 md:p-8 lg:p-12 bg-background text-foreground font-serif selection:bg-primary/30">
      <header className="mb-8 text-center">
        <div className="inline-flex items-center gap-3 mb-2">
         <BookOpenText className="h-12 w-12 text-primary" />
          <h1 className="text-5xl font-bold text-primary">WebSearch Puzzle</h1>
        </div>
        <p className="text-lg text-muted-foreground">
          Turn any webpage into a fun word search game!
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
      
      {isLoading && !puzzleData && (
         <div className="mt-8 flex flex-col items-center gap-2 text-primary">
            <Loader2 className="h-12 w-12 animate-spin" />
            <p className="text-lg">Crafting your puzzle...</p>
        </div>
      )}

      {puzzleData && puzzleData.grid.length > 0 && (
        <div className="mt-8 w-full max-w-5xl flex flex-col lg:flex-row gap-6 lg:gap-8 items-start">
          <div className="flex-grow w-full lg:w-auto flex justify-center">
            <WordSearchGrid
              grid={puzzleData.grid}
              wordsData={wordsForGridCheck}
              onWordFound={handleWordFound}
              foundWords={foundWords}
            />
          </div>
          <div className="w-full lg:w-64 xl:w-72 flex-shrink-0">
            <WordList
              words={wordsForList}
              foundWords={foundWords}
            />
          </div>
        </div>
      )}
    </main>
  );
}
