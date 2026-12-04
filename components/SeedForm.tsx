'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import type { Show } from '@/data/tour';
import { SalesConfirmationDialog } from './SalesConfirmationDialog';

export function SeedForm({ pastShows }: { pastShows: Show[] }) {
  const router = useRouter();
  const [selected, setSelected] = useState<string[]>(pastShows.map(show => show.date));
  const [buyersPer100, setBuyersPer100] = useState('3');
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const selectedShows = pastShows.filter(show => selected.includes(show.date));

  const toggle = (date: string, checked: boolean) =>
    setSelected(current => (checked ? [...current, date] : current.filter(d => d !== date)));

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setIsDialogOpen(true);
  };

  const handleConfirm = async () => {
    setIsDialogOpen(false);
    setIsLoading(true);
    setError(null);
    setMessage(null);

    try {
      const response = await fetch('/api/generate-sales', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ showDates: selected, buyersPer100: Number(buyersPer100) }),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.details ?? data.error ?? 'Failed to generate sales data');
      }
      setMessage(
        `Created ${data.created} paid order${data.created === 1 ? '' : 's'}.` +
          (data.errors.length > 0 ? ` ${data.errors.length} failed; see the server log.` : '')
      );
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An error occurred');
    } finally {
      setIsLoading(false);
    }
  };

  if (pastShows.length === 0) {
    return (
      <p className="text-center text-sm">
        No past shows on the tour yet, so there is nothing to seed.
      </p>
    );
  }

  return (
    <div className="mx-auto max-w-3xl space-y-4 py-8">
      <p className="text-muted-foreground text-sm">
        Creates paid sandbox orders for past shows. Square stamps orders with today&apos;s date, so
        each one is tagged with its show&apos;s date and the forecast counts it for that show.
        Running it again adds more sales on top.
      </p>
      <Card>
        <CardHeader>
          <CardTitle>Generate Sales Data</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-6">
            <fieldset className="space-y-2">
              <legend className="mb-2 text-sm font-medium">Past shows</legend>
              {pastShows.map(show => (
                <div key={show.date} className="flex items-center gap-2">
                  <Checkbox
                    id={`show-${show.date}`}
                    checked={selected.includes(show.date)}
                    onCheckedChange={checked => toggle(show.date, checked === true)}
                  />
                  <Label htmlFor={`show-${show.date}`} className="font-normal">
                    {show.city} · {show.date} · capacity {show.capacity.toLocaleString()}
                  </Label>
                </div>
              ))}
            </fieldset>
            <div className="space-y-2">
              <Label htmlFor="buyersPer100">Buyers per 100 attendees</Label>
              <Input
                id="buyersPer100"
                type="number"
                min="0.1"
                max="100"
                step="0.1"
                value={buyersPer100}
                onChange={e => setBuyersPer100(e.target.value)}
                required
              />
            </div>
            {error && <p className="text-sm text-red-500">{error}</p>}
            {message && <p className="text-sm text-emerald-600">{message}</p>}
            <Button type="submit" disabled={isLoading || selectedShows.length === 0}>
              {isLoading ? 'Generating… this can take a minute' : 'Generate Sales Data'}
            </Button>
          </form>
        </CardContent>
        <SalesConfirmationDialog
          open={isDialogOpen}
          onOpenChange={setIsDialogOpen}
          shows={selectedShows}
          buyersPer100={Number(buyersPer100)}
          onConfirm={handleConfirm}
        />
      </Card>
    </div>
  );
}
