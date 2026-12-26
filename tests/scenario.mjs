// What the application itself says at a path in each language.
export const speaks = { path: '/talks', en: 'Add a talk', ja: '発表を追加', zh: '添加演讲' };

export default async ({ app, page, step, assert }) => {
  await step('the list has the seeds', () => app.getByText('Rails in a browser tab, as it is').waitFor());
  await step('the form opens', async () => {
    await app.getByRole('link', { name: 'Add a talk' }).click();
    await app.getByLabel('Title').waitFor();
  });
  await step('a talk is added', async () => {
    await app.getByLabel('Title').fill('Written in this tab');
    await app.getByLabel('Speaker').fill('demo');
    await app.getByLabel('Minutes').fill('20');
    await app.getByRole('button', { name: 'Save' }).click();
    await app.getByText('The talk was added').waitFor();
  });
  await step('it is edited', async () => {
    await app.getByRole('link', { name: 'Edit' }).click();
    await app.getByLabel('Title').fill('Written again');
    await app.getByRole('button', { name: 'Save' }).click();
    await app.getByText('The talk was changed').waitFor();
    await app.getByRole('heading', { name: 'Written again' }).waitFor();
  });
  await step('it is deleted', async () => {
    await app.getByRole('button', { name: 'Delete' }).click();
    await app.getByText('The talk was deleted').waitFor();
    assert.equal(await app.getByText('Written again').count(), 0);
  });
  assert.equal(await page.locator('#path').inputValue(), '/talks');
};
