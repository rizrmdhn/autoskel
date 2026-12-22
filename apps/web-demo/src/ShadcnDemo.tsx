import { useState } from 'react';
import type { SkeletonAnimation, SkeletonRect } from '@rizrmdhn/autoskel-web';
import { AutoSkeleton } from '@/components/ui/auto-skeleton';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Separator } from '@/components/ui/separator';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';

const PALETTES = [
  { id: 'neutral', label: 'Neutral' },
  { id: 'stone', label: 'Stone' },
  { id: 'violet', label: 'Violet (custom)' },
] as const;

type Palette = (typeof PALETTES)[number]['id'];

const STATS = [
  { label: 'Total Revenue', value: '$45,231.89', change: '+20.1%', note: 'Up from last month' },
  { label: 'Subscriptions', value: '2,350', change: '+18.2%', note: 'Strong user retention' },
  { label: 'Active Now', value: '573', change: '+4.5%', note: 'Across 12 regions' },
];

const MEMBERS = [
  { initials: 'SD', name: 'Sofia Davis', email: 'sofia@example.com', role: 'Owner' },
  { initials: 'JL', name: 'Jackson Lee', email: 'jackson@example.com', role: 'Member' },
  { initials: 'IN', name: 'Isabella Nguyen', email: 'isabella@example.com', role: 'Viewer' },
];

export interface ShadcnDemoProps {
  loading: boolean;
  animation: SkeletonAnimation;
  onScan: (rects: SkeletonRect[]) => void;
}

export function ShadcnDemo({ loading, animation, onScan }: ShadcnDemoProps) {
  const [palette, setPalette] = useState<Palette>('neutral');
  const [bones, setBones] = useState<'built-in' | 'skeleton'>('built-in');

  return (
    <div
      className="rounded-2xl border border-border bg-background p-4 text-foreground @xl:p-6"
      data-palette={palette}
    >
      <div className="mb-5 flex flex-col gap-3 @2xl:flex-row @2xl:items-center @2xl:justify-between">
        <p className="min-w-0 text-sm text-muted-foreground">
          Colors come from your CSS variables. Bones use the built-in animation, or your own{' '}
          <code className="font-medium text-foreground">Skeleton</code> component.
        </p>
        <div className="flex shrink-0 flex-wrap gap-3">
          <ToggleGroup
            type="single"
            variant="outline"
            size="sm"
            spacing={0}
            aria-label="Bones"
            value={bones}
            onValueChange={(next) => {
              if (next) setBones(next as typeof bones);
            }}
          >
            <ToggleGroupItem value="built-in">Built-in</ToggleGroupItem>
            <ToggleGroupItem value="skeleton">Skeleton component</ToggleGroupItem>
          </ToggleGroup>
          <ToggleGroup
            type="single"
            variant="outline"
            size="sm"
            spacing={0}
            aria-label="Token palette"
            value={palette}
            onValueChange={(next) => {
              if (next) setPalette(next as Palette);
            }}
          >
            {PALETTES.map(({ id, label }) => (
              <ToggleGroupItem key={id} value={id}>
                {label}
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
        </div>
      </div>

      <AutoSkeleton
        loading={loading}
        animation={animation}
        {...(bones === 'built-in' && { boneComponent: undefined })}
        onScan={onScan}
      >
        <div className="grid grid-cols-1 gap-4">
          <div className="grid grid-cols-1 gap-4 @xl:grid-cols-2 @3xl:grid-cols-3">
            {STATS.map((stat) => (
              <Card key={stat.label}>
                <CardHeader>
                  <CardDescription>{stat.label}</CardDescription>
                  <CardTitle className="text-2xl tabular-nums">{stat.value}</CardTitle>
                </CardHeader>
                <CardFooter className="gap-2">
                  <Badge variant="outline">{stat.change}</Badge>
                  <span className="text-sm text-muted-foreground">{stat.note}</span>
                </CardFooter>
              </Card>
            ))}
          </div>

          <div className="grid grid-cols-1 gap-4 @3xl:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle>Team Members</CardTitle>
                <CardDescription>Invite your team members to collaborate.</CardDescription>
              </CardHeader>
              <CardContent className="flex-1">
                <div className="grid grid-cols-1 gap-5">
                  {MEMBERS.map((member) => (
                    <div key={member.email} className="flex items-center gap-3">
                      <Avatar>
                        <AvatarFallback>{member.initials}</AvatarFallback>
                      </Avatar>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium">{member.name}</p>
                        <p className="truncate text-sm text-muted-foreground">{member.email}</p>
                      </div>
                      <Badge variant="secondary">{member.role}</Badge>
                    </div>
                  ))}
                </div>
              </CardContent>
              <CardFooter>
                <Button variant="outline" className="w-full">
                  Invite member
                </Button>
              </CardFooter>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Create an account</CardTitle>
                <CardDescription>Enter your email below to create your account.</CardDescription>
              </CardHeader>
              <CardContent className="flex-1">
                <div className="grid gap-4">
                  <div className="grid gap-2">
                    <Label htmlFor="shadcn-email">Email</Label>
                    <Input id="shadcn-email" type="email" placeholder="m@example.com" />
                  </div>
                  <Separator />
                  <div className="grid gap-2">
                    <Label htmlFor="shadcn-name">Display name</Label>
                    <Input id="shadcn-name" placeholder="Sofia Davis" />
                  </div>
                </div>
              </CardContent>
              <CardFooter>
                <Button className="w-full">Create account</Button>
              </CardFooter>
            </Card>
          </div>
        </div>
      </AutoSkeleton>
    </div>
  );
}
