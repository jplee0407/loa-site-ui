import { createApp } from 'vue';
import App from './App.vue';
import router from './router';
import 'ag-grid-community/styles/ag-grid.css';
import 'ag-grid-community/styles/ag-theme-quartz.css';
import './styles/base.css';
createApp(App).use(router).mount('#app');
