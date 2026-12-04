import { auth } from '@clerk/nextjs/server';
import { SignInButton } from '@clerk/nextjs';
import { Form } from '@/components/Form';
import { StoreItems } from '@/components/StoreItems';
import { isDemoMode } from '@/lib/demo';

export default async function DashboardPage() {
  const { userId } = await auth();
  const demo = isDemoMode();
  const canEdit = Boolean(userId);

  return (
    <div className="py-8">
      <div className="mx-auto flex flex-col items-center gap-8">
        <h1 className="text-3xl font-bold">Manage Store</h1>
        {demo && (
          <p className="text-muted-foreground max-w-3xl px-4 text-center text-sm">
            This is a demo on a Square sandbox account.{' '}
            {canEdit ? (
              'Items you add or change are reset every night.'
            ) : (
              <>
                <SignInButton>
                  <button className="text-blue-500 underline hover:cursor-pointer">Sign in</button>
                </SignInButton>{' '}
                to add, edit or delete items. Changes are reset every night.
              </>
            )}
          </p>
        )}
        <div className="w-full space-y-8">
          <StoreItems canEdit={canEdit} />
          {canEdit && <Form />}
        </div>
      </div>
    </div>
  );
}
