import { redirect } from "next/navigation";
import { currentUser } from "@/lib/server";
import Home from "./home";

export default async function Page() {
  const user = await currentUser();
  if (!user) redirect("/login");
  return <Home email={user.email} />;
}
