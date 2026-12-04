import Link from 'next/link';
import { Container } from './Container';
import { SignedIn, SignedOut, SignInButton, UserButton } from '@clerk/nextjs';
import { auth } from '@clerk/nextjs/server';
import { canSeed } from '@/lib/demo';

export async function Header() {
  const { userId } = await auth();
  const showSeed = canSeed(userId);

  return (
    <header className="border-b">
      <Container className="py-4">
        <div className="flex items-center justify-between">
          <Link href="/" className="flex items-center space-x-2">
            <span className="text-2xl">👕</span>
            <h1 className="text-xl font-bold">Merch Predictor</h1>
          </Link>
          <nav>
            <ul className="flex space-x-6">
              <li>
                <Link href="/" className="hover:text-primary">
                  Dashboard
                </Link>
              </li>
              <li>
                <Link href="/items" className="hover:text-primary">
                  Items
                </Link>
              </li>
              {showSeed && (
                <li>
                  <Link href="/seed" className="hover:text-primary">
                    Seed
                  </Link>
                </li>
              )}
              <li>
                <SignedOut>
                  <SignInButton>
                    <button className="hover:cursor-pointer">Sign In</button>
                  </SignInButton>
                </SignedOut>
                <SignedIn>
                  <UserButton />
                </SignedIn>
              </li>
            </ul>
          </nav>
        </div>
      </Container>
    </header>
  );
}
