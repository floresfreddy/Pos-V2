/**
 * Voice Commands - Command recognition and routing
 * Handles voice command parsing, fuzzy matching, and confirmation dialogs
 */
class VoiceCommands {
  constructor() {
    // Command registry
    this.commands = {
      'new ticket': {
        aliases: ['create ticket', 'start ticket', 'begin ticket', 'start new ticket'],
        action: 'navigate_new_ticket',
        requiresConfirmation: true,
        confirmMessage: 'Start a new ticket? Current progress will be saved as draft.',
        icon: '🎫'
      },
      'end ticket': {
        aliases: ['finish ticket', 'complete ticket', 'finalize ticket', 'done with ticket'],
        action: 'finalize_ticket',
        requiresConfirmation: true,
        confirmMessage: 'Finalize this ticket? This action cannot be undone.',
        icon: '✅'
      },
      'cancel': {
        aliases: ['stop', 'nevermind', 'never mind', 'no'],
        action: 'cancel_command',
        requiresConfirmation: false,
        icon: '❌'
      },
      'yes': {
        aliases: ['confirm', 'proceed', 'continue', 'yeah', 'yep'],
        action: 'confirm_command',
        requiresConfirmation: false,
        icon: '✓'
      }
    };

    // Current pending command
    this.pendingCommand = null;

    // Command history
    this.history = [];

    console.log('[Voice Commands] Initialized with', Object.keys(this.commands).length, 'commands');
  }

  /**
   * Parse and match voice command
   */
  parseCommand(transcript) {
    const lowerTranscript = transcript.toLowerCase().trim();

    console.log('[Voice Commands] Parsing:', lowerTranscript);

    // Check for exact command matches
    for (const [command, config] of Object.entries(this.commands)) {
      if (lowerTranscript === command) {
        return {
          matched: true,
          command,
          config,
          confidence: 1.0,
          matchType: 'exact'
        };
      }
    }

    // Check for alias matches
    for (const [command, config] of Object.entries(this.commands)) {
      for (const alias of config.aliases) {
        if (lowerTranscript === alias) {
          return {
            matched: true,
            command,
            config,
            confidence: 0.95,
            matchType: 'alias'
          };
        }
      }
    }

    // Check for partial/fuzzy matches
    const fuzzyMatch = this.findFuzzyMatch(lowerTranscript);
    if (fuzzyMatch) {
      return fuzzyMatch;
    }

    // No match found
    return {
      matched: false,
      transcript: lowerTranscript
    };
  }

  /**
   * Find fuzzy matches using Levenshtein distance
   */
  findFuzzyMatch(transcript) {
    let bestMatch = null;
    let bestScore = 0;

    for (const [command, config] of Object.entries(this.commands)) {
      // Check command itself
      const commandSimilarity = this.calculateSimilarity(transcript, command);
      if (commandSimilarity > bestScore && commandSimilarity > 0.75) {
        bestScore = commandSimilarity;
        bestMatch = {
          matched: true,
          command,
          config,
          confidence: commandSimilarity,
          matchType: 'fuzzy'
        };
      }

      // Check aliases
      for (const alias of config.aliases) {
        const aliasSimilarity = this.calculateSimilarity(transcript, alias);
        if (aliasSimilarity > bestScore && aliasSimilarity > 0.75) {
          bestScore = aliasSimilarity;
          bestMatch = {
            matched: true,
            command,
            config,
            confidence: aliasSimilarity,
            matchType: 'fuzzy_alias'
          };
        }
      }
    }

    return bestMatch;
  }

  /**
   * Calculate similarity between two strings (0-1 scale)
   * Using Levenshtein distance normalized
   */
  calculateSimilarity(str1, str2) {
    const longer = str1.length > str2.length ? str1 : str2;
    const shorter = str1.length > str2.length ? str2 : str1;

    if (longer.length === 0) return 1.0;

    const distance = this.levenshteinDistance(longer, shorter);
    return (longer.length - distance) / longer.length;
  }

  /**
   * Levenshtein distance calculation
   */
  levenshteinDistance(str1, str2) {
    const matrix = [];

    for (let i = 0; i <= str2.length; i++) {
      matrix[i] = [i];
    }

    for (let j = 0; j <= str1.length; j++) {
      matrix[0][j] = j;
    }

    for (let i = 1; i <= str2.length; i++) {
      for (let j = 1; j <= str1.length; j++) {
        if (str2.charAt(i - 1) === str1.charAt(j - 1)) {
          matrix[i][j] = matrix[i - 1][j - 1];
        } else {
          matrix[i][j] = Math.min(
            matrix[i - 1][j - 1] + 1,
            matrix[i][j - 1] + 1,
            matrix[i - 1][j] + 1
          );
        }
      }
    }

    return matrix[str2.length][str1.length];
  }

  /**
   * Execute command with confirmation if needed
   */
  async executeCommand(commandResult, handler) {
    if (!commandResult.matched) {
      this.showUnrecognizedMessage(commandResult.transcript);
      return false;
    }

    const { command, config } = commandResult;

    // Add to history
    this.history.push({
      command,
      timestamp: Date.now(),
      confidence: commandResult.confidence
    });

    console.log('[Voice Commands] Executing:', command, commandResult);

    // Play audio feedback
    if (window.voiceManager) {
      window.voiceManager.playAudioFeedback('beep');
    }

    // Check if confirmation is needed
    if (config.requiresConfirmation) {
      this.pendingCommand = { command, config, handler };
      this.showConfirmationDialog(command, config);
      return 'pending';
    } else {
      // Execute immediately
      return await this.performAction(config.action, handler);
    }
  }

