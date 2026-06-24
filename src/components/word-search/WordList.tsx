"use client";

import type { FC } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { ListChecks } from 'lucide-react';
import { ScrollArea } from '@/components/ui/scroll-area';

interface WordListProps {
  words: string[];
  foundWords: Set<string>;
}

export const WordList: FC<WordListProps> = ({ words, foundWords }) => {
  const sortedWords = [...words].sort((a, b) => a.localeCompare(b));

  return (
    <Card className="shadow-lg h-full">
      <CardContent className="pt-6">
        {sortedWords.length === 0 ? (
          <p className="text-muted-foreground">No words to display.</p>
        ) : (
          <ScrollArea className="h-[300px] md:h-[400px] lg:h-[calc(100%-4rem)] pr-3"> {/* Adjust height as needed */}
            <ul className="space-y-2">
              {sortedWords.map((word) => (
                <li
                  key={word}
                  className={`text-base transition-colors duration-300 ${
                    foundWords.has(word)
                      ? 'line-through text-muted-foreground decoration-primary decoration-2'
                      : 'text-foreground'
                  }`}
                >
                  {word}
                </li>
              ))}
            </ul>
          </ScrollArea>
        )}
      </CardContent>
    </Card>
  );
};
