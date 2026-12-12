// The made-up people of the practice store. These accounts exist only in the throwaway database.
export const PEOPLE = {
  owner: { name: "Practice Owner", email: "owner@practice.test", password: "practice-owner-1", role: "owner" },
  staff: { name: "Practice Staff", email: "staff@practice.test", password: "practice-staff-1", role: "staff" },
} as const;
export type Who = keyof typeof PEOPLE;
