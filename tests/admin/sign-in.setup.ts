// Runs before the admin tests: the first sign-in ever of the owner and the staff member.
// Both are forced to turn on 2FA. The result is saved, so the other tests start already signed in.
import { PEOPLE, type Who } from "../practice/people";
import { db, dictionaries, expect, expectAccessible, test as setup } from "../practice/test";
import { savePhone, signedIn, sixDigits, typePassword } from "./support";

const t = dictionaries.en.admin;

for (const who of Object.keys(PEOPLE) as Who[]) {
  setup(`first sign-in of the ${who}: 2FA is required`, async ({ page, alarm }) => {
    const { email, password } = PEOPLE[who];
    const { id } = await db.user.update({ where: { email }, data: { twoFactorEnabled: false, banned: false } });
    await db.twoFactor.deleteMany({ where: { userId: id } });
    await db.session.deleteMany({ where: { userId: id } });

    await page.goto("/en/admin");
    await expect(page).toHaveURL(/\/en\/admin\/login$/);
    await typePassword(page, email, password);
    await expect(page.getByRole("heading", { name: t.setup2fa.title })).toBeVisible();

    // No way around it: every other page sends them back here
    await page.goto("/en/admin/orders");
    await expect(page).toHaveURL(/\/en\/admin\/setup-2fa$/);

    await page.getByLabel(t.login.password).fill("not-my-password");
    await page.getByRole("button", { name: t.setup2fa.next }).click();
    await expect(page.getByText(t.login.errors.invalid)).toBeVisible();
    await page.getByLabel(t.login.password).fill(password);
    await page.getByRole("button", { name: t.setup2fa.next }).click();

    await expect(page.getByRole("img", { name: "QR code" })).toBeVisible();
    const secret = (await page.getByRole("code").innerText()).trim();
    const backupCodes = await page.getByRole("listitem").allInnerTexts();
    expect(backupCodes).toHaveLength(10);
    await expectAccessible(page);

    const code = page.getByLabel(t.setup2fa.step3);
    await code.fill(sixDigits(secret) === "000000" ? "111111" : "000000");
    await page.getByRole("button", { name: t.setup2fa.finish }).click();
    await expect(page.getByText(t.login.errors.code)).toBeVisible();
    await code.fill(sixDigits(secret));
    await page.getByRole("button", { name: t.setup2fa.finish }).click();

    // The owner starts on the sales dashboard, staff on the orders
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(who === "owner" ? t.dashboard.title : t.orders.title);
    savePhone(who, { secret, backupCodes });
    await page.context().storageState({ path: signedIn(who) });
    alarm.length = 0; // the wrong password and code were on purpose
  });
}
