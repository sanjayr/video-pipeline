const { chromium } = require(process.argv[2] + '/node_modules/playwright-core');
(async () => {
  const b = await chromium.launch({ channel: 'chrome' });
  const pg = await b.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1.5 });
  const dir = 'D:/VideoPipeline/_mockups/welocity-style';
  const shots = [['home','light','1-home'],['videos','light','2-videos'],['make','light','3-make-a-video'],['scene','light','4-scene-studio'],['home','dark','5-home-dark'],['scene','dark','6-scene-studio-dark']];
  for (const [s,t,n] of shots) {
    await pg.goto(`file:///${dir}/index.html?screen=${s}&theme=${t}`);
    await pg.evaluate(() => document.fonts.ready); await pg.waitForTimeout(300);
    await pg.screenshot({ path: `${dir}/${n}.png` });
  }
  await b.close();
})();
