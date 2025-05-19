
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
        setErrorMessage("No meaningful words could be extracted from the webpage, or all meaningful words have been used. Try a different URL or reset if you want to see previous words again.");
        toast({
          title: "Extraction Failed",
          description: "No new meaningful words found.",
          variant: "destructive",
        });
        setIsLoading(false);
        return;
      }

      const minWordLength = 3;
      const maxWords = 25; 
      const processedWords = extractedRawWords
        .map(word => word.trim().toUpperCase())
        .filter(word => word.length >= minWordLength && /^[A-Z]+$/.test(word)) 
        .filter((word, index, self) => self.indexOf(word) === index) 
        .slice(0, maxWords);

      if (processedWords.length === 0) {
        setErrorMessage(`No words longer than ${minWordLength-1} letters found after filtering. Try a different URL or page with more text content.`);
        toast({
          title: "Processing Failed",
          description: `No suitable words found after filtering.`,
          variant: "destructive",
        });
        setIsLoading(false);
        return;
      }
      
      toast({
          title: "Words Extracted!",
          description: `${processedWords.length} words ready for puzzle generation.`,
      });

      // Update used words for this URL
      const newUsedWordsForUrl = new Set([...currentExcludedWordsSet, ...processedWords]);
      setUsedWordsByUrl(prev => ({
        ...prev,
        [url]: newUsedWordsForUrl,
      }));

      const generatedPuzzle = generatePuzzle(processedWords, minWordLength);
      
      if (generatedPuzzle.placedWords.length === 0) {
        setErrorMessage("Could not generate a puzzle with the extracted words. This can happen if words are too long or too many for a reasonable grid size.");
         toast({
          title: "Puzzle Generation Failed",
          description: "Could not place any words in the puzzle.",
          variant: "destructive",
        });
        setIsLoading(false);
        return;
      }

      setPuzzleData(generatedPuzzle);
      if (generatedPuzzle.unplacedWords.length > 0) {
        toast({
            title: "Puzzle Generated with Some Skips",
            description: `${generatedPuzzle.unplacedWords.length} words couldn't be placed.`,
            variant: "default",
        });
      } else {
         toast({
            title: "Puzzle Generated Successfully!",
            description: `Find all ${generatedPuzzle.placedWords.length} words.`,
        });
      }

    } catch (error) {
      console.error("Error generating puzzle:", error);
      let message = "An unexpected error occurred.";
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
