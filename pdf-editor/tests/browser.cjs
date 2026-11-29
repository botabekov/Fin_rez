const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const { readFile } = require("node:fs/promises");

async function main() {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ viewport:{width:1440,height:900},acceptDownloads:true });
    const errors = [];
    page.on("pageerror",error => errors.push(error.message));
    await page.goto("http://127.0.0.1:8000/pdf-editor/");
    await page.locator("#file").setInputFiles(process.argv[2]);
    await page.locator("#convert").click();
    await page.locator("#work").waitFor({state:"visible",timeout:45000});
    await page.locator("#word").waitFor({state:"visible"});
    await page.locator("#view").selectOption("overlay");
    await page.locator("#overlay").waitFor({state:"visible"});
    await page.locator("#view").selectOption("split");
    await page.locator("#theme").click();
    assert.equal(await page.locator("html").getAttribute("data-theme"),"dark");
    await page.locator("#block").selectOption({label:await page.locator("#block option").filter({hasText:"Таблица"}).textContent()});
    await page.getByLabel("Ячейка").selectOption("1:1");
    const text = page.getByLabel("Содержимое");
    await text.fill("000654.90");
    await text.press("Tab");
    assert.equal(await page.locator("#docx").getAttribute("aria-disabled"),"true");
    await page.locator("#export").click();
    await page.getByText("Word обновлён. Можно скачать файл.").waitFor();
    const ready = page.waitForEvent("download");
    await page.locator("#docx").click();
    const download = await ready;
    assert.match(download.suggestedFilename(),/\.docx$/i);
    assert.equal((await readFile(await download.path())).subarray(0,2).toString(),"PK");
    await page.locator("#new").click();
    await page.locator("#start").waitFor({state:"visible"});
    assert.deepEqual(errors,[]);
    console.log("Browser upload, comparison, edit, download and session cleanup passed.");
  } finally {
    await browser.close();
  }
}

main().catch(error => { console.error(error); process.exitCode = 1; });
