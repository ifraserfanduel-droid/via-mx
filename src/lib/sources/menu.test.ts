import assert from "node:assert/strict";
import { test } from "node:test";

import { findMenu, menuLinks, pageText } from "./menu";
import { isPublicAddress } from "./public-address";

const home = `<nav><a href="/about">About</a><a href="/our-menu/#top">Menus</a><a href="/files/wine.pdf">Wine menu</a><a href="mailto:a@b.c">Menu by email</a></nav>`;
const menu = `<head><title>x</title></head><script>var p = "£99"</script><p>We use cookies</p><p>a</p><p>b</p><p>c</p><p>d</p>
<h2>Mains</h2><li>Haggis &amp; neeps <b>£14.50</b></li><li>Cr&eacute;pe £9</li><li>Pie 12.00</li><li>Chips 5</li>`;
const read = (pages: Record<string, string>) => async (url: string) => (url in pages ? { url, type: "text/html", body: pages[url] } : null);

test("the menu page is found, read, and cut down to dishes", async () => {
  const result = await findMenu("https://pub.test/", read({ "https://pub.test/": home, "https://pub.test/our-menu/": menu }));
  assert.equal(result.status, "found");
  assert.equal(result.menus[0].url, "https://pub.test/our-menu/");
  assert.match(result.menus[0].text, /Haggis & neeps £14\.50\nCrépe £9/);
  assert.doesNotMatch(result.menus[0].text, /cookies|£99/);
});

test("a menu that cannot be read is given as a link, not guessed", async () => {
  const result = await findMenu("https://pub.test/", read({ "https://pub.test/": home }));
  assert.equal(result.status, "links_only");
  assert.deepEqual(result.menus, []);
  assert.ok(result.links.some((link) => link.url.endsWith("wine.pdf")));
});

test("a site without a menu, or that is down, says so", async () => {
  assert.equal((await findMenu("https://x.test/", read({ "https://x.test/": "<p>Hello</p>" }))).status, "none");
  assert.equal((await findMenu("https://x.test/", read({}))).status, "none");
});

test("odd markup does not break reading", () => {
  assert.equal(pageText("a &#x1F600; &#9999999; &unknown; <br>b"), "a 😀 &unknown;\nb");
  assert.deepEqual(menuLinks('<a href="http://[bad">Menu</a><a href="%E0%A4%A">Menu</a>', "https://x.test").length, 1);
});

test("only open internet addresses are allowed", () => {
  for (const address of ["8.8.8.8", "2606:4700::1111"]) assert.ok(isPublicAddress(address), address);
  for (const address of ["127.0.0.1", "10.1.2.3", "172.20.0.1", "192.168.1.1", "169.254.169.254", "100.64.0.1", "0.0.0.0", "224.0.0.1", "::1", "::", "fe80::1", "fd00::1", "::ffff:127.0.0.1", "64:ff9b::7f00:1", "2002:7f00:1::", "localhost", ""]) {
    assert.ok(!isPublicAddress(address), address);
  }
});
