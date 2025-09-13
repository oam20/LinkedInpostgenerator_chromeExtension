// Background script for AI LinkedIn Post Generator Extension

class BackgroundService {
    constructor() {
        this.init();
    }

    init() {
        // Handle extension installation
        chrome.runtime.onInstalled.addListener((details) => {
            if (details.reason === 'install') {
                this.onInstall();
            } else if (details.reason === 'update') {
                this.onUpdate();
            }
        });

        // Handle messages from content script and popup
        chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
            this.handleMessage(request, sender, sendResponse);
            return true; // Keep message channel open for async responses
        });

        // Handle tab updates to inject content script if needed
        chrome.tabs.onUpdated.addListener((tabId, changeInfo, tab) => {
            if (changeInfo.status === 'complete' && tab.url && tab.url.includes('linkedin.com')) {
                this.injectContentScript(tabId);
            }
        });
    }

    onInstall() {
        console.log('AI LinkedIn Post Generator installed');
        
        // Set default settings
        chrome.storage.local.set({
            settings: {
                defaultTone: 'professional',
                defaultLength: 'medium',
                includeHashtags: true,
                includeEmojis: false,
                includeCTA: true
            }
        });

        // Open welcome page or show notification
        chrome.tabs.create({
            url: chrome.runtime.getURL('popup.html')
        });
    }

    onUpdate() {
        console.log('AI LinkedIn Post Generator updated');
    }

    async handleMessage(request, sender, sendResponse) {
        try {
            switch (request.action) {
                case 'getSettings':
                    const settings = await this.getSettings();
                    sendResponse({ success: true, data: settings });
                    break;

                case 'saveSettings':
                    await this.saveSettings(request.settings);
                    sendResponse({ success: true });
                    break;

                case 'generatePost':
                    // This could be used for server-side generation if needed
                    sendResponse({ success: true, message: 'Use popup for post generation' });
                    break;

                default:
                    sendResponse({ success: false, error: 'Unknown action' });
            }
        } catch (error) {
            console.error('Background script error:', error);
            sendResponse({ success: false, error: error.message });
        }
    }

    async getSettings() {
        try {
            const result = await chrome.storage.local.get(['settings']);
            return result.settings || {};
        } catch (error) {
            console.error('Error getting settings:', error);
            return {};
        }
    }

    async saveSettings(settings) {
        try {
            await chrome.storage.local.set({ settings });
        } catch (error) {
            console.error('Error saving settings:', error);
            throw error;
        }
    }

    async injectContentScript(tabId) {
        try {
            // Check if content script is already injected
            const results = await chrome.scripting.executeScript({
                target: { tabId },
                func: () => window.aiLinkedInExtensionInjected
            });

            if (!results[0].result) {
                // Inject content script
                await chrome.scripting.executeScript({
                    target: { tabId },
                    files: ['content.js']
                });

                await chrome.scripting.insertCSS({
                    target: { tabId },
                    files: ['content.css']
                });

                // Mark as injected
                await chrome.scripting.executeScript({
                    target: { tabId },
                    func: () => { window.aiLinkedInExtensionInjected = true; }
                });
            }
        } catch (error) {
            console.error('Error injecting content script:', error);
        }
    }
}

// Initialize background service
new BackgroundService();
