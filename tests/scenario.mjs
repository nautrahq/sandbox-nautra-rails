export default async ({ app, page, step, assert }) => {
  await step('the list has the seeds', () => app.getByText('SQLite はただのファイル').waitFor());
  await step('the form opens', async () => {
    await app.getByRole('link', { name: '発表を追加' }).click();
    await app.getByLabel('Title').waitFor();
  });
  await step('a talk is added', async () => {
    await app.getByLabel('Title').fill('タブの中の Rails');
    await app.getByLabel('Speaker').fill('demo');
    await app.getByLabel('Minutes').fill('20');
    await app.getByRole('button', { name: /Create/ }).click();
    await app.getByText('Talk was successfully created').waitFor();
  });
  await step('it is edited', async () => {
    await app.getByRole('link', { name: /Edit/ }).click();
    await app.getByLabel('Title').fill('書き換えた題名');
    await app.getByRole('button', { name: /Update/ }).click();
    await app.getByText('Talk was successfully updated').waitFor();
    await app.getByText('書き換えた題名').waitFor();
  });
  await step('it is deleted', async () => {
    await app.getByRole('button', { name: /Destroy/ }).click();
    await app.getByRole('heading', { name: '発表一覧' }).waitFor();
    assert.equal(await app.getByText('書き換えた題名').count(), 0);
  });
  assert.equal(await page.locator('#path').inputValue(), '/talks');
};
