import { AutoSkeleton } from '@/components/ui/auto-skeleton';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';

const user = {
  name: 'Sofia Davis',
  role: 'Product designer',
  bio: 'Designs calm interfaces and writes about design systems, color and accessibility.',
};

const sampleUser = {
  name: 'Full name',
  role: 'Role in the team',
  bio: 'A short bio about this person, about as long as a real one would be.',
};

export default function ProfileCard({ loading }: { loading: boolean }) {
  // In your app: const { name, role, bio } = data ?? sampleUser;
  const { name, role, bio } = loading ? sampleUser : user;

  return (
    <AutoSkeleton loading={loading} className="mx-auto max-w-sm">
      <Card>
        <CardHeader>
          <div className="flex items-center gap-3">
            <Avatar size="lg">
              <AvatarFallback>{name[0]}</AvatarFallback>
            </Avatar>
            <div>
              <CardTitle>{name}</CardTitle>
              <CardDescription>{role}</CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <p>{bio}</p>
        </CardContent>
        <CardFooter className="gap-2">
          <Button>Follow</Button>
          <Button variant="outline">Message</Button>
        </CardFooter>
      </Card>
    </AutoSkeleton>
  );
}
