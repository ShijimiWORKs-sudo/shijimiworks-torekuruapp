import {defineConfig} from '@playwright/test';
export default defineConfig({
  testMatch:'browser.spec.js',workers:1,
  use:{channel:'chrome',headless:false,baseURL:'http://127.0.0.1:8765',viewport:{width:1280,height:900}},
  webServer:{command:'node server.mjs',url:'http://127.0.0.1:8765',reuseExistingServer:true},
});
