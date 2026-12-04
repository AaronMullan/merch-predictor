'use client';

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import type { Show } from '@/data/tour';

interface SalesConfirmationDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  shows: Show[];
  buyersPer100: number;
  onConfirm: () => void;
}

export function SalesConfirmationDialog({
  open,
  onOpenChange,
  shows,
  buyersPer100,
  onConfirm,
}: SalesConfirmationDialogProps) {
  // Mirrors expectedOrders in lib/seed-sales.ts, which can't be imported into client code.
  const expected = shows.reduce(
    (sum, show) => sum + Math.round((show.capacity * buyersPer100) / 100),
    0
  );

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Confirm Sales Data Generation</DialogTitle>
          <DialogDescription>
            This creates paid orders in the Square sandbox for these shows:
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4 py-4">
          <ul className="text-muted-foreground list-disc pl-5 text-sm">
            {shows.map(show => (
              <li key={show.date}>
                {show.city} ({show.date})
              </li>
            ))}
          </ul>
          <div>
            <p className="text-sm font-medium">Buyers per 100 attendees</p>
            <p className="text-muted-foreground text-sm">{buyersPer100}</p>
          </div>
          <div>
            <p className="text-sm font-medium">Expected Orders</p>
            <p className="text-muted-foreground text-sm">About {expected}</p>
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={onConfirm}>Generate Sales Data</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
