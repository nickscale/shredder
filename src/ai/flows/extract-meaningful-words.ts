
// src/ai/flows/extract-meaningful-words.ts
'use server';
/**
 * @fileOverview Extracts meaningful words from a webpage URL, avoiding previously used words.
 *
 * - extractMeaningfulWords - A function that extracts meaningful words from a webpage.
 * - ExtractMeaningfulWordsInput - The input type for the extractMeaningfulWords function.
 * - ExtractMeaningfulWordsOutput - The return type for the extractMeaningfulWords function.
 */

import {ai} from '@/ai/genkit';
import {z} from 'genkit';

const ExtractMeaningfulWordsInputSchema = z.object({
  url: z.string().url().describe('The URL of the webpage to extract words from.'),
  excludedWords: z.array(z.string()).optional().describe('An optional list of words to exclude from the extraction, as they have been used previously for this URL.'),
});
export type ExtractMeaningfulWordsInput = z.infer<typeof ExtractMeaningfulWordsInputSchema>;

const ExtractMeaningfulWordsOutputSchema = z.object({
  words: z.array(z.string()).describe('An array of meaningful words extracted from the webpage.'),
});
export type ExtractMeaningfulWordsOutput = z.infer<typeof ExtractMeaningfulWordsOutputSchema>;

export async function extractMeaningfulWords(input: ExtractMeaningfulWordsInput): Promise<ExtractMeaningfulWordsOutput> {
  return extractMeaningfulWordsFlow(input);
}

const prompt = ai.definePrompt({
  name: 'extractMeaningfulWordsPrompt',
  input: {schema: ExtractMeaningfulWordsInputSchema},
  output: {schema: ExtractMeaningfulWordsOutputSchema},
  prompt: `You are an expert content analyst. Your task is to extract meaningful and relevant keywords from the content of a webpage.

Consider the context of the webpage and identify words that are central to the main topic, filtering out common words and HTML tags.

{{#if excludedWords.length}}
The following words have been used previously for this URL. Please try to provide a DIFFERENT set of meaningful keywords and AVOID these if possible:
{{#each excludedWords}}
- {{{this}}}
{{/each}}
{{/if}}

Return a JSON array containing only the meaningful keywords.

Webpage URL: {{{url}}}`,
});

const extractMeaningfulWordsFlow = ai.defineFlow(
  {
    name: 'extractMeaningfulWordsFlow',
    inputSchema: ExtractMeaningfulWordsInputSchema,
    outputSchema: ExtractMeaningfulWordsOutputSchema,
  },
  async input => {
    const {output} = await prompt(input);
    return output!;
  }
);

