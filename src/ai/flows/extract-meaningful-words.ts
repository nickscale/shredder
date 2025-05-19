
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
  prompt: `You are an expert content analyst. Your task is to extract meaningful and relevant keywords from the content of the webpage specified by the URL.

Please analyze the entire text content of the page. Identify words that are central to the main topic, filtering out common words (like 'the', 'a', 'is') and any HTML tags or code.
Prioritize extracting words that are distinctive or less common, while still being relevant to the page's core subject matter. Avoid overly generic terms if more specific alternatives are available.
Aim to extract a comprehensive list of keywords. If the page has sufficient content, please provide at least 50 to 100 keywords.

{{#if excludedWords.length}}
The following words have been used previously for this URL. Please try to provide a DIFFERENT set of meaningful keywords and AVOID these if possible:
{{#each excludedWords}}
- {{{this}}}
{{/each}}
{{/if}}

Return a JSON array of the extracted meaningful keywords.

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

