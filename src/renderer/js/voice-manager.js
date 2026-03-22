/**
 * Voice Manager - Web Speech API wrapper for speech recognition
 * Handles microphone access, speech-to-text, and voice command detection
 */
class VoiceManager {
  constructor() {
    // Check for Web Speech API support
    this.SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    this.isSupported = !!this.SpeechRecognition;

    // Recognition instance
    this.recognition = null;
    this.isListening = false;
    this.currentMode = null; // 'dictation' or 'command'
    this.currentFieldId = null;

    // Callbacks
    this.onTranscript = null; // (fieldId, text, isFinal) => void
    this.onCommand = null; // (command) => void
    this.onError = null; // (error) => void
    this.onStatusChange = null; // (status) => void

    // Settings
    this.settings = {
      language: 'en-US',
      continuous: false,
      interimResults: true,
      maxAlternatives: 3,
      audioFeedback: true
    };

    // Microphone permission status
    this.permissionGranted = localStorage.getItem('voice_permission') === 'granted';

    // Industry-specific vocabulary
    this.vocabulary = [
      'cotton', 'polyester', 'silk', 'wool', 'linen', 'rayon', 'nylon',
      'cashmere', 'leather', 'suede', 'velvet', 'satin', 'chiffon',
      'blend', 'percent', 'stain', 'tear', 'button', 'zipper',
      'collar', 'sleeve', 'hem', 'lining', 'pocket', 'delicate'
    ];

    console.log('[Voice Manager] Initialized', {
      supported: this.isSupported,
      permission: this.permissionGranted
    });
  }

  /**
   * Initialize speech recognition
   */
  async initialize() {
    if (!this.isSupported) {
      console.error('[Voice Manager] Web Speech API not supported');
      return false;
    }

    try {
      // Request microphone permission
      if (!this.permissionGranted) {
        await this.requestMicrophonePermission();
      }

      // Create recognition instance
      this.recognition = new this.SpeechRecognition();
      this.recognition.lang = this.settings.language;
      this.recognition.continuous = this.settings.continuous;
      this.recognition.interimResults = this.settings.interimResults;
      this.recognition.maxAlternatives = this.settings.maxAlternatives;

      // Set up event handlers
      this.setupRecognitionHandlers();

      console.log('[Voice Manager] Speech recognition initialized');
      return true;
    } catch (error) {
      console.error('[Voice Manager] Initialization failed:', error);
      if (this.onError) {
        this.onError({
          type: 'initialization',
          message: error.message
        });
      }
      return false;
    }
  }

