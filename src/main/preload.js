const { contextBridge, ipcRenderer } = require('electron');

// Expose protected methods that allow the renderer process to use
// the ipcRenderer without exposing the entire object
contextBridge.exposeInMainWorld('api', {
  // Customer API
  customers: {
    getAll: () => ipcRenderer.invoke('customer:get-all'),
    getById: (id) => ipcRenderer.invoke('customer:get-by-id', id),
    create: (customer) => ipcRenderer.invoke('customer:create', customer),
    update: (customer) => ipcRenderer.invoke('customer:update', customer),
    delete: (id) => ipcRenderer.invoke('customer:delete', id),
    search: (query) => ipcRenderer.invoke('customer:search', query)
  },

  // Ticket API
  tickets: {
    create: (customerId) => ipcRenderer.invoke('ticket:create', customerId),
    getById: (id) => ipcRenderer.invoke('ticket:get-by-id', id),
    addItem: (item) => ipcRenderer.invoke('ticket:add-item', item),
    updateItem: (item) => ipcRenderer.invoke('ticket:update-item', item),
    deleteItem: (id) => ipcRenderer.invoke('ticket:delete-item', id),
    finalize: (id) => ipcRenderer.invoke('ticket:finalize', id),
    getDraft: () => ipcRenderer.invoke('ticket:get-draft')
  },

  // Order API
  orders: {
    getAll: (filters) => ipcRenderer.invoke('order:get-all', filters),
    getById: (id) => ipcRenderer.invoke('order:get-by-id', id),
    updateStatus: (id, status) => ipcRenderer.invoke('order:update-status', id, status),
    update: (order) => ipcRenderer.invoke('order:update', order)
  },

  // Settings API
  settings: {
    get: (key) => ipcRenderer.invoke('settings:get', key),
    getAll: () => ipcRenderer.invoke('settings:get-all'),
    set: (key, value) => ipcRenderer.invoke('settings:set', key, value)
  },

  // Camera API (to be implemented)
  camera: {
    start: (deviceId) => ipcRenderer.invoke('camera:start', deviceId),
    stop: () => ipcRenderer.invoke('camera:stop'),
    capture: () => ipcRenderer.invoke('camera:capture'),
    getDevices: () => ipcRenderer.invoke('camera:get-devices')
  },

  // Voice API (to be implemented)
  voice: {
    startListening: (field) => ipcRenderer.invoke('voice:start-listening', field),
    stopListening: () => ipcRenderer.invoke('voice:stop-listening')
  },

  // AI API
  ai: {
    analyzeImage: (imageData) => ipcRenderer.invoke('ai:analyze-image', imageData),
    getStats: () => ipcRenderer.invoke('ai:get-stats')
  },

  // Image API
  image: {
    save: (base64Data, filename) => ipcRenderer.invoke('image:save', base64Data, filename),
    getPath: (relativePath) => ipcRenderer.invoke('image:get-path', relativePath),
    delete: (relativePath) => ipcRenderer.invoke('image:delete', relativePath)
  },

  // Training API
  training: {
    record: (data) => ipcRenderer.invoke('training:record', data),
    export: (options) => ipcRenderer.invoke('training:export', options),
    getStats: (days) => ipcRenderer.invoke('training:get-stats', days),
    getRecentCorrections: (limit) => ipcRenderer.invoke('training:get-recent-corrections', limit)
  },

  // Navigation
  navigate: (page) => ipcRenderer.send('navigate', page),
  onNavigate: (callback) => ipcRenderer.on('navigate', (event, page) => callback(page))
});
