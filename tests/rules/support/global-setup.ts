import { startDatabase } from "../../practice/database";

export default async function setup() {
  const database = await startDatabase("rules");
  return () => database.stop();
}