  /**
   * Request microphone permission
   */
  async requestMicrophonePermission() {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });

      // Permission granted
      stream.getTracks().forEach(track => track.stop()); // Release immediately
      this.permissionGranted = true;
      localStorage.setItem('voice_permission', 'granted');

      console.log('[Voice Manager] Microphone permission granted');
      return true;
    } catch (error) {
      console.error('[Voice Manager] Microphone permission denied:', error);
      this.permissionGranted = false;
      localStorage.setItem('voice_permission', 'denied');

      if (this.onError) {
        this.onError({
          type: 'permission',
          message: 'Microphone permission denied. Please enable in browser settings.'
        });
      }
      return false;
    }
  }

  /**
   * Set up recognition event handlers
   */
  setupRecognitionHandlers() {
    // Recognition starts
    this.recognition.onstart = () => {
      console.log('[Voice Manager] Recognition started');
      this.isListening = true;
      if (this.onStatusChange) {
        this.onStatusChange('listening');
      }
    };

    // Recognition ends
    this.recognition.onend = () => {
      console.log('[Voice Manager] Recognition ended');
      this.isListening = false;
      if (this.onStatusChange) {
        this.onStatusChange('idle');
      }
    };

    // Recognition results
    this.recognition.onresult = (event) => {
      this.handleRecognitionResult(event);
    };

    // Recognition errors
    this.recognition.onerror = (event) => {
      console.error('[Voice Manager] Recognition error:', event.error);

      const errorMessages = {
        'no-speech': 'No speech detected. Please try again.',
        'audio-capture': 'Microphone not available.',
        'not-allowed': 'Microphone permission denied.',
        'network': 'Network error. Check internet connection.',
        'aborted': 'Recognition aborted.'
      };

      if (this.onError) {
        this.onError({
          type: 'recognition',
          code: event.error,
          message: errorMessages[event.error] || 'Recognition error occurred.'
        });
      }

      // Update status
      if (this.onStatusChange) {
        this.onStatusChange('error');
      }
    };
  }

  /**
   * Handle recognition results
   */
  handleRecognitionResult(event) {
    const result = event.results[event.results.length - 1];
    const transcript = result[0].transcript.trim();
    const confidence = result[0].confidence;
    const isFinal = result.isFinal;

    console.log('[Voice Manager] Result:', {
      transcript,
      confidence,
      isFinal,
      mode: this.currentMode
    });

    if (this.currentMode === 'dictation') {
      // Handle field dictation
      if (this.onTranscript && this.currentFieldId) {
        this.onTranscript(this.currentFieldId, transcript, isFinal);
      }

      // Stop after final result for non-continuous mode
      if (isFinal && !this.settings.continuous) {
        this.stopListening();
      }
    } else if (this.currentMode === 'command') {
      // Handle voice commands (only process final results)
      if (isFinal) {
        this.processVoiceCommand(transcript, confidence);
        this.stopListening();
      }
    }
  }

  /**
   * Process voice command
   */
  processVoiceCommand(transcript, confidence) {
    const lowerTranscript = transcript.toLowerCase();

    // Confidence threshold for commands
    if (confidence < 0.7) {
      console.warn('[Voice Manager] Low confidence command ignored:', confidence);
      if (this.onError) {
        this.onError({
          type: 'low_confidence',
          message: "Didn't catch that clearly. Please try again."
        });
      }
      return;
    }

    // Check for commands (will be enhanced by voice-commands.js)
    if (this.onCommand) {
      this.onCommand({
        transcript,
        confidence,
        timestamp: Date.now()
      });
    }
  }

  /**
   * Start listening for field dictation
   */
  async startFieldDictation(fieldId) {
    if (!this.isSupported) {
      this.showNotSupportedMessage();
      return false;
    }

    if (!this.recognition) {
      await this.initialize();
    }

    if (!this.permissionGranted) {
      return false;
    }

    try {
      this.currentMode = 'dictation';
      this.currentFieldId = fieldId;
      this.recognition.start();

      console.log('[Voice Manager] Started field dictation:', fieldId);
      return true;
    } catch (error) {
      // Already running, just log
      if (error.message.includes('already started')) {
        console.warn('[Voice Manager] Recognition already running');
      } else {
        console.error('[Voice Manager] Failed to start dictation:', error);
        if (this.onError) {
          this.onError({
            type: 'start_failed',
            message: 'Failed to start voice input.'
          });
        }
      }
      return false;
    }
  }

  /**
   * Start listening for voice commands
   */
  async startCommandMode() {
    if (!this.isSupported) {
      this.showNotSupportedMessage();
      return false;
    }

    if (!this.recognition) {
      await this.initialize();
    }

    if (!this.permissionGranted) {
      return false;
    }

    try {
      this.currentMode = 'command';
      this.currentFieldId = null;
      this.recognition.start();

      console.log('[Voice Manager] Started command mode');
      return true;
    } catch (error) {
      if (error.message.includes('already started')) {
        console.warn('[Voice Manager] Recognition already running');
      } else {
        console.error('[Voice Manager] Failed to start command mode:', error);
        if (this.onError) {
          this.onError({
            type: 'start_failed',
            message: 'Failed to start voice commands.'
          });
        }
      }
      return false;
    }
  }

  /**
   * Stop listening
   */
  stopListening() {
    if (this.recognition && this.isListening) {
      try {
        this.recognition.stop();
        console.log('[Voice Manager] Stopped listening');
      } catch (error) {
        console.error('[Voice Manager] Error stopping:', error);
      }
    }

    this.currentMode = null;
    this.currentFieldId = null;
  }

  /**
   * Toggle command mode
   */
  async toggleCommandMode() {
    if (this.isListening && this.currentMode === 'command') {
      this.stopListening();
    } else {
      await this.startCommandMode();
    }
  }

  /**
   * Check if microphone is available
   */
  async checkMicrophoneAvailable() {
    try {
      const devices = await navigator.mediaDevices.enumerateDevices();
      const microphones = devices.filter(device => device.kind === 'audioinput');
      return microphones.length > 0;
    } catch (error) {
      console.error('[Voice Manager] Error checking microphone:', error);
      return false;
    }
  }

  /**
   * Get available microphones
   */
  async getMicrophones() {
    try {
      const devices = await navigator.mediaDevices.enumerateDevices();
      return devices.filter(device => device.kind === 'audioinput');
    } catch (error) {
      console.error('[Voice Manager] Error getting microphones:', error);
      return [];
    }
  }

  /**
   * Test microphone
   */
  async testMicrophone() {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });

      // Create audio context to visualize audio levels
      const audioContext = new (window.AudioContext || window.webkitAudioContext)();
      const analyser = audioContext.createAnalyser();
      const microphone = audioContext.createMediaStreamSource(stream);
      microphone.connect(analyser);

      analyser.fftSize = 256;
      const dataArray = new Uint8Array(analyser.frequencyBinCount);

      // Check audio levels for 2 seconds
      let maxLevel = 0;
      const checkLevel = () => {
        analyser.getByteFrequencyData(dataArray);
        const average = dataArray.reduce((a, b) => a + b) / dataArray.length;
        if (average > maxLevel) maxLevel = average;
      };

      const interval = setInterval(checkLevel, 100);

      setTimeout(() => {
        clearInterval(interval);
        stream.getTracks().forEach(track => track.stop());
        audioContext.close();

        if (maxLevel > 10) {
          alert(`Microphone working! Peak level: ${Math.round(maxLevel)}`);
        } else {
          alert('Microphone connected but no audio detected. Please speak or check microphone settings.');
        }
      }, 2000);

      return true;
    } catch (error) {
      console.error('[Voice Manager] Microphone test failed:', error);
      alert('Microphone test failed: ' + error.message);
      return false;
    }
  }

  /**
   * Show not supported message
   */
  showNotSupportedMessage() {
    alert('Voice recognition is not supported in your browser. Please use a modern browser like Chrome or Edge.');
  }

  /**
   * Play audio feedback
   */
  playAudioFeedback(type = 'beep') {
    if (!this.settings.audioFeedback) return;

    try {
      const audioContext = new (window.AudioContext || window.webkitAudioContext)();
      const oscillator = audioContext.createOscillator();
      const gainNode = audioContext.createGain();

      oscillator.connect(gainNode);
      gainNode.connect(audioContext.destination);

      if (type === 'beep') {
        oscillator.frequency.value = 800;
        gainNode.gain.value = 0.1;
        oscillator.start();
        oscillator.stop(audioContext.currentTime + 0.1);
      } else if (type === 'success') {
        oscillator.frequency.value = 1000;
        gainNode.gain.value = 0.1;
        oscillator.start();
        oscillator.stop(audioContext.currentTime + 0.2);
      } else if (type === 'error') {
        oscillator.frequency.value = 400;
        gainNode.gain.value = 0.1;
        oscillator.start();
        oscillator.stop(audioContext.currentTime + 0.3);
      }
    } catch (error) {
      console.warn('[Voice Manager] Audio feedback failed:', error);
    }
  }

  /**
   * Update settings
   */
  updateSettings(newSettings) {
    this.settings = { ...this.settings, ...newSettings };

    // Update recognition if active
    if (this.recognition) {
      this.recognition.lang = this.settings.language;
      this.recognition.continuous = this.settings.continuous;
      this.recognition.interimResults = this.settings.interimResults;
    }

    // Save to localStorage
    localStorage.setItem('voice_settings', JSON.stringify(this.settings));
    console.log('[Voice Manager] Settings updated:', this.settings);
  }

  /**
   * Load settings from localStorage
   */
  loadSettings() {
    try {
      const saved = localStorage.getItem('voice_settings');
      if (saved) {
        this.settings = { ...this.settings, ...JSON.parse(saved) };
        console.log('[Voice Manager] Settings loaded:', this.settings);
      }
    } catch (error) {
      console.error('[Voice Manager] Failed to load settings:', error);
    }
  }
}

// Create global instance
window.voiceManager = new VoiceManager();
window.voiceManager.loadSettings();