  /**
   * Show confirmation dialog
   */
  showConfirmationDialog(command, config) {
    const existing = document.getElementById('voice-command-confirmation');
    if (existing) existing.remove();

    const dialog = document.createElement('div');
    dialog.id = 'voice-command-confirmation';
    dialog.className = 'voice-command-modal';
    dialog.innerHTML = `
      <div class="voice-command-modal-content">
        <div class="voice-command-icon">${config.icon}</div>
        <h3>Voice Command Recognized</h3>
        <p class="voice-command-text">"${command}"</p>
        <p class="voice-command-message">${config.confirmMessage}</p>
        <div class="voice-command-actions">
          <button class="btn btn-secondary" onclick="voiceCommands.cancelCommand()">
            Cancel
          </button>
          <button class="btn btn-success" onclick="voiceCommands.confirmCommand()">
            Confirm
          </button>
        </div>
        <p class="voice-command-hint">Say "yes" to confirm or "cancel" to abort</p>
      </div>
    `;

    document.body.appendChild(dialog);

    // Auto-dismiss after 10 seconds
    setTimeout(() => {
      if (document.getElementById('voice-command-confirmation')) {
        this.cancelCommand();
      }
    }, 10000);

    // Listen for voice confirmation
    this.listenForConfirmation();
  }

  /**
   * Listen for voice confirmation (yes/no)
   */
  async listenForConfirmation() {
    if (window.voiceManager) {
      // Start listening for confirmation
      await window.voiceManager.startCommandMode();
    }
  }

  /**
   * Confirm pending command
   */
  async confirmCommand() {
    if (!this.pendingCommand) return;

    const { config, handler } = this.pendingCommand;

    // Close dialog
    const dialog = document.getElementById('voice-command-confirmation');
    if (dialog) dialog.remove();

    // Play success sound
    if (window.voiceManager) {
      window.voiceManager.playAudioFeedback('success');
    }

    // Execute action
    await this.performAction(config.action, handler);

    this.pendingCommand = null;
  }

  /**
   * Cancel pending command
   */
  cancelCommand() {
    if (!this.pendingCommand) return;

    // Close dialog
    const dialog = document.getElementById('voice-command-confirmation');
    if (dialog) dialog.remove();

    // Play error sound
    if (window.voiceManager) {
      window.voiceManager.playAudioFeedback('error');
    }

    console.log('[Voice Commands] Command cancelled');
    this.pendingCommand = null;
  }

  /**
   * Perform command action
   */
  async performAction(action, handler) {
    console.log('[Voice Commands] Performing action:', action);

    try {
      if (handler && typeof handler[action] === 'function') {
        await handler[action]();
        return true;
      } else {
        console.error('[Voice Commands] No handler found for action:', action);
        return false;
      }
    } catch (error) {
      console.error('[Voice Commands] Action execution failed:', error);
      alert('Failed to execute command: ' + error.message);
      return false;
    }
  }

  /**
   * Show unrecognized command message
   */
  showUnrecognizedMessage(transcript) {
    const banner = document.createElement('div');
    banner.className = 'voice-error-banner';
    banner.innerHTML = `
      <span>❓ Command not recognized: "${transcript}"</span>
      <button class="btn-small" onclick="this.parentElement.remove()">Dismiss</button>
    `;

    const container = document.querySelector('.page-content') || document.body;
    container.insertAdjacentElement('afterbegin', banner);

    // Auto-dismiss after 5 seconds
    setTimeout(() => {
      if (banner.parentElement) {
        banner.remove();
      }
    }, 5000);

    // Play error sound
    if (window.voiceManager) {
      window.voiceManager.playAudioFeedback('error');
    }
  }

  /**
   * Get command help text
   */
  getCommandsHelp() {
    const helpText = [];

    for (const [command, config] of Object.entries(this.commands)) {
      if (!config.requiresConfirmation) continue; // Skip meta commands like cancel/yes

      helpText.push({
        command,
        aliases: config.aliases,
        icon: config.icon,
        description: config.confirmMessage
      });
    }

    return helpText;
  }

  /**
   * Show commands help modal
   */
  showCommandsHelp() {
    const helpCommands = this.getCommandsHelp();

    const modal = document.createElement('div');
    modal.className = 'voice-help-modal';
    modal.innerHTML = `
      <div class="voice-help-modal-content">
        <h2>Available Voice Commands</h2>
        <div class="voice-help-commands">
          ${helpCommands.map(cmd => `
            <div class="voice-help-command">
              <div class="voice-help-command-icon">${cmd.icon}</div>
              <div class="voice-help-command-details">
                <strong>"${cmd.command}"</strong>
                <p class="voice-help-aliases">
                  Also: ${cmd.aliases.slice(0, 2).map(a => `"${a}"`).join(', ')}
                </p>
              </div>
            </div>
          `).join('')}
        </div>
        <button class="btn" onclick="this.closest('.voice-help-modal').remove()">
          Close
        </button>
      </div>
    `;

    document.body.appendChild(modal);
  }

  /**
   * Clear command history
   */
  clearHistory() {
    this.history = [];
    console.log('[Voice Commands] History cleared');
  }

  /**
   * Get command statistics
   */
  getStatistics() {
    const total = this.history.length;
    const byCommand = {};

    for (const entry of this.history) {
      byCommand[entry.command] = (byCommand[entry.command] || 0) + 1;
    }

    return {
      total,
      byCommand,
      averageConfidence: this.history.reduce((sum, e) => sum + e.confidence, 0) / total || 0
    };
  }
}

// Create global instance
window.voiceCommands = new VoiceCommands();
