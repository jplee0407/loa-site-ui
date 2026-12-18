import { createApp } from 'vue';
import App from './App.vue';
import router from './router';
import 'ag-grid-community/styles/ag-grid.css';
import 'ag-grid-community/styles/ag-theme-quartz.css';
import './styles/mock/style.css';
import './styles/mock/full.css';
import './styles/base.css';
createApp(App).use(router).mount(document.body); // 목업 CSS(body > main 등)와 같은 구조가 되도록 body에 바로 그림
