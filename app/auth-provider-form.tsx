import { startOAuthFlow } from "@/app/auth-actions";

type AuthProviderFormProps = {
  intent: "login" | "register";
};

const providerOptions = [
  { id: "github", label: "Continue with GitHub" },
  { id: "google", label: "Continue with Google" },
] as const;

export function AuthProviderForm({ intent }: AuthProviderFormProps) {
  return (
    <div className="flex w-full flex-col gap-3">
      {providerOptions.map((provider) => (
        <form action={startOAuthFlow} key={provider.id}>
          <input type="hidden" name="intent" value={intent} />
          <input type="hidden" name="provider" value={provider.id} />
          <button
            className="h-12 w-full rounded-md border border-zinc-300 bg-white px-4 text-sm font-medium text-zinc-950 transition hover:bg-zinc-100"
            type="submit"
          >
            {provider.label}
          </button>
        </form>
      ))}
    </div>
  );
}
