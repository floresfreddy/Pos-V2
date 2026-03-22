const { registerCustomerHandlers } = require('./ipc/customer-handlers');
const { registerTicketHandlers } = require('./ipc/ticket-handlers');
const { registerSettingsHandlers } = require('./ipc/settings-handlers');
const { registerImageHandlers } = require('./ipc/image-handlers');
const { registerAIHandlers } = require('./ipc/ai-handlers');

function registerIPCHandlers() {
  registerCustomerHandlers();
  registerTicketHandlers();
  registerSettingsHandlers();
  registerImageHandlers();
  registerAIHandlers();

  console.log('IPC handlers registered');
}

module.exports = { registerIPCHandlers };
