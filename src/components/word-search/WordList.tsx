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
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-xl text-primary">
          <ListChecks className="h-6 w-6" />
          Words to Find
        </CardTitle>
      </CardHeader>
      <CardContent>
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
                      ? 'line-through text-muted-foreground'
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
