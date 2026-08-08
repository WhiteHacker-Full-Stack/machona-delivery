const { contextBridge } = require('electron');

contextBridge.exposeInMainWorld('machonaDesktop', {
  runtime: 'electron',
});
