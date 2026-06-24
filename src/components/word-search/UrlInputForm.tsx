
"use client";

"use client";

import { FC, useState, useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Form, FormControl, FormField, FormItem, FormMessage } from '@/components/ui/form';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Loader2, X } from 'lucide-react';

const formSchema = z.object({
  url: z.string().url({ message: "Please enter a valid URL." }),
});

type UrlInputFormValues = z.infer<typeof formSchema>;

interface UrlInputFormProps {
  onSubmit: (url: string) => Promise<void>;
  isLoading: boolean;
}

export const UrlInputForm: FC<UrlInputFormProps> = ({ onSubmit, isLoading }) => {
  const [history, setHistory] = useState<string[]>([]);

  useEffect(() => {
    const saved = localStorage.getItem('shredder_url_history');
    if (saved) {
      try {
        setHistory(JSON.parse(saved));
      } catch (e) {
        console.error(e);
      }
    }
  }, []);

  const form = useForm<UrlInputFormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      url: "",
    },
  });

  const handleSubmit = async (values: UrlInputFormValues) => {
    await onSubmit(values.url);
    setHistory(prev => {
      const updated = [values.url, ...prev.filter(item => item !== values.url)].slice(0, 5);
      localStorage.setItem('shredder_url_history', JSON.stringify(updated));
      return updated;
    });
  };

  const handleShortcutClick = (url: string) => {
    form.setValue('url', url, { shouldValidate: true });
  };

  const handleRemoveFromHistory = (urlToRemove: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setHistory(prev => {
      const updated = prev.filter(item => item !== urlToRemove);
      localStorage.setItem('shredder_url_history', JSON.stringify(updated));
      return updated;
    });
  };

  return (
    <Card className="w-full max-w-lg shadow-lg">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-2xl text-primary">
          {/* Icon removed */}
        </CardTitle>
      </CardHeader>
      <CardContent>
        <Form {...form}>
          <form
            onSubmit={form.handleSubmit(handleSubmit)}
            className="space-y-6"
            suppressHydrationWarning={true}
          >
            <FormField
              control={form.control}
              name="url"
              render={({ field }) => (
                <FormItem>
                  <FormControl>
                    <div className="space-y-3">
                      <Input
                        placeholder="https://example.com"
                        {...field}
                        onChange={(e) => {
                          const val = e.target.value;
                          const prevVal = field.value || "";
                          let newVal = val;

                          // Only prefill if the user is adding characters and typing the first characters
                          if (val.length > prevVal.length && prevVal === "") {
                            const lowerVal = val.toLowerCase();
                            if (!lowerVal.startsWith('h') && !lowerVal.startsWith('http://') && !lowerVal.startsWith('https://')) {
                              if (lowerVal.startsWith('www.')) {
                                newVal = "https://" + val;
                              } else {
                                newVal = "https://www." + val;
                              }
                            }
                          }
                          field.onChange(newVal);
                        }}
                        disabled={isLoading}
                        suppressHydrationWarning={true}
                      />
                      
                      {history.length > 0 && (
                        <div className="space-y-1.5 animate-in fade-in duration-200">
                          <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider">
                            Recent Addresses
                          </p>
                          <div className="flex flex-wrap gap-1.5">
                            {history.map((item, idx) => (
                              <div
                                key={idx}
                                onClick={() => handleShortcutClick(item)}
                                className="group flex items-center gap-1.5 px-2.5 py-1 text-xs bg-secondary hover:bg-secondary/80 text-secondary-foreground border border-border rounded-full cursor-pointer transition-all duration-200 ease-in-out shadow-sm max-w-[200px]"
                                title={item}
                              >
                                <span className="truncate flex-1 select-none font-medium">
                                  {item.replace(/^https?:\/\//, '')}
                                </span>
                                <button
                                  type="button"
                                  onClick={(e) => handleRemoveFromHistory(item, e)}
                                  className="text-muted-foreground hover:text-destructive p-0.5 rounded-full hover:bg-background/50 transition-colors duration-150 animate-in fade-in zoom-in duration-200"
                                  title="Remove from history"
                                >
                                  <X className="h-3 w-3" />
                                </button>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <Button
              type="submit"
              className="w-full"
              disabled={isLoading}
              suppressHydrationWarning={true}
            >
              {isLoading ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Generating...
                </>
              ) : (
                "Create Puzzle"
              )}
            </Button>
          </form>
        </Form>
      </CardContent>
    </Card>
  );
};
