import { demoSignIn } from "./actions";
import { buttonClass } from "@/components/ui/Button";

export function DemoLogin({ email }: { email: string }) {
  return (
    <form action={demoSignIn}>
      <input type="hidden" name="email" value={email} />
      <button type="submit" className={buttonClass("secondary", "sm")}>Se connecter avec ce compte</button>
    </form>
  );
}
