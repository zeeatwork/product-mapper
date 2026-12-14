import { expect, test } from '@playwright/test';
import { installClickRecorder } from '../src/inpage.ts';
import { isLocalUrl } from '../src/local.ts';

// Served via page.route, so no real network traffic happens.
const HTML = `<!doctype html><title>Form</title>
<label for="em">Email</label><input id="em" type="email" name="email">
<label for="pw">Password</label><input id="pw" type="password">
<label for="nm">Name</label><input id="nm" type="text">
<div id="editor" contenteditable="true"><p>secret draft</p></div>
<button data-testid="save">Save</button>
<a href="/about">About us</a>`;

test('click recorder never captures typed values and masks email/password', async ({ page }) => {
  const clicks: { role: string; text: string; locator: string }[] = [];
  await page.exposeBinding('__pmRecordClick', (_src, info) => clicks.push(info));
  await page.addInitScript(installClickRecorder);
  await page.route('http://localhost:9999/**', (r) => r.fulfill({ contentType: 'text/html', body: HTML }));
  await page.goto('http://localhost:9999/');

  await page.fill('#em', 'me@example.com');
  await page.fill('#pw', 'hunter2');
  await page.fill('#nm', 'Typed Name');
  await page.click('#em');
  await page.click('#pw');
  await page.click('#nm');
  await page.click('#editor p');
  await page.click('text=Save');
  await page.click('text=About us');
  await expect.poll(() => clicks.length).toBe(6);

  const dump = JSON.stringify(clicks);
  for (const secret of ['me@example.com', 'hunter2', 'Typed Name', 'secret draft']) {
    expect(dump).not.toContain(secret);
  }
  expect(clicks[0]).toMatchObject({ role: 'textbox', text: '[masked]', locator: '#em' });
  expect(clicks[1]).toMatchObject({ text: '[masked]', locator: '#pw' });
  expect(clicks[2]).toMatchObject({ text: 'Name', locator: 'getByRole("textbox", { name: "Name" })' });
  expect(clicks[4]).toMatchObject({ role: 'button', text: 'Save', locator: '[data-testid="save"]' });
  expect(clicks[5]).toMatchObject({ role: 'link', text: 'About us', locator: 'getByRole("link", { name: "About us" })' });
});

test('isLocalUrl only accepts localhost addresses', () => {
  expect(isLocalUrl('http://localhost:2368')).toBe(true);
  expect(isLocalUrl('http://127.0.0.1:3000/x')).toBe(true);
  expect(isLocalUrl('http://[::1]:8080')).toBe(true);
  expect(isLocalUrl('http://app.localhost')).toBe(true);
  expect(isLocalUrl('https://example.com')).toBe(false);
  expect(isLocalUrl('http://localhost.example.com')).toBe(false);
  expect(isLocalUrl('file:///etc/passwd')).toBe(false);
  expect(isLocalUrl('not a url')).toBe(false);
});
