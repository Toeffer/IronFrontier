import {defineConfig} from '@playwright/test'
export default defineConfig({testDir:'tests/e2e',timeout:90000,workers:1,use:{baseURL:'http://127.0.0.1:43871',channel:'msedge',viewport:{width:1280,height:720}},webServer:{command:'npm run preview -- --port 43871 --strictPort',url:'http://127.0.0.1:43871',reuseExistingServer:false}})

