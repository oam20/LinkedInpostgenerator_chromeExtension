class LinkedInPostInserter {
    constructor() {
        this.init();
    }

    init() {
        // Listen for messages from the popup
        chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
            if (request.action === 'insertPost') {
                this.insertPost(request.text);
                sendResponse({ success: true });
            }
        });

        // Add visual indicators when extension is active
        this.addExtensionIndicators();
    }

    insertPost(text) {
        console.log('Attempting to insert post into LinkedIn...');
        
        // First, try to find if post composer is already open
        let targetElement = this.findPostComposer();
        
        if (targetElement) {
            console.log('Found open post composer');
            this.performInsertion(targetElement, text);
            return;
        }

        // If not found, try to open the post composer
        console.log('Post composer not found, trying to open it...');
        const opened = this.clickStartPostButton();
        
        if (opened) {
            // Wait for the composer to load and try again
            setTimeout(() => {
                targetElement = this.findPostComposer();
                if (targetElement) {
                    console.log('Found post composer after opening');
                    this.performInsertion(targetElement, text);
                } else {
                    console.log('Still could not find post composer');
                    this.showNotification('Could not find LinkedIn post composer. Please manually click "Start a post" and try again.', 'error');
                }
            }, 2000); // Increased wait time
        } else {
            this.showNotification('Could not open LinkedIn post composer. Please navigate to LinkedIn feed and try again.', 'error');
        }
    }

    findPostComposer() {
        // Updated selectors for current LinkedIn interface
        const selectors = [
            // Most common current selectors
            'div[data-test-id="share-box-text-editor__text-editor"] div[contenteditable="true"]',
            'div[data-test-id="share-update-text-editor"] div[contenteditable="true"]',
            '.ql-editor[contenteditable="true"]',
            
            // Alternative selectors
            'div[contenteditable="true"][aria-label*="Text editor"]',
            'div[contenteditable="true"][data-placeholder*="Start a post"]',
            'div[contenteditable="true"][data-placeholder*="What do you want to talk about"]',
            'div[contenteditable="true"][data-placeholder*="Share your thoughts"]',
            
            // Fallback selectors
            'div[role="textbox"][contenteditable="true"]',
            '.share-creation-state__text-editor div[contenteditable="true"]',
            '.share-box-feed-entry__text-editor div[contenteditable="true"]',
            
            // Generic fallbacks
            'div[contenteditable="true"]'
        ];

        for (const selector of selectors) {
            const elements = document.querySelectorAll(selector);
            for (const element of elements) {
                // Check if element is visible and likely a post composer
                if (this.isValidPostComposer(element)) {
                    console.log(`Found valid post composer with selector: ${selector}`);
                    return element;
                }
            }
        }
        
        console.log('No valid post composer found');
        return null;
    }

    isValidPostComposer(element) {
        // Check if element is visible
        const rect = element.getBoundingClientRect();
        if (rect.width === 0 || rect.height === 0) return false;
        
        // Check if element is not hidden
        const style = window.getComputedStyle(element);
        if (style.display === 'none' || style.visibility === 'hidden') return false;
        
        // Check if it's likely a post composer (has certain characteristics)
        const parent = element.closest('[data-test-id*="share"]') || 
                      element.closest('.share-creation-state') ||
                      element.closest('.artdeco-card');
        
        return !!parent;
    }

    clickStartPostButton() {
        const startPostSelectors = [
            // Current LinkedIn selectors
            'button[data-test-id="share-box-open"]',
            'button[aria-label*="Start a post"]',
            'button[aria-label*="Open share dialog"]',
            '.share-box-feed-entry__trigger',
            '.artdeco-button--secondary[data-test-id="share-box-open"]',
            
            // Alternative selectors
            '.share-box-feed-entry button',
            '[data-test-id*="share-box"] button',
            'button[data-control-name="share_toggle"]',
            
            // Fallback selectors
            'button:has-text("Start a post")',
            'button[class*="share"]'
        ];

        for (const selector of startPostSelectors) {
            const buttons = document.querySelectorAll(selector);
            for (const button of buttons) {
                // Check if button is visible and clickable
                const rect = button.getBoundingClientRect();
                const style = window.getComputedStyle(button);
                
                if (rect.width > 0 && rect.height > 0 && 
                    style.display !== 'none' && 
                    style.visibility !== 'hidden' &&
                    !button.disabled) {
                    
                    console.log(`Clicking start post button with selector: ${selector}`);
                    button.click();
                    return true;
                }
            }
        }
        
        console.log('No clickable start post button found');
        return false;
    }

    performInsertion(element, text) {
        try {
            // Clear existing content
            element.innerHTML = '';
            
            // Focus the element
            element.focus();
            
            // Insert the text with proper formatting
            const formattedText = this.formatTextForLinkedIn(text);
            
            // Use different methods to insert text
            if (element.classList.contains('ql-editor')) {
                // Quill editor
                this.insertIntoQuillEditor(element, formattedText);
            } else {
                // Regular contenteditable
                this.insertIntoContentEditable(element, formattedText);
            }

            // Trigger input events to notify LinkedIn
            this.triggerInputEvents(element);
            
            this.showNotification('Post inserted successfully!', 'success');
            
        } catch (error) {
            console.error('Error inserting post:', error);
            this.showNotification('Error inserting post. Please try manually copying and pasting.', 'error');
        }
    }

    insertIntoQuillEditor(element, text) {
        // For Quill editors, we need to insert HTML
        const paragraphs = text.split('\n\n');
        let html = '';
        
        paragraphs.forEach((paragraph, index) => {
            if (paragraph.trim()) {
                html += `<p>${this.escapeHtml(paragraph.trim())}</p>`;
            } else if (index < paragraphs.length - 1) {
                html += '<p><br></p>';
            }
        });
        
        element.innerHTML = html;
    }

    insertIntoContentEditable(element, text) {
        // For regular contenteditable divs
        const paragraphs = text.split('\n\n');
        let html = '';
        
        paragraphs.forEach((paragraph, index) => {
            if (paragraph.trim()) {
                html += `<div>${this.escapeHtml(paragraph.trim())}</div>`;
            } else if (index < paragraphs.length - 1) {
                html += '<div><br></div>';
            }
        });
        
        element.innerHTML = html;
    }

    formatTextForLinkedIn(text) {
        // Preserve line breaks and formatting for LinkedIn
        return text
            .replace(/\n{3,}/g, '\n\n') // Limit consecutive line breaks
            .trim();
    }

    escapeHtml(text) {
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    }

    triggerInputEvents(element) {
        // Trigger various events to notify LinkedIn of the change
        const events = ['input', 'change', 'keyup', 'paste'];
        
        events.forEach(eventType => {
            const event = new Event(eventType, {
                bubbles: true,
                cancelable: true
            });
            element.dispatchEvent(event);
        });

        // Also trigger a more specific input event
        const inputEvent = new InputEvent('input', {
            bubbles: true,
            cancelable: true,
            inputType: 'insertText',
            data: null
        });
        element.dispatchEvent(inputEvent);
    }

    addExtensionIndicators() {
        // Add a subtle indicator that the extension is active
        if (window.location.hostname.includes('linkedin.com')) {
            const indicator = document.createElement('div');
            indicator.id = 'ai-linkedin-extension-indicator';
            indicator.innerHTML = `
                <div style="
                    position: fixed;
                    top: 10px;
                    right: 10px;
                    background: linear-gradient(135deg, #0077b5 0%, #005885 100%);
                    color: white;
                    padding: 8px 12px;
                    border-radius: 20px;
                    font-size: 12px;
                    font-weight: 500;
                    z-index: 10000;
                    box-shadow: 0 2px 10px rgba(0, 0, 0, 0.1);
                    font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
                    opacity: 0;
                    transition: opacity 0.3s ease;
                    pointer-events: none;
                " id="ai-extension-badge">
                    🤖 AI Post Generator Active
                </div>
            `;
            
            document.body.appendChild(indicator);
            
            // Show briefly when page loads
            setTimeout(() => {
                const badge = document.getElementById('ai-extension-badge');
                if (badge) {
                    badge.style.opacity = '1';
                    setTimeout(() => {
                        badge.style.opacity = '0';
                    }, 3000);
                }
            }, 1000);
        }
    }

    showNotification(message, type = 'success') {
        // Create a notification element
        const notification = document.createElement('div');
        notification.innerHTML = `
            <div style="
                position: fixed;
                top: 20px;
                right: 20px;
                background: ${type === 'success' ? '#10b981' : '#ef4444'};
                color: white;
                padding: 12px 20px;
                border-radius: 8px;
                font-size: 14px;
                font-weight: 500;
                z-index: 10001;
                box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
                font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
                animation: slideInRight 0.3s ease-out;
                max-width: 300px;
            ">
                ${message}
            </div>
        `;
        
        document.body.appendChild(notification);
        
        // Remove after 4 seconds
        setTimeout(() => {
            notification.remove();
        }, 4000);
    }
}

// Initialize the content script
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => {
        new LinkedInPostInserter();
    });
} else {
    new LinkedInPostInserter();
}

// Also handle dynamic content loading (SPA behavior)
let lastUrl = location.href;
new MutationObserver(() => {
    const url = location.href;
    if (url !== lastUrl) {
        lastUrl = url;
        // Reinitialize when navigating within LinkedIn
        setTimeout(() => {
            new LinkedInPostInserter();
        }, 1000);
    }
}).observe(document, { subtree: true, childList: true });
